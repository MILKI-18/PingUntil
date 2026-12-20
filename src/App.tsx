import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  Archive,
  BellRing,
  Calendar,
  CalendarClock,
  CalendarPlus,
  CalendarX,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  Copy,
  Download,
  ExternalLink,
  History,
  LogOut,
  Mail,
  Menu,
  MessageCircle,
  PauseCircle,
  Pencil,
  Pin,
  Play,
  Plus,
  Search,
  Send,
  Settings,
  Share2,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  auth,
  clearCalendarAccessToken,
  connectGoogleCalendar,
  createContact,
  createDeliveryLog,
  createTask,
  ensureUserProfileAndSettings,
  getCalendarAccessToken,
  markTaskDone,
  recordTaskReminderSent,
  removeContact,
  removeDeliveryLog,
  removeTask,
  resumeTask,
  saveDeliverySettings,
  signInWithGoogle,
  signOutUser,
  snoozeTask,
  subscribeContacts,
  subscribeLogs,
  subscribeTasks,
  toggleTaskPin,
  updateContact,
  updateTaskCalendarSync,
  updateTaskDetails,
  updateTaskSubtasks,
} from './firebase';
import type {
  ContactDraft,
  DeliveryLog,
  DeliverySettings,
  DispatchOutcome,
  GoogleCalendarEventItem,
  NavSection,
  ReminderTask,
  SavedContact,
  ServerProviderStatus,
  SubtaskItem,
  TaskCategory,
  TaskDraft,
} from './types';
import {
  buildMailtoUrl,
  buildReminderMessage,
  buildReminderSubject,
  buildWhatsAppShareUrl,
  buildWhatsAppUrl,
  computeNextReminderAtMs,
  formatChannelLabel,
  formatDateTimeShort,
  formatRelativeTime,
  isWithinQuietHours,
} from './utils/schedule';
import {
  CalendarAuthError,
  createCalendarEventFromTask,
  deleteCalendarEvent,
  listUpcomingCalendarEvents,
  updateCalendarEventFromTask,
} from './utils/googleCalendar';
import { getLanguageOption, getLocalizedFrequencyLabel } from './utils/i18n';
import { TASK_CATEGORIES, exportTasksToCsv, getCategoryLabel } from './utils/templates';
import {
  DEMO_OWNER_ID,
  clearDemoState,
  createInitialDemoState,
  loadDemoState,
  makeDemoId,
  saveDemoState,
  sortDemoTasks,
} from './utils/demoData';
import { SignInScreen } from './components/SignInScreen';
import { TaskDrawer } from './components/TaskDrawer';
import { ScheduleView } from './components/ScheduleView';
import { DeliveryLogView } from './components/DeliveryLogView';
import { SettingsView } from './components/SettingsView';
import { ContactsView } from './components/ContactsView';
import { ConfirmModal } from './components/ConfirmModal';

type FilterTab = 'all' | 'whatsapp' | 'email' | 'both' | 'others' | 'overdue';

interface ToastState {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning' | 'error';
  whatsappUrl?: string | null;
  whatsappShareUrl?: string | null;
  mailtoUrl?: string | null;
}

const NAV_ITEMS: { id: NavSection; label: string; icon: typeof BellRing }[] = [
  { id: 'active', label: 'Active Reminders', icon: BellRing },
  { id: 'schedule', label: 'Upcoming Schedule', icon: CalendarClock },
  { id: 'contacts', label: 'People', icon: Users },
  { id: 'logs', label: 'Delivery Log', icon: History },
  { id: 'done', label: 'Done Archive', icon: Archive },
  { id: 'settings', label: 'Channels', icon: Settings },
];

