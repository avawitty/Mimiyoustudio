/**
 * Pure (browser + Node safe) renderer for Mimi.you public institutional knowledge:
 * - Semantic SSR HTML for /colophon, /field-guide, and /field-guide/:slug
 * - Schema.org JSON-LD graphs (Organization, WebApplication, WebSite, WebPage, Article, DefinedTermSet, BreadcrumbList)
 * - HTML <head> metadata injector for institutional routes
 * - Deterministic /llms.txt and /llms-full.txt generators
 */

import {
  COLOPHON_SEO_META,
  FIELD_GUIDE_SEO_META,
  PUBLIC_KNOWLEDGE_ORIGIN,
  PUBLIC_KNOWLEDGE_REGISTRY,
  type CapabilityAvailability,
} from '../data/publicKnowledgeRegistry';
import type { FieldGuideArticle } from '../data/fieldGuideArticles';

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function serializeJsonLdSafe(data: unknown): string {
  return JSON.stringify(data).replaceAll('<', '\\u003c');
}

function normalizeOrigin(rawOrigin?: string): string {
  const candidate = String(rawOrigin || PUBLIC_KNOWLEDGE_ORIGIN).trim().replace(/\/+$/, '');
  return /^https?:\/\/[^/\s]+$/i.test(candidate) ? candidate : PUBLIC_KNOWLEDGE_ORIGIN;
}

function availabilityBadgeText(status: CapabilityAvailability): string {
  if (status === 'implemented') return 'Implemented';
  if (status === 'provider-dependent') return 'Provider-Dependent';
  return 'Planned / Ecosystem';
}

export interface InstitutionalHeadOptions {
  title: string;
  description: string;
  canonicalUrl: string;
  ogType?: 'website' | 'article';
  ogImage?: string;
  ogImageWidth?: number;
  ogImageHeight?: number;
  ogImageAlt?: string;
  publishedAt?: string;
  modifiedAt?: string;
  robots?: string;
  keywords?: readonly string[];
  jsonLd?: Record<string, unknown>;
}

function replaceOrInsertMeta(
  html: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): string {
  const escaped = escapeHtml(content);
  const pattern = new RegExp(
    `<meta\\s+[^>]*${attrName}=["']${attrValue.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}["'][^>]*\\/?>`,
    'i'
  );
  const tag = `<meta ${attrName}="${attrValue}" content="${escaped}" />`;
  if (pattern.test(html)) {
    return html.replace(pattern, tag);
  }
  return html.replace(/<\/head>/i, `    ${tag}\n  </head>`);
}

