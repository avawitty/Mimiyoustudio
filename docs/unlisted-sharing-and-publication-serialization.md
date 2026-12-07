# Unlisted Share Link Non-Indexability & Chunked Cloud Publication Architecture

This document reviews and specifies two interlocking parts of Mimi's publishing architecture:

1. **Unlisted Share Link Indexability, Routine Accessibility, and Privacy Implications** (`/s/{shareToken}`).
2. **Eliminating the 600 KB Cloud Publication Payload Ceiling** via two-stage media hydration and **V2 Versioned Chunked Manifest Serialization** in Firestore (`memeindex`).

---

## 1. Unlisted Share Links (`/s/{shareToken}`): Non-Indexability & Privacy Review

### Alignment Verdict
Keeping unlisted share links **strictly non-indexable (`noindex, nofollow`)** aligns directly with both creator requirements:
- **Routine Accessibility:** Anyone who receives the exact `/s/shr_<token>` link can open the full zine immediately on any browser or device without signing in, across server cold starts and restarts (served via `/api/publications/:slugOrToken` and direct Firestore `get` on `/shared_publications/{token}`).
- **Privacy & Quiet Distribution:** Private drafts, client reviews, and curated previews do not appear on Google/Bing, do not surface on the public Proscenium stage, cannot be listed or scraped from Firestore, and do not emit Schema.org public discovery graphs.

### Layered Non-Indexability & Capability-URL Protections

| Layer | Mechanism | Why It Matters |
| :--- | :--- | :--- |
| **HTTP Response Header** | `X-Robots-Tag: noindex, nofollow` on `/s/:token`, `/api/publications/:slugOrToken` (when unlisted), `/share-meta`, and `/og-image` | Enforces non-indexability even for non-HTML responses (JSON APIs, OG preview images) and before any client JavaScript runs. |
| **HTML Meta Tag (SSR & SPA)** | `<meta name="robots" content="noindex, nofollow" />` injected server-side by `injectUnlistedPublicationHead` and synchronized client-side by `PublishedZineReader` | Ensures search crawlers drop an unlisted link from search indexes even if the link is pasted on a public forum or social post. |
| **Referrer Leakage Guard** | `Referrer-Policy: no-referrer` on all `/s/:token` HTML and unlisted API responses | **Critical capability-URL protection:** When a reader clicks an external citation or reference link inside an unlisted zine, the browser strips the `Referer` header so the secret `shr_...` token is never leaked to third-party web servers or analytics logs. |
| **Firestore Non-Enumerability** | `allow list` on `/shared_publications` strictly requires `visibility == 'public' && routeKind == 'slug'` (or owner auth); `allow list` on `/chunks` is `false` | Unauthenticated visitors can never query, scan, or enumerate unlisted links. Direct `get` requires knowing the exact 256-bit `shr_<base64url>` capability token. |
| **Semantic Graph & Sitemap Exclusion** | `/sitemap.xml` lists only public routes; `/api/publications/:slugOrToken/semantic.jsonld` returns `HTTP 403` for unlisted editions | Prevents structured-data crawlers and knowledge graphs from associating unlisted drafts with public Proscenium collections. |
| **Instant Revocation & Token Rotation** | Setting visibility to `private` sets `status: 'revoked'` on both slug and token docs; rotating the token allocates a fresh 256-bit capability | Because chunk reads are Master-Gated on the parent document's `status` and `visibility`, revoking a link immediately invalidates both the parent manifest and all subcollection chunks synchronously. |

### Why `/s/` Is Intentionally NOT Blocked in `robots.txt`
A common anti-pattern is adding `Disallow: /s/` to `public/robots.txt`. That actually **weakens** non-indexability:
- If an unlisted link is shared externally, Google can still index the bare URL without crawling it—and because `robots.txt` blocks the crawl, Google never sees the `X-Robots-Tag: noindex, nofollow` directive that would instruct it to drop the URL.
- Additionally, blocking `/s/` can interfere with preview unfurlers that respect `robots.txt`.
- Keeping `public/robots.txt` open (`Allow: /`) while enforcing `X-Robots-Tag: noindex, nofollow` + `<meta name="robots" content="noindex, nofollow" />` guarantees search engines drop leaked URLs while **messaging and social preview unfurlers** (iMessage, Slack, Discord, X) can still render clean preview cards when someone intentionally shares the link.

### Security & Threat-Model Caveat (Capability URL vs. Authenticated ACL)
An unlisted `/s/{shareToken}` link is a **bearer capability URL**:
- **Protected against:** Search engine indexing, Proscenium discovery, database enumeration, brute-force guessing (256-bit entropy), and third-party `Referer` header leakage.
- **Not protected against:** Intentional forwarding by a recipient who already holds the link. If a recipient forwards the URL, the next person can read it until the owner rotates the token or switches visibility to `private`. For strictly recipient-bound access where forwarding must be blocked, use account-gated **Private** mode or authenticated direct shares.

---

## 2. Addressing the 600 KB Cloud Publication Payload Limit

