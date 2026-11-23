import type {
  ConcordanceManifestEntry,
  EditorialDomainSlug,
  EditorialThesis,
  EditorialValidationCriterion,
  EditorialValidationReport,
  ZineContent,
} from '../types';

interface DomainProfile {
  slug: EditorialDomainSlug;
  label: string;
  domains: string[];
  pattern: RegExp;
  nativeLexicon: string[];
  defaultTension: string;
  audience: string;
  atlasFocus: string;
  semioticsFocus: string;
}

const DOMAIN_PROFILES: DomainProfile[] = [
  {
    slug: 'architecture',
    label: 'Architecture & Spatial Theory',
    domains: ['Spatial Theory', 'Tectonic Construction', 'Architectural Lineage'],
    pattern:
      /\b(architect\w*|brutalis\w*|concrete|travertine|facade|cantilever|spatial|colonnade|courtyard|pavilion|masonry|fenestration|vault|atrium|modernist building|floorplan|tectonic)\b/i,
    nativeLexicon: ['fenestration', 'cantilever', 'tectonic', 'massing', 'threshold', 'patina', 'spatial', 'corridor', 'elevation', 'masonry'],
    defaultTension: 'Structural Permanence vs Lived Spatial Drift',
    audience: 'Architectural researchers, spatial theorists, and design archivists',
    atlasFocus: 'Map tectonic lineages, spatial typologies, material acoustics, and historical structural movements.',
    semioticsFocus: 'Extract structural details, spatial vocabulary, and architectural archive inquiries.',
  },
  {
    slug: 'botany',
    label: 'Botany & Ecological Taxonomy',
    domains: ['Plant Morphology', 'Ecological Relationships', 'Botanical Taxonomy'],
    pattern:
      /\b(botan\w*|flora|myceli\w*|herbarium|lichen|fern|photosynthe\w*|chlorophyll|rhizome|pollen|seedling|canopy|botanical|ecology|ecological|morphology|foliage|moss|orchard)\b/i,
    nativeLexicon: ['morphology', 'phyllotaxis', 'herbarium', 'symbiosis', 'rhizome', 'venation', 'taxonomy', 'ecology', 'canopy', 'specimen'],
    defaultTension: 'Taxonomic Classification vs Wild Ecological Entanglement',
    audience: 'Botanical illustrators, natural historians, and ecological researchers',
    atlasFocus: 'Compare plant morphologies, habitat adaptations, herbarium traditions, and ecological interdependencies.',
    semioticsFocus: 'Identify botanical specimens, morphological terms, and ecological field inquiries.',
  },
  {
    slug: 'linguistics',
    label: 'Linguistics & Semiotic Philology',
    domains: ['Historical Philology', 'Syntax & Prosody', 'Lexicography'],
    pattern:
      /\b(linguist\w*|etymolog\w*|phonolog\w*|syntax|syntactic|lexicograph\w*|dialect\w*|grammar|semiotic\w*|translation|idiom\w*|orthograph\w*|morpheme|philolog\w*|idiolect|vernacular)\b/i,
    nativeLexicon: ['etymology', 'prosody', 'syntax', 'morpheme', 'vernacular', 'lexicon', 'idiolect', 'phonology', 'orthography', 'register'],
    defaultTension: 'Standardized Grammar vs Living Vernacular Mutation',
    audience: 'Linguists, literary translators, lexicographers, and editors',
    atlasFocus: 'Chart etymological drift, orthographic lineages, dialectal registers, and philological schools.',
    semioticsFocus: 'Surface lexical artifacts, precise philological terms, and archival language inquiries.',
  },
  {
    slug: 'fashion',
    label: 'Fashion & Material Dress',
    domains: ['Garment Construction', 'Textile Provenance', 'Dress History'],
    pattern:
      /\b(fashion|garment|couture|tailoring|textile|runway|wardrobe|sartorial|silhouette|blouse|coat|handbag|atelier|silk|wool|drape|menswear|womenswear|knitwear)\b/i,
    nativeLexicon: ['drape', 'selvedge', 'tailoring', 'silhouette', 'textile', 'weave', 'atelier', 'garment', 'patina', 'seam'],
    defaultTension: 'Atelier Craft Permanence vs Seasonal Acceleration',
    audience: 'Dress historians, textile curators, and independent style editors',
    atlasFocus: 'Examine textile mills, garment construction lineage, silhouette evolution, and wear economics.',
    semioticsFocus: 'Connect tactile garments, sartorial terminology, and textile provenance research.',
  },
  {
    slug: 'fiction',
    label: 'Fiction & Speculative Narrative',
    domains: ['Narratology', 'Worldbuilding Architecture', 'Literary Poetics'],
    pattern:
      /\b(fiction|novel|protagonist|short story|fable|mytholog\w*|allegor\w*|character arc|narrator|epistolary|speculative world|storytelling|screenplay|dialogue)\b/i,
    nativeLexicon: ['motif', 'unreliable narrator', 'allegory', 'cadence', 'diegetic', 'protagonist', 'epistolary', 'foreshadowing', 'scene', 'poetics'],
    defaultTension: 'Plot Architecture vs Interior Psychological Ambiguity',
    audience: 'Fiction writers, literary readers, and narrative designers',
    atlasFocus: 'Compare literary traditions, narrative structures, diegetic worldbuilding devices, and genre lineages.',
    semioticsFocus: 'Isolate recurring story props, literary vocabulary, and comparative narratology prompts.',
  },
  {
    slug: 'archival_research',
    label: 'Personal Archive & Material Memory',
    domains: ['Archival Practice', 'Material Culture', 'Memory Studies'],
    pattern:
      /\b(archiv\w*|ephemera|heirloom|scrapbook|diary|letters|postcards|provenance|catalogue|microfilm|ledger|family archive|museum collection|accession)\b/i,
    nativeLexicon: ['provenance', 'accession', 'ephemera', 'palimpsest', 'marginalia', 'folio', 'catalogue', 'custody', 'conservation', 'index'],
    defaultTension: 'Institutional Preservation vs Intimate Unrecorded Memory',
    audience: 'Archivists, cultural historians, and personal memory curators',
    atlasFocus: 'Map archival methodologies, documentary conservation, material custody, and memory frameworks.',
    semioticsFocus: 'Index physical ephemera, archival terminology, and provenance investigation leads.',
  },
  {
    slug: 'cinema_sound',
    label: 'Cinema, Acoustics & Moving Image',
    domains: ['Film Theory', 'Acoustic Ecology', 'Cinematography'],
    pattern:
      /\b(cinema\w*|film|35mm|celluloid|montage|soundtrack|acoustic|reverberation|mise-en-scène|director|projector|darkroom|silver halide|aperture|soundscape)\b/i,
    nativeLexicon: ['montage', 'aperture', 'celluloid', 'reverberation', 'diegetic', 'grain', 'framing', 'cadence', 'soundscape', 'projection'],
    defaultTension: 'Optical Fidelity vs Sonic Atmosphere',
    audience: 'Filmmakers, sound designers, and moving-image critics',
    atlasFocus: 'Trace cinematographic stocks, editing lineages, acoustic architecture, and projection histories.',
    semioticsFocus: 'Highlight optical/acoustic tools, cinema theory terms, and film archive inquiries.',
  },
  {
    slug: 'urbanism',
    label: 'Urbanism & Transit Geographies',
    domains: ['Urban Geography', 'Infrastructure Studies', 'Public Space'],
    pattern:
      /\b(subway|transit|commute|department store|arcade|boulevard|civic|urban\w*|sidewalk|plaza|station|metro|escalator|municipal|streetscape)\b/i,
    nativeLexicon: ['arcade', 'infrastructure', 'threshold', 'circulation', 'civic', 'streetscape', 'commute', 'pedestrian', 'corridor', 'zoning'],
    defaultTension: 'Planned Civic Infrastructure vs Informal Everyday Drift',
    audience: 'Urban geographers, flâneurs, and public-space observers',
    atlasFocus: 'Chart civic typologies, transit histories, commercial arcades, and metropolitan sensory rhythms.',
    semioticsFocus: 'Catalog civic artifacts, urbanist terms, and municipal archive questions.',
  },
];

