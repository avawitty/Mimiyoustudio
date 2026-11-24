# MIMI::YOU — Architecture of the Interior

## Scope and evidence

Audit baseline: canonical `avawitty/Mimiyoustudio`, `main` at
`75ea1e71f328c7c6ec901ae1c9c7ac0a8878be08`. The fourteen indexed chambers are defined
by `src/components/RibbonIndex.tsx`, not by the older README's longer chamber list.
`App.tsx` owns composition, routing and cross-chamber callbacks. `proscenium` aliases
`clique`; `shadow_memory` is an auxiliary view, not a fifteenth indexed chamber.

This is a source-backed audit and an incremental implementation, **not certification
of fourteen finished redesigns**. “Implemented” below means a reachable code path
exists, not that live accounts, provider responses or cloud rules have been verified.
“Partial” means important behavior exists with a stated boundary. “Missing” means no
complete implementation was established in the inspected path. “Obsolete” identifies
superseded or misleading instruments; it does not authorize deleting users' records.

No replacement artifact schema, AI pipeline, account store, new dependency, database
migration, live rule change or production deployment is introduced. Existing chapter
IDs, names, typefaces and theme palettes are retained. Earlier conversational layout
suggestions were proposals, not evidence of existing features.

## 1. Chamber-by-chamber preliminary audit

Paths in this section are relative to `src/`. Each entry distinguishes intended
operation from the actual implementation and identifies its actions, data and gaps.

### 00 — Aesthetic Dossier / Folio

- **Layout / hierarchy:** `components/AestheticDossier.tsx`: editorial masthead →
  section navigation → tab-specific evidence/profile views. Uses `DossierBentoDashboard`,
  charts, `UnratifiedLexiconPanel` and JSON-LD import/export modal. A folio already
  exists, but some tabs use dense nested grids rather than a sequential document.
- **Implemented operation / actions:** synthesize an account's taste; edit statement,
  boundaries, dialectics, motifs and lineage. Secondary: snapshots/rollback, print,
  JSON-LD export, stage directives in Studio, inspect evidence, approve/exclude signals.
- **Inputs → output / persistence:** profile, local references, linguistic samples and
  approved intelligence → dossier, snapshots, signature overrides and linguistic
  signature. `services/localArchive.ts`, `utils/dossierIntelligence.ts` and
  `utils/signatureCompiler.ts` preserve their distinct representations. These helpers
  do not establish universal cross-device synchronization.
- **AI boundary / integrations:** manual editing, existing evidence, export and
  snapshot inspection are independent; idiolect synthesis calls its service. Studio,
  Scry, Tailor and Pocket callbacks exist. Approval/exclusion is not publication consent.
- **Partial / missing:** broad dashboard aggregation and multiple presentation paths
  remain. Full small-screen reading order and keyboard-modal behavior need live checks.
  This patch adds spatial inheritance, not a rewrite of every Dossier tab.

### 01 — The Studio / Atelier

- **Layout / hierarchy:** `components/InputStudio.tsx`: optional daily transmission →
  composer (7/12 desktop) and edition/material desk (5/12) → contextual panels,
  reference picker and checkpoint modals. Focus mode is an existing single surface.
- **Implemented operation / actions:** compose and refine an edition. Primary: submit
  direction. Secondary: attach materials, bind Pocket references, set treatments,
  restore/save drafts and preview the editorial checkpoint. Actual generated issue
  display and export live in `AnalysisDisplay` and its export components, not the
  input editor itself; the cover desk is not a full live edition renderer.
- **Inputs → output / persistence:** authored input, typed media, reference bindings,
  approved calibration and protocol → `WorktableDraft`, `ZineMetadata`, checkpoints.
  `useRecordDraft`, `services/workspaceRecords.ts`, `utils/zinePersistence.ts` and the
  durable record service handle account-scoped sessions and revision snapshots.
- **AI boundary / integrations:** writing, restoring, binding and the explicit local
  template draft remain separate from provider generation. `utils/editorialBaton.ts`
  validates a limited local Pocket-image grant; it is not universal source custody.
  Scry, Wardrobe, Edit and Darkroom have distinct adapters rather than duplicated data.
