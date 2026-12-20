import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import nodemailer from 'nodemailer';
import { initializeApp, getApps, getApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Load Firebase projectId purely for stateless ID token verification (requires zero IAM)
function readFirebaseProjectId(): string | null {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as { projectId?: string };
    if (!raw.projectId || raw.projectId === 'remixed-project-id') return null;
    return raw.projectId;
  } catch {
    return null;
  }
}

const projectId = readFirebaseProjectId();
const adminApp = projectId
  ? getApps().length
    ? getApp()
    : initializeApp({ projectId })
  : null;

function getProviderStatus() {
  const hasResend = Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
  const hasSmtp = Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS &&
      process.env.EMAIL_FROM
  );
  const hasMetaWhatsApp = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
  );
  const hasTwilioWhatsApp = Boolean(
    process.env.TWILIO_ACCOUNT_SID &&
      process.env.TWILIO_AUTH_TOKEN &&
      process.env.TWILIO_WHATSAPP_FROM
  );

  return {
    email: {
      configured: hasResend || hasSmtp,
      provider: hasResend ? 'Resend' : hasSmtp ? 'SMTP' : null,
    },
    whatsapp: {
      configured: hasMetaWhatsApp || hasTwilioWhatsApp,
      provider: hasMetaWhatsApp
        ? 'Meta WhatsApp Cloud API'
        : hasTwilioWhatsApp
          ? 'Twilio WhatsApp'
          : null,
    },
  };
}

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^\+?[0-9]{7,15}$/;

type ChannelOutcome = {
  channel: 'email' | 'whatsapp';
  recipient: string;
  deliveryStatus: 'sent' | 'manual_ready' | 'failed';
  provider: string;
  errorMessage: string;
};

async function sendEmailReminder(
  to: string,
  subject: string,
  textBody: string
): Promise<ChannelOutcome> {
  if (!EMAIL_RE.test(to)) {
    return {
      channel: 'email',
      recipient: to || 'missing',
      deliveryStatus: 'failed',
      provider: 'validation',
      errorMessage: 'Please provide a valid email address.',
    };
  }

  // Option 1: Resend HTTP API
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) {
    try {
      const resp = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM,
          to: [to],
          subject,
          text: textBody,
        }),
      });
      if (!resp.ok) {
        const errText = await resp.text();
        return {
          channel: 'email',
          recipient: to,
          deliveryStatus: 'failed',
          provider: 'Resend',
          errorMessage: `Email provider rejected request (${resp.status}). ${errText.slice(0, 180)}`,
        };
      }
      return {
        channel: 'email',
        recipient: to,
        deliveryStatus: 'sent',
        provider: 'Resend',
        errorMessage: '',
      };
    } catch (err) {
      return {
        channel: 'email',
        recipient: to,
        deliveryStatus: 'failed',
        provider: 'Resend',
        errorMessage: err instanceof Error ? err.message.slice(0, 240) : 'Network error sending email.',
      };
    }
  }

  // Option 2: SMTP via Nodemailer
  if (
    process.env.SMTP_HOST &&
    process.env.SMTP_USER &&
    process.env.SMTP_PASS &&
    process.env.EMAIL_FROM
  ) {
    try {
      const port = Number(process.env.SMTP_PORT || 587);
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port,
        secure: port === 465,
        auth: {
          user: process.env.SMTP_USER,
          pass: process.env.SMTP_PASS,
        },
      });
      await transporter.sendMail({
        from: process.env.EMAIL_FROM,
        to,
        subject,
        text: textBody,
      });
      return {
        channel: 'email',
        recipient: to,
        deliveryStatus: 'sent',
        provider: 'SMTP',
        errorMessage: '',
      };
    } catch (err) {
      return {
        channel: 'email',
        recipient: to,
        deliveryStatus: 'failed',
        provider: 'SMTP',
        errorMessage: err instanceof Error ? err.message.slice(0, 240) : 'SMTP send error.',
      };
    }
  }

  return {
    channel: 'email',
    recipient: to,
    deliveryStatus: 'manual_ready',
    provider: 'mailto',
    errorMessage: 'Automatic email delivery is not configured yet. Use the mailto link or add RESEND_API_KEY / SMTP settings in Secrets.',
  };
}

