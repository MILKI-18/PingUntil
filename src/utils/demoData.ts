import type { DeliveryLog, DeliverySettings, ReminderTask, SavedContact } from '../types';

export const DEMO_OWNER_ID = 'demo-user';
export const DEMO_STORAGE_KEY = 'pinguntil_demo_state_v1';

export interface DemoState {
  settings: DeliverySettings;
  tasks: ReminderTask[];
  contacts: SavedContact[];
  logs: DeliveryLog[];
}

function getLocalTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function makeDemoId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now().toString(36)}-${rand}`;
}

export function sortDemoTasks(list: ReminderTask[]): ReminderTask[] {
  return [...list].sort((a, b) => {
    const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
    if (pinDiff !== 0) return pinDiff;
    return a.nextReminderAtMs - b.nextReminderAtMs;
  });
}

export function createInitialDemoState(nowMs = Date.now()): DemoState {
  const timezone = getLocalTimezone();

  const settings: DeliverySettings = {
    ownerId: DEMO_OWNER_ID,
    email: 'you@example.com',
    whatsappNumber: '+15551234567',
    defaultChannel: 'both',
    preferredLanguage: 'en',
    timezone,
    quietHoursEnabled: false,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
    browserNotifications: false,
  };

  const contacts: SavedContact[] = [
    {
      id: 'demo-contact-mom',
      ownerId: DEMO_OWNER_ID,
      name: 'Mom',
      relationship: 'Mother',
      phone: '+15552345678',
      email: 'mom@example.com',
      preferredLanguage: 'en',
    },
    {
      id: 'demo-contact-alex',
      ownerId: DEMO_OWNER_ID,
      name: 'Alex Rivera',
      relationship: 'Teammate',
      phone: '+15559876543',
      email: 'alex@example.com',
      preferredLanguage: 'en',
    },
  ];

  const tasks: ReminderTask[] = sortDemoTasks([
    {
      id: 'demo-task-meds',
      ownerId: DEMO_OWNER_ID,
      title: "Mom's evening medicine",
      notes: 'Take after dinner with a full glass of water.',
      language: 'en',
      category: 'family',
      isPinned: true,
      subtasks: [
        { id: 'st-1', title: 'Blood pressure tablet', done: false },
        { id: 'st-2', title: 'Check off on family fridge sheet', done: false },
      ],
      reminderTarget: 'other',
      recipientName: 'Mom',
      googleCalendarEventId: null,
      googleCalendarHtmlLink: null,
      channel: 'whatsapp',
      recipientEmail: 'mom@example.com',
      recipientPhone: '+15552345678',
      frequencyType: 'daily',
      frequencyValue: 1,
      preferredTime: '20:00',
      daysOfWeek: [],
      priority: 'high',
      status: 'active',
      nextReminderAtMs: nowMs + 25 * 60_000,
      lastSentAtMs: nowMs - 24 * 3_600_000,
      snoozedUntilMs: null,
      remindersSentCount: 1,
      maxReminders: null,
      customMessage: '',
      completedAtMs: null,
    },
    {
      id: 'demo-task-invoice',
      ownerId: DEMO_OWNER_ID,
      title: 'Send Q4 client invoice',
      notes: 'Attach final PDF and confirm bank reference.',
      language: 'en',
      category: 'work',
      isPinned: false,
      subtasks: [],
      reminderTarget: 'self',
      recipientName: '',
      googleCalendarEventId: null,
      googleCalendarHtmlLink: null,
      channel: 'both',
      recipientEmail: 'you@example.com',
      recipientPhone: '+15551234567',
      frequencyType: 'hourly',
      frequencyValue: 2,
      preferredTime: '09:00',
      daysOfWeek: [],
      priority: 'medium',
      status: 'active',
      nextReminderAtMs: nowMs - 12 * 60_000,
      lastSentAtMs: nowMs - 2 * 3_600_000,
      snoozedUntilMs: null,
      remindersSentCount: 2,
      maxReminders: 6,
      customMessage: '',
      completedAtMs: null,
    },
    {
      id: 'demo-task-receipts',
      ownerId: DEMO_OWNER_ID,
      title: 'Submit expense receipts',
      notes: 'Upload travel receipts to the finance portal before Friday.',
      language: 'en',
      category: 'finance',
      isPinned: false,
      subtasks: [],
      reminderTarget: 'other',
      recipientName: 'Alex Rivera',
      googleCalendarEventId: null,
      googleCalendarHtmlLink: null,
      channel: 'email',
      recipientEmail: 'alex@example.com',
      recipientPhone: '+15559876543',
      frequencyType: 'daily',
      frequencyValue: 1,
      preferredTime: '09:00',
      daysOfWeek: [],
      priority: 'low',
      status: 'active',
      nextReminderAtMs: nowMs + 18 * 3_600_000,
      lastSentAtMs: nowMs - 6 * 3_600_000,
      snoozedUntilMs: null,
      remindersSentCount: 1,
      maxReminders: null,
      customMessage: '',
      completedAtMs: null,
    },
    {
      id: 'demo-task-done',
      ownerId: DEMO_OWNER_ID,
      title: 'Pay electricity bill',
      notes: 'Paid through auto-draft and saved confirmation receipt.',
      language: 'en',
      category: 'finance',
      isPinned: false,
      subtasks: [],
      reminderTarget: 'self',
      recipientName: '',
      googleCalendarEventId: null,
      googleCalendarHtmlLink: null,
      channel: 'email',
      recipientEmail: 'you@example.com',
      recipientPhone: '',
      frequencyType: 'daily',
      frequencyValue: 1,
      preferredTime: '10:00',
      daysOfWeek: [],
      priority: 'medium',
      status: 'done',
      nextReminderAtMs: nowMs + 24 * 3_600_000,
      lastSentAtMs: nowMs - 4 * 3_600_000,
      snoozedUntilMs: null,
      remindersSentCount: 3,
      maxReminders: null,
      customMessage: '',
      completedAtMs: nowMs - 3 * 3_600_000,
    },
  ]);

  const logs: DeliveryLog[] = [
    {
      id: 'demo-log-1',
      ownerId: DEMO_OWNER_ID,
      taskId: 'demo-task-invoice',
      taskTitle: 'Send Q4 client invoice',
      channel: 'whatsapp',
      recipient: '+15551234567',
      message: 'PingUntil reminder: Send Q4 client invoice. Attach final PDF and confirm bank reference.',
      deliveryStatus: 'manual_ready',
      provider: 'demo-manual',
      errorMessage: '',
      createdAtMs: nowMs - 2 * 3_600_000,
    },
    {
      id: 'demo-log-2',
      ownerId: DEMO_OWNER_ID,
      taskId: 'demo-task-meds',
      taskTitle: "Mom's evening medicine",
      channel: 'whatsapp',
      recipient: '+15552345678',
      message: "Hi Mom, quick reminder: Mom's evening medicine. Take after dinner with a full glass of water.",
      deliveryStatus: 'manual_ready',
      provider: 'demo-manual',
      errorMessage: '',
      createdAtMs: nowMs - 24 * 3_600_000,
    },
  ];

  return { settings, tasks, contacts, logs };
}

export function loadDemoState(): DemoState {
  if (typeof window === 'undefined') {
    return createInitialDemoState();
  }
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (!raw) return createInitialDemoState();
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    if (
      !parsed ||
      !parsed.settings ||
      !Array.isArray(parsed.tasks) ||
      !Array.isArray(parsed.contacts) ||
      !Array.isArray(parsed.logs)
    ) {
      return createInitialDemoState();
    }
    return {
      settings: parsed.settings,
      tasks: sortDemoTasks(parsed.tasks),
      contacts: parsed.contacts,
      logs: parsed.logs,
    };
  } catch {
    return createInitialDemoState();
  }
}

export function saveDemoState(state: DemoState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function clearDemoState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(DEMO_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}