### Root Cause
Previously, `shared_publications/{routeKey}` stored the entire serialized zine inside a single Firestore string field (`payloadJson`), originally capped at `600,000`–`650,000` characters to stay beneath Firestore's hard **1 MiB (1,048,576-byte) single-document limit**. Multi-spread editions with generated cover/plate/screenwrite images, custom layouts, Deep research citations, or inline fallback assets routinely exceeded 600 KB—blocking publication to Proscenium or forcing destructive stripping of artwork.

In addition, listing the Proscenium stage (`fetchPublicProsceniumEditionsFromCloud`) previously downloaded full `payloadJson` blobs (up to 600–860 KB each) for every card on the grid, consuming high read bandwidth and Firestore read units.

### Two-Stage Optimized & Versioned Chunked Serialization Strategy

Mimi now separates binary media storage from manifest serialization and automatically upgrades large manifests to versioned Firestore chunks:

#### Stage 1 — Media Hydration & Non-Destructive Manifest Optimization
1. **Firebase Storage Hydration (`hydrateEditionMediaForCloudPublication`):** Before serialization, inline `data:image/*` and `data:audio/*` payloads across cover, act plates, screenwrite, semiotic object, conclusion, custom layouts, and soundtrack are deduplicated and uploaded to durable Firebase Storage URLs (with automatic browser WebP/JPEG compression fallback if Storage is unreachable).
2. **Non-Destructive Optimization (`optimizeProjectionForPublication`):** Strips ephemeral `blob:`/`javascript:` URLs and private internal editor telemetry (`editorialBaton`, `usedContextReceipt`), scrubs Celestial PII markers, and deduplicates mirrored inline URLs (`coverMediaUrl === coverImageUrl`, `page.imageUrl === page.originalMediaUrl`) without ever dropping generated or selected spread artwork.

#### Stage 2 — Inline Fast Path vs. V2 Versioned Chunked Subcollection
Implemented in `src/utils/publicationManifestCodec.ts`, `src/services/sharedPublicationStore.ts`, and `server.ts`:

- **Inline Fast Path (`<= 500 KB` UTF-8):**
  - Stored directly in `/shared_publications/{routeKey}.payloadJson`.
  - Zero extra reads or writes; 100% backward-compatible with all existing published zines.
- **Chunked Manifest Path (`> 500 KB` UTF-8, up to `32` chunks ≈ `13.4 MB`):**
  - Splits the complete, un-truncated JSON string into `<= 420,000`-character chunks.
  - Each chunk is stored at `/shared_publications/{routeKey}/chunks/v{version}_c{index}` (e.g. `v3_c0000`, `v3_c0001`, …) with its own `sha256` digest, `chunkIndex`, `chunkCount`, `version`, `ownerId`, and Celestial PII rule validation.
  - The parent document's `payloadJson` stores a compact (~2 KB) **V2 Chunked Publication Envelope** containing:
    - `__mimiPublicationEnvelope: 2`, `storageMode: 'chunked'`, `version`, `chunkCount`, `totalChars`, `byteLength`, `manifestSha256`.
    - `preview`: a compact card projection (title, subtitle, cover, tombstone, tone, short excerpt) used by Proscenium to render the cover grid without reading subcollection chunks until a reader opens the edition.

#### Zero-Tearing Two-Phase Commit & Garbage Collection
- **First chunked publish:** Creates the parent document in staged `visibility: 'private', status: 'revoked'` state (so the chunk Master Gate passes while outside readers cannot see an incomplete edition), uploads all `v1_c*` chunks, and atomically flips the parent document to `status: 'published'` with the target visibility.
- **Republish / version update:** Writes new chunks under `v{nextVersion}_c*` while live readers continue reading `v{prevVersion}_c*` with zero read-write tearing, atomically commits the updated parent document, and best-effort deletes superseded `v{prevVersion}_c*` chunks.

#### Read & Integrity Verification (Client SDK + Server REST Fallback)
- Both `fetchSharedPublicationFromCloud` (browser Firestore SDK) and `fetchPublicSharedPublicationViaFirestoreRest` (`server.ts` SSR/API fallback) parse V2 chunked envelopes transparently, fetch deterministic chunk IDs `v{version}_c0000 .. c{N-1}` in bounded parallel batches, verify every chunk's SHA-256 hash and index order, verify the reassembled full-manifest SHA-256 hash, and restore deduplicated image URL fields.
- Clicking a chunked edition card on Proscenium renders immediately from `preview` and seamlessly hydrates the full spreads via `hydrateSelectedSharedZineIfChunked`.

#### Security Model (`firestore.rules` & `firebase-blueprint.json`)
- **Master Gate (Pillar 1):** `allow get` on `/shared_publications/{routeKey}/chunks/{chunkId}` reads the parent document via `get(...)` and permits access only if the parent is live (`status == 'published'` with public slug or active unlisted token) or owned by `request.auth.uid` / admin. Revoking the parent synchronously revokes every chunk.
- **Non-Enumerable Chunks (Pillar 8):** `allow list: if false;` prevents any collection scan of chunks.
- **Strict Validation & Path Hardening (Pillars 2, 3, 6):** Chunk IDs must match `^v[0-9]{1,6}_c[0-9]{4}$`, chunk `data` is bounded (`1 .. 500000` chars) and checked with `containsNoCelestialPiiMarkers(data.data)`, `sha256` must match `^[a-f0-9]{64}$`, and `chunkCount <= 32`.