- **Partial / missing:** generic pending bridge keys remain in other handoffs; fully
  transactional owner-scoped handoff queues are not implemented here. Mobile input,
  keyboard workflow, provider failure, full rendered issue export and cross-device
  recovery need scenario-specific checks. Daily transmission is now contextual.

### 02 — The Tailor / Folio

- **Layout / hierarchy:** `components/TailorChamber.tsx`: masthead → horizontal axis
  navigation → active calibration plates, approval/version controls and drawers.
  Existing horizontal navigation is deliberately preserved.
- **Implemented operation / actions:** manually calibrate and approve taste. Primary:
  edit and approve a version; secondary: analyze inputs, inspect/restore saved versions,
  apply approved calibration to Studio, open Scry, edit sonic/editorial parameters.
- **Inputs → output / persistence:** authored preferences, source media and generated
  interpretations → working calibration plus approved versions; `useTailorPersistence`,
  `services/tailorPersistence.ts`, proof-state and user-state persistence keep those
  stages distinct. An edit invalidates approval; do not silently reapprove it.
- **AI boundary / integrations:** manual calibration is independent; extraction and
  synthesis need their services. Studio consumes approved configuration. Portrait,
  typography, identity and sonic controls are shared with account infrastructure.
- **Partial / missing:** not every instrument belongs on the dominant calibration
  surface. Authentication, uploaded-font reload and cross-device version conflicts
  are not certified by the layout migration. No new calibration pipeline is added.

### 03 — Scry Engine / Observatory

- **Layout / hierarchy:** `components/ScryChamber.tsx`: inquiry and mode selection →
  current/archive findings → approval, lineage and graph actions. Multiple result
  types and filter controls can compete for attention.
- **Implemented operation / actions:** discover and interpret references; run an
  inquiry. Secondary: browse archive, approve/reject findings, save to Pocket,
  introduce approved lineage, seed Studio, reconcile/synchronize embeddings.
- **Inputs → output / persistence:** queries, existing issues/Pocket, taste signals →
  findings, directives and inquiry history via local archive and
  `utils/scryTelemetryAndVectors.ts`. Embedding state is not proof of remote research.
- **AI boundary / integrations:** local archive matching and cached findings remain
  usable without a provider; external research/embeddings are service dependent.
  Pocket, Tailor, Taste Graph and Studio connections exist in handlers and App callbacks.
- **Partial / missing:** retrieval provenance is heterogeneous; not all result types
  represent verified external sources. Complete cloud history synchronization and
  authenticated mobile discovery are unverified. Preserve source confidence labels.

### 04 — Taste Graph / Observatory

- **Layout / hierarchy:** `components/TasteGraphChamber.tsx`: filters → relationship
  surface (3D/2D/list) → node inspection and manual node/edge controls, MIO gateway.
- **Implemented operation / actions:** inspect and approve relationships; primary:
  explore/select a node. Secondary: manual links, decisions, reconciliation and Scry.
- **Inputs → output / persistence:** reconciled account signals → graph nodes/edges
  and approval decisions, through local archive, semantic graph and owner-scoped
  `services/mimiIntelligenceService.ts`. This is not a new copy of the account profile.
- **AI boundary / integrations:** reconciliation, list/2D views and manual connections
  do not require a new provider request. Approved and rejected signals remain distinct.
- **Partial / missing:** 3D requires WebGL and is not an accessible representation by
  itself. This patch starts with a ledger on narrow/reduced-motion devices and 2D on
  desktop; 3D remains opt-in. Full graph keyboard equivalence and cross-device MIO
  state are not established. Existing responsive filters remain in place.

### 05 — Stands & Pocket / Cabinet

- **Layout / hierarchy:** `components/ArchiveView.tsx` owns Pocket, issue shelf, anchors,
  specimens and character cabinets. `Pocket.tsx` owns folder drawer, selection,
  collection filters, artifact grid and optional refraction. Two simultaneous
  sub-chamber navigations and analysis-before-collection were redundant surfaces.
- **Implemented operation / actions:** preserve and retrieve references; organize and
  select artifacts. Secondary: folder management, anchor binding, inspect saved issues,
  explicit circulation controls and collection analysis. This patch adds local text
  retrieval and direct access to Studio's existing permission-aware Pocket picker.