export function applyInstitutionalHeadMetadata(
  html: string,
  options: InstitutionalHeadOptions
): string {
  let next = html
    .replace(/<script\s+id=["']mimi-publication-schema["'][\s\S]*?<\/script>\s*/gi, '')
    .replace(/<script\s+id=["']mimi-page-schema["'][\s\S]*?<\/script>\s*/gi, '');

  const escapedTitle = escapeHtml(options.title);
  if (/<title>[\s\S]*?<\/title>/i.test(next)) {
    next = next.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`);
  } else {
    next = next.replace(/<\/head>/i, `    <title>${escapedTitle}</title>\n  </head>`);
  }

  const canonicalTag = `<link rel="canonical" href="${escapeHtml(options.canonicalUrl)}" />`;
  if (/<link\s+rel=["']canonical["'][^>]*\/?>/i.test(next)) {
    next = next.replace(/<link\s+rel=["']canonical["'][^>]*\/?>/i, canonicalTag);
  } else {
    next = next.replace(/<\/head>/i, `    ${canonicalTag}\n  </head>`);
  }

  const ogImage = options.ogImage || COLOPHON_SEO_META.ogImage;
  const ogWidth = options.ogImageWidth ?? COLOPHON_SEO_META.ogImageWidth;
  const ogHeight = options.ogImageHeight ?? COLOPHON_SEO_META.ogImageHeight;
  const ogAlt = options.ogImageAlt || options.description;

  next = replaceOrInsertMeta(next, 'name', 'description', options.description);
  next = replaceOrInsertMeta(next, 'name', 'robots', options.robots || 'index, follow, max-image-preview:large');
  next = replaceOrInsertMeta(next, 'property', 'og:site_name', 'mimi::you');
  next = replaceOrInsertMeta(next, 'property', 'og:type', options.ogType || 'article');
  next = replaceOrInsertMeta(next, 'property', 'og:title', options.title);
  next = replaceOrInsertMeta(next, 'property', 'og:description', options.description);
  next = replaceOrInsertMeta(next, 'property', 'og:url', options.canonicalUrl);
  next = replaceOrInsertMeta(next, 'property', 'og:image', ogImage);
  next = replaceOrInsertMeta(next, 'property', 'og:image:type', 'image/png');
  next = replaceOrInsertMeta(next, 'property', 'og:image:width', String(ogWidth));
  next = replaceOrInsertMeta(next, 'property', 'og:image:height', String(ogHeight));
  next = replaceOrInsertMeta(next, 'property', 'og:image:alt', ogAlt);
  next = replaceOrInsertMeta(next, 'name', 'twitter:card', 'summary_large_image');
  next = replaceOrInsertMeta(next, 'name', 'twitter:title', options.title);
  next = replaceOrInsertMeta(next, 'name', 'twitter:description', options.description);
  next = replaceOrInsertMeta(next, 'name', 'twitter:image', ogImage);
  next = replaceOrInsertMeta(next, 'name', 'twitter:image:alt', ogAlt);

  if (options.publishedAt) {
    next = replaceOrInsertMeta(next, 'property', 'article:published_time', options.publishedAt);
  }
  if (options.modifiedAt) {
    next = replaceOrInsertMeta(next, 'property', 'article:modified_time', options.modifiedAt);
  }
  if (options.keywords && options.keywords.length > 0) {
    next = replaceOrInsertMeta(next, 'name', 'keywords', options.keywords.join(', '));
  }

  if (options.jsonLd) {
    const scriptTag = `<script id="mimi-page-schema" type="application/ld+json">${serializeJsonLdSafe(options.jsonLd)}</script>`;
    next = next.replace(/<\/head>/i, `    ${scriptTag}\n  </head>`);
  }

  return next;
}

export function buildColophonJsonLd(rawOrigin?: string): Record<string, unknown> {
  const origin = normalizeOrigin(rawOrigin);
  const canonicalUrl = `${origin}/colophon`;
  const r = PUBLIC_KNOWLEDGE_REGISTRY;
  const orgId = `${origin}/#organization`;
  const appId = `${origin}/#application`;
  const websiteId = `${origin}/#website`;
  const webpageId = `${canonicalUrl}#webpage`;
  const articleId = `${canonicalUrl}#article`;
  const lexiconId = `${canonicalUrl}#lexicon`;
  const breadcrumbId = `${canonicalUrl}#breadcrumb`;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': orgId,
        name: r.organization.name,
        alternateName: r.organization.alternateName,
        url: `${origin}/`,
        logo: `${origin}/mimi-logo.png`,
        description: r.organization.description,
      },
      {
        '@type': 'WebApplication',
        '@id': appId,
        name: r.application.name,
        alternateName: r.application.alternateName,
        url: `${origin}/`,
        applicationCategory: r.application.applicationCategory,
        operatingSystem: r.application.operatingSystem,
        description: r.application.description,
        publisher: { '@id': orgId },
      },
      {
        '@type': 'WebSite',
        '@id': websiteId,
        url: `${origin}/`,
        name: r.application.name,
        publisher: { '@id': orgId },
      },
      {
        '@type': 'WebPage',
        '@id': webpageId,
        url: canonicalUrl,
        name: COLOPHON_SEO_META.title,
        description: COLOPHON_SEO_META.description,
        inLanguage: 'en',
        datePublished: r.publishedAt,
        dateModified: r.updatedAt,
        isPartOf: { '@id': websiteId },
        about: [{ '@id': appId }, { '@id': lexiconId }],
        breadcrumb: { '@id': breadcrumbId },
        mainEntity: { '@id': articleId },
        primaryImageOfPage: {
          '@type': 'ImageObject',
          url: `${origin}/opengraph.png`,
          width: COLOPHON_SEO_META.ogImageWidth,
          height: COLOPHON_SEO_META.ogImageHeight,
        },
      },
      {
        '@type': 'Article',
        '@id': articleId,
        headline: COLOPHON_SEO_META.title,
        alternativeHeadline: r.creativePhilosophy.essay.heading,
        description: COLOPHON_SEO_META.description,
        url: canonicalUrl,
        inLanguage: 'en',
        datePublished: r.publishedAt,
        dateModified: r.updatedAt,
        author: { '@id': orgId },
        publisher: { '@id': orgId },
        about: { '@id': appId },
        mainEntityOfPage: { '@id': webpageId },
        hasPart: [
          { '@type': 'WebPageElement', name: 'Mimi, in Several Senses', url: `${canonicalUrl}#colophon-essay` },
          { '@type': 'WebPageElement', name: 'Intention & Application', url: `${canonicalUrl}#colophon-intention` },
          { '@type': 'WebPageElement', name: 'The Constituencies of Mimi', url: `${canonicalUrl}#colophon-constituencies` },
          { '@type': 'WebPageElement', name: 'Curatorial Practice', url: `${canonicalUrl}#colophon-practice` },
          { '@type': 'WebPageElement', name: 'House Lexicon', url: `${canonicalUrl}#colophon-vocabulary` },
          { '@type': 'WebPageElement', name: 'Architectural Chamber Guide', url: `${canonicalUrl}#colophon-directory` },
          { '@type': 'WebPageElement', name: 'Feature Availability & Epistemic Guardrails', url: `${canonicalUrl}#colophon-availability` },
        ],
      },
      {
        '@type': 'DefinedTermSet',
        '@id': lexiconId,
        name: 'Mimi.you House Lexicon',
        description: 'Canonical terminology defining the chambers, actions, and epistemic boundaries inside Mimi.you.',
        url: `${canonicalUrl}#colophon-vocabulary`,
        inLanguage: 'en',
        publisher: { '@id': orgId },
        hasDefinedTerm: r.houseLexicon.map((entry) => ({
          '@type': 'DefinedTerm',
          '@id': `${canonicalUrl}#${entry.anchorId}`,
          name: entry.term,
          description: `${entry.definition} ${entry.distinction}`,
          url: `${canonicalUrl}#${entry.anchorId}`,
          inDefinedTermSet: { '@id': lexiconId },
        })),
      },
      {
        '@type': 'BreadcrumbList',
        '@id': breadcrumbId,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Mimi::you', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Colophon', item: canonicalUrl },
        ],
      },
    ],
  };
}

