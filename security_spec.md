# Phase 0A-3E Final Security Hardening Specification (`security_spec.md`)

> **Status**: Final Hardening & Emulator Verification (`DRAFT_firestore.rules`).
> Production `firestore.rules` remains untouched at its deployed V1 baseline, and V2 production writes remain disabled pending human review.

---

## 1. Additive V2 Collection Definitions & Document-Size Budgets (`mimiyou` / `memeindex`)

| Firestore Path | Entity | Access Policy | Max Budget | Hardened Structural Invariants |
| :--- | :--- | :--- | :--- | :--- |
| `/admins/{adminUid}` | `AdminRoleRecord` | `get`: Self or active Admin (`email_verified == true`); `list`: `false`; `create/update`: Verified `super_admin` on subordinate roles (`admin`/`curator_admin`, `adminUid != uid`) only; `delete`: `false` | `<= 4 KiB` | Zero hardcoded emails; `status == 'revoked' \|\| active == false` acts as a synchronous kill-switch overriding stale 1h JWT custom claims |
| `/zines_v2/{zineId}` | `ZineV2Record` | `get`: Owner or active Admin; `list`: Owner; `create`: Owner (`ownerId == uid`); `update`: Owner or Admin moderation (`lifecycleState`/`visibility` only); `delete`: Owner or Admin | `<= 64 KiB` | Typed `editorialSummary` & `celestial` maps; `celestial.mode == 'authorized_sanitized'` requires `celestialAuthorized == true` and `/private_calibrations/primary` opt-in |
| `/zines_v2/{zineId}/private_calibrations/{calibrationId}` | `PrivateCelestialCalibrationV2Record` | **Strictly Owner-Only** `get/create/update/delete` (`list: false`, **Admin denied `get`**) | `<= 16 KiB` | `explicitOptIn == true`, explicit `includedInPublication` consent boolean, ISO birth date, optional time/place/coordinates |
| `/zines_v2/{zineId}/plates/{plateId}` | `ZinePlateV2Record` | Owner-Only via Master Gate (`get(/zines_v2/{zineId}).ownerId == uid`) | `<= 48 KiB` | Typed `structuredPayload` & `celestial` maps; RE2 anti-PII guards on all prose; blocks unauthorized Celestial interpretation on `surfaceKind == 'celestial'` |
| `/zines_v2/{zineId}/revisions/{revisionId}` | `ZineRevisionV2Record` | Owner-Only via Master Gate; **append-only** (`update: false`) | `<= 160 KiB` | Typed `manifest` map with structural `celestial` validation and RE2 anti-PII guards |
| `/publications_v2/{publicationId}` | `PublicationV2Record` | **Never anonymously readable.** `get`: Owner (all visibilities) or Admin (`public`/`unlisted` only; **Admin denied `private`**); `list`: Owner | `<= 256 KiB` | No `celestialSanitized` boolean flag; stores `shareTokenHash` (SHA-256 hex) + `shareTokenVersion`; atomic with `/slug_index_v2`, `/public_projections_v2`, and `/share_tokens_v2` |
| `/public_projections_v2/{publicationId}` | `PublicProjectionV2Record` | `get`: Anonymous permitted **ONLY** when `status == 'published' && visibility == 'public'` AND parent `/publications_v2` is `published` + `public` AND Celestial consent is unrevoked; `list`: `status == 'published' && visibility == 'public'` | `<= 256 KiB` | Strict allowlist projection excluding `shareTokenHash` and private metadata; structural `readerProjection.celestial` validation |
| `/slug_index_v2/{slug}` | `SlugIndexV2Record` | `get`: Anonymous permitted **ONLY** when `status == 'active' && visibility == 'public'` and target `/public_projections_v2` is `published` + `public`; Owner/Admin otherwise; `list`: Owner | `<= 2 KiB` | Atomic reservation on publish; atomic release/deletion of old slug on rename (`stale slug` immediately fails closed) |
| `/share_tokens_v2/{tokenHash}` | `ShareTokenIndexV2Record` | **Never anonymously readable or listable.** `get/list`: Owner only; `create/update/delete`: Owner atomic with `/publications_v2` (+ Admin revoke) | `<= 2 KiB` | Document ID is 64-char SHA-256 hex of 256-bit `shr_<43-char-base64url>` capability token; supports atomic rotation & immediate invalidation |
| `/media_assets_v2/{assetId}` | `MediaAssetV2Record` | `get`: `public` or Owner/Admin; `list`: Owner; Write: Owner (+ Admin delete) | `<= 8 KiB` (`<= 25 MiB` object) | `storageBucket == 'mimiyou.firebasestorage.app'`, `storagePath` bound to `(users\|public)/{uid}/...` |