const FOREIGN_FASHION_LEAKAGE_TERMS = [
  'quiet luxury',
  'office siren',
  'mob wife',
  'clean girl',
  'gorpcore',
  'runway silhouette',
  'beauty code',
  'cosmetic trend',
  'seasonal runway',
  'capsule wardrobe',
  'streetwear drop',
  'editorial couture',
];

const GENERIC_FILLER_PHRASES = [
  'in today’s fast-paced world',
  'in todays fast-paced world',
  'at the intersection of art and life',
  'a testament to timeless elegance',
  'redefining the modern landscape',
  'pushing the boundaries of creativity',
];

export function detectEditorialDomain(inquiryText: string): DomainProfile {
  const clean = String(inquiryText || '').trim();
  let bestProfile: DomainProfile | null = null;
  let bestMatches = 0;

  for (const profile of DOMAIN_PROFILES) {
    const matches = clean.match(new RegExp(profile.pattern.source, 'gi'));
    const count = matches ? matches.length : 0;
    if (count > bestMatches) {
      bestMatches = count;
      bestProfile = profile;
    }
  }

  if (bestProfile) return bestProfile;

  return {
    slug: 'interdisciplinary',
    label: 'Interdisciplinary Cultural Inquiry',
    domains: ['Material Culture', 'Critical Theory', 'Historical Context'],
    pattern: /.*/i,
    nativeLexicon: ['provenance', 'lineage', 'structure', 'form', 'context', 'evidence'],
    defaultTension: 'Documented Specificity vs Conceptual Abstraction',
    audience: 'Independent researchers, editors, and cultural practitioners',
    atlasFocus: 'Organize inquiry-native traditions, comparative mechanisms, and documented historical lineages.',
    semioticsFocus: 'Surface domain-specific artifacts, exact terms, and verifiable research queries.',
  };
}

