import type { DeliverySettings, FrequencyType, ReminderTask, TaskDraft } from '../types';
import { getLanguageOption, getLocalizedFrequencyLabel, getLocalizedGreeting } from './i18n';

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

export const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export function parseHHMM(hhmm: string): { hours: number; minutes: number } {
  const match = /^(\d{2}):(\d{2})$/.exec(hhmm);
  if (!match) return { hours: 9, minutes: 0 };
  return {
    hours: Math.min(23, Math.max(0, Number(match[1]))),
    minutes: Math.min(59, Math.max(0, Number(match[2]))),
  };
}

function getMinutesInTimezone(nowMs: number, timezone?: string): number {
  const date = new Date(nowMs);
  if (timezone) {
    try {
      const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: timezone,
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23',
      }).formatToParts(date);
      const hour = Number(parts.find((p) => p.type === 'hour')?.value);
      const minute = Number(parts.find((p) => p.type === 'minute')?.value);
      if (Number.isFinite(hour) && Number.isFinite(minute)) {
        return hour * 60 + minute;
      }
    } catch {
      // Fallback to browser local time if timezone string is invalid
    }
  }
  return date.getHours() * 60 + date.getMinutes();
}

export function isWithinQuietHours(settings: DeliverySettings | null, nowMs = Date.now()): boolean {
  if (!settings || !settings.quietHoursEnabled) return false;
  const currentMinutes = getMinutesInTimezone(nowMs, settings.timezone);
  const start = parseHHMM(settings.quietHoursStart);
  const end = parseHHMM(settings.quietHoursEnd);
  const startMinutes = start.hours * 60 + start.minutes;
  const endMinutes = end.hours * 60 + end.minutes;

  if (startMinutes === endMinutes) return false;
  if (startMinutes < endMinutes) {
    return currentMinutes >= startMinutes && currentMinutes < endMinutes;
  }
  // Overnight quiet window (e.g. 22:00 -> 07:00)
  return currentMinutes >= startMinutes || currentMinutes < endMinutes;
}

export function computeNextReminderAtMs(
  schedule: Pick<TaskDraft, 'frequencyType' | 'frequencyValue' | 'preferredTime' | 'daysOfWeek'>,
  fromMs = Date.now()
): number {
  const val = Math.max(1, Math.round(schedule.frequencyValue || 1));

  if (schedule.frequencyType === 'minutes') {
    return fromMs + val * MINUTE_MS;
  }

  if (schedule.frequencyType === 'hourly') {
    return fromMs + val * HOUR_MS;
  }

  const { hours, minutes } = parseHHMM(schedule.preferredTime);

  if (schedule.frequencyType === 'daily') {
    const candidate = new Date(fromMs);
    candidate.setSeconds(0, 0);
    candidate.setHours(hours, minutes, 0, 0);
    if (candidate.getTime() <= fromMs + 5_000) {
      candidate.setDate(candidate.getDate() + val);
    }
    return candidate.getTime();
  }

  // Weekly: pick next allowed weekday from daysOfWeek, jumping by `val` weeks after wrapping
  const allowed =
    schedule.daysOfWeek.length > 0
      ? [...schedule.daysOfWeek].sort((a, b) => a - b)
      : [new Date(fromMs).getDay()];

  const base = new Date(fromMs);
  for (let offset = 0; offset <= 7 * Math.max(val, 2); offset++) {
    const d = new Date(base.getTime() + offset * DAY_MS);
    d.setHours(hours, minutes, 0, 0);
    if (d.getTime() > fromMs + 5_000 && allowed.includes(d.getDay())) {
      // If advancing past the first week on multi-week cadence
      if (offset >= 7 && val > 1 && Math.floor(offset / 7) % val !== 0) {
        continue;
      }
      return d.getTime();
    }
  }
  return fromMs + val * 7 * DAY_MS;
}

export function computeUpcomingOccurrences(
  schedule: Pick<TaskDraft, 'frequencyType' | 'frequencyValue' | 'preferredTime' | 'daysOfWeek'>,
  count = 3,
  firstMs?: number
): number[] {
  const results: number[] = [];
  let cursor = firstMs ?? computeNextReminderAtMs(schedule, Date.now());
  for (let i = 0; i < count; i++) {
    results.push(cursor);
    cursor = computeNextReminderAtMs(schedule, cursor + 1_000);
  }
  return results;
}