---

## 2. Trusted Administrator Lifecycle (Initial Bootstrap, Revocation, & Recovery)

1. **Zero Hardcoded Emails**: Neither `DRAFT_firestore.rules` nor server adapter code embeds any email address.
2. **Initial Bootstrap (Out-of-Band GCP IAM Only)**:
   - Because `/admins` forbids self-creation and forbids client promotion to `super_admin`, the initial `super_admin` record MUST be provisioned out-of-band by a Google Cloud project administrator holding `roles/datastore.user` + `roles/firebaseauth.admin` in project `mimiyou`:
     1. Confirm target Firebase Auth user exists in `mimiyou` with `emailVerified === true`.
     2. Write `/admins/{bootstrapUid}` in named database `memeindex` (`role: 'super_admin'`, `status: 'active'`, `active: true`, `grantedBy: 'system_iam_bootstrap'`, `grantSource: 'iam_bootstrap'`).
     3. Optionally assign Firebase Auth custom claims `{ "admin": true, "role": "super_admin" }` via Identity Toolkit IAM API.
3. **Subordinate Grant & Synchronous Revocation Kill-Switch**:
   - An active, email-verified `super_admin` can grant or revoke subordinate `admin` / `curator_admin` records (`adminUid != request.auth.uid`; `delete: false` preserves immutable audit history).
   - Setting `status: 'revoked', active: false, revokedAt: request.time` on `/admins/{uid}` immediately flips `isExplicitlyRevokedAdminDoc(uid)` to `true`, blocking `isAdmin()` **synchronously** even while the revoked user still holds an un-expired 1-hour JWT with `admin: true`.
4. **Break-Glass Recovery**:
   - If a `super_admin` credential is lost or compromised, a `mimiyou` GCP project owner executes the IAM break-glass procedure: sets `/admins/{compromisedUid}` to `status: 'revoked', active: false`, clears Identity Toolkit custom claims (`admin: false, role: null`), revokes Firebase refresh tokens (`revokeRefreshTokens`), and provisions a replacement verified `super_admin` UID with `grantSource: 'iam_break_glass'`.

---

## 3. Explicit 4-Tier Publication Access Policy

* **`public`**: Anonymous retrieval is permitted **solely** through `/slug_index_v2/{slug}` (when `status == 'active' && visibility == 'public'`) and `/public_projections_v2/{publicationId}` (when `status == 'published' && visibility == 'public'`, verified at read time against `/publications_v2/{publicationId}`). Direct anonymous `get` on `/publications_v2` is denied.
* **`unlisted`**: Never exposed through anonymous direct Firestore reads (`get` and `list` on `/publications_v2`, `/public_projections_v2`, `/slug_index_v2`, and `/share_tokens_v2` all deny unauthenticated callers). Retrieval requires presenting a valid 256-bit `shr_<base64url>` capability token to the server projection gate, which SHA-256 hashes the token, performs constant-time `timingSafeEqual` verification against `/share_tokens_v2/{tokenHash}` and `/publications_v2/{publicationId}` (`shareTokenVersion` match), and returns only the structurally sanitized projection.
* **`private`**: Strictly owner-only (`existing().ownerId == request.auth.uid`). Anonymous callers, other signed-in users, and even administrators are denied `get` on `private` publications.
* **`revoked` / `deleted`**: Immediately inaccessible across every public and unlisted route; cached server projections are evicted on revocation.

---

## 4. Structural Celestial Privacy Enforcement

