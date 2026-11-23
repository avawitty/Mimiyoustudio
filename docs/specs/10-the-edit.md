# No. 10: Publishing & Commerce — The Edit / Mimi Drop
**Module Type:** Evidence-Backed Editorial Intelligence, Embeds & Commerce Storytelling  
**Cognitive Phase:** Refine / Publishing  
**Status:** In Active Implementation (Priority Chamber)  

---

## 1. Purpose & Philosophical Tension
The creative loop must not terminate inside a private conversational box. The Edit transforms curated taste evidence into an editable, publishable, and embeddable editorial product. It empowers creators to publish reviews, product commentary, and cultural critiques with traceable citations that can circulate on Shopify storefronts, Substack newsletters, and digital monographs.

---

## 2. Ingestion & Workflow (The Three Tabs)

### Tab 1: Reading
- **Source Pack Selection:** Select 3–12 owned artifacts from Pocket, Cabinet, or Wardrobe.
- **Hypothesis Extraction:** Gemini Argon extracts recurring motifs, semiotic axes, and contradictory tensions.
- **Evidence Drawer:** Every motif has a clickable chip showing the exact source images and notes.

### Tab 2: Direction
- **Editorial Thesis:** Editable title, subtitle, and multi-paragraph curatorial rationale.
- **Recommendations:** Actionable directives categorized by styling, procurement, or content.
- **Product Mention Fact vs Opinion:** Separates observed product facts (materials, craftsmanship, origin) from subjective curatorial impressions.

### Tab 3: Exchange & Embed
- **Approval Gate:** Explicit user sign-off (`[ APPROVE & PUBLISH ]`).
- **Sanitized Embed Card:** Responsive HTML/iframe snippet generating token-gated public commentary cards suitable for Shopify product pages or editorial sidebars.
- **Export Packaging:** Downloadable PDF monographs, HTML bundles, and Schema.org Review JSON-LD.

---

## 3. Core Schema: `EditReport`
```ts
export interface EditReport {
  id: string;
  ownerId: string;
  sourceSnapshotIds: string[];
  title: string;
  subtitle?: string;
  inquiryQuestion: string;
  editorialThesis: string;
  motifs: EditReportMotif[];
  tensions: string[];
  recommendations: EditRecommendation[];
  productMentions: ProductMention[];
  status: 'draft' | 'review' | 'approved' | 'published';
  visibility: 'private' | 'unlisted' | 'public';
  embedToken?: string;
  version: number;
  createdAt: string;
  updatedAt: string;
}
```

---

## 4. Shopify Embed Rollout
- **MVP:** Responsive HTML iframe / web component card with public read-only endpoint, revocable token, and copyable Liquid block snippet.
- **Next:** Shopify App Extension theme block injecting reviews into product templates.
- **Security:** Private source files never leak into public embed endpoints.