export function formatFrequencyLabel(
  frequencyType: FrequencyType,
  frequencyValue: number,
  preferredTime?: string,
  daysOfWeek?: number[]
): string {
  const n = Math.max(1, Math.round(frequencyValue || 1));
  if (frequencyType === 'minutes') {
    return n === 1 ? 'Every minute' : `Every ${n} min`;
  }
  if (frequencyType === 'hourly') {
    return n === 1 ? 'Every hour' : `Every ${n} hours`;
  }
  if (frequencyType === 'daily') {
    const base = n === 1 ? 'Daily' : `Every ${n} days`;
    return preferredTime ? `${base} at ${preferredTime}` : base;
  }
  const dayNames =
    daysOfWeek && daysOfWeek.length > 0
      ? daysOfWeek.map((d) => WEEKDAY_LABELS[d]).join(', ')
      : 'Weekly';
  const prefix = n === 1 ? dayNames : `Every ${n}w (${dayNames})`;
  return preferredTime ? `${prefix} at ${preferredTime}` : prefix;
}

export function formatRelativeTime(targetMs: number, nowMs = Date.now()): string {
  const diff = targetMs - nowMs;
  const abs = Math.abs(diff);

  if (abs < 45_000) {
    return diff <= 0 ? 'Due now' : 'In < 1m';
  }
  if (abs < HOUR_MS) {
    const mins = Math.round(abs / MINUTE_MS);
    return diff <= 0 ? `${mins}m overdue` : `In ${mins}m`;
  }
  if (abs < DAY_MS) {
    const hrs = Math.round(abs / HOUR_MS);
    return diff <= 0 ? `${hrs}h overdue` : `In ${hrs}h`;
  }
  const days = Math.round(abs / DAY_MS);
  return diff <= 0 ? `${days}d overdue` : `In ${days}d`;
}

export function formatDateTimeShort(ms: number): string {
  return new Intl.DateTimeFormat(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(ms));
}

export function formatChannelLabel(channel: 'email' | 'whatsapp' | 'both'): string {
  if (channel === 'both') return 'WhatsApp & Email';
  if (channel === 'whatsapp') return 'WhatsApp';
  return 'Email';
}

export function buildReminderSubject(
  task: Pick<ReminderTask, 'title' | 'language' | 'reminderTarget' | 'recipientName'>
): string {
  const lang = getLanguageOption(task.language);
  const forWho =
    task.reminderTarget === 'other' && task.recipientName?.trim()
      ? ` (${task.recipientName.trim()})`
      : '';
  return `${lang.subjectPrefix}${forWho}: ${task.title}`.slice(0, 200);
}

export function buildReminderMessage(
  task: Pick<
    ReminderTask,
    | 'title'
    | 'notes'
    | 'language'
    | 'reminderTarget'
    | 'recipientName'
    | 'customMessage'
    | 'remindersSentCount'
    | 'frequencyType'
    | 'frequencyValue'
    | 'preferredTime'
    | 'daysOfWeek'
  >,
  isPreview = false
): string {
  const lang = getLanguageOption(task.language);
  const count = isPreview ? task.remindersSentCount + 1 : task.remindersSentCount + 1;
  const greeting =
    task.reminderTarget === 'other'
      ? getLocalizedGreeting(task.recipientName, task.language)
      : '';
  const header = `${lang.reminderWord} #${count}: ${task.title}`;
  const custom = task.customMessage.trim();
  const notes = task.notes.trim();
  const cadence = getLocalizedFrequencyLabel(
    task.frequencyType,
    task.frequencyValue,
    task.preferredTime,
    task.daysOfWeek,
    task.language
  );

  const lines: string[] = [];
  if (greeting) {
    lines.push(greeting, '');
  }
  lines.push(header);
  if (custom) {
    lines.push('', custom);
  } else if (notes) {
    lines.push('', notes);
  }
  lines.push('', `${lang.scheduleWord}: ${cadence} — ${lang.untilDoneText}`);
  return lines.join('\n').slice(0, 950);
}

export function buildWhatsAppUrl(rawPhone: string, message: string): string | null {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 7 || digits.length > 15) return null;
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

// Opens WhatsApp's chat/group picker with the message pre-filled (ideal for personal family groups)
export function buildWhatsAppShareUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildMailtoUrl(email: string, subject: string, message: string): string | null {
  const trimmed = email.trim();
  if (!trimmed || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(trimmed)) return null;
  return `mailto:${encodeURIComponent(trimmed)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
}

export function toLocalDateTimeInput(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
