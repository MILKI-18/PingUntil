import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarClock, Plus, Share2, Trash2, UserPlus, X } from 'lucide-react';
import {
  FIELD_LIMITS,
  type ContactDraft,
  type DeliverySettings,
  type FrequencyType,
  type GoogleCalendarEventItem,
  type ReminderChannel,
  type ReminderTarget,
  type ReminderTask,
  type SavedContact,
  type SubtaskItem,
  type TaskCategory,
  type TaskDraft,
  type TaskPriority,
} from '../types';
import {
  buildReminderMessage,
  buildWhatsAppShareUrl,
  computeNextReminderAtMs,
  computeUpcomingOccurrences,
  formatDateTimeShort,
  toLocalDateTimeInput,
} from '../utils/schedule';
import { LANGUAGES, getLanguageOption } from '../utils/i18n';
import { REMINDER_TEMPLATES, TASK_CATEGORIES, type ReminderTemplate } from '../utils/templates';

interface TaskDrawerProps {
  open: boolean;
  editingTask: ReminderTask | null;
  duplicateSource: ReminderTask | null;
  initialContact?: SavedContact | null;
  initialEventSeed?: GoogleCalendarEventItem | null;
  contacts: SavedContact[];
  settings: DeliverySettings | null;
  onClose: () => void;
  onSave: (draft: TaskDraft, existingTaskId?: string) => Promise<void>;
  onSaveContactFromDrawer?: (draft: ContactDraft) => Promise<void>;
}

const FREQUENCY_OPTIONS: { value: FrequencyType; label: string }[] = [
  { value: 'minutes', label: 'Minutes' },
  { value: 'hourly', label: 'Hours' },
  { value: 'daily', label: 'Days' },
  { value: 'weekly', label: 'Weeks' },
];

const CHANNEL_OPTIONS: { value: ReminderChannel; label: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'email', label: 'Email' },
  { value: 'both', label: 'Both' },
];

const PRIORITY_OPTIONS: { value: TaskPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
];

