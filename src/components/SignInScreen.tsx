import { useState } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Mail,
  MessageCircle,
  Moon,
  Repeat,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';

interface SignInScreenProps {
  onSignIn: () => Promise<void>;
  onStartDemo: () => void;
  errorMessage: string | null;
}

const HERO_IMAGE = '/src/assets/images/hero_latte_workspace_1797776877726.jpg';
const MORNING_IMAGE = '/src/assets/images/feature_morning_check_1797776877078.jpg';
const STUDIO_IMAGE = '/src/assets/images/feature_calm_studio_1797776878153.jpg';

type DemoChannel = 'whatsapp' | 'email' | 'both';
type DemoCadence = '15m' | '2h' | 'daily';

interface DemoPreset {
  id: string;
  title: string;
  note: string;
  defaultChannel: DemoChannel;
  defaultCadence: DemoCadence;
  nextTimes: Record<DemoCadence, string[]>;
  sentCount: number;
}

const DEMO_PRESETS: DemoPreset[] = [
  {
    id: 'invoice',
    title: 'Send Q4 client invoice',
    note: 'Attach final PDF and confirm bank reference.',
    defaultChannel: 'both',
    defaultCadence: '2h',
    nextTimes: {
      '15m': ['10:15 AM', '10:30 AM', '10:45 AM'],
      '2h': ['12:00 PM', '2:00 PM', '4:00 PM'],
      daily: ['Tomorrow · 9:00 AM', 'Tue · 9:00 AM', 'Wed · 9:00 AM'],
    },
    sentCount: 2,
  },
  {
    id: 'meds',
    title: 'Evening vitamins & water',
    note: 'Take with dinner before quiet hours begin.',
    defaultChannel: 'whatsapp',
    defaultCadence: '15m',
    nextTimes: {
      '15m': ['8:00 PM', '8:15 PM', '8:30 PM'],
      '2h': ['8:00 PM', '10:00 PM', '12:00 AM'],
      daily: ['Today · 8:00 PM', 'Tomorrow · 8:00 PM', 'Wed · 8:00 PM'],
    },
    sentCount: 1,
  },
  {
    id: 'report',
    title: 'Submit expense receipts',
    note: 'Upload travel receipts to finance portal.',
    defaultChannel: 'email',
    defaultCadence: 'daily',
    nextTimes: {
      '15m': ['9:15 AM', '9:30 AM', '9:45 AM'],
      '2h': ['11:00 AM', '1:00 PM', '3:00 PM'],
      daily: ['Tomorrow · 9:00 AM', 'Wed · 9:00 AM', 'Thu · 9:00 AM'],
    },
    sentCount: 3,
  },
];

const CADENCE_LABELS: Record<DemoCadence, string> = {
  '15m': 'Every 15 min',
  '2h': 'Every 2 hours',
  daily: 'Daily at 09:00',
};

const CHANNEL_LABELS: Record<DemoChannel, string> = {
  whatsapp: 'WhatsApp',
  email: 'Email',
  both: 'WhatsApp & Email',
};

