export type ReminderChannel = 'email' | 'whatsapp' | 'both';
export type LogChannel = 'email' | 'whatsapp';
export type FrequencyType = 'minutes' | 'hourly' | 'daily' | 'weekly';
export type TaskPriority = 'low' | 'medium' | 'high';
export type TaskStatus = 'active' | 'snoozed' | 'done';
export type DeliveryStatus = 'sent' | 'manual_ready' | 'failed';
export type NavSection = 'active' | 'schedule' | 'contacts' | 'logs' | 'done' | 'settings';
export type ReminderTarget = 'self' | 'other';
export type TaskCategory =
  | 'general'
  | 'work'
  | 'personal'
  | 'health'
  | 'finance'
  | 'family'
  | 'errands';

export interface SubtaskItem {
  id: string;
  title: string;
  done: boolean;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export const FIELD_LIMITS = {
  idMax: 128,
  displayNameMax: 100,
  photoUrlMax: 500,
  titleMax: 160,
  notesMax: 2000,
  emailMax: 254,
  phoneMax: 20,
  timezoneMax: 64,
  customMessageMax: 600,
  logMessageMax: 1000,
  providerMax: 60,
  errorMessageMax: 500,
  maxDaysList: 7,
  maxSubtasks: 15,
  subtaskTitleMax: 120,
  frequencyMin: 1,
  frequencyMax: 1440,
  maxRemindersCap: 1000,
  contactNameMax: 80,
  relationshipMax: 40,
  calendarEventIdMax: 256,
  calendarLinkMax: 500,
} as const;

export const VALIDATION_PATTERNS = {
  email: /^[^@\s]+@[^@\s]+\.[^@\s]+$/,
  phone: /^\+?[0-9]{7,15}$/,
  timeHHMM: /^([01][0-9]|2[0-3]):[0-5][0-9]$/,
  id: /^[a-zA-Z0-9_\-]+$/,
} as const;

export interface DeliverySettings {
  ownerId: string;
  email: string;
  whatsappNumber: string;
  defaultChannel: ReminderChannel;
  preferredLanguage?: string;
  timezone: string;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  browserNotifications: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ReminderTask {
  id: string;
  ownerId: string;
  title: string;
  notes: string;
  language?: string;
  category?: TaskCategory;
  isPinned?: boolean;
  subtasks?: SubtaskItem[];
  reminderTarget?: ReminderTarget;
  recipientName?: string;
  googleCalendarEventId?: string | null;
  googleCalendarHtmlLink?: string | null;
  channel: ReminderChannel;
  recipientEmail: string;
  recipientPhone: string;
  frequencyType: FrequencyType;
  frequencyValue: number;
  preferredTime: string;
  daysOfWeek: number[];
  priority: TaskPriority;
  status: TaskStatus;
  nextReminderAtMs: number;
  lastSentAtMs: number | null;
  snoozedUntilMs: number | null;
  remindersSentCount: number;
  maxReminders: number | null;
  customMessage: string;
  completedAtMs: number | null;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TaskDraft {
  title: string;
  notes: string;
  language: string;
  category: TaskCategory;
  isPinned: boolean;
  subtasks: SubtaskItem[];
  reminderTarget: ReminderTarget;
  recipientName: string;
  channel: ReminderChannel;
  recipientEmail: string;
  recipientPhone: string;
  frequencyType: FrequencyType;
  frequencyValue: number;
  preferredTime: string;
  daysOfWeek: number[];
  priority: TaskPriority;
  nextReminderAtMs: number;
  maxReminders: number | null;
  customMessage: string;
}

export interface SavedContact {
  id: string;
  ownerId: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  preferredLanguage: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ContactDraft {
  name: string;
  relationship: string;
  phone: string;
  email: string;
  preferredLanguage: string;
}

export interface GoogleCalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  htmlLink?: string;
  startMs: number;
  endMs: number;
  isAllDay: boolean;
}

export interface DeliveryLog {
  id: string;
  ownerId: string;
  taskId: string;
  taskTitle: string;
  channel: LogChannel;
  recipient: string;
  message: string;
  deliveryStatus: DeliveryStatus;
  provider: string;
  errorMessage: string;
  createdAtMs: number;
}

export interface ServerProviderStatus {
  email: {
    configured: boolean;
    provider: string | null;
  };
  whatsapp: {
    configured: boolean;
    provider: string | null;
  };
}

export interface DispatchOutcome {
  channel: LogChannel;
  recipient: string;
  deliveryStatus: DeliveryStatus;
  provider: string;
  errorMessage: string;
}