* **No Boolean Sanitization Trust**: `celestialSanitized` is eliminated. Every V2 manifest, plate, revision, publication, and public projection must include a typed `celestial` map matching either:
  1. `{ mode: 'omitted' }` (1-key map; zero symbolic/astronomical fields allowed), OR
  2. `{ mode: 'authorized_sanitized', sunSign, moonSign, risingSign, dominantElement, dominantModality, lunarPhaseLabel, rulingPlanet, archetypalHouse, temperamentSummary, canonicalSymbolism, calculatedDataSummary, elementalPaletteHexes, materialAffinity, symbolicDisclaimer }` (strict 15-key allowlist).
* **Relational Consent Gate**: `mode == 'authorized_sanitized'` is rejected unless parent `/zines_v2/{zineId}.celestialAuthorized == true` AND `/zines_v2/{zineId}/private_calibrations/primary` exists with `explicitOptIn == true` (plus `includedInPublication == true` for publications and public projections).
* **RE2 Anti-Smuggling Guards**: Every prose and summary string across V2 manifests, plates, revisions, publications, and projections rejects ISO birth dates (`YYYY-MM-DD`), coordinate pairs (`"latitude": ...`, `"longitude": ...`), and serialized calibration keys (`birthDate`, `birthTime`, `birthLocation`, `utcOffset`, `inputSnapshot`, etc.).
* **Read-Time & Cache Revocation**: `/public_projections_v2/{publicationId}` `allow get` re-checks parent Celestial consent at read time, so revoking Celestial authorization in `/zines_v2` or `/private_calibrations/primary` immediately blocks anonymous reads even against a previously persisted public projection.

---

## 5. Deployed V1 vs. Proposed V2 Compatibility Matrix Summary

| V1 Collection | Deployed `firestore.rules` | Proposed `DRAFT_firestore.rules` | Compatibility Verdict |
| :--- | :--- | :--- | :--- |
| `/test/connection` | Signed-in `get` | Signed-in `get` | Exact match |
| `/users/{userId}` | Owner CRUD (`list: false`) | Owner CRUD + Admin `get/delete` (`list: false`) | 100% V1 compatible |
| `/zines/{zineId}` & `/echoes/{echoId}` | Public/Owner `get/list`; verified Owner CRUD; witness `echoes` | Identical V1 schema & update actions + Admin moderation `get/delete` | 100% V1 compatible |
| `/pocket/{itemId}` | Owner CRUD (`6` item types) | Owner CRUD (`9` item types matching `src/services/firebase.ts`) | Backward-compatible bug fix |
| `/dossiers`, `/taste_versions`, `/specimens` | Owner CRUD | Identical Owner CRUD | Exact match |
| `/editions`, `/foundational_overrides` | Public/Owner `get/list`; verified Owner/Curator writes | Identical V1 schema + Admin moderation | 100% V1 compatible |
| `/apiKeys/{keyId}` | Owner `get/list/create/update` | Hardened key bounds + Owner `delete`; preserves V1 `generateApiKey` & `{ isValid: false }` revoke | 100% V1 compatible |
| `/subscriptions/{userId}` | Owner `get/create/update` (missing `list`) | Adds Owner `list` (used by `UserProfileView`) + strict key allowlist supporting Stripe `merge: true` | Backward-compatible bug fix |
| `/usageLogs/{logId}` | Missing in deployed V1 rules | Adds Owner `get/list/create` (`update/delete: false`) matching `UsageInsightsDashboard` | Backward-compatible bug fix |

---

## 6. Phase P1 — Persistent Taste Intelligence, Graph, & Verified Neural Embeddings

### 6.1 Collection Definitions & Invariants (`users/{userId}/...`)

