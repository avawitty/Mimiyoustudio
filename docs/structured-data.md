> This branch now includes PR #9's native API startup repair and Firebase/gRPC remediation. Earlier preview startup failures recorded below belong to the pre-repair build; verify the current immutable preview before release. The startup repair is documented in `docs/api-startup.md`.

# Public structured data

`public/mimi-you.jsonld`, adapted from PR #4, is the sole source of the site-level
Schema.org graph. Vite reads it when transforming HTML in development and during
the production build, inserting one `mimi-site-schema` script into the head. The
same file is copied unchanged to `/mimi-you.jsonld`. Edit this artifact and rebuild;
do not maintain a second embedded copy or inject it from React.

The canonical origin is `https://www.mimi.you`, verified against the live site,
the HTML canonical and Open Graph URLs, and the Vercel `mimiyou` project's domains.
Both `mimi.you` and `www.mimi.you` serve directly after the apex redirect was
removed; both still declare `www.mimi.you` as canonical. Schema URLs follow that
metadata and use the normalized `/` homepage path. No domain settings are changed.

The stable entity identifiers are:

| Entity | Identifier |
| --- | --- |
| WebSite | `https://www.mimi.you/#website` |
| WebApplication | `https://www.mimi.you/#application` |
| Organization | `https://www.mimi.you/#organization` |
| Homepage WebPage | `https://www.mimi.you/#webpage` |
| Public aesthetic-intelligence concept | `https://www.mimi.you/#aesthetic-intelligence` |

`WebApplication` is a subtype of `SoftwareApplication` and describes the browser
workspace. Both website and application identify Mimi Studio as publisher. The
website's `about` identifies the application and the public aesthetic-intelligence
concept. The homepage `WebPage` belongs to the website and references that same
concept. The website description retains the original “AI-assisted editorial
studio” descriptor. “Taste is infrastructure” remains in the homepage entity's
name; the concept is public positioning, not a serialization of Mimi's internal
aesthetic-intelligence ontology.
No pricing, ratings, or user data is
included; `isAccessibleForFree` from PR #4 is omitted because access spans free
and paid capabilities. The sitemap lists only the public homepage.

## Future Proscenium handoff — documentation only

**Site graph → Public Proscenium collection → Individual publication graphs →
Optional semantic export.**

- Keep the site artifact static and independent of publication records. Reserve
  `https://www.mimi.you/proscenium#collection` for a public `CollectionPage`, with
  `isPartOf` referencing `#website`. Individual editions can use
  `https://www.mimi.you/z/{slug}#publication` as their work identifier and the
  unfragmented `/z/{slug}` URL as their canonical URL. Works reference the collection
  through `isPartOf` and `#organization` through `publisher`; the existing website
  relationship connects to `#application`. Do not create per-edition copies of the
  site entities or identify software as the human author.
- Add a future pure semantic projection alongside the export utilities, after
  authoritative publication-record resolution. Use `CreativeWork` for mixed-media
  editions and `Article` only when justified by the actual editorial content.
  Select compact public metadata rather than serializing the workspace manifest.
  The same projection can later support page markup and an optional semantic
  export, leaving existing manifests, publication links, embeds, and exports intact.
- `PublishedZineReader` already resolves publication records and effective
  visibility, making that resolution boundary the relevant integration point.
  Initial-HTML metadata will need route-aware rendering or prerendering: current
  Vercel routing serves the shared static SPA shell. Client navigation must also
  update/remove edition metadata. Keep the identified site script separate so
  publication scripts can coexist with it.
- Require authoritative `publication.visibility === 'public'` before discovery.
  Do not gate on `isPublic`: the server also sets it for unlisted records. Exclude
  drafts, private, clique/maison, unlisted, unknown, and withdrawn editions from
  collection metadata, publication graphs, and discovery sitemaps. A share URL or
  a local manifest alone is not proof of public publication.
- Reuse the persisted slug and publication timestamps. Pass the verified
  production origin explicitly to `buildCanonicalZineUrl`; its default can use
  the browser's preview origin. Do not use share tokens, query strings, or the
  manifest builder's current-time defaults as canonical publication identity.
- Account for `buildEditionManifestFromZine`, `buildSanitizedEditionManifestJson`,
  `sanitizeZineProvenanceAndCitations`, and `sanitizeCelestialPlateForPublication`.
  Existing sanitization verifies provenance and publication eligibility; it is
  not a privacy allowlist and retains intelligence fields. Apply an explicit
  public-field allowlist after appropriate sanitization. Never serialize raw Taste
  Profiles, Identity Vault data, personal references, or internal intelligence.

This change adds no publication schema, semantic export, rendering route, or
Export Chamber behavior. The site graph remains in the shared shell on SPA routes;
it does not describe the content or visibility of an individual edition.

## Verification

Run `npm run lint`, `npm run build`, and `npm test` using the README/CI prerequisites
(Node 24; Java 21 and the cached Firestore emulator for the complete suite).
Structured-data regression tests cover the source graph, Vite development and
production HTML, escaping, failure on missing/malformed source, metadata
preservation, standalone synchronization, and the homepage sitemap.

For a preview or an approved production release, check the actual response body
and content type for `/`, `/mimi-you.jsonld`, `/sitemap.xml`, and `/robots.txt`.
Missing files can return SPA HTML with status 200, so status alone is insufficient.
The homepage must contain exactly one site graph, equal to the standalone JSON
after parsing. Also run Schema.org Validator and Google Rich Results Test where
accessible. Valid Schema.org does not guarantee Google rich-result eligibility;
do not invent offers or ratings to satisfy rich-result recommendations.
