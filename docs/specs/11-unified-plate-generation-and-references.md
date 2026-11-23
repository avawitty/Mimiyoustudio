# Specification 11: Unified Zine & Plate Generation, `@` Specimen References, Celestial Calibration & Publication Control (`MIMI-PLATE-003`)

**Status:** Approved & Implemented  
**Spec ID:** `MIMI-PLATE-003`  
**Scope:** Plate Generation State Machine, `@` Specimen Cabinet & `#` Scry Reference Resolution, Three-Layer Celestial Provider, Semiotic Touchpoint Deduplication, Artifact Carousel & Voice Memo Comments, Screenwrite & Conclusion Plates, Colophon Provenance, and `mimi.fish` Publication Routing.

---

## 1. Candidate-First Plate Editing & Separation of Concerns

### 1.1 Architectural Principle
Editing a plate's prompt or direction MUST NOT automatically overwrite or regenerate the plate's approved image or text. All plate revisions follow a deterministic three-stage workflow:

1. **Edit Direction (`Save Prompt Only`)** — Updates the plate's creative direction, layout architecture, and `@` / `#` reference bindings without mutating approved text or imagery.
2. **Generate Candidate (`Regenerate Text Only` / `Regenerate Image Candidate`)** — Invokes the scoped generation pipeline to produce a `PlateTextRevision` (`status: "candidate"`) or `PlateImageCandidate` (`status: "candidate"`) while preserving the existing approved media and prior revision checkpoints.
3. **Compare & Approve (`Approve Candidate` / `Discard Candidate`)** — Allows the curator to inspect the generated candidate alongside the current approved state before promoting it to `"approved"`.

### 1.2 Regeneration Scope & Novelty Controls
When invoking `POST /api/zines/:zineId/plates/:plateId/regenerate-text`:
- **`scope`**:
  - `"plate"` (*Entire plate text*): Rewrites headline, subhead, and body copy in concert.
  - `"insights"` (*Semiotic observations only*): Preserves the core narrative paragraph while appending or refining semiotic observations and analytical subtext.
  - `"references"` (*Cultural references only*): Integrates newly bound `@` specimens and `#` Scry tags into the plate's citations and material references.
- **`novelty`**:
  - `"low"` (*Conservative*): High fidelity to existing phrasing and cadence.
  - `"medium"` (*Balanced*): Fresh lexical framing while maintaining structural thesis.
  - `"high"` (*High*): Divergent metaphorical angle and new cultural parallels.
- **`preserveApprovedQuotes`**: When `true`, any quoted passages (`“...”` or `"..."`) and verified grounding citations in the current plate are preserved verbatim.

---

## 2. The `@` Specimen Reference & `#` Scry Tag Architecture

### 2.1 Stable `specimenId` Resolution Across Chambers
Users can reference items in any plate prompt using `@Handle` (for concrete items) and `#Tag` (for Scry themes/motifs). Mention tokens resolve to immutable `Specimen` records indexed across four authorized sources:
- **`wardrobe`**: Garments, footwear, and objects from Chamber 05 (`WardrobeChamber`), carrying silhouette, material, color, and maker metadata.
- **`pocket`**: Saved visual plates, echoes, scripts, and omens from The Pocket.
- **`cabinet`**: Registered `SpecimenRecord` and `DollRecord` items from the Specimen Cabinet (with `SpecimenPassport` permissions).
- **`upload`**: Direct studio uploads and artifact carousel additions.

### 2.2 Per-Reference Usage & Influence Strength
Each bound `PlateReference` specifies:
- `usage`: Array of `'text' | 'image' | 'style'`
  - `'text'`: Injects narrative description, provenance, and conceptual notes into prose synthesis.
  - `'image'`: Injects visual descriptors (silhouette, surface, geometry) into the image generation prompt.
  - `'style'`: Applies palette hexes and texture rules as atmospheric constraints.
- `strength`: `'subtle' | 'balanced' | 'strong'`

### 2.3 Four-Tier Context Retrieval Priority Hierarchy
When compiling the prompt context for a plate (`compilePlateGenerationContext`), Mimi enforces a strict priority order so unreferenced items never pollute an unrelated zine:
1. **Tier 1 (Explicit Plate `@` & `#` References)**: Highest priority. Explicitly mentioned `@specimens` and `#scry` tags bound to the active plate.
2. **Tier 2 (Zine-Level Seed & Active Anchors)**: The zine's core thesis, `seedPrompt`, and active semantic anchors.
3. **Tier 3 (Calibrated Aesthetic Dossier & Style DNA)**: Reusable typographic, chromatic, and boundary directives (`not_me` / `strict_exclusion` rules are enforced as negative constraints).
4. **Tier 4 (User Profile Baseline)**: Season, processing mode, and optional Celestial Calibration bias (only when authorized).

---

## 3. Three-Layer Celestial Calibrations & Chromatic Palette

