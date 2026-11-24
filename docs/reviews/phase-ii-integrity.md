# Phase II / Public Aperture and Permanent Record — first security slice

Baseline: PR #5 `f8785c93a407f50388ca561abc62d63e07f9b808` on
`feat/interior-architecture`. This candidate includes that unmerged foundation and
targets main so the existing CI workflow runs without modifying workflow permissions. It does not
merge either candidate, deploy Firebase rules, set credentials or change production.

## Scope and observed defects

Source inspection and regression tests confirmed:

- `/api/publications/publish` accepted unauthenticated payloads, trusted their owner
  and visibility, issued `shr_<issue-id>` links and persisted through a process-local
  index plus best-effort local disk. Private/unlisted content was indexed by slug.
- `/api/edit/publish` accepted unauthenticated reports and issued non-revocable
  process-local embed links. Its projection had no complete source-grant contract.
- Export changed local publication state before the server acknowledged the write;
  Circulate used a fire-and-forget request. Failures could still produce share links.
- PublishedZineReader preferred local publication records and fell back to old cloud
  documents after a server miss, allowing a stale copy to bypass hosted revocation.
- The service worker cached navigation HTML under `/`, including reader responses.
- The record repository distinguished local/synced events, but lacked an explicit
  exact-revision remote acknowledgement operation for publication dependencies.
- Local record/state fallback readers did not consistently check envelope ownership.

This is implementation evidence, not evidence that someone exploited these paths.
No live records were inspected or modified while reproducing these defects.

## Publication contract implemented

1. Authenticate using the existing Firebase ID-token verifier; require verified email.
   No subscription or AI-provider entitlement is required for manual publishing.
2. Require explicit publication/revocation approval. Caller identity is never taken
   from a submitted report's owner fields.
3. For publication, load the owner's **canonical synced issue record** at
   `users/{uid}/records/issues/items/{id}`. Require an exact `changeId` match and verify
   source ID, owner envelope and source `userId`. Request content is not published.
4. Project using the existing Public Aperture. Private pages, context receipts,
   Pocket context and working intelligence remain excluded by that projection.
5. Public Material Index entries require supported owner-scoped canonical Wardrobe
   or Edit records, matching source versions and an existing publication grant.
   Bind those grants to their canonical change IDs, not just booleans in the issue.
6. Atomically commit publication control, version history, slug ownership and token
   index through the existing trusted Firestore transaction backend. Index no links
   before successful commit. Reserve institution-authored fixture slugs.
7. Unlisted links use 256 random bits, are case-sensitive, and rotate on every
   explicit unlisted publish. Store only their hash, not plaintext tokens or token
   URLs, in control/history. Return the token only in the owner's publication result.
8. On **every API/semantic/HTML-head read**, transactionally check current control,
   source revision/deletion and all bound grant revisions plus payload digests (legacy
   callers cannot bypass withdrawal by reusing a change identifier). Never serve from a stale
   process cache. Private/revoked/missing/changed source or grant returns no edition.
9. Revocation does not depend on source availability or grant validity; private on a
   nonexistent publication is idempotent. Revocation removes token indexes and sets
   the control private. Existing downloaded copies cannot be recalled.
10. Hosted API and reader metadata responses use `no-store`. Public reader no longer
    falls back to raw local/V1 copies, revalidates on focus/visibility restoration,
    and cannot show a result for a previous requested key. SW v4 excludes `/z`, `/s`,
    `/embed` and `/api` from offline handling; only root navigation can refresh root
    shell cache, respecting `no-store`. Activating SW v4 clears earlier shell caches.

### Storage architecture and migration

The source remains in existing account workspace records. The new server-only
`publication_controls_v1`, their `history` subcollections and `publication_routes_v1`
extend the legacy publication projection/control responsibility; they are **not a
second account archive**, not global aesthetic memory and not activation of the
separate draft V2 publication migration. Projection/control lifecycle cannot safely
be represented by a mutable client-owned issue record alone.

Uses the existing target-validated Firestore REST/IAM backend (`mimiyou/memeindex`).
Collection path segments are encoded individually so nested canonical record reads
and history writes address actual Firestore paths. An explicit file path remains a
local single-process test/development option, **not multi-instance deployment storage**.
Absent a durable configuration, publishing fails closed. The deployment runtime's
existing credential path is reused; no registry/authentication/configuration changes
are made. Server-only collections remain inaccessible to client rules; emulator
coverage tests this deny boundary without modifying rules.

