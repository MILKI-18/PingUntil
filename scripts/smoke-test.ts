import fs from 'node:fs';
import path from 'node:path';
import {
  buildMailtoUrl,
  buildReminderMessage,
  buildReminderSubject,
  buildWhatsAppShareUrl,
  buildWhatsAppUrl,
  computeNextReminderAtMs,
  computeUpcomingOccurrences,
  isWithinQuietHours,
} from '../src/utils/schedule.ts';
import {
  LANGUAGES,
  getLanguageOption,
  getLocalizedGreeting,
  isValidLanguageCode,
} from '../src/utils/i18n.ts';
import { REMINDER_TEMPLATES, TASK_CATEGORIES } from '../src/utils/templates.ts';
import {
  CalendarAuthError,
  createCalendarEventFromTask,
  deleteCalendarEvent,
  listUpcomingCalendarEvents,
  updateCalendarEventFromTask,
} from '../src/utils/googleCalendar.ts';
import { createInitialDemoState, sortDemoTasks } from '../src/utils/demoData.ts';
import type { DeliverySettings, ReminderTask } from '../src/types.ts';

const ROOT = path.resolve(import.meta.dirname, '..');
const BASE_URL = process.env.SMOKE_BASE_URL || 'http://localhost:3000';
const DEFAULT_DB_ID = 'ai-studio-5a0f1b0f-761b-43f2-9ea0-611c9a45b672';

let failures = 0;

function assert(condition: boolean, label: string, detail = '') {
  if (condition) {
    console.log(`PASS  ${label}`);
  } else {
    failures++;
    console.error(`FAIL  ${label}${detail ? ` — ${detail}` : ''}`);
  }
}

async function checkServerAndAssets() {
  const statusRes = await fetch(`${BASE_URL}/api/channels/status`);
  const statusJson = (await statusRes.json()) as {
    email?: { configured: boolean };
    whatsapp?: { configured: boolean };
  };
  assert(statusRes.status === 200, 'GET /api/channels/status returns 200');
  assert(!statusRes.headers.get('x-powered-by'), 'X-Powered-By header is disabled');
  assert(
    typeof statusJson.email?.configured === 'boolean' &&
      typeof statusJson.whatsapp?.configured === 'boolean',
    'Channel status payload has email/whatsapp flags'
  );

  const unauthRes = await fetch(`${BASE_URL}/api/reminders/send`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      taskTitle: 'Smoke',
      message: 'Hello',
      channel: 'email',
      recipientEmail: 'a@b.com',
    }),
  });
  assert(unauthRes.status === 401, 'POST /api/reminders/send rejects unauthenticated request (401)');

  const badTokRes = await fetch(`${BASE_URL}/api/reminders/send`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer invalid-token',
    },
    body: JSON.stringify({
      taskTitle: 'Smoke',
      message: 'Hello',
      channel: 'email',
      recipientEmail: 'a@b.com',
    }),
  });
  assert(badTokRes.status === 401, 'POST /api/reminders/send rejects invalid token (401)');

  const htmlRes = await fetch(`${BASE_URL}/`);
  const html = await htmlRes.text();
  assert(htmlRes.status === 200 && html.includes('id="root"'), 'GET / serves SPA entry HTML');

  const imgDir = path.join(ROOT, 'src', 'assets', 'images');
  const imgs = fs.existsSync(imgDir) ? fs.readdirSync(imgDir) : [];
  assert(imgs.length >= 3, 'Generated latte/cappuccino images exist in src/assets/images');
  for (const img of imgs) {
    const r = await fetch(`${BASE_URL}/src/assets/images/${img}`);
    assert(r.status === 200, `Asset /src/assets/images/${img} returns 200`);
  }
}

async function checkFirestoreAndRulesParity() {
  const cfgPath = path.join(ROOT, 'firebase-applet-config.json');
  const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as {
    projectId: string;
    apiKey: string;
    firestoreDatabaseId?: string;
  };
  const dbId = cfg.firestoreDatabaseId || DEFAULT_DB_ID;
  const fsRes = await fetch(
    `https://firestore.googleapis.com/v1/projects/${cfg.projectId}/databases/${dbId}/documents/test/connection?key=${cfg.apiKey}`
  );
  assert(
    fsRes.status === 403,
    `Firestore named DB (${dbId}) is live and enforces rules (403 to unauth)`,
    `got ${fsRes.status}`
  );

  const bp = JSON.parse(fs.readFileSync(path.join(ROOT, 'firebase-blueprint.json'), 'utf8')) as {
    entities: Record<string, { properties?: Record<string, unknown> }>;
  };
  const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
  for (const [name, def] of Object.entries(bp.entities)) {
    const props = Object.keys(def.properties || {});
    const missing = props.filter((p) => !rules.includes(`'${p}'`));
    assert(
      missing.length === 0,
      `Blueprint entity ${name} fields match firestore.rules`,
      missing.join(', ')
    );
  }
}