export function buildColophonSsrHtml(rawOrigin?: string): string {
  const origin = normalizeOrigin(rawOrigin);
  const r = PUBLIC_KNOWLEDGE_REGISTRY;
  const essay = r.creativePhilosophy.essay;
  const intention = r.creativePhilosophy.intentionAndApplication;

  const essayBlocksHtml = essay.blocks
    .map((b) =>
      b.kind === 'proposition'
        ? `<blockquote style="border-left:2px solid #231f1c;padding-left:1rem;font-style:italic;margin:1.25rem 0;">${escapeHtml(b.text)}</blockquote>`
        : `<p>${escapeHtml(b.text)}</p>`
    )
    .join('\n      ');

  const constituenciesHtml = r.intendedAudiences
    .map(
      (item) => `<article id="constituency-${escapeHtml(item.number)}" style="border-top:1px solid #d6d0c4;padding-top:1rem;margin-top:1rem;">
        <h3>${escapeHtml(item.number)} · ${escapeHtml(item.title)}</h3>
        <p><em>${escapeHtml(item.subtitle)}</em></p>
        ${item.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n        ')}
      </article>`
    )
    .join('\n      ');

  const practiceHtml = r.creativePhilosophy.practiceCycle
    .map(
      (step) => `<li>
        <strong>${escapeHtml(step.step)} · ${escapeHtml(step.verb)} — ${escapeHtml(step.title)}</strong>: ${escapeHtml(step.summary)}
        (<a href="#chamber-${escapeHtml(step.primaryChamber)}">${escapeHtml(step.primaryChamberLabel)}</a>)
      </li>`
    )
    .join('\n      ');

  const lexiconHtml = r.houseLexicon
    .map(
      (entry) => `<div id="${escapeHtml(entry.anchorId)}" style="border-top:1px solid #e2dcd0;padding-top:0.75rem;margin-top:0.75rem;">
        <dt><strong>${escapeHtml(entry.term)}</strong> <small>(${escapeHtml(entry.partOfSpeech)} · ${escapeHtml(entry.chamber)})</small></dt>
        <dd>${escapeHtml(entry.definition)} <span><em>Boundary:</em> ${escapeHtml(entry.distinction)}</span></dd>
      </div>`
    )
    .join('\n      ');

  const chambersHtml = r.chambers
    .map(
      (chamber) => `<article id="${escapeHtml(chamber.anchorId)}" style="border-top:1px solid #d6d0c4;padding-top:1rem;margin-top:1rem;">
        <h3>Chapter ${escapeHtml(chamber.code)} · ${escapeHtml(chamber.title)} <small>[${escapeHtml(availabilityBadgeText(chamber.availability))}]</small></h3>
        <p><strong>Phase:</strong> ${escapeHtml(chamber.phaseLabel)}</p>
        <p><strong>Purpose:</strong> ${escapeHtml(chamber.purpose)}</p>
        <p><strong>Intention:</strong> ${escapeHtml(chamber.intention)}</p>
        <p><strong>Availability:</strong> ${escapeHtml(chamber.availabilityNote)}</p>
        <ul>${chamber.howToUtilize.map((u) => `<li>${escapeHtml(u)}</li>`).join('')}</ul>
      </article>`
    )
    .join('\n      ');

  const availabilityRowsHtml = r.featureAvailability
    .map(
      (item) => `<tr>
        <th scope="row" style="text-align:left;padding:0.5rem 0.75rem 0.5rem 0;border-bottom:1px solid #d6d0c4;vertical-align:top;">${escapeHtml(item.capability)}</th>
        <td style="padding:0.5rem 0.75rem;border-bottom:1px solid #d6d0c4;vertical-align:top;white-space:nowrap;">${escapeHtml(item.statusLabel)}</td>
        <td style="padding:0.5rem 0 0.5rem 0.75rem;border-bottom:1px solid #d6d0c4;vertical-align:top;">${escapeHtml(item.detail)}</td>
      </tr>`
    )
    .join('\n        ');

  const patronageHtml = r.patronage.notes
    .map(
      (note) => `<article style="border-top:1px solid #d6d0c4;padding-top:1rem;margin-top:1rem;">
        <h3>${escapeHtml(note.code)} · ${escapeHtml(note.title)}</h3>
        <p><em>${escapeHtml(note.principle)}</em></p>
        <p>${escapeHtml(note.explanation)}</p>
        <ul>${note.operationalNotes.map((line) => `<li>${escapeHtml(line)}</li>`).join('')}</ul>
      </article>`
    )
    .join('\n      ');

  const accessTiersHtml = r.generationAccess.tiers
    .map(
      (tier) => `<article style="border-top:1px solid #d6d0c4;padding-top:0.75rem;margin-top:0.75rem;">
        <h3>${escapeHtml(tier.code)} · ${escapeHtml(tier.title)}</h3>
        <p><strong>Allowance:</strong> ${escapeHtml(tier.allowance)}</p>
        <p>${escapeHtml(tier.summary)}</p>
        <ul>${tier.provisions.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}</ul>
      </article>`
    )
    .join('\n      ');

  const mcpScopesHtml = r.mcp.scopes
    .map(
      (s) => `<tr>
        <th scope="row" style="text-align:left;padding:0.4rem 0.6rem 0.4rem 0;border-bottom:1px solid #d6d0c4;"><code>${escapeHtml(s.scope)}</code></th>
        <td style="padding:0.4rem 0.6rem;border-bottom:1px solid #d6d0c4;">${escapeHtml(s.tools)}</td>
        <td style="padding:0.4rem 0.6rem;border-bottom:1px solid #d6d0c4;">${escapeHtml(s.accessMode)}</td>
        <td style="padding:0.4rem 0 0.4rem 0.6rem;border-bottom:1px solid #d6d0c4;">${escapeHtml(s.description)}</td>
      </tr>`
    )
    .join('\n        ');

  return `<main class="mimi-ssr-institutional" style="background:#fdfbf7;color:#231f1c;max-width:960px;margin:0 auto;padding:3rem 1.5rem 5rem;font-family:'Cormorant Garamond',Georgia,serif;line-height:1.65;">
  <nav aria-label="Site navigation" style="display:flex;flex-wrap:wrap;gap:1rem;border-bottom:1px solid #231f1c;padding-bottom:0.75rem;margin-bottom:2rem;font-family:'JetBrains Mono',monospace;font-size:0.8rem;">
    <a href="/">Mimi::you Studio</a>
    <a href="/colophon" aria-current="page">Colophon</a>
    <a href="/field-guide">Field Guide</a>
    <a href="/explore">Explore Editions</a>
    <a href="/journal">The Mimi Index</a>
    <a href="/about">About</a>
  </nav>

  <article aria-labelledby="colophon-main-heading">
    <header style="margin-bottom:2.5rem;">
      <p style="font-family:'JetBrains Mono',monospace;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.12em;">${escapeHtml(essay.kicker)}</p>
      <h1 id="colophon-main-heading" style="font-size:clamp(2.2rem,5vw,3.6rem);line-height:1.1;margin:0.5rem 0 1rem;font-weight:500;">${escapeHtml(essay.heading)}</h1>
      <p style="font-size:1.25rem;font-style:italic;margin:0 0 1rem;">${escapeHtml(essay.subtitle)}</p>
      <p style="font-family:'JetBrains Mono',monospace;font-size:0.78rem;color:#524b44;">
        Published by ${escapeHtml(r.organization.name)} · Updated ${escapeHtml(r.updatedAt)} · Canonical URL: <a href="${escapeHtml(origin)}/colophon">${escapeHtml(origin)}/colophon</a>
      </p>
      <nav aria-label="Colophon sections" style="display:flex;flex-wrap:wrap;gap:0.75rem 1.25rem;margin-top:1.25rem;font-family:'JetBrains Mono',monospace;font-size:0.78rem;">
        <a href="#colophon-essay">01 Essay</a>
        <a href="#colophon-intention">02 Intention &amp; Application</a>
        <a href="#colophon-practice">03 Curatorial Practice</a>
        <a href="#colophon-vocabulary">04 House Lexicon</a>
        <a href="#colophon-directory">05 Chamber Guide</a>
        <a href="#colophon-availability">06 Availability &amp; Guardrails</a>
        <a href="#colophon-patronage">07 Patronage</a>
        <a href="#colophon-access-tiers">08 Access &amp; Privacy</a>
        <a href="#colophon-mcp">09 MCP</a>
        <a href="#colophon-postscript">10 Postscript</a>
      </nav>
    </header>

    <section id="colophon-essay" aria-labelledby="colophon-essay-heading" style="margin-bottom:3rem;">
      <h2 id="colophon-essay-heading">01 · ${escapeHtml(essay.heading)}</h2>
      ${essayBlocksHtml}
      <p><em>${escapeHtml(essay.dedication)}</em></p>
    </section>

    <section id="colophon-intention" aria-labelledby="colophon-intention-heading" style="margin-bottom:3rem;border-top:1px solid #231f1c;padding-top:2rem;">
      <p style="font-family:'JetBrains Mono',monospace;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.12em;">${escapeHtml(intention.kicker)}</p>
      <h2 id="colophon-intention-heading">${escapeHtml(intention.intelligence.heading)}</h2>
      <p><em>${escapeHtml(intention.intelligence.subtitle)}</em></p>
      ${intention.intelligence.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n      ')}

      <div id="colophon-constituencies" style="margin-top:2rem;">
        <h2 id="colophon-constituencies-heading">${escapeHtml(intention.constituencies.heading)}</h2>
        <p><em>${escapeHtml(intention.constituencies.subtitle)}</em></p>
        ${constituenciesHtml}
      </div>

      <div style="margin-top:2rem;border-top:1px solid #d6d0c4;padding-top:1rem;">
        <h3 id="colophon-edition-medium-heading">${escapeHtml(intention.editionAsMedium.heading)}</h3>
        ${intention.editionAsMedium.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n        ')}
      </div>

      <div style="margin-top:1.5rem;border-top:1px solid #d6d0c4;padding-top:1rem;">
        <h3 id="colophon-sovereignty-heading">${escapeHtml(intention.creativeSovereignty.heading)}</h3>
        ${intention.creativeSovereignty.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n        ')}
      </div>
    </section>

    <section id="colophon-practice" aria-labelledby="colophon-practice-heading" style="margin-bottom:3rem;border-top:1px solid #231f1c;padding-top:2rem;">
      <h2 id="colophon-practice-heading">03 · Curatorial Methodology &amp; Practice Cycle</h2>
      <ol>
      ${practiceHtml}
      </ol>
    </section>

    <section id="colophon-vocabulary" aria-labelledby="colophon-vocabulary-heading" style="margin-bottom:3rem;border-top:1px solid #231f1c;padding-top:2rem;">
      <h2 id="colophon-vocabulary-heading">04 · House Lexicon (Grammar &amp; Vocabulary)</h2>
      <p>Canonical terms defining chambers, actions, and operational boundaries inside Mimi.you.</p>
      <dl>
      ${lexiconHtml}
      </dl>
    </section>

    <section id="colophon-directory" aria-labelledby="colophon-directory-heading" style="margin-bottom:3rem;border-top:1px solid #231f1c;padding-top:2rem;">
      <h2 id="colophon-directory-heading">05 · Architectural Chamber Guide</h2>
      <p>All ${r.chambers.length} chambers across identity, discovery, composition, and circulation—clearly marking local/core versus provider-dependent capabilities.</p>
      ${chambersHtml}
    </section>

    <section id="colophon-availability" aria-labelledby="colophon-availability-heading" style="margin-bottom:3rem;border-top:1px solid #231f1c;padding-top:2rem;">
      <h2 id="colophon-availability-heading">06 · Feature Availability &amp; Epistemic Guardrails</h2>
      <table style="width:100%;border-collapse:collapse;margin-bottom:1.5rem;font-size:0.95rem;">
        <thead>
          <tr>
            <th scope="col" style="text-align:left;border-bottom:2px solid #231f1c;padding:0.5rem 0.75rem 0.5rem 0;">Capability</th>
            <th scope="col" style="text-align:left;border-bottom:2px solid #231f1c;padding:0.5rem 0.75rem;">Status</th>
            <th scope="col" style="text-align:left;border-bottom:2px solid #231f1c;padding:0.5rem 0 0.5rem 0.75rem;">Boundary</th>
          </tr>
        </thead>
        <tbody>
        ${availabilityRowsHtml}
        </tbody>
      </table>
      <h3>Epistemic Guardrails</h3>
      <ul>
        ${r.epistemicGuardrails.map((g) => `<li>${escapeHtml(g)}</li>`).join('\n        ')}
      </ul>
      <h3>Privacy &amp; Public Discovery Boundaries</h3>
      <p><strong>Publicly discoverable:</strong> ${r.privacyBoundaries.publiclyDiscoverable.map((x) => escapeHtml(x)).join('; ')}.</p>
      <p><strong>Never exposed publicly:</strong> ${r.privacyBoundaries.neverExposedPublicly.map((x) => escapeHtml(x)).join('; ')}.</p>
    </section>

    <section id="colophon-patronage" aria-labelledby="colophon-patronage-heading" style="margin-bottom:3rem;border-top:1px solid #231f1c;padding-top:2rem;">
      <h2 id="colophon-patronage-heading">07 · ${escapeHtml(r.patronage.heading)}</h2>
      <p>${escapeHtml(r.patronage.intro)}</p>
      ${patronageHtml}
    </section>

    <section id="colophon-access-tiers" aria-labelledby="colophon-access-tiers-heading" style="margin-bottom:3rem;border-top:1px solid #231f1c;padding-top:2rem;">
      <h2 id="colophon-access-tiers-heading">08 · ${escapeHtml(r.generationAccess.heading)}</h2>
      <p>${escapeHtml(r.generationAccess.intro)}</p>
      ${accessTiersHtml}
    </section>

    <section id="colophon-mcp" aria-labelledby="colophon-mcp-heading" style="margin-bottom:3rem;border-top:1px solid #231f1c;padding-top:2rem;">
      <h2 id="colophon-mcp-heading">09 · ${escapeHtml(r.mcp.heading)}</h2>
      <p>${escapeHtml(r.mcp.intro)}</p>
      <dl>
        ${r.mcp.specs.map((s) => `<dt><strong>${escapeHtml(s.label)}</strong></dt><dd><code>${escapeHtml(s.value)}</code></dd>`).join('\n        ')}
      </dl>
      <table style="width:100%;border-collapse:collapse;margin:1rem 0;font-size:0.9rem;">
        <thead>
          <tr>
            <th scope="col" style="text-align:left;border-bottom:2px solid #231f1c;padding:0.4rem 0.6rem 0.4rem 0;">Scope</th>
            <th scope="col" style="text-align:left;border-bottom:2px solid #231f1c;padding:0.4rem 0.6rem;">Tools</th>
            <th scope="col" style="text-align:left;border-bottom:2px solid #231f1c;padding:0.4rem 0.6rem;">Mode</th>
            <th scope="col" style="text-align:left;border-bottom:2px solid #231f1c;padding:0.4rem 0 0.4rem 0.6rem;">Description</th>
          </tr>
        </thead>
        <tbody>
        ${mcpScopesHtml}
        </tbody>
      </table>
      <ul>
        ${r.mcp.safeguards.map((s) => `<li>${escapeHtml(s)}</li>`).join('\n        ')}
      </ul>
    </section>

    <section id="colophon-postscript" aria-labelledby="colophon-postscript-heading" style="margin-bottom:3rem;border-top:1px solid #231f1c;padding-top:2rem;">
      <h2 id="colophon-postscript-heading">10 · ${escapeHtml(r.creativePhilosophy.postscript.heading)}</h2>
      <p>${escapeHtml(r.creativePhilosophy.postscript.note)}</p>
      <p><em>${escapeHtml(r.creativePhilosophy.postscript.signature)}</em></p>
    </section>
  </article>

  <footer style="border-top:1px solid #231f1c;padding-top:1.25rem;font-family:'JetBrains Mono',monospace;font-size:0.78rem;display:flex;flex-wrap:wrap;gap:0.75rem 1.25rem;">
    <span>${escapeHtml(r.organization.name)} · Revision ${escapeHtml(r.updatedAt)}</span>
    <a href="/field-guide">Field Guide</a>
    <a href="/privacy">Privacy Policy</a>
    <a href="/tos">Terms of Service</a>
    <a href="/llms.txt">llms.txt</a>
    <a href="/llms-full.txt">llms-full.txt</a>
    <a href="/sitemap.xml">sitemap.xml</a>
  </footer>
</main>`;
}

