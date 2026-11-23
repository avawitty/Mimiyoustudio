# Mimi::you — Living System Architecture

- **Repository**: `avawitty/mimiyou` (private, branch `main`)
- **Document Version**: `v1.4` · **21 November 2026** *(reconciled merge with `main` `6db1a20`)*
- **Cross-Repository Authority**: `avawitty/mimiyou` source code and test suites govern all implementation claims. Earlier `avawitty/Nousmimi` (`v0.97`) documents remain historical product-context lineage only.
- **Evidence & Truth Vocabulary**:
  - `WORKSPACE-VERIFIED`: Observed in `mimiyou` workspace source and exercised by automated unit/integration/HTTP tests (and, where noted, headless browser smoke checks).
  - `SOURCE-OBSERVED`: Present in repository source files and inspected, not independently executed end-to-end against live services/hardware.
  - `SPEC-DESCRIBED`: Documented in repository specifications (`docs/specs/*`), not independently runtime-verified.
  - `PROPOSED` / `DEFERRED`: Architecture contract or feature backlog not yet implemented.
  - `PROD-UNVERIFIED`: Not yet deployed and verified on live Vercel (`www.mimi.you`), live Firebase (`mimiyou` / `memeindex`), or live Stripe webhooks.

> **Constitutional Rule**: Specification text is never proof of implementation, and local workspace test passes are never proof of live production deployment or live hardware behavior.

---

## CURRENT_SYSTEM_TRUTH — Release & Implementation Memory (21 November 2026)

Prior merged `main` baseline (`6db1a20`) includes PR #6 (Mimi/Gemini key separation), PR #9 (Firebase gRPC remediation), PR #15 (site JSON-LD & sitemap), PR #17 (MIO sample quarantine & URL provenance), PR #19 (scoped Pocket Editorial Baton deployed on `www.mimi.you`), PR #23 (Sovereign implementation memory & `scripts/compile-sovereign-brief.mjs`), and durable account saves + Tailor axis-chip navigation (`durableRecords.ts`, `collectionPersistence.ts`, `tailorPersistence.ts`, `userStatePersistence.ts`, `workspaceRecords.ts`).

This reconciled merge combines that `main` lineage with distributed AI/Stripe guardrails (`aiAccessControl.ts`, `distributedAiUsageStore.ts`, `stripeCommerceService.ts`), Proof State / Public Aperture / Editorial Checkpoint (`Update 106`), Visual Treatments, PWA Pocket Edition, Onboarding Doll compromise, owner-partitioned MIO isolation, explicit `verified` / `url_derived` / `placeholder` URL provenance, and Soundcheck / Scribe hardening (`Update 105`).

See also: [generated Sovereign build brief](../architecture/sovereign-build-brief.md), [Sovereign handoff](../architecture/sovereign-handoff.jsonld), [Sovereign observations](../architecture/sovereign-observations.json), and [2026-11-21 handoff reconciliation](../reviews/2026-11-21-handoff-reconciliation.md).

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
- **Billing & Quota Separation**: `commercialCatalog.ts` defines active SKUs (`$5 Entry`, `$14 Atelier`, `$38 Patron`, `$29 Spotlight`); `billingCatalog.ts` (`BILLING_CATALOG_ROLE = 'legacy_grandfathered_lookup_only'`) serves webhook reconciliation for historical subscribers only. Both feed server-side entitlements checked by `aiAccessControl.ts` and `distributedAiUsageStore.ts`.

---

## 3. Verified Module Inventory & Actual Code Paths

Every path below has been directly verified against the workspace filesystem on **20 November 2026**.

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
| **The Edit, Proscenium, Clique & Salon** | `src/components/TheEditChamber.tsx`, `src/components/SourceRegistryModal.tsx`, `src/components/ProsceniumView.tsx`, `src/components/CuratorialSalon.tsx`, `src/components/CliqueRadar.tsx`, `src/components/DigestComposer.tsx`, `src/components/EditorialCard.tsx`, `src/components/CuratorNote.tsx` |
| **Export, Reader & Public Aperture** | `src/components/ExportChamber.tsx`, `src/components/ExportDistributionPanels.tsx`, `src/components/PublishedZineReader.tsx`, `src/components/PublicEmbedCard.tsx`, `src/components/StandaloneEmbedView.tsx`, `src/components/EmbedPreviewModal.tsx`, `src/components/ShareSheet.tsx`, `src/components/ZineCard.tsx`, `src/components/ZineExportModal.tsx`, `src/components/ZineLayoutEditor.tsx`, `src/components/ZineSignalModal.tsx`, `src/components/PressProofLightbox.tsx`, `src/components/PublicationCard.tsx`, `src/components/CirculateModal.tsx` |
| **Onboarding, Identity, Governance & Billing UI** | `src/components/OnboardingModal.tsx`, `src/components/FirstVisitInvitationModal.tsx`, `src/components/AddToHomeScreenModal.tsx`, `src/components/BioFragmentMergeModal.tsx`, `src/components/IdentityShareModal.tsx`, `src/components/UserProfileView.tsx`, `src/components/ColophonChamber.tsx`, `src/components/FieldGuideModal.tsx`, `src/components/SystemManualModal.tsx`, `src/components/EditorialCheckpointModal.tsx`, `src/components/ContextReceiptModal.tsx`, `src/components/MembershipUpgradeModal.tsx`, `src/components/StripeSubscriptionModal.tsx`, `src/components/SovereignBenefitsDisplay.tsx`, `src/components/SovereignEscapeModal.tsx`, `src/components/UsageInsightsDashboard.tsx`, `src/components/MimiWordmark.tsx` |

