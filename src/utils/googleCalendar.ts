import type { GoogleCalendarEventItem, ReminderTask } from '../types';

export const GOOGLE_CALENDAR_SCOPES = ['https://www.googleapis.com/auth/calendar.events'] as const;

const CALENDAR_API_BASE = 'https://www.googleapis.com/calendar/v3';

const RRULE_DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'] as const;

function buildRecurrenceRule(task: ReminderTask): string[] | undefined {
  const interval = Math.max(1, Math.round(task.frequencyValue || 1));
  const countPart =
    task.maxReminders !== null && task.maxReminders >= 1
      ? `;COUNT=${Math.round(task.maxReminders)}`
      : '';

  if (task.frequencyType === 'daily') {
    return [`RRULE:FREQ=DAILY;INTERVAL=${interval}${countPart}`];
  }

  if (task.frequencyType === 'weekly') {
    const days =
      task.daysOfWeek && task.daysOfWeek.length > 0
        ? task.daysOfWeek
            .filter((d) => d >= 0 && d <= 6)
            .map((d) => RRULE_DAYS[d])
            .join(',')
        : '';
    const byDay = days ? `;BYDAY=${days}` : '';
    return [`RRULE:FREQ=WEEKLY;INTERVAL=${interval}${byDay}${countPart}`];
  }

  // Google Calendar RRULE does not natively support MINUTELY/HOURLY recurrence
  return undefined;
}

function buildEventPayload(task: ReminderTask, timezone: string) {
  const startMs = task.nextReminderAtMs > 0 ? task.nextReminderAtMs : Date.now() + 3_600_000;
  const endMs = startMs + 30 * 60_000;
  const tz = timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

  const summary =
    task.reminderTarget === 'other' && task.recipientName?.trim()
      ? `Remind ${task.recipientName.trim()}: ${task.title}`
      : task.title;

  const lines: string[] = [];
  if (task.notes?.trim()) lines.push(task.notes.trim());
  if (task.customMessage?.trim()) lines.push(`Message: ${task.customMessage.trim()}`);
  lines.push(
    `Channel: ${task.channel}${task.recipientPhone ? ` (${task.recipientPhone})` : ''}${task.recipientEmail ? ` · ${task.recipientEmail}` : ''}`
  );
  lines.push(
    `Repeat schedule: every ${task.frequencyValue} ${task.frequencyType} until marked Done in PingUntil.`
  );

  const recurrence = buildRecurrenceRule(task);

  return {
    summary: summary.slice(0, 200),
    description: lines.join('\n\n').slice(0, 2000),
    start: {
      dateTime: new Date(startMs).toISOString(),
      timeZone: tz,
    },
    end: {
      dateTime: new Date(endMs).toISOString(),
      timeZone: tz,
    },
    ...(recurrence ? { recurrence } : {}),
    reminders: {
      useDefault: false,
      overrides: [{ method: 'popup', minutes: 0 }],
    },
  };
}

export class CalendarAuthError extends Error {
  constructor(message = 'Google Calendar authorization expired. Please reconnect.') {
    super(message);
    this.name = 'CalendarAuthError';
  }
}

export async function listUpcomingCalendarEvents(
  accessToken: string,
  maxResults = 12
): Promise<GoogleCalendarEventItem[]> {
  const params = new URLSearchParams({
    timeMin: new Date().toISOString(),
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: String(maxResults),
  });

  const resp = await fetch(`${CALENDAR_API_BASE}/calendars/primary/events?${params.toString()}`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (resp.status === 401 || resp.status === 403) {
    throw new CalendarAuthError();
  }
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Could not load Google Calendar events (${resp.status}). ${errText.slice(0, 140)}`);
  }

  const data = (await resp.json()) as {
    items?: Array<{
      id?: string;
      summary?: string;
      description?: string;
      htmlLink?: string;
      start?: { dateTime?: string; date?: string };
      end?: { dateTime?: string; date?: string };
    }>;
  };

  return (data.items ?? [])
    .filter((item) => Boolean(item.id && (item.start?.dateTime || item.start?.date)))
    .map((item) => {
      const isAllDay = Boolean(!item.start?.dateTime && item.start?.date);
      const startStr = item.start?.dateTime || item.start?.date || '';
      const endStr = item.end?.dateTime || item.end?.date || startStr;
      return {
        id: String(item.id),
        summary: item.summary?.trim() || 'Untitled event',
        description: item.description || '',
        htmlLink: item.htmlLink,
        startMs: new Date(startStr).getTime(),
        endMs: new Date(endStr).getTime(),
        isAllDay,
      };
    });
}

export async function createCalendarEventFromTask(
  accessToken: string,
  task: ReminderTask,
  timezone: string
): Promise<{ eventId: string; htmlLink: string }> {
  const payload = buildEventPayload(task, timezone);
  const resp = await fetch(`${CALENDAR_API_BASE}/calendars/primary/events`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (resp.status === 401 || resp.status === 403) {
    throw new CalendarAuthError();
  }
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Could not create calendar event (${resp.status}). ${errText.slice(0, 140)}`);
  }

  const created = (await resp.json()) as { id?: string; htmlLink?: string };
  if (!created.id) {
    throw new Error('Google Calendar did not return an event ID.');
  }
  return {
    eventId: created.id,
    htmlLink: created.htmlLink || 'https://calendar.google.com',
  };
}

export async function updateCalendarEventFromTask(
  accessToken: string,
  eventId: string,
  task: ReminderTask,
  timezone: string
): Promise<{ eventId: string; htmlLink: string }> {
  const payload = buildEventPayload(task, timezone);
  const resp = await fetch(
    `${CALENDAR_API_BASE}/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    }
  );

  if (resp.status === 401 || resp.status === 403) {
    throw new CalendarAuthError();
  }
  if (!resp.ok) {
    const errText = await resp.text();
    throw new Error(`Could not update calendar event (${resp.status}). ${errText.slice(0, 140)}`);
  }

  const updated = (await resp.json()) as { id?: string; htmlLink?: string };
  return {
    eventId: updated.id || eventId,
    htmlLink: updated.htmlLink || 'https://calendar.google.com',
  };
}

export async function deleteCalendarEvent(accessToken: string, eventId: string): Promise<void> {
  const resp = await fetch(
    `${CALENDAR_API_BASE}/calendars/primary/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (resp.status === 401 || resp.status === 403) {
    throw new CalendarAuthError();
  }
  if (!resp.ok && resp.status !== 404 && resp.status !== 410) {
    const errText = await resp.text();
    throw new Error(`Could not remove calendar event (${resp.status}). ${errText.slice(0, 140)}`);
  }
}