export function buildFieldGuideIndexJsonLd(rawOrigin?: string): Record<string, unknown> {
  const origin = normalizeOrigin(rawOrigin);
  const canonicalUrl = `${origin}/field-guide`;
  const orgId = `${origin}/#organization`;
  const r = PUBLIC_KNOWLEDGE_REGISTRY;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': orgId,
        name: r.organization.name,
        url: `${origin}/`,
        logo: `${origin}/mimi-logo.png`,
      },
      {
        '@type': 'CollectionPage',
        '@id': `${canonicalUrl}#page`,
        url: canonicalUrl,
        name: FIELD_GUIDE_SEO_META.title,
        description: FIELD_GUIDE_SEO_META.description,
        inLanguage: 'en',
        dateModified: r.updatedAt,
        publisher: { '@id': orgId },
        mainEntity: {
          '@type': 'ItemList',
          itemListElement: r.fieldGuideArticles.map((article, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            name: article.title,
            url: `${origin}/field-guide/${article.slug}`,
          })),
        },
        breadcrumb: { '@id': `${canonicalUrl}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Mimi::you', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Field Guide', item: canonicalUrl },
        ],
      },
    ],
  };
}

export function buildFieldGuideIndexSsrHtml(rawOrigin?: string): string {
  const origin = normalizeOrigin(rawOrigin);
  const r = PUBLIC_KNOWLEDGE_REGISTRY;
  const articlesHtml = r.fieldGuideArticles
    .map(
      (article) => `<article style="border-top:1px solid #d6d0c4;padding:1.5rem 0;">
        <p style="font-family:'JetBrains Mono',monospace;font-size:0.75rem;color:#524b44;">
          Published ${escapeHtml(article.publishedAt)} · Updated ${escapeHtml(article.updatedAt)} · ${article.readingMinutes} min read
        </p>
        <h2 style="font-size:1.75rem;margin:0.35rem 0;"><a href="/field-guide/${escapeHtml(article.slug)}" style="color:inherit;text-underline-offset:0.2em;">${escapeHtml(article.title)}</a></h2>
        <p style="font-style:italic;margin:0.25rem 0 0.75rem;">${escapeHtml(article.subtitle)}</p>
        <p>${escapeHtml(article.summary)}</p>
        <p style="font-family:'JetBrains Mono',monospace;font-size:0.78rem;">
          By ${escapeHtml(article.author.name)} · <a href="/field-guide/${escapeHtml(article.slug)}">Read article →</a>
        </p>
      </article>`
    )
    .join('\n    ');

  return `<main class="mimi-ssr-institutional" style="background:#fdfbf7;color:#231f1c;max-width:960px;margin:0 auto;padding:3rem 1.5rem 5rem;font-family:'Cormorant Garamond',Georgia,serif;line-height:1.65;">
  <nav aria-label="Site navigation" style="display:flex;flex-wrap:wrap;gap:1rem;border-bottom:1px solid #231f1c;padding-bottom:0.75rem;margin-bottom:2rem;font-family:'JetBrains Mono',monospace;font-size:0.8rem;">
    <a href="/">Mimi::you Studio</a>
    <a href="/colophon">Colophon</a>
    <a href="/field-guide" aria-current="page">Field Guide</a>
    <a href="/explore">Explore Editions</a>
    <a href="/journal">The Mimi Index</a>
    <a href="/about">About</a>
  </nav>
  <header style="margin-bottom:2rem;">
    <p style="font-family:'JetBrains Mono',monospace;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.12em;">Mimi Studio · Public Field Guide</p>
    <h1 style="font-size:clamp(2.2rem,5vw,3.4rem);line-height:1.1;margin:0.5rem 0 1rem;font-weight:500;">Field Guide</h1>
    <p style="font-size:1.2rem;font-style:italic;">Original, attributable essays on aesthetic intelligence, editorial research, and privacy-preserving publishing.</p>
  </header>
  <section aria-label="Field Guide articles">
    ${articlesHtml}
  </section>
  <footer style="border-top:1px solid #231f1c;padding-top:1.25rem;margin-top:2rem;font-family:'JetBrains Mono',monospace;font-size:0.78rem;display:flex;flex-wrap:wrap;gap:0.75rem 1.25rem;">
    <span>Canonical: <a href="${escapeHtml(origin)}/field-guide">${escapeHtml(origin)}/field-guide</a></span>
    <a href="/colophon">Colophon</a>
    <a href="/llms.txt">llms.txt</a>
    <a href="/llms-full.txt">llms-full.txt</a>
    <a href="/privacy">Privacy Policy</a>
  </footer>
</main>`;
}

export function buildFieldGuideArticleJsonLd(
  article: FieldGuideArticle,
  rawOrigin?: string
): Record<string, unknown> {
  const origin = normalizeOrigin(rawOrigin);
  const canonicalUrl = `${origin}/field-guide/${article.slug}`;
  const orgId = `${origin}/#organization`;
  const r = PUBLIC_KNOWLEDGE_REGISTRY;

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': orgId,
        name: r.organization.name,
        url: `${origin}/`,
        logo: `${origin}/mimi-logo.png`,
      },
      {
        '@type': 'Article',
        '@id': `${canonicalUrl}#article`,
        headline: article.title,
        alternativeHeadline: article.subtitle,
        description: article.summary,
        url: canonicalUrl,
        inLanguage: 'en',
        datePublished: article.publishedAt,
        dateModified: article.updatedAt,
        keywords: article.keywords.join(', '),
        author: {
          '@type': 'Organization',
          name: article.author.name,
          url: article.author.url,
        },
        publisher: { '@id': orgId },
        mainEntityOfPage: {
          '@type': 'WebPage',
          '@id': `${canonicalUrl}#webpage`,
          url: canonicalUrl,
        },
        citation: article.citations.map((c) => ({
          '@type': 'CreativeWork',
          name: c.title,
          url: c.url,
        })),
        image: `${origin}/opengraph.png`,
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${canonicalUrl}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Mimi::you', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: 'Field Guide', item: `${origin}/field-guide` },
          { '@type': 'ListItem', position: 3, name: article.title, item: canonicalUrl },
        ],
      },
    ],
  };
}