- **Inputs → output / persistence:** saved images, scripts, editions, readings and
  typed records → `PocketItem`/`PocketFolder`; durable workspace records coexist with
  legacy local archive compatibility readers. No second collection store is created.
- **AI boundary / integrations:** retrieve, filter, move, delete and read records
  without AI; new refraction can require the provider. `PocketReferencePicker` and
  Baton bind selected images to Studio; this coverage is deliberately limited.
- **Partial / obsolete / missing:** duplicated navigation is suppressed while Pocket
  displays its labeled tabs. Opening a missing issue no longer substitutes another
  issue. Collection search is session UI state, not a new persisted intelligence
  index. A regression test also exposed implicit approved demo seeding on empty Pocket reads;
  that read path now returns an empty collection without writing fixtures. Existing
  stored records are retained. Private media permanence and authenticated cloud reload
  need verification.

### 06 — Obsidian Mirror / Interior

- **Layout / hierarchy:** `components/ObsidianMirror.tsx`: subdued dark interior → mode
  switch → contemplative reading/history, celestial reading, site graph or semantic
  inventory. The room's dark treatment is intentional and not globally recolored.
- **Implemented operation / actions:** private reflection and inspection. Primary:
  explicitly request a reading. Secondary: read history, archive to Pocket, inspect
  schema, copy JSON-LD and explicitly propose a lexicon term.
- **Inputs → output / persistence:** profile and selected context → `MirrorReading`
  history in local archive, with explicit Pocket archiving. Site JSON-LD and celestial
  derivation have deterministic paths. Reflection is not a public exhibition object.
- **AI boundary / integrations:** new contemplative synthesis needs the provider;
  cached readings/schema/celestial views do not automatically invoke it. Explicit
  callbacks connect Scry, canonical article readers and other chambers.
- **Partial / missing:** mode breadth dilutes contemplative focus. Shared dark-surface
  contrast and focus behavior need testing; persisted local history does not establish
  multi-device private sync. This patch preserves all mode functionality.

### 07 — The Darkroom / Atelier

- **Layout / hierarchy:** `components/DarkroomView.tsx`: masthead → eight workbench tabs →
  extraction, treatment cabinet, batch, synthesis, sonic, comparison, reading or
  format-fluid panel. `TreatmentExtractorPanel`, `TreatmentCabinetPanel` and
  `TreatmentBatchPanel` are already specialized instruments.
- **Implemented operation / actions:** extract/calibrate a visual treatment. Secondary:
  save revisions/defaults, compare plates, process batches, pass a recipe to Studio,
  request image reading and generative media.
- **Inputs → output / persistence:** media and recipes → treatment catalog, recipe
  revisions and derivatives. Saved recipes use existing local archive helpers;
  transient generated URLs/state are not equivalent to durable archived media.
- **AI boundary / integrations:** saved recipe access and supported local processing
  remain independent; visual reading/synthesis call providers. Studio receives the
  same recipe identity rather than a new account configuration pipeline.
- **Partial / missing:** several panels initialize illustrative media/results. Those
  initial states are not evidence of successful user generation. Provider-independent
  controls need per-panel checks, as do blob URL expiry, batch recovery and mobile
  comparisons. This patch does not certify the illustrative media as live output.

### 08 — Curatorial Salon / Interior

- **Layout / hierarchy:** `components/CuratorialSalon.tsx`: conversation alongside voice,
  video and music instruments. This patch gives conversation 8/12 columns and places
  optional instruments in a native disclosure; mobile stays sequential.
- **Implemented operation / actions:** conduct editorial dialogue. Secondary: opt-in
  live voice, generate media, explicitly pin an excerpt/reference, stage Studio text.
  No whole-conversation durable session system was found.
- **Inputs → output / persistence:** session messages and media prompts → replies and
  explicit Pocket artifacts. **Baseline defect:** pinning used `curator_user` instead
  of the active owner and put text in an archetype field. Now existing Pocket record
  persistence saves complete `scriptBody`, marks the source as Salon and the signal
  as proposed, not approved. Media pins are labeled references, not archived files.
- **AI boundary / integrations:** new replies/media need a provider; composition and
  saved artifacts do not. **Baseline defect:** catch inserted canned prose with a model
  label. It now reports a failure and restores editable input. Institutional welcome
  is labeled non-generated. App keys the room by owner to reset private session state.
