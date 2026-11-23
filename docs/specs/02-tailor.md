# No. 02: Taste Profile — Tailor / Profile Logic
**Module Type:** Authored Taste Identity & Creative Constraints  
**Cognitive Phase:** Refine / Signature  
**Status:** In Production  

---

## 1. Purpose & Philosophical Tension
How does Mimi know what feels like the user? The Tailor externalizes aesthetic instincts into an authored, inspectable profile rather than an opaque algorithmic black box. It ensures user taste guides all downstream generation without the system silently inferring or overwriting declarations.

---

## 2. Ingestion & Inputs
- **Questionnaire & Inquiries:** Declared affinities, forbidden tropes, color theories, and silhouette boundaries.
- **Motif Declarations:** Positive motifs, negative space rules, and celestial astrological coordinates.
- **Direct Edits:** Curators can inspect and modify the Mimi Logic Report directly.

---

## 3. Core Deliverables & Artifacts
- **Tailor Taste Profile:** Versioned identity manifest (`maskVersions/{id}`) containing tone tags, visual axioms, and banned aesthetics.
- **Mimi Logic Report:** Human-readable curatorial thesis governing prompt expansion in Studio.
- **Scoped Prompt Policy:** Injected as system-level guidance into all generation requests.

---

## 4. Invariant Rules
- **Zero Silent Overwrite:** Inferred motifs from Scry or The Edit must never automatically modify the Tailor profile without explicit user approval.
- **Separation of Concerns:** Distinguishes declared taste preferences from demographic data.