| Firestore Path | Entity | Access Policy | Hardened Structural Invariants |
| :--- | :--- | :--- | :--- |
| `/users/{userId}/taste_events/{eventId}` | `TasteEventRecord` | Strictly Owner-Only (`request.auth.uid == userId`, `list` enforces `resource.data.ownerId == request.auth.uid`); verified email required for writes | Five-gesture enum (`capture\|generate\|calibrate\|discover\|evolve`), polarity enum, origin enum, bounded `fragmentIds` (`<= 16`), bounded `dimensionTags` (`<= 12`), weight `-2..2`, `createdAt == request.time` immutable, `updatedAt == request.time`, strict `keys().hasAll` + `keys().hasOnly` |
| `/users/{userId}/taste_graph_nodes/{nodeId}` | `TasteGraphNodeRecord` | Strictly Owner-Only (`request.auth.uid == userId`, `list` enforces `resource.data.ownerId == request.auth.uid`); verified email required for writes | Native typed fields (zero `JSON.stringify`), `isValidId(userId)` + `isValidId(nodeId)`, bounded strings, `semanticRing` enum, `approvalState` enum, immutable `id`/`ownerId`/`createdAt`, `updatedAt == request.time` |
| `/users/{userId}/taste_graph_edges/{edgeId}` | `TasteGraphEdgeRecord` | Strictly Owner-Only (`request.auth.uid == userId`, `list` enforces `resource.data.ownerId == request.auth.uid`); verified email required for writes | Validated `isValidId(sourceNodeId)` and `isValidId(targetNodeId)` with `sourceNodeId != targetNodeId`, bounded `rationale` (`<= 400`), weight `0..10`, immutable `id`/`ownerId`/`sourceNodeId`/`targetNodeId`/`createdAt` |
| `/users/{userId}/semantic_embeddings/{embeddingId}` | `SemanticEmbeddingRecord` | Strictly Owner-Only (`request.auth.uid == userId`, `list` enforces `resource.data.ownerId == request.auth.uid`); verified email required for writes | **No Fallback Pollution**: `source == 'gemini_neural'` strictly enforced; `dimensions == 64`; `values is list && values.size() == 64 && values[0] is number`; `textHash` hex (`16..64`); `normalizedText` (`1..1200`) |

### 6.2 P1 Dirty Dozen Adversarial Payloads (Must All Return `PERMISSION_DENIED`)

1. **Cross-Owner Read/Write**: Signed-in User B reading or writing `/users/{userA}/taste_events/evt_1`.
2. **OwnerId Spoofing on Create**: User A creating `/users/{userA}/taste_events/evt_1` with `ownerId: userB`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creating a `taste_events`, `taste_graph_nodes`, `taste_graph_edges`, or `semantic_embeddings` document.
4. **Shadow Field Injection**: Creating/updating a `TasteEventRecord` with an extra ghost key `{ "isAdmin": true }` or `{ "role": "super_admin" }`.
5. **Fallback Vector Pollution**: Writing `/users/{userA}/semantic_embeddings/emb_1` with `source: "deterministic_local"`.
6. **Embedding Dimension/Type Poisoning**: Writing `semantic_embeddings` with `values.size() != 64` or `values: ["bad", ...]` or `dimensions: 768`.
7. **ID Poisoning / Path Traversal**: Writing with `eventId` containing `../`, spaces, or >128 characters.
8. **Client Timestamp Forgery**: Setting `createdAt` or `updatedAt` to a client-chosen timestamp instead of `request.time`.
9. **Immutable Field Tampering**: Updating `ownerId`, `id`, `gesture`, `targetId`, or `createdAt` on an existing `TasteEventRecord`.
10. **Array Exhaustion (Denial of Wallet)**: Writing `fragmentIds` with 17 items (`> 16`) or `dimensionTags` with 13 items (`> 12`).
11. **Self-Loop Edge Injection**: Creating a `TasteGraphEdgeRecord` where `sourceNodeId == targetNodeId`.
12. **Blanket List Without Owner Predicate**: Attempting to list another user's subcollection or querying without `ownerId == request.auth.uid`.

---

## 7. Phase P2 — Inquiry-to-Knowledge Lifecycle & Validated Inquiry Store

### 7.1 Collection Definition & Invariants (`users/{userId}/validated_inquiries/{inquiryId}`)