- **Partial / obsolete / missing:** hard-coded-owner and fake-reply paths are replaced;
  existing orphaned `curator_user` records are not silently reassigned. Session
  transcript persistence, live voice, authenticated pin/reload and durable remote
  video/audio archival remain unverified or incomplete. Temporary blob pins fail
  explicitly rather than claiming preservation.

### 09 — The Proscenium / Institution

- **Layout / hierarchy:** `components/ProsceniumView.tsx`: institutional masthead →
  field guide, exhibition stage and circulation surfaces. Includes seasonal panels,
  edition previews, digest/social controls and an editorial override modal.
- **Implemented operation / actions:** exhibit/read and circulate work. Secondary:
  filter/search circulation, inspect creator relationships, manage digests, open a
  canonical reader, bridge a seasonal direction to Studio/Darkroom/Scry.
- **Inputs → output / persistence:** published editions, local circulation snapshots,
  friend/digest state and seasonal content → reader entries and explicit interactions.
  `utils/circulationVisibility.ts`, publication/friend services and the canonical
  publication path are distinct subsystems, not a single durable social database.
- **AI boundary / integrations:** reading available exhibitions does not depend on
  generating new intelligence. Network retrieval and social actions still need their
  respective services; AI-independent does not mean network-independent.
- **Partial / missing:** deterministic/curated seasonal material must not be represented
  as fresh external research. Cross-account audience enforcement requires server and
  rules tests, not just client feed filtering. This patch only adds spatial inheritance.

### 10 — The Edit / Folio

- **Layout / hierarchy:** `components/TheEditChamber.tsx`: Accession → Direction →
  Circulation, with source registry, object inspector, evidence drawer and embed
  preview. Retains commerce intelligence; it is not reduced to a generic Publish button.
- **Implemented operation / actions:** accession and compose an editorial compilation;
  save it. Secondary: inspect provenance, edit memberships/relationships, approve
  observations, export Markdown/PNG and stage a canonical Studio material reference.
- **Inputs → output / persistence:** canonical Wardrobe memberships and selected sources
  → objects, current draft, saved compilations, reports and approved observations.
  Existing collection/draft hooks and `saveEditCompilation` preserve stable IDs.
- **AI boundary / integrations:** local editing, compiling, evidence inspection and
  supported exports remain available without AI. Saved reports bridge to Studio by
  source ID/version; observations require separate taste approval.
- **Partial / obsolete / missing:** baseline reports defaulted to public; working
  reports now remain private. Two Studio actions now share one save-confirmed handoff;
  obsolete seed keys and fake browser-only Clique publication are removed from this
  component (stored historical data is untouched). Embed snippets no longer substitute
  a demo token. Live durable authenticated Edit publishing/revocation is **not complete**;
  copy is gated rather than represented as working publication. See security gap below.

### 11 — The Wardrobe / Cabinet

- **Layout / hierarchy:** `components/WardrobeChamber.tsx`: filters/search → material
  grid and selected object dossier → optional look composer, intake and defaults.
  Cabinet plus inspector is already the appropriate dominant surface.
- **Implemented operation / actions:** accession objects and compose a capsule.
  Secondary: wear history, evidence/observations, ownership transition, media intake,
  selection, bookmarks and bridges to Edit/Studio.
- **Inputs → output / persistence:** authored object/media/observation data →
  `WardrobeItem`, `WardrobeCapsule` and draft records via collection/draft hooks.
  `services/collectionPersistence.ts` shares canonical objects with Edit; memberships
  do not require duplicating entire account profiles.
- **AI boundary / integrations:** collection management is independent; an item's
  inferred intelligence and authored observations remain different layers.
- **Partial / missing:** seeded/default examples and ownership categories need clear
  distinctions from user-owned objects. Mobile dossier editing, uploaded media
  permanence and authenticated conflict recovery remain validation work.

### 12 — Identity Vault / Interior

- **Layout / hierarchy:** `components/UserProfileView.tsx`: identity masthead → account,
  profile, membership, archive and other tabs. Shared `AccountAccessPanel`,
  `CosmicCoordinatesEditor`, benefits and archive panels already exist.
- **Implemented operation / actions:** maintain sovereign identity; save profile.
  Secondary: authentication, handle validation, portrait management, consent, account
  manifest import/export, billing portal and API-key lifecycle interfaces.
