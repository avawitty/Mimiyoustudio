# Historical handoff reconciliation — 21 November 2026

## Scope and decision

Compared the supplied `mimi-codex-action-history-2026-11-20.jsonld` with private `avawitty/mimiyou`, canonical main, open PR heads, source call sites, CI checks and Vercel metadata. The attachment is reported history, not a source snapshot or proof of deployed behavior. The current owner's instruction authorizes merge/deployment/billing actions; the historical attachment's older approval exclusions do not override it. Readiness remains a separate technical question.

**GO:** narrow API/dependency and site metadata repairs (#9 then #15), and the independently tested memory/URL correction in this PR. **NO-GO:** wholesale recovery release, new billing activation, entitlement migration, and unverified rules promotion. The small correction does not choose a billing architecture or discard authored legacy records.

## Source synchronization

| Source | Immutable head examined | Meaning |
|---|---|---|
| Initial main | `1103ad9f74458cd0778c3a8c62c7206143be1510` | Ahead of handoff's reported `1fe0871`; still missing recovered November contracts |
| #9 API/dependencies | `68dcc8c3ebeabcafaf32405e3d6bfcbbebf120be` | Seven-path repair; merged as `5a4c4f6d6f54736ac353553524774ab5accff319` |
| #15 site JSON-LD | `1505d48f4176ce8c7522a1a045fd52f315729b12` | Contains #9 plus exactly five metadata paths; merged as `4f4124b9c11fa2d7b4202c800d11b928be04d406` |
| #12 recovery | `706b6cf0e9074bfdd87530eefad97cb1d4a8c06e` | 137 paths differ from initial main; recovered source/assets and historical receipts; draft |
| #11 staged Stripe | `2f32ff1ffded2c01e4a06d6e24e2d3c184c864d9` | Strict, default-off atomic ledger proposal; integrated into #13 |
| #13 integration | `fec4cdf3abfd1cf379c72a8fa30d53faa0930f58` | 160 paths differ from initial main; recovery plus staged Stripe and readiness fixes; draft |
| #14 alternative billing | `7fb2428380402150cea0eea6890335d01e451729` | Separate owner-managed benefit/action architecture; not included in #13; draft |
| #16 account/Tailor | `6cbc91e095ee4d253b4233e1681316b43ae0394e` | Separate persistence repair with unresolved reviews; not safe to merge as-is |

#7's lockfile repair and #8's initial fail-closed proposal overlap later work. Do not merge the queue indiscriminately. #12/#11/#13 are not independent additive releases. A safe integration should choose the #13/#14 architecture explicitly, rebase onto repaired main, and reconcile #16 rather than overwrite its paths.

## Reported state versus source

| Historical claim | Current finding | Remaining boundary |
|---|---|---|
| Final four-file checkpoint | The changed MIO types/service, resolver and billing-role comment are on #12/#13, not initial main | Not proof that all dependent UI, migration or runtime contracts are fulfilled |
| Blank accounts empty | Initial main auto-seeds approved `subject_01` samples; recovery adds scoped MIO stores | Main correction removes auto-seeding and excludes known untouched fixtures. `UserContext` still supplies founder-like Ghost taste defaults, and v1 MIO storage remains shared. Whole-account isolation is **open** |
| Truthful URL metadata | Initial main derives titles and supplies unrelated Unsplash art. Recovery has richer provenance fields | Main correction labels URL inference, removes stock art and rejects non-web schemes; it does not fetch/verify a remote page |
| Single billing boundary | Main checkout consumes `commercialCatalog.ts`; repository search found no external consumer of `billingCatalog.ts`'s legacy resolver | A legacy-role comment is not route enforcement or historical subscriber parity. #13 rejects unknown historical prices; #14 uses a distinct explicit mapping/policy architecture |
| Distributed commerce / AI cancellation / eight spend shards | Missing from main in the reported form; #13 contains durable adapters, pre/post-dispatch accounting and global spend tests | Actual database/IAM, multi-instance load, retention and provider billing remain unverified |
| Public Aperture | Main lacks `publicAperture.ts`; #12 allowlist loses expected editorial blueprint; #13 retains approved public body/layout with private prompts excluded | Local #13 HTTP/export privacy and durability tests pass; live public/embed endpoints are not certified |
| Proof State / Editorial Checkpoint | Helpers/components/tests exist on #13, absent from main | Browser-local receipts do not prove durable authorization or cross-device saves; retain explicit approval when integrating |
| TN-XXX / Sonic Colophon / Pocket PWA | Recovered implementation and tests on #13, absent from main in this reported form | Metadata is not generated audio; manual playback and cache exclusions are tested locally, not real-device installation |
| Onboarding likeness and Ghost compromise | Helper and focused tests on #13, absent from main | Cannot claim founder-fallback elimination on the deployed main application |
| Linguistic Signature / Cultural Atlas | `idiolectService` and query-specific `plateIntelligence` already on main with regressions | Stylometry is not identity or psychological evidence; source/unit checks do not certify provider outputs |
| Sonic Signature persistence/refraction | Main and recovered implementation use localStorage and client permission preferences | Server-recipient authorization, durable assets and real audio lifecycle remain open; main's default model is `gemini-2.5-flash`, not the handoff's reported Lyria default |
| MediaSynthesisExport | Proposed derivative export remains separate | #15 adds site metadata only; it does not implement a consent-scoped media export |
| Architecture current | Main had a v1.0 baseline and blanket 19-suite runtime claim; recovery has v1.4 with overstated whole-account/Entry claims | Main now has a branch-specific truth table and Update 106 contract marked pending; history retained as a provenance ledger |

## Small correction and compatibility

- Remove automatic MIO fixture initialization. Recognize the three original fixtures by ID, owner, version, operation, exact text and original lifecycle/scope, only in the absence of a creator audit decision; keep them on disk but out of canonical retrieval, composition and export. Preserve edits, explicit creator approvals and new records. Creator audit decisions are loaded before fixture classification; an approved former pending proposal is retained even without its audit record. No storage key, API, cloud ownership or consent schema is migrated by this patch.
- Use the existing shared `ReferenceMediaItem` type with additive optional provenance fields. Unfetched labels visibly say unverified, query strings cannot masquerade as titles, direct image extensions are explicitly inferred, and unrelated stock thumbnails are removed. No metadata is labeled remotely verified.
- Page references retain the existing `text/uri-list` representation; the media inspector uses its placeholder rather than requesting HTML as an image. A rendered-markup regression preserves direct image previews. Studio retains page URLs as source URLs with publication/transformation disabled, excludes them from inline media and cover selection, and never binds them to a plate illustration. Legacy drafts and stale UI publication flags receive the same compiler guard.
- Leave catalog prices, subscription records, generated proof semantics, publication payloads and cloud rules untouched. Richer recovery migrations must preserve authored v1 MIO records: #12's v2 loading alone is not evidence of safe legacy migration.

## Validation

Local runtime: Node 24.22.3, Java 21, lockfile installs. Receipts below are local tests unless explicitly marked CI or deployed HTTP.

- Correction focus: **14/14** service/rendered/pipeline tests, including blank/reload, legacy quarantine with disk preservation, authored record retention, URL inference, no stock image, query handling, invalid schemes, scheme-less host ports, affirmative legacy approval and downstream non-publication of page URLs.
- Corrected main: TypeScript and production server/frontend build pass. Full-suite final results are recorded in the final validation section below.
- Exact #13 head: TypeScript and frontend build pass; **29/29 focused tests** pass across `proof-aperture-checkpoint`, `motif-pulse-nov17`, `onboarding-and-doll-compromise`, `distributed-commerce-and-cancellation`, `multi-instance-distributed-ai-guardrails`, `publication-routes`, and `treatment-archive-readiness`.
- Exact #9/#15 GitHub checks: `Lint, build and test` success; Vercel Agent Review success with zero suggestions. Cursor did not run because of its account quota; neutral is not a passed security review.
- #16 CI is green, but current review threads identify old-unmounted-save overwrites, reverted-value autosave loss, brand color/font consumer regressions, and missing approval invalidation after edits. These are unresolved release blockers despite green CI; this audit did not repair or merge #16.
- The first corrected-main full run passed 239 tests and failed seven emulator setup hooks before the JAR finished downloading. This environment/setup run is not reported as a green suite. A supported emulator rerun is recorded below.

Build warnings about texture paths, chunk size and ineffective dynamic imports remain. Provider and Stripe fixtures are synthetic; no paid request is implied by unit/integration passes. Authenticated multi-device or real hardware behavior was not exercised.

## Runtime and billing release gates

Initial Vercel read resolved `www.mimi.you` to READY production `dpl_EhKYLvXWzBLe9CQTsg2b5ZijYodQ`, source `74dbd9decc42cc5a9fedf897a0974e3c17e1e7b4`. Both that production `/api/health` and exact #15 preview `/api/health` returned HTTP 200 in this audit. Prior reported startup 500s were **not reproduced** on the current custom domain. Health alone proves neither authenticated persistence nor commerce readiness.

Target verified: team `mimizine` / `team_G6Ai2HV3BiLLR4X8Z6ODwWag`; project `mimiyou` / `prj_KHyJCJ5WIbhmPbQxwKg6rNXJaXB2`. Git integration started production-target builds after the authorized merges. A production-target build is not proof that `www.mimi.you` moved; verify the domain's resolved deployment before calling it released. No secrets, billing switches or database/rules settings were changed.

| Priority | Gate | Smallest next safe correction/evidence |
|---|---|---|
| P0 | Personal data/approval | Remove remaining Ghost taste seeding, bind MIO storage to the active owner with a recoverable v1 migration, and repair #16 races and proof invalidation before integrating |
| P0 | Public/privacy integration | Integrate the #13 allowlist while preserving authored body/layout; retain HTTP and rendered/embed private-field fixtures; retest the deployed build |
| P0 before billing | Architecture choice | Select/reconcile #13 atomic namespace ledger versus #14 policy/action ledger. Preserve default-off checkout and explicit mode/account/Product/Price validation; do not infer legacy tiers |
| P0 before billing | Legacy parity | Independently verify the previously reported active and paused Lab annual subscriptions on `price_1TEgVA9AUz0q2nVC4FvawJ2X`; capture authoritative benefits/access, exact mapping, import/projection and rollback. Prior report is not a fresh Stripe observation |
| P0 before billing | Operational setup | Verify target Firebase server identity/IAM and named `memeindex` database, isolation/indexes/retention/load; exact Stripe account/mode, portal, webhook endpoint/event set and API version; real sandbox checkout/renewal/cancel/refund/retry/cold-start evidence |
| P0 before Entry | Economics/policy | Seven days of observed real-provider spend and chosen allowances/funding; a $5 catalog definition is not activation evidence |
| P1 | Cloud durability | #16 requires matching rules before bundle and authenticated cross-device reloads; emulator security tests alone do not deploy or certify those rules |
| P1 | Sound / derivative export | Server-enforced refraction permissions, actual audio custody/lifecycle and consent-scoped versioned exports remain separate work |

Owner authorization is present. No further permission is needed to perform an otherwise ready in-scope release; billing is held for these concrete technical gaps, not an inferred approval requirement.

## Final local validation

With the downloaded, supported Firestore emulator **1.22.0** and Java 21:

| Candidate | TypeScript | Build | Complete suite | Skipped |
|---|---|---|---|---|
| Corrected main based on `4f4124b` (this patch) | PASS | PASS, including server bundle | **250 passed, 0 failed** | 0 |
| Exact #13 `fec4cdf3abfd1cf379c72a8fa30d53faa0930f58` | PASS | PASS | **324 passed, 0 failed** | 0 |

The corrected-main suite includes native Node API startup, six site metadata tests, eleven MIO/resolver/rendered-preview tests and the real emulator rules suite. The #13 complete suite also verifies the focused contracts above and its atomic commerce adapter. These runs close the local emulator-setup uncertainty; they do not establish live credentials, deployed rules, historical subscription benefits, or multi-device cloud durability.

Staged production build `dpl_8M11wwvQ4Z8nHWHEdAfSumf7VqKm` at main `4f4124b` was READY and passed health (200), homepage (200, exactly one graph), standalone JSON-LD (200, five entities, `application/ld+json`) and sitemap (200, `application/xml`) checks. Both its public Stripe status endpoint and the existing custom domain returned `checkoutReady: false`, `mode: unconfigured`. This evidence precedes the correction merge/promotion and does not certify a later custom-domain deployment.

No new paid product/price was activated, subscription changed, payment attempted, or billing configuration mutated. No recovery/billing/persistence draft was merged by this audit.


### Review compatibility corrections

Review of the initial patch found that approval can change lifecycle/scope/audits without changing fixture text or version. The final migration therefore preserves creator decisions and changed fixture state; a regression verifies retrieval, composition, export and reload of selected legacy memory. URL normalization also preserves scheme-less host/port inputs while rejecting executable/non-web schemes. Pipeline and rendered tests verify that page links remain source references rather than publishable cover/plate assets. The initial review findings were corrected before merge, with the final complete suite rerun.
