# No. 05: Looks & Reference Closet — Wardrobe
**Module Type:** Persistent Garment Catalog & Styling Capsule Engine  
**Cognitive Phase:** Create / Refine  
**Status:** In Development / Spec Ready  

---

## 1. Purpose & Philosophical Tension
For many curators, taste is externalized most clearly through silhouettes, garments, textures, and physical objects. Wardrobe transforms clothing from passive shopping items into operational reference infrastructure: pieces can be curated into capsules and sent into Studio as visual anchors for editorials, lookbooks, and campaign shoots.

---

## 2. Ingestion & Inputs
- **Garment Metadata:** Images, title, category (Outerwear, Tailoring, Footwear, Objects), brand/maker, ownership status (Owned vs Wishlist).
- **Styling Notes:** Cost-per-wear tracking, wear counts, tactile descriptions, and provenance links.
- **Capsule Builder:** Grouping items into thematic capsules (e.g., "Venice Biennale Uniform", "Subtle Brutalism").

---

## 3. Core Deliverables & Artifacts
- **Capsule Briefs:** Multi-item reference packs that bridge directly into Studio.
- **Visual Direction Anchors:** Pinned garment images used as strict image-generation references.
- **Wardrobe Memos:** Sourcing gap analyses indicating which missing pieces would complete a collection.

---

## 4. Technical Architecture
- **Collections:** `wardrobeItems/{id}`, `capsules/{id}`.
- **Rules:** User-isolated storage and CRUD operations; image assets referenced via storage path.