### 3.2 Hooks & Domain Utilities (`src/hooks/`, `src/utils/`)
- **Hooks (`src/hooks/`)**: `useRecorder.ts`, `useAutoSave.ts`, `usePWAInstall.ts`.
- **Audio & Media Contracts**: `src/utils/audioSessionController.ts`, `src/utils/attachmentLogic.ts`, `src/utils/mediaCapabilityContract.ts`, `src/utils/soundscapeEngine.ts`, `src/utils/haptics.ts`.
- **Editorial Contracts & Governance**: `src/utils/chamberContract.ts`, `src/utils/proofState.ts`, `src/utils/publicAperture.ts`, `src/utils/editorialCheckpoint.ts`, `src/utils/livingConstitutionAndPalimpsest.ts`, `src/utils/canonPack.ts`, `src/utils/circulationVisibility.ts`, `src/utils/firstVisitInvitation.ts`, `src/utils/onboardingIdentityCompromise.ts`, `src/utils/pocketEditionPwa.ts`.
- **Studio, Plates, References & Export**: `src/utils/studioSessionCompiler.ts`, `src/utils/studioSubmissionCompiler.ts`, `src/utils/studioInstrumentRegistry.ts`, `src/utils/referenceCompiler.ts`, `src/utils/treatmentCompiler.ts`, `src/utils/plateIntelligence.ts`, `src/utils/editorialIntelligence.ts`, `src/utils/editIntelligenceDesk.ts`, `src/utils/zineLogic.ts`, `src/utils/zinePersistence.ts`, `src/utils/zineResearchIntelligence.ts`, `src/utils/zineShare.ts`, `src/utils/exportRenderer.ts`, `src/utils/exportUtils.ts`, `src/utils/contactSheetPresets.ts`.
- **Domain Telemetry, Celestial, Wardrobe & UI Calibration**: `src/utils/scryTelemetryAndVectors.ts`, `src/utils/wardrobeIntelligence.ts`, `src/utils/wardrobeDefaults.ts`, `src/utils/omniLoopDefaults.ts`, `src/utils/celestialAuthorization.ts`, `src/utils/celestialEphemeris.ts`, `src/utils/celestialLogic.ts`, `src/utils/celestialProvider.ts`, `src/utils/refractionLogic.test.ts`, `src/utils/starTagLedger.ts`, `src/utils/identityManifests.ts`, `src/utils/sovereignApiVault.ts`, `src/utils/pomodoroTimer.ts`, `src/utils/browserDetection.ts`, `src/utils/editorialFrequency.ts`, `src/utils/motifPulseOct27.ts`, `src/utils/elevatorOptical.test.ts`, `src/utils/contrastCheck.test.ts`.

### 3.3 Core Services & Types (`src/services/`, `src/types/`)
- **Core Intelligence & Provenance**: `src/services/mimiIntelligenceService.ts`, `src/services/referenceResolver.ts`, `src/services/idiolectService.ts`, `src/services/biosemiotics.ts`, `src/services/characterPipeline.ts`, `src/services/geminiService.ts`, `src/services/controlledOverflow.ts`.
- **Storage, Sonic & Social**: `src/services/localArchive.ts`, `src/services/idbVault.ts`, `src/services/publication.ts`, `src/services/sonicSignatureService.ts`, `src/services/friendSystem.ts`.
- **Auth, Security & Commerce**: `src/services/firebase.ts`, `src/services/firebaseConfig.ts`, `src/services/firestoreV2AuthPoC.ts`, `src/services/aiAccessControl.ts`, `src/services/distributedAiUsageStore.ts`, `src/services/stripeCommerceService.ts`, `src/services/commerceClient.ts`, `src/services/billingCatalog.ts` *(legacy grandfathered lookup only)*, `src/data/commercialCatalog.ts`.
- **Shared Contracts**: `src/types.ts`, `src/types/mimiIntelligence.ts`, `src/types/sonicSignature.ts`.

