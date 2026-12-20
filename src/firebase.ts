import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  serverTimestamp,
  type Unsubscribe,
  type Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  FIELD_LIMITS,
  OperationType,
  VALIDATION_PATTERNS,
  type ContactDraft,
  type DeliveryLog,
  type DeliverySettings,
  type ReminderTarget,
  type ReminderTask,
  type SavedContact,
  type SubtaskItem,
  type TaskCategory,
  type TaskDraft,
} from './types';
import { isValidLanguageCode } from './utils/i18n';
import { GOOGLE_CALENDAR_SCOPES } from './utils/googleCalendar';

const app = initializeApp(firebaseConfig);
// set_up_oauth rewrites firebase-applet-config.json without firestoreDatabaseId;
// fall back to the provisioned Enterprise Firestore database for this applet.
const firestoreDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-5a0f1b0f-761b-43f2-9ea0-611c9a45b672';
export const db = getFirestore(app, firestoreDatabaseId);
export const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();
for (const scope of GOOGLE_CALENDAR_SCOPES) {
  googleProvider.addScope(scope);
}

// Keep Google Workspace OAuth access tokens strictly in memory (never in web storage)
let cachedCalendarAccessToken: string | null = null;

export function getCalendarAccessToken(): string | null {
  return cachedCalendarAccessToken;
}

export function clearCalendarAccessToken(): void {
  cachedCalendarAccessToken = null;
}

// Validate Firestore connection once at startup
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export function sanitizeEmail(raw: string): string {
  const trimmed = raw.trim().slice(0, FIELD_LIMITS.emailMax);
  return trimmed;
}

export function sanitizePhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '').slice(0, FIELD_LIMITS.phoneMax);
  return cleaned;
}

function makeDocId(prefix: string): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 16)
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
  return `${prefix}_${rand}`.slice(0, FIELD_LIMITS.idMax);
}

export async function signInWithGoogle() {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken) {
    cachedCalendarAccessToken = credential.accessToken;
  }
  return result;
}