export function SignInScreen({ onSignIn, onStartDemo, errorMessage }: SignInScreenProps) {
  const [signingIn, setSigningIn] = useState(false);
  const [heroFailed, setHeroFailed] = useState(false);
  const [morningFailed, setMorningFailed] = useState(false);
  const [studioFailed, setStudioFailed] = useState(false);

  // Interactive landing preview state
  const [presetId, setPresetId] = useState<string>(DEMO_PRESETS[0].id);
  const [demoChannel, setDemoChannel] = useState<DemoChannel>(DEMO_PRESETS[0].defaultChannel);
  const [demoCadence, setDemoCadence] = useState<DemoCadence>(DEMO_PRESETS[0].defaultCadence);
  const [demoDone, setDemoDone] = useState(false);

  const activePreset = DEMO_PRESETS.find((p) => p.id === presetId) ?? DEMO_PRESETS[0];

  const handleSelectPreset = (preset: DemoPreset) => {
    setPresetId(preset.id);
    setDemoChannel(preset.defaultChannel);
    setDemoCadence(preset.defaultCadence);
    setDemoDone(false);
  };

  const handleClick = async () => {
    setSigningIn(true);
    try {
      await onSignIn();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: Brand wordmark — 4 single-line links — 1 primary CTA */}
      <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/80">
        <div className="w-full max-w-6xl mx-auto px-6 sm:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            PingUntil
          </a>
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a
              href="#preview"
              className="hover:text-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Preview
            </a>
            <a
              href="#rhythm"
              className="hover:text-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Schedule
            </a>
            <a
              href="#channels"
              className="hover:text-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Channels
            </a>
            <a
              href="#calm"
              className="hover:text-teal-800 transition-colors whitespace-nowrap shrink-0"
            >
              Quiet Hours
            </a>
          </nav>
          <button
            type="button"
            onClick={() => void handleClick()}
            disabled={signingIn}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            {signingIn ? 'Signing in...' : 'Sign in'}
          </button>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero Band */}
        <section className="bg-hero-aura border-b border-slate-200/80">
          <div className="w-full max-w-6xl mx-auto px-6 sm:px-8 py-14 lg:py-20">
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-medium text-teal-800 tracking-wide mb-4">
                  WhatsApp &amp; Email follow-ups that never forget
                </p>
                <h1 className="font-display text-[clamp(2.35rem,4.4vw,3.6rem)] leading-[1.07] tracking-tight font-bold text-slate-900 [text-wrap:balance] mb-5">
                  Reminders that keep nudging until it is done.
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl mb-8">
                  Turn important tasks into steady repeating check-ins sent to WhatsApp, email, or both. Snooze when busy, review every ping, and stop the loop the moment you check it off.
                </p>

                <div className="flex flex-wrap items-center gap-3 mb-6">
                  <button
                    type="button"
                    onClick={() => void handleClick()}
                    disabled={signingIn}
                    className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 min-h-[48px] shadow-sm"
                  >
                    {signingIn ? 'Connecting Google...' : 'Continue with Google'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={onStartDemo}
                    className="inline-flex items-center gap-2 px-5 py-3.5 text-sm font-medium text-slate-700 bg-white border border-slate-300/90 rounded-lg hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 min-h-[48px]"
                  >
                    Try live demo
                  </button>
                </div>

                {errorMessage && (
                  <p className="text-sm text-red-700 mb-4" role="alert">
                    {errorMessage}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 pt-2">
                  <span>Free Google sign-in</span>
                  <span aria-hidden="true">·</span>
                  <span>One-tap wa.me &amp; mailto ready</span>
                  <span aria-hidden="true">·</span>
                  <span>Cloud-synced tasks</span>
                </div>
              </div>

              <div className="lg:col-span-6 flex">
                <div className="relative w-full min-h-[300px] lg:min-h-[430px] rounded-2xl overflow-hidden border border-slate-200/90 shadow-[0_24px_50px_-24px_rgba(15,23,42,0.22)] bg-slate-100">
                  {!heroFailed ? (
                    <img
                      src={HERO_IMAGE}
                      alt="Bright morning desk with creamy latte art cappuccino, brass timer, open linen planner with teal ribbon, and smartphone"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-100 via-white to-teal-50 flex flex-col items-center justify-center p-10 text-center">
                      <BellRing className="w-10 h-10 text-teal-700 mb-4" />
                      <p className="font-display text-lg font-semibold text-slate-800">
                        Calm repeating reminders for daily follow-through
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Full-width workflow strip directly below hero split */}
            <div
              id="rhythm"
              className="mt-14 pt-8 border-t border-slate-200/90 grid sm:grid-cols-2 lg:grid-cols-4 gap-8"
            >
              <div>
                <p className="font-mono tabular-nums text-xs text-teal-800 font-medium mb-1.5">
                  01. Create once
                </p>
                <p className="font-display text-sm font-semibold text-slate-900 mb-1">
                  Set the task &amp; message
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Add context, pick your contact, and preview the exact reminder text before scheduling.
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xs text-teal-800 font-medium mb-1.5">
                  02. Pick cadence
                </p>
                <p className="font-display text-sm font-semibold text-slate-900 mb-1">
                  Minutes to weekly
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Follow up every 15 minutes, every few hours, daily at a chosen time, or on select weekdays.
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xs text-teal-800 font-medium mb-1.5">
                  03. Deliver anywhere
                </p>
                <p className="font-display text-sm font-semibold text-slate-900 mb-1">
                  WhatsApp or email
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Send automatically via connected server providers or use one-tap WhatsApp and mailto links.
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-xs text-teal-800 font-medium mb-1.5">
                  04. Hard stop
                </p>
                <p className="font-display text-sm font-semibold text-slate-900 mb-1">
                  Stops when marked done
                </p>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Check off the task to lock the schedule, halt all future reminders, and archive its history.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Live Preview Section */}
        <section id="preview" className="py-16 lg:py-24 bg-white border-b border-slate-200/80">
          <div className="w-full max-w-6xl mx-auto px-6 sm:px-8">
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div className="max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance] mb-3">
                  See how a repeating reminder feels
                </h2>
                <p className="text-base text-slate-600 leading-relaxed">
                  Pick a sample task, adjust the channel and repeat rhythm, then mark it done — or jump into the interactive demo to create and edit your own.
                </p>
              </div>
              <button
                type="button"
                onClick={onStartDemo}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 min-h-[42px]"
              >
                Open full live demo
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid lg:grid-cols-12 gap-8 items-start bg-slate-50 bg-subtle-grid border border-slate-200 rounded-2xl p-6 sm:p-8">
              {/* Left controls */}
              <div className="lg:col-span-5 space-y-6">
                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-2">
                    Sample task
                  </span>
                  <div className="divide-y divide-slate-200 bg-white border border-slate-200 rounded-xl overflow-hidden">
                    {DEMO_PRESETS.map((preset) => {
                      const active = preset.id === presetId;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleSelectPreset(preset)}
                          className={`w-full text-left px-4 py-3.5 transition-colors ${
                            active
                              ? 'bg-teal-50/80 text-teal-950'
                              : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <p className="text-sm font-semibold text-slate-900">{preset.title}</p>
                          <p className="text-xs text-slate-500 mt-0.5">{preset.note}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-2">
                    Delivery channel
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-lg">
                    {(['whatsapp', 'email', 'both'] as DemoChannel[]).map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setDemoChannel(ch)}
                        className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          demoChannel === ch
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {ch === 'both' ? 'Both' : ch === 'whatsapp' ? 'WhatsApp' : 'Email'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-2">
                    Repeat frequency
                  </span>
                  <div className="grid grid-cols-3 gap-1 p-1 bg-slate-200/70 rounded-lg">
                    {(['15m', '2h', 'daily'] as DemoCadence[]).map((cad) => (
                      <button
                        key={cad}
                        type="button"
                        onClick={() => setDemoCadence(cad)}
                        className={`py-2 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          demoCadence === cad
                            ? 'bg-white text-slate-900 shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {cad === '15m' ? '15 min' : cad === '2h' ? '2 hours' : 'Daily'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right live preview card */}
              <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm">
                <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p
                      className={`font-display text-base font-semibold ${
                        demoDone ? 'text-slate-400 line-through' : 'text-slate-900'
                      }`}
                    >
                      {activePreset.title}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      {CHANNEL_LABELS[demoChannel]}
                      <span aria-hidden="true"> · </span>
                      {CADENCE_LABELS[demoCadence]}
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums">
                        {activePreset.sentCount} sent
                      </span>
                    </p>
                  </div>

                  {demoDone ? (
                    <button
                      type="button"
                      onClick={() => setDemoDone(false)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 transition-colors whitespace-nowrap"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Reopen preview
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDemoDone(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-teal-700 rounded-lg hover:bg-teal-800 transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Done
                    </button>
                  )}
                </div>

                <div className="p-6 space-y-5">
                  <div>
                    <p className="text-xs font-medium text-slate-500 mb-2">
                      Outgoing message
                    </p>
                    <div
                      className={`rounded-lg p-4 border text-sm leading-relaxed transition-opacity ${
                        demoDone
                          ? 'bg-slate-50 border-slate-200 text-slate-400 opacity-75'
                          : 'bg-teal-50/50 border-teal-100 text-slate-800'
                      }`}
                    >
                      <p className="font-semibold mb-1">
                        Reminder #{activePreset.sentCount + 1}: {activePreset.title}
                      </p>
                      <p className="text-slate-600 mb-2">{activePreset.note}</p>
                      <p className="text-xs text-slate-500">
                        Schedule: {CADENCE_LABELS[demoCadence]} — repeats until marked Done in PingUntil.
                      </p>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-slate-200">
                    {demoDone ? (
                      <div className="flex items-center gap-2.5 text-sm font-medium text-teal-800">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Task completed. All remaining reminders have been cancelled.</span>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs font-medium text-slate-500 mb-2.5">
                          Next 3 scheduled pings
                        </p>
                        <div className="grid sm:grid-cols-3 gap-3">
                          {activePreset.nextTimes[demoCadence].map((timeText, idx) => (
                            <div
                              key={timeText}
                              className="px-3.5 py-2.5 rounded-lg bg-slate-50 border border-slate-200"
                            >
                              <p className="font-mono tabular-nums text-[11px] text-slate-500">
                                Ping #{activePreset.sentCount + idx + 1}
                              </p>
                              <p className="font-mono tabular-nums text-xs font-semibold text-slate-900 mt-0.5">
                                {timeText}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Alternating Editorial Stories */}
        <section id="channels" className="py-16 lg:py-24 bg-slate-50 border-b border-slate-200/80">
          <div className="w-full max-w-6xl mx-auto px-6 sm:px-8 space-y-20">
            {/* Story 1 */}
            <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <div className="lg:col-span-6">
                <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-slate-200 shadow-[0_20px_44px_-24px_rgba(15,23,42,0.2)] bg-slate-100">
                  {!morningFailed ? (
                    <img
                      src={MORNING_IMAGE}
                      alt="Sunlit oak morning table with creamy iced oat latte, smartphone, pen, and short checklist"
                      referrerPolicy="no-referrer"
                      onError={() => setMorningFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-100 to-teal-50 flex items-center justify-center">
                      <MessageCircle className="w-10 h-10 text-teal-700" />
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-6 space-y-5">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                  Built around the channels you actually check
                </h2>
                <p className="text-base text-slate-600 leading-relaxed">
                  Browser popups disappear in seconds. PingUntil delivers clear, readable reminders straight to your WhatsApp chat or email inbox with your custom wording and repeat count intact.
                </p>
                <div className="pt-2 space-y-4 divide-y divide-slate-200">
                  <div className="flex items-start gap-3 pt-1">
                    <MessageCircle className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">WhatsApp follow-ups</p>
                      <p className="text-sm text-slate-600">
                        Use instant click-to-send links immediately, or connect Meta Cloud API or Twilio on the server for automatic background messages.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3 pt-4">
                    <Mail className="w-5 h-5 text-teal-700 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">Email reminders</p>
                      <p className="text-sm text-slate-600">
                        Automatic delivery via Resend or SMTP, paired with one-tap mailto drafts and a full delivery log of every send.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Story 2 */}
            <div id="calm" className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              <div className="lg:col-span-6 order-2 lg:order-1 space-y-5">
                <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                  Persistent when needed, quiet when you rest
                </h2>
                <p className="text-base text-slate-600 leading-relaxed">
                  Good reminders are firm without taking over your evening. Set quiet hours, snooze any task by 15 minutes to tomorrow morning, and cap maximum pings if a task has a natural cutoff.
                </p>
                <div className="grid sm:grid-cols-2 gap-5 pt-2">
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-slate-900">
                      <Moon className="w-4 h-4 text-teal-700 shrink-0" />
                      <h3 className="text-sm font-semibold">Quiet hours</h3>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Pause automatic pings overnight between your preferred start and end times.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-slate-900">
                      <Clock className="w-4 h-4 text-teal-700 shrink-0" />
                      <h3 className="text-sm font-semibold">Quick snooze</h3>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Defer any reminder by 15m, 1h, 3h, or until tomorrow at 9:00 AM in one click.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-slate-900">
                      <Repeat className="w-4 h-4 text-teal-700 shrink-0" />
                      <h3 className="text-sm font-semibold">Reminder caps</h3>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Let urgent tasks repeat indefinitely or stop automatically after a set number of pings.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-slate-900">
                      <ShieldCheck className="w-4 h-4 text-teal-700 shrink-0" />
                      <h3 className="text-sm font-semibold">Private by default</h3>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Your phone number, email address, and task logs stay isolated to your verified account.
                    </p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 order-1 lg:order-2">
                <div className="aspect-[4/3] w-full rounded-2xl overflow-hidden border border-slate-200 shadow-[0_20px_44px_-24px_rgba(15,23,42,0.2)] bg-slate-100">
                  {!studioFailed ? (
                    <img
                      src={STUDIO_IMAGE}
                      alt="Organized overhead studio desk with creamy flat white latte art, slate notebook, and olive branch"
                      referrerPolicy="no-referrer"
                      onError={() => setStudioFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-100 to-teal-50 flex items-center justify-center">
                      <CalendarClock className="w-10 h-10 text-teal-700" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bottom Conversion Band */}
        <section className="py-16 lg:py-20 px-6 sm:px-8 bg-slate-50">
          <div className="w-full max-w-6xl mx-auto rounded-2xl bg-cta-slate text-white px-8 py-12 sm:px-14 sm:py-16 flex flex-col md:flex-row md:items-center justify-between gap-8">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight [text-wrap:balance] mb-3">
                Stop letting important tasks slip after one alert.
              </h2>
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                Sign in with Google to create your first repeating WhatsApp or email reminder in less than a minute.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleClick()}
              disabled={signingIn}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold text-slate-900 bg-white rounded-lg hover:bg-slate-100 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 min-h-[48px]"
            >
              {signingIn ? 'Connecting...' : 'Continue with Google'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200">
        <div className="w-full max-w-6xl mx-auto px-6 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span className="font-display font-semibold text-slate-800">PingUntil</span>
          <span>Repeating task reminders for WhatsApp &amp; Email</span>
        </div>
      </footer>
    </div>
  );
}