export function buildFieldGuideArticleSsrHtml(
  article: FieldGuideArticle,
  rawOrigin?: string
): string {
  const origin = normalizeOrigin(rawOrigin);
  const canonicalUrl = `${origin}/field-guide/${article.slug}`;

  const sectionsHtml = article.sections
    .map(
      (section) => `<section id="${escapeHtml(section.id)}" style="margin-top:2rem;">
        <h2>${escapeHtml(section.heading)}</h2>
        ${section.paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('\n        ')}
      </section>`
    )
    .join('\n    ');

  const citationsHtml = article.citations
    .map(
      (c) => `<li><a href="${escapeHtml(c.url)}">${escapeHtml(c.title)}</a> — ${escapeHtml(c.note)}</li>`
    )
    .join('\n        ');

  const chamberLinksHtml = article.relatedChambers
    .map((c) => `<li><a href="${escapeHtml(c.href)}">${escapeHtml(c.label)}</a></li>`)
    .join('\n        ');

  return `<main class="mimi-ssr-institutional" style="background:#fdfbf7;color:#231f1c;max-width:860px;margin:0 auto;padding:3rem 1.5rem 5rem;font-family:'Cormorant Garamond',Georgia,serif;line-height:1.7;">
  <nav aria-label="Breadcrumb" style="display:flex;flex-wrap:wrap;gap:0.6rem;border-bottom:1px solid #231f1c;padding-bottom:0.75rem;margin-bottom:2rem;font-family:'JetBrains Mono',monospace;font-size:0.78rem;">
    <a href="/">Mimi::you</a> / <a href="/field-guide">Field Guide</a> / <span>${escapeHtml(article.title)}</span>
  </nav>
  <article>
    <header style="margin-bottom:2rem;">
      <p style="font-family:'JetBrains Mono',monospace;font-size:0.75rem;text-transform:uppercase;letter-spacing:0.12em;">Field Guide · ${article.readingMinutes} min read</p>
      <h1 style="font-size:clamp(2rem,4.5vw,3.1rem);line-height:1.12;margin:0.5rem 0 0.75rem;font-weight:500;">${escapeHtml(article.title)}</h1>
      <p style="font-size:1.2rem;font-style:italic;margin:0 0 1rem;">${escapeHtml(article.subtitle)}</p>
      <p style="font-family:'JetBrains Mono',monospace;font-size:0.76rem;color:#524b44;">
        By <a href="${escapeHtml(article.author.url)}">${escapeHtml(article.author.name)}</a> · Published ${escapeHtml(article.publishedAt)} · Revised ${escapeHtml(article.updatedAt)}
      </p>
    </header>
    <p><strong>Summary:</strong> ${escapeHtml(article.summary)}</p>
    ${sectionsHtml}
    <section id="citations" style="margin-top:2.5rem;border-top:1px solid #d6d0c4;padding-top:1.25rem;">
      <h2>Citations &amp; Reference Sources</h2>
      <ol>
        ${citationsHtml}
      </ol>
    </section>
    <section id="related-chambers" style="margin-top:2rem;border-top:1px solid #d6d0c4;padding-top:1.25rem;">
      <h2>Related Chambers in the Colophon</h2>
      <ul>
        ${chamberLinksHtml}
      </ul>
    </section>
  </article>
  <footer style="border-top:1px solid #231f1c;padding-top:1.25rem;margin-top:2.5rem;font-family:'JetBrains Mono',monospace;font-size:0.78rem;display:flex;flex-wrap:wrap;gap:0.75rem 1.25rem;">
    <a href="/field-guide">← All Field Guide essays</a>
    <a href="/colophon">Colophon</a>
    <a href="/llms.txt">llms.txt</a>
    <span>Canonical: <a href="${escapeHtml(canonicalUrl)}">${escapeHtml(canonicalUrl)}</a></span>
  </footer>
</main>`;
}

