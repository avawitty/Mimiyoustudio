# Mimi::you — Living System Architecture

- **Repository**: `avawitty/mimiyoustudio` (private, canonical repository since 24 November 2026; branch `main`)
- **Document Version**: `v1.8` · **2 December 2026** *(Update 115; preserves application-source baseline `ab15eec` and reconciles the November 29 query/theme implementation with November 28–30 product decisions)*
- **Cross-Repository Authority**: `avawitty/mimiyoustudio` source code and test suites govern current implementation claims. `avawitty/mimiyou` is preserved as prior repository/code lineage; `avawitty/Nousmimi` (`v0.97`) remains historical product-context lineage only.
- **Evidence & Truth Vocabulary**:
  - `WORKSPACE-VERIFIED`: Observed in canonical `mimiyoustudio` workspace source and exercised by automated unit/integration/HTTP tests (and, where noted, headless browser smoke checks).
  - `SOURCE-OBSERVED`: Present in repository source files and inspected, not independently executed end-to-end against live services/hardware.
  - `SPEC-DESCRIBED`: Documented in repository specifications (`docs/specs/*`), not independently runtime-verified.
  - `PROPOSED` / `DEFERRED`: Architecture contract or feature backlog not yet implemented.
  - `PROD-UNVERIFIED`: Not yet deployed and verified on live Vercel (`www.mimi.you`), live Firebase (`mimiyou` / `memeindex`), or live Stripe webhooks.
  - `PR-REPORTED`: A merged pull-request description reports a local test/build result; not independently rerun in this maintenance pass.

> **Constitutional Rule**: Specification text is never proof of implementation, and local workspace test passes are never proof of live production deployment or live hardware behavior.

---

## CURRENT_SYSTEM_TRUTH — Release & Implementation Memory (29 November 2026)

Historical prior-repository `main` baseline (`avawitty/mimiyou`, commit `6db1a20`) included PR #6 (Mimi/Gemini key separation), PR #9 (Firebase gRPC remediation), PR #15 (site JSON-LD & sitemap), PR #17 (MIO sample quarantine & URL provenance), PR #19 (scoped Pocket Editorial Baton deployed on `www.mimi.you`), PR #23 (Sovereign implementation memory & `scripts/compile-sovereign-brief.mjs`), and durable account saves + Tailor axis-chip navigation (`durableRecords.ts`, `collectionPersistence.ts`, `tailorPersistence.ts`, `userStatePersistence.ts`, `workspaceRecords.ts`). This remains historical evidence, not the current repository head.

That prior-repository merge combined its historical lineage with distributed AI/Stripe guardrails (`aiAccessControl.ts`, `distributedAiUsageStore.ts`, `stripeCommerceService.ts`), Proof State / Public Aperture / Editorial Checkpoint (`Update 106`), Visual Treatments, PWA Pocket Edition, Onboarding Doll compromise, owner-partitioned MIO isolation, explicit `verified` / `url_derived` / `placeholder` URL provenance, and Soundcheck / Scribe hardening (`Update 105`).

See also: [generated Sovereign build brief](../architecture/sovereign-build-brief.md), [Sovereign handoff](../architecture/sovereign-handoff.jsonld), [Sovereign observations](../architecture/sovereign-observations.json), and [2026-11-21 handoff reconciliation](../reviews/2026-11-21-handoff-reconciliation.md).