function checkI18nAndSchedule() {
  let langIssues = 0;
  for (const lang of LANGUAGES) {
    if (!isValidLanguageCode(lang.code)) langIssues++;
    if (!getLocalizedGreeting('Mom', lang.code).includes('Mom')) langIssues++;
    const msg = buildReminderMessage({
      title: 'Take medicine',
      notes: 'With water',
      language: lang.code,
      reminderTarget: 'other',
      recipientName: 'Mom',
      customMessage: '',
      remindersSentCount: 0,
      frequencyType: 'daily',
      frequencyValue: 1,
      preferredTime: '08:30',
      daysOfWeek: [],
    });
    if (!msg.includes('Mom') || !msg.includes('Take medicine')) langIssues++;
  }
  assert(langIssues === 0, `All ${LANGUAGES.length} languages render valid greetings and messages`);
  assert(
    getLanguageOption('ar').dir === 'rtl' && getLanguageOption('ur').dir === 'rtl',
    'RTL direction configured for Arabic and Urdu'
  );

  const subj = buildReminderSubject({
    title: 'Medicine',
    language: 'hi',
    reminderTarget: 'other',
    recipientName: 'Mom',
  });
  assert(subj.includes('Mom'), 'Personalized subject includes recipient name');
  assert(
    Boolean(buildWhatsAppUrl('+91 98765-43210', 'Hi')?.startsWith('https://wa.me/919876543210?text=')),
    'WhatsApp deep link builder normalizes phone number'
  );
  assert(
    buildWhatsAppShareUrl('Family reminder!').startsWith('https://wa.me/?text=Family%20reminder'),
    'WhatsApp group share URL builder encodes message without phone'
  );
  assert(
    Boolean(buildMailtoUrl('mom@example.com', subj, 'Hi')?.startsWith('mailto:mom%40example.com?')),
    'Mailto URL builder encodes recipient and subject'
  );

  const base = Date.parse('2026-12-20T08:00:00Z');
  const nextDaily = computeNextReminderAtMs(
    { frequencyType: 'daily', frequencyValue: 1, preferredTime: '09:00', daysOfWeek: [] },
    base
  );
  const upcoming = computeUpcomingOccurrences(
    { frequencyType: 'weekly', frequencyValue: 1, preferredTime: '09:00', daysOfWeek: [1, 3, 5] },
    3,
    base
  );
  assert(
    nextDaily > base && upcoming.length === 3 && upcoming[0] < upcoming[1] && upcoming[1] < upcoming[2],
    'Daily and weekly schedule calculations are strictly monotonic'
  );

  const tzSettings: DeliverySettings = {
    ownerId: 'u',
    email: '',
    whatsappNumber: '',
    defaultChannel: 'email',
    timezone: 'UTC',
    quietHoursEnabled: true,
    quietHoursStart: '22:00',
    quietHoursEnd: '07:00',
    browserNotifications: false,
  };
  assert(
    isWithinQuietHours(tzSettings, Date.parse('2026-12-20T23:30:00Z')) === true &&
      isWithinQuietHours(tzSettings, Date.parse('2026-12-20T12:00:00Z')) === false,
    'Timezone-aware overnight quiet hours check works in UTC'
  );

  const momTpl = REMINDER_TEMPLATES.find((t) => t.id === 'mom_medicine');
  assert(
    Boolean(momTpl && momTpl.reminderTarget === 'other' && momTpl.channel === 'whatsapp' && TASK_CATEGORIES.length >= 7),
    'Templates (including Mom medicine) and categories are intact'
  );
}