| Firestore Path | Entity | Access Policy | Hardened Structural Invariants |
| :--- | :--- | :--- | :--- |
| `/users/{userId}/validated_inquiries/{inquiryId}` | `ValidatedInquiryRecord` | Strictly Owner-Only (`request.auth.uid == userId`, `list` enforces `resource.data.ownerId == request.auth.uid`); verified email required for writes | Strict 31-key `hasAll` + `hasOnly` schema, `isValidId(userId)` + `isValidId(inquiryId)`, `origin` enum (`scry\|studio\|query\|continuum\|manual`, immutable once set while allowing one-time backfill on legacy 28-key docs), intent/stage/status enums, bounded string sizes on all text fields, Total Array Guarding on `guidingQuestions` (`<= 8`), `aestheticDimensions` (`<= 10`), `supportingContextIds` (`<= 16`), `supportingContextSummary` (`<= 16`), `researchDirections` (`<= 8`), `userReviewNotes` (`<= 16`), `linkedZineIds` (`<= 24`), `linkedScryQueries` (`<= 12`), native `queries` list (`<= 20`, head + tail element strict 6-key `InquiryQueryEntry` map validation with `id`, `queryText <= 240`, `source` enum, `mode <= 64`, bounded integer `executedAt` & `resultCount`), `receiptIds` (`<= 24`, head + tail `isValidId`), monotonic `revisionCount >= existing().revisionCount`, terminal-state lock when `existing().status == 'archived'`, immutable `id`/`ownerId`/`schemaVersion`/`createdAt`, server timestamp `updatedAt == request.time` |

### 7.2 P2 Dirty Dozen Adversarial Payloads (Must All Return `PERMISSION_DENIED`)

1. **Cross-Owner Access**: User B reading, listing, updating, or deleting `/users/{userA}/validated_inquiries/inq_1`.
2. **OwnerId Spoofing**: User A creating `/users/{userA}/validated_inquiries/inq_1` with `ownerId: userB`.
3. **Unverified Email Write**: Authenticated user with `email_verified: false` creating or updating a validated inquiry.
4. **Shadow Field Injection**: Submitting a ghost field on the inquiry (`{ "isApprovedBySystem": true }`) or inside `queries[0]` (`{ "rawPrompt": "leak" }`).
5. **ID Poisoning**: Using an `inquiryId`, `queries[0].id`, or `receiptIds[0]` with invalid characters (`../`, spaces) or length > 128.
6. **Client Timestamp Forgery**: Providing a client timestamp for `createdAt` or `updatedAt` instead of `request.time`.
7. **Immutable Lineage & Origin Tampering**: Changing `id`, `ownerId`, `schemaVersion`, `createdAt`, or an already-set `origin` on an update.
8. **Revision Counter Rollback**: Submitting an update where `revisionCount < existing().revisionCount`.
9. **Terminal Archive Mutation**: Updating a `ValidatedInquiryRecord` after `existing().status == 'archived'`.
10. **Array Exhaustion (Denial of Wallet)**: Exceeding list caps (`queries.size() > 20`, `receiptIds.size() > 24`, `linkedZineIds.size() > 24`, `supportingContextIds.size() > 16`, or `userReviewNotes.size() > 16`).
11. **Malformed Query History Entry / Oversized Text**: Submitting a non-map `queries` element, invalid `queries[i].source` enum, `queryText > 240`, `mode > 64`, negative `resultCount`, or `originalThought > 1500`.
12. **Blanket List Without Owner Predicate**: Attempting to list `validated_inquiries` without enforcing `resource.data.ownerId == request.auth.uid`.

---

## 8. Proscenium Social Feed, Collection Follows, Friendships, Blocking & Direct Sharing

### 8.1 Collection Definitions & Invariants

