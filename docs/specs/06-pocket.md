# No. 06: Saved Memory — Pocket / Registry / Specimen Cabinet
**Module Type:** Persistent Semantic Asset Library & Specimen Cabinet  
**Cognitive Phase:** Create / Observe  
**Status:** In Production  

---

## 1. Purpose & Philosophical Tension
Mimi needs a durable memory layer where reference materials, finished zine publications, and external discoveries compound over time rather than vanishing after generation. Pocket and Registry form the bridge between inspiration and future creative cycles.

---

## 2. Ingestion & Inputs
- **Pocket Library:** Media uploads, web link drops (Pinterest, Are.na, Cosmos, articles), card decks, and audio memos.
- **Specimen Cabinet:** Typed, reusable asset entries with assigned roles (`identity`, `specimen`, `treatment`, `citation`) and verified rights.
- **Folder Registry:** Nested organizational folders for campaign and project archiving.

---

## 3. Core Deliverables & Artifacts
- **Typed Specimens:** Canonical reference entries accessible across all chambers via the Asset Picker.
- **Source Packs:** Curated bundles of 3–12 items exported to Studio or The Edit.
- **Durable Project Memory:** Cloud Firestore sync backed by Cloud Storage.

---

## 4. Engineering Contract
- Every persisted item carries `id`, `ownerId`, `createdAt`, `updatedAt`, `schemaVersion`, `visibility`, and `provenance`.
- Private items are never exposed through unauthenticated or public embed endpoints.
