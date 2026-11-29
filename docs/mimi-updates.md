# Mimi updates

Mimi’s existing Identity Vault → Account Access & Recovery area includes:

- An unchecked, optional Mimi updates checkbox for email/password account creation.
- An email-only form directly below the account controls, also available after Google sign-in or to existing users. No account is needed for this form.
- **Direct opt-in**: an explicit signup immediately adds the address to Resend Contacts. No newsletter confirmation or welcome email is sent. Firebase's separate account-verification email is unchanged.
- Newsletter failures do not undo or misreport successful account creation. The UI explains that the account exists and that joining updates failed.

## Server configuration

`RESEND` (the existing Production variable) or `RESEND_API_KEY` is used **only on the server**. The key needs permission to read/create Contacts, plus segment membership if configured. Do not put it in a `VITE_` variable. The separately configured Resend Inbox receives replies at hello@mimi.you; this change does not alter sending identities, receiving DNS or inboxes.

Use a separate test Resend account/key and segment for Preview if live Contacts testing is desired. Production-only secrets are deliberately not copied to Preview by this PR.

Optionally set `RESEND_SEGMENT_ID` to the Resend segment intended for **Mimi updates** before launch. New signups and existing subscribed contacts will be added there. Without it, signups are saved as global Contacts; group them into an appropriate segment before sending a Broadcast. No Broadcasts, automatic welcome campaigns, or imports of existing Firebase users are created or sent.

The consent and abuse controls reuse the existing server-side Firestore REST backend and target-project credential validation. They require working `FIREBASE_SERVICE_ACCOUNT_JSON` and the existing target project/database configuration. Missing/unavailable persistence fails closed before contacting Resend. No client Firebase rules are changed. Collections `mailing_list_consent` and `mailing_list_limits` must remain inaccessible to client SDKs (the current rules' default deny applies). IP values are hashed; direct consent records store an email, request/completion timestamps, disclosure version `mimi-updates-v2-direct`, and random attempt identifier. Include these collections in the application's retention/deletion policy.

## Consent and sending

`POST /api/mailing-list/subscribe` requires JSON, a valid email and explicit `consent: true`. It looks up the Contact, then creates it or adds an existing subscribed Contact to the configured segment. Existing globally unsubscribed Contacts are **never** resubscribed; the UI explains that they can contact hello@mimi.you to rejoin. No client-side account render or unchecked signup triggers this request.

Limits are shared across instances: five signup attempts per IP per hour, and 100 globally per hour. Honeypot input is silently ignored. Completed requests are replay-safe and do not change provider preferences. Failed/in-flight attempts have a one-minute retry lease; a failure returns unavailable, never success. A provider success followed by a database failure can leave a Contact created despite an error; retrying looks up that Contact rather than blindly overwriting it.

Previously sent confirmation links remain supported until their original 24-hour expiry: GET is inert, and the confirmation button POST still adds a Contact with unsubscribe protection. **Pending historical addresses are not automatically migrated.** A fresh explicit signup can join directly even if an old confirmation email was never opened. Old links invalidated by that signup instruct the recipient to use the account-area form instead.

Consent remains separate from Firebase account state. Use Resend Broadcasts with its unsubscribe link placeholder for marketing; this code does not send marketing through the transactional email API.

Before release, test a new address, an unchecked account signup, Google/email-only signup, provider failure, an already-unsubscribed contact, and the unsubscribe link in a test Broadcast. Confirm the resulting Contact is in the intended segment. Local tests mock Resend and exercise persistence/direct signup/legacy confirmation logic; they are not evidence of live Contacts creation.