- **Inputs → output / persistence:** authored identity, typography, celestial settings,
  consent and archive imports → user state through UserContext, autosave and
  user-state persistence. Key/billing operations are service-backed, not local AI tools.
- **AI boundary / integrations:** profile/manual archive work is independent of an AI
  provider; authentication, billing and cloud synchronization still require network
  services. Explicit sharing controls are not implied by calibration approval.
- **Partial / missing:** not every API-key or billing UI path is certified live. Account
  switching, private celestial fields, data export/import and multi-device isolation
  must be validated with documented test accounts. No account store is duplicated here.

### 13 — The Colophon / Institution

- **Layout / hierarchy:** `components/ColophonChamber.tsx`: institutional essay →
  practice cycle → searchable phase-filtered chamber guide → patronage guidance.
- **Implemented operation / actions:** explain the institution; search and navigate its
  guide. Inputs are static authored `data/colophonData.ts` plus search/filter state;
  no persistent personal output is appropriate for a read-only institutional page.
- **AI boundary / integrations:** fully AI-independent. Navigation delegates to App;
  patronage opens the existing account/membership surface.
- **Refinement:** each existing chamber guide now exposes its spatial type, operation,
  output and practical provider-independent boundary from the architecture registry.
- **Partial / missing:** long-form mobile scanability and guide-to-live-feature accuracy
  need ongoing editorial review. A guide description is not evidence that its feature
  is implemented. This is distinct from privacy policy or terms of service.

## 2. Updated layout inventory and implementation plan

| Typology | Inherited by | Dominant working surface | Contextual instruments |
| --- | --- | --- | --- |
| Atelier | Studio, Darkroom | Composition / visual laboratory | Existing reference, treatment and protocol drawers; optional daily transmission |
| Cabinet | Stands & Pocket, Wardrobe | Searchable material collection | Folders, artifact/object inspection, optional analysis |
| Observatory | Scry, Taste Graph | Inquiry/results or relationship field | Filters, provenance, approval and node inspection |
| Folio | Dossier, Tailor, Edit | Revisable document/calibration/compilation | Evidence, versions, approval and circulation preparation |
| Interior | Mirror, Salon, Vault | Private reflection, conversation or identity | History, optional media, account instruments |
| Institution | Proscenium, Colophon | Exhibition or institutional guide | Circulation filters and contextual guide material |

**Implemented foundation:** all fourteen room roots inherit `ChamberInterior` and
one of six spatial measures, semantic room labels, theme-token focus treatment and
reduced-motion rules. Existing child layouts remain deliberately intact unless named
below. Merely inheriting a measure is not a completed bespoke redesign.

**Implemented focused refinements:** Pocket collection-first order, local search,
keyboard folder control and composition entry; Studio optional inspiration disclosure;
Edit contextual evidence, canonical handoff and truthful circulation boundary;
Salon conversation-first layout, correct pin ownership and failure behavior;
Graph lower-complexity initial view; Colophon capability disclosures.

**Next implementation sequence (proposed, not completed):**

1. Close authenticated publication/revocation gaps and unify owner-scoped handoff
   queues before enlarging public circulation. Specify an explicit projection of
   approved public fields; never publish a private working report verbatim.
2. Validate Pocket → Studio → edition review/export/publication as one authenticated
   journey, including storage-denied, provider-down, reload and revision recovery.
3. Deepen Folio layouts one tab at a time, preserving approval invalidation and
   history. Inventory every remaining Dossier/Tailor control before relocating it.
4. Move remaining Darkroom/Salon transient media to durable storage only through
   existing owner/rights contracts. Do not silently migrate orphaned owner data.
5. Audit Observatory keyboard equivalence, source confidence and retrieval consent;
   then refine Cabinet/Institution mobile reading order.

## 3. Component consolidation report

