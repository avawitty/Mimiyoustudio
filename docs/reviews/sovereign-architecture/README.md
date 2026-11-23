# Sovereign Architecture — source reconciliation and first Baton slice

Audit date: 21 November 2026. This report extracts implementation consequences from the supplied JSON-LD; it is not separate product authority. Handoff SHA-256: `8b441c251f85da03df61b84cda502c6cde1f4d7ec6ae630bbe4f63a6dc049269`.

**Decision: keep the candidate private and unmerged. The public-projection gate FAILS. Broader edition-history consolidation is BLOCKED.** No infrastructure, billing, live account data, or publication was changed. Earlier review documents describe authorization from their own historical sessions; that authorization does not apply to this task.

## Immutable baselines

| Source | SHA | State examined |
|---|---|---|
| Supplied handoff's main | `1103ad9f74458cd0778c3a8c62c7206143be1510` | Historical baseline; not current main |
| Main at audit start | `4f4124b9c11fa2d7b4202c800d11b928be04d406` | Fresh clone; API/dependency and site metadata repairs are present |
| Refreshed main / final candidate base | `6399fe06d7a245477c99b890314ee44d349fbfa8` | #17 was merged externally during this audit, including follow-up preview/consent fixes through `7bd2f03`; candidate rebased locally and retested |
| Recovered workspace #12 | `706b6cf0e9074bfdd87530eefad97cb1d4a8c06e` | Source/assets recovered, not merged; contains original packet and inventory under `docs/reference-recovery/` |
| Integration #13 | `fec4cdf3abfd1cf379c72a8fa30d53faa0930f58` | Recovery plus separate commerce/readiness work; inspected and tested in isolated worktree |
| Memory/metadata correction #17 initially examined | `c017f42885e4a682724957ac60d025ec46af377b` | Initial candidate base; final base is the refreshed main above |

This candidate is based on refreshed main including #17, not #13 or #14. It does not choose a commerce architecture or import the recovered application wholesale. No PR was merged, branch force-updated, data migrated, rules deployed, domain promoted or billing activated by this audit. The candidate branch's Git deployment is disabled in `vercel.json` before publication for review.

## Reconciliation matrix

| Capability / existing owner | Main | Recovered #12/#13 | This candidate / smallest next patch | Verification / release boundary |
|---|---|---|---|---|
| Personal MIOs — `mimiIntelligenceService.ts` | v1 global store; refreshed main has no auto-seeding and preserves creator decisions | v2 owner scopes, explicit demo preview, no automatic MIO seeding | Reuses #17 removal/quarantine of exact untouched legacy fixtures, preserving their bytes. Do not replace v1 with v2 without recoverable authored-record migration | #17 service/resolver tests PASS; recovered owner/demo test PASS. Whole-account isolation remains open |
| Source metadata — `referenceResolver.ts` | Refreshed main labels unfetched metadata and excludes page URLs from image preview/placement | Richer provenance status; no stock art | Reuses #17 unverified URL labels, no stock thumbnail, scheme validation. No remote verification inferred | Focused resolver tests PASS; remote fetch NOT-RUN |
| Editorial Baton — picker, `referenceCompiler`, `studioSubmissionCompiler`, `geminiService`, zine endpoint | Selection/binding and MIME compiler exist; no typed dispatch receipt | Same partial context chain; no Baton module | New **local Pocket image** grant → pinned version → payload membership validation → server dispatch receipt → private local issue | Narrow slice PASS. Full cross-chamber contract remains PARTIAL; source custody is client-asserted |
| Public Aperture — `publicAperture.ts`, publication endpoint/reader | Module absent; publication route spreads raw record | Module and write/read/embed integration present | Preserve adversarial repro; replace wholesale nested object copies with recursive field DTOs, then test recipient/owner authorization and persistence errors | Existing 7 tests PASS; **2 new adversarial tests FAIL** on exact #13. Stop edition consolidation |
| Evidence Ledger — Scry/Pocket/Dossier | Source/citation helpers present | More source provenance helpers | EvidenceEntry/Lacuna graph is still designed; do not equate metadata inference with fetched evidence | No new credibility score or chamber introduced |
| Edition Register — `zinePersistence`, Continuum, Press | Editable issue plus revision fields and compact cloud serialization | `proofState.ts`, treatment lineage and Continuum UI present | IssueAuthoringEnvelope is a proposed consolidation, not selected authority in this patch | BLOCKED on P0 privacy and custody; no migration |
| Exposure Ledger — publish / Identity / Proscenium | No authoritative ExposureEvent | Aperture reports and browser checkpoint receipts exist | Requires authenticated server disclosure event; neither local report nor UI confirmation is that event | NOT IMPLEMENTED; authorization and durability open |
| Proof / Editorial Checkpoint | Helpers absent | `proofState.ts`, `editorialCheckpoint.ts` present | Preserve save/anchor/approve distinctions when eventually integrating | Existing focused tests PASS on #13; no live/runtime claim |
| Treatments / onboarding / distributed AI | Reported new modules absent | `treatmentCompiler.ts`, `onboardingIdentityCompromise.ts`, `distributedAiUsageStore.ts` present | Source-observed branch capabilities, not main or deployed truth | 9 recovered treatment/onboarding tests PASS; no new synthesis/device tests |
| Billing catalogs | Two catalogs exist | Four-file checkpoint adds a legacy-role comment, and #13 has separate staged commerce changes | No billing change in this patch. A comment is not enforcement or historical access parity | Commercial validation deferred, no activation |