Legacy JSON files/process-local reports have no trustworthy owner/grant history.
They are not silently imported, reassigned or exposed through the new service. Their
private source records are retained, but hosted links must be explicitly republished
by their verified owner through the canonical source workflow. Institution-authored
bundled editions remain a separate, read-only fixture path. This is a deliberate
compatibility break for unsafe legacy capabilities, not an automatic migration.

### Deliberately unavailable in this slice

- **Direct Edit publication/embeds:** POST now requires identity and fails explicitly
  with `EDIT_PUBLICATION_NOT_READY`; it never issues a process-local link. Existing
  static demo embeds are institution fixtures, not account report publication.
- **Clique/Maison hosted publication:** rejected until server membership and read-time
  audience enforcement exist. Saving an item locally is not community publication.
- **Chunked/large canonical sources:** fail with an actionable error. The service does
  not fetch arbitrary manifest URLs with server privilege. A bounded, owner-bound,
  trusted-storage reader is required before enabling these publications.
- **Public Concordance:** rejected where server-verifiable rights adapters are missing.
  Private composition remains supported. Different source contracts are not collapsed
  into one allegedly universal permission boolean.
- General legal ownership of externally linked imagery cannot be inferred or proven
  from a saved flag. Published authored content still needs creator review. Source-
  revision withdrawal is enforced; global account consent changes that do not update
  a referenced issue/grant need a separate explicit consent dependency. This candidate
  must not be described as universal cross-chamber consent-revocation certification.
- Revocation applies to future hosted retrieval and revalidation, not screenshots,
  downloads, remote copies or media URLs already distributed. Durable private media
  revocation and trusted-media URL handling remain a separate release gate.

## Client acknowledgement and source preservation

`publishConfirmedEdition` uses the existing bearer-header helper, refuses owner
mismatch, restores the existing complete issue through workspace persistence, requires
that it equals the reviewed edition without overwriting newer work, and calls
`confirmSynced`. Unsaved/different editions must be saved and reviewed first. That operation requires the exact revision to be acknowledged by
cloud storage; an offline/conflicting/failed save retains local content and rejects
publication. Account changes before/after the request do not update the wrong UI.
Revocation bypasses source save so storage deletion or media expiry cannot prevent it.

Export updates publication metadata and copies only **server-issued routes after
confirmation**. No deterministic token or local “success” fallback is issued. A
freshly opened export panel does not treat local metadata as fresh cloud confirmation.
Circulate awaits the same operation; unsupported audiences produce a visible error.
A server commit followed by a lost network response is an **unknown outcome**, not
proof of failure or success. A subsequent unlisted publish rotates the capability;
never promise the first link was unused.

Envelope checks in existing local record and user-state stores reject mismatched
owners/keys without silently reassigning or deleting saved material. Local writes
still precede cloud sync. Existing transaction history and recovery remain in place.

## Persistence matrix (source-backed, not a live-sync certificate)

| Chamber | Authoritative record / storage | Acknowledgement and recovery boundary |
| --- | --- | --- |
| Studio | `worktable`, `issues`, `revisions`; existing vault local records + Firestore account records | Local queue before sync; exact remote confirmation required to publish; checkpoints/recovery retained |
| Pocket / Stands | `pocket`, `folders`, complete issues; local compatibility readers | Local + cloud record lifecycle; owner metadata checked; folder deletion preserves artifacts |
| Wardrobe | `wardrobe`, `capsules`, `wardrobeDrafts` | Existing collection/draft queues; same-record conflicts retain local work |
| Edit | `editObjects`, `editCompilations`, `editReports`, `editObservations` | Existing canonical records; preparation remains private; direct hosted publishing blocked |
| Vault | profile `private_state/account` and existing user-state vault outbox | Authenticated account ownership and revisions; device-local fallback is not cloud acknowledgement |
| Tailor | `private_state/tailor`, local draft/version sources and saved-state outbox | Approval distinct from saving; history/approval invalidation unchanged |
| Salon | session-local dialogue; explicit pins enter `pocket` | Pins durable under existing contract; unpinned conversation still not persisted |
| Dossier | existing local dossier, snapshots, signatures and owner-scoped intelligence | No new cloud synchronization claim; manual inspection/export unchanged |
| Scry | existing local findings/inquiry history + fetched archive inputs | Cached retrieval independent of provider; no new cross-device history guarantee |
| Graph | existing local graph and owner-scoped MIO | No universal graph cloud sync claim; approval remains separate |
| Mirror | local reading history; explicitly archived Pocket items | History and pins have different storage boundaries; no whole-room sync claim |
| Darkroom | existing local recipe/revision catalog; transient media and explicit outputs | Recipe save is not durable archival of every generated media URL |
| Proscenium | hosted publication controls/projections + separate existing social/digest state | New hosted readers enforce control/source revisions; social/global feed migration not completed |
| Colophon | static authored guide | No persistent personal output appropriate |

