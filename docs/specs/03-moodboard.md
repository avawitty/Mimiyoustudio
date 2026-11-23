# No. 03: Reference Canvas — Mood Board / Dossier
**Module Type:** Spatial Research & Freeform Reference Arrangement  
**Cognitive Phase:** Create  
**Status:** In Development / Spec Ready  

---

## 1. Purpose & Philosophical Tension
Moodboarding is how creative thinkers structure intuition before they can write a brief. Rather than treating visual boards as decorative collages, Mimi treats the canvas as analyzable source material: an interactive space to gather, annotate, cluster, and synthesize underlying visual logic.

---

## 2. Ingestion & Inputs
- **Canvas Items:** Uploaded imagery, web links, color swatches, typography clippings, and markdown thought notes.
- **Spatial Positioning:** Drag, resize, layer ordering, and clustering into named sectors.
- **Reference Metadata:** Source URLs, image tags, and curation notes.

---

## 3. Core Deliverables & Artifacts
- **Moodboard Report:** Synthesized curatorial memo extracting color theory, historical echoes, and aesthetic tensions from the board.
- **Studio Bridge:** One-click action to push the board's clustered assets directly into Studio as an active generation brief.
- **Card Deck Exports:** Clean, exportable card views suitable for client presentations.

---

## 4. Technical Architecture
- **Collections:** `boards/{id}`, `boardItems/{id}`, `reports/{id}`.
- **Storage:** Referenced media stored in Firebase Storage (`gs://mimiyou.firebasestorage.app`), never base64 in Firestore documents.
