import { useEffect, useState, type FormEvent } from 'react';
import { Bell, Check, CheckCircle2, Copy, Info, Mail, MessageCircle, Save } from 'lucide-react';
import {
  FIELD_LIMITS,
  type DeliverySettings,
  type ReminderChannel,
  type ServerProviderStatus,
} from '../types';
import { LANGUAGES } from '../utils/i18n';

interface SettingsViewProps {
  settings: DeliverySettings | null;
  providerStatus: ServerProviderStatus | null;
  onSave: (next: Omit<DeliverySettings, 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<void>;
}

const CHANNEL_OPTIONS: { value: ReminderChannel; label: string }[] = [
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'email', label: 'Email' },
  { value: 'both', label: 'Both' },
];

export function SettingsView({ settings, providerStatus, onSave }: SettingsViewProps) {
  const [email, setEmail] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [defaultChannel, setDefaultChannel] = useState<ReminderChannel>('email');
  const [preferredLanguage, setPreferredLanguage] = useState('en');
  const [timezone, setTimezone] = useState('UTC');
  const [quietHoursEnabled, setQuietHoursEnabled] = useState(false);
  const [quietHoursStart, setQuietHoursStart] = useState('22:00');
  const [quietHoursEnd, setQuietHoursEnd] = useState('07:00');
  const [browserNotifications, setBrowserNotifications] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [copiedEnv, setCopiedEnv] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleCopyEnvTemplate = async () => {
    const template = [
      '# Email (pick Resend OR SMTP)',
      'RESEND_API_KEY=',
      'EMAIL_FROM=',
      '# SMTP_HOST=',
      '# SMTP_PORT=587',
      '# SMTP_USER=',
      '# SMTP_PASS=',
      '',
      '# WhatsApp (pick Meta Cloud API OR Twilio)',
      'WHATSAPP_ACCESS_TOKEN=',
      'WHATSAPP_PHONE_NUMBER_ID=',
      '# TWILIO_ACCOUNT_SID=',
      '# TWILIO_AUTH_TOKEN=',
      '# TWILIO_WHATSAPP_FROM=',
    ].join('\n');
    try {
      await navigator.clipboard.writeText(template);
      setCopiedEnv(true);
      window.setTimeout(() => setCopiedEnv(false), 2500);
    } catch {
      setErrorMsg('Could not copy variable names to clipboard.');
    }
  };

  useEffect(() => {
    if (!settings) return;
    setEmail(settings.email || '');
    setWhatsappNumber(settings.whatsappNumber || '');
    setDefaultChannel(settings.defaultChannel);
    setPreferredLanguage(settings.preferredLanguage || 'en');
    setTimezone(settings.timezone || 'UTC');
    setQuietHoursEnabled(Boolean(settings.quietHoursEnabled));
    setQuietHoursStart(settings.quietHoursStart || '22:00');
    setQuietHoursEnd(settings.quietHoursEnd || '07:00');
    setBrowserNotifications(Boolean(settings.browserNotifications));
  }, [settings]);

  const handleNotificationToggle = async (checked: boolean) => {
    if (checked && typeof window !== 'undefined' && 'Notification' in window) {
      if (Notification.permission === 'default') {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') {
          setBrowserNotifications(false);
          setErrorMsg('Browser notifications were blocked. Enable them in your browser settings.');
          return;
        }
      } else if (Notification.permission === 'denied') {
        setBrowserNotifications(false);
        setErrorMsg('Browser notifications are blocked in this browser.');
        return;
      }
    }
    setErrorMsg(null);
    setBrowserNotifications(checked);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSavedNotice(false);
    setSaving(true);
    try {
      await onSave({
        email,
        whatsappNumber,
        defaultChannel,
        preferredLanguage,
        timezone,
        quietHoursEnabled,
        quietHoursStart,
        quietHoursEnd,
        browserNotifications,
      });
      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-8 items-start">
      <form
        onSubmit={(e) => void handleSubmit(e)}
        className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Default Reminder Contacts
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            These contact details pre-fill new tasks and stay private to your account.
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700" role="alert">
            {errorMsg}
          </div>
        )}

        <div className="space-y-4">
          <div>
            <label htmlFor="pref-email" className="block text-sm font-medium text-slate-800 mb-1.5">
              Default email address
            </label>
            <input
              id="pref-email"
              type="email"
              maxLength={FIELD_LIMITS.emailMax}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="pref-whatsapp" className="block text-sm font-medium text-slate-800 mb-1.5">
              Default WhatsApp number <span className="text-slate-500 font-normal">(country code)</span>
            </label>
            <input
              id="pref-whatsapp"
              type="tel"
              maxLength={FIELD_LIMITS.phoneMax}
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              placeholder="+14155550199"
              className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-800 mb-2">
              Default channel for new tasks
            </span>
            <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg max-w-sm">
              {CHANNEL_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDefaultChannel(opt.value)}
                  className={`py-2 px-3 text-sm font-medium rounded-md transition-colors whitespace-nowrap ${
                    defaultChannel === opt.value
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="pref-lang" className="block text-sm font-medium text-slate-800 mb-1.5">
              Default language for new tasks
            </label>
            <select
              id="pref-lang"
              value={preferredLanguage}
              onChange={(e) => setPreferredLanguage(e.target.value)}
              className="w-full max-w-sm px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-900 focus:border-teal-700 focus:outline-none"
            >
              {LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.nativeName} — {lang.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-5 border-t border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-medium text-slate-900">Quiet hours</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Pause automatic reminder dispatches during sleeping or off-duty hours.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={quietHoursEnabled}
                onChange={(e) => setQuietHoursEnabled(e.target.checked)}
                className="w-4 h-4 accent-teal-700 rounded"
              />
              Enable
            </label>
          </div>

          {quietHoursEnabled && (
            <div className="grid grid-cols-2 gap-4 max-w-sm">
              <div>
                <label htmlFor="qh-start" className="block text-xs text-slate-500 mb-1">
                  Start
                </label>
                <input
                  id="qh-start"
                  type="time"
                  value={quietHoursStart}
                  onChange={(e) => setQuietHoursStart(e.target.value || '22:00')}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
              <div>
                <label htmlFor="qh-end" className="block text-xs text-slate-500 mb-1">
                  End
                </label>
                <input
                  id="qh-end"
                  type="time"
                  value={quietHoursEnd}
                  onChange={(e) => setQuietHoursEnd(e.target.value || '07:00')}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg bg-white text-slate-900"
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-4 pt-2">
            <div className="flex items-start gap-2.5">
              <Bell className="w-4 h-4 text-slate-500 mt-0.5 shrink-0" />
              <div>
                <h3 className="text-sm font-medium text-slate-900">Desktop notifications</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Show a browser alert when a scheduled reminder comes due while PingUntil is open.
                </p>
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={browserNotifications}
                onChange={(e) => void handleNotificationToggle(e.target.checked)}
                className="w-4 h-4 accent-teal-700 rounded"
              />
              Enable
            </label>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-200 flex items-center justify-between gap-4">
          <div className="text-xs text-slate-500 font-mono truncate">
            Timezone: {timezone}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            {savedNotice && (
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Saved
              </span>
            )}
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </div>
      </form>

      {/* Server-side outbound channel capability reference (read-only, zero key inputs) */}
      <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900">
            Automatic Dispatch Setup
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            PingUntil sends automatic messages through your server secrets. Until connected, every reminder provides one-tap WhatsApp and mailto links.
          </p>
        </div>

        <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
          <div className="py-4 space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-900">
                <Mail className="w-4 h-4 text-teal-700" />
                Email Delivery
              </span>
              <span
                className={`text-xs font-medium ${
                  providerStatus?.email.configured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {providerStatus?.email.configured
                  ? `Connected (${providerStatus.email.provider})`
                  : 'Manual mailto mode'}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Add either <span className="font-mono text-slate-800">RESEND_API_KEY</span> +{' '}
              <span className="font-mono text-slate-800">EMAIL_FROM</span>, or{' '}
              <span className="font-mono text-slate-800">SMTP_HOST</span>,{' '}
              <span className="font-mono text-slate-800">SMTP_PORT</span>,{' '}
              <span className="font-mono text-slate-800">SMTP_USER</span>,{' '}
              <span className="font-mono text-slate-800">SMTP_PASS</span>, and{' '}
              <span className="font-mono text-slate-800">EMAIL_FROM</span> in Secrets.
            </p>
          </div>

          <div className="py-4 space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-sm font-medium text-slate-900">
                <MessageCircle className="w-4 h-4 text-teal-700" />
                WhatsApp Delivery
              </span>
              <span
                className={`text-xs font-medium ${
                  providerStatus?.whatsapp.configured ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {providerStatus?.whatsapp.configured
                  ? `Connected (${providerStatus.whatsapp.provider})`
                  : 'Manual wa.me mode'}
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Add either <span className="font-mono text-slate-800">WHATSAPP_ACCESS_TOKEN</span> +{' '}
              <span className="font-mono text-slate-800">WHATSAPP_PHONE_NUMBER_ID</span> (Meta Cloud API), or{' '}
              <span className="font-mono text-slate-800">TWILIO_ACCOUNT_SID</span>,{' '}
              <span className="font-mono text-slate-800">TWILIO_AUTH_TOKEN</span>, and{' '}
              <span className="font-mono text-slate-800">TWILIO_WHATSAPP_FROM</span> in Secrets.
            </p>
          </div>
        </div>

        <div className="flex items-start gap-2.5 text-xs text-slate-600 leading-relaxed">
          <Info className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
          <p>
            Provider credentials stay securely on the server and are never stored in browser storage or task records. Automatic due-date checks run while PingUntil is open.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleCopyEnvTemplate()}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap"
        >
          {copiedEnv ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-700" />
              Copied secret variable names
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              Copy secret variable names
            </>
          )}
        </button>
      </section>
    </div>
  );
}