To ensure astrological readings are astronomically grounded, symbolically accurate, and editorially specific to each zine issue, `CelestialProvider` separates computation into three distinct layers:

1. **Layer 1 — Astronomical Calculation (`calculateChart`)**: Computes solar/lunar/ascendant placements, planetary transits, and elemental modality balance from `CelestialInput` (`birthDate`, `birthTime`, `birthLocation`).
2. **Layer 2 — Canonical Astrological Symbolism (`interpretChart`)**: Maps placements to established archetypal houses, ruling planets, and classical elemental temperaments.
3. **Layer 3 — Mimi Editorial & Scry Synthesis (`synthesizeCelestialPlate`)**: Crosses the user's natal/transit placements with the active zine's Scry themes and archetype to produce:
   - A bespoke editorial synthesis (`scryThemeCrossover`)
   - A 4-swatch **Celestial Chromatic Calibration Palette** (`chromaticCalibration`), where each swatch includes `hex`, `name`, and `astrologicalRationale`.

---

## 4. Semiotic Touchpoints Deduplication & Search Grounding Provenance

### 4.1 Fixing Static Touchpoint #3 (`inquiry`)
Previously, `zineResponseSchema` omitted `semioticTouchpoints` and `buildDefaultSemioticTouchpoints` fell back to a static Erving Goffman inquiry unless the title matched a narrow regex.
- `semioticTouchpoints` is now a first-class schema property in `/api/gemini/zine`.
- Deterministic fallback synthesis in `buildDefaultSemioticTouchpoints` now derives a unique `noveltyKey` (`${zineId}:${topicSlug}:${runId}`), dynamically generating `object`, `lexicon`, and `inquiry` from the zine's title, seed prompt, and tone while deduplicating against prior touchpoints.
- Each touchpoint records `sourceIds`, `noveltyKey`, and `searchGroundingBenefit` explaining how live search grounding verified the historical/material claim.

---

## 5. Screenwrite Plate, Conclusion Plate & Minimalist Colophon

- **Screenwrite Plate (`ScreenwritePlate`)**: A dedicated dramatic spread (`PLATE 02 // SCREENWRITE`) formatted in classical courier/monospaced screenplay layout (`sceneHeading`, `setting`, `action`, `sensoryAtmosphere`, and character `dialogue`).
- **Conclusion Plate (`ConclusionPlate`)**: A dedicated closing synthesis (`PLATE 08 // CONCLUSION`) structured around `centralQuestionRevisited`, `keyDiscoveries`, `unresolvedTensions`, and `finalEditorialObservation`.
- **Minimalist Colophon Drawer (`GenerationProvenance`)**: Replaces verbose end-of-zine telemetry with a quiet, expandable museum colophon (`How This Was Composed`) disclosing model lineage, active `@` specimen references, `#` Scry tags, and search grounding citations.

---

## 6. Artifact Box Carousel & Voice Memo Comments

- **Four-Category Artifact Carousel**: Upgrades the Artifact Box to organize and preview:
  1. *Source Specimens* (`source_specimen`)
  2. *Uploaded Materials* (`uploaded_material`) — with direct device file upload (`image/*`, `audio/*`) that can be referenced via `@` in plate prompts
  3. *Mimi Interpretations* (`mimi_interpretation`)
  4. *Community Contributions* (`community_contribution`) — preserving `@authorHandle` attribution
- **Voice Memo Plate Comments (`PlateVoiceComment`)**: Curators and witnesses can record or attach voice memos directly to a plate with audio playback, duration, transcript, and one-click promotion into the zine's narrative body.

---

## 7. Full-Plate Live Press Proof, Downloadable PDF & `mimi.fish` Reader Routing

- **Full-Plate Manifest (`buildEditionManifestFromZine`)**: Compiles all plates of a zine (Cover, Screenwrite, Acts 1..N, Semiotic Touchpoints, Celestial Calibration, Conclusion) and guarantees every plate has a resolved visual asset (using `createEditorialSvgDataUri` when an external URL is absent).
- **Press Proof Provenance**: Replaces the hardcoded `storage.googleapis` badge in `PressProofLightbox` with verified plate provenance (`MIMI ARCHIVE // PLATE 0X`).
- **Downloadable Print-Ready PDF/HTML Monograph**: `PDFExportPanel` generates and downloads a self-contained, print-styled multi-plate monograph (`.html` with `@media print` page breaks and embedded SVG/image plates) AND offers optional print dialog trigger so iframe sandboxes never block export.
- **`mimi.fish` Public Zine Reader (`PublishedZineReader.tsx`)**:
  - Top-level routing in `App.tsx` intercepts `/z/:slug`, `/s/:token`, and `#zine/:id` (or `?zine=:id`) and renders the standalone `PublishedZineReader` instead of dropping external visitors into the private Studio.
  - `LinkPublisher` (`MIMI / PUBLICATION CONTROL`) supports `Private`, `Clique`, `Unlisted` (default on share), and `Public` modes with comment/download toggles.
