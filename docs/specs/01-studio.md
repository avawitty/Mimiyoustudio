# No. 01: Creation Engine — Studio / Worktable
**Module Type:** Core Creation & Direction Worktable  
**Cognitive Phase:** Create  
**Status:** In Production / Expanding  

---

## 1. Purpose & Philosophical Tension
Most AI generation systems force users to start from a cold, blank prompt box with no aesthetic lineage or reference awareness. Studio operates as an editorial worktable: it ingests reference media, wardrobe pieces, Tailor profile logic, treatments, and grounding directives so generation preserves context instead of hallucinating blindly.

---

## 2. Ingestion & Inputs
- **Primary Input:** Multi-modal prompt text, audio transcription memos, reference images (facade cover, plate media, reference archive).
- **Context Bridges:** Tailor profile snapshot, active anchors, linked continuum zine issues, and visual treatment presets.
- **Toggles & Controls:**
  - `Composition Mode`: Lite (visual-first) / Standard (balanced) / Deep (multi-paragraph editorial essay).
  - `Grounding`: Google Search Grounding for real-world citations; Google Maps Grounding for location scouting and sourcing.
  - `Task Intelligence`: Actionable procurement and production checklists.

---

## 3. Core Deliverables & Artifacts
- **Zine Issues & Mini-Zines:** Multi-plate editorial publications with cover facades, reading essays, and visual directives.
- **Campaign Frames & Creative Briefs:** Actionable creative roadmaps with audience vocabulary and visual rules.
- **Reference Ledger:** Structured citations and semiotic touchpoints linked to source evidence.

---

## 4. Technical Architecture & Persistence
- **Collections:** `studioProjects/{id}`, `zines/{id}`, `generationJobs/{id}`.
- **AI Orchestration:** Gemini 3.8 / 4 Argon with structured JSON schemas and thinking budgets.
- **Provenance:** Every generated plate retains pointers to input media hashes and the exact Tailor snapshot version utilized.