### 3.4 Backend & API Routes (`server.ts`, `api/server.ts`)
- **Health & Access/Admin**: `GET /api/health`, `GET /api/ai/access-status`, `GET/POST /api/admin/ai-controls`.
- **Gemini & Media Execution (Guarded)**: `POST /api/gemini/zine`, `/api/gemini/enrich-specialized-plates`, `/api/gemini/transcribe` *(fails honestly with `503` when unconfigured; zero fabricated transcripts)*, `/api/gemini/fast-spark`, `/api/gemini/tailor-commencer`, `/api/gemini/brand-dossier`, `/api/scrape/opengraph`, `/api/gemini/task-intelligence`, `/api/gemini/analyze-media`, `/api/gemini/sonic-decouple`, `/api/gemini/idiolect-synthesize`, `/api/gemini/generate-image`, `/api/gemini/edit-image`, `/api/character/generate-base-doll`, `/api/character/generate-code-doll`, `/api/gemini/generate-video`, `/api/gemini/tts`, `/api/gemini/music`, `/api/gemini/chat`, `/api/gemini/season-report`, `/api/gemini/omen`, `/api/gemini/taste-manifesto`, `/api/gemini/clinical-audit`, `/api/gemini/scry-discover`, `/api/gemini/embeddings`, `/api/gemini/darkroom-read`, `/api/gemini/treatment-coherence`, `/api/gemini/mirror-reading`, `/api/edit/generate`, `/api/zines/:zineId/plates/:plateId/regenerate-text`, `/api/zines/:zineId/plates/:plateId/regenerate-image`.
- **Publishing, Embeds, Celestial & Commerce**: `POST /api/edit/publish`, `GET /api/embed/:token`, `GET /api/specimens/search`, `POST /api/celestial/calibrate`, `POST /api/publications/publish`, `GET /api/publications/:slugOrToken`, `GET /api/stripe/config-status`, `GET /api/stripe/admin-diagnostics`, `POST /api/stripe/create-checkout-session`, `POST /api/stripe/create-portal-session`, `GET /api/stripe/verify-session`, `GET /api/commerce/me`, `POST /api/commerce/placements/:placementId/submit`, `POST /api/commerce/placements/:placementId/transition`, `POST /api/commerce/mimi-keys`, `POST /api/commerce/mimi-keys/:keyId/revoke`.

### 3.5 Verification Suites (`src/**/*.test.ts`, `tests/*.test.ts`)
- **Unit Suites (`src/`)**: `mimiIntelligenceService.test.ts`, `referenceResolver.test.ts`, `audioSessionController.test.ts`, `idiolectService.test.ts`, `geminiService.test.ts`, `geminiApiKey.test.ts`, `annotations.test.ts`, `controlledOverflow.test.ts`, `firebaseConfig.test.ts`, `idbVault.test.ts`, `storagePreservation.test.ts`, `studioPaletteSync.test.ts`, plus domain utility tests (`actsCarouselMedia`, `attachmentLogic`, `browserDetection`, `canonPack`, `celestialAuthorization`, `celestialEphemeris`, `chamberContract`, `chromaticAndEditorialCase`, `circulationVisibility`, `contrastCheck`, `editIntelligenceDesk`, `editorialCorrectness`, `editorialIntelligence`, `elevatorOptical`, `exportRenderer`, `firstVisitInvitation`, `foundationalZines`, `generationConfig`, `identityAndDarkroom`, `livingConstitutionAndPalimpsest`, `mediaCapabilityContract`, `motifPulseOct27`, `note04_studio`, `plateIntelligence`, `pomodoroTimer`, `refractionLogic`, `scryAndSovereignVault`, `starTagLedger`, `studioSessionCompiler`, `treatmentCompiler`, `wardrobeIntelligence`, `worktableAudit`, `zineLogic`, `zineNote03`, `zinePersistence`, `zineShare`).
- **Integration & Contract Suites (`tests/`)**: `ai-access-and-billing-security.test.ts`, `distributed-commerce-and-cancellation.test.ts`, `firestore-v2-auth-poc.test.ts`, `firestore-v2-rules.emulator.test.ts`, `folio-navigation-and-edit.test.ts`, `motif-pulse-nov17.test.ts`, `multi-instance-distributed-ai-guardrails.test.ts`, `onboarding-and-doll-compromise.test.ts`, `post-correction-intelligence-validation.test.ts`, `proof-aperture-checkpoint.test.ts`, `publication-routes.test.ts`, `server.test.ts`, `stripe-commerce-architecture.test.ts`, `studio-multimodal-lenses-treatments.test.ts`, `zine-intelligence-reference-correction.test.ts`.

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
| **Auth AI Gateway, Quotas & Stripe (`Update 104`)** | `aiAccessControl.ts`, `distributedAiUsageStore.ts`, `stripeCommerceService.ts`, `commercialCatalog.ts`, `billingCatalog.ts`, `firestore.rules` | `WORKSPACE-VERIFIED` (local/mocked tests) | Commit & push past `1fe0871`; run `firestore-v2-rules.emulator.test.ts` against emulator; deploy `firestore.rules` + `firestore.indexes.json` to live `mimiyou`/`memeindex`; activate `$5 Entry` Stripe Product/Price only after 7-day telemetry. |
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
| **21 Nov 2026** | `v1.4` | **Reconciled Main Merge (`6db1a20` + AI Studio branch)**: Combined `main` PRs #6, #9, #15, #17, #19 (Pocket Editorial Baton), #23 (Sovereign build brief), and durable account saves (`durableRecords.ts`, `tailorPersistence.ts`, `workspaceRecords.ts`) with distributed AI/Stripe guardrails, Proof/Aperture/Checkpoint, Visual Treatments, PWA, and Soundcheck/Scribe hardening. |
