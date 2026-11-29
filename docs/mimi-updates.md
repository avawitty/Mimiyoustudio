# Mimi updates

Mimi’s existing Identity Vault → Account Access & Recovery area now includes:

- An unchecked, optional Mimi updates checkbox for email/password account creation.
- An email-only form directly below the account controls, also available after Google sign-in or to existing users. No account is needed for this form.
- Separate Firebase account verification and mailing-list confirmation emails. Newsletter failures do not undo or misreport successful account creation.

## Server configuration

`RESEND` (the existing Production variable) or `RESEND_API_KEY` is used **only on the server**. The key needs permission to send email and read/create Contacts, plus segment membership if configured. Do not put it in a `VITE_` variable. The verified sender and reply-to are `Mimi <hello@mimi.you>` / `hello@mimi.you`. The separately configured Resend Inbox receives replies; this change does not alter receiving DNS or create inboxes.

`APP_ORIGIN` defaults to `https://mimi.you`. Preview deployments use their own immutable `VERCEL_URL` for confirmation links so tests cannot accidentally confirm against Production. Use a separate test Resend account/key and segment for Preview if live end-to-end email testing is desired. Production-only secrets are deliberately not copied to Preview by this PR.

Optionally set `RESEND_SEGMENT_ID` to the Resend segment intended for **Mimi updates** before launch. New confirmed contacts and existing subscribed contacts will be added there. Without it, confirmed signups are saved as global Contacts; group them into an appropriate segment before sending a Broadcast. No Broadcasts, automatic welcome campaigns, or imports of existing Firebase users are created or sent.

The consent and abuse controls reuse the existing server-side Firestore REST backend and target-project credential validation. They require working `FIREBASE_SERVICE_ACCOUNT_JSON` and the existing target project/database configuration. Missing/unavailable persistence fails closed before sending mail. No client Firebase rules are changed. Collections `mailing_list_consent` and `mailing_list_limits` must remain inaccessible to client SDKs (the current rules' default deny applies). IP values are hashed; consent records store an email, hashed confirmation token, request and confirmation timestamps, and disclosure version `mimi-updates-v1`. Confirmation tokens expire after 24 hours. Include these collections in the application's retention/deletion policy; expiry validation does not itself delete documents.

## Consent and sending

`POST /api/mailing-list/subscribe` requires JSON, a valid email and explicit `consent: true`. It sends only a confirmation email. Limits are shared across instances: one request per email per 15 minutes, five per IP per hour, and 100 globally per hour. Honeypot input is silently ignored. Failed delivery attempts remain throttled; retry after 15 minutes. The public response does not disclose whether the address is already subscribed.

The confirmation link opens a simple server-rendered form. GET is inert (mail scanners do not subscribe people); the user presses **Confirm my subscription** to POST the token. Only then is a Resend Contact created. Repeat confirmations are inert. Existing globally unsubscribed Contacts are **never** resubscribed; the page explains that they can contact hello@mimi.you to rejoin. Consent remains separate from Firebase account state. Use Resend Broadcasts with its unsubscribe link placeholder for marketing; this code does not send marketing through the transactional email API.

Before release, test a new address, an unchecked account signup, Google/email-only signup, provider failure, an already-unsubscribed contact, and the unsubscribe link in a test Broadcast. Confirm both delivery of the confirmation email and that the resulting Contact is in the intended segment. Local tests mock Resend and exercise persistence/confirmation logic; they are not evidence of live delivery.