The reported four-file checkpoint is recoverable: `mimiIntelligenceService.ts` adds scoped v2 MIO state and demo isolation; `referenceResolver.ts` adds provenance statuses; `types/mimiIntelligence.ts` adds owner/demo/service fields; `billingCatalog.ts` adds a legacy-role declaration/comment. These changes are not all present on current main. Recovery alone does not demonstrate lossless v1 migration or deployed behavior.

## Baton contract and compatibility mapping

`src/utils/editorialBaton.ts` deliberately declares `coverage: local_pocket_images` and `custody: client_asserted`. It is the first vertical slice, **not completion of gate-02**.

- Existing Pocket `id`, `userId`, `savedAt` and image content map to a source version: `id@savedAt:sha256:<digest>`. The picker pins a content digest at explicit binding. Compilation rechecks owner, snapshot, image availability, positive influence and visual roles. Changed or foreign records fail closed. Supported inline images only; remote URLs/blob handles require uploading the original instead of claiming the image was seen.
- `ReferenceBinding.pocketSource` is additive and optional. Old bindings and archives remain readable; a legacy binding is not retroactively promoted to a visual grant. This slice supports issue-wide visual reference; plate-specific grants, quotation and citation grants remain separate work. Inserting the original image does not silently grant model analysis.
- Existing picker confirmation grants image analysis for the next composition. It grants neither publication nor original-image insertion. Generated text and images still require creator review before any public disclosure. The compiler passes only explicit, nonexcluded Pocket bindings; the existing authorization invariant still governs raw mode and influence filtering.
- A composition is identified before the database issue ID exists. `compositionId` maps the packet/receipt to that generation; the saved issue owns the resulting content. It is **not** a fabricated IssueAuthoringEnvelope revision. Broader edition mapping is deferred.
- `createZine` forwards tagged bytes and the packet. The endpoint checks membership, grants, scope, duplicate/excluded IDs, declared owner consistency and snapshot digest **before provider calls**. A successful AI composition returns a server-created `UsedContextReceipt`, with actual sent version IDs, model, run ID and SHA-256 of the exact composition `parts`. No source bodies are logged or stored in the receipt. A model cannot invent its own receipt. The digest covers composition parts, not auxiliary research requests, system instructions or provider configuration; those belong in the future full manifest.
- Local archive persistence preserves packet and receipt. The current compact cloud envelope does **not** preserve them; cross-device custody is NOT claimed. The colophon reports dispatched Pocket count, not psychological inference or proof that a model attended to the image. Preflight describes grants separately from actual use.
- Publication write/read strips these new private fields. This is limited protection for the new fields, **not** a repair of the existing publication subsystem. Creator-initiated private JSON exports may retain the private receipt; public projections must remove it.

**Known contract limits:** existing APIs still accept legacy untagged uploads; arbitrary clients can assert owner identity in this path; no Firebase source lookup establishes creator custody. The foreign-owner fixture tests consistency with the declared request scope, not authenticated cross-account security. Server-side verified ownership/revocation, expiration, project/issue grants, auxiliary calls, other context families, immutable stored manifests and cloud receipts remain P0 work. Do not label the whole context authorization gate PASS based on this patch.

## Privacy finding and reproduction

On exact #13, `projectPublicAperture` allowlists top-level fields but copies nested `coverComposite`, `sonicSignature`, `semioticTouchpoints` and other composite objects wholesale. Unknown private children survive. The HTTP test places **synthetic** `PRIVATE_NESTED_HTTP_773` under `content.sonicSignature.privateNotes`. The marker appears in all four tested surfaces:

| Surface | Result |
|---|---|
| Publish JSON response | FAIL — marker present |
| Persisted publication JSON | FAIL — marker present |
| Public reader API JSON | FAIL — marker present |
| Embed API JSON | FAIL — marker present |