## Validation plan and evidence

Automated regressions cover unauthenticated/cross-owner/stale revision writes,
explicit approval, unsupported audiences, unpredictable capability links, token
rotation, private revocation, failed storage, slug collision, read-time source/grant
withdrawal, immutable-source selection and no request-content publication.

Additional tests cover nested Firestore REST paths, direct client denial on server
control collections, service-worker network-only publication handling, withdrawn
reader behavior against a stale local copy, exact cloud acknowledgement, interrupted
sync retaining full content, foreign local envelope preservation and existing
revision/owner-isolation suites. Old publication tests now explicitly authenticate
and accession their canonical fixture sources; there is no test-only bypass in route
logic. Private semantic lookup now returns 404, avoiding an existence oracle.

Local tests cannot certify live Firebase rules, IAM configuration, named-database
access, actual device switching, billing-state correctness or trusted media delivery.
Final lint/build, full suite, exact-head CI and preview results belong in the PR body.
GitHub publication cannot modify workflow files in this session. The attempted
stacked-branch CI-filter change was not published and was removed. The combined
candidate targets main and uses the unchanged existing emulator-backed CI workflow.

## Remaining release gates

- Final-head preview: signed-out public/withdrawn readers and non-mutating error UI,
  desktop and mobile. Authenticated cloud source/publication tests need a documented
  preview account and test records; none is assumed or requested in chat.
- Two verified accounts and two actual devices: save, reload, interrupted sync,
  conflict recovery, sign-out/switch, import/export, deletion/restore and data isolation.
- Read-time account-level consent graph, sensitive external media/provenance review,
  durable chunk-source reader and direct Edit projection authorization/revocation.
- Explicit owner-approved legacy link migration; no silent reassignment.
- Staging rollout, read-back of backend/rules configuration, runtime monitoring and
  rollback decision before any production deployment. This candidate alone does not
  close every Phase II initiative or certify publication of every supported artifact.

### Initial full candidate result

Node 24 `npm ci`, `npm run lint` and `npm run build` completed. The full suite ran
**503 tests: 489 passed, 14 failed**, consisting of thirteen missing Firestore
emulator/JVM cases and the existing external pin.it DNS case. No checks were weakened
or skipped. Focused publication/persistence/cache/reader tests passed before the
final full run. CI with its configured emulator remains the release gate.

The installation reported seven moderate dependency advisories; no unrelated
lockfile/dependency updates were made. Existing bundle-size and dynamic-import
warnings remain. Native built-server startup and SPA tests passed locally.

### Concurrent base-branch dependency repair

During publication, main advanced to `0fc8b3620022109f1f10e33b3965fd1710538770`
(`chore: remove unused dependencies`). That commit changed only package-lock.json,
removing D3, jsPDF and Analytics lock entries while package.json still declared them.
The publisher incorporated the newer base. Preview `ea2a01e` failed `npm ci` with
EUSAGE before compiling. Source inspection confirmed active imports in
`DialecticEvolutionChart.tsx`, `pdfExportEngine.ts` and `main.tsx`.

Regenerated the lockfile with Node 24 `npm install --package-lock-only`, not by hand,
then completed `npm ci`, typecheck and build again. The generated lockfile matches
the previously validated PR #5 dependency tree exactly; package.json and application
dependency usage were not changed. No production build settings or cache changes
were made. This is required build coherence, not a dependency-removal migration.

### Canonical link review corrections

Regression coverage now verifies that an automatically derived source slug is also
written into the public projection, so reader/share paths resolve the registered
edition. Unlisted iframe, HTML-card and Markdown links use the issued `/s/` capability,
never the inaccessible public slug. Reader manifests carry the capability only after
server validation; embed copy controls remain disabled until publication is confirmed.
No predictable legacy token is substituted. These changes preserve the private/public
boundary rather than reopening slug access for unlisted content.