export async function connectGoogleCalendar(): Promise<string> {
  const result = await signInWithPopup(auth, googleProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken;
  if (!token) {
    throw new Error('Google Calendar permission was not granted. Please try again.');
  }
  cachedCalendarAccessToken = token;
  return token;
}

export async function signOutUser() {
  clearCalendarAccessToken();
  return signOut(auth);
}

export async function ensureUserProfileAndSettings(user: User): Promise<DeliverySettings> {
  const uid = user.uid;
  const userPath = `users/${uid}`;
  const settingsPath = `users/${uid}/settings/delivery`;

  const displayName = (user.displayName || user.email?.split('@')[0] || 'User').slice(
    0,
    FIELD_LIMITS.displayNameMax
  );
  const photoURL = (user.photoURL || '').slice(0, FIELD_LIMITS.photoUrlMax);

  try {
    const userRef = doc(db, 'users', uid);
    const existingProfile = await getDoc(userRef);
    if (!existingProfile.exists()) {
      await setDoc(userRef, {
        ownerId: uid,
        displayName,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const currentData = existingProfile.data();
      if (currentData.displayName !== displayName || currentData.photoURL !== photoURL) {
        await updateDoc(userRef, {
          displayName,
          photoURL,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }

  try {
    const settingsRef = doc(db, 'users', uid, 'settings', 'delivery');
    const existingSettings = await getDoc(settingsRef);
    if (existingSettings.exists()) {
      return existingSettings.data() as DeliverySettings;
    }

    const defaultTimezone = (() => {
      try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
      } catch {
        return 'UTC';
      }
    })().slice(0, FIELD_LIMITS.timezoneMax);

    const safeEmail =
      user.email && VALIDATION_PATTERNS.email.test(user.email)
        ? user.email.slice(0, FIELD_LIMITS.emailMax)
        : '';

    const defaults: DeliverySettings = {
      ownerId: uid,
      email: safeEmail,
      whatsappNumber: '',
      defaultChannel: safeEmail ? 'email' : 'whatsapp',
      preferredLanguage: 'en',
      timezone: defaultTimezone,
      quietHoursEnabled: false,
      quietHoursStart: '22:00',
      quietHoursEnd: '07:00',
      browserNotifications: false,
    };

    await setDoc(settingsRef, {
      ...defaults,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return defaults;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, settingsPath);
  }
}

export async function saveDeliverySettings(
  uid: string,
  next: Omit<DeliverySettings, 'ownerId' | 'createdAt' | 'updatedAt'>
): Promise<void> {
  const path = `users/${uid}/settings/delivery`;
  const email = sanitizeEmail(next.email);
  const whatsappNumber = sanitizePhone(next.whatsappNumber);

  if (email && !VALIDATION_PATTERNS.email.test(email)) {
    throw new Error('Please enter a valid email address.');
  }
  if (whatsappNumber && !VALIDATION_PATTERNS.phone.test(whatsappNumber)) {
    throw new Error('Please enter a valid WhatsApp number with country code (e.g. +14155550199).');
  }
  if (
    !VALIDATION_PATTERNS.timeHHMM.test(next.quietHoursStart) ||
    !VALIDATION_PATTERNS.timeHHMM.test(next.quietHoursEnd)
  ) {
    throw new Error('Quiet hours must use HH:MM format.');
  }

  const preferredLanguage = isValidLanguageCode(next.preferredLanguage)
    ? next.preferredLanguage
    : 'en';

  try {
    await updateDoc(doc(db, 'users', uid, 'settings', 'delivery'), {
      email,
      whatsappNumber,
      defaultChannel: next.defaultChannel,
      preferredLanguage,
      timezone: (next.timezone || 'UTC').slice(0, FIELD_LIMITS.timezoneMax),
      quietHoursEnabled: Boolean(next.quietHoursEnabled),
      quietHoursStart: next.quietHoursStart,
      quietHoursEnd: next.quietHoursEnd,
      browserNotifications: Boolean(next.browserNotifications),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function subscribeTasks(
  uid: string,
  onData: (tasks: ReminderTask[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/tasks`;
  const q = query(
    collection(db, 'users', uid, 'tasks'),
    where('ownerId', '==', uid),
    limit(150)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: ReminderTask[] = snapshot.docs.map((snap) => ({
        id: snap.id,
        ...(snap.data() as Omit<ReminderTask, 'id'>),
      }));
      items.sort((a, b) => {
        if (a.status === 'done' && b.status !== 'done') return 1;
        if (a.status !== 'done' && b.status === 'done') return -1;
        if (a.status !== 'done' && b.status !== 'done') {
          const pinA = a.isPinned ? 1 : 0;
          const pinB = b.isPinned ? 1 : 0;
          if (pinA !== pinB) return pinB - pinA;
        }
        return a.nextReminderAtMs - b.nextReminderAtMs;
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeLogs(
  uid: string,
  onData: (logs: DeliveryLog[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/logs`;
  const q = query(
    collection(db, 'users', uid, 'logs'),
    where('ownerId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: DeliveryLog[] = snapshot.docs.map((snap) => {
        const data = snap.data();
        const ts = data.createdAt as Timestamp | undefined;
        return {
          id: snap.id,
          ownerId: data.ownerId,
          taskId: data.taskId,
          taskTitle: data.taskTitle,
          channel: data.channel,
          recipient: data.recipient,
          message: data.message,
          deliveryStatus: data.deliveryStatus,
          provider: data.provider,
          errorMessage: data.errorMessage,
          createdAtMs: ts && typeof ts.toMillis === 'function' ? ts.toMillis() : Date.now(),
        };
      });
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

function normalizeDaysOfWeek(days: number[]): number[] {
  const unique = Array.from(
    new Set(days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))
  ).sort((a, b) => a - b);
  return unique.slice(0, FIELD_LIMITS.maxDaysList);
}

function validateTaskDraft(draft: TaskDraft) {
  const title = draft.title.trim().slice(0, FIELD_LIMITS.titleMax);
  const notes = draft.notes.trim().slice(0, FIELD_LIMITS.notesMax);
  const customMessage = draft.customMessage.trim().slice(0, FIELD_LIMITS.customMessageMax);
  const recipientEmail = sanitizeEmail(draft.recipientEmail);
  const recipientPhone = sanitizePhone(draft.recipientPhone);

  if (!title) throw new Error('Task title is required.');
  if (recipientEmail && !VALIDATION_PATTERNS.email.test(recipientEmail)) {
    throw new Error('Recipient email address is invalid.');
  }
  if (recipientPhone && !VALIDATION_PATTERNS.phone.test(recipientPhone)) {
    throw new Error('Recipient WhatsApp number must include digits and optional leading + (7-15 digits).');
  }
  if ((draft.channel === 'email' || draft.channel === 'both') && !recipientEmail) {
    throw new Error('Please add an email address for email reminders.');
  }
  if ((draft.channel === 'whatsapp' || draft.channel === 'both') && !recipientPhone) {
    throw new Error('Please add a WhatsApp phone number for WhatsApp reminders.');
  }

  const frequencyValue = Math.min(
    FIELD_LIMITS.frequencyMax,
    Math.max(FIELD_LIMITS.frequencyMin, Math.round(draft.frequencyValue || 1))
  );
  const maxReminders =
    draft.maxReminders === null
      ? null
      : Math.min(FIELD_LIMITS.maxRemindersCap, Math.max(1, Math.round(draft.maxReminders)));
  const preferredTime = VALIDATION_PATTERNS.timeHHMM.test(draft.preferredTime)
    ? draft.preferredTime
    : '09:00';
  const daysOfWeek = normalizeDaysOfWeek(draft.daysOfWeek);

  const language = isValidLanguageCode(draft.language) ? draft.language : 'en';
  const validCategories: TaskCategory[] = [
    'general',
    'work',
    'personal',
    'health',
    'finance',
    'family',
    'errands',
  ];
  const category: TaskCategory = validCategories.includes(draft.category)
    ? draft.category
    : 'general';
  const isPinned = Boolean(draft.isPinned);
  const subtasks: SubtaskItem[] = normalizeSubtasks(draft.subtasks || []);

  const reminderTarget: ReminderTarget = draft.reminderTarget === 'other' ? 'other' : 'self';
  const recipientName =
    reminderTarget === 'other'
      ? (draft.recipientName || '').trim().slice(0, FIELD_LIMITS.contactNameMax)
      : '';
  if (reminderTarget === 'other' && !recipientName) {
    throw new Error('Please enter the name of the person you are reminding.');
  }

  return {
    title,
    notes,
    language,
    category,
    isPinned,
    subtasks,
    reminderTarget,
    recipientName,
    channel: draft.channel,
    recipientEmail,
    recipientPhone,
    frequencyType: draft.frequencyType,
    frequencyValue,
    preferredTime,
    daysOfWeek,
    priority: draft.priority,
    nextReminderAtMs: Math.round(draft.nextReminderAtMs),
    maxReminders,
    customMessage,
  };
}

function normalizeSubtasks(items: SubtaskItem[]): SubtaskItem[] {
  return items
    .map((item) => ({
      id: VALIDATION_PATTERNS.id.test(item.id) ? item.id.slice(0, FIELD_LIMITS.idMax) : makeDocId('st'),
      title: item.title.trim().slice(0, FIELD_LIMITS.subtaskTitleMax),
      done: Boolean(item.done),
    }))
    .filter((item) => item.title.length > 0)
    .slice(0, FIELD_LIMITS.maxSubtasks);
}

export async function createTask(uid: string, draft: TaskDraft): Promise<string> {
  const clean = validateTaskDraft(draft);
  const taskId = makeDocId('task');
  const path = `users/${uid}/tasks/${taskId}`;

  try {
    await setDoc(doc(db, 'users', uid, 'tasks', taskId), {
      ownerId: uid,
      ...clean,
      status: 'active',
      lastSentAtMs: null,
      snoozedUntilMs: null,
      remindersSentCount: 0,
      completedAtMs: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return taskId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateTaskDetails(
  uid: string,
  taskId: string,
  draft: TaskDraft,
  status: 'active' | 'snoozed' = 'active',
  snoozedUntilMs: number | null = null
): Promise<void> {
  const clean = validateTaskDraft(draft);
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      ...clean,
      status,
      snoozedUntilMs,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordTaskReminderSent(
  uid: string,
  taskId: string,
  nextReminderAtMs: number,
  sentAtMs: number,
  nextCount: number
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      nextReminderAtMs: Math.round(nextReminderAtMs),
      lastSentAtMs: Math.round(sentAtMs),
      remindersSentCount: Math.round(nextCount),
      status: 'active',
      snoozedUntilMs: null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function snoozeTask(uid: string, taskId: string, untilMs: number): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      status: 'snoozed',
      snoozedUntilMs: Math.round(untilMs),
      nextReminderAtMs: Math.round(untilMs),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function resumeTask(uid: string, taskId: string, nextMs: number): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      status: 'active',
      snoozedUntilMs: null,
      nextReminderAtMs: Math.round(nextMs),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleTaskPin(
  uid: string,
  taskId: string,
  isPinned: boolean
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      isPinned: Boolean(isPinned),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTaskSubtasks(
  uid: string,
  taskId: string,
  subtasks: SubtaskItem[]
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      subtasks: normalizeSubtasks(subtasks),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markTaskDone(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      status: 'done',
      completedAtMs: Date.now(),
      snoozedUntilMs: null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeTask(uid: string, taskId: string): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'tasks', taskId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createDeliveryLog(
  uid: string,
  entry: Omit<DeliveryLog, 'id' | 'ownerId' | 'createdAtMs'>
): Promise<void> {
  const logId = makeDocId('log');
  const path = `users/${uid}/logs/${logId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'logs', logId), {
      ownerId: uid,
      taskId: entry.taskId.slice(0, FIELD_LIMITS.idMax),
      taskTitle: entry.taskTitle.slice(0, FIELD_LIMITS.titleMax),
      channel: entry.channel,
      recipient: (entry.recipient || 'unknown').slice(0, FIELD_LIMITS.emailMax),
      message: entry.message.slice(0, FIELD_LIMITS.logMessageMax),
      deliveryStatus: entry.deliveryStatus,
      provider: entry.provider.slice(0, FIELD_LIMITS.providerMax),
      errorMessage: entry.errorMessage.slice(0, FIELD_LIMITS.errorMessageMax),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeDeliveryLog(uid: string, logId: string): Promise<void> {
  const path = `users/${uid}/logs/${logId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'logs', logId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function updateTaskCalendarSync(
  uid: string,
  taskId: string,
  eventId: string | null,
  htmlLink: string | null
): Promise<void> {
  const path = `users/${uid}/tasks/${taskId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'tasks', taskId), {
      googleCalendarEventId: eventId ? eventId.slice(0, FIELD_LIMITS.calendarEventIdMax) : null,
      googleCalendarHtmlLink: htmlLink ? htmlLink.slice(0, FIELD_LIMITS.calendarLinkMax) : null,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

function validateContactDraft(draft: ContactDraft) {
  const name = draft.name.trim().slice(0, FIELD_LIMITS.contactNameMax);
  const relationship = draft.relationship.trim().slice(0, FIELD_LIMITS.relationshipMax);
  const phone = sanitizePhone(draft.phone);
  const email = sanitizeEmail(draft.email);
  const preferredLanguage = isValidLanguageCode(draft.preferredLanguage)
    ? draft.preferredLanguage
    : 'en';

  if (!name) throw new Error('Person name is required.');
  if (!phone && !email) {
    throw new Error('Add a WhatsApp number or an email address.');
  }
  if (phone && !VALIDATION_PATTERNS.phone.test(phone)) {
    throw new Error('WhatsApp number must include digits and optional leading + (7-15 digits).');
  }
  if (email && !VALIDATION_PATTERNS.email.test(email)) {
    throw new Error('Please enter a valid email address.');
  }

  return { name, relationship, phone, email, preferredLanguage };
}

export function subscribeContacts(
  uid: string,
  onData: (contacts: SavedContact[]) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const path = `users/${uid}/contacts`;
  const q = query(
    collection(db, 'users', uid, 'contacts'),
    where('ownerId', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snapshot) => {
      const items: SavedContact[] = snapshot.docs.map((snap) => ({
        id: snap.id,
        ...(snap.data() as Omit<SavedContact, 'id'>),
      }));
      items.sort((a, b) => a.name.localeCompare(b.name));
      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createContact(uid: string, draft: ContactDraft): Promise<string> {
  const clean = validateContactDraft(draft);
  const contactId = makeDocId('ct');
  const path = `users/${uid}/contacts/${contactId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'contacts', contactId), {
      ownerId: uid,
      ...clean,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return contactId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateContact(
  uid: string,
  contactId: string,
  draft: ContactDraft
): Promise<void> {
  const clean = validateContactDraft(draft);
  const path = `users/${uid}/contacts/${contactId}`;
  try {
    await updateDoc(doc(db, 'users', uid, 'contacts', contactId), {
      ...clean,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeContact(uid: string, contactId: string): Promise<void> {
  const path = `users/${uid}/contacts/${contactId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'contacts', contactId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
