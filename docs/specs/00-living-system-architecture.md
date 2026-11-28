# Mimi::you — Living System Architecture

- **Repository**: `avawitty/mimiyoustudio` (private, canonical repository since 24 November 2026; branch `main`)
- **Document Version**: `v1.5` · **28 November 2026** *(reconciled to canonical `main` `8f5251c` after PRs #7 and #8)*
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

## CURRENT_SYSTEM_TRUTH — Release & Implementation Memory (28 November 2026)

Historical prior-repository `main` baseline (`avawitty/mimiyou`, commit `6db1a20`) included PR #6 (Mimi/Gemini key separation), PR #9 (Firebase gRPC remediation), PR #15 (site JSON-LD & sitemap), PR #17 (MIO sample quarantine & URL provenance), PR #19 (scoped Pocket Editorial Baton deployed on `www.mimi.you`), PR #23 (Sovereign implementation memory & `scripts/compile-sovereign-brief.mjs`), and durable account saves + Tailor axis-chip navigation (`durableRecords.ts`, `collectionPersistence.ts`, `tailorPersistence.ts`, `userStatePersistence.ts`, `workspaceRecords.ts`). This remains historical evidence, not the current repository head.

That prior-repository merge combined its historical lineage with distributed AI/Stripe guardrails (`aiAccessControl.ts`, `distributedAiUsageStore.ts`, `stripeCommerceService.ts`), Proof State / Public Aperture / Editorial Checkpoint (`Update 106`), Visual Treatments, PWA Pocket Edition, Onboarding Doll compromise, owner-partitioned MIO isolation, explicit `verified` / `url_derived` / `placeholder` URL provenance, and Soundcheck / Scribe hardening (`Update 105`).

See also: [generated Sovereign build brief](../architecture/sovereign-build-brief.md), [Sovereign handoff](../architecture/sovereign-handoff.jsonld), [Sovereign observations](../architecture/sovereign-observations.json), and [2026-11-21 handoff reconciliation](../reviews/2026-11-21-handoff-reconciliation.md).

**Current canonical source (28 November 2026):** `avawitty/mimiyoustudio` private `main` is at [commit `8f5251cb965be752f239aa95a94e3bd8f632ba9d`](https://github.com/avawitty/Mimiyoustudio/commit/8f5251cb965be752f239aa95a94e3bd8f632ba9d), merge commit for PR #8. Same-day source changes add the canonical Pocket/Open Desk destination registry, object-aware Pocket handoffs, Colophon Grammar & Vocabulary with the `Lift` → `Compose` terminology change, Edit embed archetypes and focused-item previews, optional Cloudflare Workers AI image generation via Flux 1 Schnell, and Lyria 3 clip/full soundtrack routing. PRs [#7](https://github.com/avawitty/Mimiyoustudio/pull/7) and [#8](https://github.com/avawitty/Mimiyoustudio/pull/8) are merged. The code merge commit `8f5251c` has a Vercel status `success`; documentation-only reconciliation commits `bb014506`, `2707012` and `8bc870` update this specification without application-source changes. The latest documentation-only commit `8bc870b2f84d99780949528905e89f4e7fe78c29` had a Vercel status `pending` at inspection. PR #8 reports local `npm ci` and `npm run build` success. In this maintenance pass, `package.json` and `package-lock.json` root dependency/devDependency maps were compared and matched exactly. No test suite or production smoke test was run here.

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
- **Provider Routing Separation (`Update 112`)**: Cloudflare Flux is only an optional text-to-image route for eligible managed free-tier requests without visual references or high-resolution requirements; native visual-reference translation remains on the Gemini path. Lyria 3 is output-audio generation and remains separate from Soundcheck/Scribe input capture.

---

## 3. Verified Module Inventory & Actual Code Paths

The original inventory was verified on **20 November 2026** and this table is reconciled against canonical `main` commit `8f5251c` on **28 November 2026**. `SOURCE-OBSERVED` denotes source inspection; test files listed below were not executed during this maintenance pass.

### 3.1 Presentation Layer & Chambers (`src/components/`)
| Chamber / Role | Verified Workspace Paths |
| :--- | :--- |
| **Root Shell & Navigation** | `src/App.tsx`, `src/components/NavigationMenu.tsx`, `src/components/FolioHeader.tsx`, `src/components/RibbonIndex.tsx`, `src/components/DevicePreviewToggle.tsx`, `src/components/ElevatorLoader.tsx` |
| **Studio / Worktable** | `src/components/InputStudio.tsx`, `src/components/StudioCommandBar.tsx`, `src/components/StudioContextPanel.tsx`, `src/components/StudioInstrumentDrawer.tsx`, `src/components/StudioReferenceTray.tsx`, `src/components/WorkbenchFold.tsx`, `src/components/UniversalAttachmentDrawer.tsx` |
| **Tailor (Identity & Taste Calibration)** | `src/components/TailorChamber.tsx`, `src/components/SonicSignatureTailorControl.tsx`, `src/components/StructuredPlateEditorModal.tsx`, `src/components/PlateNavigator.tsx`, `src/components/AnchorsDrawer.tsx` |
| **Audio / Soundcheck / Scribe** | `src/components/AudioSessionController.tsx`, `src/components/VoiceRecorderModal.tsx`, `src/components/VoiceMemoPlayer.tsx`, `src/components/SonicDecouplingPlayer.tsx`, `src/components/SonicColophonBar.tsx` |
| **Taste Graph, MIO & Aesthetic Dossier** | `src/components/TasteGraphChamber.tsx`, `src/components/AestheticDossier.tsx`, `src/components/MioApprovalGatewayModal.tsx`, `src/components/MioProvenanceTracerModal.tsx`, `src/components/ObjectDossierDrawer.tsx`, `src/components/CelestialCalibrationPlate.tsx` |
| **Scry & Analysis Plates** | `src/components/ScryChamber.tsx`, `src/components/AnalysisDisplay.tsx`, `src/components/CulturalAtlasView.tsx`, `src/components/BiosemioticsPlateComponent.tsx`, `src/components/SemioticTouchpointsPlate.tsx`, `src/components/MirrorSpecimenPlateComponent.tsx`, `src/components/ScreenwriteEditorModal.tsx`, `src/components/CoverCompositeMonograph.tsx`, `src/components/DailyTransmission.tsx` |
| **Darkroom & Visual Treatments** | `src/components/DarkroomView.tsx`, `src/components/TreatmentExtractorPanel.tsx`, `src/components/TreatmentCabinetPanel.tsx`, `src/components/TreatmentBatchPanel.tsx`, `src/components/VisualTreatmentsDrawer.tsx`, `src/components/Visualizer.tsx` |
| **Pocket, Shelf, Archive & Wardrobe** | `src/components/Pocket.tsx`, `src/components/PocketReferencePicker.tsx`, `src/components/PocketEditionInstallStrip.tsx`, `src/components/Shelf.tsx`, `src/components/ArchiveView.tsx`, `src/components/ArchiveVaultPanel.tsx`, `src/components/ArtifactBoxDrawer.tsx`, `src/components/MediaManagerDrawer.tsx`, `src/components/WardrobeChamber.tsx`, `src/components/ContinuumDrawer.tsx`, `src/components/MotionBriefDrawer.tsx` |
| **Obsidian Mirror, Shadow Memory & Focus** | `src/components/ObsidianMirror.tsx`, `src/components/ObsidianMuseFlipToolbar.tsx`, `src/components/ShadowMemoryView.tsx`, `src/components/FocusPomodoroTimer.tsx`, `src/components/FormatFluidPlate.tsx`, `src/components/InlineStickyNoteCard.tsx`, `src/components/InlineStickyNoteComposer.tsx`, `src/components/InlineStickyTray.tsx`, `src/components/AnnotationMargin.tsx`, `src/components/FloatingSelectionPin.tsx`, `src/components/EvidenceDrawer.tsx` |
| **The Edit, Proscenium, Clique & Salon** | `src/components/TheEditChamber.tsx`, `src/components/SourceRegistryModal.tsx`, `src/components/EmbedPreviewModal.tsx`, `src/components/PublicEmbedCard.tsx`, `src/components/ProsceniumView.tsx`, `src/components/CuratorialSalon.tsx`, `src/components/CliqueRadar.tsx`, `src/components/DigestComposer.tsx`, `src/components/EditorialCard.tsx`, `src/components/CuratorNote.tsx` |
| **Export, Reader & Public Aperture** | `src/components/ExportChamber.tsx`, `src/components/ExportDistributionPanels.tsx`, `src/components/PublishedZineReader.tsx`, `src/components/PublicEmbedCard.tsx`, `src/components/StandaloneEmbedView.tsx`, `src/components/EmbedPreviewModal.tsx`, `src/components/ShareSheet.tsx`, `src/components/ZineCard.tsx`, `src/components/ZineExportModal.tsx`, `src/components/ZineLayoutEditor.tsx`, `src/components/ZineSignalModal.tsx`, `src/components/PressProofLightbox.tsx`, `src/components/PublicationCard.tsx`, `src/components/CirculateModal.tsx` |
| **Cross-Chamber Destinations & Reference Retrieval** | `src/components/DestinationControls.tsx`, `src/components/PocketReferencePicker.tsx`, `src/components/FormatFluidPlate.tsx`, `src/components/Visualizer.tsx`, plus integrations in Pocket, Scry, Wardrobe, The Edit, Aesthetic Dossier, Darkroom, Studio and publication cards |
| **Onboarding, Identity, Governance & Billing UI** | `src/components/OnboardingModal.tsx`, `src/components/FirstVisitInvitationModal.tsx`, `src/components/AddToHomeScreenModal.tsx`, `src/components/BioFragmentMergeModal.tsx`, `src/components/IdentityShareModal.tsx`, `src/components/UserProfileView.tsx`, `src/components/ColophonChamber.tsx`, `src/components/FieldGuideModal.tsx`, `src/components/SystemManualModal.tsx`, `src/components/EditorialCheckpointModal.tsx`, `src/components/ContextReceiptModal.tsx`, `src/components/MembershipUpgradeModal.tsx`, `src/components/StripeSubscriptionModal.tsx`, `src/components/SovereignBenefitsDisplay.tsx`, `src/components/SovereignEscapeModal.tsx`, `src/components/UsageInsightsDashboard.tsx`, `src/components/MimiWordmark.tsx` |

### 3.2 Hooks & Domain Utilities (`src/hooks/`, `src/utils/`)
- **Hooks (`src/hooks/`)**: `useRecorder.ts`, `useAutoSave.ts`, `usePWAInstall.ts`.
- **Audio & Media Contracts**: `src/utils/audioSessionController.ts`, `src/utils/attachmentLogic.ts`, `src/utils/mediaCapabilityContract.ts`, `src/utils/soundscapeEngine.ts`, `src/utils/haptics.ts`.
- **Editorial Contracts & Governance**: `src/utils/chamberContract.ts`, `src/utils/proofState.ts`, `src/utils/publicAperture.ts`, `src/utils/editorialCheckpoint.ts`, `src/utils/livingConstitutionAndPalimpsest.ts`, `src/utils/canonPack.ts`, `src/utils/circulationVisibility.ts`, `src/utils/firstVisitInvitation.ts`, `src/utils/onboardingIdentityCompromise.ts`, `src/utils/pocketEditionPwa.ts`.
- **Studio, Plates, References & Export**: `src/utils/studioSessionCompiler.ts`, `src/utils/studioSubmissionCompiler.ts`, `src/utils/studioInstrumentRegistry.ts`, `src/utils/referenceCompiler.ts`, `src/utils/treatmentCompiler.ts`, `src/utils/plateIntelligence.ts`, `src/utils/editorialIntelligence.ts`, `src/utils/editIntelligenceDesk.ts`, `src/utils/zineLogic.ts`, `src/utils/zinePersistence.ts`, `src/utils/zineResearchIntelligence.ts`, `src/utils/zineShare.ts`, `src/utils/exportRenderer.ts`, `src/utils/exportUtils.ts`, `src/utils/contactSheetPresets.ts`.
- **Cross-Chamber Destination & Handoff Contracts**: `src/utils/destinationRegistry.ts` (canonical Pocket/Open Desk relations, owner scope, local-first registry and worktable hydration), `src/utils/interiorContinuity.ts` (`PocketObjectHandoff`, source truth descriptors, owner validation and target routing).
- **Domain Telemetry, Celestial, Wardrobe & UI Calibration**: `src/utils/scryTelemetryAndVectors.ts`, `src/utils/wardrobeIntelligence.ts`, `src/utils/wardrobeDefaults.ts`, `src/utils/omniLoopDefaults.ts`, `src/utils/celestialAuthorization.ts`, `src/utils/celestialEphemeris.ts`, `src/utils/celestialLogic.ts`, `src/utils/celestialProvider.ts`, `src/utils/refractionLogic.test.ts`, `src/utils/starTagLedger.ts`, `src/utils/identityManifests.ts`, `src/utils/sovereignApiVault.ts`, `src/utils/pomodoroTimer.ts`, `src/utils/browserDetection.ts`, `src/utils/editorialFrequency.ts`, `src/utils/motifPulseOct27.ts`, `src/utils/elevatorOptical.test.ts`, `src/utils/contrastCheck.test.ts`.

### 3.3 Core Services & Types (`src/services/`, `src/types/`)
- **Core Intelligence & Provenance**: `src/services/mimiIntelligenceService.ts`, `src/services/referenceResolver.ts`, `src/services/idiolectService.ts`, `src/services/biosemiotics.ts`, `src/services/characterPipeline.ts`, `src/services/geminiService.ts`, `src/services/controlledOverflow.ts`.
- **Storage, Sonic & Social**: `src/services/localArchive.ts`, `src/services/idbVault.ts`, `src/services/publication.ts`, `src/services/workspaceRecords.ts`, `src/services/sonicSignatureService.ts` (Lyria 3 default clip model and per-edition sonic settings), `src/services/friendSystem.ts`.
- **Auth, Security & Commerce**: `src/services/firebase.ts`, `src/services/firebaseConfig.ts`, `src/services/firestoreV2AuthPoC.ts`, `src/services/aiAccessControl.ts`, `src/services/distributedAiUsageStore.ts`, `src/services/stripeCommerceService.ts`, `src/services/commerceClient.ts`, `src/services/billingCatalog.ts` *(legacy grandfathered lookup only)*, `src/data/commercialCatalog.ts`.
- **Shared Contracts**: `src/types.ts`, `src/types/mimiIntelligence.ts`, `src/types/sonicSignature.ts`.

### 3.4 Backend & API Routes (`server.ts`, `api/server.ts`)
- **Health & Access/Admin**: `GET /api/health`, `GET /api/ai/access-status`, `GET/POST /api/admin/ai-controls`.
- **Gemini & Media Execution (Guarded)**: `POST /api/gemini/zine`, `/api/gemini/enrich-specialized-plates`, `/api/gemini/transcribe` *(fails honestly with `503` when unconfigured; zero fabricated transcripts)*, `/api/gemini/fast-spark`, `/api/gemini/tailor-commencer`, `/api/gemini/brand-dossier`, `/api/scrape/opengraph`, `/api/gemini/task-intelligence`, `/api/gemini/analyze-media`, `/api/gemini/sonic-decouple`, `/api/gemini/idiolect-synthesize`, `/api/gemini/generate-image`, `/api/gemini/edit-image`, `/api/character/generate-base-doll`, `/api/character/generate-code-doll`, `/api/gemini/generate-video`, `/api/gemini/tts`, `/api/gemini/music`, `/api/gemini/chat`, `/api/gemini/season-report`, `/api/gemini/omen`, `/api/gemini/taste-manifesto`, `/api/gemini/clinical-audit`, `/api/gemini/scry-discover`, `/api/gemini/embeddings`, `/api/gemini/darkroom-read`, `/api/gemini/treatment-coherence`, `/api/gemini/mirror-reading`, `/api/edit/generate`, `/api/zines/:zineId/plates/:plateId/regenerate-text`, `/api/zines/:zineId/plates/:plateId/regenerate-image`.
- **Publishing, Embeds, Celestial & Commerce**: `POST /api/edit/publish`, `GET /api/embed/:token`, `GET /api/specimens/search`, `POST /api/celestial/calibrate`, `POST /api/publications/publish`, `GET /api/publications/:slugOrToken`, `GET /api/stripe/config-status`, `GET /api/stripe/admin-diagnostics`, `POST /api/stripe/create-checkout-session`, `POST /api/stripe/create-portal-session`, `GET /api/stripe/verify-session`, `GET /api/commerce/me`, `POST /api/commerce/placements/:placementId/submit`, `POST /api/commerce/placements/:placementId/transition`, `POST /api/commerce/mimi-keys`, `POST /api/commerce/mimi-keys/:keyId/revoke`.

**Media-provider routing observed at `server.ts` / `aiAccessControl.ts`:** `/api/gemini/generate-image` uses tier-aware Gemini image models. If Cloudflare credentials are configured, a managed free-tier text-only request with no references and no 2K/4K/Studio-quality requirement may use `cloudflare/flux-1-schnell` first; failures fall back to Gemini. Cloudflare is excluded when visual references are attached or BYOK is active. The pricing ledger currently records Flux at zero per-image micros, which is not independent proof of zero provider/account cost. `/api/gemini/music` streams `lyria-3-clip-preview` for clips and `lyria-3-pro-preview` for full-length mode; the managed minimum tier is Atelier, with personal BYOK allowed by policy.

### 3.5 Verification Suites (`src/**/*.test.ts`, `tests/*.test.ts`)
- **Unit Suites (`src/`)**: `mimiIntelligenceService.test.ts`, `referenceResolver.test.ts`, `audioSessionController.test.ts`, `idiolectService.test.ts`, `geminiService.test.ts`, `geminiApiKey.test.ts`, `annotations.test.ts`, `controlledOverflow.test.ts`, `firebaseConfig.test.ts`, `idbVault.test.ts`, `storagePreservation.test.ts`, `studioPaletteSync.test.ts`, plus domain utility tests (`actsCarouselMedia`, `attachmentLogic`, `browserDetection`, `canonPack`, `celestialAuthorization`, `celestialEphemeris`, `chamberContract`, `chromaticAndEditorialCase`, `circulationVisibility`, `contrastCheck`, `editIntelligenceDesk`, `editorialCorrectness`, `editorialIntelligence`, `elevatorOptical`, `exportRenderer`, `firstVisitInvitation`, `foundationalZines`, `generationConfig`, `identityAndDarkroom`, `livingConstitutionAndPalimpsest`, `mediaCapabilityContract`, `motifPulseOct27`, `note04_studio`, `plateIntelligence`, `pomodoroTimer`, `refractionLogic`, `scryAndSovereignVault`, `starTagLedger`, `studioSessionCompiler`, `treatmentCompiler`, `wardrobeIntelligence`, `worktableAudit`, `zineLogic`, `zineNote03`, `zinePersistence`, `zineShare`).
- **Integration & Contract Suites (`tests/`)**: `universal-destinations.test.ts` (5 test cases present), `object-aware-pocket-handoffs.test.ts` (6), `studio-composer-refinement.test.ts` (6), `vertical-slice-i-continuity.test.ts` (6), `free-tier-model-routing.test.ts` (2), `ai-access-and-billing-security.test.ts`, `distributed-commerce-and-cancellation.test.ts`, `firestore-v2-auth-poc.test.ts`, `firestore-v2-rules.emulator.test.ts`, `folio-navigation-and-edit.test.ts`, `motif-pulse-nov17.test.ts`, `multi-instance-distributed-ai-guardrails.test.ts`, `onboarding-and-doll-compromise.test.ts`, `post-correction-intelligence-validation.test.ts`, `proof-aperture-checkpoint.test.ts`, `publication-routes.test.ts`, `server.test.ts`, `stripe-commerce-architecture.test.ts`, `studio-multimodal-lenses-treatments.test.ts`, `zine-intelligence-reference-correction.test.ts`.

---

## 4. Implementation Status vs. Unresolved Gaps

| Subsystem / Deliverable | Primary Source & Tests | Current Status | Remaining Unresolved Gaps |
| :--- | :--- | :--- | :--- |
| **Blank-Account MIO Isolation (`D-04`, `D-05`, `D100.3`)** | `mimiIntelligenceService.ts` + `.test.ts`, `MioApprovalGatewayModal.tsx`, `TasteGraphChamber.tsx` | `WORKSPACE-VERIFIED` | Cross-device cloud sync for MIO objects remains browser-local (`localStorage` partitioned by `ownerId`). |
| **Reference Resolver Provenance (`D-07`)** | `referenceResolver.ts` + `.test.ts`, `types.ts`, `localArchive.ts` | `WORKSPACE-VERIFIED` | `validateMediaLink` infers media type via file extensions (`extension_inferred`); real server-verified OpenGraph/MIME inspection requires `/api/scrape/opengraph` during active attachment. |
| **Soundcheck / Scribe Hardening (`Update 105`)** | `audioSessionController.ts` + `.test.ts`, `AudioSessionController.tsx`, `VoiceRecorderModal.tsx`, `useRecorder.ts`, `InputStudio.tsx`, `geminiService.ts`, `server.ts` (`/api/gemini/transcribe`) | `WORKSPACE-VERIFIED` (code & HTTP/controller tests) | Physical hardware microphone contention across Safari/iOS/Android browsers and real-device Gemini audio transcription still require live hardware/deployed verification. |
| **Proof State (`Update 106`)** | `proofState.ts`, `TailorChamber.tsx`, `InputStudio.tsx`, `ContextReceiptModal.tsx`, `tests/proof-aperture-checkpoint.test.ts` | `WORKSPACE-VERIFIED` | Multi-device cloud synchronization for proof revisions (`saved_cloud`) unverified in live `memeindex`. |
| **Public Aperture (`Update 106`)** | `publicAperture.ts`, `server.ts`, `PublishedZineReader.tsx`, `ExportDistributionPanels.tsx`, `tests/proof-aperture-checkpoint.test.ts` | `WORKSPACE-VERIFIED` | Live CDN/Vercel iframe CSP header & external embed host behavior (`PROD-UNVERIFIED`). |
| **Editorial Checkpoint (`Update 106`)** | `editorialCheckpoint.ts`, `EditorialCheckpointModal.tsx`, `InputStudio.tsx`, `ExportChamber.tsx`, `MembershipUpgradeModal.tsx` | `WORKSPACE-VERIFIED` | Production ledger durability and live Stripe confirmation flow (`PROD-UNVERIFIED`). |
| **Linguistic Signature / Idiolect (`Update 100`)** | `idiolectService.ts` + `.test.ts`, `localArchive.ts` (`getLocalLinguisticSignature`) | `SOURCE-OBSERVED` *(partial gap)* | **`localArchive.ts:3577` still falls back to `generateDefaultLinguisticSignature(uid)` when local storage is empty**, creating sample writing metrics for blank accounts until refactored to an explicit empty/uncalibrated state; passive Scribe embedding sync remains `PROPOSED`. |
| **Visual Treatments (`Update 103`)** | `treatmentCompiler.ts`, `TreatmentExtractorPanel.tsx`, `TreatmentCabinetPanel.tsx`, `tests/motif-pulse-nov17.test.ts` | `WORKSPACE-VERIFIED` | Durable cloud object storage for raw treatment originals and generated candidates `PROD-UNVERIFIED`. |
| **Sonic Signature (`Update 102`)** | `sonicSignatureService.ts`, `SonicSignatureTailorControl.tsx` | `SOURCE-OBSERVED` | Persists generated audio data URLs in browser `localStorage`; `allowRefraction` is not yet enforced server-side against recipient derivation endpoints. |
| **Auth AI Gateway, Quotas & Stripe (`Update 104`)** | `aiAccessControl.ts`, `distributedAiUsageStore.ts`, `stripeCommerceService.ts`, `commercialCatalog.ts`, `billingCatalog.ts`, `firestore.rules` | `WORKSPACE-VERIFIED` (local/mocked tests) | Canonical main is now `8f5251c`; run `firestore-v2-rules.emulator.test.ts` against the emulator and deploy `firestore.rules` + `firestore.indexes.json` to the intended live `mimiyou`/`memeindex` only after review. Live Stripe price IDs, webhook activation, and entitlement settlement remain `PROD-UNVERIFIED`; do not infer activation from catalog presence. |
| **Canonical Destination Registry & Controls (`Update 112`)** | `destinationRegistry.ts`, `DestinationControls.tsx`, `PocketReferencePicker.tsx`, `tests/universal-destinations.test.ts` | `SOURCE-OBSERVED` (5 test cases present; not rerun) | LocalStorage is written synchronously and cloud persistence is asynchronous through `workspaceRecords.save`; failures are swallowed and no durable-save receipt is surfaced. `publicationAuthorized` currently falls back to `visibility === 'public'` when omitted; separate visibility from explicit publication approval. Test stale-version/conflict handling and authenticated/guest isolation. |
| **Pocket Object Handoff (`Update 112`)** | `interiorContinuity.ts`, `Pocket.tsx`, `ArchiveView.tsx`, `App.tsx`, `DarkroomView.tsx`, `tests/object-aware-pocket-handoffs.test.ts` | `SOURCE-OBSERVED` (6 test cases present; not rerun) | Owner checks and non-fabricated media labels are present; still verify cross-account behavior in a running session, stale/deleted source handling, and downstream authorization before generation or publication. |
| **Studio Scribe → Compose (`Update 112`)** | `InputStudio.tsx`, `ColophonChamber.tsx`, `colophonData.ts`, `editorialCheckpoint.ts`, `tests/studio-composer-refinement.test.ts` | `SOURCE-OBSERVED` (6 test cases present; not rerun) | Scribe draft inspection is distinct from Compose/checkpoint generation. Verify real draft persistence/recovery and provider execution. Lyria 402 fallback currently returns a fixed silent WAV while labeling it as a local fallback synthesizer; replace with an honest unavailable state. |
| **Edit Embed Archetypes (`Update 112`)** | `editIntelligenceDesk.ts`, `TheEditChamber.tsx`, `EmbedPreviewModal.tsx`, `PublicEmbedCard.tsx`, `editIntelligenceDesk.test.ts` | `SOURCE-OBSERVED` (7 test cases present; not rerun) | Six archetypes and single-item/full-edit preview scope are present. Hosted Edit publication remains fail-closed until durable owner-authorized source grants and revocation exist; archetype inference is not verification of product facts or rights. |
| **Cloudflare Workers AI & Tiered Image Routing (`Update 112`)** | `server.ts`, `aiAccessControl.ts`, `.env.example`, `tests/free-tier-model-routing.test.ts` | `SOURCE-OBSERVED` (routing tests present; configured Cloudflare HTTP path not tested) | Flux is optional and excluded for reference-conditioned/high-resolution/BYOK runs. Validate provider success/failure, quota accounting, cost ledger accuracy, output durability and error/fallback receipts. |
| **Lyria 3 Sonic Output (`Update 112`)** | `sonicSignatureService.ts`, `geminiService.ts`, `server.ts`, `aiAccessControl.ts` | `SOURCE-OBSERVED` | Clip/full model selection and Atelier managed-tier policy are present. Generated audio data URLs remain local-state oriented; 402 silent placeholder must not be represented as generated music. Distinct from input capture/transcription. |
| **Dependency & Deployment Continuity (`PR #7`, `PR #8`)** | `package.json`, `package-lock.json`, PRs [#7](https://github.com/avawitty/Mimiyoustudio/pull/7) and [#8](https://github.com/avawitty/Mimiyoustudio/pull/8) | `SOURCE-OBSERVED` + `PR-REPORTED` + latest Vercel status `success` | Root dependencies and devDependencies match exactly. PR #8 reports local `npm ci` and `npm run build` success; this pass did not rerun them or smoke-test production. Keep manifest/lock synchronization as a required CI gate. |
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
- **`D100.3` [CLOSED IN WORKSPACE · 20 Nov 2026]**: Removed `this.seedDefaults()` from `mimiIntelligenceService.ts` constructor, partitioned storage by `ownerId`, preserved untouched legacy v1 sample quarantine on disk, and moved demo fixtures into read-only `getDemoPreviewObjects()`. *(Note: `localArchive.ts:getLocalLinguisticSignature` fallback remains an open follow-up item.)*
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

PR #7 fixed an npm lockfile mismatch that made Vercel npm ci fail because d3, @types/d3, @vercel/analytics, jspdf and transitive dependencies were absent from the lockfile. The Cloudflare/model-routing commit later reintroduced lock drift; PR #8 resynchronized package-lock.json again. Both PRs are merged. At current main, package.json and the lockfile root dependency maps match exactly, and the latest Vercel status check is success. PR #8's description reports local npm ci and npm run build success. No test suite or production smoke test was rerun here. The public/assets/aistudio sample image and Wardrobe CSV are development/showcase fixtures; the CSV marks sample garments as demo specimens and records several unverified product fields. They must not become user-owned personal inventory or approved taste by default.

### 112.8 Decisions, acceptance gates and open questions

- **D112.1 [SOURCE-OBSERVED]**: Pocket and Open Desk are independent relationships over a canonical object; toggling destinations does not duplicate or delete the source.
- **D112.2 [SOURCE-OBSERVED]**: Open Desk is a retrieval/worktable relation that compiles into Studio references; it does not itself approve publication or authorize every downstream use.
- **D112.3 [SOURCE-OBSERVED]**: Pocket handoffs carry concrete source identity and owner to Darkroom/Taste Graph/Tailor; receiver owner validation is required and no handoff auto-approves a source.
- **D112.4 [SOURCE-OBSERVED]**: Scribe saves an inspectable draft; Compose opens the generation checkpoint. Terminology is now part of the Colophon house lexicon.
- **D112.5 [SOURCE-OBSERVED]**: Edit embed archetypes describe presentation scope, not factual verification or rights.
- **D112.6 [SOURCE-OBSERVED]**: Cloudflare Flux is an optional text-only image provider route; native visual references remain on Gemini's multimodal path.
- **D112.7 [SOURCE-OBSERVED]**: Lyria 3 output soundtrack generation is distinct from Soundcheck/Scribe input audio capture.
- **D112.8 [PR-REPORTED / CI-OBSERVED]**: npm manifest/lockfile drift was repaired by merged PR #8; local npm install/build pass is PR-reported, and the latest Vercel status check is success.

**Acceptance gates:** surface local-versus-cloud save state and retry destination-registry failures; remove visibility-derived publication authorization; test public-but-not-authorized and private-but-authorized cases; test stale source versions and cloud/local conflict handling; verify guest and authenticated owner isolation; test Open Desk selection, Context Receipt and public redaction; validate Pocket handoff across account switch and deleted source; confirm Scribe draft restoration and Compose checkpoint behavior; test all six Edit archetypes and hosted publication fail-closed behavior; mock Cloudflare configured success, timeout, provider error and Gemini fallback; reconcile Cloudflare actual usage against the zero-cost ledger; validate Lyria clip/full output and replace the silent 402 fallback; confirm audio asset durability and rights/refraction enforcement; run npm ci, lint, build and the full test suite in CI; smoke-test the deployed app and Firebase/Stripe flows separately.

**Open questions:** Should destination registry saves expose saved_local, saved_cloud and save_error states? What is the explicit approval API for public destination relationships? How are simultaneous cloud/local updates reconciled beyond updatedAt? Does Open Desk's default inferred intent/fidelity/influence (including influence strength 80) need a creator-editable preflight? Is Cloudflare's actual account pricing/quota consistent with the zero-cost model ledger? Should Cloudflare output be persisted to object storage rather than retained as a data URL? What is the approved audible fallback when Lyria is unavailable? How are generated audio rights and recipient refraction enforced? When will /api/edit/publish move beyond its intentional 503? Are AI Studio seed assets always quarantined from personal memory and production import?

Next priority: harden destination authority/persistence, correct the Lyria silent-fallback truth state, and add configured Cloudflare provider tests; then run the full install/build/test matrix and live smoke checks. Preserve the existing Soundcheck/Scribe, Public Aperture, Proof State and commerce release gates. No user data, live billing, provider secrets, or production deployment was changed in this documentation reconciliation.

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
| **28 Nov 2026** | `v1.5` | **Update 112**: Added universal Pocket/Open Desk destination relationships, object-aware Pocket handoffs, Colophon Grammar & Vocabulary and Compose terminology, six Edit embed archetypes, optional Cloudflare Flux image routing, Lyria 3 soundtrack generation, and PR #7/#8 npm lockfile repair. Recorded local-first persistence, publication-authority, Cloudflare cost/testing and Lyria silent-fallback gaps. |