const FILTER_TABS: { value: FilterTab; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'email', label: 'Email' },
  { value: 'both', label: 'Both' },
  { value: 'others', label: 'For Others' },
  { value: 'overdue', label: 'Due Now' },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [demoMode, setDemoMode] = useState(false);

  const [settings, setSettings] = useState<DeliverySettings | null>(null);
  const [tasks, setTasks] = useState<ReminderTask[]>([]);
  const [contacts, setContacts] = useState<SavedContact[]>([]);
  const [logs, setLogs] = useState<DeliveryLog[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [providerStatus, setProviderStatus] = useState<ServerProviderStatus | null>(null);

  const [calendarConnected, setCalendarConnected] = useState(false);
  const [calendarConnecting, setCalendarConnecting] = useState(false);
  const [calendarEvents, setCalendarEvents] = useState<GoogleCalendarEventItem[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState<string | null>(null);
  const [calendarConfirm, setCalendarConfirm] = useState<{
    action: 'create' | 'update' | 'delete';
    task: ReminderTask;
  } | null>(null);
  const [calendarConfirmBusy, setCalendarConfirmBusy] = useState(false);
  const [calendarMenuTaskId, setCalendarMenuTaskId] = useState<string | null>(null);

  const [activeNav, setActiveNav] = useState<NavSection>('active');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState<FilterTab>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');

  const [quickTitle, setQuickTitle] = useState('');
  const [quickCadence, setQuickCadence] = useState<'15m' | '1h' | '2h' | 'daily'>('2h');
  const [quickAdding, setQuickAdding] = useState(false);
  const [expandedSubtasksIds, setExpandedSubtasksIds] = useState<Set<string>>(() => new Set());
  const [bulkBusy, setBulkBusy] = useState(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ReminderTask | null>(null);
  const [duplicateSource, setDuplicateSource] = useState<ReminderTask | null>(null);
  const [initialContact, setInitialContact] = useState<SavedContact | null>(null);
  const [initialEventSeed, setInitialEventSeed] = useState<GoogleCalendarEventItem | null>(null);

  const [snoozeOpenId, setSnoozeOpenId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [sendingTaskId, setSendingTaskId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [toast, setToast] = useState<ToastState | null>(null);

  const inFlightDispatch = useRef<Set<string>>(new Set());
  const toastTimerRef = useRef<number | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const showToast = useCallback(
    (
      text: string,
      tone: ToastState['tone'] = 'info',
      links?: {
        whatsappUrl?: string | null;
        whatsappShareUrl?: string | null;
        mailtoUrl?: string | null;
      }
    ) => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      setToast({
        id: Date.now(),
        text,
        tone,
        whatsappUrl: links?.whatsappUrl,
        whatsappShareUrl: links?.whatsappShareUrl,
        mailtoUrl: links?.mailtoUrl,
      });
      toastTimerRef.current = window.setTimeout(() => setToast(null), 5500);
    },
    []
  );

  // Fetch non-secret server provider status flags
  useEffect(() => {
    let active = true;
    fetch('/api/channels/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ServerProviderStatus | null) => {
        if (active && data) setProviderStatus(data);
      })
      .catch(() => {
        // Leave null if offline
      });
    return () => {
      active = false;
    };
  }, []);

  const isDemo = demoMode && !user;
  const isActiveWorkspace = Boolean(user) || demoMode;

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (nextUser) {
        setDemoMode(false);
        setCalendarConnected(Boolean(getCalendarAccessToken()));
      } else {
        clearCalendarAccessToken();
        setCalendarConnected(false);
        setCalendarEvents([]);
        setCalendarError(null);
        setSettings(null);
        setTasks([]);
        setContacts([]);
        setLogs([]);
        setDataLoading(false);
      }
    });
    return unsub;
  }, []);

  // Persist Live Demo changes locally in the browser
  useEffect(() => {
    if (!isDemo || !settings) return;
    saveDemoState({ settings, tasks, contacts, logs });
  }, [isDemo, settings, tasks, contacts, logs]);

  // Bootstrap user profile, private delivery settings, and Firestore subscriptions
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid || !user) return;
    let cancelled = false;
    let unsubTasks: (() => void) | undefined;
    let unsubLogs: (() => void) | undefined;
    let unsubContacts: (() => void) | undefined;

    setDataLoading(true);
    ensureUserProfileAndSettings(user)
      .then((loadedSettings) => {
        if (cancelled) return;
        setSettings(loadedSettings);

        unsubTasks = subscribeTasks(
          uid,
          (nextTasks) => {
            setTasks(nextTasks);
            setDataLoading(false);
          },
          (err) => {
            setDataLoading(false);
            showToast(err.message, 'error');
          }
        );

        unsubContacts = subscribeContacts(
          uid,
          (nextContacts) => setContacts(nextContacts),
          () => {
            // Non-blocking if contacts collection isn't populated yet
          }
        );

        unsubLogs = subscribeLogs(
          uid,
          (nextLogs) => setLogs(nextLogs),
          () => {
            // Non-blocking if index still initializes
          }
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setDataLoading(false);
          showToast(err instanceof Error ? err.message : 'Unable to load account.', 'error');
        }
      });

    return () => {
      cancelled = true;
      unsubTasks?.();
      unsubContacts?.();
      unsubLogs?.();
    };
  }, [authReady, uid, user, showToast]);

  // Dispatch helper (used by both manual "Send Now" and automatic scheduler tick)
  const dispatchReminder = useCallback(
    async (task: ReminderTask, isManual: boolean) => {
      if ((!user && !isDemo) || inFlightDispatch.current.has(task.id)) return;
      if (task.status === 'done') return;

      inFlightDispatch.current.add(task.id);
      if (isManual) setSendingTaskId(task.id);

      const message = buildReminderMessage(task);
      const subject = buildReminderSubject(task);
      const whatsappUrl =
        task.channel === 'whatsapp' || task.channel === 'both'
          ? buildWhatsAppUrl(task.recipientPhone, message)
          : null;
      const whatsappShareUrl =
        task.channel === 'whatsapp' || task.channel === 'both'
          ? buildWhatsAppShareUrl(message)
          : null;
      const mailtoUrl =
        task.channel === 'email' || task.channel === 'both'
          ? buildMailtoUrl(task.recipientEmail, subject, message)
          : null;

      if (isDemo || !user) {
        try {
          const sentAtMs = Date.now();
          const nextRunMs = computeNextReminderAtMs(
            {
              frequencyType: task.frequencyType,
              frequencyValue: task.frequencyValue,
              preferredTime: task.preferredTime,
              daysOfWeek: task.daysOfWeek,
            },
            sentAtMs
          );
          const channelsToLog: ('whatsapp' | 'email')[] =
            task.channel === 'both' ? ['whatsapp', 'email'] : [task.channel];
          const demoLogs: DeliveryLog[] = channelsToLog.map((ch) => ({
            id: makeDemoId('demo-log'),
            ownerId: DEMO_OWNER_ID,
            taskId: task.id,
            taskTitle: task.title,
            channel: ch,
            recipient: (ch === 'whatsapp' ? task.recipientPhone : task.recipientEmail) || 'demo-recipient',
            message,
            deliveryStatus: 'manual_ready',
            provider: 'demo-manual',
            errorMessage: '',
            createdAtMs: sentAtMs,
          }));
          setLogs((prev) => [...demoLogs, ...prev]);
          setTasks((prev) =>
            sortDemoTasks(
              prev.map((item) =>
                item.id === task.id
                  ? {
                      ...item,
                      status: 'active',
                      snoozedUntilMs: null,
                      lastSentAtMs: sentAtMs,
                      nextReminderAtMs: nextRunMs,
                      remindersSentCount: item.remindersSentCount + 1,
                    }
                  : item
              )
            )
          );
          showToast(
            `Demo draft ready for "${task.title}". Use the links below to open WhatsApp, a group share, or Email.`,
            'warning',
            { whatsappUrl, whatsappShareUrl, mailtoUrl }
          );
        } finally {
          inFlightDispatch.current.delete(task.id);
          if (isManual) setSendingTaskId(null);
        }
        return;
      }

      try {
        const idToken = await user.getIdToken();
        const resp = await fetch('/api/reminders/send', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            taskTitle: task.title,
            subject,
            message,
            channel: task.channel,
            recipientEmail: task.recipientEmail,
            recipientPhone: task.recipientPhone,
          }),
        });

        let outcomes: DispatchOutcome[] = [];
        if (resp.ok) {
          const payload = (await resp.json()) as { outcomes?: DispatchOutcome[] };
          outcomes = Array.isArray(payload.outcomes) ? payload.outcomes : [];
        } else {
          outcomes = [
            {
              channel: task.channel === 'whatsapp' ? 'whatsapp' : 'email',
              recipient:
                task.channel === 'whatsapp' ? task.recipientPhone : task.recipientEmail,
              deliveryStatus: 'failed',
              provider: 'server',
              errorMessage: `Server returned status ${resp.status}.`,
            },
          ];
        }

        // Log each channel outcome to Firestore
        await Promise.all(
          outcomes.map((o) =>
            createDeliveryLog(user.uid, {
              taskId: task.id,
              taskTitle: task.title,
              channel: o.channel,
              recipient: o.recipient || 'unknown',
              message,
              deliveryStatus: o.deliveryStatus,
              provider: o.provider,
              errorMessage: o.errorMessage,
            })
          )
        );

        const sentAtMs = Date.now();
        const nextRunMs = computeNextReminderAtMs(
          {
            frequencyType: task.frequencyType,
            frequencyValue: task.frequencyValue,
            preferredTime: task.preferredTime,
            daysOfWeek: task.daysOfWeek,
          },
          sentAtMs
        );

        await recordTaskReminderSent(
          user.uid,
          task.id,
          nextRunMs,
          sentAtMs,
          task.remindersSentCount + 1
        );

        if (
          settings?.browserNotifications &&
          typeof window !== 'undefined' &&
          'Notification' in window &&
          Notification.permission === 'granted'
        ) {
          new Notification(`Reminder: ${task.title}`, {
            body: `Next ping ${formatRelativeTime(nextRunMs, sentAtMs)}`,
          });
        }

        const anySent = outcomes.some((o) => o.deliveryStatus === 'sent');
        const anyManual = outcomes.some((o) => o.deliveryStatus === 'manual_ready');
        const anyFailed = outcomes.some((o) => o.deliveryStatus === 'failed');

        if (anySent && !anyFailed) {
          showToast(
            `Sent reminder for "${task.title}". Next ping ${formatRelativeTime(nextRunMs, sentAtMs)}.`,
            'success'
          );
        } else if (anyManual) {
          showToast(
            `Reminder ready for "${task.title}". Send via WhatsApp or Email below.`,
            'warning',
            { whatsappUrl, whatsappShareUrl, mailtoUrl }
          );
        } else {
          showToast(
            `Could not send reminder for "${task.title}". Check Delivery Log for details.`,
            'error',
            { whatsappUrl, whatsappShareUrl, mailtoUrl }
          );
        }
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : 'Unable to trigger reminder dispatch.',
          'error'
        );
      } finally {
        inFlightDispatch.current.delete(task.id);
        if (isManual) setSendingTaskId(null);
      }
    },
    [user, isDemo, settings, showToast]
  );

  // Foreground schedule tick every 15s (purely checks loaded local tasks — zero Firestore polling)
  useEffect(() => {
    if (!isActiveWorkspace) return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setNowMs(now);

      if (isDemo || !uid) return;
      if (isWithinQuietHours(settings, now)) return;

      for (const task of tasks) {
        if (task.status === 'done') continue;
        if (task.status === 'snoozed' && task.snoozedUntilMs && task.snoozedUntilMs > now) continue;
        if (task.maxReminders !== null && task.remindersSentCount >= task.maxReminders) continue;
        if (task.nextReminderAtMs <= now && !inFlightDispatch.current.has(task.id)) {
          void dispatchReminder(task, false);
        }
      }
    }, 15_000);

    return () => window.clearInterval(interval);
  }, [isActiveWorkspace, isDemo, uid, tasks, settings, dispatchReminder]);

  // Derived metrics
  const metrics = useMemo(() => {
    const startOfDay = new Date(nowMs);
    startOfDay.setHours(0, 0, 0, 0);
    const active = tasks.filter((t) => t.status !== 'done').length;
    const dueNow = tasks.filter((t) => t.status !== 'done' && t.nextReminderAtMs <= nowMs).length;
    const completed = tasks.filter((t) => t.status === 'done').length;
    const sentToday = logs.filter((l) => l.createdAtMs >= startOfDay.getTime()).length;
    return { active, dueNow, sentToday, completed };
  }, [tasks, logs, nowMs]);

  const activeTasksFiltered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((task) => {
      if (task.status === 'done') return false;
      if (filterTab === 'whatsapp' && task.channel !== 'whatsapp') return false;
      if (filterTab === 'email' && task.channel !== 'email') return false;
      if (filterTab === 'both' && task.channel !== 'both') return false;
      if (filterTab === 'others' && task.reminderTarget !== 'other') return false;
      if (filterTab === 'overdue' && task.nextReminderAtMs > nowMs) return false;
      if (categoryFilter !== 'all' && (task.category || 'general') !== categoryFilter) return false;
      if (!q) return true;
      return (
        task.title.toLowerCase().includes(q) ||
        task.notes.toLowerCase().includes(q) ||
        (task.recipientName || '').toLowerCase().includes(q) ||
        task.recipientEmail.toLowerCase().includes(q) ||
        task.recipientPhone.toLowerCase().includes(q) ||
        getCategoryLabel(task.category).toLowerCase().includes(q)
      );
    });
  }, [tasks, filterTab, categoryFilter, searchQuery, nowMs]);

  const overdueTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'done' && t.nextReminderAtMs <= nowMs),
    [tasks, nowMs]
  );

  const doneTasks = useMemo(
    () =>
      tasks
        .filter((t) => t.status === 'done')
        .sort((a, b) => (b.completedAtMs ?? 0) - (a.completedAtMs ?? 0)),
    [tasks]
  );

  // Google Calendar helpers (access token lives strictly in memory)
  const fetchCalendarEvents = useCallback(async (token: string) => {
    setCalendarLoading(true);
    setCalendarError(null);
    try {
      const items = await listUpcomingCalendarEvents(token, 12);
      setCalendarEvents(items);
    } catch (err) {
      if (err instanceof CalendarAuthError) {
        clearCalendarAccessToken();
        setCalendarConnected(false);
        setCalendarEvents([]);
        setCalendarError(err.message);
      } else {
        setCalendarError(
          err instanceof Error ? err.message : 'Unable to fetch Google Calendar events.'
        );
      }
    } finally {
      setCalendarLoading(false);
    }
  }, []);

  const handleConnectCalendar = useCallback(async () => {
    if (isDemo) {
      showToast('Sign in with Google to connect Google Calendar.', 'warning');
      return;
    }
    setCalendarConnecting(true);
    setCalendarError(null);
    try {
      const token = await connectGoogleCalendar();
      setCalendarConnected(true);
      await fetchCalendarEvents(token);
      showToast('Google Calendar connected.', 'success');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not connect Google Calendar.';
      setCalendarError(msg);
      showToast(msg, 'error');
    } finally {
      setCalendarConnecting(false);
    }
  }, [isDemo, fetchCalendarEvents, showToast]);

  const handleRefreshCalendar = useCallback(() => {
    const token = getCalendarAccessToken();
    if (!token) {
      setCalendarConnected(false);
      void handleConnectCalendar();
      return;
    }
    void fetchCalendarEvents(token);
  }, [fetchCalendarEvents, handleConnectCalendar]);

  useEffect(() => {
    if (activeNav === 'schedule' && calendarConnected && calendarEvents.length === 0 && !calendarLoading && !calendarError) {
      const token = getCalendarAccessToken();
      if (token) {
        void fetchCalendarEvents(token);
      } else {
        setCalendarConnected(false);
      }
    }
  }, [activeNav, calendarConnected, calendarEvents.length, calendarLoading, calendarError, fetchCalendarEvents]);

  const handleConfirmCalendarAction = async () => {
    if (isDemo) {
      setCalendarConfirm(null);
      showToast('Sign in with Google to sync reminders to Google Calendar.', 'warning');
      return;
    }
    if (!user || !calendarConfirm) return;
    const { action, task } = calendarConfirm;
    setCalendarConfirmBusy(true);

    try {
      let token = getCalendarAccessToken();
      if (!token) {
        token = await connectGoogleCalendar();
        setCalendarConnected(true);
      }

      const tz =
        settings?.timezone ||
        (() => {
          try {
            return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
          } catch {
            return 'UTC';
          }
        })();

      if (action === 'create') {
        const created = await createCalendarEventFromTask(token, task, tz);
        await updateTaskCalendarSync(user.uid, task.id, created.eventId, created.htmlLink);
        showToast(`Synced "${task.title}" to Google Calendar.`, 'success');
      } else if (action === 'update' && task.googleCalendarEventId) {
        const updated = await updateCalendarEventFromTask(
          token,
          task.googleCalendarEventId,
          task,
          tz
        );
        await updateTaskCalendarSync(user.uid, task.id, updated.eventId, updated.htmlLink);
        showToast(`Updated "${task.title}" in Google Calendar.`, 'success');
      } else if (action === 'delete' && task.googleCalendarEventId) {
        await deleteCalendarEvent(token, task.googleCalendarEventId);
        await updateTaskCalendarSync(user.uid, task.id, null, null);
        showToast(`Removed "${task.title}" from Google Calendar.`, 'info');
      }

      setCalendarConfirm(null);
      if (activeNav === 'schedule') {
        void fetchCalendarEvents(token);
      }
    } catch (err) {
      if (err instanceof CalendarAuthError) {
        clearCalendarAccessToken();
        setCalendarConnected(false);
        setCalendarEvents([]);
        showToast('Google Calendar session expired. Please reconnect and try again.', 'warning');
      } else {
        showToast(
          err instanceof Error ? err.message : 'Google Calendar action failed.',
          'error'
        );
      }
      setCalendarConfirm(null);
    } finally {
      setCalendarConfirmBusy(false);
    }
  };

  // Handlers
  const handleStartDemo = () => {
    const demo = loadDemoState();
    setSettings(demo.settings);
    setTasks(demo.tasks);
    setContacts(demo.contacts);
    setLogs(demo.logs);
    setDataLoading(false);
    setCalendarConnected(false);
    setCalendarEvents([]);
    setCalendarError(null);
    setActiveNav('active');
    setDemoMode(true);
    showToast('Live Demo active — everything you add or edit stays in this browser.', 'info');
  };

  const handleResetDemo = () => {
    clearDemoState();
    const fresh = createInitialDemoState();
    setSettings(fresh.settings);
    setTasks(fresh.tasks);
    setContacts(fresh.contacts);
    setLogs(fresh.logs);
    setSearchQuery('');
    setFilterTab('all');
    setCategoryFilter('all');
    showToast('Demo data reset to starter examples.', 'info');
  };

  const handleExitDemo = () => {
    setDemoMode(false);
    setMobileMenuOpen(false);
    setDrawerOpen(false);
  };

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      const result = await signInWithGoogle();
      const token = getCalendarAccessToken();
      if (result.user) {
        setDemoMode(false);
        if (token) setCalendarConnected(true);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google sign-in failed.';
      setAuthError(msg);
      if (isDemo) showToast(msg, 'error');
    }
  };

  const handleSignOut = async () => {
    if (isDemo) {
      handleExitDemo();
      return;
    }
    await signOutUser();
  };

  const openNewDrawer = () => {
    setEditingTask(null);
    setDuplicateSource(null);
    setInitialContact(null);
    setInitialEventSeed(null);
    setDrawerOpen(true);
  };

  const openEditDrawer = (task: ReminderTask) => {
    setEditingTask(task);
    setDuplicateSource(null);
    setInitialContact(null);
    setInitialEventSeed(null);
    setDrawerOpen(true);
  };

  const openDuplicateDrawer = (task: ReminderTask) => {
    setEditingTask(null);
    setDuplicateSource(task);
    setInitialContact(null);
    setInitialEventSeed(null);
    setDrawerOpen(true);
  };

  const openRemindContactDrawer = (contact: SavedContact) => {
    setEditingTask(null);
    setDuplicateSource(null);
    setInitialEventSeed(null);
    setInitialContact(contact);
    setDrawerOpen(true);
  };

  const openImportCalendarEventDrawer = (event: GoogleCalendarEventItem) => {
    setEditingTask(null);
    setDuplicateSource(null);
    setInitialContact(null);
    setInitialEventSeed(event);
    setDrawerOpen(true);
  };

  // Saved contacts handlers
  const handleCreateContact = async (draft: ContactDraft) => {
    if (isDemo) {
      const next: SavedContact = {
        id: makeDemoId('demo-contact'),
        ownerId: DEMO_OWNER_ID,
        name: draft.name.trim(),
        relationship: draft.relationship.trim(),
        phone: draft.phone.trim(),
        email: draft.email.trim(),
        preferredLanguage: draft.preferredLanguage || 'en',
      };
      setContacts((prev) => [...prev, next].sort((a, b) => a.name.localeCompare(b.name)));
      showToast(`Saved ${next.name} to People.`, 'success');
      return;
    }
    if (!user) return;
    await createContact(user.uid, draft);
    showToast(`Saved ${draft.name.trim()} to People.`, 'success');
  };

  const handleUpdateContact = async (contactId: string, draft: ContactDraft) => {
    if (isDemo) {
      setContacts((prev) =>
        prev
          .map((c) =>
            c.id === contactId
              ? {
                  ...c,
                  name: draft.name.trim(),
                  relationship: draft.relationship.trim(),
                  phone: draft.phone.trim(),
                  email: draft.email.trim(),
                  preferredLanguage: draft.preferredLanguage || 'en',
                }
              : c
          )
          .sort((a, b) => a.name.localeCompare(b.name))
      );
      showToast(`Updated ${draft.name.trim()}.`, 'success');
      return;
    }
    if (!user) return;
    await updateContact(user.uid, contactId, draft);
    showToast(`Updated ${draft.name.trim()}.`, 'success');
  };

  const handleDeleteContact = async (contactId: string) => {
    if (isDemo) {
      setContacts((prev) => prev.filter((c) => c.id !== contactId));
      showToast('Person removed.', 'info');
      return;
    }
    if (!user) return;
    try {
      await removeContact(user.uid, contactId);
      showToast('Person removed.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to remove person.', 'error');
    }
  };

  const handleSaveTask = async (draft: TaskDraft, existingTaskId?: string) => {
    if (isDemo) {
      if (existingTaskId) {
        setTasks((prev) =>
          sortDemoTasks(
            prev.map((t) =>
              t.id === existingTaskId
                ? {
                    ...t,
                    ...draft,
                    status: t.status === 'done' ? 'active' : t.status,
                  }
                : t
            )
          )
        );
        showToast('Reminder schedule updated.', 'success');
      } else {
        const created: ReminderTask = {
          id: makeDemoId('demo-task'),
          ownerId: DEMO_OWNER_ID,
          ...draft,
          googleCalendarEventId: null,
          googleCalendarHtmlLink: null,
          status: 'active',
          lastSentAtMs: null,
          snoozedUntilMs: null,
          remindersSentCount: 0,
          completedAtMs: null,
        };
        setTasks((prev) => sortDemoTasks([created, ...prev]));
        showToast('Reminder created and scheduled.', 'success');
        setActiveNav('active');
      }
      return;
    }
    if (!user) return;
    if (existingTaskId) {
      await updateTaskDetails(user.uid, existingTaskId, draft);
      showToast('Reminder schedule updated.', 'success');
    } else {
      await createTask(user.uid, draft);
      showToast('Reminder created and scheduled.', 'success');
      setActiveNav('active');
    }
  };

  const handleMarkDone = async (task: ReminderTask) => {
    if (isDemo) {
      setTasks((prev) =>
        sortDemoTasks(
          prev.map((t) =>
            t.id === task.id
              ? { ...t, status: 'done', completedAtMs: Date.now(), snoozedUntilMs: null }
              : t
          )
        )
      );
      showToast(`"${task.title}" marked done. Follow-ups stopped.`, 'success');
      return;
    }
    if (!user) return;
    try {
      await markTaskDone(user.uid, task.id);
      showToast(`"${task.title}" marked done. Follow-ups stopped.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to mark done.', 'error');
    }
  };

  const handleSnooze = async (task: ReminderTask, delayMs: number, label: string) => {
    if (!user && !isDemo) return;
    setSnoozeOpenId(null);
    const target =
      delayMs === -1
        ? (() => {
            const tomorrow = new Date();
            tomorrow.setDate(tomorrow.getDate() + 1);
            tomorrow.setHours(9, 0, 0, 0);
            return tomorrow.getTime();
          })()
        : Date.now() + delayMs;
    if (isDemo) {
      setTasks((prev) =>
        sortDemoTasks(
          prev.map((t) =>
            t.id === task.id
              ? { ...t, status: 'snoozed', snoozedUntilMs: target, nextReminderAtMs: target }
              : t
          )
        )
      );
      showToast(`Snoozed "${task.title}" until ${label}.`, 'info');
      return;
    }
    try {
      await snoozeTask(user!.uid, task.id, target);
      showToast(`Snoozed "${task.title}" until ${label}.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to snooze task.', 'error');
    }
  };

  const handleResume = async (task: ReminderTask) => {
    if (!user && !isDemo) return;
    const nextMs = computeNextReminderAtMs(
      {
        frequencyType: task.frequencyType,
        frequencyValue: task.frequencyValue,
        preferredTime: task.preferredTime,
        daysOfWeek: task.daysOfWeek,
      },
      Date.now()
    );
    if (isDemo) {
      setTasks((prev) =>
        sortDemoTasks(
          prev.map((t) =>
            t.id === task.id
              ? { ...t, status: 'active', snoozedUntilMs: null, nextReminderAtMs: nextMs }
              : t
          )
        )
      );
      showToast(`Resumed "${task.title}". Next ping ${formatRelativeTime(nextMs)}.`, 'success');
      return;
    }
    try {
      await resumeTask(user!.uid, task.id, nextMs);
      showToast(`Resumed "${task.title}". Next ping ${formatRelativeTime(nextMs)}.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to resume task.', 'error');
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    if (!user && !isDemo) return;
    setConfirmDeleteId(null);
    if (isDemo) {
      setTasks((prev) => prev.filter((t) => t.id !== taskId));
      showToast('Reminder deleted.', 'info');
      return;
    }
    try {
      await removeTask(user!.uid, taskId);
      showToast('Reminder deleted.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete task.', 'error');
    }
  };

  const handleCopyMessage = async (task: ReminderTask) => {
    try {
      await navigator.clipboard.writeText(buildReminderMessage(task));
      showToast('Reminder message copied to clipboard.', 'success');
    } catch {
      showToast('Could not access clipboard.', 'error');
    }
  };

  const handleSaveSettings = async (
    next: Omit<DeliverySettings, 'ownerId' | 'createdAt' | 'updatedAt'>
  ) => {
    if (isDemo) {
      setSettings((prev) => ({
        ownerId: DEMO_OWNER_ID,
        ...prev,
        ...next,
      }));
      return;
    }
    if (!user) return;
    await saveDeliverySettings(user.uid, next);
    setSettings((prev) => ({
      ownerId: user.uid,
      ...prev,
      ...next,
    }));
  };

  const handleDeleteLog = async (logId: string) => {
    if (isDemo) {
      setLogs((prev) => prev.filter((l) => l.id !== logId));
      return;
    }
    if (!user) return;
    try {
      await removeDeliveryLog(user.uid, logId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to delete log.', 'error');
    }
  };

  const handleTogglePin = async (task: ReminderTask) => {
    if (isDemo) {
      setTasks((prev) =>
        sortDemoTasks(
          prev.map((t) => (t.id === task.id ? { ...t, isPinned: !t.isPinned } : t))
        )
      );
      showToast(task.isPinned ? 'Unpinned reminder.' : 'Pinned to top.', 'info');
      return;
    }
    if (!user) return;
    try {
      await toggleTaskPin(user.uid, task.id, !task.isPinned);
      showToast(task.isPinned ? 'Unpinned reminder.' : 'Pinned to top.', 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update pin.', 'error');
    }
  };

  const handleToggleSubtask = async (task: ReminderTask, subtaskId: string) => {
    if ((!user && !isDemo) || !Array.isArray(task.subtasks)) return;
    const nextSubtasks: SubtaskItem[] = task.subtasks.map((st) =>
      st.id === subtaskId ? { ...st, done: !st.done } : st
    );
    if (isDemo) {
      setTasks((prev) =>
        prev.map((t) => (t.id === task.id ? { ...t, subtasks: nextSubtasks } : t))
      );
      return;
    }
    try {
      await updateTaskSubtasks(user!.uid, task.id, nextSubtasks);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to update checklist.', 'error');
    }
  };

  const toggleExpandSubtasks = (taskId: string) => {
    setExpandedSubtasksIds((prev) => {
      const next = new Set(prev);
      if (next.has(taskId)) next.delete(taskId);
      else next.add(taskId);
      return next;
    });
  };

  const handleQuickAdd = async () => {
    if (!user && !isDemo) return;
    const clean = quickTitle.trim();
    if (!clean) return;

    const defaultChannel = settings?.defaultChannel || 'email';
    const hasEmail = Boolean(settings?.email);
    const hasPhone = Boolean(settings?.whatsappNumber);

    if ((defaultChannel === 'email' || defaultChannel === 'both') && !hasEmail) {
      setEditingTask(null);
      setDuplicateSource(null);
      setDrawerOpen(true);
      showToast('Add your email address in the reminder drawer or Channels first.', 'warning');
      return;
    }
    if ((defaultChannel === 'whatsapp' || defaultChannel === 'both') && !hasPhone) {
      setEditingTask(null);
      setDuplicateSource(null);
      setDrawerOpen(true);
      showToast('Add your WhatsApp number in the reminder drawer or Channels first.', 'warning');
      return;
    }

    const scheduleMap = {
      '15m': { frequencyType: 'minutes' as const, frequencyValue: 15 },
      '1h': { frequencyType: 'hourly' as const, frequencyValue: 1 },
      '2h': { frequencyType: 'hourly' as const, frequencyValue: 2 },
      daily: { frequencyType: 'daily' as const, frequencyValue: 1 },
    };
    const chosen = scheduleMap[quickCadence];

    const draft: TaskDraft = {
      title: clean,
      notes: '',
      language: settings?.preferredLanguage || 'en',
      category: categoryFilter !== 'all' ? categoryFilter : 'general',
      isPinned: false,
      subtasks: [],
      reminderTarget: 'self',
      recipientName: '',
      channel: defaultChannel,
      recipientEmail: settings?.email || '',
      recipientPhone: settings?.whatsappNumber || '',
      frequencyType: chosen.frequencyType,
      frequencyValue: chosen.frequencyValue,
      preferredTime: '09:00',
      daysOfWeek: [],
      priority: 'medium',
      nextReminderAtMs: computeNextReminderAtMs({
        frequencyType: chosen.frequencyType,
        frequencyValue: chosen.frequencyValue,
        preferredTime: '09:00',
        daysOfWeek: [],
      }),
      maxReminders: null,
      customMessage: '',
    };

    if (isDemo) {
      const created: ReminderTask = {
        id: makeDemoId('demo-task'),
        ownerId: DEMO_OWNER_ID,
        ...draft,
        googleCalendarEventId: null,
        googleCalendarHtmlLink: null,
        status: 'active',
        lastSentAtMs: null,
        snoozedUntilMs: null,
        remindersSentCount: 0,
        completedAtMs: null,
      };
      setTasks((prev) => sortDemoTasks([created, ...prev]));
      setQuickTitle('');
      showToast('Quick reminder scheduled.', 'success');
      return;
    }

    setQuickAdding(true);
    try {
      await createTask(user!.uid, draft);
      setQuickTitle('');
      showToast('Quick reminder scheduled.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add reminder.', 'error');
    } finally {
      setQuickAdding(false);
    }
  };

  const handleSnoozeAllDue = async () => {
    if ((!user && !isDemo) || overdueTasks.length === 0) return;
    const target = Date.now() + 3_600_000;
    if (isDemo) {
      const dueIds = new Set(overdueTasks.map((t) => t.id));
      setTasks((prev) =>
        sortDemoTasks(
          prev.map((t) =>
            dueIds.has(t.id)
              ? { ...t, status: 'snoozed', snoozedUntilMs: target, nextReminderAtMs: target }
              : t
          )
        )
      );
      showToast(`Snoozed ${overdueTasks.length} overdue reminders by 1 hour.`, 'info');
      return;
    }
    setBulkBusy(true);
    try {
      await Promise.all(overdueTasks.map((t) => snoozeTask(user!.uid, t.id, target)));
      showToast(`Snoozed ${overdueTasks.length} overdue reminders by 1 hour.`, 'info');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to snooze overdue tasks.', 'error');
    } finally {
      setBulkBusy(false);
    }
  };

  const handleSendAllDue = async () => {
    if ((!user && !isDemo) || overdueTasks.length === 0) return;
    setBulkBusy(true);
    try {
      for (const task of overdueTasks) {
        await dispatchReminder(task, false);
      }
      showToast(`Processed ${overdueTasks.length} overdue reminders.`, 'success');
    } finally {
      setBulkBusy(false);
    }
  };

  // Global keyboard shortcuts (N = New Reminder, / = Search, Escape = Close)
  useEffect(() => {
    if (!isActiveWorkspace) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const isInput = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';

      if (e.key === 'Escape') {
        setDrawerOpen(false);
        setSnoozeOpenId(null);
        setCalendarMenuTaskId(null);
        setConfirmDeleteId(null);
        if (!calendarConfirmBusy) setCalendarConfirm(null);
        setMobileMenuOpen(false);
        return;
      }
      if (isInput || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === 'n' || e.key === 'N') {
        e.preventDefault();
        openNewDrawer();
      } else if (e.key === '/') {
        e.preventDefault();
        setActiveNav('active');
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isActiveWorkspace, calendarConfirmBusy]);

  // Close open row menus (Snooze / Calendar) when clicking outside them
  useEffect(() => {
    if (!snoozeOpenId && !calendarMenuTaskId) return;
    const handleOutsideClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('[data-row-menu="true"]')) return;
      setSnoozeOpenId(null);
      setCalendarMenuTaskId(null);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [snoozeOpenId, calendarMenuTaskId]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm text-slate-500">Loading PingUntil...</div>
      </div>
    );
  }

  if (!isActiveWorkspace) {
    return (
      <SignInScreen
        onSignIn={handleSignIn}
        onStartDemo={handleStartDemo}
        errorMessage={authError}
      />
    );
  }

  const pageMeta: Record<NavSection, { title: string; subtitle: string }> = {
    active: {
      title: 'Active Reminders',
      subtitle: 'Repeating tasks for yourself or loved ones that keep pinging until marked done.',
    },
    schedule: {
      title: 'Upcoming Schedule',
      subtitle: 'Sync with Google Calendar and view your upcoming WhatsApp and email nudges.',
    },
    contacts: {
      title: 'People',
      subtitle: 'Saved family members and teammates for direct WhatsApp and email reminders.',
    },
    logs: {
      title: 'Delivery Log',
      subtitle: 'Every dispatched, manual-ready, or failed reminder attempt.',
    },
    done: {
      title: 'Done Archive',
      subtitle: 'Completed tasks whose reminder schedules have stopped.',
    },
    settings: {
      title: 'Channels & Preferences',
      subtitle: 'Configure default email, WhatsApp number, quiet hours, and dispatch status.',
    },
  };

  const currentMeta = pageMeta[activeNav];
  const quietActive = isWithinQuietHours(settings, nowMs);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile sidebar backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/30 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-slate-900 text-slate-200 flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-6 flex items-center justify-between border-b border-slate-800 shrink-0">
          <span className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap">
            PingUntil
          </span>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation"
            className="p-1.5 text-slate-400 hover:text-white lg:hidden"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            const count =
              item.id === 'active'
                ? metrics.active
                : item.id === 'contacts'
                  ? contacts.length
                  : item.id === 'done'
                    ? metrics.completed
                    : null;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveNav(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-teal-600/20 text-white'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-white'
                }`}
              >
                <span className="inline-flex items-center gap-2.5 min-w-0 truncate">
                  <Icon
                    className={`w-4 h-4 shrink-0 ${active ? 'text-teal-400' : 'text-slate-500'}`}
                  />
                  <span className="truncate">{item.label}</span>
                </span>
                {count !== null && (
                  <span
                    className={`font-mono tabular-nums text-xs shrink-0 ${
                      active ? 'text-teal-300' : 'text-slate-500'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-3 shrink-0">
          {quietActive && (
            <p className="text-xs text-amber-200 bg-amber-950/60 border border-amber-800/60 rounded-md px-3 py-2">
              Quiet hours active ({settings?.quietHoursStart}–{settings?.quietHoursEnd})
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            {isDemo ? (
              <div className="w-full space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">Live Demo</p>
                    <p className="text-[11px] text-slate-400 truncate">Saved in this browser</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExitDemo}
                    title="Exit demo"
                    aria-label="Exit demo"
                    className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors shrink-0"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSignIn()}
                    className="flex-1 px-2.5 py-1.5 text-xs font-semibold text-slate-900 bg-white rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap"
                  >
                    Sign in
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDemo}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-300 bg-slate-800 rounded-md hover:bg-slate-700 hover:text-white transition-colors whitespace-nowrap"
                  >
                    Reset
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="flex items-center gap-2.5 min-w-0">
                  {user?.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName || 'Account avatar'}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover border border-slate-700 shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-teal-600 text-white text-xs font-semibold flex items-center justify-center shrink-0">
                      {(user?.displayName || user?.email || 'U').slice(0, 1).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-white truncate">
                      {user?.displayName || 'Signed in'}
                    </p>
                    <p className="text-[11px] text-slate-400 truncate">{user?.email}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-md transition-colors shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </>
            )}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 px-4 sm:px-8 bg-white border-b border-slate-200 flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation"
              className="p-2 -ml-2 text-slate-600 hover:text-slate-900 lg:hidden"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 truncate">
                {currentMeta.title}
              </h1>
            </div>
          </div>

          <button
            type="button"
            onClick={openNewDrawer}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <Plus className="w-4 h-4" />
            New Reminder
          </button>
        </header>

        {isDemo && (
          <div className="px-4 sm:px-8 py-2 bg-teal-50 border-b border-teal-200/80 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-950">
            <span>
              <strong>Live Demo mode</strong> — create, edit, snooze, and share reminders locally in this browser. Sign in with Google to save to the cloud or connect Calendar.
            </span>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleResetDemo}
                className="font-medium text-teal-800 hover:underline whitespace-nowrap"
              >
                Reset demo
              </button>
              <span aria-hidden="true" className="text-teal-300">|</span>
              <button
                type="button"
                onClick={() => void handleSignIn()}
                className="font-semibold text-teal-900 hover:underline whitespace-nowrap"
              >
                Sign in with Google
              </button>
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6">
          <p className="text-sm text-slate-600 -mt-2">{currentMeta.subtitle}</p>

          {/* Compact single-surface KPI strip */}
          {activeNav === 'active' && (
            <section
              aria-label="Reminder summary"
              className="grid grid-cols-2 sm:grid-cols-4 bg-white border border-slate-200 rounded-xl divide-y sm:divide-y-0 sm:divide-x divide-slate-200 shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
            >
              <div className="px-5 py-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">Active Tasks</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                    {metrics.active}
                  </p>
                </div>
                <div className="w-9 h-9 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                  <BellRing className="w-4 h-4" />
                </div>
              </div>
              <div className="px-5 py-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">Due Now</p>
                  <p
                    className={`font-mono tabular-nums text-2xl font-semibold ${
                      metrics.dueNow > 0 ? 'text-red-700' : 'text-slate-900'
                    }`}
                  >
                    {metrics.dueNow}
                  </p>
                </div>
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                    metrics.dueNow > 0 ? 'bg-red-50 text-red-700' : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  <Clock className="w-4 h-4" />
                </div>
              </div>
              <div className="px-5 py-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">Sent Today</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-slate-900">
                    {metrics.sentToday}
                  </p>
                </div>
                <div className="w-9 h-9 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                  <Send className="w-4 h-4" />
                </div>
              </div>
              <div className="px-5 py-4 flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">Completed</p>
                  <p className="font-mono tabular-nums text-2xl font-semibold text-teal-800">
                    {metrics.completed}
                  </p>
                </div>
                <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
            </section>
          )}

          {/* Active Reminders View */}
          {activeNav === 'active' && (
            <section className="space-y-4">
              {/* Quick-Add Bar */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleQuickAdd();
                }}
                className="flex flex-wrap sm:flex-nowrap items-center gap-2 bg-white border border-slate-200 rounded-xl p-2 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <Plus className="w-4 h-4 text-slate-400 ml-2 shrink-0 hidden sm:block" />
                <input
                  type="text"
                  dir="auto"
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder="Quick add a repeating task in any language... (Press N for full editor)"
                  className="flex-1 min-w-[200px] px-2 py-2 text-sm text-slate-900 placeholder:text-slate-400 bg-transparent focus:outline-none"
                />
                <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg shrink-0">
                  {(['15m', '1h', '2h', 'daily'] as const).map((cad) => (
                    <button
                      key={cad}
                      type="button"
                      onClick={() => setQuickCadence(cad)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        quickCadence === cad
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cad === 'daily' ? 'Daily' : cad}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={quickAdding || !quickTitle.trim()}
                  className="px-4 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  {quickAdding ? 'Adding...' : 'Add'}
                </button>
              </form>

              {/* Due Now Batch Actions Banner */}
              {overdueTasks.length >= 2 && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-sm">
                  <span className="font-medium text-red-900">
                    <span className="font-mono tabular-nums font-semibold">
                      {overdueTasks.length}
                    </span>{' '}
                    reminders are due now
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleSnoozeAllDue()}
                      className="px-3 py-1.5 text-xs font-medium text-red-900 bg-white border border-red-200 rounded-md hover:bg-red-100 disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      Snooze all +1h
                    </button>
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleSendAllDue()}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-red-700 rounded-md hover:bg-red-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                    >
                      {bulkBusy ? 'Working...' : 'Send all due'}
                    </button>
                  </div>
                </div>
              )}

              {/* Search + Category + Segmented Filters */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
                  {FILTER_TABS.map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      onClick={() => setFilterTab(tab.value)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        filterTab === tab.value
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <select
                    aria-label="Filter by category"
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value as 'all' | TaskCategory)}
                    className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg text-slate-700 focus:border-teal-700 focus:outline-none"
                  >
                    <option value="all">All categories</option>
                    {TASK_CATEGORIES.map((cat) => (
                      <option key={cat.value} value={cat.value}>
                        {cat.label}
                      </option>
                    ))}
                  </select>

                  <div className="relative flex-1 sm:flex-initial sm:w-56">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      ref={searchInputRef}
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search... (/)"
                      className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {dataLoading ? (
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {[1, 2, 3].map((row) => (
                    <div key={row} className="px-5 py-4 animate-pulse flex items-center gap-4">
                      <div className="w-5 h-5 rounded-full bg-slate-200 shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="h-4 bg-slate-200 rounded w-1/3" />
                        <div className="h-3 bg-slate-100 rounded w-1/2" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : activeTasksFiltered.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                  <BellRing className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                  <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
                    {tasks.filter((t) => t.status !== 'done').length === 0
                      ? 'No active reminders yet'
                      : 'No reminders match your filter'}
                  </h2>
                  <p className="text-sm text-slate-600 mb-5 max-w-sm mx-auto">
                    {tasks.filter((t) => t.status !== 'done').length === 0
                      ? 'Add your first repeating task and choose whether to be reminded on WhatsApp, email, or both until it is done.'
                      : 'Try clearing the search query or switching to the All tab.'}
                  </p>
                  {tasks.filter((t) => t.status !== 'done').length === 0 ? (
                    <button
                      type="button"
                      onClick={openNewDrawer}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
                    >
                      <Plus className="w-4 h-4" />
                      Create First Reminder
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setFilterTab('all');
                        setCategoryFilter('all');
                      }}
                      className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                    >
                      Clear filters
                    </button>
                  )}
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {activeTasksFiltered.map((task) => {
                    const isOverdue = task.nextReminderAtMs <= nowMs;
                    const isSnoozed = task.status === 'snoozed';
                    const message = buildReminderMessage(task);
                    const waUrl =
                      task.channel === 'whatsapp' || task.channel === 'both'
                        ? buildWhatsAppUrl(task.recipientPhone, message)
                        : null;
                    const waShareUrl = buildWhatsAppShareUrl(message);
                    const mailUrl =
                      task.channel === 'email' || task.channel === 'both'
                        ? buildMailtoUrl(task.recipientEmail, buildReminderSubject(task), message)
                        : null;

                    return (
                      <div
                        key={task.id}
                        className="px-4 sm:px-5 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-start gap-3.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() => void handleMarkDone(task)}
                            title="Mark done and stop reminders"
                            aria-label={`Mark ${task.title} as done`}
                            className="mt-0.5 w-6 h-6 rounded-full border-2 border-slate-300 hover:border-teal-700 hover:bg-teal-50 flex items-center justify-center text-transparent hover:text-teal-700 transition-colors shrink-0"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
                              <button
                                type="button"
                                dir="auto"
                                onClick={() => openEditDrawer(task)}
                                className="font-medium text-sm sm:text-[15px] text-slate-900 hover:text-teal-700 text-left transition-colors"
                              >
                                {task.title}
                              </button>
                              {task.isPinned && (
                                <span className="text-xs font-medium text-teal-800 inline-flex items-center gap-0.5">
                                  <Pin className="w-3 h-3" />
                                  Pinned
                                </span>
                              )}
                              {task.priority === 'high' && (
                                <span className="text-xs font-medium text-red-700">
                                  High priority
                                </span>
                              )}
                              {isSnoozed && (
                                <span className="text-xs font-medium text-amber-700 inline-flex items-center gap-1">
                                  <PauseCircle className="w-3 h-3" />
                                  Snoozed
                                </span>
                              )}
                            </div>

                            {task.notes && (
                              <p dir="auto" className="text-xs text-slate-600 mt-0.5 line-clamp-1">
                                {task.notes}
                              </p>
                            )}

                            {/* Clean unboxed inline metadata */}
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 mt-1.5">
                              <span className="text-slate-700 font-medium">
                                {formatChannelLabel(task.channel)}
                              </span>
                              {task.reminderTarget === 'other' && task.recipientName && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-medium text-teal-800">
                                    For {task.recipientName}
                                  </span>
                                </>
                              )}
                              {task.category && task.category !== 'general' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{getCategoryLabel(task.category)}</span>
                                </>
                              )}
                              {task.language && task.language !== 'en' && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>{getLanguageOption(task.language).nativeName}</span>
                                </>
                              )}
                              <span aria-hidden="true">·</span>
                              <span dir="auto">
                                {getLocalizedFrequencyLabel(
                                  task.frequencyType,
                                  task.frequencyValue,
                                  task.preferredTime,
                                  task.daysOfWeek,
                                  task.language
                                )}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`font-mono tabular-nums font-medium ${
                                  isOverdue ? 'text-red-700' : 'text-slate-700'
                                }`}
                              >
                                {formatRelativeTime(task.nextReminderAtMs, nowMs)}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">
                                {task.remindersSentCount}
                                {task.maxReminders !== null ? `/${task.maxReminders}` : ''} sent
                              </span>
                              {task.maxReminders !== null &&
                                task.remindersSentCount >= task.maxReminders && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="text-amber-700 font-medium">Cap reached</span>
                                  </>
                                )}
                              {task.googleCalendarHtmlLink && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <a
                                    href={task.googleCalendarHtmlLink}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-0.5 text-teal-700 hover:underline font-medium"
                                  >
                                    <Calendar className="w-3 h-3" />
                                    Calendar
                                  </a>
                                </>
                              )}
                            </div>

                            {task.maxReminders !== null && (
                              <div className="mt-2 h-1 w-32 bg-slate-100 rounded-full overflow-hidden">
                                <div
                                  className="h-full bg-teal-600 rounded-full transition-all"
                                  style={{
                                    width: `${Math.min(
                                      100,
                                      Math.round((task.remindersSentCount / task.maxReminders) * 100)
                                    )}%`,
                                  }}
                                />
                              </div>
                            )}

                            {/* Expandable inline checklist subtasks */}
                            {Array.isArray(task.subtasks) && task.subtasks.length > 0 && (
                              <div className="mt-2">
                                <button
                                  type="button"
                                  onClick={() => toggleExpandSubtasks(task.id)}
                                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-teal-800 transition-colors"
                                >
                                  {expandedSubtasksIds.has(task.id) ? (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronRight className="w-3.5 h-3.5" />
                                  )}
                                  <span className="font-mono tabular-nums">
                                    {task.subtasks.filter((s) => s.done).length}/{task.subtasks.length}
                                  </span>
                                  <span>steps done</span>
                                </button>

                                {expandedSubtasksIds.has(task.id) && (
                                  <ul className="mt-2 space-y-1.5 pl-1">
                                    {task.subtasks.map((st) => (
                                      <li key={st.id}>
                                        <label className="inline-flex items-center gap-2 text-xs cursor-pointer text-slate-700 hover:text-slate-900">
                                          <input
                                            type="checkbox"
                                            checked={st.done}
                                            onChange={() => void handleToggleSubtask(task, st.id)}
                                            className="w-3.5 h-3.5 accent-teal-700 rounded"
                                          />
                                          <span
                                            dir="auto"
                                            className={st.done ? 'line-through text-slate-400' : ''}
                                          >
                                            {st.title}
                                          </span>
                                        </label>
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Actions */}
                        <div className="flex flex-wrap items-center gap-1.5 pl-9 lg:pl-0 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleTogglePin(task)}
                            title={task.isPinned ? 'Unpin reminder' : 'Pin reminder'}
                            aria-label={task.isPinned ? 'Unpin reminder' : 'Pin reminder'}
                            className={`p-2 rounded-md transition-colors ${
                              task.isPinned
                                ? 'text-teal-700 bg-teal-50 hover:bg-teal-100'
                                : 'text-slate-400 hover:text-slate-900 hover:bg-slate-100'
                            }`}
                          >
                            <Pin className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            disabled={sendingTaskId === task.id}
                            onClick={() => void dispatchReminder(task, true)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 rounded-md hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {sendingTaskId === task.id ? 'Sending...' : 'Send Now'}
                          </button>

                          {waUrl && (
                            <a
                              href={waUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Open WhatsApp message"
                              aria-label="Open WhatsApp message"
                              className="p-2 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-md border border-slate-200 transition-colors"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}

                          <a
                            href={waShareUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="Share to WhatsApp group"
                            aria-label="Share to WhatsApp group"
                            className="p-2 text-slate-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-md border border-slate-200 transition-colors"
                          >
                            <Share2 className="w-3.5 h-3.5" />
                          </a>

                          {mailUrl && (
                            <a
                              href={mailUrl}
                              title="Open email draft"
                              aria-label="Open email draft"
                              className="p-2 text-slate-600 hover:text-teal-800 hover:bg-teal-50 rounded-md border border-slate-200 transition-colors"
                            >
                              <Mail className="w-3.5 h-3.5" />
                            </a>
                          )}

                          {task.googleCalendarEventId ? (
                            <div className="relative" data-row-menu="true">
                              <button
                                type="button"
                                onClick={() =>
                                  setCalendarMenuTaskId(
                                    calendarMenuTaskId === task.id ? null : task.id
                                  )
                                }
                                title="Google Calendar sync options"
                                aria-label="Google Calendar sync options"
                                className="p-2 text-teal-700 bg-teal-50 hover:bg-teal-100 rounded-md border border-teal-200 transition-colors"
                              >
                                <Calendar className="w-3.5 h-3.5" />
                              </button>
                              {calendarMenuTaskId === task.id && (
                                <div className="absolute right-0 mt-1 w-48 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-20 text-xs">
                                  {task.googleCalendarHtmlLink && (
                                    <a
                                      href={task.googleCalendarHtmlLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      onClick={() => setCalendarMenuTaskId(null)}
                                      className="flex items-center gap-2 w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50"
                                    >
                                      <ExternalLink className="w-3.5 h-3.5" />
                                      Open in Calendar
                                    </a>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCalendarMenuTaskId(null);
                                      setCalendarConfirm({ action: 'update', task });
                                    }}
                                    className="flex items-center gap-2 w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50"
                                  >
                                    <Calendar className="w-3.5 h-3.5" />
                                    Update Calendar event
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setCalendarMenuTaskId(null);
                                      setCalendarConfirm({ action: 'delete', task });
                                    }}
                                    className="flex items-center gap-2 w-full text-left px-3 py-2 text-red-700 hover:bg-red-50"
                                  >
                                    <CalendarX className="w-3.5 h-3.5" />
                                    Remove from Calendar
                                  </button>
                                </div>
                              )}
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCalendarConfirm({ action: 'create', task })}
                              title="Sync to Google Calendar"
                              aria-label="Sync to Google Calendar"
                              className="p-2 text-slate-600 hover:text-teal-800 hover:bg-teal-50 rounded-md border border-slate-200 transition-colors"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {isSnoozed ? (
                            <button
                              type="button"
                              onClick={() => void handleResume(task)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                            >
                              <Play className="w-3.5 h-3.5" />
                              Resume
                            </button>
                          ) : (
                            <div className="relative" data-row-menu="true">
                              <button
                                type="button"
                                onClick={() =>
                                  setSnoozeOpenId(snoozeOpenId === task.id ? null : task.id)
                                }
                                title="Snooze reminder"
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                Snooze
                              </button>
                              {snoozeOpenId === task.id && (
                                <div className="absolute right-0 mt-1 w-40 bg-white border border-slate-200 rounded-lg shadow-lg py-1 z-20 text-xs">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleSnooze(task, 15 * 60_000, 'in 15 min')
                                    }
                                    className="w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50"
                                  >
                                    15 minutes
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleSnooze(task, 3_600_000, 'in 1 hour')
                                    }
                                    className="w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50"
                                  >
                                    1 hour
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleSnooze(task, 3 * 3_600_000, 'in 3 hours')
                                    }
                                    className="w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50"
                                  >
                                    3 hours
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void handleSnooze(task, -1, 'tomorrow at 09:00')
                                    }
                                    className="w-full text-left px-3 py-2 text-slate-700 hover:bg-slate-50"
                                  >
                                    Tomorrow 09:00
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          <button
                            type="button"
                            onClick={() => void handleCopyMessage(task)}
                            title="Copy message"
                            aria-label="Copy message"
                            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => openEditDrawer(task)}
                            title="Edit reminder"
                            aria-label="Edit reminder"
                            className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>

                          {confirmDeleteId === task.id ? (
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => void handleDeleteTask(task.id)}
                                className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-700 rounded-md hover:bg-red-800 whitespace-nowrap"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2 py-1.5 text-xs text-slate-600 hover:text-slate-900"
                              >
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(task.id)}
                              title="Delete reminder"
                              aria-label="Delete reminder"
                              className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* Upcoming Schedule View */}
          {activeNav === 'schedule' && (
            <ScheduleView
              tasks={tasks}
              nowMs={nowMs}
              sendingTaskId={sendingTaskId}
              calendarConnected={calendarConnected}
              calendarConnecting={calendarConnecting}
              calendarEvents={calendarEvents}
              calendarLoading={calendarLoading}
              calendarError={calendarError}
              onConnectCalendar={() => void handleConnectCalendar()}
              onRefreshCalendar={handleRefreshCalendar}
              onImportCalendarEvent={openImportCalendarEventDrawer}
              onSendNow={(task) => void dispatchReminder(task, true)}
              onMarkDone={(task) => void handleMarkDone(task)}
              onEdit={openEditDrawer}
              onCreateNew={openNewDrawer}
            />
          )}

          {/* People / Saved Contacts View */}
          {activeNav === 'contacts' && (
            <ContactsView
              contacts={contacts}
              defaultLanguage={settings?.preferredLanguage || 'en'}
              onCreateContact={handleCreateContact}
              onUpdateContact={handleUpdateContact}
              onDeleteContact={handleDeleteContact}
              onRemindContact={openRemindContactDrawer}
            />
          )}

          {/* Delivery Log View */}
          {activeNav === 'logs' && (
            <DeliveryLogView
              logs={logs}
              onDeleteLog={(logId) => void handleDeleteLog(logId)}
            />
          )}

          {/* Done Archive View */}
          {activeNav === 'done' && (
            <section className="space-y-4">
              {doneTasks.length > 0 && (
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono tabular-nums text-xs text-slate-500">
                    {doneTasks.length} completed {doneTasks.length === 1 ? 'task' : 'tasks'}
                  </span>
                  <button
                    type="button"
                    onClick={() => exportTasksToCsv(doneTasks, 'pinguntil-completed')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export CSV
                  </button>
                </div>
              )}
              {doneTasks.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
                  <CheckCircle2 className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                  <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
                    No completed reminders yet
                  </h2>
                  <p className="text-sm text-slate-600 max-w-sm mx-auto">
                    Check off any active task once it is finished to stop its reminders and archive it here.
                  </p>
                </div>
              ) : (
                <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
                  {doneTasks.map((task) => (
                    <div
                      key={task.id}
                      className="px-5 py-4 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4"
                    >
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <CheckCircle2 className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-700 line-through truncate">
                            {task.title}
                          </p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {task.completedAtMs
                              ? `Completed ${formatDateTimeShort(task.completedAtMs)}`
                              : 'Completed'}
                            <span aria-hidden="true"> · </span>
                            {formatChannelLabel(task.channel)}
                            {task.reminderTarget === 'other' && task.recipientName && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <span>For {task.recipientName}</span>
                              </>
                            )}
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">
                              {task.remindersSentCount} reminders sent
                            </span>
                            {task.googleCalendarHtmlLink && (
                              <>
                                <span aria-hidden="true"> · </span>
                                <a
                                  href={task.googleCalendarHtmlLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-0.5 text-teal-700 hover:underline font-medium"
                                >
                                  <Calendar className="w-3 h-3" />
                                  Calendar
                                </a>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => openDuplicateDrawer(task)}
                          className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                        >
                          Duplicate
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTask(task.id)}
                          aria-label="Delete archived task"
                          className="p-2 text-slate-400 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Channels & Preferences View */}
          {activeNav === 'settings' && (
            <SettingsView
              settings={settings}
              providerStatus={providerStatus}
              onSave={handleSaveSettings}
            />
          )}
        </main>
      </div>

      {/* Create / Edit / Duplicate Drawer */}
      <TaskDrawer
        open={drawerOpen}
        editingTask={editingTask}
        duplicateSource={duplicateSource}
        initialContact={initialContact}
        initialEventSeed={initialEventSeed}
        contacts={contacts}
        settings={settings}
        onClose={() => setDrawerOpen(false)}
        onSave={handleSaveTask}
        onSaveContactFromDrawer={handleCreateContact}
      />

      {/* Explicit Confirmation Modal for Google Calendar mutations */}
      <ConfirmModal
        open={Boolean(calendarConfirm)}
        title={
          calendarConfirm?.action === 'delete'
            ? 'Remove from Google Calendar?'
            : calendarConfirm?.action === 'update'
              ? 'Update Google Calendar event?'
              : 'Add to Google Calendar?'
        }
        description={
          calendarConfirm
            ? calendarConfirm.action === 'delete'
              ? `This will permanently delete the linked Google Calendar event for "${calendarConfirm.task.title}". Your PingUntil reminder itself will stay active.`
              : calendarConfirm.action === 'update'
                ? `This will update the title, schedule, and notes of the linked Google Calendar event for "${calendarConfirm.task.title}".`
                : `This will create an event on your primary Google Calendar for "${calendarConfirm.task.title}"${
                    calendarConfirm.task.frequencyType === 'daily' ||
                    calendarConfirm.task.frequencyType === 'weekly'
                      ? ` repeating ${calendarConfirm.task.frequencyType}.`
                      : ` scheduled at ${formatDateTimeShort(calendarConfirm.task.nextReminderAtMs)} (Google Calendar does not support hourly/minute recurrence, so the repeat schedule is included in the event notes).`
                  }`
            : ''
        }
        confirmLabel={
          calendarConfirm?.action === 'delete'
            ? 'Remove Event'
            : calendarConfirm?.action === 'update'
              ? 'Update Event'
              : 'Add to Calendar'
        }
        destructive={calendarConfirm?.action === 'delete'}
        busy={calendarConfirmBusy}
        onConfirm={() => void handleConfirmCalendarAction()}
        onCancel={() => {
          if (!calendarConfirmBusy) setCalendarConfirm(null);
        }}
      />

      {/* Toast Feedback */}
      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border px-4 py-3 shadow-lg text-sm flex flex-col gap-2 ${
            toast.tone === 'error'
              ? 'bg-red-50 border-red-200 text-red-900'
              : toast.tone === 'warning'
                ? 'bg-amber-50 border-amber-200 text-amber-900'
                : toast.tone === 'success'
                  ? 'bg-teal-50 border-teal-200 text-teal-900'
                  : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="leading-snug">{toast.text}</p>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="text-slate-500 hover:text-slate-900 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          {(toast.whatsappUrl || toast.whatsappShareUrl || toast.mailtoUrl) && (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              {toast.whatsappUrl && (
                <a
                  href={toast.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold underline hover:no-underline whitespace-nowrap"
                >
                  Open WhatsApp
                </a>
              )}
              {toast.whatsappShareUrl && (
                <a
                  href={toast.whatsappShareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold underline hover:no-underline whitespace-nowrap"
                >
                  Share to Group
                </a>
              )}
              {toast.mailtoUrl && (
                <a
                  href={toast.mailtoUrl}
                  className="text-xs font-semibold underline hover:no-underline whitespace-nowrap"
                >
                  Open Email
                </a>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