export function renderLlmsTxt(rawOrigin?: string): string {
  const origin = normalizeOrigin(rawOrigin);
  const r = PUBLIC_KNOWLEDGE_REGISTRY;

  return [
    '# Mimi::you',
    '',
    `> ${r.application.positioningStatement}`,
    '',
    `Version: ${r.version}`,
    `Canonical Origin: ${origin}`,
    '',
    '## Institutional & Public Documentation',
    '',
    `- [Colophon — Aesthetic Intelligence, Intention & Methodology](${origin}/colophon): Primary institutional reference, constituencies, house lexicon, chamber guide, availability, and epistemic guardrails.`,
    `- [Intention & Application](${origin}/colophon#colophon-intention): Essay on creative agency and the eight constituencies of Mimi.`,
    `- [House Lexicon](${origin}/colophon#colophon-vocabulary): Operational terminology and boundaries.`,
    `- [Feature Availability & Epistemic Guardrails](${origin}/colophon#colophon-availability): Implemented vs. provider-dependent capabilities and privacy boundaries.`,
    `- [Field Guide](${origin}/field-guide): Original, attributable essays on aesthetic intelligence, editorial research, and privacy.`,
    `- [Full Plain-Text Reference](${origin}/llms-full.txt): Expanded single-file reference generated from the same canonical registry.`,
    `- [Explore Public Editions](${origin}/explore): Curated public monographs from Mimi Studio.`,
    `- [The Mimi Index](${origin}/journal): Field notes on independent publishing and visual culture.`,
    `- [About Mimi Studio](${origin}/about): Concise studio introduction.`,
    `- [Privacy Policy](${origin}/privacy): Data handling, local-first storage, and deletion controls.`,
    `- [Terms of Service](${origin}/tos): Ownership, licensing, and usage permissions.`,
    '',
    '## Field Guide Essays',
    '',
    ...r.fieldGuideArticles.map(
      (a) => `- [${a.title}](${origin}/field-guide/${a.slug}) (Revised ${a.updatedAt}): ${a.summary}`
    ),
    '',
    '## Chambers (Summary)',
    '',
    ...r.chambers.map(
      (c) => `- **${c.title} (${c.code})** [${availabilityBadgeText(c.availability)}]: ${c.purpose} (${origin}/colophon#${c.anchorId})`
    ),
    '',
    '## Privacy & Attribution Boundary',
    '',
    'Public documentation contains institutional material only. Private Aesthetic Dossiers, Tailor profiles, Pocket archives, Scribe drafts, unlisted /s/ links, credentials, and authenticated /mcp context are never exposed publicly.',
    '',
  ].join('\n');
}