| Firestore Path | Entity | Access Policy | Hardened Structural Invariants |
| :--- | :--- | :--- | :--- |
| `/public_curators/{userId}` | `PublicCuratorProfile` | PII-free split collection; `get` if `discoverable == true` or owner/admin; `list` enforces `resource.data.discoverable == true || resource.data.uid == request.auth.uid`; owner-only verified writes | Exact 12-key `hasAll`+`hasOnly`, `uid == userId == request.auth.uid`, valid handle format, bounded strings (`displayName <= 80`, `bio <= 280`, `avatarUrl <= 2000`, `featuredZineTitle <= 180`), bounded int `publicZineCount` (`0..10000`), immutable `uid`/`createdAt`, server `request.time` |
| `/users/{userId}/follows/{targetUid}` | `CuratorFollowRecord` | Strictly owner-only `get`/`list`/`create`/`delete` (`list` checks `resource.data.followerUid == request.auth.uid`), `update: false` | Exact 6-key `hasAll`+`hasOnly`, `followerUid == userId == request.auth.uid`, `targetUid == path` and `targetUid != followerUid`, bounded handle/name/avatar, `createdAt == request.time` |
| `/users/{userId}/blocks/{blockedUid}` | `UserBlockRecord` | Strictly owner-only `get`/`list`/`create`/`delete` (`list` checks `resource.data.blockerUid == request.auth.uid`), `update: false` | Exact 4-key `hasAll`+`hasOnly`, `blockerUid == userId == request.auth.uid`, `blockedUid == path` and `blockedUid != blockerUid`, `createdAt == request.time` |
| `/friend_requests_v2/{requestId}` | `FriendRequestV2Record` | Participant-only `get`/`list`/`delete`; sender-only verified `create` (blocked if recipient blocked sender); tiered `update` with terminal-state lock once `status != 'pending'` | Exact 12-key `hasAll`+`hasOnly`, `fromUid != toUid`, `status` enum (`pending\|accepted\|declined\|cancelled`), `affectedKeys().hasOnly(['status', 'updatedAt'])`, recipient can only `accepted\|declined`, sender can only `cancelled`, immutable sender/recipient/`createdAt`, server `request.time` |
| `/friendships_v2/{pairId}` | `FriendshipV2Record` | Participant-only `get`/`list` (`request.auth.uid in resource.data.participants`); atomic `create` requiring `getAfter(friend_requests_v2/sourceRequestId).data.status == 'accepted'` addressed to `request.auth.uid`; `update: false`; participant `delete` | Exact 12-key `hasAll`+`hasOnly`, deterministic `pairId == userA + '__' + userB` (`userA < userB`), `participants.size() == 2 && participants[0] == userA && participants[1] == userB`, `createdAt == request.time` |
| `/social_digests_v2/{digestId}` | `SocialDigestV2Record` | `get` if author, `proscenium`, or mutual friend for `clique`/`maison`; `list` strictly `authorUid == request.auth.uid || audience == 'proscenium'` (zero `exists()` in `list`); author-only create/delete; action-based update (author edit OR atomic resonance increment via `existsAfter`) | Exact 16-key `hasAll`+`hasOnly`, `authorUid == request.auth.uid`, `audience` enum (`private\|clique\|maison\|proscenium`), bounded `tags <= 12` & `items <= 16` with element type checks, immutable `id`/`authorUid`/`createdAt`, server `request.time` |
| `/social_digests_v2/{digestId}/resonances/{userId}` | `DigestResonanceRecord` | `get`/`list` owner or public digest; verified self `create`/`delete` (`userId == request.auth.uid`) | Exact 3-key `hasAll`+`hasOnly`, `uid == userId == request.auth.uid`, `digestId == path`, `createdAt == request.time` |
| `/direct_shares_v2/{shareId}` | `DirectShareV2Record` | Sender or recipient `get`/`list`/`delete`; verified mutual-friend `create` (denied if recipient blocked sender or not mutual friends); recipient-only `update` of `['read', 'updatedAt']` | Exact 18-key `hasAll`+`hasOnly`, `senderUid == request.auth.uid`, `recipientUid != senderUid`, `isMutualFriend(senderUid, recipientUid)`, `targetKind in ['zine', 'digest']`, `audience in ['clique', 'maison', 'proscenium']`, `read == false` on create, immutable sender/recipient/`createdAt`, server `request.time` |

### 8.2 Proscenium Social Graph Dirty Dozen Adversarial Payloads (Must All Return `PERMISSION_DENIED`)