The projection unit fixture also fails for nested composite objects. This is local synthetic evidence, not an observation of leaked real user data. DOM/OGP/JSON-LD and a deployed iframe were NOT-RUN. Existing public routes lack an authenticated creator check at publication write; this audit does not certify recipient-specific access or revocation. Main is less restrictive and has no recovered Aperture at all.

Reproduce in a **disposable** checkout of exact #13, never main/production:

```sh
cp /path/to/this/report/public-aperture-adversarial.repro.txt tests/sovereign-aperture-adversarial.test.ts
node --import tsx --test tests/sovereign-aperture-adversarial.test.ts
```

The `.txt` source uses imports relative to `tests/`. It is intentionally kept out of the default candidate suite because it targets modules absent on main. It is an active failed gate, not a skipped or waived security test. `blank-demo.repro.txt` runs the same way on #13 and passes: an explicit demo preview never enters canonical retrieval, and synthetic owner A's authored item stays absent from owner B's scope.

## First three handoff tickets

| Handoff ID | PASS | FAIL / remaining gap | NOT-RUN / next safe action |
|---|---|---|---|
| gate-00: reconcile baseline/workspace | Exact current main, #12/#13/#17 located; four checkpoint files inspected; named-module matrix above | No claim of wholesale deployment equivalence | Live Vercel/Firebase/Stripe not inspected this session |
| gate-01: blank account/source truth | Initial 10 #17 focused tests; final main adds creator-decision and link-preview coverage; #13 scoped-owner/explicit-demo fixture | Whole-account blankness remains unverified: Ghost profile taste defaults and main v1 owner storage remain; recovery needs legacy migration | Real new authenticated account/browser and two-device tests NOT-RUN |
| gate-02: context grant/Used Context | Four new contract/HTTP tests; existing multimodal regression checks | Full P0 contract remains PARTIAL, client-asserted custody only | Add authenticated source resolver and all-family exclusions before broad integration |

Gate-03 public projection: **FAIL** as above. Build-05 edition consolidation: **BLOCKED**, no work started. ExposureEvent persistence is deferred until the publication/authentication boundary is corrected; persisting a false consent claim would not close it.

## Validation receipt

Environment: Node 24.22.3, npm 11.19.1, Java 21. Clean lockfile install succeeded in each candidate worktree. No live provider or Stripe calls were used; HTTP provider responses are mocked. Initial candidate suite on the earlier base: **250 PASS, 0 FAIL, 0 SKIP**, including all seven actual Firestore emulator tests. Emulator 1.22.0 was downloaded and SHA-256 checked against firebase-tools 15.37.0 metadata (`9b6498b7f62714d67f48f59b3818883cd682dbcd46b9f59511de81c97bb5166c`). These are local rules/SDK tests, not deployed rules or source-custody verification.

- Candidate focused suite: 20 PASS / 0 FAIL, including 4 Baton tests, 10 MIO/resolver tests, 5 multimodal pipeline tests and 1 publication compatibility test.
- Exact #13 existing publication/proof suite: 7 PASS / 0 FAIL.
- Exact #13 treatment/onboarding suite: 9 PASS / 0 FAIL.
- New #13 blank/demo fixture: 1 PASS / 0 FAIL.
- New #13 nested-privacy fixtures: 0 PASS / **2 FAIL**, expected gate failure reproduced, not accepted behavior.
- TypeScript PASS. Server/frontend build PASS with existing texture/chunk/dynamic-import warnings. `git diff --check` PASS.
- Browser interaction, authenticated account/device tests, real provider dispatch, remote metadata retrieval, deployed API/DOM/SEO/iframe, live Firestore/IAM, Stripe and production checks: NOT-RUN.

The candidate was subsequently rebased onto `6399fe0` after the external #17 merge. All source changes from that merge were retained; the final refreshed result is recorded below.

Next safe action: repair and rerun the nested public DTO and authenticated publication/source-custody boundary in isolated changes. Only after these P0 checks pass should IssueAuthoringEnvelope/Continuum history be consolidated. No migration, merge, deployment, billing activation or private publication is authorized by this report.

### Final refreshed candidate

On final base `6399fe06d7a245477c99b890314ee44d349fbfa8`: TypeScript PASS; server/frontend build PASS; complete suite **254 PASS, 0 FAIL, 0 SKIP**, including actual Firestore emulator 1.22.0. Existing build warnings remain. The additional tests inherited from main cover creator decisions and web-reference preview compatibility. This does not supersede the independent **2 FAIL** privacy evidence on exact #13. No live account, provider, deployment or billing verification was performed.