/**
 * Compiles a structured Editorial Thesis BEFORE instrument generation so every
 * zine instrument adapts strictly to the user's real subject and references.
 */
export function compileEditorialThesis(params: {
  inquiryText: string;
  tone?: string;
  desiredOutput?: string;
  concordanceManifest?: ConcordanceManifestEntry[];
}): EditorialThesis {
  const {
    inquiryText,
    tone = 'Editorial',
    desiredOutput = 'zine',
    concordanceManifest = [],
  } = params;

  const cleanInquiry = String(inquiryText || '').replace(/\s+/g, ' ').trim();
  const profile = detectEditorialDomain(cleanInquiry);
  const subject =
    cleanInquiry.length > 110
      ? `${cleanInquiry.slice(0, 108).trim()}…`
      : cleanInquiry || 'Untitled Editorial Inquiry';

  const isFashionNative = profile.slug === 'fashion';
  const antiLeakageGuardrails: string[] = [
    `Ground every instrument exclusively in "${profile.label}" (${profile.domains.join(', ')}).`,
    'Separate verified documentary facts from analytical inferences and speculative proposals.',
    'Do not repeat identical prose across Threshold, Acts 1–4, Screenwriter, and Conclusion.',
  ];
  if (!isFashionNative) {
    antiLeakageGuardrails.push(
      'STRICT ANTI-LEAKAGE: Do NOT insert fashion microtrends, beauty codes, runway references, or sartorial filler into this non-fashion inquiry.'
    );
  }

  const refCodes = concordanceManifest.map((m) => `${m.concordanceCode} (${m.title})`);
  const refNote =
    refCodes.length > 0
      ? ` Honor bound references strictly within scope: ${refCodes.join(', ')}.`
      : '';

  return {
    thesisId: `thesis_${Date.now().toString(36)}`,
    compiledAt: new Date().toISOString(),
    subject,
    intendedAudience: profile.audience,
    primaryDomain: profile.slug,
    inquiryDomains: [...profile.domains],
    conceptualTension: profile.defaultTension,
    narrativeDirection: `Progress from concrete ${profile.domains[0].toLowerCase()} evidence through dialectical counter-evidence toward a grounded synthesis in a ${tone} register.${refNote}`,
    selectedReferenceCodes: refCodes,
    desiredOutput,
    nativeLexicon: [...profile.nativeLexicon],
    antiLeakageGuardrails,
    instrumentDirectives: {
      threshold: `State the central inquiry and tension (${profile.defaultTension}) directly from "${subject}".`,
      cultural_atlas: profile.atlasFocus,
      screenwriter: `Stage a concrete dramatic or observational sequence native to ${profile.label} without abstract filler.`,
      acts: `Differentiate Acts 1–4 across Premise, Codification, Counter-Evidence, and Synthesis using ${profile.domains.join(', ')}.`,
      semiotics: profile.semioticsFocus,
      celestial: 'Include Celestial Calibration ONLY if explicitly authorized; otherwise omit cleanly.',
      cover: `Compose a typographic and visual monograph cover native to ${profile.label}.`,
      conclusion: `Synthesize specific findings, unresolved tensions, and concrete next steps for ${profile.audience}.`,
      carousel: `Distill 3–5 discrete, high-signal slides with distinct roles and zero repeated sentences.`,
    },
  };
}