| Concern | Reused / consolidated | Boundary |
| --- | --- | --- |
| Spatial grammar | `ChamberInterior`; six entries in `data/chamberArchitecture.ts` | No duplicated chamber titles, route IDs or new artifact schema |
| Contextual instruments | `ChamberInstruments` native disclosure in Studio, Salon, Edit and guide | Does not replace rich inspectors or indiscriminately collapse all controls |
| Reference selection | Existing `PocketReferencePicker`, `StudioReferenceTray`, material/source pickers | Different contracts retained; image grants are not interchangeable with publication consent |
| Artifact inspection / provenance | Existing object/evidence drawers, source registry, provenance tracer and context receipt | No new parallel evidence ledger |
| Persistence / recovery | Existing `workspaceRecords`, collection/draft hooks and immutable record history; `RecordSaveStatus` now consumes owner-filtered save events | No changes to cloud schema or rules; an event summary is not a new ledger or verified global cloud sync |
| Salon pins | Now uses existing complete Pocket writer | New helper only constructs an existing `PocketItem`; not an intelligence pipeline |
| Edit handoff | One `sendSavedEditToStudio` path used by both entry points | Save failure blocks navigation; source ID/version and publication permission preserved |
| Processing / permissions | Existing provider/generation error state and consent gateways retained | Salon no longer fabricates a successful response on failure |
| Navigation | Suppress duplicate Archive icon bar while Pocket renders labeled sub-chambers | Global Ribbon/command index and intentional guide links retained |
| Publication controls | Existing edition controls retained; invalid Edit snippets gated | Legacy Edit endpoint still needs security/durability work; not declared complete |

The large chamber modules are not split mechanically merely to reduce line counts.
Consolidation must preserve behavior, not introduce a second set of room-specific
stores or abstract every inspector behind an inaccurate lowest-common denominator.

## 4. Data flow and permission boundaries

```text
Salon explicit pin ──> existing PocketItem (current owner, proposed, full text)
Pocket/folders ──────> existing durable local record queue ──> cloud when authorized
        │
        └── Compose with Pocket ──> restore Studio session ──> existing reference picker
                                     │ explicit binding + source snapshot grant
                                     v
                          existing Pocket Baton (limited local images)
                                     │
                 authored draft + approved preferences + selected references
                                     v
                            Studio worktable / issue
                                     │
                            revisions / checkpoints
                                     │
                 edition review + explicit audience/source-permission controls
                                     v
                       public projection / supported export

Wardrobe IDs/versions ──> Edit memberships + thesis + evidence
                                     │ confirmed save
                                     v
                          private report material reference ──> Studio
```

No pin, navigation action, taste approval or save is a publication grant. Salon
artifacts are proposed; Tailor approval/exclusion, Dossier authored statements and
inferred observations continue using their existing distinct fields. Referencing a
private Edit keeps `publicationPermission: false`. No private account data is added to
the static architecture registry or Colophon guide. Local retrieval does not dispatch
queries or collections to an AI provider. No generated material is automatically made
an approved persistent preference.

### Remaining security / lifecycle gap — do not mistake client gating for enforcement

Source inspection of `server.ts` found legacy `/api/edit/publish` writing a sanitized
but process-local `publicEmbedStore`; the route does not itself establish verified
owner authorization, durable publication, token ownership, or revocation. The general
publication route and local circulation subsystem also require a dedicated security
review. There is no evidence here of an actual unauthorized disclosure; this is an
implementation gap. Client-side snippet gating is **not** a security fix for that API.

A production-ready Edit publication workflow needs authenticated ownership checks,
explicit source grants, public-only projection, durable versioned publication and
revocation, adversarial route tests and cross-instance read verification. This patch
neither invokes that legacy route nor silently enables it. Use of edition publication
controls still requires the same server-side security validation; they are not certified
safe merely because a UI exists.

## 5. Completed functionality register

New / refined in this patch:

- Six reusable spatial types mapped to every indexed room; existing thematic tokens
  and proprietary chamber vocabulary remain unchanged.
- Native keyboard-operable instrument disclosures with a 44px minimum summary target.
- Shared save-activity disclosure distinguishes observed device-local, saving, failed
  and synced records; ignores other-owner events and does not hide one failed record
  behind an unrelated successful save. Session-only work is explicitly excluded.
- Empty Pocket reads no longer seed approved demonstration objects into personal
  collections. Existing stored records are not deleted or silently reassigned.
- Pocket text retrieval, visible result count, scoped selection membership and
  collection-before-analysis order; no provider dependency for search.
- Pocket composition opens Studio's existing reference/permission picker after draft
  restoration; opening the picker is not an automatic authorization or submission.
