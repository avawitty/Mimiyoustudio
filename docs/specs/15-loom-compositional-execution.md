# The Loom Phase II — Foundational Intelligence & Compositional Execution

The campaign intelligence workflow remains intact. Composition is independently accessible through **The Loom → Composition workspace** or `/loom/composition`. The Foundationals registry is a collection of reusable records; it is not an additional campaign compilation stage.

## Intelligence boundaries

`FoundationalIntelligence` records are owner-scoped, versioned persistent identity, audience, platform, account, strategy, aesthetic, operational or grammar knowledge. A platform environment, brand account and reusable communication strategy can be independently bound. The initial registry supplies four composition grammars and two operational frameworks. Users can maintain additional typed records through Bindings.

Existing doctrine and audience records are referenced through their original canonical identities. Campaign dossiers, production specifications and campaign-specific audience snapshots remain contextual. They are resolved for a composition only when explicitly bound; a dossier is never silently promoted to a universal foundation. Personal Tailor conditioning remains a separate aesthetic binding.

`IntelligenceBinding` records contain a canonical reference, kind, scope and optional output-target scope. The binding compiler resolves approved versions, inherits directives and variables, checks constraints and resolves selected Concordance fields. References that disappear or change require explicit rebind and review. Conflicting required values block rendering. Dossier bindings can apply to one output so changing X does not invalidate an unrelated Instagram output.

`LoomComposition` owns semantic elements, a Source Board, constraints, output targets and a Composition Field. It does not own chamber reference originals. Elements have roles, content, provenance and revision identities; they have no coordinates. A composition can begin independently, from an approved manifest specification, from an operational framework or by recomposing a saved edition.

`CompositionEdition` owns concrete visual layers, artboard geometry, pages, aesthetic decisions, resolved intelligence receipts and exact source/element revision references. Geometry is resolved at render time. Editions retain their original receipts when upstream intelligence changes and visibly require review; approved history is not overwritten.

## Five instruments

- **Intent:** purpose, brief, artifact type, audience and output targets.
- **Sources:** notes, datasets and authorized Pocket/edition references. Reference image use requires explicitly selected image authorization; private reading permission does not grant publication rights.
- **Bindings:** selected persistent or contextual intelligence, output scope, explicit constraints and registry maintenance.
- **Field:** semantic elements, locks/invariants, preferred relationships, grammar and spatial freedom. Architectural, Interwoven, Generative and Associative grammars express hierarchy, dependency, repetition and juxtaposition without storing source coordinates.
- **Editions:** rendering, layout/aesthetic variants, artifact Lift, SVG/PNG/PDF/JSON-LD exports and edition history. Semantic text and provenance survive pagination; long packets flow to additional pages instead of truncating evidence.

## Initial execution paths

### Campaign task → visual composition

An approved, current static manifest requirement exposes **Compose**. It inherits the production specification, campaign thesis, doctrine, audience, selected references, applicable platform dossiers and optional Personal Tailor conditioning. A shared master is instantiated once at its approved master dimensions. Platform derivatives inherit their own specified dimensions. Static editions can be reviewed with artifact Lift and linked back by canonical edition URN to the originating task. The task is completed only when its production dependencies are complete and the current approved specification still matches.

Strategy approval and artifact approval are separate decisions. Rendering an artifact neither publishes it nor silently completes its production task. Acquire, Capture, Configure and video tasks retain their existing production handoffs; video production is not claimed by a static renderer.

### Independent Source Board → operational packet

Start a stand-up or report from its reusable operational framework. Add named notes or datasets, then compile semantic elements. Stand-ups organize Progress, Next actions and Blockers; reports organize Summary, Evidence and Decisions. Missing source evidence is labeled as missing. Framework structure is independent of the spatial grammar; the user can edit the semantics and choose a different grammar before rendering.

## Selective regeneration and review

Layout variation changes edition geometry while retaining semantic element identities, content and aesthetic treatment. Aesthetic variation retains geometry and content and respects bound palette constraints. Copy regeneration calls the existing protected Mimi chat route for only selected unlocked text elements. Image generation calls the existing protected image route for one unlocked image element; source-image variation reuses authorized imagery. Generated output is validated and never allowed to approve itself, replace ownership, edit locked text or modify unrelated elements. A changed composition during an AI request causes its response to be discarded.

Hard constraints include preserved text, palette, aspect ratio, maximum element count, required roles and prohibition of generated imagery. Semantic relationship cycles, invalid output dimensions and unavailable or unauthorized images block rendering. Approved invariants require explicit unlocking to change.

An edition requires new review when its intent, applicable intelligence, used source, semantic elements, field or output target changes. Unused source additions and unrelated platform revisions preserve unaffected editions. Private artifact exports require current artifact approval. JSON-LD can export a working composition with its explicit draft/review state and lossless native data.

## Persistence and infrastructure

`loomIntelligence` and `loomCompositions` extend the existing durable-record repository, workspace retry, ghost migration, account hydration and Firestore owner/verified-user rules. Compositions use explicit expected-change tokens; a refresh cannot silently authorize overwriting a newer account record. Working edits survive errors and can be exported for recovery.

The record repository composition root now defers adapter access until invocation, breaking the module initialization cycle while preserving the existing store implementations. Storage regression tests now use the actual supported local-first + explicit retry contract. The old tests expected an unimplemented Firestore chunk fallback and an unsupported `immediate` option; they now verify complete source preservation on failed uploads and actual two-device synchronization. No fabricated remote fallback is introduced. The lockfile is reconciled with the existing package manifest.

Canonical URNs add `loom_intelligence` in the Knowledge Ledger and `loom_composition` / `loom_edition` in the Edition Ledger. Private JSON-LD exports use schema.org and native JSON literals without declaring an unverified public namespace.

## Rollout and boundaries

Deploy updated Firestore rules with an account-sync rollout. Local tests and browser verification do not establish signed-in production Firestore readiness or live AI availability. Signed-in integration and rules deployment remain explicit rollout checks; no cloud credentials or production state are changed by this PR.

The initial renderer produces static visual editions and paginated text/image packets. It is a deterministic grammar resolver with editable semantics, rather than a drag-and-drop editor or animation engine. Relationships guide order, proximity and emphasis; advanced graph routing and custom grammar execution remain extensions. Datasets are rendered as declared source text, with no invented analysis. Source web links are not fetched automatically. Real performance learning, social publishing and advertising expenditure remain outside scope.

## Verification record

- `npm ci --ignore-scripts --no-audit --no-fund` succeeds with the reconciled lockfile; `npm run lint` and the production build pass.
- 48 focused tests pass, covering Phase I compiler behavior, composition compilation/rendering/export, historical edition snapshots, selective invalidation, constraints, regeneration and durable storage across devices.
- A broader suite run reported 743 passes and 39 failures. All 39 failure names also occur on the unchanged Phase I commit `1c1fd35`; that baseline reported 708 passes and 44 failures. Emulator-dependent tests remain unconfigured. The broad run preceded the final historical-edition regression test and UI corrections; the final focused suite, type check, build and browser checks cover the delivered changes.
- Production Chromium exercises both complete vertical slices, SVG/PNG/PDF/JSON-LD downloads, artifact approval, manifest attachment, selective layout/aesthetic/copy regeneration, stale export blocking, 390px mobile layout and reload recovery. The hosted Vercel analytics script is stubbed locally; copy regeneration uses a deterministic mocked service response. Live image/copy providers and authenticated production Firestore remain unverified.