**Current application-source baseline (29 November 2026):** private canonical repository `avawitty/mimiyoustudio`, branch `main`, was inspected at [application commit `ab15eec6be3f1c0df069853086965050f08e739d`](https://github.com/avawitty/Mimiyoustudio/commit/ab15eec6be3f1c0df069853086965050f08e739d), dated 29 November 2026 UTC. The living architecture specification has since been reconciled on `main` in a documentation-only commit. Its Vercel commit status is `success`; this is a commit check, not a live production smoke test. Since the 28 November `8f5251c` baseline, main adds: PR [#11](https://github.com/avawitty/Mimiyoustudio/pull/11) for explicit direct Resend mailing-list opt-in; PR [#12](https://github.com/avawitty/Mimiyoustudio/pull/12) for updated site/PWA icons; [`72f6a4d`](https://github.com/avawitty/Mimiyoustudio/commit/72f6a4de11e4d779a09fa654e5b58c4966ae852e) for an export/dependency cleanup; [`21e1816`](https://github.com/avawitty/Mimiyoustudio/commit/21e1816341e7e35b453158f9c1841b788f4bccfc) for Mimi Query Intelligence; and [`ab15eec`](https://github.com/avawitty/Mimiyoustudio/commit/ab15eec6be3f1c0df069853086965050f08e739d) for server-rendered editorial share cards, Sharp, and Vercel Analytics. The canonical architecture specification was v1.6 after Update 113; this documentation-only Update 114 reconciliation advances it to v1.7. The application-source baseline remains `ab15eec`; no application-source commit is added by this update.

The most important new product-level capability is **Mimi Query Intelligence**: a global Cmd+K query surface, a typed `MimiQuery` contract, deterministic local cross-chamber retrieval under Concordance permissions, addressable swatches, confirmation-gated actions, and selected-reference routing into Studio. Optional Gemini semantic enrichment receives the query, allowed chamber names and active palette—not private chamber records—and returns facets that enrich local retrieval rather than granting access.

The publication surface now has dynamic Open Graph/Twitter metadata and server-rendered PNGs from an approved cover through Public Aperture. Public editions use canonical `/z/:slug` links; unlisted editions use capability-token `/s/:token` links with `noindex, nofollow`; private editions do not receive edition-specific metadata or images. The renderer supports editorial portrait, editorial landscape and native-cover modes with versioned caching. Local integration test files exist but were not run in this maintenance pass.

**Dependency reconciliation supersedes the 28 November parity statement:** current `package.json` root dependencies do not match `package-lock.json`. The package manifest declares `@types/d3`, `d3`, `jspdf`, `sharp` and `@vercel/analytics`, while the current npm lockfile root omits those declarations and the corresponding package nodes. `pdfExportEngine.ts` still imports `jspdf`; `src/main.tsx` imports and renders `<Analytics />`. The current `bun.lock` contains the new Sharp/Analytics entries, but the repository README still describes npm as the package manager and no canonical manager switch is established here. Do not claim `npm ci` parity from the Vercel success check; `npm ci`, install, lint, build and tests were not run in this pass.

PR #11 adds a separate, optional direct email opt-in using server-side Resend Contacts plus Firestore REST-backed consent and rate-limit records. It is not Firebase account verification, does not import existing users, and does not send a welcome/marketing email. Live Resend contact creation and live Firestore behavior remain unverified. PR #12 updates favicon, app and PWA icon assets.

The product-thesis review is recorded as an **audit frame**, not a new implementation claim: map the original 'Taste Graph for Culture' thesis across Capture, Map, Generate, Discover and Evolve. Existing chambers cover each domain, and Mimi Query materially strengthens Discover, but a compounding Taste Graph/data moat is not proven until owner-scoped durable relationships, source provenance, creator approval, temporal history, and observable retrieval/reuse feedback are verified together.

The repository README declares React/Vite, Node 24, npm, Firebase Auth/Firestore, Gemini and Vercel as the application stack. Source-observed features below are not thereby certified on live Vercel, Firebase, Stripe, Resend, Cloudflare or Gemini accounts. No application code, provider configuration, billing state or production deployment was changed in this documentation reconciliation.

The repository README declares React/Vite, Node 24, npm, Firebase Auth/Firestore, Gemini and Vercel as the application stack. Source-observed features below are not thereby certified on live Vercel, Firebase, Stripe, Cloudflare or Gemini accounts.

---

## 1. Canonical Product Loop & Core Invariants

$$\text{COLLECT} \rightarrow \text{READ} \rightarrow \text{PROPOSE} \rightarrow \text{APPROVE} \rightarrow \text{APPLY} \rightarrow \text{COMPOSE} \rightarrow \text{REVIEW} \rightarrow \text{SAVE} \rightarrow \text{CIRCULATE}$$

1. **`available` $\neq$ `attached` $\neq$ `authorized` $\neq$ `used`**: An artifact in Pocket, Wardrobe, Taste Graph, or Scry never enters generation or publication without explicit creator selection; explicit exclusion always overrides inherited defaults.
2. **Blank-Account Isolation (`D-04`, `D-05`, `D100.3`)**: Blank or newly created accounts start with zero seeded personal specimens, zero auto-approved taste memories (`mimiIntelligenceService.ts`), and zero demo fixture leakage into AI retrieval.
3. **Reference Provenance Honesty (`D-07`)**: `referenceResolver.ts` separates `verified` remote metadata, `url_derived` heuristics (`derived_url_slug`, `extension_inferred`), and `placeholder` records—never substituting stock photography or claiming unverified remote metadata.
4. **Proof State Separation (`Update 106`)**: Local archival (`saved_local`) never impersonates durable multi-device cloud persistence (`saved_cloud`), and anchoring a Tailor proof (`P/0X`, `approvalState: 'proposed'`) never silently approves it for Studio generation.
5. **Public Aperture Boundary (`Update 106`)**: Public `/z/:slug` editions and `?embed=true` readers render strict allowlist projections (`PublicZineProjection`), stripping private Pocket references, Tailor directives, private annotations, provider config, and owner PII.
6. **Audio Capture & Transcript Provenance (`Update 105`)**: One single-owner audio session lock (`globalAudioSession`) coordinates recording surfaces, strictly separates `app_media_recorder` from `os_dictation`, cleans up `MediaStream` tracks/timers on stop/cancel/retake/unmount, suppresses duplicate interim dictation callbacks, preserves `rawModelTranscript` vs. creator edits, and never fabricates speech transcripts when `/api/gemini/transcribe` is unavailable.
7. **Scoped Checkpoints & Independent Release Gates (`D104.5`, `Update 106`)**: Generation, publication, and subscription checkout pass through isolated Editorial Checkpoints; Vercel app deploys, Firebase `memeindex` rules/indexes deploys, and Stripe live pricing/webhooks remain separate controlled release gates.

**Implementation status note:** These are required system invariants, not a claim that every edge case is closed. Update 113 records the remaining guest legacy-MIO migration and synthetic Idiolect-default gaps.

---

## 2. System Data Relationships

```
                          +-----------------------------------+
                          |   Identity & Auth (UserContext)   |
                          |  uid / emailVerified / Guest Mode |
                          +-----------------+-----------------+
                                            |
        +-----------------------------------+-----------------------------------+
        v                                   v                                   v
+-------+-------------------+   +-----------+---------------+   +---------------+-----------+
| MIO Archive               |   | Tailor Proof State        |   | Soundcheck / Scribe       |
| mimiIntelligenceService   |   | proofState.ts             |   | audioSessionController.ts |
| - Keyed by ownerId        |   | - saveState:              |   | - Single global lock      |
| - Zero blank-acct seed    |   |   saved_local/saved_cloud |   | - app_media_recorder vs   |
| - Demo quarantine         |   | - proofState:             |   |   os_dictation            |
| - pending -> approved/del |   |   draft -> anchored P/0X  |   | - ScribeTranscriptProv.   |
+-------+-------------------+   |   -> approved P/0X        |   |   raw vs creatorEdited    |
        |                       +-----------+---------------+   +---------------+-----------+
        | (approved only)                   | (approved P/0X only)              | (consentToScribe)
        +-----------------------------------+-----------------------------------+
                                            |
                                            v
                    +-----------------------+-----------------------+
                    |       InputStudio & TreatmentCompiler         |
                    |  - Attached media + ReferenceResolver items   |
                    |    (verified | url_derived | placeholder)     |
                    |  - Visual TreatmentRecipe -> Candidate Plate  |
                    +-----------------------+-----------------------+
                                            |
                                            v
                    +-----------------------+-----------------------+
                    |       Editorial Checkpoint & Auth Gateway     |
                    |  editorialCheckpoint.ts / aiAccessControl.ts  |
                    |  - Action-scoped preflight:                   |
                    |    generate | publish | subscribe             |
                    |  - Distributed quota ledger (mimiyou/memeindex)|
                    |  - Gemini / Zine / Image / Transcribe routes  |
                    +-----------------------+-----------------------+
                                            |
                  +-------------------------+-------------------------+
                  v                                                   v
+-----------------+-----------------+             +-------------------+-------------------+
| IssuePersistence (Private Draft)  |             | Public Aperture (Export / Proscenium) |
| - zinePersistence.ts (isPublic:F) | ----------> | - publicAperture.ts + /api/publications |
| - localArchive.ts (browser vault) |  explicit   | - Allowlist projection + ?embed=true  |
| - sonicSignatureService (audio)   |  publish    | - Strips private Pocket/Tailor/PII    |
+-----------------------------------+             +---------------------------------------+
```

Key relational invariants across entities:
- **Owner Scoping**: `MimiIntelligenceObject`, `SourceInput`, and `MioAuditEntry` carry `ownerId`; demo specimens carry `isDemoSample: true` and live outside canonical storage (`getDemoPreviewObjects()`).
- **Proof Immutability**: Editing an `anchored` or `approved` Tailor plate forks a new `draft` revision rather than mutating the approved plate ID/version.
- **Reference Lineage**: `ReferenceMediaItem` binds `provenanceKind` (`'verified' | 'url_derived' | 'placeholder'`), `metadataStatus`, `thumbnailStatus`, and `verifiedRemote: boolean` from intake (`referenceResolver.ts`) through archive rehydration (`localArchive.ts`) into Studio prompts.
- **Scribe Lineage**: `StudioMediaItem.scribeProvenance` records `captureOrigin` (`app_media_recorder | os_dictation`), `transcriptionMode` (`verbatim | editorial`), `transcriptionStatus` (`untranscribed | verified_model | creator_edited | os_dictation | failed`), `rawModelTranscript`, `creatorEdited`, `consentToScribe`, and `retainAudioAsset`.
- **Billing & Quota Separation**: `commercialCatalog.ts` defines current offers including The Corps (`$5/month`, `$47/year`), Atelier (`$14/month`, `$133/year`), Patron (`$38/month`, `$360/year`), and Spotlight; `billingCatalog.ts` (`BILLING_CATALOG_ROLE = 'legacy_grandfathered_lookup_only'`) serves webhook reconciliation for historical subscribers only. Server-side entitlements are checked by `aiAccessControl.ts` and `distributedAiUsageStore.ts`.
- **Destination Relationship Separation (`Update 112`)**: `DestinationRelationRecord` is an owner-scoped relationship to a canonical object, not a duplicate source object. Pocket and Open Desk memberships are independent; removal is non-destructive. Open Desk records compile into Studio `UniversalReference` / `ReferenceBinding` entries with source version and publication-permission metadata.
- **Handoff & Draft Separation (`Update 112`)**: Pocket handoffs carry a concrete source object and owner to Darkroom, Taste Graph, or Tailor; receiving components validate the owner. Scribe saves an inspectable draft; Compose opens the Editorial Checkpoint and is the generation boundary.
- **Wardrobe Seed Authority (`Update 112`)**: A versioned, owner-scoped migration replaces only fingerprint-matched untouched legacy demo garments, preserves modified and user-authored items, and seeds Thimble references as considering with zero invented ownership, price, wear history or verified receipt. The @ index reads the account's actual Wardrobe collection rather than a static demo list.
- **Provider Routing Separation (`Update 112`)**: Cloudflare Flux is only an optional text-to-image route for eligible managed free-tier requests without visual references or high-resolution requirements; native visual-reference translation remains on the Gemini path. Lyria 3 is output-audio generation and remains separate from Soundcheck/Scribe input capture.

---

## 3. Verified Module Inventory & Actual Code Paths

The original inventory was verified on **20 November 2026** and this table is reconciled against canonical `main` commit `ab15eec` on **29 November 2026**. `SOURCE-OBSERVED` denotes source inspection; test files listed below were not executed during this maintenance pass.

### 3.1 Presentation Layer & Chambers (`src/components/`)
| Chamber / Role | Verified Workspace Paths |
| :--- | :--- |
| **Root Shell, Navigation & Global Query** | `src/App.tsx`, `src/components/NavigationMenu.tsx`, `src/components/MimiQueryModal.tsx` (global Cmd+K command/query surface), `src/components/FolioHeader.tsx`, `src/components/RibbonIndex.tsx`, `src/components/DevicePreviewToggle.tsx`, `src/components/ElevatorLoader.tsx` |
| **Studio / Worktable** | `src/components/InputStudio.tsx`, `src/components/StudioCommandBar.tsx`, `src/components/StudioContextPanel.tsx`, `src/components/StudioInstrumentDrawer.tsx`, `src/components/StudioReferenceTray.tsx`, `src/components/WorkbenchFold.tsx`, `src/components/UniversalAttachmentDrawer.tsx` |
| **Tailor (Identity & Taste Calibration)** | `src/components/TailorChamber.tsx`, `src/components/SonicSignatureTailorControl.tsx`, `src/components/StructuredPlateEditorModal.tsx`, `src/components/PlateNavigator.tsx`, `src/components/AnchorsDrawer.tsx` |
| **Audio / Soundcheck / Scribe** | `src/components/AudioSessionController.tsx`, `src/components/VoiceRecorderModal.tsx`, `src/components/VoiceMemoPlayer.tsx`, `src/components/SonicDecouplingPlayer.tsx`, `src/components/SonicColophonBar.tsx` |
| **Taste Graph, MIO & Aesthetic Dossier** | `src/components/TasteGraphChamber.tsx`, `src/components/AestheticDossier.tsx`, `src/components/MioApprovalGatewayModal.tsx`, `src/components/MioProvenanceTracerModal.tsx`, `src/components/ObjectDossierDrawer.tsx`, `src/components/CelestialCalibrationPlate.tsx` |
| **Scry & Analysis Plates** | `src/components/ScryChamber.tsx`, `src/components/AnalysisDisplay.tsx`, `src/components/CulturalAtlasView.tsx`, `src/components/BiosemioticsPlateComponent.tsx`, `src/components/SemioticTouchpointsPlate.tsx`, `src/components/MirrorSpecimenPlateComponent.tsx`, `src/components/ScreenwriteEditorModal.tsx`, `src/components/CoverCompositeMonograph.tsx`, `src/components/DailyTransmission.tsx` |
| **Darkroom & Visual Treatments** | `src/components/DarkroomView.tsx`, `src/components/TreatmentExtractorPanel.tsx`, `src/components/TreatmentCabinetPanel.tsx`, `src/components/TreatmentBatchPanel.tsx`, `src/components/VisualTreatmentsDrawer.tsx`, `src/components/Visualizer.tsx` |
| **Pocket, Shelf, Archive & Wardrobe** | `src/components/Pocket.tsx`, `src/components/PocketReferencePicker.tsx`, `src/components/PocketEditionInstallStrip.tsx`, `src/components/Shelf.tsx`, `src/components/ArchiveView.tsx`, `src/components/ArchiveVaultPanel.tsx`, `src/components/ArtifactBoxDrawer.tsx`, `src/components/MediaManagerDrawer.tsx`, `src/components/WardrobeChamber.tsx`, `src/components/ContinuumDrawer.tsx`, `src/components/MotionBriefDrawer.tsx` |
| **Obsidian Mirror, Shadow Memory & Focus** | `src/components/ObsidianMirror.tsx`, `src/components/ObsidianMuseFlipToolbar.tsx`, `src/components/ShadowMemoryView.tsx`, `src/components/FocusPomodoroTimer.tsx`, `src/components/FormatFluidPlate.tsx`, `src/components/InlineStickyNoteCard.tsx`, `src/components/InlineStickyNoteComposer.tsx`, `src/components/InlineStickyTray.tsx`, `src/components/AnnotationMargin.tsx`, `src/components/FloatingSelectionPin.tsx`, `src/components/EvidenceDrawer.tsx` |
| **Wardrobe Curatorial Seed & Proscenium Bridge** | `src/components/WardrobeChamber.tsx`, `src/utils/wardrobeCuratorialSeed.ts`, `src/utils/wardrobeProsceniumBridge.ts`, `src/hooks/useRecordCollection.ts`, `tests/wardrobe-curatorial-seed.test.ts` |
| **The Edit, Proscenium, Clique & Salon** | `src/components/TheEditChamber.tsx`, `src/components/SourceRegistryModal.tsx`, `src/components/EmbedPreviewModal.tsx`, `src/components/PublicEmbedCard.tsx`, `src/components/ProsceniumView.tsx`, `src/components/CuratorialSalon.tsx`, `src/components/CliqueRadar.tsx`, `src/components/DigestComposer.tsx`, `src/components/EditorialCard.tsx`, `src/components/CuratorNote.tsx` |
| **Export, Reader & Public Aperture** | `src/components/ExportChamber.tsx`, `src/components/ExportDistributionPanels.tsx`, `src/components/PublishedZineReader.tsx`, `src/components/PublicEmbedCard.tsx`, `src/components/StandaloneEmbedView.tsx`, `src/components/EmbedPreviewModal.tsx`, `src/components/ShareSheet.tsx`, `src/components/ZineCard.tsx`, `src/components/ZineExportModal.tsx`, `src/components/ZineLayoutEditor.tsx`, `src/components/ZineSignalModal.tsx`, `src/components/PressProofLightbox.tsx`, `src/components/PublicationCard.tsx`, `src/components/CirculateModal.tsx` |
| **Cross-Chamber Destinations, Reference Retrieval & Query** | `src/components/DestinationControls.tsx`, `src/components/PocketReferencePicker.tsx`, `src/components/MimiQueryModal.tsx`, `src/services/mimiQueryEngine.ts`, `src/types/mimiQuery.ts`, `src/components/FormatFluidPlate.tsx`, `src/components/Visualizer.tsx`, plus integrations in Pocket, Open Desk, Tailor, Wardrobe, The Edit, Scry, Taste Graph, Aesthetic Dossier, Darkroom and Studio |
| **Onboarding, Identity, Governance & Billing UI** | `src/components/OnboardingModal.tsx`, `src/components/FirstVisitInvitationModal.tsx`, `src/components/AddToHomeScreenModal.tsx`, `src/components/BioFragmentMergeModal.tsx`, `src/components/IdentityShareModal.tsx`, `src/components/UserProfileView.tsx`, `src/components/ColophonChamber.tsx`, `src/components/FieldGuideModal.tsx`, `src/components/SystemManualModal.tsx`, `src/components/EditorialCheckpointModal.tsx`, `src/components/ContextReceiptModal.tsx`, `src/components/MembershipUpgradeModal.tsx`, `src/components/StripeSubscriptionModal.tsx`, `src/components/SovereignBenefitsDisplay.tsx`, `src/components/SovereignEscapeModal.tsx`, `src/components/UsageInsightsDashboard.tsx`, `src/components/MimiWordmark.tsx` |

### 3.2 Hooks & Domain Utilities (`src/hooks/`, `src/utils/`)
- **Hooks (`src/hooks/`)**: `useRecorder.ts`, `useAutoSave.ts`, `usePWAInstall.ts`.
- **Audio & Media Contracts**: `src/utils/audioSessionController.ts`, `src/utils/attachmentLogic.ts`, `src/utils/mediaCapabilityContract.ts`, `src/utils/soundscapeEngine.ts`, `src/utils/haptics.ts`.
- **Editorial Contracts & Governance**: `src/utils/chamberContract.ts`, `src/utils/proofState.ts`, `src/utils/publicAperture.ts`, `src/utils/editorialCheckpoint.ts`, `src/utils/livingConstitutionAndPalimpsest.ts`, `src/utils/canonPack.ts`, `src/utils/circulationVisibility.ts`, `src/utils/firstVisitInvitation.ts`, `src/utils/onboardingIdentityCompromise.ts`, `src/utils/pocketEditionPwa.ts`.
- **Studio, Plates, References & Export**: `src/utils/studioSessionCompiler.ts`, `src/utils/studioSubmissionCompiler.ts`, `src/utils/studioInstrumentRegistry.ts`, `src/utils/referenceCompiler.ts`, `src/utils/treatmentCompiler.ts`, `src/utils/plateIntelligence.ts`, `src/utils/editorialIntelligence.ts`, `src/utils/editIntelligenceDesk.ts`, `src/utils/zineLogic.ts`, `src/utils/zinePersistence.ts`, `src/utils/zineResearchIntelligence.ts`, `src/utils/zineShare.ts`, `src/utils/exportRenderer.ts`, `src/utils/pdfExportEngine.ts`, `src/utils/pngExportEngine.ts`, `src/utils/editorialShareCard.ts`, `src/utils/exportUtils.ts`, `src/utils/contactSheetPresets.ts`.
- **Cross-Chamber Destination & Handoff Contracts**: `src/utils/destinationRegistry.ts` (canonical Pocket/Open Desk relations, owner scope, local-first registry and worktable hydration), `src/utils/interiorContinuity.ts` (`PocketObjectHandoff`, source truth descriptors, owner validation and target routing).
- **Wardrobe Migration, Provenance & Exhibition**: `src/utils/wardrobeCuratorialSeed.ts` (versioned fingerprint migration, five canonical Thimble seed records, 18-column CSV parser and image/rights metadata), `src/utils/wardrobeProsceniumBridge.ts` (truthful Wardrobe-to-Proscenium edition compiler), `src/utils/referenceCompiler.ts` (account-local Wardrobe index), `src/utils/wardrobeIntelligence.ts`.
- **Domain Telemetry, Celestial, Wardrobe & UI Calibration**: `src/utils/scryTelemetryAndVectors.ts`, `src/utils/wardrobeIntelligence.ts`, `src/utils/wardrobeDefaults.ts`, `src/utils/omniLoopDefaults.ts`, `src/utils/celestialAuthorization.ts`, `src/utils/celestialEphemeris.ts`, `src/utils/celestialLogic.ts`, `src/utils/celestialProvider.ts`, `src/utils/refractionLogic.test.ts`, `src/utils/starTagLedger.ts`, `src/utils/identityManifests.ts`, `src/utils/sovereignApiVault.ts`, `src/utils/pomodoroTimer.ts`, `src/utils/browserDetection.ts`, `src/utils/editorialFrequency.ts`, `src/utils/motifPulseOct27.ts`, `src/utils/elevatorOptical.test.ts`, `src/utils/contrastCheck.test.ts`.

### 3.3 Core Services & Types (`src/services/`, `src/types/`)
- **Core Intelligence, Query & Provenance**: `src/services/mimiIntelligenceService.ts`, `src/services/mimiQueryEngine.ts`, `src/types/mimiQuery.ts`, `src/services/referenceResolver.ts`, `src/services/idiolectService.ts`, `src/services/biosemiotics.ts`, `src/services/characterPipeline.ts`, `src/services/geminiService.ts`, `src/services/controlledOverflow.ts`.
- **Storage, Sonic, Social, Sharing & Mailing List**: `src/services/localArchive.ts`, `src/services/idbVault.ts`, `src/services/publication.ts`, `src/services/editorialShareRenderer.ts` (Sharp-based approved-cover share-card renderer), `src/services/mailingList.ts` and `src/services/mailingListClient.ts` (Resend Contacts with Firestore-backed consent/rate-limit records), `src/services/workspaceRecords.ts` (filters internal destination/migration markers from user draft lists), `src/services/collectionPersistence.ts` (Wardrobe-to-Edit ownership-aware bridge), `src/services/sonicSignatureService.ts` (Lyria 3 default clip model and per-edition sonic settings), `src/services/friendSystem.ts`.
- **Auth, Security & Commerce**: `src/services/firebase.ts`, `src/services/firebaseConfig.ts`, `src/services/firestoreV2AuthPoC.ts`, `src/services/aiAccessControl.ts`, `src/services/distributedAiUsageStore.ts`, `src/services/stripeCommerceService.ts`, `src/services/commerceClient.ts`, `src/services/billingCatalog.ts` *(legacy grandfathered lookup only)*, `src/data/commercialCatalog.ts`.
- **Shared Contracts**: `src/types.ts`, `src/types/mimiIntelligence.ts`, `src/types/mimiQuery.ts`, `src/types/sonicSignature.ts`.

### 3.4 Backend & API Routes (`server.ts`, `api/server.ts`)
- **Health & Access/Admin**: `GET /api/health`, `GET /api/ai/access-status`, `GET/POST /api/admin/ai-controls`.
- **Query Interpretation (Text-only Semantic Enrichment)**: `POST /api/query/interpret` (Gemini receives bounded query text, allowed chamber labels and active palette; local Concordance remains the retrieval/permission authority; private chamber contents are not sent).
- **Mailing List (Explicit Direct Opt-in)**: `POST /api/mailing-list/subscribe` plus legacy confirmation-link compatibility routes; Resend API credentials remain server-only and Firestore consent/rate-limit persistence must succeed before provider contact.
- **Gemini & Media Execution (Guarded)**: `POST /api/gemini/zine`, `/api/gemini/enrich-specialized-plates`, `/api/gemini/transcribe` *(fails honestly with `503` when unconfigured; zero fabricated transcripts)*, `/api/gemini/fast-spark`, `/api/gemini/tailor-commencer`, `/api/gemini/brand-dossier`, `/api/scrape/opengraph`, `/api/gemini/task-intelligence`, `/api/gemini/analyze-media`, `/api/gemini/sonic-decouple`, `/api/gemini/idiolect-synthesize`, `/api/gemini/generate-image`, `/api/gemini/edit-image`, `/api/character/generate-base-doll`, `/api/character/generate-code-doll`, `/api/gemini/generate-video`, `/api/gemini/tts`, `/api/gemini/music`, `/api/gemini/chat`, `/api/gemini/season-report`, `/api/gemini/omen`, `/api/gemini/taste-manifesto`, `/api/gemini/clinical-audit`, `/api/gemini/scry-discover`, `/api/gemini/embeddings`, `/api/gemini/darkroom-read`, `/api/gemini/treatment-coherence`, `/api/gemini/mirror-reading`, `/api/edit/generate`, `/api/zines/:zineId/plates/:plateId/regenerate-text`, `/api/zines/:zineId/plates/:plateId/regenerate-image`.
- **Publishing, Dynamic Share Cards, Embeds, Celestial & Commerce**: `GET /api/publications/:slugOrToken/share-meta`, `GET /api/publications/:slugOrToken/og-image` (approved-cover PNG generation; Public Aperture allowlist; public slug vs unlisted capability token), `POST /api/edit/publish`, `GET /api/embed/:token`, `GET /api/specimens/search`, `POST /api/celestial/calibrate`, `POST /api/publications/publish`, `GET /api/publications/:slugOrToken`, `GET /api/stripe/config-status`, `GET /api/stripe/admin-diagnostics`, `POST /api/stripe/create-checkout-session`, `POST /api/stripe/create-portal-session`, `GET /api/stripe/verify-session`, `GET /api/commerce/me`, `POST /api/commerce/placements/:placementId/submit`, `POST /api/commerce/placements/:placementId/transition`, `POST /api/commerce/mimi-keys`, `POST /api/commerce/mimi-keys/:keyId/revoke`.

**Media-provider routing observed at `server.ts` / `aiAccessControl.ts`:** `/api/gemini/generate-image` uses tier-aware Gemini image models. If Cloudflare credentials are configured, a managed free-tier text-only request with no references and no 2K/4K/Studio-quality requirement may use `cloudflare/flux-1-schnell` first; failures fall back to Gemini. Cloudflare is excluded when visual references are attached or BYOK is active. The pricing ledger currently records Flux at zero per-image micros, which is not independent proof of zero provider/account cost. `/api/gemini/music` streams `lyria-3-clip-preview` for clips and `lyria-3-pro-preview` for full-length mode; the managed minimum tier is Atelier, with personal BYOK allowed by policy.

### 3.5 Verification Suites (`src/**/*.test.ts`, `tests/*.test.ts`)
- **Unit Suites (`src/`)**: `mimiIntelligenceService.test.ts`, `referenceResolver.test.ts`, `audioSessionController.test.ts`, `idiolectService.test.ts`, `geminiService.test.ts`, `geminiApiKey.test.ts`, `annotations.test.ts`, `controlledOverflow.test.ts`, `firebaseConfig.test.ts`, `idbVault.test.ts`, `storagePreservation.test.ts`, `studioPaletteSync.test.ts`, plus domain utility tests (`mimiQueryEngine.test.ts`, `editorialShareCard`, `exportRenderer`, `actsCarouselMedia`, `attachmentLogic`, `browserDetection`, `canonPack`, `celestialAuthorization`, `celestialEphemeris`, `chamberContract`, `chromaticAndEditorialCase`, `circulationVisibility`, `contrastCheck`, `editIntelligenceDesk`, `editorialCorrectness`, `editorialIntelligence`, `elevatorOptical`, `exportRenderer`, `firstVisitInvitation`, `foundationalZines`, `generationConfig`, `identityAndDarkroom`, `livingConstitutionAndPalimpsest`, `mediaCapabilityContract`, `motifPulseOct27`, `note04_studio`, `plateIntelligence`, `pomodoroTimer`, `refractionLogic`, `scryAndSovereignVault`, `starTagLedger`, `studioSessionCompiler`, `treatmentCompiler`, `wardrobeIntelligence`, `worktableAudit`, `zineLogic`, `zineNote03`, `zinePersistence`, `zineShare`).
- **Integration & Contract Suites (`tests/`)**: `editorial-share-cards.test.ts` (2 integration cases present; not rerun), `mailing-list.test.ts`, `mailing-list-signup.test.ts`, `wardrobe-curatorial-seed.test.ts` (7 test cases present), `universal-destinations.test.ts` (5 test cases present), `object-aware-pocket-handoffs.test.ts` (6), `studio-composer-refinement.test.ts` (6), `vertical-slice-i-continuity.test.ts` (6), `free-tier-model-routing.test.ts` (2), `ai-access-and-billing-security.test.ts`, `distributed-commerce-and-cancellation.test.ts`, `firestore-v2-auth-poc.test.ts`, `firestore-v2-rules.emulator.test.ts`, `folio-navigation-and-edit.test.ts`, `motif-pulse-nov17.test.ts`, `multi-instance-distributed-ai-guardrails.test.ts`, `onboarding-and-doll-compromise.test.ts`, `post-correction-intelligence-validation.test.ts`, `proof-aperture-checkpoint.test.ts`, `publication-routes.test.ts`, `server.test.ts`, `stripe-commerce-architecture.test.ts`, `studio-multimodal-lenses-treatments.test.ts`, `zine-intelligence-reference-correction.test.ts`.

---

## 4. Implementation Status vs. Unresolved Gaps

| Subsystem / Deliverable | Primary Source & Tests | Current Status | Remaining Unresolved Gaps |
| :--- | :--- | :--- | :--- |
| **Blank-Account MIO Isolation (`D-04`, `D-05`, `D100.3`)** | `mimiIntelligenceService.ts` + `.test.ts`, `localArchive.ts` (`getLocalLinguisticSignature`), `MioApprovalGatewayModal.tsx`, `TasteGraphChamber.tsx` | `SOURCE-OBSERVED` *(constructor fix present; whole-account blank/guest isolation remains PARTIAL)* | `seedDefaults()` is absent and MIO storage is owner-keyed, but legacy v1 global records are migrated into `DEFAULT_OWNER_ID = ghost_user` after only exact untouched fixtures are quarantined. The legacy-record test preserves creator edits in that default scope; it does not prove a new guest is entitled to inherit them. Separately, `getLocalLinguisticSignature(uid)` still creates and persists `generateDefaultLinguisticSignature(uid)` when no record exists. Add explicit ghost/guest + legacy migration tests and return an empty/uncalibrated state until a consented corpus exists. Cloud sync remains unverified. |
| **Reference Resolver Provenance (`D-07`)** | `referenceResolver.ts` + `.test.ts`, `types.ts`, `localArchive.ts` | `SOURCE-OBSERVED` *(truth labels and focused tests present; not rerun)* | URL slugs are `url_derived`, direct image extensions are `extension_inferred`, and uninformative URLs are `placeholder_fallback`; unverified records have no stock thumbnail and `verifiedRemote: false`. The resolver does not fetch remote bytes or verify MIME. `buildVerifiedReferenceItem` is a trust boundary: only a trusted caller with actual fetched metadata may invoke it. Inspect all callsites and keep `/api/scrape/opengraph` as the actual remote metadata path. |
| **Soundcheck / Scribe Hardening (`Update 105`)** | `audioSessionController.ts` + `.test.ts`, `AudioSessionController.tsx`, `VoiceRecorderModal.tsx`, `useRecorder.ts`, `InputStudio.tsx`, `geminiService.ts`, `server.ts` (`/api/gemini/transcribe`) | `WORKSPACE-VERIFIED` (code & HTTP/controller tests) | Physical hardware microphone contention across Safari/iOS/Android browsers and real-device Gemini audio transcription still require live hardware/deployed verification. |
| **Proof State (`Update 106`)** | `proofState.ts`, `TailorChamber.tsx`, `InputStudio.tsx`, `ContextReceiptModal.tsx`, `tests/proof-aperture-checkpoint.test.ts` | `WORKSPACE-VERIFIED` | Multi-device cloud synchronization for proof revisions (`saved_cloud`) unverified in live `memeindex`. |
| **Public Aperture (`Update 106`)** | `publicAperture.ts`, `server.ts`, `PublishedZineReader.tsx`, `ExportDistributionPanels.tsx`, `tests/proof-aperture-checkpoint.test.ts` | `WORKSPACE-VERIFIED` | Live CDN/Vercel iframe CSP header & external embed host behavior (`PROD-UNVERIFIED`). |
| **Editorial Checkpoint (`Update 106`)** | `editorialCheckpoint.ts`, `EditorialCheckpointModal.tsx`, `InputStudio.tsx`, `ExportChamber.tsx`, `MembershipUpgradeModal.tsx` | `WORKSPACE-VERIFIED` | Production ledger durability and live Stripe confirmation flow (`PROD-UNVERIFIED`). |
| **Linguistic Signature / Idiolect (`Update 100`)** | `idiolectService.ts` + `.test.ts`, `localArchive.ts` (`getLocalLinguisticSignature`) | `SOURCE-OBSERVED` *(partial gap)* | Current `localArchive.ts:getLocalLinguisticSignature(uid)` still returns and persists `generateDefaultLinguisticSignature(uid)` when local storage is empty. Studio and Aesthetic Dossier consume this getter. Replace the synthetic default with an explicit empty/uncalibrated state; passive Scribe embedding sync remains `PROPOSED`. |
| **Visual Treatments (`Update 103`)** | `treatmentCompiler.ts`, `TreatmentExtractorPanel.tsx`, `TreatmentCabinetPanel.tsx`, `tests/motif-pulse-nov17.test.ts` | `WORKSPACE-VERIFIED` | Durable cloud object storage for raw treatment originals and generated candidates `PROD-UNVERIFIED`. |
| **Sonic Signature (`Update 102`)** | `sonicSignatureService.ts`, `SonicSignatureTailorControl.tsx` | `SOURCE-OBSERVED` | Persists generated audio data URLs in browser `localStorage`; `allowRefraction` is not yet enforced server-side against recipient derivation endpoints. |
| **Auth AI Gateway, Quotas & Stripe (`Update 104`)** | `aiAccessControl.ts`, `distributedAiUsageStore.ts`, `stripeCommerceService.ts`, `commercialCatalog.ts`, `billingCatalog.ts`, `firestore.rules` | `WORKSPACE-VERIFIED` (local/mocked tests) | Canonical main is now `8f5251c`; run `firestore-v2-rules.emulator.test.ts` against the emulator and deploy `firestore.rules` + `firestore.indexes.json` to the intended live `mimiyou`/`memeindex` only after review. Live Stripe price IDs, webhook activation, and entitlement settlement remain `PROD-UNVERIFIED`; do not infer activation from catalog presence. |
| **Wardrobe Curatorial Seed & Proscenium Bridge (`Update 112`)** | `wardrobeCuratorialSeed.ts`, `WardrobeChamber.tsx`, `wardrobeProsceniumBridge.ts`, `referenceCompiler.ts`, `collectionPersistence.ts`, `tests/wardrobe-curatorial-seed.test.ts` | `SOURCE-OBSERVED` (7 test cases present; not rerun) | Versioned migration replaces only untouched fingerprint-matched legacy demo records and preserves modified/user-authored records. Five Thimble seeds begin with zero wears/prices and unverified receipts; four have local reference photos and RÓHE remains pending-photo. Verify seed migration on real multi-device accounts, image rights, and local-stage versus published Proscenium state. The bridge catches any publication error and stages locally; the caller must visibly distinguish the returned mode. |
| **Canonical Destination Registry & Controls (`Update 112`)** | `destinationRegistry.ts`, `DestinationControls.tsx`, `PocketReferencePicker.tsx`, `tests/universal-destinations.test.ts` | `SOURCE-OBSERVED` (5 test cases present; not rerun) | LocalStorage is written synchronously and cloud persistence is asynchronous through `workspaceRecords.save`; failures are swallowed and no durable-save receipt is surfaced. `publicationAuthorized` currently falls back to `visibility === 'public'` when omitted; separate visibility from explicit publication approval. Test stale-version/conflict handling and authenticated/guest isolation. |
| **Pocket Object Handoff (`Update 112`)** | `interiorContinuity.ts`, `Pocket.tsx`, `ArchiveView.tsx`, `App.tsx`, `DarkroomView.tsx`, `tests/object-aware-pocket-handoffs.test.ts` | `SOURCE-OBSERVED` (6 test cases present; not rerun) | Owner checks and non-fabricated media labels are present; still verify cross-account behavior in a running session, stale/deleted source handling, and downstream authorization before generation or publication. |
| **Studio Scribe → Compose (`Update 112`)** | `InputStudio.tsx`, `ColophonChamber.tsx`, `colophonData.ts`, `editorialCheckpoint.ts`, `tests/studio-composer-refinement.test.ts` | `SOURCE-OBSERVED` (6 test cases present; not rerun) | Scribe draft inspection is distinct from Compose/checkpoint generation. Verify real draft persistence/recovery and provider execution. Lyria 402 fallback currently returns a fixed silent WAV while labeling it as a local fallback synthesizer; replace with an honest unavailable state. |
| **Edit Embed Archetypes (`Update 112`)** | `editIntelligenceDesk.ts`, `TheEditChamber.tsx`, `EmbedPreviewModal.tsx`, `PublicEmbedCard.tsx`, `editIntelligenceDesk.test.ts` | `SOURCE-OBSERVED` (7 test cases present; not rerun) | Six archetypes and single-item/full-edit preview scope are present. Hosted Edit publication remains fail-closed until durable owner-authorized source grants and revocation exist; archetype inference is not verification of product facts or rights. |
| **Cloudflare Workers AI & Tiered Image Routing (`Update 112`)** | `server.ts`, `aiAccessControl.ts`, `.env.example`, `tests/free-tier-model-routing.test.ts` | `SOURCE-OBSERVED` (routing tests present; configured Cloudflare HTTP path not tested) | Flux is optional and excluded for reference-conditioned/high-resolution/BYOK runs. Validate provider success/failure, quota accounting, cost ledger accuracy, output durability and error/fallback receipts. |
| **Lyria 3 Sonic Output (`Update 112`)** | `sonicSignatureService.ts`, `geminiService.ts`, `server.ts`, `aiAccessControl.ts` | `SOURCE-OBSERVED` | Clip/full model selection and Atelier managed-tier policy are present. Generated audio data URLs remain local-state oriented; 402 silent placeholder must not be represented as generated music. Distinct from input capture/transcription. |
| **Dependency & Deployment Continuity (`PR #7`, `PR #8`, 29 Nov commits)** | `package.json`, `package-lock.json`, `bun.lock`, `pdfExportEngine.ts`, `src/main.tsx` | `SOURCE-OBSERVED` *(manifest/lock mismatch)* + latest Vercel commit status `success` | `package.json` declares `@types/d3`, `d3`, `jspdf`, `sharp` and `@vercel/analytics`; current `package-lock.json` root omits these and their package nodes. `pdfExportEngine.ts` still imports `jspdf`; `src/main.tsx` renders `<Analytics />`. `bun.lock` contains the new Sharp/Analytics entries, but npm remains the documented manager. Vercel success is not proof that `npm ci` is reproducible. Run the canonical install/build matrix after choosing and synchronizing the package manager. |
| **Mimi Query Intelligence (`Update 113`)** | `MimiQueryModal.tsx`, `mimiQueryEngine.ts`, `types/mimiQuery.ts`, `server.ts` (`/api/query/interpret`), `mimiQueryEngine.test.ts` | `SOURCE-OBSERVED` (4 unit cases present; not rerun) | Global Cmd+K query surface; seven local retrieval sources, addressable swatches, provenance/relevance labels, owner/private filtering, and confirmation-gated actions. Gemini enrichment sends only query text, allowed source labels and palette; local Concordance remains authoritative. Ensure guest UID is isolated, verify action receipts and source versions, and do not claim a persistent server-side semantic index or measured graph flywheel. |
| **Dynamic Editorial Share Cards (`Update 113`)** | `editorialShareCard.ts`, `editorialShareRenderer.ts`, `server.ts`, `vercel.json`, `tests/editorial-share-cards.test.ts` | `SOURCE-OBSERVED` (2 integration cases present; not rerun) | Public and unlisted editions receive approved-cover OG/Twitter metadata and server-rendered PNG variants; private editions fail closed. Tests cover dimensions, ETag/cache versioning, unlisted token/noindex, private redaction, host injection and SSRF/path traversal. Verify the exact deployed Vercel runtime, remote image loader, route rewrites and CDN behavior. |
| **Direct Mailing-List Opt-in (`PR #11`)** | `mailingList.ts`, `mailingListClient.ts`, `AccountAccessPanel.tsx`, `MailingListSignup.tsx`, `docs/mimi-updates.md`, `tests/mailing-list*.test.ts` | `SOURCE-OBSERVED` + merged PR | Explicit email consent creates/updates Resend Contacts after Firestore REST consent/rate-limit persistence. No account is required for email-only signup; account verification remains separate; globally unsubscribed contacts are not silently resubscribed. Live Resend/Firestore behavior, retention/deletion and intended segment configuration remain unverified. |
| **Product Thesis Alignment (`Update 113`)** | Product loop mapped to Pocket/Open Desk/Wardrobe, Taste Graph/MIO/Dossier, Studio/Tailor/Darkroom, Scry/Mimi Query and Continuum/Idiolect/SIE | `AUDIT-ONLY` | Capture/Map/Generate/Discover/Evolve are represented by existing capabilities, but the compounding Taste Graph/data moat is not established by module presence alone. Validate durable owner-scoped edges, provenance, approval, temporal evolution and observable retrieval/reuse feedback. |
| **`MediaSynthesisExport` JSON-LD (`Update 105`)** | — | `PROPOSED` | Intentional next backlog track after Soundcheck/Scribe: consent-scoped JSON/JSON-LD derivative export with character-limit validation and source manifest lineage. |

---

## 5. Preserved Historical Decision Register

All architectural decisions from baseline `v1.0` through `Update 106` are preserved individually below without collapsing or rewriting historical intent.

### Baseline Decisions (`v1.0` · 9 November 2026)
- **`D-01` [ADOPT AS PRODUCT INTENT]**: Treat `avawitty/mimiyou` source and tests as independent implementation authority; `Nousmimi` documents remain historical design lineage only, never implementation proof.
- **`D-02` [SOURCE-OBSERVED]**: Preserve Chamber Contract's five action meanings (*Attachments, Treatments, Anchors, Protocol, Pre-flight*) in `src/utils/chamberContract.ts` and expand coverage incrementally across Chambers.
- **`D-03` [SPEC-DESCRIBED]**: Candidate-first plate editing, `@` specimen / `#` Scry reference semantics, and scoped influence priority are required behaviors; verify end-to-end integration tests.
- **`D-04` [WORKSPACE-VERIFIED]**: Default to no implicit personal specimen selection and zero auto-seeded taste memories for a blank account or new issue.
- **`D-05` [WORKSPACE-VERIFIED]**: Keep demo content strictly quarantined outside user-owned canonical records and AI retrieval.
- **`D-06` [WORKSPACE-VERIFIED]**: Keep publication approval, visibility, and external sharing/embedding permissions strictly separate.
- **`D-07` [WORKSPACE-VERIFIED]**: Treat external metadata URL heuristics, unfetched previews, and simulated outputs as explicitly labeled `url_derived` or `placeholder` / unverified, with no stock image fallback.
- **`D-08` [RECOMMENDED]**: Maintain one shared artifact ID across chambers and revision history.
- **`D-09` [OPEN RELEASE GATE]**: Audit and deploy `firestore.rules` and `firestore.indexes.json` against real ownership paths in the live `memeindex` Firestore database.
- **`D-10` [ADOPTED]**: Maintain a reconciled source-level architecture registry and automated contract tests before adding new Chambers.

### Update 100 Decisions (11 November 2026 — Linguistic Signature, Edition Packaging & Account-Scope Integrity)
- **`D100.1` [PROPOSED]**: Linguistic Signature belongs in Aesthetic Dossier as a consented, descriptive, versioned stylometric interpretation, with no separate top-level Chamber.
- **`D100.2` [PROPOSED]**: Semantic embeddings retrieve thematic context; stylometry requires source-attributed language features and a sufficiently representative consented corpus (distinct from non-consented AI drafts or quotes).
- **`D100.3` [CONSTRUCTOR FIX CLOSED IN WORKSPACE · 20 Nov 2026; WHOLE-ACCOUNT ISOLATION STILL OPEN]**: Removed `this.seedDefaults()` from `mimiIntelligenceService.ts` constructor, partitioned MIO storage by `ownerId`, preserved untouched legacy v1 sample quarantine on disk, and moved demo fixtures into read-only `getDemoPreviewObjects()`. Update 113 records the remaining `ghost_user` legacy-import boundary and `localArchive.ts:getLocalLinguisticSignature` synthetic fallback; these prevent a blanket blank-account-isolation claim.
- **`D100.4` [PROPOSED]**: One approved `IssueManifest` drives multiple output renditions (`editorial_zine`, `cultural_atlas`, `intelligence_brief`, `digital_exposition`, `carousel`, `json`, `pdf`, `html`) and a downloadable, versioned `EditionPackage`.
- **`D100.5` [PROPOSED]**: All export renditions preserve source attribution, approval status, rights, publication visibility, and explicit `TEMPLATE / AI-UNAVAILABLE` state rather than fabricating prose.
- **`D100.6` [PROPOSED]**: Commerce touchpoints distinguish `owned`, `wishlist`, `editorial_reference`, `recommended`, and `affiliate` relationships across Wardrobe, Thimble, and The Edit.
- **`D100.7` [VERIFICATION CHECKPOINT]**: Historical `8b7113f` checkpoint note preserved: never claim proposed specs are implemented without matching verified code and tests.

### Update 101 Decisions (15 November 2026 — Structural Exemplars & Query-Specific Cultural Intelligence)
- **`D101.1` [CREATOR INTENT / PROPOSED]**: Methodology/structural reference documents may prescribe analytical shape (`contentAuthority: false`) without granting factual authority.
- **`D101.2` [CLOSED IN WORKSPACE]**: Audited unconditional cultural atlas injection, schema omission, and static fashion cluster/calendar defaults in zine generation (`plateIntelligence.test.ts`, `zine-intelligence-reference-correction.test.ts`).
- **`D101.3` [CLOSED IN WORKSPACE]**: Cultural clusters are derived per query from attributable evidence (`generateCulturalAtlasData`), not seeded globally from example reports.
- **`D101.4` [PROPOSED]**: Foundational editions (*Mimi::you*, *Solitairia*, *Psyche and the Feed*) are explicit, versioned, creator-approved public publications with optional ontology JSON-LD, never hidden system context.
- **`D101.5` [PROPOSED]**: Each zine deliverable plate (*Continuum, Cover, Poster/Monograph, Cultural Atlas, Screenwriter, Acts 1–4, Semiotics, Celestial, Conclusion, Carousel, Export, Revisions*) has a distinct editorial purpose and independent provenance/approval requirements.

### Update 102 Decisions (16 November 2026 — Sonic Signature, Tailor Plates, Colophon & Embed Portability)
- **`D102.1` [SOURCE-OBSERVED]**: Sonic Signature (`sonicSignatureService.ts`, `SonicSignatureTailorControl.tsx`) is an output audio / account preference subsystem with per-zine overrides; it is completely distinct from microphone capture control (`AudioSessionController`).
- **`D102.2` [PROPOSED]**: Publications carry an immutable creator audio original (`SonicAssetManifest`); recipient refraction (`refractZineSoundtrackForRecipient`) is an opt-in, attributed derivative enforced server-side.
- **`D102.3` [SOURCE/COMMIT-OBSERVED]**: Tailor supports independently saveable and anchorable plates; Proof State (`Update 106`) reconciles anchored `P/0X` vs. Studio-approved versions.
- **`D102.4` [SOURCE-OBSERVED]**: Colophon (`ColophonChamber.tsx`) is the editorial imprint and reader's guide, legally distinct from Privacy Policy and Terms of Service.
- **`D102.5` [SOURCE-OBSERVED]**: The Edit's Source Registry (`SourceRegistryModal.tsx`) unifies provenance across Wardrobe, Pocket, Ascension, Cover Materials, and external references while keeping manual entries explicitly unverified.
- **`D102.6` [PROPOSED / PARTIAL WORKSPACE-VERIFIED]**: Embed distribution must enforce publication permissions, revocable tokens, attribution, and validated JSON-LD without production demo-token fallbacks.

### Update 103 Decisions (17 November 2026 — Launch Readiness, Treatment Negative & Credential Boundaries)
- **`D103.1` [PRIORITY]**: Launch reliability, clear first-run onboarding, and observable failure states precede speculative new Chambers.
- **`D103.2` [WORKSPACE-VERIFIED]**: Visual Treatments (`treatmentCompiler.ts`, `TreatmentExtractorPanel.tsx`, `TreatmentCabinetPanel.tsx`) are named, versioned natural-language editing recipes with explicit negative constraints and candidate approval.
- **`D103.3` [WORKSPACE-VERIFIED]**: Source reference images, edit target assets, candidate outputs, and approved outputs remain separate traceable records.
- **`D103.4` [PROPOSED / GUARDED]**: Bring-your-own-key (BYO) credentials stay isolated from platform keys and Sovereign customer API keys, never leaking to browser bundles or share payloads.
- **`D103.5` [DEFERRED]**: Personal synthetic voice imitation/cloning is deferred and not required for launch.
- **`D103.6` [PROPOSED]**: Every public Chamber should publish an observable capability contract (inputs, success state, recovery, persistence tier).

### Update 104 Decisions (18 November 2026 — Commercial Access Control, Distributed Quotas & Deployment Boundaries)
- **`D104.1` [WORKSPACE-VERIFIED]**: `$5 Entry` (`commercialCatalog.ts`) is an additive tier; legacy pricing (`billingCatalog.ts`) is strictly isolated via `BILLING_CATALOG_ROLE = 'legacy_grandfathered_lookup_only'` for historical subscriber webhook lookup.
- **`D104.2` [WORKSPACE-VERIFIED]**: Privileged AI generation, transcribing, image editing, scraping, and WebSocket routes require verified Firebase ID Bearer tokens + verified email (`401` / `403 EMAIL_VERIFICATION_REQUIRED` via `aiAccessControl.ts`).
- **`D104.3` [WORKSPACE-VERIFIED]**: Production AI quota accounting (`distributedAiUsageStore.ts`) targets Firebase project `mimiyou` / Firestore database `memeindex` and fails closed when trusted service credentials are unavailable.
- **`D104.4` [WORKSPACE-VERIFIED]**: Server-verified Stripe webhook state, never client UI state, governs paid subscription entitlements (`stripeCommerceService.ts`).
- **`D104.5` [OPEN RELEASE GATE]**: Vercel code deployments, Firebase `memeindex` rules/indexes deployments, and live Stripe price/webhook activation require independent verification gates.
- **`D104.6` [WORKSPACE-VERIFIED]**: All billable AI modalities route through one shared server entitlement and usage reservation/reconciliation gateway.

### Update 105 Decisions (19–20 November 2026 — Soundcheck / Scribe Hardening & `MediaSynthesisExport`)
- **`D105.1` [WORKSPACE-VERIFIED · 20 Nov 2026]**: Single authoritative audio session lock (`globalAudioSession` in `src/utils/audioSessionController.ts`) shared across `AudioSessionController.tsx`, `VoiceRecorderModal.tsx`, `useRecorder.ts`, and `InputStudio.tsx` OS dictation (`SpeechRecognition`), guaranteeing idempotent start/stop, clean `MediaStream` track teardown, timer/URL disposal on stop/retake/cancel/unmount, and deduplicated `onAttachedMedia` notifications.
- **`D105.2` [WORKSPACE-VERIFIED · 20 Nov 2026]**: Strict separation between `app_media_recorder` and `os_dictation` (`AudioCaptureOrigin`), fixing `InputStudio.tsx` interim dictation duplication by committing finalized segments only (`lastFinalResultIndexRef`).
- **`D105.3` [WORKSPACE-VERIFIED · 20 Nov 2026]**: Zero fabricated transcripts on failure (`server.ts /api/gemini/transcribe` returns honest `503 transcriptionStatus: 'unavailable'` and `audioSessionController.ts` returns `untranscribed` real `Blob` URLs rather than fake canned quotes). Explicit `ScribeTranscriptProvenance` tracks `verbatim` vs. `editorial`, `rawModelTranscript`, `creatorEdited`, `consentToScribe`, and `retainAudioAsset`.
- **`D105.4` [PROPOSED / NEXT BACKLOG]**: `MediaSynthesisExport` — versioned, consent-scoped JSON/JSON-LD media synthesis derivative preserving source manifest, theme provenance, creator approval, and hard character-limit validation (scheduled strictly after Soundcheck/Scribe hardening; not a new Chamber).

### Update 106 Decisions (19–20 November 2026 — The Proof State, The Public Aperture & The Editorial Checkpoint)
- **`D106.1` [WORKSPACE-VERIFIED]**: **The Public Aperture** (`src/utils/publicAperture.ts`, `server.ts`, `PublishedZineReader.tsx`, `ExportDistributionPanels.tsx`) compiles strict public/embed projections on publish, `?embed=true` fetch, and client render—stripping private Pocket assets, Tailor directives, private annotations, baton receipts, provider config, and owner PII.
- **`D106.2` [WORKSPACE-VERIFIED]**: **The Proof State** (`src/utils/proofState.ts`, `TailorChamber.tsx`, `InputStudio.tsx`, `ContextReceiptModal.tsx`) decouples `saveState` (`saved_local` / `saved_cloud`) from `proofState` (`draft` → `anchored P/0X` [`approvalState: 'proposed'`] → `approved P/0X`); edits fork new drafts and Studio consumes only approved proofs.
- **`D106.3` [WORKSPACE-VERIFIED]**: **The Editorial Checkpoint** (`src/utils/editorialCheckpoint.ts`, `EditorialCheckpointModal.tsx`, `InputStudio.tsx`, `ExportChamber.tsx`, `MembershipUpgradeModal.tsx`) enforces three context-sensitive checkpoints (`generate`, `publish`, `subscribe`) backed by a scoped `AuthorizedOperationRecord` ledger.

---



## Update 112 — 28 November 2026: Universal Destinations, Object-Aware Handoffs, Tiered Media Providers & Dependency Repair

**Evidence boundary:** Read-only source inspection of canonical **avawitty/mimiyoustudio** **main** at [merge commit 8f5251cb965be752f239aa95a94e3bd8f632ba9d](https://github.com/avawitty/Mimiyoustudio/commit/8f5251cb965be752f239aa95a94e3bd8f632ba9d), which merges PR #8. Relevant same-day commits: [#698ee0a](https://github.com/avawitty/Mimiyoustudio/commit/698ee0ad2eabac58c70c46d3ef2b7aafb9380591) (DestinationControls/registry), [#d3a45ae](https://github.com/avawitty/Mimiyoustudio/commit/d3a45ae775fe9876b1912fd188bb8b5c3e15df52) (Pocket handoffs), [#c05757e](https://github.com/avawitty/Mimiyoustudio/commit/c05757e43f173f79c562bffcf5088bdb0c0aaf0f) (Colophon lexicon and Compose), [#813fe92](https://github.com/avawitty/Mimiyoustudio/commit/813fe92ef1122261857e12f4cf84420a9a325800) (Edit embed archetypes), [#c58b835](https://github.com/avawitty/Mimiyoustudio/commit/c58b83514f20116b64845e51b747911ec19b7c67) (Cloudflare Workers AI and model routing), and [#f4cb1ca](https://github.com/avawitty/Mimiyoustudio/commit/f4cb1ca907d25181a1dc84a18cc01ed25dec6676) (AI Studio sample asset). PRs [#7](https://github.com/avawitty/Mimiyoustudio/pull/7) and [#8](https://github.com/avawitty/Mimiyoustudio/pull/8) are merged. The code merge commit 8f5251c has a Vercel status success. PR #8 reports local npm ci and npm run build pass; this review did not rerun them. The root dependency and devDependency maps in package.json and package-lock.json were programmatically compared and match. No automated test suite or live production flow was executed in this maintenance pass.

### 112.1 Canonical Destination Registry — Pocket and Open Desk

**SOURCE-OBSERVED:** src/utils/destinationRegistry.ts defines one owner-scoped DestinationRelationRecord per canonical object relationship. It preserves canonicalObjectId, source chamber/type, source version, tags, visibility, publication metadata, and independent inPocket / inOpenDesk states. Pocket and Open Desk can both be active without duplicating the canonical source object. Removing one relationship is non-destructive; a canonical Pocket pointer is created/removed without deleting the source object. src/components/DestinationControls.tsx standardizes text-presentation Unicode glyphs (♡/♥ for Pocket and ♧/♣ for Open Desk) and integrates with Pocket, PocketReferencePicker, Studio, Darkroom, FormatFluidPlate, Visualizer, Scry, Wardrobe, The Edit, Aesthetic Dossier, ZineCard and publication cards.

The registry writes local state synchronously and then calls workspaceRecords.save(uid, 'worktable', ...) asynchronously. hydrateDestinationRegistryFromCloud merges local and cloud records by relationship ID and updatedAt. The current save path catches and suppresses cloud errors; a filled icon therefore proves local relationship state, not durable cloud persistence. Do not report saved_cloud until the server confirms it.

Open Desk records can be converted into UniversalReference and ReferenceBinding entries for Studio's Universal Reference Compiler and Context Receipt. The conversion preserves canonical source ID/version and derives a default intent/role. publicationPermission is true only when the record is public and publicationAuthorized is true. **Hardening issue:** the current record constructor defaults publicationAuthorized to input.visibility === 'public' when the caller omits an explicit value. This couples visibility to authority and conflicts with the publication invariant; change to explicit approval required, then test public-but-not-authorized records.

### 112.2 Object-aware Pocket Handoffs

**SOURCE-OBSERVED:** src/utils/interiorContinuity.ts defines PocketObjectHandoff and buildPocketObjectHandoff. A handoff carries owner ID, source Pocket ID/type, title/excerpt, provenance and media-status labels, actual image URL if present, anchor IDs, target chamber, timestamp and permission notice. Pocket / ArchiveView can route the concrete object to Darkroom, Taste Graph or Tailor. App.tsx clears active handoff when user.uid changes; receiving surfaces call isPocketHandoffValidForOwner. Tests assert that text-only records do not gain substitute images, cross-owner handoffs are rejected, and receiving surfaces do not auto-approve the object. This is a transient worktable transfer, not a new canonical source object or publication grant.



### 112.3a Wardrobe Curatorial Seed, Thimble Semantics & Proscenium Bridge

**SOURCE-OBSERVED:** wardrobeCuratorialSeed.ts introduces the versioned wardrobe_curatorial_seed_v1 migration. It fingerprints the six retired placeholder records and replaces only records that still match the untouched demo signatures. Modified legacy records and user-authored garments are retained; missing canonical seeds are inserted without duplicates; the migration is idempotent after its owner-scoped worktable marker is recorded. useRecordCollection now accepts an optional migration callback, and WardrobeChamber runs the migration through that hook. workspaceRecords.fetchCompleteDrafts filters the destination-registry and wardrobe-migration marker records so internal control records do not appear as user drafts.

The five canonical seed IDs represent RÓHE, JULIA ALLERT, Max Mara, ST. AGNI and ICHI. All begin in Thimble (status: considering), with zero personal wears, no invented purchase price and no verified receipt. ICHI's fiber/weight remain undocumented; RÓHE has no product photo and remains pending_photo. Four seed pieces use local reference photos. The 18-column CSV marks them as demo specimens and labels product composition/listing details as requiring verification; image credits and curatorial_reference_unverified rights metadata do not establish a commercial reuse license. These are account-scoped demonstration/sourcing references, not owned inventory or approved taste.

referenceCompiler.ts now indexes getLocalWardrobeItems(uid) instead of a static placeholder wardrobe list. collectionPersistence.bridgeWardrobeToEdit labels considering/wishlist garments as desired and explicitly says “not yet owned; 0 personal wears”; it no longer substitutes a default placeholder image when no media exists. wardrobeProsceniumBridge.ts compiles selected items into an exhibition dossier with ownership disclosure and no invented wear history/material facts. WardrobeChamber can stage the result to Proscenium and returns published_proscenium versus staged_local_proscenium.

**Open publication-state issue:** the bridge catches any publication error and falls back to a local Proscenium snapshot. The caller must visibly preserve the returned mode; authorization failures must not be silently presented as successful publication. Review the generated Zine's isPublic / publication status when the result is local-only so local staging cannot be mistaken for external circulation. Retail-image rights remain unverified.

### 112.3 Colophon Grammar & Vocabulary; Scribe versus Compose

**SOURCE-OBSERVED:** ColophonChamber.tsx adds the Grammar & Vocabulary house lexicon sourced from COLOPHON_GRAMMAR_AND_VOCABULARY in colophonData.ts. The editorial action previously called Lift is renamed Compose across the Studio and checkpoint language. Studio Scribe saves an inspectable working draft; Compose is the deliberate transition to the Editorial Checkpoint and subsequent generation. Tests assert the Scribe draft panel, draft cards, Compose CTA, and nine checkpoint context dimensions. This is a vocabulary/workflow clarification, not evidence that a saved draft has been generated or published.

### 112.4 The Edit — Six Embed Archetypes and Focused Presentation

**SOURCE-OBSERVED:** editIntelligenceDesk.ts defines six presentation archetypes: garment, leather goods, jewellery, fragrance, material swatch, and editorial reference. inferEditEmbedArchetype uses explicit stored archetype first, then category/title/material heuristics. EmbedPreviewModal supports a full multi-item Edit or a single-item spotlight; PublicEmbedCard renders the selected scope and computes cost-per-wear only when wearCount is a positive number. Archetypes organize presentation; they do not verify product facts, ownership, price, merchant availability or rights. Server /api/edit/publish remains fail-closed (503 EDIT_PUBLICATION_NOT_READY) until durable owner-authorized source grants and revocation are implemented; preview capability is not hosted-publication capability.

### 112.5 Tiered Image Generation — Cloudflare Workers AI and Gemini

**SOURCE-OBSERVED:** server.ts adds optional Cloudflare Workers AI image generation via @cf/black-forest-labs/flux-1-schnell, configured only by server-side CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN. For managed free-tier, text-only, non-high-resolution requests without visual references, Cloudflare may be attempted first; on failure the route falls back to Gemini. Gemini remains the path for reference-conditioned requests, BYOK, and high-resolution/Studio-quality runs. The route maps aspect ratios to dimensions, limits prompt text to 2,000 characters, uses four Flux steps and a 30-second timeout, and returns an image data URL. The pricing ledger currently assigns Flux zero per-image micros; this is an accounting configuration, not proof of zero account cost or unlimited quota.

aiAccessControl.ts and server.ts distinguish baseline and paid model routes: baseline image generation uses gemini-3.1-flash-lite-image; paid image generation can use gemini-nano-banana-2.1 or gemini-3-pro-image for Studio/2K/4K. Text defaults include gemini-4-hydrogen, with paid deep work using gemini-4-argon and fallback to Hydrogen. The free-tier-model-routing.test.ts source deletes Cloudflare credentials before exercising Gemini tier paths; it does not prove a configured Cloudflare request or failure fallback.

### 112.6 Lyria 3 — Output Audio, Not Capture

**SOURCE-OBSERVED:** sonicSignatureService.ts defaults to lyria-3-clip-preview; /api/gemini/music selects lyria-3-clip-preview for clips and lyria-3-pro-preview for full mode, streams audio parts, and returns an audio data URL plus optional text. aiAccessControl.ts sets the managed minimum tier to Atelier while allowing personal BYOK. This is generated soundtrack output and remains distinct from Soundcheck/Scribe microphone capture and transcription provenance.

**Truthfulness defect:** on a 402/credit-exhaustion response, /api/gemini/music currently returns a fixed silent WAV payload while labeling it lyria-fallback-local and describing it as a locally generated fallback soundtrack. Replace this with an explicit unavailable/fallback status or a genuinely audible local synthesizer; never present silence as generated music. Sonic assets also remain data-URL/local-storage oriented, so durable cloud asset storage and recipient refraction rights are still open.

### 112.7 Dependency and Deployment Continuity

PR #7 fixed an npm lockfile mismatch that made Vercel npm ci fail because d3, @types/d3, @vercel/analytics, jspdf and transitive dependencies were absent from the lockfile. The Cloudflare/model-routing commit later reintroduced lock drift; PR #8 resynchronized package-lock.json again. Both PRs are merged. At the 28 November Update 112 checkpoint, package.json and package-lock.json root maps matched. **That parity was not durable:** the 29 November cleanup and share-card commits changed the manifest/lock relationship again; see Update 113. The application-source commit at the Update 112 checkpoint had a Vercel status success, and PR #8 reported local npm ci and npm run build success. No test suite or production smoke test was rerun here. The public/assets/aistudio sample image and Wardrobe CSV are development/showcase fixtures; the CSV marks sample garments as demo specimens and records several unverified product fields. They must not become user-owned personal inventory or approved taste by default.

### 112.8 Decisions, acceptance gates and open questions

- **D112.1 [SOURCE-OBSERVED]**: Pocket and Open Desk are independent relationships over a canonical object; toggling destinations does not duplicate or delete the source.
- **D112.2 [SOURCE-OBSERVED]**: Open Desk is a retrieval/worktable relation that compiles into Studio references; it does not itself approve publication or authorize every downstream use.
- **D112.3 [SOURCE-OBSERVED]**: Pocket handoffs carry concrete source identity and owner to Darkroom/Taste Graph/Tailor; receiver owner validation is required and no handoff auto-approves a source.
- **D112.4 [SOURCE-OBSERVED]**: Scribe saves an inspectable draft; Compose opens the generation checkpoint. Terminology is now part of the Colophon house lexicon.
- **D112.5 [SOURCE-OBSERVED]**: Edit embed archetypes describe presentation scope, not factual verification or rights.
- **D112.6 [SOURCE-OBSERVED]**: Cloudflare Flux is an optional text-only image provider route; native visual references remain on Gemini's multimodal path.
- **D112.7 [SOURCE-OBSERVED]**: Lyria 3 output soundtrack generation is distinct from Soundcheck/Scribe input audio capture.
- **D112.8 [PR-REPORTED / CI-OBSERVED]**: npm manifest/lockfile drift was repaired by merged PR #8; local npm install/build pass is PR-reported, and the application-source commit's Vercel status is success.
- **D112.9 [SOURCE-OBSERVED]**: Wardrobe's versioned curatorial seed migration replaces only untouched legacy demo records, preserves user edits, keeps five seed objects in Thimble with no fabricated ownership/wear/price, and bridges truthful snapshots into The Edit and Proscenium.
- **D112.10 [DOCUMENTATION-VERIFIED]**: The canonical repository architecture specification is v1.5 and records the current repository authority and Update 112.

**Acceptance gates:** surface local-versus-cloud save state and retry destination-registry failures; remove visibility-derived publication authorization; test public-but-not-authorized and private-but-authorized cases; test stale source versions and cloud/local conflict handling; verify guest and authenticated owner isolation; test Open Desk selection, Context Receipt and public redaction; validate Pocket handoff across account switch and deleted source; verify the Wardrobe migration against fresh, untouched legacy, modified legacy and user-authored accounts; confirm its marker is hidden from drafts and @ resolution uses account-local Wardrobe data; confirm Scribe draft restoration and Compose checkpoint behavior; test all six Edit archetypes and hosted publication fail-closed behavior; distinguish published_proscenium from staged_local_proscenium and do not expose local staging as published; mock Cloudflare configured success, timeout, provider error and Gemini fallback; reconcile Cloudflare actual usage against the zero-cost ledger; validate Lyria clip/full output and replace the silent 402 fallback; confirm audio asset durability and rights/refraction enforcement; run npm ci, lint, build and the full test suite in CI; smoke-test the deployed app and Firebase/Stripe flows separately.

**Open questions:** Should destination registry saves expose saved_local, saved_cloud and save_error states? What is the explicit approval API for public destination relationships? How are simultaneous cloud/local updates reconciled beyond updatedAt? Does Open Desk's default inferred intent/fidelity/influence (including influence strength 80) need a creator-editable preflight? Is the Wardrobe seed collection intended as a product-wide onboarding exemplar or a creator-specific starter set, and how can users remove it without losing migrated personal records? Are the four retail-reference image assets licensed for the intended display contexts? Should a publication authorization failure stop Proscenium staging rather than silently produce a local snapshot? Is Cloudflare's actual account pricing/quota consistent with the zero-cost model ledger? Should Cloudflare output be persisted to object storage rather than retained as a data URL? What is the approved audible fallback when Lyria is unavailable? How are generated audio rights and recipient refraction enforced? When will /api/edit/publish move beyond its intentional 503? Are AI Studio seed assets always quarantined from personal memory and production import?

Next priority: harden destination authority/persistence, correct the Lyria silent-fallback truth state, and add configured Cloudflare provider tests; then run the full install/build/test matrix and live smoke checks. Preserve the existing Soundcheck/Scribe, Public Aperture, Proof State and commerce release gates. No user data, live billing, provider secrets, or production deployment was changed in this documentation reconciliation.

## Update 113 — 29 November 2026: Mimi Query Intelligence, Editorial Share Cards, Product Thesis Alignment & Trust-State Reconciliation

**Evidence boundary:** Read-only inspection of canonical `avawitty/mimiyoustudio` `main` at [`ab15eec6be3f1c0df069853086965050f08e739d`](https://github.com/avawitty/Mimiyoustudio/commit/ab15eec6be3f1c0df069853086965050f08e739d). Inspected the current architecture specification, README, package manifests/locks, MIO service/tests, reference resolver/tests, local archive, Mimi Query engine/modal/types/tests, server routes, share-card renderer/tests, mailing-list implementation/docs/tests, and relevant commit history. The latest commit has a Vercel status `success`. Tests, npm install/ci, build, authenticated runtime flows, Resend Contacts, Firebase persistence and production share-card URLs were not exercised in this pass. No application code or production configuration was changed.

### 113.1 Product Thesis Alignment — 'The Taste Graph for Culture'

The original product thesis is evaluated through five verbs. This is an architectural alignment framework, not five new Chambers and not proof that every part of the flywheel is complete.

| Thesis verb | Existing system responsibilities | Current assessment |
| :--- | :--- | :--- |
| **Capture** | Pocket, Open Desk, Wardrobe, Source Registry, reference intake, Scribe/audio capture, MIO source ingestion | Strong chamber coverage. Remaining requirement: every captured object must retain canonical identity, owner, version, consent and source provenance. |
| **Map** | Taste Graph, MIO graph/provenance, Aesthetic Dossier, six-dimensional Aesthetic Signature, D3 evolution and Seasonal Intelligence | Core modules exist. A compounding graph requires durable owner-scoped edges, creator approval, temporal revisions and reliable account isolation—not only a graph visualization or a set of sample nodes. |
| **Generate** | Studio, Editorial Thesis, Tailor calibration, Concordance, Darkroom treatments, zine instruments, image/audio provider routing and export | Broad production coverage. Historical-versus-current editorial quality, export parity and actual provider/reference use still need regression validation. |
| **Discover** | Scry, Cultural Atlas, Seasonal Intelligence, Mimi Query Intelligence and addressable swatches | Mimi Query materially advances this thesis domain by making cross-chamber retrieval and semantic interpretation globally addressable. The model expands query facets; local Concordance performs the actual permission-scoped retrieval. |
| **Evolve** | Continuum, Aesthetic Dossier snapshots, D3 Evolution, Linguistic Signature/Idiolect, Taste Graph and Seasonal Intelligence | Temporal and profile surfaces exist, but blank-account synthetic Idiolect defaults and local-first persistence must be resolved before profile evolution is treated as wholly account-grounded. |

**Flywheel acceptance test:** Capture must create a canonical, owner-scoped source; Map must create attributable and revisable relationships; Discover must retrieve only authorized records; Generate must record which selected versions actually entered the provider payload; Review must capture creator decisions; Evolve must update only from consented, approved evidence. A measurable data moat additionally needs longitudinal retrieval/reuse quality signals and durable multi-device history. This complete closed loop was not demonstrated by this source review.

A useful conceptual grouping is **Shared Intelligence** (canonical records, MIO, Taste Graph, Dossier and Concordance), **Inquiry Lifecycle** (Scry, Mimi Query, selection, Context Receipt, checkpoints and approvals), and **Editorial Output** (Studio, plates, editions, export, Public Aperture and Proscenium). These are organizing layers, not new implementation modules.

### 113.2 Mimi Query Intelligence — Global Cross-Chamber Query Layer

**SOURCE-OBSERVED:** `src/components/MimiQueryModal.tsx` is mounted globally from `App.tsx` as a Cmd+K command/query surface. `src/types/mimiQuery.ts` defines the normalized `MimiQuery` contract, permission object, query intent/type, filters, destinations, reference IDs, proposed actions, result items, provenance labels and addressable swatches. `src/services/mimiQueryEngine.ts` compiles natural-language or structured JSON input, runs deterministic local retrieval, scores matches, explains relevance, tracks blocked sources and can build canonical Studio reference bindings.

The seven default retrieval sources are Pocket, Open Desk, Tailor, Wardrobe, The Edit, Scry and Taste Graph; Studio is a destination/label rather than a default retrieval source. Supported query facets include material, color family, hex, status, tags and chamber. Swatches can be addressed by ID, name or family and can propose an accent update. Mutating actions surface as a preview requiring explicit confirmation; selected references can be routed into Studio without duplicating canonical source records.

Optional `POST /api/query/interpret` uses server-side Gemini `gemini-4-hydrogen` to return expanded terms, materials, color families, recommended authorized sources and an interpretation summary. Its request contains bounded query text (400 characters), allowed chamber labels and active palette name—not private chamber contents. The local engine and Concordance permission object remain authoritative; model recommendations cannot grant access. Four focused `mimiQueryEngine.test.ts` cases are present for structured action parsing, blocked source scope, swatch lookup and Pocket/Wardrobe owner-scoped retrieval/Studio routing. They were not run here.

**Open boundary:** The modal initializes the current UID's query scope with all seven sources, private inclusion enabled and confirmation-gated mutation enabled. Verify that UID always resolves to the correct authenticated owner or an intentionally empty guest namespace. Confirm the proposed action and the final Studio dispatch receipt carry exact canonical IDs and source versions. Do not describe this as a durable global semantic index or autonomous Taste Graph learning; the current engine is a local cross-chamber compiler with optional query-facet enrichment.

### 113.3 Dynamic Editorial Share Cards — Public Aperture Presentation Layer

**SOURCE-OBSERVED:** `src/utils/editorialShareCard.ts` resolves share metadata from Public Aperture-eligible publication records and approved cover fields. `src/services/editorialShareRenderer.ts` uses Sharp to render:
- Editorial portrait PNG at 1200×1600 (3:4).
- Editorial landscape PNG at 1200×630 (Open Graph 1.91:1).
- Native-cover mode preserving the approved artwork without editorial overlay.

The server exposes `GET /api/publications/:slugOrToken/share-meta` and `GET /api/publications/:slugOrToken/og-image`. `vercel.json` routes `/z/*` and `/s/*` through the server so social crawlers receive edition-specific metadata rather than the SPA shell. Public editions use canonical slug URLs; unlisted editions require capability-token URLs and retain `noindex, nofollow`; private/unpublished editions resolve to no edition-specific metadata/image. Cover-version fingerprints drive deterministic cache keys and ETags. The renderer includes a bounded cover loader (10 MB, 6-second fetch timeout, limited redirects), HTTPS/private-IP checks for external images, local-path confinement and a bounded in-memory cache.

Two integration test cases are present in `tests/editorial-share-cards.test.ts`: distinct editions and render dimensions/cache behavior; plus private/unlisted access, Public Aperture redaction, cover revision cache busting, host-header injection and SSRF/path-traversal guards. They were not run in this pass. Verify the exact deployed Vercel route behavior, remote-image DNS/redirect enforcement, cache headers and social-platform crawler results before claiming production behavior.

### 113.4 Direct Mailing-List Opt-in & Analytics

**SOURCE-OBSERVED / PR #11:** `src/services/mailingList.ts`, `mailingListClient.ts`, `AccountAccessPanel.tsx` and `MailingListSignup.tsx` implement explicit direct opt-in to Resend Contacts. The optional account-creation checkbox and standalone email-only form are separate from Firebase account verification; an account is not required for the email-only form. `POST /api/mailing-list/subscribe` requires valid email plus `consent: true`. Firestore REST-backed consent and shared rate-limit records are written before contacting Resend; the server uses `RESEND`/`RESEND_API_KEY` and optional `RESEND_SEGMENT_ID`. Existing globally unsubscribed Contacts are not silently resubscribed. No new confirmation email, welcome email, marketing broadcast or import of existing Firebase users is performed. Prior confirmation links remain supported for their original expiry window. The documentation records 5 attempts per IP/hour and 100 globally/hour, hashed IP values, idempotent/retry-aware processing and the need to include consent records in retention/deletion policy.

The integration tests and product documentation exist, but live Firestore persistence, Resend Contact creation, segment assignment, unsubscribe handling and deployment secrets were not tested. Keep transactional account verification, marketing consent, provider Contact state and account identity separate.

**Analytics:** `src/main.tsx` imports and renders `<Analytics />` from `@vercel/analytics/react`. This is a telemetry integration, not proof that the product flywheel is instrumented: event definitions for capture → approved relation → query retrieval → Studio dispatch → creator reuse are not established by this change.

**PR #12:** Site favicon, apple-touch, PWA and maskable icon assets were updated. This is a brand/install-surface asset update, not a new domain module.

### 113.5 Blank-Account and Reference-Truth Reconciliation

**MIO constructor:** Current `src/services/mimiIntelligenceService.ts` has no `seedDefaults()` call; it partitions v2 MIO storage by normalized owner ID and exposes demo objects through `getDemoPreviewObjects()`. The blank-store test and account-switch test exist. However, the backward-compatible v1 global-key migration is executed only for `DEFAULT_OWNER_ID` (`ghost_user`); retained non-demo records that are not exact untouched fixtures are assigned to that default owner. A legacy test intentionally verifies preservation of authored records in the default scope. Because `ghost_user` is also the guest/default identity, the test suite does not yet prove that a new guest cannot inherit historical local records from the browser. Preserve records, but gate migration with an explicit recoverable owner-binding/preview decision and test the ghost/guest case. This is a residual risk, not evidence of a live cross-account incident.

**Linguistic Signature:** `src/services/localArchive.ts:getLocalLinguisticSignature(uid)` still generates and persists `generateDefaultLinguisticSignature(uid)` when no signature exists; Studio and Aesthetic Dossier call this getter. Replace the synthetic fallback with an explicit empty/uncalibrated state. A signature should become account-grounded only after sufficient source-attributed, consented and creator-reviewed language evidence exists.

**Reference resolver:** Current `src/services/referenceResolver.ts` classifies descriptive URL slugs as `url_derived`, direct image extensions as `extension_inferred`, and uninformative links as `placeholder_fallback`; unverified entries have no stock thumbnail and `verifiedRemote: false`. `hasImageFileExtension` checks only the URL pathname and does not fetch remote bytes/MIME. Focused tests cover derived, placeholder, extension and invalid-scheme behavior. `buildVerifiedReferenceItem` sets verified status by explicit construction and must only be called after a trusted remote metadata fetch. This resolves the earlier placeholder/derived-label defect at the resolver layer; actual remote verification remains a separate operation.

### 113.6 Dependency & Export Continuity — Current npm Lock Drift

The 28 November Update 112 note that root `package.json` and `package-lock.json` dependency maps matched is historical and is superseded. At `ab15eec`, the manifest root includes `@types/d3`, `d3`, `jspdf`, `sharp` and `@vercel/analytics`; the npm lockfile root omits these entries and the corresponding package nodes. The current `bun.lock` contains the Sharp/Analytics entries, but README still names npm and no package-manager migration contract is recorded. `pdfExportEngine.ts` still imports `jsPDF`, so the 29 November 'remove unused dependencies' commit did not remove the PDF runtime import or the manifest declaration.

The Vercel commit status for `ab15eec` is `success`, but it does not establish that `npm ci` is reproducible. Choose one canonical package manager, regenerate the matching lockfile, then run clean install, typecheck/lint, build, PDF export tests and the full suite in CI. Do not remove a dependency while a runtime import remains.

### 113.7 Decisions

- **D113.1 [SOURCE-OBSERVED]**: Mimi Query is a global cross-chamber query layer, not a new Chamber or canonical data store. Concordance remains the permission authority.
- **D113.2 [SOURCE-OBSERVED]**: Read-only retrieval and semantic interpretation are distinct from mutation. Theme changes and Studio dispatch require a visible creator confirmation step.
- **D113.3 [SOURCE-OBSERVED]**: Semantic query enrichment may return search facets, but private chamber content is not sent to Gemini and model output cannot expand allowed sources.
- **D113.4 [SOURCE-OBSERVED]**: Edition share cards are derived only from approved cover/publication projections; private records receive no edition-specific share metadata, and unlisted circulation remains capability-token/noindex.
- **D113.5 [PR #11 / SOURCE-OBSERVED]**: Mailing-list consent is independent of Firebase account verification; direct signup requires explicit consent and must preserve unsubscribe state.
- **D113.6 [AUDIT-ONLY]**: Capture/Map/Generate/Discover/Evolve is the evaluation frame for the 'Taste Graph for Culture' thesis; it does not certify a compounding graph/data moat.
- **D113.7 [SOURCE-OBSERVED / OPEN]**: Removing `seedDefaults()` is complete at the MIO constructor, but legacy-to-`ghost_user` migration and default Idiolect generation prevent whole-account blank-state closure.
- **D113.8 [SOURCE-OBSERVED]**: Reference URL truth labels are implemented; verified remote status still requires a trusted fetch path.
- **D113.9 [SOURCE-OBSERVED / CI-GATE]**: Package-manager manifest/lock parity is a release invariant; current npm root maps are not synchronized even though the latest Vercel commit status is success.

### 113.8 Acceptance Gates & Open Questions

**P0**
1. Add a regression fixture with a legacy v1 global MIO archive and a fresh `ghost_user`; prove historical creator records are not silently attributed to a new guest. Provide preview, bind-to-account, keep-local and quarantine choices without destructive migration.
2. Change blank Idiolect reads to return an empty/uncalibrated state; verify Studio, Dossier and D3 do not display generated sample metrics as personal observations.
3. Select npm or Bun as canonical, reconcile `package.json`, the selected lockfile and CI/Vercel install configuration, and run a clean install. Confirm PDF export still resolves jsPDF.
4. Validate Mimi Query owner identity, selected source scope, private filtering, confirmation flow, canonical source versions and Studio dispatch receipt.
5. Exercise Public/Unlisted/Private share-card endpoints against the deployed runtime; verify token secrecy, noindex, redaction, host validation, external image SSRF controls and cache invalidation.

**P1**
6. Test direct mailing-list consent, Firestore fail-closed behavior, rate limits, Resend provider errors, globally unsubscribed Contact handling, idempotent retries, segment assignment and retention/deletion.
7. Define the product flywheel's evidence events and success measures: capture provenance, approved graph relation, authorized retrieval, actual used-context receipt, creator revision/approval and later reuse.
8. Re-run historical-versus-current zine quality comparisons and verify PDF/HTML/PNG/JSON exports against one approved editorial manifest.
9. Confirm Analytics event instrumentation is privacy-aware and sufficient to measure the product loop without recording private prompt or source contents.

**Open questions:** Is `ghost_user` strictly a guest sandbox or can it ever be a migration destination for historical personal records? What minimum corpus and consent state qualify a Linguistic Signature as calibrated? Should Mimi Query default to all seven sources for every account, or should guest/default mode begin with an empty scope? Should every Studio route create a server-issued Used Context Receipt with exact source versions? Which source relations are durable Taste Graph edges versus transient retrieval results? Which package manager is canonical for local development, CI and Vercel? What is the retention period and deletion workflow for Resend/Firestore mailing-list consent records? Which social platforms require the portrait 3:4 card versus landscape 1200×630? How will the product thesis measure a genuine compounding taste graph rather than activity volume alone?

**Next priority:** close the blank-guest/legacy MIO and synthetic Idiolect gaps; restore package/lock determinism; then validate Mimi Query → Studio dispatch and Public Aperture → dynamic share-card behavior. Preserve Soundcheck/Scribe and `MediaSynthesisExport` as Update 105 workstreams; no new evidence in this pass justifies promoting `MediaSynthesisExport` from `PROPOSED`.

---
## Update 114 — 30 November 2026: Theme Contracts, Typed Inquiries, Query Authority & Object Continuity

**Evidence boundary:** Read-only inspection of canonical avawitty/mimiyoustudio main. The latest application-source baseline remains [ab15eec](https://github.com/avawitty/Mimiyoustudio/commit/ab15eec6be3f1c0df069853086965050f08e739d); the latest pre-update repository documentation commit is [08f6fa1](https://github.com/avawitty/Mimiyoustudio/commit/08f6fa1720e7e4ca003634b8a82dcf06f1200b91). No newer application-source commit was found in the inspected recent history. Relevant source files were fetched from main; no tests were executed and no application code, provider configuration, account data, billing state or production deployment was changed. User requirements from 28–30 November are recorded as requirements/proposals unless source evidence below establishes an existing implementation.

### 114.1 Theme System — Existing Palette Infrastructure vs. Proposed Theme Composer

**SOURCE-OBSERVED existing infrastructure:**

- src/design-system/theme/types.ts defines ColorRoles (canvas, surface, surfaceRaised, foreground, foregroundMuted, border, accent, onAccent, selection, focus), PaletteDefinition (stable palette ID, name, group, five swatches, light/dark mode definitions), MaterialPreset, ThemeSwatchProvenance, and UserAppearance.
- src/design-system/palettes/index.ts exports four core and five extended palettes through ALL_PALETTES.
- src/design-system/components/PalettePicker.tsx allows direct selection of predefined palettes through setPaletteById, offers a palette study/preview surface, and copies hex values.
- src/design-system/theme/ThemeProvider.tsx stores the active UserAppearance under browser-local key mimi_chromatic_appearance_v2; it supports palette selection, light/dark/system mode, material overrides and one active swatch accent override.
- applySwatchAccent records swatch ID, name, hex, computed readable-on-accent value, family, source and application timestamp. applyTheme.ts applies the accent override to --color-accent, --color-on-accent and --color-focus, and exposes the swatch ID/name in root dataset attributes.
- src/components/MimiQueryModal.tsx displays an addressable swatch's ID, hex, family and role label; offers a preview; and applies the selected swatch only after explicit confirmation. The active theme records the applied swatch provenance.

**PARTIAL / NOT SOURCE-OBSERVED in the inspected paths:** The existing system supports direct selection of nine predefined palettes and local persistence of the active appearance. It does not establish a creator-owned, named, versioned custom-theme library with save, revisit, edit, rename and reapply operations. The current query action targets the active theme accent; it is not a general semantic-token editor. The Query swatch row displays the ID and hex, but no copy-ID control was found in the inspected modal; PalettePicker's existing copy action copies hex.

**USER-REQUIRED / PROPOSED — Tailor Theme Composer:** Tailor should expose a guided Theme Composer that lets the creator select an existing Mimi theme or compose a compatible palette; preview it live; save it; revisit, edit, rename, version and reapply it. The composer must preserve the existing design-token system, light/dark/system behavior, material presets, typography/layout compatibility and component/system states. It must avoid incompatible token combinations and retain the creator's chosen values rather than silently normalizing them into an unrelated palette.

**PROPOSED Theme Contract:** Use one versioned contract shared by Tailor, Studio and Edition Lightbox, with explicit scope boundaries. A candidate contract includes themeId, version, name, scope, basePaletteId, modePreference, materialId, semantic tokenBindings, compatibility constraints, provenance, owner, status and timestamps. Each token binding identifies its semantic role and canonical swatch ID, with resolved color and contrast derivation. The contract must distinguish:
1. **Application theme** — the Mimi interface/chamber shell.
2. **Studio composition theme** — an authoring preview or project-specific direction.
3. **Edition presentation** — the approved artifact's own visual system.
4. **Edition Lightbox viewer mode** — sequential, page-turn, continuous or spread presentation; viewer mode is not a theme and must not rewrite edition content or identity.

A Tailor theme preview may be consumed by Studio or an Edition Lightbox only through an explicit scope-compatible binding. Applying an application theme must not silently restyle an already approved/public edition.

**Swatch identity integrity:** Current personal Tailor swatch IDs are generated as swatch_tailor_01, swatch_tailor_02, etc. from array position in buildQueryableSwatchCatalog. Reordering a creator's favorite-color array can therefore change which color an index-based ID denotes. Brand IDs, curated IDs (swatch_0042, swatch_0043) and palette-accent IDs use different naming strategies. Replace positional identity with a persisted, stable, owner-scoped swatch ID; preserve the mapping among ID, hex, source, role, palette/theme version and provenance across edits, reorder, migration and device changes. A swatch ID is not merely a display label.

**Persistence boundary:** UserAppearance currently persists in browser localStorage, not a demonstrated owner-scoped multi-device theme library. The proposed saved-theme registry needs owner-scoped durable persistence, version history, explicit save acknowledgment, recovery and conflict handling. Keep local preview distinct from saved/cloud-confirmed theme state.

### 114.2 Mimi Query — Typed Request Envelope, Execution Trace & Authority

**SOURCE-OBSERVED:** src/types/mimiQuery.ts defines a normalized MimiQuery contract containing query, intent, queryType, sources, filters, destination, reference_ids, permissions and action. The engine accepts natural-language text, a structured JSON string, or a partial typed object. compileMimiQuery extracts reference IDs, requested sources, filters, destination and proposed actions; requested sources are intersected with the runtime-provided allowed-source set. The JSON payload is not the authority source for owner identity or permission escalation: the compiler constructs its final permission object from CompileQueryOptions.permissions.

The UI exposes the compiled JSON contract for inspection. Current actions include confirmation-gated apply_to_theme and send_to_studio; the former applies a selected swatch as the active accent, and the latter builds canonical Studio bindings. The type union also declares save_to_pocket and open_chamber, but the inspected modal's pending-action UI only handles swatch application and Studio routing. Treat those additional action types as declared/incomplete until a complete preview, confirmation and dispatch path is verified.

**Example structured request:**

~~~json
{
  "query": "swatch_0042",
  "action": "apply_to_theme",
  "target": "accent"
}
~~~

This is a request to resolve the addressable swatch and propose an accent change. It does not itself grant permission or mutate state. The runtime supplies owner and source permissions; the UI displays a preview; the creator confirms; the ThemeProvider applies the selected swatch and records its provenance.

**Important P0 fail-open default:** executeMimiQuery currently allows permissions to be omitted. In that case it defaults to ALL_MIMI_QUERY_SOURCES, includePrivate: true and allowMutation: true, and falls back to ghost_user if no UID is supplied. The inspected MimiQueryModal and Tailor call sites pass explicit context, but a future caller can accidentally receive broad private/mutation access by omitting the permission object. Make owner identity and permissions required; reject missing/guest owner context for private retrieval and mutation; default to no sources, no private access and no mutation. This must be enforced in the execution engine, not only in UI controls.

The modal itself initializes all seven sources as selected and supplies includePrivate: true and allowMutation: true. Verify these defaults against the active authenticated owner and a deliberate user policy; a scope chip is not a substitute for authorization.

**Relevance is not trust:** MimiQueryResultItem.relevanceScore is a retrieval-ranking value, and relevanceReason explains the match. Neither is an execution-validity score, evidence-confidence score, authorization decision or proof of actual use.

**PROPOSED Query Execution Receipt / Scorecard:** Add a typed per-query trace containing immutable original input, normalized query, intent/type, requested/allowed/blocked sources, owner and permission snapshot, canonical reference IDs and versions, filters, destination, proposed action, validation outcomes, preview/confirmation actor and timestamp, dispatch result, and—where applicable—actual consumed-context receipt. Keep retrieval relevance separate from validation/authorization status. A route placed in sessionStorage or a dispatched browser event is a pending handoff, not proof that Studio consumed or persisted it.

**Query contamination audit:** Query text, model interpretation, retrieved references and creator-endorsed taste are different data classes. No query or interpretation should automatically become MIO memory, Linguistic Signature/Idiolect evidence, an approved Taste Graph signal, or a durable personal preference. Only a separate, explicit creator decision may promote a candidate into the relevant approval workflow. Optional Gemini interpretation is user-triggered and sends bounded query text, allowed source labels and active palette name; the inspected request does not send private chamber records. Record provider processing separately from source retrieval.

### 114.3 Inquiry Lifecycle — Durable Question Objects

**PROPOSED / NOT IMPLEMENTED AS A VERIFIED DURABLE ENTITY:** Introduce inquiries as a first-class schema in the governing architecture. An Inquiry is not the same object as a transient MimiQuery request:

- **MimiQuery:** a normalized execution request for retrieval, discovery, interpretation or a proposed action.
- **Inquiry:** a durable, creator-owned question or research trajectory with a stable ID and versioned lifecycle.
- **Inquiry Dossier:** a derived, inspectable projection of the Inquiry's source set, evidence, interpretations, corrections, decisions and outputs.

Candidate Inquiry fields include stable ID, owner, immutable original input, subsequent query revisions, declared intent, source/permission snapshots, canonical reference IDs and versions, evidence observations/citations, interpretation provenance, exclusions, corrections, approval decisions, UsedContext receipts and linked editorial outputs. Original wording is preserved even when normalized query text or research scope evolves.

Conceptual system grouping: **Shared Intelligence** (canonical records, MIO, Taste Graph, Dossier, Concordance); **Inquiry Lifecycle** (Scry, Mimi Query, inquiry records, selection, Context Receipt, checkpoints and approvals); **Editorial Output** (Studio, plates, editions, export, Public Aperture and Proscenium). These are organizing layers, not additional Chambers.

An Inquiry may travel from Scry into Pocket, Tailor or Studio without duplicating canonical sources. Its evidence and interpretation remain distinguishable from creator approval. Saving a query as an Inquiry should be an explicit action, not an automatic consequence of searching.

### 114.4 Pocket Object Handoffs — Exact Object Continuity

**EXISTING SOURCE-OBSERVED BASE:** Update 112's PocketObjectHandoff carries owner, source Pocket ID/type, source metadata, actual image URL where present, provenance/media status, anchors and target chamber; receiving surfaces check owner validity and do not auto-approve the source.

**USER-REQUIRED ACCEPTANCE CONTRACT:** Preserve exact object identity and behavior across desktop and mobile:
- Pocket → Darkroom opens the exact selected image/media object with its canonical source ID and version. Saving a treatment creates a linked derivative with its own ID and a parent/source relationship; it never overwrites the original.
- Pocket → Taste Graph focuses the corresponding reference node. It does not create or approve a new taste signal merely because the node was opened.
- Pocket → Tailor opens the relevant aesthetic axis/plate with the source attached as a proposal, not an automatic approval.
- Every handoff preserves owner, source ID/version, media bytes or honest media-unavailable state, permission scope and lineage. A text-only source must never acquire a substitute image.
- The receiver returns a clear outcome: opened, unavailable, rejected by owner/permission, or derivative saved. Focus/selection is not endorsement; derivative creation is not publication.

These interaction details are acceptance requirements beyond the already observed handoff helper; verify them in running desktop/mobile sessions before marking complete.

### 114.5 Guest / Temporary Generation — Bounded Ephemeral Entry

**PROPOSED:** Support a limited no-account generation path without treating a guest as an authenticated owner. Define temporary session identity, short retention/expiry, provider and cost limits, rate limiting, abuse prevention, media-size limits, clear provider disclosure, and a strict separation from private account archives. Guest generation must not create personal MIO, Idiolect, Taste Graph approvals or account-owned Wardrobe records by default.

A guest session may route its own temporary outputs into a bounded temporary Pocket/Studio workspace without claiming durable account ownership. A guest-to-account transition should be an explicit transfer preview: show which temporary artifacts and source assets will move, preserve their original provenance, require creator confirmation, and bind selected records to the authenticated owner. Do not silently merge guest history into a personal profile or assign legacy ghost_user data to a newly authenticated account. No implementation or production entitlement is claimed.

### 114.6 Product Thesis Audit — Evidence-Based Flywheel Review

**AUDIT FRAME / NO IMPLEMENTATION CLAIM:** Reassess the original Taste Graph for Culture proposition across **Capture → Map → Generate → Discover → Evolve**. Classify every capability as IMPLEMENTED, PARTIAL, CONCEPTUAL or ABSENT, and attach evidence across six dimensions: UI, code, durable data, provider execution, persistence/recovery and lineage/actual reuse.

Required audit questions: Does capture preserve canonical identity? Does Map create durable owner-scoped relationships rather than isolated labels? Does Generate consume approved context and return per-source receipts? Does Discover use authorized references without contaminating personal identity? Does Evolve preserve temporal versions and creator-approved change? Can the system distinguish a retrieved reference from a reference actually used in a plate and later reused by the creator?

Audit Thought Query contamination, Tailor parameter/token coverage, Taste Graph connectivity, flywheel transitions, chamber reconciliation, guest identity and blank-account behavior. The audit is read-only until an evidence-backed implementation brief is separately approved. Use a Proof Specimen lifecycle for implementation claims: Requested → Specified → Implemented → Verified → Released, with evidence attached at each transition.

### 114.7 Decisions

- **D114.1 [SOURCE-OBSERVED + PROPOSED]** Existing palette selection and accent override remain the implementation base; the versioned Theme Contract / creator-owned Theme Composer is a proposed extension, not a shipped module.
- **D114.2 [USER-REQUIRED / PROPOSED]** Swatch ID must be stable and preserve ID–color–source–role–theme-version linkage; positional Tailor swatch IDs are insufficient for durable identity.
- **D114.3 [SOURCE-OBSERVED]** MimiQuery is a typed request envelope; user JSON cannot supply its own trusted owner or escalate the runtime permission object.
- **D114.4 [AUDIT FINDING / P0]** Query execution must fail closed when owner or permissions are missing; current engine defaults to all sources/private/mutation and ghost_user when omitted.
- **D114.5 [PROPOSED]** Query relevance ranking is not an authorization/trust score; a separate typed Query Execution Receipt records validation, confirmation, dispatch and actual use.
- **D114.6 [PROPOSED]** Durable Inquiry is distinct from transient MimiQuery; original input and source lineage are preserved, and saving an Inquiry is explicit.
- **D114.7 [USER-REQUIRED]** Pocket handoffs preserve exact object/version and create linked derivatives rather than replacing originals; receiver focus does not imply endorsement.
- **D114.8 [PROPOSED]** Guest generation is ephemeral and bounded; guest-to-account transfer requires preview and explicit owner binding.
- **D114.9 [AUDIT-ONLY]** Capture/Map/Generate/Discover/Evolve remains the product-thesis evaluation frame; no compounding Taste Graph/data moat is assumed without durable relation and reuse evidence.

### 114.8 Acceptance Gates & Open Questions

**P0**
1. Make executeMimiQuery require a validated owner and explicit permissions; remove broad defaults and privileged ghost_user fallback. Test missing UID, guest, anonymous user, signed-in owner and account switch.
2. Prove a structured query cannot change ownerId, allowedSources, includePrivate or allowMutation; blocked sources must be surfaced and excluded.
3. Replace index-derived personal swatch IDs with persistent canonical IDs. Test color reorder, duplicate hex, rename, deletion/recovery and cross-device restoration.
4. Apply a selected swatch by canonical ID and explicit semantic token role; verify the exact CSS/design token changes, computed contrast is valid, and ID/color/provenance remain linked after reload.
5. Ensure query input and Gemini interpretation do not auto-write to MIO, Idiolect, Signature or approved Taste Graph records.
6. Test exact Pocket → Darkroom image resolution, source-version preservation and linked derivative creation; test owner mismatch and unavailable media.
7. Reconcile public visibility with explicit publication authority in all query result and Studio-binding paths.

**P1**
8. Implement a versioned owner-scoped Theme Registry and Tailor Theme Composer: select, preview, save, revisit, edit, rename, version, reapply and recover; preserve local/cloud save states.
9. Add copy-ID and copy-hex affordances for addressable swatches; show source, role, palette/theme version and current token binding.
10. Extend action preview/confirmation/dispatch or remove unsupported declarations for save_to_pocket and open_chamber.
11. Define a durable Query Execution Receipt and prove Studio dispatch, actual consumption and persistence rather than treating a session event as completion.
12. Define and test the Inquiry schema, immutable original input, revisions, evidence links, Inquiry Dossier and explicit save/approval transitions.
13. Verify Pocket → Taste Graph focus and Pocket → Tailor axis navigation on desktop/mobile without implicit approval.
14. Specify guest quotas, provider cost controls, retention, abuse prevention and explicit guest-to-account transfer.
15. Complete the Capture/Map/Generate/Discover/Evolve evidence matrix and compare historical/current zine output against one approved editorial manifest; the specific exemplar-based zine review remains pending the referenced source artifact.
16. Audit Tailor expansion/layout cleanup: keep the established axis navigation, organize chromatic/theme controls coherently, and avoid duplicate or competing palette controls.
17. Adopt a Proof Specimen lifecycle for implementation claims: Requested → Specified → Implemented → Verified → Released, with evidence attached at each transition.

**P2**
16. Add guided palette compatibility checks for light/dark, semantic token roles, materials, typography, layouts and system states.
17. Allow compatible theme previews in Studio and Edition Lightbox while keeping viewer modes and approved edition identity independent.
18. Define Inquiry export/interchange and optional JSON-LD only after the durable Inquiry schema and privacy projection are settled.

**Open questions:** Should a custom theme be global to the application, owner-specific, project-specific, edition-specific, or support explicit scopes for all four? Which token roles may be overridden, and which require computed companion tokens? Are theme edits immediately previewable but only saved after confirmation? Should swatch identity survive when a color is renamed or its source palette is retired? Does a query become an Inquiry only after an explicit save? What minimum evidence is needed before a query-derived interpretation may be proposed to Taste Graph? Should private-source inclusion be a per-query control or a policy derived from the active chamber/owner? Which guest artifacts may be transferred to an account, and how long do unclaimed artifacts remain? What constitutes actual provider use and a completed Studio dispatch receipt? Which referenced zine exemplar should govern the pending historical/current output comparison, and what Tailor layout changes preserve the established axis-navigation model?

**Next priority:** close the Query engine's fail-open permission defaults and stable swatch identity first; then specify the Theme Contract and durable Inquiry lifecycle. Preserve the current nine predefined palettes and existing ThemeProvider compatibility during migration. No application code, billing, provider configuration or production deployment was modified in this documentation update.


## 6. Dated Architecture Changelog & Append-Only Reconciliation Ledger

| Date | Version | Summary of Reconciled Changes & Verification Boundary |
| :--- | :--- | :--- |
| **9 Nov 2026** | `v1.0` | Initial `mimiyou` repo-specific architecture baseline (`D-01`–`D-10`); separated `Nousmimi v0.97` historical lineage from `mimiyou` code authority; flagged `seedDefaults()`, `referenceResolver.ts`, audio ownership, and live Firestore deployment as P0/P1 audits. |
| **10 Nov 2026** | `v1.0` | Maintenance checkpoint against `8b7113fce081` (`main`); observed `livingConstitutionAndPalimpsest.ts`, `scryTelemetryAndVectors.ts`, and `sovereignApiVault.ts`; preserved verification gaps on Edict browser-local persistence and server-side Sovereign enforcement. |
| **11 Nov 2026** | `v1.0` | **Update 100**: Defined Aesthetic Dossier Linguistic Signature (`D100.1–D100.2`), Edition Package multi-rendition manifest (`D100.4–D100.5`), commerce touchpoint distinctions (`D100.6`), and `mimiIntelligenceService.seedDefaults()` blank-account audit (`D100.3`). |
| **12–14 Nov 2026** | `v1.0` | Maintenance checkpoints confirming `8b7113fce081` unchanged on GitHub; reinforced Soundcheck/Scribe exclusive ownership, OS dictation separation, and consent boundaries against implicit thought/transcript ingestion. |
| **15 Nov 2026** | `v1.2` | **Update 101**: Specified structural exemplar separation (`contentAuthority: false`), query-specific Cultural Atlas derivation (`D101.1–D101.3`), Foundational Editions (*Mimi::you*, *Solitairia*, *Psyche and the Feed*), and 12-part zine topology (`D101.4–D101.5`). |
| **16 Nov 2026** | `v1.2` | **Update 102**: Inspected GitHub commit `1fe0871`; documented Sonic Signature (`D102.1–D102.2`), saveable/anchorable Tailor plates (`D102.3`), Colophon imprint (`D102.4`), unified Source Registry (`D102.5`), and Embed previews (`D102.6`). |
| **17 Nov 2026** | `v1.2` | **Update 103**: Shifted launch priority toward reliability & onboarding (`D103.1`), specified Visual Treatments recipe-to-candidate workflow (`D103.2–D103.3`), BYO credential isolation (`D103.4`), voice-cloning deferral (`D103.5`), and Chamber contracts (`D103.6`). |
| **18 Nov 2026** | `v1.2` | **Update 104**: Defined additive `$5 Entry` tier (`D104.1`), verified Firebase Bearer + email-verified AI gateway (`D104.2`, `D104.6`), fail-closed Firestore `mimiyou`/`memeindex` distributed quota ledger (`D104.3`), webhook-governed Stripe state (`D104.4`), and independent Vercel/Firebase/Stripe release gates (`D104.5`). |
| **19 Nov 2026** | `v1.2` | **Update 105 (Proposed) & Update 106 (Verified Foundations)**: Specified Soundcheck/Scribe single-lock + `MediaSynthesisExport` proposals; implemented and tested Proof State (`D106.2`), Public Aperture (`D106.1`), and Editorial Checkpoint (`D106.3`). |
| **20 Nov 2026** | `v1.4` | **Tracks A, B, C Hardening**: Removed MIO `seedDefaults()`, partitioned MIO storage by `ownerId`, quarantined demo specimens; added `verified` / `url_derived` / `placeholder` classification in `referenceResolver.ts`; hardened Soundcheck/Scribe (`D105.1–D105.3`); tagged `billingCatalog.ts` as legacy read-only. |
| **21 Nov 2026** | `v1.4` | **Historical `mimiyou` main reconciliation (`6db1a20`)**: Combined prior-repository PRs #6, #9, #15, #17, #19 and #23 with durable account saves, distributed AI/Stripe guardrails, Proof/Aperture/Checkpoint, Visual Treatments, PWA and Soundcheck/Scribe hardening. Preserved as historical lineage after canonical repository authority moved to `mimiyoustudio`. |
| **21–26 Nov 2026** | `v1.4` | **Updates 107–111**: Recorded sovereign source custody and publication authority; reconciled Silvered Schema, Continuum restoration, Editorial Invariant, Concordance and Context Receipt, six-dimensional Aesthetic Signature, seasonal intelligence, provider-native visual translation modes, independent Tailor/Brand calibration, and six spatial typologies. These remain source/spec observations with explicit production and authorization gates. |
| **28 Nov 2026** | `v1.5` | **Update 112**: Added universal Pocket/Open Desk destination relationships, object-aware Pocket handoffs, a versioned five-item Wardrobe Curatorial Seed migration and truthful Wardrobe→Edit/Proscenium bridges, Colophon Grammar & Vocabulary and Compose terminology, six Edit embed archetypes, optional Cloudflare Flux image routing, Lyria 3 soundtrack generation, and PR #7/#8 npm lockfile repair. Recorded local-first persistence, publication-authority, migration/rights, Cloudflare cost/testing, Proscenium staging and Lyria silent-fallback gaps. |
| **29 Nov 2026** | `v1.6` | **Update 113**: Added Mimi Query Intelligence (global Cmd+K, Concordance-scoped cross-chamber retrieval, addressable swatches and text-only Gemini enrichment), dynamic Public Aperture-backed editorial share cards (portrait/landscape/native, public vs unlisted token/noindex), direct Resend mailing-list opt-in, Vercel Analytics and refreshed PWA icons. Reconciled the original Taste Graph for Culture thesis across Capture/Map/Generate/Discover/Evolve; reopened whole-account blank-state validation for the `ghost_user` legacy migration and synthetic Idiolect fallback; confirmed derived/placeholder URL truth labels; identified new npm manifest/lock drift despite a successful Vercel commit status. Tests and production flows were not run.
| **30 Nov 2026** | `v1.7` | **Update 114**: Reconciled existing Chromatic System/ThemeProvider and Mimi Query implementation with user requirements for a versioned Tailor Theme Composer, stable swatch IDs and semantic token bindings; identified the query engine's fail-open defaults when permissions/UID are omitted; separated transient MimiQuery from proposed durable Inquiry/Inquiry Dossier; specified Query Execution Receipts, query-contamination safeguards, exact object-aware Pocket handoffs, bounded guest generation, and an evidence-based Capture/Map/Generate/Discover/Evolve thesis audit. Theme Composer, durable Inquiry and guest generation remain proposals. |


## Update 115 — Context Colophon, Dual Ledgers & Evidence-to-Edition Continuity
**Date:** 2 December 2026  
**Status:** PROPOSED ARCHITECTURE / NOT VERIFIED IMPLEMENTED  
**Repository baseline:** application source remains `ab15eec6be3f1c0df069853086965050f08e739d`; latest main commits after it are documentation-only. This update records the 2 December architecture discussion and does not claim new application implementation.

### 115.1 Context Colophon — Edition-Level Provenance
Introduce a proposed **Context Colophon** as an edition-level provenance projection connecting the knowledge/research lifecycle to the editorial production lifecycle. It answers: *what informed this edition, what was actually used, who approved it, and which parts of that context are safe to disclose?*

Candidate relationships:
- canonical `inquiry_id` and selected Inquiry revision;
- selected `evidence_ids` with source/version/citation and evidence status;
- approved interpretation or correction references, kept distinct from raw evidence;
- Tailor visual-direction / calibration version actually applied;
- Studio composition or generation run identifier;
- Query Execution Receipt / UsedContext receipt proving which references were dispatched and actually consumed;
- creator approval decision and timestamp;
- resulting `edition_id`, edition revision and publication projection.

The Context Colophon is a derived provenance view, not a new source of truth and not a mechanism for granting access. It must not imply that all Inquiry evidence was used merely because it was available. Distinguish at minimum: considered, selected, dispatched, consumed, excluded, and creator-approved.

**Two disclosure projections are proposed:**
1. **Public Colophon:** concise, allowlisted account of disclosed sources, attribution, selected methods/creative direction and creator-approved provenance. It must pass Public Aperture redaction and publication authorization.
2. **Private Colophon:** richer owner-visible production record, potentially including private source references, query revisions, internal receipts, corrections, exclusions and generation context. It remains account-scoped and is never embedded in public output by default.

Private queries, sensitive notes, unapproved interpretations, hidden Tailor directives, provider credentials/configuration, private source URLs and owner-identifying operational metadata must not leak into the public projection. Public disclosure is a separate creator decision; source availability, source use and source-publication permission are separate states.

### 115.2 Knowledge Ledger and Edition Ledger — Separate Domains, Linked Identity
Formalize two logically separate ledgers; these are proposed data domains, not necessarily separate databases or services.

**Knowledge Ledger** records the research/epistemic lifecycle:
- Inquiry identity and immutable original question;
- query revisions and declared scope;
- canonical source and evidence references;
- observations, citations, source versions and provenance;
- interpretations, uncertainty, corrections and exclusions;
- creator review/approval decisions;
- retrieval, dispatch and actual-use receipts.

**Edition Ledger** records the editorial/artifact lifecycle:
- Studio composition and generation runs;
- selected context bindings and Tailor direction;
- plates, treatments and derivative lineage;
- edition manifests, revisions and export renditions;
- creator editorial checkpoints and approval;
- Public Aperture projection, publication state and circulation history.

The ledgers connect through stable canonical `inquiry_id`, `edition_id`, and explicit many-to-many relationship records. One Inquiry may inform multiple editions; one edition may synthesize multiple inquiries. Neither ledger owns or duplicates the other's canonical records. A link records the relationship and the specific revisions used.

Do not require a single transaction across both domains. Use explicit link states and receipts so partial workflows remain truthful: inquiry exists, evidence is approved, context is selected, generation is dispatched, edition is saved, publication is approved, and publication is confirmed are separate events.

### 115.3 Evidence-to-Edition Lifecycle
Proposed end-to-end flow:

`Question → Inquiry → Evidence → Interpretation/Correction → Creator Review → Context Selection → UsedContext Receipt → Studio Composition → Plates → Edition → Context Colophon → Export → Public Aperture → Circulation`

Key distinctions:
- Evidence is not interpretation.
- Interpretation is not creator approval.
- Retrieved context is not selected context.
- Selected context is not necessarily dispatched context.
- Dispatch is not proof of provider consumption.
- A generation run is not a saved edition.
- A saved edition is not a published edition.
- A public Colophon is not a copy of the private production record.

Each transition should produce a typed event or receipt with actor/owner, object IDs and versions, timestamp, outcome, and relevant permission scope. Failed, partial, retried and cancelled operations must remain distinguishable rather than being overwritten by a later success.

### 115.4 Canonical Relationships & Candidate Contracts
Candidate relationship records:
- `InquiryEvidenceLink(inquiry_id, evidence_id, evidence_version, relation, status)`
- `InquiryEditionLink(inquiry_id, inquiry_revision, edition_id, edition_revision, role)`
- `EditionContextBinding(edition_id, edition_revision, source_id, source_version, binding_role, disposition)`
- `ContextColophon(edition_id, edition_revision, inquiry_links, evidence_links, used_context_receipt_ids, tailor_revision, studio_run_id, approval_id, disclosure_projection)`

These are conceptual contracts, not approved final schemas. Prefer references to canonical objects over embedded duplicate copies. Any immutable snapshot needed for reproducibility should record the source ID and exact version, plus a minimal content/hash snapshot where policy and rights permit.

### 115.5 Privacy, Authorization & Provenance Boundaries
- The Knowledge Ledger is owner-scoped; the Edition Ledger has its own owner and publication lifecycle.
- A cross-ledger link does not transfer ownership or broaden permissions.
- Public Colophon generation must use an explicit allowlist and Public Aperture, never serialize the private Colophon and redact afterward.
- Evidence attribution does not grant reuse rights; analysis permission, generation permission and publication permission remain independent.
- Creator approval is scoped to the exact inquiry/evidence/context/edition revision reviewed. Later edits or new evidence require a new review where materially relevant.
- A receipt must distinguish what was available, selected, dispatched, consumed, rejected or excluded.
- Public editions must remain reproducible from their approved manifest without exposing private query history or unrelated account context.

### 115.6 Decisions
- **D115.1 [PROPOSED]** Context Colophon is an edition-level provenance projection connecting Inquiry, Evidence, Tailor, Studio, actual-use receipts, approval and Edition.
- **D115.2 [PROPOSED]** Maintain separate Knowledge Ledger and Edition Ledger domains, linked by canonical IDs and explicit versioned relationship records.
- **D115.3 [PROPOSED]** Support one-to-many and many-to-many Inquiry–Edition relationships without duplicating canonical evidence or edition records.
- **D115.4 [PROPOSED]** Public and private Colophons are separate projections; public output is allowlisted through Public Aperture.
- **D115.5 [REQUIRED INVARIANT]** Availability, selection, dispatch, consumption, approval, saving and publication are distinct lifecycle states.
- **D115.6 [REQUIRED INVARIANT]** Cross-ledger references never imply ownership transfer, permission inheritance or publication consent.
- **D115.7 [PROPOSED]** Preserve partial/failure/retry states through typed receipts rather than collapsing them into a generic completed state.

### 115.7 Acceptance Gates & Open Questions
**P0**
1. Define owner-scoped authorization for both ledgers and every cross-ledger read/write.
2. Prove public Colophon is constructed from an allowlist; test private query text, private URLs, Tailor directives, unapproved interpretations, provider metadata and owner identifiers for leakage.
3. Ensure a Colophon lists only context with an evidence-backed selection/dispatch/consumption state; never infer use from retrieval alone.
4. Bind creator approval to exact Inquiry, Evidence, context and Edition revisions; invalidate or require renewed approval after material changes.
5. Test one Inquiry informing multiple Editions and one Edition combining multiple Inquiries without duplicating canonical records.
6. Preserve separate saved-local, saved-cloud, generation, export and published states in the Edition Ledger.

**P1**
7. Finalize the Knowledge Ledger event vocabulary and evidence/interpretation/correction model.
8. Finalize the Edition Ledger manifest, plate/derivative lineage and export rendition model.
9. Define Query Execution Receipt versus UsedContext receipt responsibilities; avoid two receipts claiming the same event without a clear relationship.
10. Define Context Colophon public/private schemas and versioning.
11. Add a provenance inspector that explains why each disclosed source appears and which exact edition component it informed.
12. Specify retention, deletion and tombstone behavior when a source is removed or permission is revoked after an edition was created.

**Open questions:** Should the Knowledge Ledger and Edition Ledger be separate collections/services or logical domains within existing persistence? Which events must be immutable and which can be corrected by superseding records? What is the minimum evidence needed to call a source “consumed” by a provider? Should a Colophon disclose source titles, canonical links, citations, methods, or only creator-selected subsets? How should public editions behave when a cited source later becomes unavailable or its reuse permission changes? Can an edition be republished with a new Colophon projection without changing its creative content, and how is that revision represented? Which existing Public Aperture allowlist can be reused without exposing internal ledger structure?

**Next priority:** close Update 114's Query authorization and stable swatch-ID P0 issues; then specify the two ledger contracts and Context Colophon as a single evidence-to-edition vertical slice. Theme Composer, durable Inquiry, both ledgers and Context Colophon remain proposed until source and runtime evidence demonstrate implementation. No application code, provider configuration, billing state or production deployment was changed in this update.


| **2 Dec 2026** | `v1.8` | **Update 115**: Added proposed Context Colophon with distinct public/private projections; separated Knowledge Ledger (Inquiry/evidence/interpretation/approval/provenance) from Edition Ledger (Studio/plates/editions/export/publication), linked by canonical IDs and versioned relationship records; defined evidence-to-edition lifecycle and explicit states for considered/selected/dispatched/consumed/approved/saved/published. Added privacy, authorization, partial-failure, reproducibility and acceptance gates. All Update 115 structures remain proposed; application-source baseline remains `ab15eec`, and no application implementation is claimed. |
