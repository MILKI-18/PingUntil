import {
  Calendar,
  CalendarClock,
  CalendarPlus,
  Check,
  ExternalLink,
  RefreshCw,
  Send,
} from 'lucide-react';
import type { GoogleCalendarEventItem, ReminderTask } from '../types';
import {
  formatChannelLabel,
  formatDateTimeShort,
  formatRelativeTime,
} from '../utils/schedule';
import { getLanguageOption, getLocalizedFrequencyLabel } from '../utils/i18n';

interface ScheduleViewProps {
  tasks: ReminderTask[];
  nowMs: number;
  sendingTaskId: string | null;
  calendarConnected: boolean;
  calendarConnecting: boolean;
  calendarEvents: GoogleCalendarEventItem[];
  calendarLoading: boolean;
  calendarError: string | null;
  onConnectCalendar: () => void;
  onRefreshCalendar: () => void;
  onImportCalendarEvent: (event: GoogleCalendarEventItem) => void;
  onSendNow: (task: ReminderTask) => void;
  onMarkDone: (task: ReminderTask) => void;
  onEdit: (task: ReminderTask) => void;
  onCreateNew: () => void;
}

interface ScheduleBucket {
  key: string;
  label: string;
  items: ReminderTask[];
}

export function ScheduleView({
  tasks,
  nowMs,
  sendingTaskId,
  calendarConnected,
  calendarConnecting,
  calendarEvents,
  calendarLoading,
  calendarError,
  onConnectCalendar,
  onRefreshCalendar,
  onImportCalendarEvent,
  onSendNow,
  onMarkDone,
  onEdit,
  onCreateNew,
}: ScheduleViewProps) {
  const activeTasks = tasks
    .filter((t) => t.status !== 'done')
    .sort((a, b) => a.nextReminderAtMs - b.nextReminderAtMs);

  const endOfToday = new Date(nowMs);
  endOfToday.setHours(23, 59, 59, 999);
  const endOfTomorrow = new Date(endOfToday.getTime() + 86_400_000);

  const buckets: ScheduleBucket[] = [
    {
      key: 'due',
      label: 'Due Now',
      items: activeTasks.filter((t) => t.nextReminderAtMs <= nowMs),
    },
    {
      key: 'today',
      label: 'Later Today',
      items: activeTasks.filter(
        (t) => t.nextReminderAtMs > nowMs && t.nextReminderAtMs <= endOfToday.getTime()
      ),
    },
    {
      key: 'tomorrow',
      label: 'Tomorrow',
      items: activeTasks.filter(
        (t) =>
          t.nextReminderAtMs > endOfToday.getTime() &&
          t.nextReminderAtMs <= endOfTomorrow.getTime()
      ),
    },
    {
      key: 'later',
      label: 'Upcoming',
      items: activeTasks.filter((t) => t.nextReminderAtMs > endOfTomorrow.getTime()),
    },
  ].filter((b) => b.items.length > 0);

  return (
    <div className="space-y-8">
      {/* Real Google Calendar Section */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Calendar className="w-4 h-4 text-teal-700 shrink-0" />
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Google Calendar
              </h2>
              <p className="text-xs text-slate-500">
                {calendarConnected
                  ? 'Import upcoming events into repeating WhatsApp or email reminders.'
                  : 'Connect your calendar to view events and sync reminders.'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {calendarConnected ? (
              <button
                type="button"
                disabled={calendarLoading}
                onClick={onRefreshCalendar}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${calendarLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            ) : (
              <button
                type="button"
                disabled={calendarConnecting}
                onClick={onConnectCalendar}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5" />
                {calendarConnecting ? 'Connecting...' : 'Connect Google Calendar'}
              </button>
            )}
          </div>
        </div>

        {calendarError && (
          <div className="px-5 py-3 bg-red-50 border-b border-red-200 text-xs text-red-700 flex flex-wrap items-center justify-between gap-2">
            <span>{calendarError}</span>
            <button
              type="button"
              onClick={onConnectCalendar}
              className="font-semibold underline hover:no-underline whitespace-nowrap"
            >
              Reconnect
            </button>
          </div>
        )}

        {calendarConnected && calendarLoading && calendarEvents.length === 0 && (
          <div className="divide-y divide-slate-200">
            {[1, 2, 3].map((row) => (
              <div key={row} className="px-5 py-3.5 animate-pulse flex items-center gap-4">
                <div className="w-24 h-3 bg-slate-200 rounded shrink-0" />
                <div className="h-3.5 bg-slate-100 rounded w-1/2" />
              </div>
            ))}
          </div>
        )}

        {calendarConnected && !calendarLoading && !calendarError && calendarEvents.length === 0 && (
          <div className="px-5 py-8 text-center text-sm text-slate-500">
            No upcoming events found on your primary Google Calendar.
          </div>
        )}

        {calendarConnected && calendarEvents.length > 0 && (
          <div className="divide-y divide-slate-200">
            {calendarEvents.map((ev) => (
              <div
                key={ev.id}
                className="px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
              >
                <div className="min-w-0 flex-1 flex items-center gap-4">
                  <div className="w-28 shrink-0">
                    <p className="font-mono tabular-nums text-xs font-medium text-slate-900">
                      {formatRelativeTime(ev.startMs, nowMs)}
                    </p>
                    <p className="font-mono tabular-nums text-[11px] text-slate-500 mt-0.5 truncate">
                      {ev.isAllDay
                        ? new Date(ev.startMs).toLocaleDateString(undefined, {
                            month: 'short',
                            day: 'numeric',
                          })
                        : formatDateTimeShort(ev.startMs)}
                    </p>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p dir="auto" className="text-sm font-medium text-slate-900 truncate">
                      {ev.summary}
                    </p>
                    {ev.description && (
                      <p dir="auto" className="text-xs text-slate-500 mt-0.5 truncate">
                        {ev.description}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onImportCalendarEvent(ev)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 transition-colors whitespace-nowrap"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" />
                    Import as Reminder
                  </button>
                  {ev.htmlLink && (
                    <a
                      href={ev.htmlLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open in Google Calendar"
                      aria-label="Open in Google Calendar"
                      className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md border border-slate-200 transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Scheduled PingUntil Reminders */}
      {activeTasks.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-12 text-center">
          <CalendarClock className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h2 className="font-display text-base font-semibold text-slate-900 mb-1">
            No upcoming reminders scheduled
          </h2>
          <p className="text-sm text-slate-600 mb-5 max-w-sm mx-auto">
            Create a repeating task reminder to see your upcoming WhatsApp and email delivery timeline.
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
          >
            New Reminder
          </button>
        </div>
      ) : (
        buckets.map((bucket) => (
          <section key={bucket.key} className="space-y-2">
            <div className="flex items-baseline justify-between pb-2 border-b border-slate-200">
              <h2
                className={`font-display text-sm font-semibold ${
                  bucket.key === 'due' ? 'text-red-700' : 'text-slate-800'
                }`}
              >
                {bucket.label}
              </h2>
              <span className="font-mono tabular-nums text-xs text-slate-500">
                {bucket.items.length} {bucket.items.length === 1 ? 'task' : 'tasks'}
              </span>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden">
              {bucket.items.map((task) => {
                const isOverdue = task.nextReminderAtMs <= nowMs;
                return (
                  <div
                    key={task.id}
                    className="px-5 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0 flex-1 flex items-center gap-4">
                      <div className="w-28 shrink-0">
                        <p
                          className={`font-mono tabular-nums text-xs font-medium ${
                            isOverdue ? 'text-red-700' : 'text-slate-900'
                          }`}
                        >
                          {formatRelativeTime(task.nextReminderAtMs, nowMs)}
                        </p>
                        <p className="font-mono tabular-nums text-[11px] text-slate-500 mt-0.5 truncate">
                          {formatDateTimeShort(task.nextReminderAtMs)}
                        </p>
                      </div>

                      <div className="min-w-0 flex-1">
                        <button
                          type="button"
                          dir="auto"
                          onClick={() => onEdit(task)}
                          className="text-sm font-medium text-slate-900 hover:text-teal-700 transition-colors text-left truncate block max-w-full"
                        >
                          {task.title}
                        </button>
                        <p className="text-xs text-slate-500 mt-0.5 truncate">
                          {formatChannelLabel(task.channel)}
                          {task.reminderTarget === 'other' && task.recipientName && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span className="text-teal-800 font-medium">
                                For {task.recipientName}
                              </span>
                            </>
                          )}
                          {task.language && task.language !== 'en' && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <span>{getLanguageOption(task.language).nativeName}</span>
                            </>
                          )}
                          <span aria-hidden="true"> · </span>
                          <span dir="auto">
                            {getLocalizedFrequencyLabel(
                              task.frequencyType,
                              task.frequencyValue,
                              task.preferredTime,
                              task.daysOfWeek,
                              task.language
                            )}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span className="font-mono tabular-nums">
                            {task.remindersSentCount} sent
                          </span>
                          {task.googleCalendarHtmlLink && (
                            <>
                              <span aria-hidden="true"> · </span>
                              <a
                                href={task.googleCalendarHtmlLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-teal-700 hover:underline inline-flex items-center gap-0.5"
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
                        disabled={sendingTaskId === task.id}
                        onClick={() => onSendNow(task)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-md hover:bg-slate-50 disabled:opacity-50 transition-colors whitespace-nowrap"
                      >
                        <Send className="w-3.5 h-3.5" />
                        {sendingTaskId === task.id ? 'Sending...' : 'Send Now'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onMarkDone(task)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 border border-teal-200 rounded-md hover:bg-teal-100 transition-colors whitespace-nowrap"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Done
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        ))
      )}
    </div>
  );
}