export function renderLlmsFullTxt(rawOrigin?: string): string {
  const origin = normalizeOrigin(rawOrigin);
  const r = PUBLIC_KNOWLEDGE_REGISTRY;
  const intention = r.creativePhilosophy.intentionAndApplication;

  return [
    '# Mimi::you — Complete Public Institutional Reference',
    '',
    `Version: ${r.version}`,
    `Publisher: ${r.organization.name}`,
    `Canonical Origin: ${origin}`,
    `Canonical Colophon: ${origin}/colophon`,
    `Canonical Field Guide: ${origin}/field-guide`,
    `Schema.org Site Graph: ${origin}/mimi-you.jsonld`,
    '',
    '---',
    '',
    '## 01. Mimi, in Several Senses',
    '',
    ...r.creativePhilosophy.essay.blocks.flatMap((b) => [b.text, '']),
    `_${r.creativePhilosophy.essay.dedication}_`,
    '',
    '---',
    '',
    `## 02. ${intention.intelligence.heading}`,
    '',
    `_${intention.intelligence.subtitle}_`,
    '',
    ...intention.intelligence.paragraphs.flatMap((p) => [p, '']),
    `### ${intention.constituencies.heading}`,
    '',
    ...intention.constituencies.items.flatMap((item) => [
      `#### ${item.number} · ${item.title} (${item.subtitle})`,
      '',
      ...item.paragraphs.flatMap((p) => [p, '']),
    ]),
    `### ${intention.editionAsMedium.heading}`,
    '',
    ...intention.editionAsMedium.paragraphs.flatMap((p) => [p, '']),
    `### ${intention.creativeSovereignty.heading}`,
    '',
    ...intention.creativeSovereignty.paragraphs.flatMap((p) => [p, '']),
    '---',
    '',
    '## 03. Curatorial Practice Cycle',
    '',
    ...r.creativePhilosophy.practiceCycle.map(
      (s) => `${s.step}. **${s.verb} — ${s.title}**: ${s.summary}`
    ),
    '',
    '---',
    '',
    '## 04. House Lexicon',
    '',
    ...r.houseLexicon.flatMap((entry) => [
      `### ${entry.term} (${entry.partOfSpeech} · ${entry.chamber})`,
      entry.definition,
      `Boundary: ${entry.distinction}`,
      `Anchor: ${origin}/colophon#${entry.anchorId}`,
      '',
    ]),
    '---',
    '',
    '## 05. Architectural Chamber Guide',
    '',
    ...r.chambers.flatMap((c) => [
      `### Chapter ${c.code} · ${c.title} [${availabilityBadgeText(c.availability)}]`,
      `Phase: ${c.phaseLabel}`,
      `Purpose: ${c.purpose}`,
      `Intention: ${c.intention}`,
      `Availability: ${c.availabilityNote}`,
      `Anchor: ${origin}/colophon#${c.anchorId}`,
      ...c.howToUtilize.map((step) => `- ${step}`),
      '',
    ]),
    '---',
    '',
    '## 06. Feature Availability & Epistemic Guardrails',
    '',
    '### Feature Availability',
    '',
    ...r.featureAvailability.map(
      (item) => `- **${item.capability}** — ${item.statusLabel}: ${item.detail}`
    ),
    '',
    '### Epistemic Guardrails',
    '',
    ...r.epistemicGuardrails.map((g) => `- ${g}`),
    '',
    '### Privacy Boundaries',
    '',
    'Publicly discoverable:',
    ...r.privacyBoundaries.publiclyDiscoverable.map((x) => `- ${x}`),
    '',
    'Never exposed publicly:',
    ...r.privacyBoundaries.neverExposedPublicly.map((x) => `- ${x}`),
    '',
    '---',
    '',
    '## 07. Field Guide Essays',
    '',
    ...r.fieldGuideArticles.flatMap((a) => [
      `### ${a.title}`,
      `URL: ${origin}/field-guide/${a.slug}`,
      `Author: ${a.author.name}`,
      `Published: ${a.publishedAt} | Revised: ${a.updatedAt}`,
      a.summary,
      '',
    ]),
    '---',
    '',
    '## 08. Model Context Protocol (/mcp)',
    '',
    r.mcp.intro,
    '',
    ...r.mcp.specs.map((s) => `- ${s.label}: ${s.value}`),
    '',
    'Scopes:',
    ...r.mcp.scopes.map((s) => `- ${s.scope} (${s.accessMode} · ${s.tools}): ${s.description}`),
    '',
    'Safeguards:',
    ...r.mcp.safeguards.map((s) => `- ${s}`),
    '',
    '---',
    '',
    `## 09. ${r.creativePhilosophy.postscript.heading}`,
    '',
    r.creativePhilosophy.postscript.note,
    `_${r.creativePhilosophy.postscript.signature}_`,
    '',
  ].join('\n');
}

export function buildUnknownRoute404Html(pathname: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Page Not Found | Mimi::you</title><meta name="robots" content="noindex, nofollow, noarchive"></head><body style="background:#fdfbf7;color:#231f1c;max-width:680px;margin:12vh auto;padding:2rem;font-family:Georgia,serif;line-height:1.6;"><h1 style="font-weight:500;">Page not found</h1><p>No public page or studio chamber exists at <code>${escapeHtml(pathname)}</code>.</p><nav style="display:flex;flex-wrap:wrap;gap:1rem;font-family:monospace;font-size:0.85rem;margin-top:2rem;"><a href="/">Open Mimi::you Studio</a><a href="/colophon">Colophon</a><a href="/field-guide">Field Guide</a><a href="/explore">Explore Editions</a></nav></body></html>`;
}
