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
const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const genericMessage = 'Thanks for your interest in Mimi updates.';
const subscribedMessage = 'You’re on the list! Look out for news from Mimi. Unsubscribe at any time.';
class MailingError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
interface Consent {
  email: string;
  tokenHash?: string;
  requestedAt: number;
  expiresAt?: number;
  disclosure: 'mimi-updates-v1' | 'mimi-updates-v2-direct';
  attemptId?: string;
  completedAt?: number;
  failedAt?: number;
  delivered?: boolean;
  processingAt?: number;
  confirmedAt?: number;
  outcome?: string;
}
const invalid = () => new MailingError(400, 'This confirmation link is invalid or expired. Join directly in Mimi’s account area; no confirmation email is needed.');

export function createMailingListRouter(options: MailingListOptions = {}) {
  const router = express.Router();
  const env = options.env || process.env;
  const backend = options.backend || resolveDistributedAiUsageBackend({ env });
  const request = options.fetchImpl || fetch;
  const now = options.now || Date.now;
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
  async function addContact(email: string): Promise<string> {
    const contactPath = `/contacts/${encodeURIComponent(email)}`;
    const existing = await api(contactPath);
    if (existing?.unsubscribed === true) {
      return 'You previously unsubscribed. Your preference is unchanged. Email hello@mimi.you if you want to rejoin.';
    }
    if (!existing) await api('/contacts', 'POST', { email, unsubscribed: false,
      ...(segment ? { segments: [{ id: segment }] } : {}) });
    else if (segment) await api(`${contactPath}/segments/${encodeURIComponent(segment)}`, 'POST');
    return subscribedMessage;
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
      const attemptId = randomBytes(16).toString('hex');
      // Trust the platform-injected IP only on Vercel; otherwise use the socket.
      const ip = env.VERCEL ? String(req.headers['x-vercel-forwarded-for'] || 'unknown') : (req.socket.remoteAddress || 'unknown');
      const previousOutcome = await backend.runTransaction(async tx => {
        const previous = await tx.get<Consent>(PENDING, id);
        const counters = await Promise.all([`ip-${hash(ip)}`, 'global'].map(async counterId => ({
          id: counterId, value: await tx.get<{ start: number; count: number }>(LIMITS, counterId),
        })));
        if (previous?.completedAt) return previous.outcome || subscribedMessage;
        // Older pending double-opt-in records do not block a new explicit signup.
        if (previous?.attemptId && time - previous.requestedAt < 60_000) {
          if (previous.failedAt) throw unavailable();
          throw new MailingError(409, 'Your signup is still processing. Please try again in a minute.');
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
        await tx.set<Consent>(PENDING, id, { email, attemptId, requestedAt: time,
          disclosure: 'mimi-updates-v2-direct' });
        return null;
      });
      if (previousOutcome) return res.status(200).json({ message: previousOutcome });
      try {
        const outcome = await addContact(email);
        await backend.runTransaction(async tx => {
          const record = await tx.get<Consent>(PENDING, id);
          if (record?.attemptId !== attemptId) throw unavailable();
          await tx.set(PENDING, id, { ...record, completedAt: now(), outcome });
        });
        return res.status(200).json({ message: outcome });
      } catch (err) {
        // Keep failed attempts retryable, without claiming success or bypassing abuse limits.
        await backend.runTransaction(async tx => {
          const record = await tx.get<Consent>(PENDING, id);
          if (record?.attemptId === attemptId && !record.completedAt) {
            await tx.set(PENDING, id, { ...record, failedAt: now() });
          }
        }).catch(() => {});
        throw err;
      }
    } catch (err) {
      const error = err instanceof MailingError ? err : unavailable();
      return res.status(error.status).json({ error: error.message });
    }
  });
  // Backward compatibility for confirmation emails already sent. No new ones are sent.
  function tokenParts(raw: unknown) {
    if (typeof raw !== 'string' || !/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(raw)) throw invalid();
    return raw.split('.');
  }
  function valid(record: Consent | null, token: string): record is Consent {
    return !!record && record.tokenHash === hash(token) && typeof record.expiresAt === 'number' && record.expiresAt > now();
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
        outcome = await addContact(record.email);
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
