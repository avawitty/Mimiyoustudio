import { createHash, randomUUID } from 'node:crypto';
import express from 'express';
import {
  resolveDistributedAiUsageBackend,
  type DistributedAiUsageBackend,
} from './distributedAiUsageStore';

export const CORPS_RECIPIENT_EMAIL = 'mimiyou@dotmail.com';

export interface CorpsDispatchOptions {
  env?: Record<string, string | undefined>;
  backend?: DistributedAiUsageBackend;
  fetchImpl?: typeof fetch;
  now?: () => number;
}

const RATE_LIMIT_COLLECTION = 'corps_dispatch_limits';
const MAX_SUBJECT_LENGTH = 160;
const MAX_MESSAGE_LENGTH = 3000;
const MAX_CONTEXT_LENGTH = 600;
const MAX_EMAIL_LENGTH = 254;
const MAX_HANDLE_LENGTH = 64;

const hash = (value: string) => createHash('sha256').update(value).digest('hex');

const stripControlChars = (value: string) =>
  value.replace(/[\r\n\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/g, ' ').trim();

const sanitizeMultiline = (value: string) =>
  value.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]+/g, '').trim();

const isValidEmail = (value: string) =>
  value.length > 0 &&
  value.length <= MAX_EMAIL_LENGTH &&
  /^[^\s@<>"\\]+@[^\s@<>"\\]+\.[^\s@<>"\\]+$/.test(value);

class CorpsDispatchError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export function createCorpsDispatchRouter(options: CorpsDispatchOptions = {}) {
  const router = express.Router();
  const env = options.env || process.env;
  const backend = options.backend || resolveDistributedAiUsageBackend({ env });
  const request = options.fetchImpl || fetch;
  const now = options.now || Date.now;

  router.use((_req, res, next) => {
    res.set({
      'Cache-Control': 'no-store',
      'Referrer-Policy': 'no-referrer',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy':
        "default-src 'none'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    });
    next();
  });

  router.post('/dispatch', express.json({ limit: '8kb' }), async (req, res) => {
    try {
      if (!req.is('application/json')) {
        throw new CorpsDispatchError(415, 'Send dispatches as JSON.');
      }

      const body = req.body && typeof req.body === 'object' ? req.body : {};

      // Honeypot field silently accepts bots without sending mail
      if (typeof body.website === 'string' && body.website.trim().length > 0) {
        return res.status(202).json({
          ok: true,
          delivered: 'queued',
          recipient: CORPS_RECIPIENT_EMAIL,
          message: 'Dispatch received by The Corps.',
        });
      }

      const kind = body.kind === 'bug' ? 'bug' : 'note';
      const emblem =
        body.emblem === 'ghost' || body.emblem === 'swan' ? body.emblem : 'spider';

      const rawMessage = typeof body.message === 'string' ? sanitizeMultiline(body.message) : '';
      if (rawMessage.length < 2) {
        throw new CorpsDispatchError(400, 'Write a short note or describe what went wrong.');
      }
      if (rawMessage.length > MAX_MESSAGE_LENGTH) {
        throw new CorpsDispatchError(
          400,
          `Message must be ${MAX_MESSAGE_LENGTH} characters or fewer.`
        );
      }

      const rawSubject =
        typeof body.subject === 'string' ? stripControlChars(body.subject).slice(0, MAX_SUBJECT_LENGTH) : '';
      const rawSenderEmail =
        typeof body.senderEmail === 'string'
          ? stripControlChars(body.senderEmail).toLowerCase()
          : '';
      if (rawSenderEmail && !isValidEmail(rawSenderEmail)) {
        throw new CorpsDispatchError(400, 'Enter a valid reply email address or leave it blank.');
      }

      const senderHandle =
        typeof body.senderHandle === 'string'
          ? stripControlChars(body.senderHandle).slice(0, MAX_HANDLE_LENGTH)
          : '';
      const pagePath =
        typeof body.pagePath === 'string'
          ? stripControlChars(body.pagePath).slice(0, 200)
          : '';
      const chamber =
        typeof body.chamber === 'string'
          ? stripControlChars(body.chamber).slice(0, 64)
          : '';
      const recentError =
        typeof body.recentError === 'string'
          ? sanitizeMultiline(body.recentError).slice(0, MAX_CONTEXT_LENGTH)
          : '';

      const time = now();
      const ip = env.VERCEL
        ? String(req.headers['x-vercel-forwarded-for'] || 'unknown')
        : req.socket.remoteAddress || 'unknown';

      await backend.runTransaction(async (tx) => {
        const counters = await Promise.all(
          [`ip-${hash(ip)}`, 'global'].map(async (counterId) => ({
            id: counterId,
            value: await tx.get<{ start: number; count: number }>(
              RATE_LIMIT_COLLECTION,
              counterId
            ),
          }))
        );

        for (const [idx, counter] of counters.entries()) {
          if (
            counter.value &&
            time - counter.value.start < 3_600_000 &&
            counter.value.count >= (idx === 0 ? 6 : 120)
          ) {
            throw new CorpsDispatchError(
              429,
              'Too many messages sent recently. Please try again shortly or email mimiyou@dotmail.com directly.'
            );
          }
        }

        for (const counter of counters) {
          const nextValue =
            counter.value && time - counter.value.start < 3_600_000
              ? { start: counter.value.start, count: counter.value.count + 1 }
              : { start: time, count: 1 };
          await tx.set(RATE_LIMIT_COLLECTION, counter.id, nextValue);
        }
      });

      const dispatchId = `corps_${randomUUID().slice(0, 8)}`;
      const prefix = kind === 'bug' ? '[The Corps · Bug]' : '[The Corps · Note]';
      const emailSubject = rawSubject
        ? `${prefix} ${rawSubject}`
        : kind === 'bug'
        ? `${prefix} Issue report from Mimi.you`
        : `${prefix} Note from Mimi.you`;

      const lines = [
        rawMessage,
        '',
        '---',
        `Dispatch ID: ${dispatchId}`,
        `Kind: ${kind === 'bug' ? 'Bug Report' : 'Note for Ava'}`,
        `Emblem: ${emblem}`,
        senderHandle ? `Handle: @${senderHandle.replace(/^@+/, '')}` : null,
        rawSenderEmail ? `Reply Email: ${rawSenderEmail}` : null,
        chamber ? `Chamber: ${chamber}` : null,
        pagePath ? `Path: ${pagePath}` : null,
        recentError ? `Captured Error: ${recentError}` : null,
        `Sent At: ${new Date(time).toISOString()}`,
      ].filter((line): line is string => line !== null);

      const textBody = lines.join('\n');
      const resendKey = env.RESEND_API_KEY || env.RESEND;
      const fromAddress =
        (env.RESEND_FROM_EMAIL && stripControlChars(env.RESEND_FROM_EMAIL)) ||
        'The Corps <corps@mimi.you>';

      if (resendKey) {
        try {
          const response = await request('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${resendKey}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              from: fromAddress,
              to: [CORPS_RECIPIENT_EMAIL],
              subject: emailSubject,
              text: textBody,
              ...(rawSenderEmail ? { reply_to: rawSenderEmail } : {}),
            }),
            signal: AbortSignal.timeout(10_000),
          });

          if (response.ok) {
            return res.status(200).json({
              ok: true,
              delivered: 'email',
              dispatchId,
              recipient: CORPS_RECIPIENT_EMAIL,
              message: `Sent to ${CORPS_RECIPIENT_EMAIL}.`,
            });
          }
        } catch {
          // Fall through cleanly to mailto fallback without leaking provider details
        }
      }

      return res.status(200).json({
        ok: true,
        delivered: 'mailto_fallback',
        dispatchId,
        recipient: CORPS_RECIPIENT_EMAIL,
        subject: emailSubject,
        body: textBody,
        message: `Prepared for ${CORPS_RECIPIENT_EMAIL} — open in your mail app or copy below to send directly.`,
      });
    } catch (error) {
      if (error instanceof CorpsDispatchError) {
        return res.status(error.status).json({ ok: false, error: error.message });
      }
      return res.status(500).json({
        ok: false,
        error: 'Could not dispatch your note right now. You can still email mimiyou@dotmail.com directly.',
      });
    }
  });

  return router;
}