export function TaskDrawer({
  open,
  editingTask,
  duplicateSource,
  initialContact = null,
  initialEventSeed = null,
  contacts,
  settings,
  onClose,
  onSave,
  onSaveContactFromDrawer,
}: TaskDrawerProps) {
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [language, setLanguage] = useState('en');
  const [category, setCategory] = useState<TaskCategory>('general');
  const [isPinned, setIsPinned] = useState(false);
  const [subtasks, setSubtasks] = useState<SubtaskItem[]>([]);
  const [newSubtask, setNewSubtask] = useState('');
  const [reminderTarget, setReminderTarget] = useState<ReminderTarget>('self');
  const [recipientName, setRecipientName] = useState('');
  const [selectedContactId, setSelectedContactId] = useState('');
  const [savingContact, setSavingContact] = useState(false);
  const [channel, setChannel] = useState<ReminderChannel>('email');
  const [recipientEmail, setRecipientEmail] = useState('');
  const [recipientPhone, setRecipientPhone] = useState('');
  const [frequencyType, setFrequencyType] = useState<FrequencyType>('hourly');
  const [frequencyValue, setFrequencyValue] = useState(2);
  const [preferredTime, setPreferredTime] = useState('09:00');
  const [daysOfWeek, setDaysOfWeek] = useState<number[]>([1, 2, 3, 4, 5]);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [firstRunMode, setFirstRunMode] = useState<'auto' | 'custom'>('auto');
  const [customFirstRun, setCustomFirstRun] = useState('');
  const [limitEnabled, setLimitEnabled] = useState(false);
  const [maxReminders, setMaxReminders] = useState(5);
  const [customMessage, setCustomMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setFormError(null);
    const source = editingTask || duplicateSource;
    if (source) {
      const target: ReminderTarget = source.reminderTarget === 'other' ? 'other' : 'self';
      setTitle(source.title);
      setNotes(source.notes);
      setLanguage(source.language || settings?.preferredLanguage || 'en');
      setCategory(source.category || 'general');
      setIsPinned(editingTask ? Boolean(source.isPinned) : false);
      setSubtasks(
        Array.isArray(source.subtasks)
          ? source.subtasks.map((st) => ({ ...st, done: editingTask ? st.done : false }))
          : []
      );
      setNewSubtask('');
      setReminderTarget(target);
      setRecipientName(source.recipientName || '');
      const matchingContact =
        target === 'other'
          ? contacts.find(
              (c) =>
                (source.recipientPhone && c.phone === source.recipientPhone) ||
                (source.recipientEmail && c.email === source.recipientEmail)
            )
          : undefined;
      setSelectedContactId(matchingContact?.id || '');
      setChannel(source.channel);
      setRecipientEmail(source.recipientEmail);
      setRecipientPhone(source.recipientPhone);
      setFrequencyType(source.frequencyType);
      setFrequencyValue(source.frequencyValue);
      setPreferredTime(source.preferredTime || '09:00');
      setDaysOfWeek(source.daysOfWeek || [1, 2, 3, 4, 5]);
      setPriority(source.priority);
      setLimitEnabled(source.maxReminders !== null);
      setMaxReminders(source.maxReminders ?? 5);
      setCustomMessage(source.customMessage || '');
      if (editingTask) {
        setFirstRunMode('custom');
        setCustomFirstRun(toLocalDateTimeInput(editingTask.nextReminderAtMs));
      } else {
        setFirstRunMode('auto');
        setCustomFirstRun(
          toLocalDateTimeInput(
            computeNextReminderAtMs({
              frequencyType: source.frequencyType,
              frequencyValue: source.frequencyValue,
              preferredTime: source.preferredTime || '09:00',
              daysOfWeek: source.daysOfWeek || [1, 2, 3, 4, 5],
            })
          )
        );
      }
    } else if (initialContact) {
      const smartChannel: ReminderChannel =
        initialContact.phone && initialContact.email
          ? 'both'
          : initialContact.phone
            ? 'whatsapp'
            : 'email';
      setTitle('');
      setNotes('');
      setLanguage(initialContact.preferredLanguage || settings?.preferredLanguage || 'en');
      setCategory('family');
      setIsPinned(false);
      setSubtasks([]);
      setNewSubtask('');
      setReminderTarget('other');
      setRecipientName(initialContact.name);
      setSelectedContactId(initialContact.id);
      setChannel(smartChannel);
      setRecipientEmail(initialContact.email || '');
      setRecipientPhone(initialContact.phone || '');
      setFrequencyType('daily');
      setFrequencyValue(1);
      setPreferredTime('08:30');
      setDaysOfWeek([1, 2, 3, 4, 5]);
      setPriority('high');
      setFirstRunMode('auto');
      setCustomFirstRun(toLocalDateTimeInput(Date.now() + 2 * 3_600_000));
      setLimitEnabled(false);
      setMaxReminders(5);
      setCustomMessage('');
    } else if (initialEventSeed) {
      const defChannel = settings?.defaultChannel || 'email';
      const safeStart =
        initialEventSeed.startMs > Date.now()
          ? initialEventSeed.startMs
          : Date.now() + 30 * 60_000;
      setTitle(initialEventSeed.summary.slice(0, FIELD_LIMITS.titleMax));
      setNotes((initialEventSeed.description || '').slice(0, FIELD_LIMITS.notesMax));
      setLanguage(settings?.preferredLanguage || 'en');
      setCategory('work');
      setIsPinned(false);
      setSubtasks([]);
      setNewSubtask('');
      setReminderTarget('self');
      setRecipientName('');
      setSelectedContactId('');
      setChannel(defChannel);
      setRecipientEmail(settings?.email || '');
      setRecipientPhone(settings?.whatsappNumber || '');
      setFrequencyType('daily');
      setFrequencyValue(1);
      setPreferredTime('09:00');
      setDaysOfWeek([1, 2, 3, 4, 5]);
      setPriority('medium');
      setFirstRunMode('custom');
      setCustomFirstRun(toLocalDateTimeInput(safeStart));
      setLimitEnabled(true);
      setMaxReminders(3);
      setCustomMessage('');
    } else {
      const defChannel = settings?.defaultChannel || 'email';
      setTitle('');
      setNotes('');
      setLanguage(settings?.preferredLanguage || 'en');
      setCategory('general');
      setIsPinned(false);
      setSubtasks([]);
      setNewSubtask('');
      setReminderTarget('self');
      setRecipientName('');
      setSelectedContactId('');
      setChannel(defChannel);
      setRecipientEmail(settings?.email || '');
      setRecipientPhone(settings?.whatsappNumber || '');
      setFrequencyType('hourly');
      setFrequencyValue(2);
      setPreferredTime('09:00');
      setDaysOfWeek([1, 2, 3, 4, 5]);
      setPriority('medium');
      setFirstRunMode('auto');
      setCustomFirstRun(toLocalDateTimeInput(Date.now() + 2 * 3_600_000));
      setLimitEnabled(false);
      setMaxReminders(5);
      setCustomMessage('');
    }
  }, [open, editingTask, duplicateSource, initialContact, initialEventSeed, contacts, settings]);

  const previewFirstMs = useMemo(() => {
    if (firstRunMode === 'custom' && customFirstRun) {
      const parsed = new Date(customFirstRun).getTime();
      if (!Number.isNaN(parsed) && parsed > 0) return parsed;
    }
    return computeNextReminderAtMs(
      { frequencyType, frequencyValue, preferredTime, daysOfWeek },
      Date.now()
    );
  }, [firstRunMode, customFirstRun, frequencyType, frequencyValue, preferredTime, daysOfWeek]);

  const upcomingRuns = useMemo(
    () =>
      computeUpcomingOccurrences(
        { frequencyType, frequencyValue, preferredTime, daysOfWeek },
        3,
        previewFirstMs
      ),
    [frequencyType, frequencyValue, preferredTime, daysOfWeek, previewFirstMs]
  );

  const selectedLang = getLanguageOption(language);

  const previewMessage = useMemo(
    () =>
      buildReminderMessage(
        {
          title: title.trim() || selectedLang.placeholderTitle.split(',')[0],
          notes,
          language,
          reminderTarget,
          recipientName: recipientName.trim(),
          customMessage,
          remindersSentCount: editingTask?.remindersSentCount ?? 0,
          frequencyType,
          frequencyValue,
          preferredTime,
          daysOfWeek,
        },
        true
      ),
    [
      title,
      notes,
      language,
      reminderTarget,
      recipientName,
      selectedLang,
      customMessage,
      editingTask,
      frequencyType,
      frequencyValue,
      preferredTime,
      daysOfWeek,
    ]
  );

  if (!open) return null;

  const isAlreadySavedContact =
    reminderTarget === 'other' &&
    contacts.some(
      (c) =>
        (recipientPhone.trim() && c.phone === recipientPhone.replace(/[\s\-()]/g, '')) ||
        (recipientEmail.trim() && c.email.toLowerCase() === recipientEmail.trim().toLowerCase())
    );

  const toggleDay = (day: number) => {
    setDaysOfWeek((prev) => {
      if (prev.includes(day)) {
        return prev.length === 1 ? prev : prev.filter((d) => d !== day);
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  const applyTemplate = (tpl: ReminderTemplate) => {
    setTitle(tpl.title);
    setNotes(tpl.notes);
    setCategory(tpl.category);
    if (tpl.reminderTarget === 'other') {
      setReminderTarget('other');
      setRecipientName(tpl.recipientName || '');
      const matching = contacts.find(
        (c) =>
          tpl.recipientName &&
          c.name.toLowerCase() === tpl.recipientName.toLowerCase()
      );
      if (matching) {
        setSelectedContactId(matching.id);
        setRecipientPhone(matching.phone);
        setRecipientEmail(matching.email);
        setLanguage(matching.preferredLanguage || language);
      } else {
        setSelectedContactId('');
        setRecipientPhone('');
        setRecipientEmail('');
      }
    } else if (tpl.reminderTarget === 'self') {
      setReminderTarget('self');
      setRecipientName('');
      setSelectedContactId('');
      setRecipientEmail(settings?.email || '');
      setRecipientPhone(settings?.whatsappNumber || '');
    }
    if (tpl.channel) {
      setChannel(tpl.channel);
    }
    setFrequencyType(tpl.frequencyType);
    setFrequencyValue(tpl.frequencyValue);
    setPreferredTime(tpl.preferredTime);
    setDaysOfWeek(tpl.daysOfWeek);
    setPriority(tpl.priority);
    setLimitEnabled(tpl.maxReminders !== null);
    setMaxReminders(tpl.maxReminders ?? 5);
    setSubtasks(
      tpl.subtasks.map((st, idx) => ({
        id: `st_${Date.now().toString(36)}_${idx}`,
        title: st,
        done: false,
      }))
    );
  };

  const handleSelectTarget = (next: ReminderTarget) => {
    setReminderTarget(next);
    if (next === 'self') {
      setRecipientName('');
      setSelectedContactId('');
      setRecipientEmail(settings?.email || '');
      setRecipientPhone(settings?.whatsappNumber || '');
    } else if (!selectedContactId && recipientEmail === settings?.email && recipientPhone === settings?.whatsappNumber) {
      setRecipientEmail('');
      setRecipientPhone('');
    }
  };

  const handleSelectContact = (contactId: string) => {
    setSelectedContactId(contactId);
    if (!contactId) return;
    const found = contacts.find((c) => c.id === contactId);
    if (!found) return;
    setRecipientName(found.name);
    setRecipientPhone(found.phone || '');
    setRecipientEmail(found.email || '');
    setLanguage(found.preferredLanguage || language);
    if (found.phone && found.email) setChannel('both');
    else if (found.phone) setChannel('whatsapp');
    else if (found.email) setChannel('email');
  };

  const handleQuickSaveContact = async () => {
    if (!onSaveContactFromDrawer) return;
    setFormError(null);
    setSavingContact(true);
    try {
      await onSaveContactFromDrawer({
        name: recipientName,
        relationship: '',
        phone: recipientPhone,
        email: recipientEmail,
        preferredLanguage: language,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save person.');
    } finally {
      setSavingContact(false);
    }
  };

  const handleAddSubtask = () => {
    const clean = newSubtask.trim().slice(0, FIELD_LIMITS.subtaskTitleMax);
    if (!clean || subtasks.length >= FIELD_LIMITS.maxSubtasks) return;
    setSubtasks((prev) => [
      ...prev,
      { id: `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`, title: clean, done: false },
    ]);
    setNewSubtask('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const draft: TaskDraft = {
      title,
      notes,
      language,
      category,
      isPinned,
      subtasks,
      reminderTarget,
      recipientName: reminderTarget === 'other' ? recipientName.trim() : '',
      channel,
      recipientEmail,
      recipientPhone,
      frequencyType,
      frequencyValue: Number(frequencyValue) || 1,
      preferredTime,
      daysOfWeek: frequencyType === 'weekly' ? daysOfWeek : [],
      priority,
      nextReminderAtMs: previewFirstMs,
      maxReminders: limitEnabled ? Math.max(1, Number(maxReminders) || 1) : null,
      customMessage,
    };

    setSaving(true);
    try {
      await onSave(draft, editingTask?.id);
      onClose();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save reminder.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/30 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-drawer-title"
    >
      <div className="flex-1" onClick={onClose} aria-hidden="true" />
      <aside className="w-full max-w-xl bg-white h-full border-l border-slate-200 flex flex-col">
        <header className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 shrink-0">
          <div>
            <h2 id="task-drawer-title" className="font-display text-lg font-semibold text-slate-900">
              {editingTask
                ? 'Edit Reminder'
                : duplicateSource
                  ? 'Duplicate Reminder'
                  : initialEventSeed
                    ? 'Import Calendar Event as Reminder'
                    : 'New Repeating Reminder'}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {reminderTarget === 'other'
                ? 'Sends repeating reminders directly to them until marked done.'
                : 'Repeats on your schedule until you mark the task done.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="p-2 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700" role="alert">
              {formError}
            </div>
          )}

          {/* Starter Templates (when creating new) */}
          {!editingTask && !duplicateSource && (
            <div className="space-y-2">
              <span className="block text-xs font-medium text-slate-500">Quick templates</span>
              <div className="flex flex-wrap gap-1.5">
                {REMINDER_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => applyTemplate(tpl)}
                    className="px-2.5 py-1 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-teal-50 hover:text-teal-800 rounded-md transition-colors whitespace-nowrap"
                  >
                    {tpl.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Task language, category, title & notes */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="task-lang" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Reminder language
                </label>
                <select
                  id="task-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.nativeName} — {lang.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="task-category" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Category
                </label>
                <select
                  id="task-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as TaskCategory)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {TASK_CATEGORIES.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="task-title" className="block text-sm font-medium text-slate-800 mb-1.5">
                Task title
              </label>
              <input
                id="task-title"
                type="text"
                dir={selectedLang.dir}
                required
                maxLength={FIELD_LIMITS.titleMax}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={selectedLang.placeholderTitle}
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="task-notes" className="block text-sm font-medium text-slate-800 mb-1.5">
                Notes <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <textarea
                id="task-notes"
                dir={selectedLang.dir}
                rows={2}
                maxLength={FIELD_LIMITS.notesMax}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Context, account link, or checklist details"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none resize-y"
              />
            </div>

            {/* Subtask checklist builder */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label htmlFor="subtask-input" className="text-sm font-medium text-slate-800">
                  Checklist steps <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <span className="font-mono tabular-nums text-xs text-slate-400">
                  {subtasks.length}/{FIELD_LIMITS.maxSubtasks}
                </span>
              </div>
              {subtasks.length > 0 && (
                <ul className="space-y-1.5">
                  {subtasks.map((st) => (
                    <li
                      key={st.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm"
                    >
                      <label className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={st.done}
                          onChange={(e) =>
                            setSubtasks((prev) =>
                              prev.map((item) =>
                                item.id === st.id ? { ...item, done: e.target.checked } : item
                              )
                            )
                          }
                          className="w-4 h-4 accent-teal-700 rounded shrink-0"
                        />
                        <span
                          dir="auto"
                          className={`truncate ${st.done ? 'line-through text-slate-400' : 'text-slate-800'}`}
                        >
                          {st.title}
                        </span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setSubtasks((prev) => prev.filter((item) => item.id !== st.id))}
                        aria-label="Remove step"
                        className="p-1 text-slate-400 hover:text-red-700 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {subtasks.length < FIELD_LIMITS.maxSubtasks && (
                <div className="flex items-center gap-2">
                  <input
                    id="subtask-input"
                    type="text"
                    dir={selectedLang.dir}
                    maxLength={FIELD_LIMITS.subtaskTitleMax}
                    value={newSubtask}
                    onChange={(e) => setNewSubtask(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddSubtask();
                      }
                    }}
                    placeholder="Add a step and press Enter"
                    className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleAddSubtask}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>
              )}
            </div>

            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="w-4 h-4 accent-teal-700 rounded"
              />
              Pin this reminder to the top of Active Reminders
            </label>
          </div>

          {/* Who to remind + Channel & recipients */}
          <div className="pt-5 border-t border-slate-200 space-y-4">
            <div>
              <span className="block text-sm font-medium text-slate-800 mb-2">
                Who is this reminder for?
              </span>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                <button
                  type="button"
                  onClick={() => handleSelectTarget('self')}
                  className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    reminderTarget === 'self'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  For Myself
                </button>
                <button
                  type="button"
                  onClick={() => handleSelectTarget('other')}
                  className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    reminderTarget === 'other'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  For Someone Else
                </button>
              </div>
            </div>

            {reminderTarget === 'other' && (
              <div className="p-4 rounded-xl bg-teal-50/50 border border-teal-200/70 space-y-3">
                {contacts.length > 0 && (
                  <div>
                    <label htmlFor="saved-contact-select" className="block text-xs font-medium text-slate-700 mb-1">
                      Choose from saved people
                    </label>
                    <select
                      id="saved-contact-select"
                      value={selectedContactId}
                      onChange={(e) => handleSelectContact(e.target.value)}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-teal-700 focus:outline-none"
                    >
                      <option value="">Enter details manually...</option>
                      {contacts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                          {c.relationship ? ` (${c.relationship})` : ''}
                          {c.phone ? ` · ${c.phone}` : c.email ? ` · ${c.email}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="recipient-name" className="block text-xs font-medium text-slate-700 mb-1">
                    Recipient name
                  </label>
                  <input
                    id="recipient-name"
                    type="text"
                    dir="auto"
                    required
                    maxLength={FIELD_LIMITS.contactNameMax}
                    value={recipientName}
                    onChange={(e) => setRecipientName(e.target.value)}
                    placeholder="e.g. Mom, Dad, Rahul, Sarah"
                    className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div>
              <span className="block text-sm font-medium text-slate-800 mb-2">
                Reminder channel
              </span>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
                {CHANNEL_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setChannel(opt.value)}
                    className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                      channel === opt.value
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {(channel === 'email' || channel === 'both') && (
              <div>
                <label htmlFor="task-email" className="block text-sm font-medium text-slate-800 mb-1.5">
                  {reminderTarget === 'other' && recipientName.trim()
                    ? `${recipientName.trim()}'s email`
                    : 'Recipient email'}
                </label>
                <input
                  id="task-email"
                  type="email"
                  required
                  maxLength={FIELD_LIMITS.emailMax}
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                />
              </div>
            )}

            {(channel === 'whatsapp' || channel === 'both') && (
              <div>
                <label htmlFor="task-phone" className="block text-sm font-medium text-slate-800 mb-1.5">
                  {reminderTarget === 'other' && recipientName.trim()
                    ? `${recipientName.trim()}'s WhatsApp number`
                    : 'WhatsApp number'}{' '}
                  <span className="text-slate-500 font-normal">(with country code)</span>
                </label>
                <input
                  id="task-phone"
                  type="tel"
                  required
                  maxLength={FIELD_LIMITS.phoneMax}
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="+919876543210"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
                />
              </div>
            )}

            {reminderTarget === 'other' &&
              onSaveContactFromDrawer &&
              recipientName.trim() &&
              (recipientPhone.trim() || recipientEmail.trim()) &&
              !isAlreadySavedContact && (
                <button
                  type="button"
                  disabled={savingContact}
                  onClick={() => void handleQuickSaveContact()}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800 hover:text-teal-900 underline underline-offset-2 disabled:opacity-60"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {savingContact ? 'Saving person...' : `Save ${recipientName.trim()} to People for quick reuse`}
                </button>
              )}
          </div>

          {/* Schedule frequency */}
          <div className="pt-5 border-t border-slate-200 space-y-4">
            <span className="block text-sm font-medium text-slate-800">Repeat frequency</span>
            <div className="grid grid-cols-12 gap-3">
              <div className="col-span-4">
                <label htmlFor="freq-val" className="block text-xs text-slate-500 mb-1">
                  Every
                </label>
                <input
                  id="freq-val"
                  type="number"
                  min={FIELD_LIMITS.frequencyMin}
                  max={FIELD_LIMITS.frequencyMax}
                  value={frequencyValue}
                  onChange={(e) => setFrequencyValue(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full px-3 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
              <div className="col-span-8">
                <label htmlFor="freq-type" className="block text-xs text-slate-500 mb-1">
                  Unit
                </label>
                <select
                  id="freq-type"
                  value={frequencyType}
                  onChange={(e) => setFrequencyType(e.target.value as FrequencyType)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-teal-700 focus:outline-none"
                >
                  {FREQUENCY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {(frequencyType === 'daily' || frequencyType === 'weekly') && (
              <div>
                <label htmlFor="pref-time" className="block text-xs text-slate-500 mb-1">
                  Preferred time of day
                </label>
                <input
                  id="pref-time"
                  type="time"
                  value={preferredTime}
                  onChange={(e) => setPreferredTime(e.target.value || '09:00')}
                  className="px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-teal-700 focus:outline-none"
                />
              </div>
            )}

            {frequencyType === 'weekly' && (
              <div>
                <span className="block text-xs text-slate-500 mb-1.5">Repeat on days</span>
                <div className="grid grid-cols-7 gap-1.5">
                  {selectedLang.weekdays.map((label, idx) => {
                    const active = daysOfWeek.includes(idx);
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => toggleDay(idx)}
                        className={`py-2 text-xs font-medium rounded-md border transition-colors ${
                          active
                            ? 'bg-teal-700 text-white border-teal-700'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-4 items-start">
              <div>
                <span className="block text-xs text-slate-500 mb-1.5">First reminder</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-2">
                  <button
                    type="button"
                    onClick={() => setFirstRunMode('auto')}
                    className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      firstRunMode === 'auto'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Next slot
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFirstRunMode('custom');
                      if (!customFirstRun) {
                        setCustomFirstRun(toLocalDateTimeInput(previewFirstMs));
                      }
                    }}
                    className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      firstRunMode === 'custom'
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pick time
                  </button>
                </div>
                {firstRunMode === 'custom' && (
                  <input
                    type="datetime-local"
                    value={customFirstRun}
                    onChange={(e) => setCustomFirstRun(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-teal-700 focus:outline-none"
                  />
                )}
              </div>

              <div>
                <span className="block text-xs text-slate-500 mb-1.5">Priority</span>
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  {PRIORITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setPriority(opt.value)}
                      className={`flex-1 py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                        priority === opt.value
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={limitEnabled}
                  onChange={(e) => setLimitEnabled(e.target.checked)}
                  className="w-4 h-4 accent-teal-700 rounded"
                />
                Cap maximum reminders
              </label>
              {limitEnabled && (
                <div className="inline-flex items-center gap-2 text-sm text-slate-600">
                  <span>Stop after</span>
                  <input
                    type="number"
                    min={1}
                    max={FIELD_LIMITS.maxRemindersCap}
                    value={maxReminders}
                    onChange={(e) => setMaxReminders(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 px-2.5 py-1.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900"
                  />
                  <span>pings</span>
                </div>
              )}
            </div>
          </div>

          {/* Custom message & preview */}
          <div className="pt-5 border-t border-slate-200 space-y-4">
            <div>
              <label htmlFor="custom-msg" className="block text-sm font-medium text-slate-800 mb-1.5">
                Custom message <span className="text-slate-400 font-normal">(optional)</span>
              </label>
              <textarea
                id="custom-msg"
                dir={selectedLang.dir}
                rows={2}
                maxLength={FIELD_LIMITS.customMessageMax}
                value={customMessage}
                onChange={(e) => setCustomMessage(e.target.value)}
                placeholder="Write the exact nudge you want sent each time"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none resize-y"
              />
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
                <CalendarClock className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Upcoming schedule preview</span>
              </div>
              <ol className="space-y-1 text-xs font-mono tabular-nums text-slate-700">
                {upcomingRuns.map((ms, i) => (
                  <li key={`${ms}-${i}`}>
                    {i + 1}. {formatDateTimeShort(ms)}
                  </li>
                ))}
              </ol>
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-500">
                    Message preview ({selectedLang.nativeName})
                  </p>
                  <a
                    href={buildWhatsAppShareUrl(previewMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-800 hover:underline whitespace-nowrap"
                  >
                    <Share2 className="w-3 h-3" />
                    Share to WhatsApp group
                  </a>
                </div>
                <p
                  dir={selectedLang.dir}
                  className="text-xs text-slate-800 whitespace-pre-wrap leading-relaxed"
                >
                  {previewMessage}
                </p>
                <p className="text-[11px] text-slate-500">
                  Tip: For a personal family group, use <strong>Share to WhatsApp group</strong> to open WhatsApp&apos;s chat picker with this message pre-filled.
                </p>
              </div>
            </div>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3 border-t border-slate-200 sticky bottom-0 bg-white py-4 -mb-6">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              {saving ? 'Saving...' : editingTask ? 'Save Changes' : 'Create Reminder'}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