async function sendWhatsAppReminder(
  rawPhone: string,
  textBody: string
): Promise<ChannelOutcome> {
  const normalizedPhone = rawPhone.replace(/[\s\-()]/g, '');
  if (!PHONE_RE.test(normalizedPhone)) {
    return {
      channel: 'whatsapp',
      recipient: rawPhone || 'missing',
      deliveryStatus: 'failed',
      provider: 'validation',
      errorMessage: 'Please provide a valid phone number with country code (e.g. +14155550199).',
    };
  }

  const digitsOnly = normalizedPhone.replace(/^\+/, '');

  // Option 1: Meta WhatsApp Cloud API
  if (process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID) {
    try {
      const url = `https://graph.facebook.com/v21.0/${encodeURIComponent(process.env.WHATSAPP_PHONE_NUMBER_ID)}/messages`;
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: digitsOnly,
          type: 'text',
          text: { body: textBody },
        }),
      });
      if (!resp.ok) {
        const errText = await resp.text();
        return {
          channel: 'whatsapp',
          recipient: normalizedPhone,
          deliveryStatus: 'failed',
          provider: 'Meta WhatsApp Cloud API',
          errorMessage: `WhatsApp API rejected request (${resp.status}). ${errText.slice(0, 180)}`,
        };
      }
      return {
        channel: 'whatsapp',
        recipient: normalizedPhone,
        deliveryStatus: 'sent',
        provider: 'Meta WhatsApp Cloud API',
        errorMessage: '',
      };
    } catch (err) {
      return {
        channel: 'whatsapp',
        recipient: normalizedPhone,
        deliveryStatus: 'failed',
        provider: 'Meta WhatsApp Cloud API',
        errorMessage: err instanceof Error ? err.message.slice(0, 240) : 'Network error sending WhatsApp message.',
      };
    }
  }

  // Option 2: Twilio WhatsApp API
  if (
    process.env.TWILIO_ACCOUNT_SID &&
    process.env.TWILIO_AUTH_TOKEN &&
    process.env.TWILIO_WHATSAPP_FROM
  ) {
    try {
      const sid = process.env.TWILIO_ACCOUNT_SID;
      const authHeader = Buffer.from(`${sid}:${process.env.TWILIO_AUTH_TOKEN}`).toString('base64');
      const fromVal = process.env.TWILIO_WHATSAPP_FROM.startsWith('whatsapp:')
        ? process.env.TWILIO_WHATSAPP_FROM
        : `whatsapp:${process.env.TWILIO_WHATSAPP_FROM}`;
      const toVal = `whatsapp:+${digitsOnly}`;

      const form = new URLSearchParams({
        From: fromVal,
        To: toVal,
        Body: textBody,
      });

      const resp = await fetch(
        `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
        {
          method: 'POST',
          headers: {
            Authorization: `Basic ${authHeader}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        }
      );

      if (!resp.ok) {
        const errText = await resp.text();
        return {
          channel: 'whatsapp',
          recipient: normalizedPhone,
          deliveryStatus: 'failed',
          provider: 'Twilio WhatsApp',
          errorMessage: `Twilio rejected request (${resp.status}). ${errText.slice(0, 180)}`,
        };
      }
      return {
        channel: 'whatsapp',
        recipient: normalizedPhone,
        deliveryStatus: 'sent',
        provider: 'Twilio WhatsApp',
        errorMessage: '',
      };
    } catch (err) {
      return {
        channel: 'whatsapp',
        recipient: normalizedPhone,
        deliveryStatus: 'failed',
        provider: 'Twilio WhatsApp',
        errorMessage: err instanceof Error ? err.message.slice(0, 240) : 'Twilio request failed.',
      };
    }
  }

  return {
    channel: 'whatsapp',
    recipient: normalizedPhone,
    deliveryStatus: 'manual_ready',
    provider: 'wa.me',
    errorMessage: 'Automatic WhatsApp delivery is not configured yet. Use the WhatsApp link or add Meta Cloud API / Twilio settings in Secrets.',
  };
}

async function verifyAuthHeader(req: Request): Promise<{ uid: string; email?: string } | null> {
  if (!adminApp) return null;
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken) return null;

  try {
    const decoded = await getAuth(adminApp).verifyIdToken(idToken);
    if (!decoded.uid || decoded.email_verified !== true) return null;
    return { uid: decoded.uid, email: decoded.email };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Public provider capability flags (no secrets exposed)
  app.get('/api/channels/status', (_req: Request, res: Response) => {
    res.json(getProviderStatus());
  });

  // Protected reminder dispatch endpoint
  app.post('/api/reminders/send', async (req: Request, res: Response) => {
    const verifiedUser = await verifyAuthHeader(req);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Authentication required to send reminders.' });
      return;
    }

    const body = req.body as {
      taskTitle?: unknown;
      subject?: unknown;
      message?: unknown;
      channel?: unknown;
      recipientEmail?: unknown;
      recipientPhone?: unknown;
    };

    const taskTitle = typeof body.taskTitle === 'string' ? body.taskTitle.trim().slice(0, 160) : '';
    const customSubject = typeof body.subject === 'string' ? body.subject.trim().slice(0, 200) : '';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1000) : '';
    const channel = body.channel;
    const recipientEmail = typeof body.recipientEmail === 'string' ? body.recipientEmail.trim().slice(0, 254) : '';
    const recipientPhone = typeof body.recipientPhone === 'string' ? body.recipientPhone.trim().slice(0, 20) : '';

    if (!taskTitle || !message) {
      res.status(400).json({ error: 'Task title and reminder message are required.' });
      return;
    }

    if (channel !== 'email' && channel !== 'whatsapp' && channel !== 'both') {
      res.status(400).json({ error: 'Channel must be email, whatsapp, or both.' });
      return;
    }

    const outcomes: ChannelOutcome[] = [];

    if (channel === 'email' || channel === 'both') {
      const subject = customSubject || `Reminder: ${taskTitle}`;
      outcomes.push(await sendEmailReminder(recipientEmail, subject, message));
    }

    if (channel === 'whatsapp' || channel === 'both') {
      outcomes.push(await sendWhatsAppReminder(recipientPhone, message));
    }

    res.json({ outcomes });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`PingUntil server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