/**
 * Builds the pre-generation prompt header from an EditorialThesis.
 */
export function formatEditorialThesisPromptBlock(thesis: EditorialThesis): string {
  return [
    `[EDITORIAL THESIS // DOMAIN: ${thesis.primaryDomain.toUpperCase()} (${thesis.inquiryDomains.join(' · ')})]`,
    `Subject: ${thesis.subject}`,
    `Intended Audience: ${thesis.intendedAudience}`,
    `Conceptual Tension: ${thesis.conceptualTension}`,
    `Narrative Direction: ${thesis.narrativeDirection}`,
    `Guardrails: ${thesis.antiLeakageGuardrails.join(' | ')}`,
    `Cultural Atlas Directive: ${thesis.instrumentDirectives.cultural_atlas}`,
    `Semiotic Directive: ${thesis.instrumentDirectives.semiotics}`,
  ].join('\n');
}

/**
 * Post-generation 7-criterion Editorial Validation Pass.
 * Evaluates relevance, instrument differentiation, research depth, narrative/visual continuity,
 * reference fidelity, specificity/actionability, and factual vs. speculative distinction.
 */
export function validateEditorialRelevance(params: {
  thesis: EditorialThesis;
  content: Pick<
    ZineContent,
    | 'title'
    | 'oracular_mirror'
    | 'expanded_reflection'
    | 'pages'
    | 'culturalAtlas'
    | 'semioticTouchpoints'
    | 'screenwritePlate'
    | 'conclusionPlate'
    | 'concordanceManifest'
    | 'materialIndex'
    | 'researchIntelligence'
  >;
}): EditorialValidationReport {
  const { thesis, content } = params;
  const pages = Array.isArray(content.pages) ? content.pages : [];

  const fullText = [
    content.title || '',
    content.oracular_mirror || '',
    content.expanded_reflection || '',
    content.conclusionPlate?.finalEditorialObservation || '',
    content.semioticTouchpoints?.object?.title || '',
    content.semioticTouchpoints?.lexicon?.term || '',
    content.semioticTouchpoints?.inquiry?.fieldOrTopic || '',
    ...(content.culturalAtlas?.clusters || []).map(
      (c: any) => `${c.name || ''} ${c.description || ''} ${c.beautyCodes || ''} ${c.formalSignals || ''}`
    ),
    ...pages.map((p) => `${p.headline || ''} ${p.subhead || ''} ${p.bodyCopy || ''}`),
  ]
    .join(' ')
    .toLowerCase();

  // 1. Detect foreign fashion/beauty leakage on non-fashion inquiries
  const detectedDomainLeakage: string[] = [];
  if (thesis.primaryDomain !== 'fashion') {
    for (const term of FOREIGN_FASHION_LEAKAGE_TERMS) {
      if (fullText.includes(term)) {
        detectedDomainLeakage.push(term);
      }
    }
  }

  // 2. Detect generic editorial filler
  const detectedGenericFiller = GENERIC_FILLER_PHRASES.filter((p) => fullText.includes(p));

  // Criterion 1: Relevance to original inquiry
  const subjectKeywords = thesis.subject
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);
  const matchedSubjectCount = subjectKeywords.filter((k) => fullText.includes(k)).length;
  const matchedNativeCount = thesis.nativeLexicon.filter((w) => fullText.includes(w.toLowerCase())).length;
  const relevanceRatio =
    subjectKeywords.length > 0 ? matchedSubjectCount / Math.min(6, subjectKeywords.length) : 0.7;
  const relevanceScore = Math.max(
    0,
    Math.min(
      100,
      Math.round(52 + relevanceRatio * 34 + Math.min(14, matchedNativeCount * 4) - detectedDomainLeakage.length * 22)
    )
  );

  // Criterion 2: Meaningful differentiation between instruments
  const pageBodies = pages.map((p) => (p.bodyCopy || '').trim().toLowerCase()).filter(Boolean);
  const uniqueBodies = new Set(pageBodies);
  const duplicationPenalty = Math.max(0, pageBodies.length - uniqueBodies.size) * 20;
  const hasDistinctInstruments =
    Boolean(content.oracular_mirror) &&
    pages.length >= 2 &&
    (Boolean(content.conclusionPlate) || Boolean(content.semioticTouchpoints) || Boolean(content.culturalAtlas));
  const differentiationScore = Math.max(
    0,
    Math.min(100, (hasDistinctInstruments ? 88 : 66) - duplicationPenalty)
  );

  // Criterion 3: Appropriate research depth
  const sourceCount =
    (content.researchIntelligence?.sources?.length || 0) +
    pages.reduce((sum, p) => sum + (p.groundingCitations?.length || 0), 0);
  const atlasClusterCount = content.culturalAtlas?.clusters?.length || 0;
  const researchScore = Math.min(
    100,
    Math.round(60 + Math.min(25, sourceCount * 8) + Math.min(15, atlasClusterCount * 5))
  );

  // Criterion 4: Narrative & visual continuity
  const pagesWithImagePrompt = pages.filter((p) => (p.imagePrompt || '').trim().length > 12).length;
  const continuityScore =
    pages.length > 0
      ? Math.min(100, Math.round(55 + (pagesWithImagePrompt / pages.length) * 35 + (content.conclusionPlate ? 10 : 0)))
      : 65;

  // Criterion 5: Reference fidelity
  const boundRefs = [
    ...(content.concordanceManifest || []),
    ...(content.materialIndex || []),
  ];
  const representedCount = boundRefs.filter((r) => r.attributionState === 'represented_in_output').length;
  const referenceScore =
    boundRefs.length === 0
      ? 92
      : Math.min(100, Math.round(55 + (representedCount / boundRefs.length) * 45));

  // Criterion 6: Specificity & actionable value
  const hasActionableTouchpoint = Boolean(
    content.semioticTouchpoints?.inquiry?.suggestedScryQuery ||
      content.semioticTouchpoints?.lexicon?.term
  );
  const specificityScore = Math.max(
    0,
    Math.min(100, (hasActionableTouchpoint ? 88 : 72) - detectedGenericFiller.length * 18)
  );

  // Criterion 7: Factual vs speculative distinction
  const hasEpistemicSignals =
    pages.some((p) => Boolean(p.epistemicSummary)) ||
    Boolean(content.researchIntelligence?.sources?.length) ||
    /documented|verified|inferred|speculative|proposed|archival/i.test(fullText);
  const epistemicScore = hasEpistemicSignals ? 90 : 72;

  const toStatus = (score: number): 'pass' | 'watch' | 'fail' =>
    score >= 78 ? 'pass' : score >= 58 ? 'watch' : 'fail';

  const criteria: EditorialValidationCriterion[] = [
    {
      id: 'inquiry_relevance',
      label: 'Relevance to Original Inquiry',
      score: relevanceScore,
      status: toStatus(relevanceScore),
      finding:
        detectedDomainLeakage.length > 0
          ? `Detected foreign domain leakage (${detectedDomainLeakage.join(', ')}) inside a ${thesis.primaryDomain} inquiry.`
          : `Grounded in ${thesis.inquiryDomains.join(', ')} with ${matchedNativeCount} domain-native concepts.`,
    },
    {
      id: 'instrument_differentiation',
      label: 'Instrument Differentiation',
      score: differentiationScore,
      status: toStatus(differentiationScore),
      finding:
        duplicationPenalty > 0
          ? 'Repeated copy detected across Acts; regenerate affected plates.'
          : `${pages.length} distinct plate bodies differentiated from Threshold & Conclusion.`,
    },
    {
      id: 'research_depth',
      label: 'Research Depth',
      score: researchScore,
      status: toStatus(researchScore),
      finding: `${sourceCount} grounding citation(s) and ${atlasClusterCount} Cultural Atlas cluster(s).`,
    },
    {
      id: 'narrative_visual_continuity',
      label: 'Narrative & Visual Continuity',
      score: continuityScore,
      status: toStatus(continuityScore),
      finding: `${pagesWithImagePrompt}/${pages.length} plates carry structured visual direction aligned to the thesis.`,
    },
    {
      id: 'reference_fidelity',
      label: 'Reference Fidelity',
      score: referenceScore,
      status: toStatus(referenceScore),
      finding:
        boundRefs.length === 0
          ? 'No external chamber references bound (clean standalone issue).'
          : `${representedCount}/${boundRefs.length} bound Concordance references represented in output.`,
    },
    {
      id: 'specificity_actionability',
      label: 'Specificity & Actionable Value',
      score: specificityScore,
      status: toStatus(specificityScore),
      finding:
        detectedGenericFiller.length > 0
          ? `Detected generic editorial filler: ${detectedGenericFiller.join(', ')}.`
          : 'Concrete domain terminology and actionable next-step inquiries present.',
    },
    {
      id: 'factual_speculative_distinction',
      label: 'Factual vs. Speculative Distinction',
      score: epistemicScore,
      status: toStatus(epistemicScore),
      finding: hasEpistemicSignals
        ? 'Epistemic boundaries distinguish documented facts from analytical speculation.'
        : 'Add explicit epistemic annotations to separate factual provenance from creative speculation.',
    },
  ];

  const overallScore = Math.round(
    criteria.reduce((sum, c) => sum + c.score, 0) / criteria.length
  );

  const recommendedRegenerations: EditorialValidationReport['recommendedRegenerations'] = [];
  if (detectedDomainLeakage.length > 0) {
    recommendedRegenerations.push({
      instrument: 'cultural_atlas',
      reason: `Strip foreign vocabulary (${detectedDomainLeakage.join(', ')}) and re-anchor to ${thesis.inquiryDomains.join(', ')}.`,
    });
  }
  if (duplicationPenalty > 0) {
    recommendedRegenerations.push({
      instrument: 'acts',
      reason: 'Eliminate duplicate prose across Act plates while preserving approved Threshold & Cover.',
    });
  }
  if (detectedGenericFiller.length > 0) {
    recommendedRegenerations.push({
      instrument: 'conclusion',
      reason: 'Replace generic filler with domain-specific editorial conclusions.',
    });
  }

  return {
    validatedAt: new Date().toISOString(),
    overallScore,
    passed: overallScore >= 72 && detectedDomainLeakage.length === 0,
    primaryDomain: thesis.primaryDomain,
    detectedDomainLeakage,
    detectedGenericFiller,
    criteria,
    recommendedRegenerations,
  };
}
