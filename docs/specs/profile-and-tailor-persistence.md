# Account and Tailor persistence

Account identity/preferences now round-trip through an owner-only snapshot at
`users/{uid}/private_state/account`. The existing `/users/{uid}` record remains a
compatible projection for older readers. The snapshot includes only authored
identity/preferences, never billing entitlements or authentication claims.

Tailor maintains a complete working draft independently of Approve/Apply. Drafts
include calibration, contact-sheet references, brand identity, fonts, manifestation,
and version history. Local saves use the existing IndexedDB vault `sync_outbox`,
which is included in archive export/restore. If IndexedDB is unavailable, localStorage
is used with explicit write-failure reporting. Original legacy records remain intact.
Approved versions are retained individually in the local vault as well as in the
working draft's history. The legacy history writer no longer discards versions after 20.

Verified accounts sync Tailor drafts at `users/{uid}/private_state/tailor` after a
1.5-second debounce. Large Tailor snapshots are uploaded as JSON to private,
user-scoped Firebase Storage paths and referenced by the state document. Snapshots
must fit the existing Storage limit of less than 25 MiB; oversized drafts remain
local and show a sync error. Guest/unverified accounts display device-only saving.

Writes compare the loaded cloud revision inside a Firestore transaction. An older
tab/device cannot overwrite a later cloud revision. A conflict retains local edits
and exposes an explicit Load account version action, which creates a local recovery
copy before replacing the working state. Guest migration retains the source and an
import copy; it never replaces an existing local account draft. Recovery/import
copies are included in archive exports.

Profile portraits are resized before upload. Guest portraits use persisted data URLs;
authenticated upload failures reject and retain the prior portrait. No upload error
is converted into a session-only object URL or a success message.

## Rollout

Deploy **firestore.rules before the application bundle**, using the project's Firebase
database configuration. `DRAFT_firestore.rules` carries the same additions for the
existing emulator suite. Storage paths use the existing owner-scoped Storage rules;
no public access is introduced. This PR does not deploy rules or the application.

After deployment, verify an account save and portrait upload on a signed-in browser,
then reload and check a second device. Verify Tailor edits survive leaving/reopening
without approval, and that guests keep their draft across a browser restart. Test
reconnection and a two-tab conflict: the stale save must fail visibly, preserve the
local draft, and offer the account version with a recovery backup.
