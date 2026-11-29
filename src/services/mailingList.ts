import { createHash, randomBytes } from 'node:crypto';
import express from 'express';
import { resolveDistributedAiUsageBackend, type DistributedAiUsageBackend } from './distributedAiUsageStore';

export interface MailingListOptions {
  env?: Record<string, string | undefined>;
  backend?: DistributedAiUsageBackend;
  fetchImpl?: typeof fetch;
  now?: () => number;
}
const PENDING = 'mailing_list_consent';
const LIMITS = 'mailing_list_limits';
const DAY = 86_400_000;
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const genericMessage = 'Check your inbox for a Mimi updates confirmation email. You are not subscribed until you confirm.';
class MailingError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
interface Consent {
  email: string;
  tokenHash: string;
  requestedAt: number;
  expiresAt: number;
  disclosure: 'mimi-updates-v1';
  delivered?: boolean;
  processingAt?: number;
  confirmedAt?: number;
  outcome?: string;
}
const invalid = () => new MailingError(400, 'This confirmation link is invalid or expired. Request a new one in Mimi’s account area.');

export function createMailingListRouter(options: MailingListOptions = {}) {
  const router = express.Router();
  const env = options.env || process.env;
  const backend = options.backend || resolveDistributedAiUsageBackend({ env });
  const request = options.fetchImpl || fetch;
  const now = options.now || Date.now;
  const origin = env.VERCEL_ENV === 'preview' && env.VERCEL_URL
    ? `https://${env.VERCEL_URL}` : (env.APP_ORIGIN || 'https://mimi.you');
  const key = env.RESEND_API_KEY || env.RESEND;
  const segment = env.RESEND_SEGMENT_ID;
  const unavailable = () => new MailingError(503, 'Mimi updates are temporarily unavailable. Please try again later.');
  async function api(route: string, method = 'GET', body?: unknown, idempotencyKey?: string) {
    const response = await request(`https://api.resend.com${route}`, {
      method,
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 404 && method === 'GET') return null;
    // Never return provider bodies, which may contain addresses or credentials.
    if (!response.ok) throw unavailable();
    return response.json();
  }
  router.use((_req, res, next) => {
    res.set({ 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'" });
    next();
  });
  router.post('/subscribe', express.json({ limit: '2kb' }), async (req, res) => {
    try {
      if (!key) throw unavailable();
      if (!req.is('application/json')) throw new MailingError(415, 'Use an email signup form.');
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      if (req.body?.consent !== true || email.length > 254 || !/^[^\s@<>"\\]+@[^\s@<>"\\]+\.[^\s@<>"\\]+$/.test(email)) {
        throw new MailingError(400, 'Enter a valid email and choose to receive Mimi updates.');
      }
      if (req.body?.website) return res.status(202).json({ message: genericMessage });
      const time = now();
      const id = hash(email);
      const token = randomBytes(32).toString('hex');
      // Vercel overwrites x-vercel-forwarded-for. Never trust caller-supplied x-forwarded-for.
      const ip = env.VERCEL ? String(req.headers['x-vercel-forwarded-for'] || 'unknown') : (req.socket.remoteAddress || 'unknown');
      const allowed = await backend.runTransaction(async tx => {
        const previous = await tx.get<Consent>(PENDING, id);
        const counters = await Promise.all([`ip-${hash(ip)}`, 'global'].map(async counterId => ({
          id: counterId, value: await tx.get<{ start: number; count: number }>(LIMITS, counterId),
        })));
        if (previous?.confirmedAt) return false;
        if (previous && time - previous.requestedAt < 15 * 60_000) {
          if (!previous.delivered) throw unavailable();
          return false;
        }
        for (const [i, counter] of counters.entries()) {
          if (counter.value && time - counter.value.start < 3_600_000 && counter.value.count >= (i === 0 ? 5 : 100)) {
            throw new MailingError(429, 'Too many signup requests. Please try again later.');
          }
        }
        for (const counter of counters) {
          const value = counter.value && time - counter.value.start < 3_600_000 ? counter.value : { start: time, count: 0 };
          await tx.set(LIMITS, counter.id, { start: value.start, count: value.count + 1 });
        }
        await tx.set<Consent>(PENDING, id, { email, tokenHash: hash(token), requestedAt: time,
          expiresAt: time + DAY, disclosure: 'mimi-updates-v1' });
        return true;
      });
      if (allowed) {
        const link = `${origin}/api/mailing-list/confirm?token=${id}.${token}`;
        await api('/emails', 'POST', {
          from: 'Mimi <hello@mimi.you>', reply_to: 'hello@mimi.you', to: [email],
          subject: 'Confirm your Mimi updates',
          text: `You asked to receive Mimi news, releases, and occasional updates. Confirm within 24 hours:\n${link}\n\nYou can unsubscribe from any update. If this wasn’t you, ignore this email; you won’t be subscribed.`,
        }, `mimi-updates-${hash(token)}`);
        await backend.runTransaction(async tx => {
          const record = await tx.get<Consent>(PENDING, id);
          if (record?.tokenHash === hash(token)) await tx.set(PENDING, id, { ...record, delivered: true });
        });
      }
      return res.status(202).json({ message: genericMessage });
    } catch (err) {
      const error = err instanceof MailingError ? err : unavailable();
      return res.status(error.status).json({ error: error.message });
    }
  });
  function tokenParts(raw: unknown) {
    if (typeof raw !== 'string' || !/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(raw)) throw invalid();
    return raw.split('.');
  }
  function valid(record: Consent | null, token: string): record is Consent {
    return !!record && record.tokenHash === hash(token) && record.expiresAt > now();
  }
  function page(res: express.Response, status: number, text: string, token?: string) {
    // Only static text and strictly validated hexadecimal tokens enter HTML.
    return res.status(status).type('html').send(`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mimi updates</title><main><h1>Mimi updates</h1><p>${text}</p>${token ? `<form method="post" action="/api/mailing-list/confirm"><input type="hidden" name="token" value="${token}"><button type="submit">Confirm my subscription</button></form>` : ''}<p><a href="/">Return to Mimi</a></p></main></html>`);
  }
  router.get('/confirm', async (req, res) => {
    try {
      const [id, token] = tokenParts(req.query.token);
      const record = await backend.getDocument<Consent>(PENDING, id);
      if (!valid(record, token)) throw invalid();
      // GET does not subscribe: mail-security link scanners must not count as consent.
      return page(res, 200, 'Receive Mimi news, releases, and occasional updates. Unsubscribe at any time.', String(req.query.token));
    } catch (err) {
      const error = err instanceof MailingError ? err : unavailable();
      return page(res, error.status, error.message);
    }
  });
  router.post('/confirm', express.urlencoded({ extended: false, limit: '1kb' }), async (req, res) => {
    try {
      if (!key) throw unavailable();
      const [id, token] = tokenParts(req.body?.token);
      const record = await backend.runTransaction(async tx => {
        const record = await tx.get<Consent>(PENDING, id);
        if (!valid(record, token)) throw invalid();
        if (record.confirmedAt) return record;
        if (record.processingAt && now() - record.processingAt < 60_000) throw new MailingError(409, 'Confirmation is processing. Please try again in a minute.');
        await tx.set(PENDING, id, { ...record, processingAt: now() });
        return record;
      });
      let outcome = record.outcome;
      if (!record.confirmedAt) {
        const contactPath = `/contacts/${encodeURIComponent(record.email)}`;
        const existing = await api(contactPath);
        if (existing?.unsubscribed === true) {
          // Never override an unsubscribe, including when an old confirmation is replayed.
          outcome = 'You previously unsubscribed. Your preference is unchanged. Email hello@mimi.you if you want to rejoin.';
        } else {
          if (!existing) await api('/contacts', 'POST', { email: record.email, unsubscribed: false,
            ...(segment ? { segments: [{ id: segment }] } : {}) });
          else if (segment) await api(`${contactPath}/segments/${encodeURIComponent(segment)}`, 'POST');
          outcome = 'You’re on the list. Look out for news from Mimi! You can unsubscribe from any update.';
        }
        await backend.runTransaction(async tx => {
          const current = await tx.get<Consent>(PENDING, id);
          if (current?.tokenHash === record.tokenHash) {
            await tx.set(PENDING, id, { ...current, confirmedAt: now(), outcome });
          }
        });
      }
      return page(res, 200, outcome!);
    } catch (err) {
      const error = err instanceof MailingError ? err : unavailable();
      return page(res, error.status, error.message);
    }
  });
  return router;
}
