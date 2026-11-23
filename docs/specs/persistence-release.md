# Saving architecture release

This release combines #16, #18 and #21 on canonical main `d41c2d1d`, preserving the native API startup repair, JSON-LD, memory/URL corrections and Pocket Editorial Baton. Do not merge the older branches individually: this candidate also fixes the saving regressions found in their reviews.

## Result

Profiles and portraits retain complete account-scoped state. Tailor drafts, source images, fonts and approved versions use the exportable local vault, with explicit account sync/retry/recovery. Tailor keeps its horizontal axis chips; the duplicate navigation card stack is removed. Every calibration change requires fresh approval before application.

Studio sessions, full issues and revision checkpoints, Pocket items/folders, Wardrobe items/capsules/drafts and Edit objects/compilations/reports/observations share per-record persistence. Local writes precede cloud work, cloud writes compare revisions and preserve immutable history, and late reads/acknowledgements cannot roll a confirmed revision back. Concurrent Pocket patches compose. Complete local originals can upgrade explicitly marked lossy legacy summaries. Imports preserve active Edit work and restore authored legacy dossiers over unchanged bundled defaults. Stale manual Edit saves fail before completed compilations/reports are changed. Checkpoints merge their revision metadata into the latest draft and refresh compatibility readers.

## Verification

- TypeScript and native API/frontend production build pass; **316 tests pass, 0 failed, 0 skipped**, including real Firestore emulator authorization/history tests.
- Dedicated regressions for delayed collection reads, delayed acknowledgements, remounted Tailor saves, autosave reverts during network work and navigation, concurrent Pocket patches, complete legacy originals, imported dossiers, stale Edit saves, issue cache refresh and account-scoped uploaded font restoration, Tailor reverts before debounce and stable revision hydration events. Completing an Edit save never replaces the live working compilation.
- Mobile Chromium at 390 × 844: Tailor brand and intent edits survive navigation and hard reload; approval invalidates after a later edit; only horizontal quick-jump navigation remains. An incoming Studio prompt survives asynchronous session restoration. No page errors in this flow. These are local guest-session checks; they do not certify authenticated cross-device sync.

## Deployment order and rules verification

The Firebase project is `mimiyou`; the app uses the **named Firestore database `memeindex`**. `firebase.json` now names it explicitly. Deploy the candidate's Firestore and Storage rules first, using an authenticated Firebase account with permission on that project:

```sh
npx --yes firebase-tools@15.37.0 deploy --only firestore:rules,storage --project mimiyou --non-interactive
```

On 21 November 2026, the owner completed Firebase sign-in and the command above deployed successfully. Active Rules API releases were read back and matched the exact local source hashes: `cloud.firestore/memeindex` uses ruleset `d30a30ca-7a80-4acf-925c-7518cd3c3c46` (SHA-256 `31dc279c5924e205551ffa77bfd64ae166a6db08c7c9d74e40c3fab5ea73ad75`); Storage uses ruleset `6a035ff7-6ec8-49a7-9673-4ac28bf4f1a8` (SHA-256 `87bbd6b60f56433964de869c2e28be19615391cfb10710b2354436b312a89faf`). The separate `mimi-staging` database was not deployed. Deployment is authorized; the earlier authentication hold is cleared.

After rules are deployed, verify the exact release commit's preview, test an authenticated save/reload in each affected surface and reload from another device. Merge the combined PR, inspect the production deployment for that merge commit and verify `/api/health`, the custom-domain mapping and the same save/reload flow. Target: Vercel team `mimizine`, project `mimiyou` (`prj_KHyJCJ5WIbhmPbQxwKg6rNXJaXB2`). Keep the previous production deployment available for rollback. Browser-local guest saves cannot sync across devices until the user signs in.