1. **Unilateral Friendship Forgery**: User A creates `/friendships_v2/{userA}__{userB}` without a matching `accepted` friend request addressed to User A.
2. **Blocked Sender Friend Request**: User A sends `/friend_requests_v2/req_1` to User B while `/users/{userB}/blocks/{userA}` exists.
3. **Self-Approval of Outgoing Friend Request**: User A (sender) updates their own `/friend_requests_v2/req_1` from `status: 'pending'` to `status: 'accepted'`.
4. **Terminal Friend Request Replay**: User B mutates `/friend_requests_v2/req_1` after `existing().status == 'declined'` or `'accepted'`.
5. **Non-Friend Direct Share Spam**: User A creates `/direct_shares_v2/share_1` targeting User C when no `/friendships_v2` edge exists between A and C.
6. **Direct Share Sender Spoofing**: User A creates `/direct_shares_v2/share_1` with `senderUid: userB`.
7. **PII / Shadow Field Injection on Public Curator**: User A writes `{ "email": "leak@example.com", "isAdmin": true }` into `/public_curators/{userA}`.
8. **Blanket List of Hidden Public Curators**: User B lists `/public_curators` without `where('discoverable', '==', true)`.
9. **Private / Friend-Only Digest Scraping**: Non-friend User C calls `get` on a `clique` digest or `list` on `/social_digests_v2` without `audience == 'proscenium'`.
10. **Artificial Likes Inflation**: User B increments `social_digests_v2.likes` by `+500` or without atomically creating `/resonances/{userB}`.
11. **Self-Follow or Self-Block**: User A writes `/users/{userA}/follows/{userA}` or `/users/{userA}/blocks/{userA}`.
12. **Client Timestamp Forgery & Array Exhaustion**: Creating a `social_digests_v2` document with `tags.size() == 20`, `items.size() == 25`, or client-supplied `createdAt != request.time`.

---

## 9. Phase P0-P5 — The Loom Campaign Intelligence & Orchestration (`loomCampaigns`, `loomDoctrines`, `loomAudiences`)

### 9.1 Collection Definition & Invariants
| Firestore Path | Entity | Access Policy | Hardened Structural Invariants |
| :--- | :--- | :--- | :--- |
| `/users/{userId}/records/{family}/items/{itemId}` (`family in ['loomCampaigns', 'loomDoctrines', 'loomAudiences']`) | `WorkspaceRecordDocument` | Strictly Owner-Only (`request.auth.uid == userId`); verified email required for `create` and `update`; `delete: false` (tombstone via `deleted: true`) | Exact 7-key `hasAll`+`hasOnly` (`ownerId`, `schemaVersion`, `revision`, `changeId`, `deleted`, `payload`, `updatedAt`), `ownerId == userId`, `schemaVersion == 1`, monotonic `revision == existing().revision + 1` with atomic `existsAfter(.../history/$(string(existing().revision)))`, `payload <= 700,000` bytes, server timestamp `updatedAt == request.time` |

### 9.2 The Loom Dirty Dozen Verification Summary
1. Cross-owner `get`, `list`, `create`, or `update` on `loomCampaigns`, `loomDoctrines`, or `loomAudiences` -> `PERMISSION_DENIED`.
2. Unknown `family` injection (e.g. `loomShadowAdmin`) -> `PERMISSION_DENIED` via `validFamily()`.
3. Unverified email write (`email_verified == false`) -> `PERMISSION_DENIED` via `isVerified()`.
4. `ownerId != userId` spoofing -> `PERMISSION_DENIED`.
5. Shadow field injection (`isAdmin: true`) -> `PERMISSION_DENIED` via `keys().hasOnly(...)`.
6. Initial `create` with `revision != 1` -> `PERMISSION_DENIED`.
7. Non-monotonic `update` (`revision != existing().revision + 1`) -> `PERMISSION_DENIED`.
8. `update` without atomic `/history/{existingRevision}` snapshot -> `PERMISSION_DENIED` via `existsAfter(...)`.
9. Oversized payload (`payload.size() > 700000`) -> `PERMISSION_DENIED`.
10. Client-forged `updatedAt != request.time` -> `PERMISSION_DENIED`.
11. Direct document `delete` bypassing tombstone audit history -> `PERMISSION_DENIED`.
12. History tampering (`update` or `delete` on `/history/{revisionId}`) -> `PERMISSION_DENIED`.


