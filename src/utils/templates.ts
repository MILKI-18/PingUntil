import type {
  DeliveryLog,
  FrequencyType,
  ReminderTask,
  TaskCategory,
  TaskPriority,
} from '../types';

export interface CategoryOption {
  value: TaskCategory;
  label: string;
}

export const TASK_CATEGORIES: CategoryOption[] = [
  { value: 'general', label: 'General' },
  { value: 'work', label: 'Work' },
  { value: 'personal', label: 'Personal' },
  { value: 'finance', label: 'Finance' },
  { value: 'health', label: 'Health' },
  { value: 'family', label: 'Family' },
  { value: 'errands', label: 'Errands' },
];

export function getCategoryLabel(category?: TaskCategory | string): string {
  const match = TASK_CATEGORIES.find((c) => c.value === category);
  return match ? match.label : 'General';
}

export interface ReminderTemplate {
  id: string;
  label: string;
  title: string;
  notes: string;
  category: TaskCategory;
  reminderTarget?: 'self' | 'other';
  recipientName?: string;
  channel?: 'email' | 'whatsapp' | 'both';
  frequencyType: FrequencyType;
  frequencyValue: number;
  preferredTime: string;
  daysOfWeek: number[];
  priority: TaskPriority;
  maxReminders: number | null;
  subtasks: string[];
}

export const REMINDER_TEMPLATES: ReminderTemplate[] = [
  {
    id: 'mom_medicine',
    label: "Mom's medicine",
    title: 'Take medicine with warm water',
    notes: 'Please reply once you have taken it.',
    category: 'family',
    reminderTarget: 'other',
    recipientName: 'Mom',
    channel: 'whatsapp',
    frequencyType: 'daily',
    frequencyValue: 1,
    preferredTime: '08:30',
    daysOfWeek: [],
    priority: 'high',
    maxReminders: null,
    subtasks: ['Morning dose', 'Confirm taken'],
  },
  {
    id: 'bill',
    label: 'Utility bill',
    title: 'Pay monthly utility bill',
    notes: 'Check statement total and save payment confirmation.',
    category: 'finance',
    frequencyType: 'daily',
    frequencyValue: 1,
    preferredTime: '10:00',
    daysOfWeek: [],
    priority: 'high',
    maxReminders: 7,
    subtasks: ['Open bill statement', 'Submit payment', 'Save receipt'],
  },
  {
    id: 'medicine',
    label: 'Medication',
    title: 'Take daily medication',
    notes: 'With a full glass of water.',
    category: 'health',
    frequencyType: 'hourly',
    frequencyValue: 1,
    preferredTime: '09:00',
    daysOfWeek: [],
    priority: 'high',
    maxReminders: 4,
    subtasks: [],
  },
  {
    id: 'invoice',
    label: 'Client follow-up',
    title: 'Follow up on pending client invoice',
    notes: 'Send a polite check-in with payment reference.',
    category: 'work',
    frequencyType: 'weekly',
    frequencyValue: 1,
    preferredTime: '09:30',
    daysOfWeek: [1, 4],
    priority: 'medium',
    maxReminders: null,
    subtasks: ['Check bank status', 'Send follow-up message'],
  },
  {
    id: 'hydrate',
    label: 'Hydration',
    title: 'Drink a glass of water & stretch',
    notes: 'Quick 2-minute desk reset.',
    category: 'health',
    frequencyType: 'hourly',
    frequencyValue: 2,
    preferredTime: '09:00',
    daysOfWeek: [],
    priority: 'low',
    maxReminders: 6,
    subtasks: [],
  },
  {
    id: 'call_family',
    label: 'Call family',
    title: 'Call parents to check in',
    notes: 'Catch up before dinner.',
    category: 'family',
    frequencyType: 'weekly',
    frequencyValue: 1,
    preferredTime: '19:00',
    daysOfWeek: [0, 3],
    priority: 'medium',
    maxReminders: null,
    subtasks: [],
  },
];

// Escape CSV cells and neutralize spreadsheet formula injection
function escapeCsvCell(raw: string | number | null | undefined): string {
  const str = String(raw ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

function triggerCsvDownload(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportLogsToCsv(logs: DeliveryLog[]) {
  const header = ['Timestamp', 'Task Title', 'Channel', 'Recipient', 'Outcome', 'Provider', 'Notes'];
  const rows = logs.map((l) => [
    new Date(l.createdAtMs).toISOString(),
    l.taskTitle,
    l.channel,
    l.recipient,
    l.deliveryStatus,
    l.provider,
    l.errorMessage,
  ]);
  const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  triggerCsvDownload(`pinguntil-delivery-log-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}

export function exportTasksToCsv(tasks: ReminderTask[], filenamePrefix = 'pinguntil-tasks') {
  const header = [
    'Title',
    'Category',
    'Language',
    'Priority',
    'Status',
    'Channel',
    'Frequency',
    'Reminders Sent',
    'Completed At',
  ];
  const rows = tasks.map((t) => [
    t.title,
    getCategoryLabel(t.category),
    t.language || 'en',
    t.priority,
    t.status,
    t.channel,
    `Every ${t.frequencyValue} ${t.frequencyType}`,
    t.remindersSentCount,
    t.completedAtMs ? new Date(t.completedAtMs).toISOString() : '',
  ]);
  const csv = [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n');
  triggerCsvDownload(`${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.csv`, csv);
}
