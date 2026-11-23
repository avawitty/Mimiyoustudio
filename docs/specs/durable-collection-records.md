# Durable collection records

Stands/Studio and Pocket use a shared per-record repository. Each item is committed
to the existing exportable IndexedDB vault before it is reported saved. When IDB
is unavailable, an explicit-failure localStorage adapter is used. This is separate
from cloud synchronization: guests retain device-only records; verified accounts
sync pending writes after a short debounce and retry on reconnection/startup.

Complete issues, issue checkpoints, named/current Studio sessions, Pocket items and
folders retain their full content and references. Legacy local/cloud records are
migrated non-destructively. Collections are paginated on cloud reads; 20/48-item
limits are not retention policies. Original local formats remain compatibility
caches, while durable records are authoritative.

Cloud records live at `users/{uid}/records/{family}/items/{id}`. Each write compares
the loaded revision in a transaction and retains the preceding immutable history
record. A repeated acknowledgement of the same change ID is idempotent. Changes
made during an in-flight write keep their newer payload and inherit the confirmed
base revision. Stale tabs/devices cannot silently overwrite an unseen save.

Deletion writes a tombstone retaining original content. Tombstones take precedence
over legacy caches, preventing resurrection. The save-status panel provides retry,
restoration and explicit account-version recovery. Loading an account version keeps
a local history copy and reloads the application to avoid stale form writes.

Large records are stored losslessly in immutable Storage chunks of at most 4 MiB,
with a SHA-256 manifest in the Firestore document. Downloaded chunks are verified
before reassembly. Session-only object URLs are materialized before local saving;
media that cannot be preserved causes an explicit failure rather than a false save.
Local records and recovery copies are included in existing archive exports.

## Rollout

This PR depends on the profile/Tailor persistence PR. Deploy the included Firestore
rules before the application bundle, against the configured Firebase database.
`DRAFT_firestore.rules` mirrors the production additions for emulator testing.
Storage continues to use existing user-scoped owner-only paths. No publication or
billing permissions are granted by these private records.

After rollout, smoke-test signed-in, cross-device issue/Pocket restoration; a
browser restart with an unfinished Studio session; >48 Pocket items; offline
folder edits/deletions; restoration; and conflicting edits in two tabs. Existing
shortened legacy cloud records cannot reconstruct information that was never
uploaded; complete local originals are migrated when still available.