async function checkGoogleCalendarClient() {
  const realFetch = globalThis.fetch;
  const recorded: Array<{ url: string; method: string; body?: Record<string, unknown> }> = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const auth = (init?.headers as Record<string, string> | undefined)?.Authorization || '';
    const u = String(url);
    const method = init?.method || 'GET';
    recorded.push({
      url: u,
      method,
      body: typeof init?.body === 'string' ? (JSON.parse(init.body) as Record<string, unknown>) : undefined,
    });
    if (auth.includes('expired')) return new Response('unauth', { status: 401 });
    if (auth.includes('forbidden')) return new Response('forbidden', { status: 403 });
    if (method === 'DELETE') return new Response(null, { status: 204 });
    if (method === 'GET') {
      return new Response(
        JSON.stringify({
          items: [
            {
              id: 'ev1',
              summary: 'Clinic checkup',
              start: { dateTime: '2026-12-21T10:00:00Z' },
              end: { dateTime: '2026-12-21T10:30:00Z' },
            },
          ],
        }),
        { status: 200 }
      );
    }
    return new Response(
      JSON.stringify({ id: 'evt_ok', htmlLink: 'https://calendar.google.com/evt_ok' }),
      { status: 200 }
    );
  }) as typeof fetch;

  try {
    const sampleTask: ReminderTask = {
      id: 't1',
      ownerId: 'u1',
      title: 'Take medicine',
      notes: 'With warm water',
      language: 'hi',
      reminderTarget: 'other',
      recipientName: 'Mom',
      channel: 'whatsapp',
      recipientEmail: '',
      recipientPhone: '+919876543210',
      frequencyType: 'daily',
      frequencyValue: 1,
      preferredTime: '08:30',
      daysOfWeek: [],
      priority: 'high',
      status: 'active',
      nextReminderAtMs: Date.parse('2026-12-21T03:00:00Z'),
      lastSentAtMs: null,
      snoozedUntilMs: null,
      remindersSentCount: 0,
      maxReminders: 14,
      customMessage: '',
      completedAtMs: null,
    };

    const list = await listUpcomingCalendarEvents('ok-tok', 5);
    assert(list.length === 1 && list[0].summary === 'Clinic checkup', 'Calendar list parses events');

    const created = await createCalendarEventFromTask('ok-tok', sampleTask, 'Asia/Kolkata');
    assert(created.eventId === 'evt_ok', 'Calendar create returns eventId');
    assert(
      recorded[1].body?.summary === 'Remind Mom: Take medicine',
      'Calendar create personalizes summary for someone else'
    );

    await createCalendarEventFromTask(
      'ok-tok',
      { ...sampleTask, frequencyType: 'hourly', frequencyValue: 2 },
      'Asia/Kolkata'
    );
    assert(recorded[2].body?.recurrence === undefined, 'Calendar omits unsupported hourly RRULE');

    await updateCalendarEventFromTask(
      'ok-tok',
      'ev/special',
      { ...sampleTask, frequencyType: 'weekly', daysOfWeek: [1, 3, 5], maxReminders: null },
      'Asia/Kolkata'
    );
    assert(recorded[3].url.includes('ev%2Fspecial'), 'Calendar update URL-encodes eventId');

    await deleteCalendarEvent('ok-tok', 'evt_ok');
    assert(recorded[4].method === 'DELETE', 'Calendar delete sends DELETE');

    let caught401 = false;
    let caught403 = false;
    try {
      await listUpcomingCalendarEvents('expired');
    } catch (e) {
      caught401 = e instanceof CalendarAuthError;
    }
    try {
      await listUpcomingCalendarEvents('forbidden');
    } catch (e) {
      caught403 = e instanceof CalendarAuthError;
    }
    assert(caught401 && caught403, 'Calendar API throws CalendarAuthError on 401 and 403');
  } finally {
    globalThis.fetch = realFetch;
  }
}

function checkDemoMode() {
  const base = Date.parse('2026-12-20T12:00:00Z');
  const demo = createInitialDemoState(base);
  const activeCount = demo.tasks.filter((t) => t.status !== 'done').length;
  const dueCount = demo.tasks.filter((t) => t.status !== 'done' && t.nextReminderAtMs <= base).length;
  const doneCount = demo.tasks.filter((t) => t.status === 'done').length;
  assert(
    activeCount >= 2 && dueCount >= 1 && doneCount >= 1 && demo.contacts.length >= 2,
    'Demo starter state includes active, due-now, completed tasks, and saved contacts'
  );
  assert(
    demo.logs.every((l) => l.deliveryStatus === 'manual_ready'),
    'Demo starter logs honestly use manual_ready (never fake sent)'
  );
  const sorted = sortDemoTasks(demo.tasks);
  assert(sorted[0].isPinned === true, 'sortDemoTasks pins pinned reminders to the top');
}

async function main() {
  console.log(`Running PingUntil smoke tests against ${BASE_URL}\n`);
  await checkServerAndAssets();
  await checkFirestoreAndRulesParity();
  checkI18nAndSchedule();
  checkDemoMode();
  await checkGoogleCalendarClient();
  console.log(`\nSmoke test complete: ${failures === 0 ? 'ALL PASSED' : `${failures} FAILED`}`);
  if (failures > 0) process.exit(1);
}

main().catch((err) => {
  console.error('Smoke test crashed:', err);
  process.exit(1);
});