- Missing referenced editions produce an explicit error rather than substituting a
  different artifact.
- Edit handoffs share a canonical source reference, wait for saving and stop on error.
- Working Edit reports remain private. False local Clique publication removed from
  this path; demo embed fallback removed; unavailable publication is labeled honestly.
- Salon explicit pins persist under the actual owner as proposed text/reference
  artifacts via the shared record system. Temporary blob links fail with recovery advice.
- Salon provider errors remain errors; editable text is restored instead of fabricating
  model output. Changing owners remounts session-local conversation state.
- Graph view controls expose selection state and start with list/2D instead of requiring
  3D. Existing 3D functionality is retained.
- Colophon exposes practical per-room outputs and AI-independent boundaries.

Retained, not newly implemented: durable drafts/issues/revisions, collection records,
Tailor approval and versioning, source registries, material reference compiler,
Pocket image grants, public aperture projection and export engines.

## 6. Validation and remaining gaps

Local check results are recorded below. Exact-commit preview evidence is recorded
in the pull request body to avoid confusing a documentation-only commit with the
UI revision it describes. Live account/cross-device claims require documented preview test setup;
none is assumed and no credentials are requested in chat.

- Baseline full test run before this patch: 471 tests, 456 passed, 15 failed. Twelve
  failures require an absent Firestore emulator cache/JVM; one live pin.it metadata
  test cannot resolve its external host; two tests require built output not yet
  generated at that baseline stage. These are distinguished from candidate regressions.
- No local Firestore rules deployment is authorized or performed. Historical docs
  refer to another Vercel project; those deployment instructions are not applied here.
- A passing build or READY preview is not persistence, security or provider validation.
- Pending: signed-in cross-device Pocket/Studio/Edit save/reload, revoked grants,
  private-to-public source projection, actual publication/unpublish, live media,
  screen-reader navigation and comprehensive accessibility/contrast evaluation.
- The six-type foundation does not claim every legacy card stack or toolbar has been
  redesigned. Full bespoke per-room layouts remain the staged work in section 2.

### Validation evidence and verification boundary

- `npm ci` completed using Node 24. npm reported seven moderate dependency advisories;
  no unreviewed dependency upgrades were applied.
- TypeScript (`npm run lint`) and production builds passed. Existing large-chunk and
  ineffective-dynamic-import warnings remain.
- The focused persistence, Pocket search, Salon artifact, material reference, local
  image grant and rendered interior/embed suite passed 32 tests. Save-activity tests
  additionally cover owner filtering, unrelated failures and clearing stale collection
  summaries only when an actual local queue read confirms no pending records.
- GitHub Actions for implementation head `bc04efa702e93d0582033ec1acb82838e4799bcf`
  passed all **483 tests**, including Firestore emulator and live metadata checks,
  after type checking and building. This is not a live production security certificate.
- The corresponding sandbox full run passed 470/483, with 13 environment failures:
  twelve missing-emulator/JVM cases and one external pin.it DNS case. No checks were
  weakened or skipped. The small follow-up save-status correction adds one regression;
  its final sandbox full run passed **471/484**, with the same thirteen environment
  failures. Final-head CI status is tracked in the PR body.
- Desktop browser verification on the exact READY preview of `bc04efa` at 1280 × 800:
  Studio manual text survived reload; an explicitly created Pocket folder survived
  reload; “Compose with Pocket” opened the existing reference picker without losing
  the Studio draft. Empty Pocket had no implicitly accessioned demo artifacts. A
  screenshot was delivered. No generation or public publication was triggered.
- A deletion attempt on the newly created test folder timed out (possibly a native
  confirmation; not established). Its outcome was not confirmed and the action was
  not repeated. The fixture existed only in the isolated preview browser's guest state.
- Before mobile and remaining UI checks, managed Vercel access expired: a fresh
  browser open returned `preview_access_denied`, and CLI discovery confirmed
  `login_required` / expired saved login. No replacement tokens or login were used.
  Mobile and final-follow-up browser verification require renewed managed access.
- The desktop screenshot predates the follow-up save-status correction. It does not
  verify that later commit, all fourteen room layouts, authenticated cloud persistence,
  actual AI output, source-grant revocation or live publication security. Production
  remains unchanged; the implementation is a draft PR, not an asserted finished rollout.
