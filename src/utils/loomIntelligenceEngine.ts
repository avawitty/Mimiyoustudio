import {
  BrandLikenessOverlayConfig,
  LoomApproachApprovalStatus,
  LoomAssetAction,
  LoomAssetManifestItem,
  LoomAssetReferenceAttachment,
  LoomAudienceSegment,
  LoomBrandDoctrine,
  LoomCalibrationMode,
  LoomCampaignJsonLd,
  LoomCampaignRecord,
  LoomChamberDispatchTarget,
  LoomChannelCategory,
  LoomChannelProfile,
  LoomCompilerStage,
  LoomConcordanceBinding,
  LoomCreativeApproach,
  LoomDistributionMode,
  LoomFieldProvenance,
  LoomFoundationSnapshot,
  LoomOriginMode,
  LoomPlatformAssetRow,
  LoomPlatformDossier,
  LoomStageState,
  PocketItem,
  SpecimenRecord,
  TailorCalibrationInput,
  TreatmentRecipe,
  WardrobeItem,
  ZineMetadata,
} from '../types';
import { formatCanonicalRef } from './canonicalEntityRef';
import type { CheckpointGatheredReference } from './editorialCheckpoint';
import {
  compileChromaticThemeDirective,
  resolveChromaticThemeRef,
} from '../services/chromaticThemeLibrary';

export const MIMI_INITIAL_BRAND_DOCTRINE_ID = 'doctrine_mimi_house';

export function buildDefaultMimiBrandDoctrine(
  uid: string = 'ghost_user',
  now: number = Date.now()
): LoomBrandDoctrine {
  const canonicalRef = formatCanonicalRef({
    entityType: 'brand_doctrine',
    id: MIMI_INITIAL_BRAND_DOCTRINE_ID,
    version: 1,
  });

  return {
    id: MIMI_INITIAL_BRAND_DOCTRINE_ID,
    ownerId: uid,
    canonicalRef,
    brandSlug: 'mimi',
    brandName: 'Mimi',
    version: 1,
    versionLabel: 'v1 · Initial Calibration',
    inheritedFromAxis10: true,
    personalTailorConditioned: false,
    primarySwatch: '#1C1917',
    accentSwatch: '#109E6C',
    typographySystem: 'Editorial Serif & Indexical Mono',
    dimensions: {
      brandThesis: 'Mimi turns taste into infrastructure.',
      accessibleProposition: 'Turn your inspiration into creative direction.',
      visualPromise: 'From references to something entirely your own.',
      contentPhilosophy: 'Demonstrate rather than merely announce.',
      editorialPhilosophy: 'Intellectual without being inaccessible.',
      communityPhilosophy: 'Invite participation rather than passive admiration.',
      brandDifferentiation: 'Aesthetic intelligence that accumulates, translates and evolves.',
      brandBoundaries:
        'Avoid generic AI imagery, unsupported claims and aesthetic homogenization.',
    },
    tailorConditioningSummary: undefined,
    revisionHistory: [
      {
        version: 1,
        versionLabel: 'v1 · Initial Calibration',
        savedAt: now,
        note: 'Foundational Brand Doctrine seeded from Axis 10 calibration.',
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Synchronizes a Brand Doctrine with live Axis 10 — Brand Likeness settings
 * and optional Personal Tailor Style DNA conditioning without clobbering
 * user-authored doctrine dimensions unless requested.
 */
export function syncDoctrineWithAxis10AndTailor(params: {
  doctrine: LoomBrandDoctrine;
  brandIdentity?: TailorCalibrationInput['brandIdentity'] | null;
  brandOverlay?: BrandLikenessOverlayConfig | null;
  tailorCalibration?: TailorCalibrationInput | null;
  applyPersonalTailor: boolean;
  overwriteThesisFromAxis10?: boolean;
}): LoomBrandDoctrine {
  const {
    doctrine,
    brandIdentity,
    brandOverlay,
    tailorCalibration,
    applyPersonalTailor,
    overwriteThesisFromAxis10 = false,
  } = params;

  const resolvedName =
    brandOverlay?.brandName?.trim() ||
    brandIdentity?.brandName?.trim() ||
    doctrine.brandName ||
    'Mimi';

  const axisThesis =
    brandOverlay?.brandThesis?.trim() || brandIdentity?.brandThesis?.trim() || '';
  const axisRules =
    brandOverlay?.houseRules?.trim() || brandIdentity?.houseRules?.trim() || '';
  const primarySwatch =
    brandOverlay?.primarySwatch ||
    brandIdentity?.primarySwatch ||
    doctrine.primarySwatch ||
    '#1C1917';
  const accentSwatch =
    brandOverlay?.accentSwatch ||
    brandIdentity?.accentSwatch ||
    doctrine.accentSwatch ||
    '#109E6C';
  const typographySystem =
    brandOverlay?.typographySystem ||
    brandIdentity?.typographySystem ||
    tailorCalibration?.composition?.typography ||
    doctrine.typographySystem ||
    'Editorial Serif & Indexical Mono';

  let tailorSummary: string | undefined;
  if (applyPersonalTailor && tailorCalibration) {
    const vocab = (tailorCalibration.visualVocabulary || []).slice(0, 3).join(', ');
    const materials = (tailorCalibration.materiality || []).slice(0, 3).join(', ');
    const register = (tailorCalibration.narrativeRegister || []).slice(0, 3).join(' · ');
    const boundaries = (tailorCalibration.creativeBoundaries || []).slice(0, 2).join('; ');
    tailorSummary = [
      vocab ? `Vocabulary: ${vocab}` : '',
      materials ? `Materiality: ${materials}` : '',
      register ? `Register: ${register}` : '',
      boundaries ? `Boundaries: ${boundaries}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
  }

  const nextVersion = doctrine.version + 1;
  const now = Date.now();
  const nextRef = formatCanonicalRef({
    entityType: 'brand_doctrine',
    id: doctrine.id,
    version: nextVersion,
  });

  return {
    ...doctrine,
    brandName: resolvedName,
    brandSlug:
      resolvedName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || doctrine.brandSlug,
    canonicalRef: nextRef,
    version: nextVersion,
    versionLabel: `v${nextVersion} · ${
      applyPersonalTailor ? 'Axis 10 + Personal Tailor' : 'Axis 10 Synced'
    }`,
    inheritedFromAxis10: true,
    personalTailorConditioned: applyPersonalTailor,
    primarySwatch,
    accentSwatch,
    typographySystem,
    dimensions: {
      ...doctrine.dimensions,
      brandThesis:
        overwriteThesisFromAxis10 && axisThesis
          ? axisThesis
          : doctrine.dimensions.brandThesis,
      brandBoundaries:
        overwriteThesisFromAxis10 && axisRules
          ? `${doctrine.dimensions.brandBoundaries} House rules: ${axisRules}`
          : doctrine.dimensions.brandBoundaries,
    },
    tailorConditioningSummary: tailorSummary,
    revisionHistory: [
      {
        version: nextVersion,
        versionLabel: `v${nextVersion} · ${
          applyPersonalTailor ? 'Axis 10 + Tailor Conditioned' : 'Axis 10 Sync'
        }`,
        savedAt: now,
        note: applyPersonalTailor
          ? 'Conditioned Brand Doctrine with Axis 10 Brand Likeness and Personal Tailor DNA.'
          : 'Synchronized Brand Likeness tokens from Axis 10.',
      },
      ...(doctrine.revisionHistory || []).slice(0, 14),
    ],
    updatedAt: now,
  };
}

export function buildDefaultAudienceMatrix(
  uid: string = 'ghost_user',
  now: number = Date.now()
): LoomAudienceSegment[] {
  return [
    {
      id: 'aud_visual_creatives',
      ownerId: uid,
      name: 'Visual creatives',
      attractionVector: 'Aesthetic coherence',
      existingFriction: 'Scattered references across folders and screenshots',
      productEntryPoint: 'Commencer',
      motivationalLanguage: 'Turn collected images into an explicit visual grammar you can reuse.',
      awarenessStage: 'problem_aware',
      objection: 'Worried software will flatten their personal eye into a generic preset.',
      proofRequirement: 'Live side-by-side transformation from raw reference board to structured palette, materiality, and layout directives.',
      activationEvent: 'First 9-image Contact Sheet reading completed in Commencer',
      platformAffinityHypothesis: ['instagram', 'pinterest', 'tiktok'],
      updatedAt: now,
    },
    {
      id: 'aud_creative_directors',
      ownerId: uid,
      name: 'Creative directors',
      attractionVector: 'Reusable art direction',
      existingFriction: 'Inconsistent brand expression across contributors and channels',
      productEntryPoint: 'Brand Likeness',
      motivationalLanguage: 'Codify house doctrine once so every brief and adaptation inherits the same spine.',
      awarenessStage: 'product_aware',
      objection: 'Skeptical that strategic nuance survives translation across formats or teams.',
      proofRequirement: 'One source thesis translated into distinct platform and stakeholder dossiers without losing house boundaries.',
      activationEvent: 'Brand Doctrine calibrated and applied to a multi-channel brief',
      platformAffinityHypothesis: ['instagram', 'x_twitter', 'xfn_commercial_gtm', 'xfn_exec_brief'],
      updatedAt: now,
    },
    {
      id: 'aud_writers',
      ownerId: uid,
      name: 'Writers & essayists',
      attractionVector: 'Visual storytelling',
      existingFriction: 'Translating prose arguments into cohesive visual sequences',
      productEntryPoint: 'Studio',
      motivationalLanguage: 'Give essays monograph-grade pacing, imagery, and typographic presence.',
      awarenessStage: 'problem_aware',
      objection: 'Dislikes synthetic stock illustrations that contradict literary tone.',
      proofRequirement: 'An authored essay bound into an asymmetric editorial edition with restrained art direction.',
      activationEvent: 'First Studio monograph edition composed from an essay draft',
      platformAffinityHypothesis: ['x_twitter', 'editorial_newsletter', 'instagram'],
      updatedAt: now,
    },
    {
      id: 'aud_cultural_enthusiasts',
      ownerId: uid,
      name: 'Cultural enthusiasts',
      attractionVector: 'Intellectual discovery',
      existingFriction: 'Fragmented research and algorithmic feed amnesia',
      productEntryPoint: 'Scry',
      motivationalLanguage: 'Trace hidden lineages across cinema, architecture, dress, and sound.',
      awarenessStage: 'unfamiliar',
      objection: 'Assumes creative tools are only for commercial production rather than inquiry.',
      proofRequirement: 'Concrete lineage map linking two unexpected cultural works with verifiable citations.',
      activationEvent: 'First Scry lineage inquiry saved to Taste Graph',
      platformAffinityHypothesis: ['x_twitter', 'pinterest', 'tiktok'],
      updatedAt: now,
    },
    {
      id: 'aud_digital_collectors',
      ownerId: uid,
      name: 'Digital collectors',
      attractionVector: 'Personal archives',
      existingFriction: 'Passive image accumulation that never informs new work',
      productEntryPoint: 'Pocket',
      motivationalLanguage: 'Make every saved fragment addressable, citable, and ready for the worktable.',
      awarenessStage: 'problem_aware',
      objection: 'Fatigue from migrating bookmarks into yet another closed moodboard silo.',
      proofRequirement: 'Instant @Concordance recall of a saved Pocket specimen inside a live Studio or Loom brief.',
      activationEvent: 'Three specimens accessioned into Pocket with active roles',
      platformAffinityHypothesis: ['pinterest', 'instagram'],
      updatedAt: now,
    },
    {
      id: 'aud_ai_native_creators',
      ownerId: uid,
      name: 'AI-native creators',
      attractionVector: 'Creative control',
      existingFriction: 'Generic generated outputs and repetitive prompt guesswork',
      productEntryPoint: 'Tailor',
      motivationalLanguage: 'Replace brittle one-off prompt hacks with durable, versioned aesthetic calibration.',
      awarenessStage: 'product_aware',
      objection: 'Wants transparent provenance showing exactly which directives shaped output.',
      proofRequirement: 'Visible Lift pre-flight receipt and clear delta between uncalibrated vs. Tailor-conditioned output.',
      activationEvent: 'Personal Tailor DNA snapshot saved and tested in Studio',
      platformAffinityHypothesis: ['x_twitter', 'tiktok', 'instagram'],
      updatedAt: now,
    },
    {
      id: 'aud_independent_publishers',
      ownerId: uid,
      name: 'Independent publishers',
      attractionVector: 'Editorial expression',
      existingFriction: 'Production complexity across layout, share assets, and circulation',
      productEntryPoint: 'Edition Lightbox',
      motivationalLanguage: 'Publish cohesive digital issues with sovereign JSON-LD provenance and clean circulation.',
      awarenessStage: 'product_aware',
      objection: 'Needs ownership over public presentation, citations, and export formats.',
      proofRequirement: 'Published Proscenium edition paired with exported PDF/PNG plates and attribution ledger.',
      activationEvent: 'Edition released through Public Aperture checkpoint',
      platformAffinityHypothesis: ['instagram', 'editorial_newsletter', 'x_twitter'],
      updatedAt: now,
    },
    {
      id: 'aud_xfn_product_design',
      ownerId: uid,
      name: 'Cross-functional product & design associates',
      attractionVector: 'Shared system clarity',
      existingFriction: 'Disconnected strategy docs, design decks, and engineering handoffs',
      productEntryPoint: 'The Loom',
      motivationalLanguage: 'Align product, design, editorial, and GTM peers around one canonical thesis and asset manifest.',
      awarenessStage: 'problem_aware',
      objection: 'Skeptical of marketing briefs that lack concrete deliverables, dependencies, or acceptance criteria.',
      proofRequirement: 'Structured stakeholder brief with explicit scope boundaries, master-asset deduplication, and clear evaluation signals.',
      activationEvent: 'Cross-functional build brief reviewed and approved via Lift',
      platformAffinityHypothesis: ['xfn_product_design', 'xfn_exec_brief', 'xfn_commercial_gtm'],
      updatedAt: now,
    },
    {
      id: 'aud_xfn_commercial_partners',
      ownerId: uid,
      name: 'Executive & commercial business associates',
      attractionVector: 'Defensible market positioning',
      existingFriction: 'Translating nuanced creative differentiation into crisp business value',
      productEntryPoint: 'Brand Likeness',
      motivationalLanguage: 'Connect aesthetic integrity directly to audience activation, partner readiness, and measurable outcomes.',
      awarenessStage: 'product_aware',
      objection: 'Needs concise proposition clarity and concrete proof points rather than abstract aesthetic jargon.',
      proofRequirement: 'One-page executive thesis + partner enablement dossier tying creative angle to activation events.',
      activationEvent: 'Stakeholder alignment sign-off on campaign objective and deliverables',
      platformAffinityHypothesis: ['xfn_exec_brief', 'xfn_commercial_gtm', 'editorial_newsletter'],
      updatedAt: now,
    },
  ];
}

export const DEFAULT_LOOM_CHANNELS: LoomChannelProfile[] = [
  // --- Social & Discovery Platforms ---
  {
    id: 'instagram',
    name: 'Instagram',
    subtitle: 'The Gallery · Visual Sequence & Tactile Proof',
    category: 'social_platform',
    roleLabel: 'Visual Exhibition & Carousel Storytelling',
    nativeFormats: ['5-slide 4:5 carousel', '9:16 Reel walkthrough', '3-frame Story sequence'],
    narrativeMechanics:
      'Opens with an arresting visual-typographic cover slide, unfolds a tactile sequence from raw references to calibrated output across slides 2–4, and closes with an explicit participatory invitation.',
    verifiedRequirements: [
      'Feed carousels support up to 20 frames; 4:5 portrait (1080×1350 px) maximizes vertical reading legibility.',
      'Reels use 9:16 vertical aspect ratio (1080×1920 px) with safe-zone margins for captions and UI chrome.',
      'Alt-text descriptions and burned-in/synced captions required for visual and spoken accessibility.',
    ],
    experimentalRecommendations: [
      'Hypothesis: Pairing a quiet typographic cover with an unadorned interface capture on Slide 3 may lift saves among visual creatives.',
      'Hypothesis: Story sequence with a single question sticker invites direct reference submissions.',
    ],
    defaultEvaluationCriteria: [
      'Carousel saves and bookmark rate',
      'Direct shares via DM',
      'Profile visits and bio link clicks',
      'Qualitative replies referencing aesthetic specifics',
    ],
    defaultAssetBlueprint: [
      {
        label: 'Campaign cover plate',
        action: 'create',
        specification: '4:5 portrait (1080×1350 px) · Typographic thesis over tactile specimen',
        masterSharedKey: 'master_hero_editorial_composition',
        dispatchChamber: 'studio',
      },
      {
        label: 'Reference contact sheet',
        action: 'acquire',
        specification: '4:5 portrait (1080×1350 px) · 9-frame source reference grid from Pocket',
        masterSharedKey: 'master_campaign_contact_sheet',
        dispatchChamber: 'pocket',
      },
      {
        label: 'Aesthetic specification card',
        action: 'adapt',
        specification: '4:5 portrait (1080×1350 px) · Palette, materiality & boundary readout',
        masterSharedKey: 'master_aesthetic_spec_plate',
        dispatchChamber: 'darkroom',
      },
      {
        label: 'Product interface walkthrough',
        action: 'capture',
        specification: '4:5 crop + 9:16 vertical master (1080×1920 px, 30–45s) · Real UI flow',
        masterSharedKey: 'master_product_walkthrough_capture',
        dispatchChamber: 'studio',
      },
      {
        label: 'Closing participatory invitation',
        action: 'write',
        specification: '4:5 closing frame + caption narrative with attribution parameters',
        masterSharedKey: 'master_closing_invitation_copy',
        dispatchChamber: 'scribe',
      },
    ],
    specVersion: 'v2026.1',
    verifiedAt: '2026-12-01',
    sourceProvenance: 'Documented format geometry & accessibility standards (non-algorithmic).',
  },
  {
    id: 'x_twitter',
    name: 'X',
    subtitle: 'The Salon · Thesis, Discourse & Sharp Contrast',
    category: 'social_platform',
    roleLabel: 'Conceptual Argument & Live Demonstration',
    nativeFormats: [
      'Single high-conviction thesis post + crisp UI video',
      '4-post analytical thread with before/after specimen frames',
      'Quote-post intellectual provocation',
    ],
    narrativeMechanics:
      'Leads with a crystalline conceptual distinction in the first two lines, substantiates immediately with a concrete visual artifact or live workflow capture, and invites critical replies rather than promotional clichés.',
    verifiedRequirements: [
      'Standard post limit is 280 characters (long-form available on premium tiers; concise 180–260 char hooks remain universally scannable).',
      'Up to 4 still images (16:9 or 4:5) or 1 native video (16:9 or 1:1 desktop/mobile friendly) per post.',
      'Descriptive image alt text up to 1,000 characters per attached frame.',
    ],
    experimentalRecommendations: [
      'Hypothesis: Opening with a sharp thesis contrast ("Preference vs. Infrastructure") attracts essayists, designers, and AI-native builders into reply threads.',
      'Hypothesis: Placing outbound attribution link in Post 2 or reply preserves clean visual focus on Post 1.',
    ],
    defaultEvaluationCriteria: [
      'Bookmarks (high-intent reference saves)',
      'Substantive quote-posts and discourse replies',
      'Outbound clicks to entry instrument',
      'First-session activation completions',
    ],
    defaultAssetBlueprint: [
      {
        label: 'Opening thesis & 4-part thread copy',
        action: 'write',
        specification: '4 linked posts · 180–240 chars each · Zero filler hashtags',
        dispatchChamber: 'scribe',
      },
      {
        label: 'Before / After reference-to-direction diptych',
        action: 'adapt',
        specification: '16:9 landscape (1920×1080 px) · Raw Pocket grid vs. compiled spec',
        masterSharedKey: 'master_campaign_contact_sheet',
        dispatchChamber: 'darkroom',
      },
      {
        label: 'Silent-legible interface capture',
        action: 'capture',
        specification: '16:9 / 1:1 clean screen capture (25s) with crisp callout captions',
        masterSharedKey: 'master_product_walkthrough_capture',
        dispatchChamber: 'studio',
      },
      {
        label: 'Campaign attribution link',
        action: 'configure',
        specification: 'Canonical route with channel=x & variation identifier',
        masterSharedKey: 'master_campaign_attribution_links',
        dispatchChamber: 'proscenium',
      },
    ],
    specVersion: 'v2026.1',
    verifiedAt: '2026-12-01',
    sourceProvenance: 'Documented media attachment & character bounds (non-algorithmic).',
  } as LoomChannelProfile,
  {
    id: 'tiktok',
    name: 'TikTok',
    subtitle: 'The Atelier in Motion · Process & Visible Transformation',
    category: 'social_platform',
    roleLabel: 'Tactile Screen-plus-Voiceover Demonstration',
    nativeFormats: [
      '35–55s 9:16 vertical transformation study',
      'Photo-mode 6-slide swipeable editorial deck with ambient score',
    ],
    narrativeMechanics:
      'Shows the concrete creative problem in the first 3 seconds (scattered screenshots / flat prompts), walks step-by-step through the actual transformation with calm voiceover and subtle Lyria score, and ends on the tangible artifact.',
    verifiedRequirements: [
      '9:16 full-bleed vertical video (1080×1920 px), H.264/MP4, clear spoken audio + synced on-screen captions.',
      'Keep key typography within central 1080×1420 px safe zone clear of right-rail icons and bottom caption overlay.',
    ],
    experimentalRecommendations: [
      'Hypothesis: Calm curatorial narration over tactile paper/UI cuts outperforms rapid-fire hype editing for design-literate viewers.',
      'Hypothesis: Photo-mode carousel paired with an instrumental Lyria cue encourages frame-by-frame pausing and saves.',
    ],
    defaultEvaluationCriteria: [
      'Full-sequence completion rate and rewatches',
      'Saves to Favorites collections',
      'Comments asking about specific workflow steps',
      'Profile-to-entry activation',
    ],
    defaultAssetBlueprint: [
      {
        label: 'Vertical video walkthrough sequence',
        action: 'adapt',
        specification: '9:16 vertical (1080×1920 px, 40s) · Derived from master UI capture + B-roll',
        masterSharedKey: 'master_product_walkthrough_capture',
        dispatchChamber: 'darkroom',
      },
      {
        label: 'Spoken narration & timed subtitle script',
        action: 'write',
        specification: '95–120 words · Calm first-person studio demonstration script',
        dispatchChamber: 'scribe',
      },
      {
        label: 'Optional Lyria sonic accompaniment',
        action: 'create',
        specification: '30–45s subtle instrumental stem · Warm analog chamber texture',
        masterSharedKey: 'master_sonic_accompaniment',
        dispatchChamber: 'lyria',
      },
    ],
    specVersion: 'v2026.1',
    verifiedAt: '2026-12-01',
    sourceProvenance: 'Documented 9:16 video & safe-margin specifications (non-algorithmic).',
  },
  {
    id: 'pinterest',
    name: 'Pinterest',
    subtitle: 'The Reference Index · Long-Horizon Archival Discovery',
    category: 'social_platform',
    roleLabel: 'Evergreen Specimen & System Indexing',
    nativeFormats: [
      '2:3 vertical editorial specimen pin (1000×1500 px)',
      'Multi-pin curated board sequence',
    ],
    narrativeMechanics:
      'Functions as a durable visual index card—high-craft typography, unmistakable material palette, and keyword-accurate metadata so collectors discover the campaign months after release.',
    verifiedRequirements: [
      '2:3 vertical aspect ratio (1000×1500 px) PNG/JPEG prevents feed truncation.',
      'Pin title (up to 100 chars), descriptive metadata (up to 500 chars), and verified destination URL.',
    ],
    experimentalRecommendations: [
      'Hypothesis: Annotated contact sheets and chromatic breakdown plates earn higher long-tail board saves than promotional slogans.',
    ],
    defaultEvaluationCriteria: [
      'Pin saves into user reference boards',
      'Outbound destination clicks over 30–90 day window',
      'Closeup / zoom inspections on specimen plates',
    ],
    defaultAssetBlueprint: [
      {
        label: '2:3 Archival specimen & palette pin',
        action: 'adapt',
        specification: '2:3 vertical (1000×1500 px) · Adapted from hero editorial + spec plate',
        masterSharedKey: 'master_hero_editorial_composition',
        dispatchChamber: 'darkroom',
      },
      {
        label: '2:3 Annotated 9-frame contact sheet pin',
        action: 'adapt',
        specification: '2:3 vertical (1000×1500 px) · Adapted from master contact sheet',
        masterSharedKey: 'master_campaign_contact_sheet',
        dispatchChamber: 'pocket',
      },
      {
        label: 'Indexical pin metadata & destination link',
        action: 'configure',
        specification: 'Semantic title, alt text & canonical destination parameters',
        masterSharedKey: 'master_campaign_attribution_links',
        dispatchChamber: 'proscenium',
      },
    ],
    specVersion: 'v2026.1',
    verifiedAt: '2026-12-01',
    sourceProvenance: 'Documented 2:3 pin geometry & metadata limits (non-algorithmic).',
  },

  // --- Cross-Functional Business Associates & Stakeholder Contexts ---
  {
    id: 'xfn_exec_brief',
    name: 'Executive & Strategy Associates',
    subtitle: 'Leadership Alignment · Strategic Thesis & Decision Memo',
    category: 'cross_functional_stakeholder',
    roleLabel: 'Executive Narrative, Positioning & Scope Sign-Off',
    nativeFormats: [
      '1-page narrative decision memo',
      '4-slide strategic positioning & proof deck',
      'Risk, boundary & milestone ledger',
    ],
    narrativeMechanics:
      'Opens with the core strategic thesis and market/product opportunity in plain prose, states explicit non-goals and brand boundaries, demonstrates concrete proof via the hero artifact, and defines unambiguous success criteria.',
    verifiedRequirements: [
      'Must state single canonical thesis, target activation metric, resource/production scope, and explicit non-goals on page 1.',
      'All claims must distinguish verified product capabilities and measured data from testable market hypotheses.',
    ],
    experimentalRecommendations: [
      'Hypothesis: Embedding the live deduplicated Asset Manifest alongside the 1-page memo shortens cross-team review cycles.',
    ],
    defaultEvaluationCriteria: [
      'Executive alignment and scope sign-off velocity',
      'Clarity of positioning across leadership peers',
      'Zero unresolved strategic contradictions prior to production',
    ],
    defaultAssetBlueprint: [
      {
        label: '1-Page Executive Narrative & Thesis Memo',
        action: 'write',
        specification: 'Structured 500-word decision memo · Thesis, objective, proof & non-goals',
        dispatchChamber: 'scribe',
      },
      {
        label: 'Hero visual proof & before/after exhibit',
        action: 'create',
        specification: '16:9 monograph slide (1920×1080 px) · Visualizes core proposition',
        masterSharedKey: 'master_hero_editorial_composition',
        dispatchChamber: 'studio',
      },
      {
        label: 'Governance & milestone tracking links',
        action: 'configure',
        specification: 'Canonical JSON-LD & Continuum revision reference',
        masterSharedKey: 'master_campaign_attribution_links',
        dispatchChamber: 'continuum',
      },
    ],
    specVersion: 'v2026.1',
    verifiedAt: '2026-12-01',
    sourceProvenance: 'Mimi Cross-Functional Decision Memo Protocol.',
  },
  {
    id: 'xfn_product_design',
    name: 'Product, Design & Engineering Associates',
    subtitle: 'Build & UX Alignment · System Spec & Workflow Walkthrough',
    category: 'cross_functional_stakeholder',
    roleLabel: 'Cross-Functional Product, Design & Engineering Handoff',
    nativeFormats: [
      'Annotated end-to-end user journey capture',
      'System contract & edge-case specification',
      'Component & aesthetic token reference sheet',
    ],
    narrativeMechanics:
      'Translates creative intention into exact interaction states, entry-point friction removal, aesthetic tokens (Tailor / Brand Likeness), and verifiable acceptance criteria so product, design, and engineering build from the same blueprint.',
    verifiedRequirements: [
      'Every user-facing promise in the campaign must map to an implemented, testable product entry point and activation event.',
      'Shared visual and UI captures must reflect real system state without mock telemetry or fabricated screens.',
    ],
    experimentalRecommendations: [
      'Hypothesis: Reviewing the onboarding/activation friction column from the Audience Matrix jointly with Product & Design uncovers high-leverage UX polish before launch.',
    ],
    defaultEvaluationCriteria: [
      '100% parity between campaign promise and live product entry flow',
      'Zero blocking handoff ambiguities across Design and Engineering',
      'Measured completion of target activation event in QA',
    ],
    defaultAssetBlueprint: [
      {
        label: 'End-to-end product entry walkthrough',
        action: 'capture',
        specification: '16:9 annotated screen recording · Real entry point to activation event',
        masterSharedKey: 'master_product_walkthrough_capture',
        dispatchChamber: 'studio',
      },
      {
        label: 'Aesthetic & design-token specification plate',
        action: 'adapt',
        specification: 'Swatches, typography & Brand Likeness guardrails sheet',
        masterSharedKey: 'master_aesthetic_spec_plate',
        dispatchChamber: 'tailor',
      },
      {
        label: 'Cross-functional acceptance & UX friction brief',
        action: 'write',
        specification: 'Structured technical-creative alignment brief with dependencies',
        dispatchChamber: 'scribe',
      },
    ],
    specVersion: 'v2026.1',
    verifiedAt: '2026-12-01',
    sourceProvenance: 'Mimi Cross-Functional Build & UX Protocol.',
  },
  {
    id: 'xfn_commercial_gtm',
    name: 'Commercial, Partnerships & GTM Associates',
    subtitle: 'Field Enablement · Positioning Playbook & Objection Matrix',
    category: 'cross_functional_stakeholder',
    roleLabel: 'Partner, Sales, PR & Community Enablement',
    nativeFormats: [
      'Partner & associate positioning brief',
      'Audience objection-to-proof matrix',
      'Curated shareable proof kit',
    ],
    narrativeMechanics:
      'Equips commercial, PR, and partnership associates with articulate language, audience-specific entry hooks, honest objection handling, and ready-to-share proof artifacts.',
    verifiedRequirements: [
      'Must pair every audience claim with its concrete proof requirement and prohibit unsupported superlatives.',
      'Must include canonical shareable Edition / Edit artifacts authorized through Public Aperture.',
    ],
    experimentalRecommendations: [
      'Hypothesis: Giving commercial associates 3 audience-specific entry hooks (Visual Creatives, Creative Directors, Publishers) improves partner conversation relevance.',
    ],
    defaultEvaluationCriteria: [
      'Associate confidence and message consistency across conversations',
      'Partner / press response rate on curated proof kit',
      'Qualified introductions and activated partner accounts',
    ],
    defaultAssetBlueprint: [
      {
        label: 'Curated reference & proof contact sheet',
        action: 'acquire',
        specification: 'Shareable high-res proof sheet from Pocket & Stands',
        masterSharedKey: 'master_campaign_contact_sheet',
        dispatchChamber: 'pocket',
      },
      {
        label: 'Associate narrative & objection playbook',
        action: 'write',
        specification: '2-page conversational guide · Hooks, proof points & boundaries',
        dispatchChamber: 'scribe',
      },
      {
        label: 'Authorized Proscenium showcase & attribution links',
        action: 'configure',
        specification: 'Public/unlisted showcase link with partner attribution IDs',
        masterSharedKey: 'master_campaign_attribution_links',
        dispatchChamber: 'proscenium',
      },
    ],
    specVersion: 'v2026.1',
    verifiedAt: '2026-12-01',
    sourceProvenance: 'Mimi Commercial & Partner Enablement Protocol.',
  },
  {
    id: 'editorial_newsletter',
    name: 'Editorial Dispatch & Press Desk',
    subtitle: 'Longform Letter · Substack, Journal & Cultural Press',
    category: 'editorial_publication',
    roleLabel: 'Longform Essayistic Release & Press Monograph',
    nativeFormats: [
      '750–1,200 word illustrated editorial letter',
      'Proscenium web monograph + Press kit card',
    ],
    narrativeMechanics:
      'Develops the intellectual argument at unhurried essayistic length, weaving source references, product philosophy, and visual plates into a piece worth reading in its own right.',
    verifiedRequirements: [
      'Optimal reading measure (65–75ch), high-resolution 3:2 or 4:5 plates with figure captions, and explicit source attribution.',
    ],
    experimentalRecommendations: [
      'Hypothesis: Publishing a companion Proscenium edition alongside an email letter deepens reader dwell time and organic forwarding.',
    ],
    defaultEvaluationCriteria: [
      'Read-through completion and direct reader replies',
      'Organic forwards and publication citations',
      'Deep-link visits into referenced Mimi chambers',
    ],
    defaultAssetBlueprint: [
      {
        label: 'Hero editorial monograph plate',
        action: 'create',
        specification: '3:2 / 4:5 publication plate with figure caption',
        masterSharedKey: 'master_hero_editorial_composition',
        dispatchChamber: 'studio',
      },
      {
        label: 'Longform editorial essay & press note',
        action: 'write',
        specification: '900-word essayistic dispatch grounded in Brand Doctrine',
        dispatchChamber: 'studio',
      },
      {
        label: 'Share card & canonical edition route',
        action: 'adapt',
        specification: 'OpenGraph 1200×630 card + Proscenium link',
        masterSharedKey: 'master_aesthetic_spec_plate',
        dispatchChamber: 'proscenium',
      },
    ],
    specVersion: 'v2026.1',
    verifiedAt: '2026-12-01',
    sourceProvenance: 'Editorial Publication & OpenGraph Standards.',
  },
];

export const LOOM_CHANNEL_PRESETS: Array<{
  id: string;
  label: string;
  description: string;
  channelIds: string[];
  recommendedDistribution: LoomDistributionMode;
}> = [
  {
    id: 'preset_social_platforms',
    label: 'Social & Discovery Platforms',
    description: 'Instagram, X, TikTok & Pinterest — independently reasoned native briefs.',
    channelIds: ['instagram', 'x_twitter', 'tiktok', 'pinterest'],
    recommendedDistribution: 'organic',
  },
  {
    id: 'preset_cross_functional',
    label: 'Cross-Functional Business Associates',
    description:
      'Executive Memo, Product/Design/Eng Alignment & Commercial/GTM Enablement.',
    channelIds: ['xfn_exec_brief', 'xfn_product_design', 'xfn_commercial_gtm'],
    recommendedDistribution: 'cross_functional_internal',
  },
  {
    id: 'preset_hybrid_launch',
    label: 'Integrated Launch (Stakeholders + Social + Press)',
    description:
      'Align internal associates and external platforms from one canonical campaign thesis.',
    channelIds: [
      'xfn_exec_brief',
      'xfn_product_design',
      'instagram',
      'x_twitter',
      'editorial_newsletter',
    ],
    recommendedDistribution: 'community_launch',
  },
];

const BUILTIN_CONCORDANCE_INSTRUMENTS: Record<
  string,
  { chamber: string; label: string; entityType: 'concordance_entry' | 'brand_doctrine'; id: string; roleNote: string }
> = {
  commencer: {
    chamber: 'tailor',
    label: 'Commencer · 9-Image Visual Intake',
    entityType: 'concordance_entry',
    id: 'instrument_commencer',
    roleNote: 'Converts visual reference boards into structured aesthetic specifications.',
  },
  tailor: {
    chamber: 'tailor',
    label: 'The Tailor · Aesthetic DNA Calibration',
    entityType: 'concordance_entry',
    id: 'instrument_tailor',
    roleNote: 'Supplies personal stylistic axes, palette materiality, and creative boundaries.',
  },
  branddoctrine: {
    chamber: 'the_loom',
    label: 'Brand Doctrine · Axis 10 Foundation',
    entityType: 'brand_doctrine',
    id: MIMI_INITIAL_BRAND_DOCTRINE_ID,
    roleNote: 'Anchors brand thesis, proposition, visual promise, and house boundaries.',
  },
  brandlikeness: {
    chamber: 'tailor',
    label: 'Axis 10 — Brand Likeness',
    entityType: 'concordance_entry',
    id: 'instrument_brand_likeness',
    roleNote: 'Applies persistent house typography, swatches, and editorial rules.',
  },
  tastegraph: {
    chamber: 'dossier',
    label: 'Taste Graph · Constellation & Lineage',
    entityType: 'concordance_entry',
    id: 'instrument_taste_graph',
    roleNote: 'Maps structural relationships across approved cultural and aesthetic nodes.',
  },
  studio: {
    chamber: 'studio',
    label: 'The Studio · Editorial Composition Desk',
    entityType: 'concordance_entry',
    id: 'instrument_studio',
    roleNote: 'Produces bound editorial editions, narrative prose, and visual plates.',
  },
  scry: {
    chamber: 'scry',
    label: 'Scry Engine · Cultural & Audience Research',
    entityType: 'concordance_entry',
    id: 'instrument_scry',
    roleNote: 'Investigates cultural lineages, audience tensions, and cited evidence.',
  },
  pocket: {
    chamber: 'pocket',
    label: 'The Pocket · Reference Specimen Vault',
    entityType: 'concordance_entry',
    id: 'instrument_pocket',
    roleNote: 'Supplies saved visual fragments, contact-sheet sources, and citations.',
  },
  darkroom: {
    chamber: 'concordance',
    label: 'The Darkroom · Optical Treatment Lab',
    entityType: 'concordance_entry',
    id: 'instrument_darkroom',
    roleNote: 'Adapts visual assets with calibrated film/paper recipes and aspect ratios.',
  },
  editionlightbox: {
    chamber: 'proscenium',
    label: 'Edition Lightbox & Proscenium',
    entityType: 'concordance_entry',
    id: 'instrument_edition_lightbox',
    roleNote: 'Presents approved editorial artifacts for public and unlisted circulation.',
  },
  theedit: {
    chamber: 'wardrobe',
    label: 'The Edit · Curated Object Commentary',
    entityType: 'concordance_entry',
    id: 'instrument_the_edit',
    roleNote: 'Pairs material object specifications with critical editorial perspective.',
  },
};

export function extractConcordanceTokensFromText(text: string): string[] {
  const matches = String(text || '').match(/@[A-Za-z0-9_\-.]+/g) || [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of matches) {
    const clean = raw.trim();
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

export function resolveLoomConcordanceBindings(params: {
  tokens: string[];
  doctrine: LoomBrandDoctrine;
  zines?: ZineMetadata[];
  pocketItems?: PocketItem[];
  specimens?: SpecimenRecord[];
  wardrobeItems?: WardrobeItem[];
  treatments?: TreatmentRecipe[];
}): LoomConcordanceBinding[] {
  const {
    tokens,
    doctrine,
    zines = [],
    pocketItems = [],
    specimens = [],
    wardrobeItems = [],
    treatments = [],
  } = params;

  const bindings: LoomConcordanceBinding[] = [];
  const seen = new Set<string>();

  for (const rawToken of tokens) {
    const cleanToken = rawToken.startsWith('@') ? rawToken : `@${rawToken}`;
    const normalized = cleanToken.slice(1).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);

    if (normalized === 'branddoctrine') {
      bindings.push({
        token: cleanToken,
        canonicalRef: doctrine.canonicalRef,
        chamber: 'The Loom · Brand Doctrine',
        label: `${doctrine.brandName} Doctrine (${doctrine.versionLabel})`,
        sourceId: doctrine.id,
        roleNote: doctrine.dimensions.brandThesis,
      });
      continue;
    }

    const builtin = BUILTIN_CONCORDANCE_INSTRUMENTS[normalized];
    if (builtin) {
      bindings.push({
        token: cleanToken,
        canonicalRef: formatCanonicalRef({
          entityType: builtin.entityType,
          id: builtin.id,
          version: 1,
        }),
        chamber: builtin.chamber,
        label: builtin.label,
        sourceId: builtin.id,
        roleNote: builtin.roleNote,
      });
      continue;
    }

    const matchedZine = zines.find((z) =>
      z.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes(normalized)
    );
    if (matchedZine) {
      bindings.push({
        token: cleanToken,
        canonicalRef: formatCanonicalRef({
          entityType: 'zine',
          id: matchedZine.id,
          version: matchedZine.revisionNumber || 1,
        }),
        chamber: 'Studio · Bound Edition',
        label: matchedZine.title,
        sourceId: matchedZine.id,
        roleNote:
          matchedZine.content?.oracular_mirror ||
          matchedZine.conceptualThesis ||
          'Bound Studio edition source.',
      });
      continue;
    }

    const matchedPocket = pocketItems.find((p) => {
      const pocketTitle =
        p.content?.plateHeadline ||
        p.content?.zineTitle ||
        p.content?.fileName ||
        p.content?.scriptHeadline ||
        '';
      return pocketTitle.toLowerCase().replace(/[^a-z0-9]/g, '').includes(normalized);
    });
    if (matchedPocket) {
      const pocketLabel =
        matchedPocket.content?.plateHeadline ||
        matchedPocket.content?.zineTitle ||
        matchedPocket.content?.fileName ||
        matchedPocket.content?.scriptHeadline ||
        matchedPocket.id;
      bindings.push({
        token: cleanToken,
        canonicalRef: formatCanonicalRef({
          entityType: 'pocket_item',
          id: matchedPocket.id,
        }),
        chamber: 'Pocket · Specimen',
        label: pocketLabel,
        sourceId: matchedPocket.id,
        roleNote: 'Saved Pocket reference material.',
      });
      continue;
    }

    const matchedSpecimen = specimens.find((s) =>
      s.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes(normalized)
    );
    if (matchedSpecimen) {
      bindings.push({
        token: cleanToken,
        canonicalRef: formatCanonicalRef({
          entityType: 'specimen',
          id: matchedSpecimen.id,
        }),
        chamber: 'Specimens',
        label: matchedSpecimen.title,
        sourceId: matchedSpecimen.id,
        roleNote:
          matchedSpecimen.notes || matchedSpecimen.description || 'Registered visual specimen.',
      });
      continue;
    }

    const matchedGarment = wardrobeItems.find((w) =>
      w.title.toLowerCase().replace(/[^a-z0-9]/g, '').includes(normalized)
    );
    if (matchedGarment) {
      bindings.push({
        token: cleanToken,
        canonicalRef: formatCanonicalRef({
          entityType: 'garment',
          id: matchedGarment.id,
          version: matchedGarment.version || 1,
        }),
        chamber: 'Wardrobe',
        label: matchedGarment.title,
        sourceId: matchedGarment.id,
        roleNote: matchedGarment.category || 'Material Wardrobe reference.',
      });
      continue;
    }

    const matchedTreatment = treatments.find((t) =>
      t.name.toLowerCase().replace(/[^a-z0-9]/g, '').includes(normalized)
    );
    if (matchedTreatment) {
      bindings.push({
        token: cleanToken,
        canonicalRef: formatCanonicalRef({
          entityType: 'concordance_entry',
          id: matchedTreatment.id,
        }),
        chamber: 'Darkroom',
        label: matchedTreatment.name,
        sourceId: matchedTreatment.id,
        roleNote: matchedTreatment.description || 'Darkroom optical recipe.',
      });
      continue;
    }

    const safeId = cleanToken
      .slice(1)
      .replace(/[^a-zA-Z0-9_\-.]/g, '_')
      .slice(0, 64) || 'custom_ref';
    bindings.push({
      token: cleanToken,
      canonicalRef: formatCanonicalRef({
        entityType: 'concordance_entry',
        id: `ref_${safeId}`,
      }),
      chamber: 'Concordance',
      label: cleanToken,
      sourceId: `ref_${safeId}`,
      roleNote: 'Author-declared Concordance reference token.',
    });
  }

  return bindings;
}

export function compileSourceCampaignThesis(params: {
  originMode: LoomOriginMode;
  headlineSeed: string;
  intention: string;
  objective: string;
  productEntryPoint: string;
  unstructuredBrief?: string;
  sourceEdition?: ZineMetadata | null;
  doctrine: LoomBrandDoctrine;
  selectedAudiences: LoomAudienceSegment[];
}): string {
  const {
    originMode,
    headlineSeed,
    intention,
    objective,
    productEntryPoint,
    unstructuredBrief,
    sourceEdition,
    doctrine,
    selectedAudiences,
  } = params;

  const cleanHeadline = headlineSeed.trim() || doctrine.dimensions.brandThesis;
  const cleanIntention =
    intention.trim() ||
    (sourceEdition
      ? `Translate the bound edition "${sourceEdition.title}" into multi-context creative and stakeholder narratives.`
      : doctrine.dimensions.accessibleProposition);
  const cleanEntry = productEntryPoint.trim() || 'Commencer';
  const cleanObjective = objective.trim() || 'Product discovery and first-use activation.';
  const audienceFocus =
    selectedAudiences.length > 0
      ? selectedAudiences
          .slice(0, 3)
          .map((a) => a.name.toLowerCase())
          .join(', ')
      : 'discerning creators and collaborators';

  const modeFraming =
    originMode === 'comprehend'
      ? `Distilled from reference analysis${unstructuredBrief?.trim() ? ` ("${unstructuredBrief.trim().slice(0, 110)}${unstructuredBrief.trim().length > 110 ? '…' : ''}")` : ''}`
      : originMode === 'translate'
      ? `Translated from ${sourceEdition ? `edition "${sourceEdition.title}"` : 'existing creative material'}`
      : `Originated from ${doctrine.brandName} Doctrine`;

  return `${cleanHeadline} — ${modeFraming}: ${cleanIntention} Anchor every expression in ${doctrine.dimensions.contentPhilosophy.toLowerCase().replace(/\.$/, '')}, guiding ${audienceFocus} toward ${cleanEntry} to achieve ${cleanObjective.charAt(0).toLowerCase()}${cleanObjective.slice(1)}`;
}

export function generateDefaultCreativeApproaches(params: {
  headlineSeed: string;
  intention: string;
  productEntryPoint: string;
  doctrine: LoomBrandDoctrine;
  existingApproaches?: LoomCreativeApproach[];
}): LoomCreativeApproach[] {
  const { headlineSeed, intention, productEntryPoint, doctrine, existingApproaches = [] } = params;
  const seed = headlineSeed.trim() || 'Taste is a language.';
  const entry = productEntryPoint.trim() || 'Commencer';
  const statusMap = new Map<string, { status: LoomApproachApprovalStatus; note?: string; hook?: string }>();
  for (const prev of existingApproaches) {
    statusMap.set(prev.code, {
      status: prev.status,
      note: prev.userRevisionNote,
      hook: prev.status === 'revised' ? prev.hook : undefined,
    });
  }

  return [
    {
      id: 'approach_a_editorial_seduction',
      code: 'A',
      title: 'Editorial Seduction',
      leadStrategy: 'Lead with visual sophistication, curatorial atmosphere, and conceptual curiosity.',
      hook:
        statusMap.get('A')?.hook ||
        (seed.toLowerCase().includes('taste is a language')
          ? 'Taste is a language. Learn to articulate yours.'
          : `${seed.replace(/\.$/, '')}. Articulate the grammar behind what moves you.`),
      suitability: 'Suitable for editorial discovery, executive framing, and brand awareness.',
      rationale: `Honors "${doctrine.dimensions.editorialPhilosophy}" while positioning ${entry} as an atelier instrument rather than a utility widget.`,
      status: statusMap.get('A')?.status || 'approved',
      userRevisionNote: statusMap.get('A')?.note,
    },
    {
      id: 'approach_b_demonstrative_transformation',
      code: 'B',
      title: 'Demonstrative Transformation',
      leadStrategy:
        'Lead with the visible step-by-step transformation from raw references into structured aesthetic specifications.',
      hook:
        statusMap.get('B')?.hook ||
        (entry.toLowerCase() === 'commencer'
          ? 'Nine images. One coherent creative language.'
          : `From scattered references to executable direction inside ${entry}.`),
      suitability:
        'Suitable for product comprehension, cross-functional build alignment, and first-use activation.',
      rationale: `Directly operationalizes "${doctrine.dimensions.contentPhilosophy}" by letting the concrete transformation carry the proof.`,
      status: statusMap.get('B')?.status || 'approved',
      userRevisionNote: statusMap.get('B')?.note,
    },
    {
      id: 'approach_c_intellectual_provocation',
      code: 'C',
      title: 'Intellectual Provocation',
      leadStrategy:
        'Lead with a sharp philosophical question about taste, authorship, shared vocabulary, and creative agency.',
      hook:
        statusMap.get('C')?.hook ||
        'Is your taste a passing preference, or a system of knowledge you can build with?',
      suitability:
        'Suitable for salon discourse, essayistic letters, and strategic leadership debates.',
      rationale: `Invites active participation ("${doctrine.dimensions.communityPhilosophy}") around ${intention.slice(0, 90) || 'creative direction'}.`,
      status: statusMap.get('C')?.status || 'proposed',
      userRevisionNote: statusMap.get('C')?.note,
    },
    {
      id: 'approach_d_creator_utility',
      code: 'D',
      title: 'Creator & Collaborator Utility',
      leadStrategy:
        'Lead with an immediately recognizable workflow friction and demonstrate the clean structural resolution.',
      hook:
        statusMap.get('D')?.hook ||
        'Stop collecting inspiration and strategy notes that never survive handoff.',
      suitability:
        'Suitable for problem-aware creators, product/design/GTM associates, and pragmatic onboarding.',
      rationale: `Bridges "${doctrine.dimensions.accessibleProposition}" directly into measurable activation without hype.`,
      status: statusMap.get('D')?.status || 'proposed',
      userRevisionNote: statusMap.get('D')?.note,
    },
  ];
}

export function compilePlatformDossier(params: {
  channel: LoomChannelProfile;
  campaignName: string;
  sourceThesis: string;
  intention: string;
  objective: string;
  productEntryPoint: string;
  doctrine: LoomBrandDoctrine;
  approvedApproaches: LoomCreativeApproach[];
  audiences: LoomAudienceSegment[];
  existingDossier?: LoomPlatformDossier | null;
}): LoomPlatformDossier {
  const {
    channel,
    campaignName,
    sourceThesis,
    intention,
    objective,
    productEntryPoint,
    doctrine,
    approvedApproaches,
    audiences,
    existingDossier,
  } = params;

  const activeApproaches =
    approvedApproaches.length > 0
      ? approvedApproaches
      : [
          {
            id: 'fallback_editorial',
            code: 'A',
            title: 'Editorial Seduction',
            leadStrategy: 'Lead with visual sophistication and conceptual clarity.',
            hook: campaignName || doctrine.dimensions.brandThesis,
            suitability: 'Editorial & strategic alignment',
            rationale: doctrine.dimensions.contentPhilosophy,
            status: 'approved' as const,
          },
        ];

  // Match audiences with affinity for this channel, falling back to selected campaign audiences
  const matchedAudiences = audiences.filter((a) =>
    a.platformAffinityHypothesis.some((cid) => cid.toLowerCase() === channel.id.toLowerCase())
  );
  const effectiveAudiences =
    matchedAudiences.length > 0 ? matchedAudiences : audiences.slice(0, 2);
  const primaryAudience = effectiveAudiences[0];

  // Pick approach combination best suited to channel category
  const primaryApproach =
    channel.category === 'cross_functional_stakeholder'
      ? activeApproaches.find((a) => a.code === 'B' || a.code === 'D') || activeApproaches[0]
      : channel.id === 'x_twitter' || channel.category === 'editorial_publication'
      ? activeApproaches.find((a) => a.code === 'C' || a.code === 'A') || activeApproaches[0]
      : channel.id === 'tiktok'
      ? activeApproaches.find((a) => a.code === 'B' || a.code === 'D') || activeApproaches[0]
      : activeApproaches[0];

  const secondaryApproach = activeApproaches.find((a) => a.id !== primaryApproach.id);

  const approachSummary = secondaryApproach
    ? `${primaryApproach.title} (${primaryApproach.code}) + ${secondaryApproach.title} (${secondaryApproach.code})`
    : `${primaryApproach.title} (${primaryApproach.code})`;

  // Channel-native opening hook (independently reasoned per channel!)
  let openingHook = primaryApproach.hook;
  if (channel.id === 'instagram') {
    openingHook =
      campaignName.toLowerCase().includes('taste')
        ? 'Your aesthetic is more than a moodboard.'
        : `${campaignName}: from collected references to a visual system of your own.`;
  } else if (channel.id === 'x_twitter') {
    openingHook = `${primaryApproach.hook} Most tools ask you to describe an output from scratch. ${doctrine.brandName} starts from the references you already trust—and compiles them into reusable direction.`;
  } else if (channel.id === 'tiktok') {
    openingHook = `Watch nine scattered reference images become a complete creative direction system in ${productEntryPoint || 'Commencer'}—palette, materiality, typography, and boundaries.`;
  } else if (channel.id === 'pinterest') {
    openingHook = `${campaignName} · Reference Contact Sheet & Calibrated Aesthetic Specification (${productEntryPoint || 'Mimi'}).`;
  } else if (channel.id === 'xfn_exec_brief') {
    openingHook = `Strategic Thesis: ${doctrine.dimensions.brandThesis} Through "${campaignName}", we position ${productEntryPoint || 'Mimi'} around ${objective.toLowerCase()}`;
  } else if (channel.id === 'xfn_product_design') {
    openingHook = `Cross-Functional Build Alignment (${campaignName}): Every touchpoint demonstrates ${productEntryPoint || 'the instrument'} resolving "${primaryAudience?.existingFriction || 'fragmented creative context'}" into "${primaryAudience?.activationEvent || 'verified activation'}".`;
  } else if (channel.id === 'xfn_commercial_gtm') {
    openingHook = `Partner & Associate Positioning (${campaignName}): Lead with "${doctrine.dimensions.accessibleProposition}" and substantiate immediately with ${primaryAudience?.proofRequirement?.toLowerCase() || 'live reference-to-direction proof'}.`;
  } else if (channel.category === 'cross_functional_stakeholder' || channel.isCustom) {
    openingHook = `${channel.name} Brief — ${campaignName}: ${intention || sourceThesis}`;
  }

  // Channel-native body copy / brief narrative
  const bodyCopyDraft =
    channel.category === 'cross_functional_stakeholder'
      ? [
          `1. Context & Intention: ${intention || sourceThesis}`,
          `2. Stakeholder Hypothesis: ${
            primaryAudience
              ? `For ${primaryAudience.name.toLowerCase()}, address "${primaryAudience.existingFriction}" and answer the core objection ("${primaryAudience.objection}") via ${primaryAudience.proofRequirement.toLowerCase()}`
              : 'Provide concrete system demonstration, explicit scope boundaries, and shared acceptance criteria.'
          }`,
          `3. Guardrails (${doctrine.brandName} Doctrine ${doctrine.versionLabel}): ${doctrine.dimensions.brandBoundaries}`,
          `4. Target Outcome: ${objective} (Entry: ${productEntryPoint || 'Studio'}).`,
        ].join('\n')
      : [
          openingHook,
          '',
          `${intention || doctrine.dimensions.accessibleProposition}`,
          primaryAudience
            ? `Built for ${primaryAudience.name.toLowerCase()} navigating ${primaryAudience.existingFriction.toLowerCase()}—demonstrating ${primaryAudience.proofRequirement.charAt(0).toLowerCase()}${primaryAudience.proofRequirement.slice(1)}`
            : doctrine.dimensions.visualPromise,
          '',
          `Explore via ${productEntryPoint || 'Mimi'} — ${doctrine.dimensions.communityPhilosophy}`,
        ].join('\n');

  const compositionDirective = [
    `Typography: ${doctrine.typographySystem || 'Editorial Serif & Indexical Mono'}.`,
    `Palette: Primary ${doctrine.primarySwatch || '#1C1917'} · Accent ${doctrine.accentSwatch || '#109E6C'}.`,
    doctrine.tailorConditioningSummary
      ? `Personal Tailor Conditioning: ${doctrine.tailorConditioningSummary}.`
      : `Visual Promise: ${doctrine.dimensions.visualPromise}`,
    `Boundaries: ${doctrine.dimensions.brandBoundaries}`,
  ].join(' ');

  const assetSpecifications: LoomPlatformAssetRow[] = channel.defaultAssetBlueprint.map(
    (bp, idx) => ({
      id: `asset_${channel.id}_${idx + 1}`,
      label: bp.label,
      action: bp.action,
      specification: bp.specification,
      masterSharedKey: bp.masterSharedKey || `channel_only_${channel.id}_${idx + 1}`,
      dispatchChamber: bp.dispatchChamber,
    })
  );

  return {
    id: existingDossier?.id || `dossier_${channel.id}`,
    channelId: channel.id,
    channelName: channel.name,
    channelSubtitle: channel.subtitle,
    channelCategory: channel.category,
    status: existingDossier?.status === 'approved' ? 'approved' : 'draft',
    appliedApproachIds: activeApproaches.map((a) => a.id),
    creativeApproachSummary: approachSummary,
    targetAudienceNames: effectiveAudiences.map((a) => a.name),
    audienceHypothesis: primaryAudience
      ? `Testable hypothesis: ${primaryAudience.name} (${primaryAudience.awarenessStage.replace('_', '-')}) engage on ${channel.name} when attracted by ${primaryAudience.attractionVector.toLowerCase()} and shown ${primaryAudience.proofRequirement.toLowerCase()}`
      : `Testable hypothesis: Audiences on ${channel.name} respond to concrete demonstration over abstract announcement.`,
    deliverableFormats: [...channel.nativeFormats],
    narrativeMechanics: channel.narrativeMechanics,
    proposedOpeningHook: openingHook,
    bodyCopyDraft,
    compositionDirective,
    distributionStrategy:
      channel.category === 'cross_functional_stakeholder'
        ? `Circulate structured brief + live proof capture asynchronously ahead of review; resolve open objections against ${doctrine.brandName} Doctrine boundaries.`
        : `Organic native release anchored in ${channel.nativeFormats[0] || 'primary format'}; zero paid boost assumptions; invite participatory replies and reference sharing.`,
    evaluationCriteria: [...channel.defaultEvaluationCriteria],
    verifiedPlatformRequirements: [...channel.verifiedRequirements],
    experimentalRecommendations: [...channel.experimentalRecommendations],
    specVersion: channel.specVersion,
    specVerifiedAt: channel.verifiedAt,
    assetSpecifications,
    lastGeneratedAt: Date.now(),
    regeneratedCount: (existingDossier?.regeneratedCount || 0) + (existingDossier ? 1 : 0),
  };
}

const CHAMBER_LABELS: Record<LoomChamberDispatchTarget, string> = {
  tailor: 'Tailor · Aesthetic & Brand Conditioning',
  pocket: 'Pocket · Source Reference Acquisition',
  scry: 'Scry · Audience & Cultural Research',
  studio: 'Studio · Editorial & Narrative Creation',
  darkroom: 'Darkroom · Optical & Ratio Adaptation',
  lyria: 'Lyria · Optional Sonic Accompaniment',
  scribe: 'Scribe · Platform Copy & Script Variations',
  proscenium: 'Proscenium · Approved Public Distribution',
  continuum: 'Continuum · Campaign Lineage & History',
  the_edit: 'The Edit · Curated Object & Embed Desk',
};

const SHARED_MASTER_TITLES: Record<
  string,
  {
    title: string;
    subtitle: string;
    action: LoomAssetAction;
    dispatchChamber: LoomChamberDispatchTarget;
    duration?: string;
    motion: string;
  }
> = {
  master_campaign_contact_sheet: {
    title: 'Master campaign contact sheet',
    subtitle: 'Pocket / existing 9-frame reference specimen grid',
    action: 'acquire',
    dispatchChamber: 'pocket',
    motion: 'Static archival contact-sheet grid with crisp indexical numbering',
  },
  master_hero_editorial_composition: {
    title: 'Hero editorial composition',
    subtitle: 'Studio / canonical campaign key visual & cover plate',
    action: 'create',
    dispatchChamber: 'studio',
    motion: 'Still publication plate (optional subtle ken-burns only in video derivatives)',
  },
  master_product_walkthrough_capture: {
    title: 'Product & workflow walkthrough master',
    subtitle: 'Interface screen recording · Single capture with channel derivatives',
    action: 'capture',
    dispatchChamber: 'studio',
    duration: '30–45s master sequence',
    motion: 'Calm, real-time cursor cadence; zero synthetic speed-ramps or fake HUD overlays',
  },
  master_aesthetic_spec_plate: {
    title: 'Aesthetic specification & token plate',
    subtitle: 'Darkroom / Tailor palette, materiality & house boundary readout',
    action: 'adapt',
    dispatchChamber: 'darkroom',
    motion: 'Clean typographic specimen card adapted per destination aspect ratio',
  },
  master_sonic_accompaniment: {
    title: 'Sonic accompaniment stem',
    subtitle: 'Optional Lyria instrumental directive',
    action: 'create',
    dispatchChamber: 'lyria',
    duration: '35s loopable chamber cue',
    motion: 'Restrained acoustic/analog texture supporting voiceover intelligibility',
  },
  master_closing_invitation_copy: {
    title: 'Campaign narrative & participatory invitation',
    subtitle: 'Scribe / channel-specific hooks, captions & stakeholder memos',
    action: 'write',
    dispatchChamber: 'scribe',
    motion: 'Textual manuscript & timed subtitle track',
  },
  master_campaign_attribution_links: {
    title: 'Campaign attribution & canonical routes',
    subtitle: 'Proscenium / platform, stakeholder & variation identifiers',
    action: 'configure',
    dispatchChamber: 'proscenium',
    motion: 'Deterministic URL & JSON-LD provenance binding',
  },
};

/**
 * Compiles a deduplicated Production Asset Manifest across all active dossiers.
 * Shared `masterSharedKey` requirements across multiple channels collapse into ONE
 * Master Asset with linked channel derivatives—preventing redundant regeneration
 * while preserving existing production completion statuses.
 */
export function compileDeduplicatedAssetManifest(params: {
  campaignCanonicalRef: string;
  campaignName: string;
  dossiers: LoomPlatformDossier[];
  doctrine: LoomBrandDoctrine;
  previousManifest?: LoomAssetManifestItem[];
}): LoomAssetManifestItem[] {
  const {
    campaignCanonicalRef,
    campaignName,
    dossiers,
    doctrine,
    previousManifest = [],
  } = params;

  const prevStatusByKey = new Map<string, LoomAssetManifestItem['status']>();
  const prevReferencesByKey = new Map<string, LoomAssetReferenceAttachment[]>();
  for (const item of previousManifest) {
    prevStatusByKey.set(item.masterKey, item.status);
    if (Array.isArray(item.references) && item.references.length > 0) {
      prevReferencesByKey.set(item.masterKey, item.references);
    }
  }

  const grouped = new Map<
    string,
    {
      rows: Array<{ dossier: LoomPlatformDossier; row: LoomPlatformAssetRow }>;
    }
  >();

  for (const dossier of dossiers) {
    for (const row of dossier.assetSpecifications) {
      const key = row.masterSharedKey || `channel_${dossier.channelId}_${row.id}`;
      const bucket = grouped.get(key) || { rows: [] };
      bucket.rows.push({ dossier, row });
      grouped.set(key, bucket);
    }
  }

  const manifest: LoomAssetManifestItem[] = [];
  let idx = 1;

  for (const [masterKey, bucket] of grouped.entries()) {
    const first = bucket.rows[0];
    const sharedPreset = SHARED_MASTER_TITLES[masterKey];
    const uniqueChannels = Array.from(
      new Map(bucket.rows.map((r) => [r.dossier.channelId, r.dossier.channelName])).entries()
    );
    const isSharedMaster = uniqueChannels.length > 1 || Boolean(sharedPreset);
    const channelIds = uniqueChannels.map(([id]) => id);
    const channelNames = uniqueChannels.map(([, name]) => name);

    const combinedSpecs = Array.from(
      new Set(bucket.rows.map((r) => r.row.specification))
    ).join(' · Derivative adaptations: ');

    const approachIds = Array.from(
      new Set(bucket.rows.flatMap((r) => r.dossier.appliedApproachIds))
    );
    const audienceNames = Array.from(
      new Set(bucket.rows.flatMap((r) => r.dossier.targetAudienceNames))
    );

    const dispatchChamber = sharedPreset?.dispatchChamber || first.row.dispatchChamber;
    const action = sharedPreset?.action || first.row.action;
    const title = sharedPreset?.title || first.row.label;
    const subtitle =
      uniqueChannels.length > 1
        ? `Shared master (${uniqueChannels.length} derivatives: ${channelNames.join(', ')})`
        : sharedPreset?.subtitle || `${first.dossier.channelName} · ${CHAMBER_LABELS[dispatchChamber]}`;

    const dependencies: string[] = [];
    if (action === 'adapt' && masterKey !== 'master_campaign_contact_sheet') {
      dependencies.push('Requires Master campaign contact sheet or Hero editorial composition');
    }
    if (action === 'configure') {
      dependencies.push('Requires Lift checkpoint review before external release');
    }

    manifest.push({
      id: `manifest_${idx++}_${masterKey.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 28)}`,
      masterKey,
      title,
      subtitle,
      action,
      status: prevStatusByKey.get(masterKey) || 'queued',
      isSharedMaster,
      parentMasterId: null,
      derivativeChannelIds: channelIds,
      destinationChannelNames: channelNames,
      sourceChamberLabel: CHAMBER_LABELS[dispatchChamber],
      dispatchChamber,
      originatingApproachIds: approachIds,
      targetAudienceNames: audienceNames,
      sourceProvenanceRef: `${campaignCanonicalRef}#${masterKey}`,
      dependencies,
      ...(prevReferencesByKey.has(masterKey)
        ? { references: prevReferencesByKey.get(masterKey) }
        : {}),
      specification: {
        composition:
          action === 'write' || action === 'configure'
            ? 'Structured editorial hierarchy with clear thesis lead and attribution.'
            : 'Asymmetric monograph framing with generous negative space and 1px hairline structure.',
        subject: `${campaignName} — ${title}`,
        visualHierarchy:
          '1. Primary hook / specimen focal anchor · 2. Concrete transformation evidence · 3. Quiet attribution colophon.',
        dimensionsOrFormat: combinedSpecs,
        duration: sharedPreset?.duration,
        typography: doctrine.typographySystem || 'Editorial Serif & Indexical Mono',
        palette: `Primary ${doctrine.primarySwatch || '#1C1917'} · Accent ${doctrine.accentSwatch || '#109E6C'} · Neutral archival paper`,
        motion:
          sharedPreset?.motion ||
          'Restrained compositor-smooth transitions; zero unmotivated kinetic clutter.',
        sonicDirection:
          dispatchChamber === 'lyria' || channelIds.includes('tiktok') || channelIds.includes('instagram')
            ? 'Optional Lyria warm chamber cue (-18 LUFS under spoken narration; decoupled mute supported).'
            : 'Silent reading surface.',
        accessibilityRequirements:
          'Descriptive alt text on all still frames, synced captions on spoken/sonic video, and >= 4.5:1 text contrast.',
      },
    });
  }

  return manifest;
}

export function buildDefaultSeedCampaign(params: {
  uid?: string;
  doctrine: LoomBrandDoctrine;
  audiences: LoomAudienceSegment[];
  zines?: ZineMetadata[];
  pocketItems?: PocketItem[];
  now?: number;
}): LoomCampaignRecord {
  const uid = params.uid || 'ghost_user';
  const now = params.now || Date.now();
  const id = 'camp_taste_is_a_language';
  const canonicalRef = formatCanonicalRef({
    entityType: 'campaign',
    id,
    version: 1,
  });

  const concordanceTokens = ['@Commencer', '@Tailor', '@BrandDoctrine', '@TasteGraph'];
  const resolvedConcordanceBindings = resolveLoomConcordanceBindings({
    tokens: concordanceTokens,
    doctrine: params.doctrine,
    zines: params.zines,
    pocketItems: params.pocketItems,
  });

  const selectedChannelIds = ['instagram', 'x_twitter', 'tiktok', 'pinterest'];
  const selectedAudienceIds = [
    'aud_visual_creatives',
    'aud_creative_directors',
    'aud_ai_native_creators',
  ];
  const selectedAudiences = params.audiences.filter((a) =>
    selectedAudienceIds.includes(a.id)
  );

  const headlineSeed = 'Taste is a language.';
  const intention =
    'Introduce Commencer as an instrument for converting visual references into structured aesthetic intelligence.';
  const objective = 'Product discovery and first-use activation.';
  const productEntryPoint = 'Commencer';

  const canonicalThesis = compileSourceCampaignThesis({
    originMode: 'ideate',
    headlineSeed,
    intention,
    objective,
    productEntryPoint,
    doctrine: params.doctrine,
    selectedAudiences,
  });

  const creativeApproaches = generateDefaultCreativeApproaches({
    headlineSeed,
    intention,
    productEntryPoint,
    doctrine: params.doctrine,
  });

  const approvedApproaches = creativeApproaches.filter((a) => a.status === 'approved');
  const activeChannels = DEFAULT_LOOM_CHANNELS.filter((c) =>
    selectedChannelIds.includes(c.id)
  );

  const platformDossiers = activeChannels.map((channel) =>
    compilePlatformDossier({
      channel,
      campaignName: headlineSeed,
      sourceThesis: canonicalThesis,
      intention,
      objective,
      productEntryPoint,
      doctrine: params.doctrine,
      approvedApproaches,
      audiences: selectedAudiences,
    })
  );

  const assetManifest = compileDeduplicatedAssetManifest({
    campaignCanonicalRef: canonicalRef,
    campaignName: headlineSeed,
    dossiers: platformDossiers,
    doctrine: params.doctrine,
  });

  return {
    id,
    ownerId: uid,
    canonicalRef,
    name: headlineSeed,
    brandDoctrineId: params.doctrine.id,
    brandDoctrineRef: params.doctrine.canonicalRef,
    applyPersonalTailor: false,
    sourceCampaign: {
      originMode: 'ideate',
      headlineSeed,
      intention,
      objective,
      productEntryPoint,
      distributionMode: 'organic',
      unstructuredBrief:
        'Show how nine formative images in Commencer compile into a living aesthetic specification across Tailor, Studio, and Taste Graph—without generic prompt guesswork.',
      referenceLinks: [],
      sourceEditionId: null,
      sourceEditionTitle: null,
      concordanceTokens,
      resolvedConcordanceBindings,
      selectedChannelIds,
      selectedAudienceIds,
      canonicalThesis,
      thesisEditedByUser: false,
    },
    customChannels: [],
    creativeApproaches,
    platformDossiers,
    assetManifest,
    evaluationFramework: {
      primarySuccessSignals: [
        'Completed 9-image Contact Sheet readings in Commencer',
        'High-intent reference saves and bookmarks across channels',
        'Zero generic AI visual tropes across campaign derivatives',
      ],
      organicNonGoalsEnforced: true,
      crossChamberLineageNote:
        'Resolved through Universal Concordance URNs; shared master assets deduplicated across channel dossiers.',
    },
    observations: [
      {
        id: 'obs_initial_recommendation',
        recordedAt: now,
        channelId: 'instagram',
        channelName: 'Instagram',
        approachId: 'approach_b_demonstrative_transformation',
        audienceName: 'Visual creatives',
        recordKind: 'generated_recommendation',
        metricSummary: 'Pre-launch testable hypothesis (no live telemetry recorded yet)',
        qualitativeFinding:
          'Test Approach B (9-frame contact sheet -> specification readout) against Approach A cover aesthetics to compare save-to-visit conversion.',
        approvedForFuturePlanning: false,
      },
    ],
    revision: 1,
    revisionHistory: [
      {
        revisionNumber: 1,
        savedAt: now,
        label: 'Initial Campaign Architecture (Draft v1)',
        approvedViaLift: false,
        thesisSnapshot: canonicalThesis,
        approvedApproachCount: approvedApproaches.length,
        channelCount: platformDossiers.length,
        manifestProgressPct: 0,
      },
    ],
    status: 'draft',
    lastLiftApprovedAt: null,
    isReferenceCampaign: true,
    stageState: {
      currentStage: 'package',
      directionCompiledAt: now,
      dossiersCompiledAt: now,
      packageBuiltAt: now,
      directionStale: false,
      dossiersStale: false,
      packageStale: false,
      staleReason: null,
      foundationSnapshot: {
        doctrineId: params.doctrine.id,
        doctrineVersion: params.doctrine.version,
        doctrineVersionLabel: params.doctrine.versionLabel,
        doctrineRef: params.doctrine.canonicalRef,
        brandName: params.doctrine.brandName,
        audienceCount: selectedAudiences.length,
        calibrationMode: params.doctrine.personalTailorConditioned
          ? 'dual_calibration'
          : params.doctrine.inheritedFromAxis10
          ? 'brand_likeness'
          : 'unconditioned',
        capturedAt: now,
      },
      contextualSeedingEnabled: false,
      calibrationMode: 'unconditioned',
      fieldProvenance: {},
      packageMode: 'draft',
    },
    createdAt: now,
    updatedAt: now,
  };
}

export function createCustomChannelProfile(params: {
  name: string;
  subtitle?: string;
  category: LoomChannelCategory;
  nativeFormats: string[];
  narrativeMechanics: string;
  evaluationCriteria: string[];
}): LoomChannelProfile {
  const cleanName = params.name.trim() || 'Custom Stakeholder Channel';
  const slug =
    cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '')
      .slice(0, 36) || `custom_${Date.now().toString(36)}`;
  const id = `custom_${slug}_${Date.now().toString(36).slice(-4)}`;
  const today = new Date().toISOString().slice(0, 10);

  return {
    id,
    name: cleanName,
    subtitle:
      params.subtitle?.trim() ||
      (params.category === 'cross_functional_stakeholder'
        ? 'Cross-Functional Associates · Custom Brief'
        : 'Custom Target Context · Tailored Dossier'),
    category: params.category,
    roleLabel:
      params.category === 'cross_functional_stakeholder'
        ? 'Stakeholder Alignment & Execution Brief'
        : 'Custom Channel Expression',
    nativeFormats:
      params.nativeFormats.length > 0
        ? params.nativeFormats
        : ['Primary narrative brief', 'Visual proof artifact'],
    narrativeMechanics:
      params.narrativeMechanics.trim() ||
      'Translates the canonical campaign thesis into context-specific framing, concrete proof artifacts, and actionable next steps.',
    verifiedRequirements: [
      'Maintain traceability to canonical Source Campaign Thesis and approved Brand Doctrine.',
      'Separate verified facts and product capabilities from testable hypotheses.',
    ],
    experimentalRecommendations: [
      `Hypothesis: Tailoring opening hook to ${cleanName}'s primary decision/attention lens increases follow-through.`,
    ],
    defaultEvaluationCriteria:
      params.evaluationCriteria.length > 0
        ? params.evaluationCriteria
        : ['Stakeholder or audience comprehension', 'Actionable follow-through on entry point'],
    defaultAssetBlueprint: [
      {
        label: `${cleanName} narrative & decision brief`,
        action: 'write',
        specification: `Context-native written brief (${params.nativeFormats[0] || 'structured memo'})`,
        dispatchChamber: 'scribe',
      },
      {
        label: `${cleanName} visual proof plate`,
        action: 'adapt',
        specification: 'Adapted from Hero editorial composition or Master walkthrough',
        masterSharedKey: 'master_hero_editorial_composition',
        dispatchChamber: 'studio',
      },
      {
        label: `${cleanName} canonical reference & attribution link`,
        action: 'configure',
        specification: 'Concordance URN & tracking identifier',
        masterSharedKey: 'master_campaign_attribution_links',
        dispatchChamber: 'continuum',
      },
    ],
    specVersion: 'v1.0-custom',
    verifiedAt: today,
    sourceProvenance: 'Author-defined custom target context specification.',
    isCustom: true,
  };
}

/**
 * Recompiles a campaign cleanly when source settings, doctrine, audiences,
 * approaches, or selected channels change—while preserving approved platform
 * dossiers unless `forceRecompileAllDossiers` is requested.
 */
export function recompileLoomCampaign(params: {
  campaign: LoomCampaignRecord;
  doctrine: LoomBrandDoctrine;
  allAudiences: LoomAudienceSegment[];
  zines?: ZineMetadata[];
  pocketItems?: PocketItem[];
  forceRecompileAllDossiers?: boolean;
}): LoomCampaignRecord {
  const {
    campaign,
    doctrine,
    allAudiences,
    zines = [],
    pocketItems = [],
    forceRecompileAllDossiers = false,
  } = params;

  const allChannels = [...DEFAULT_LOOM_CHANNELS, ...(campaign.customChannels || [])];
  const selectedChannels = allChannels.filter((c) =>
    campaign.sourceCampaign.selectedChannelIds.includes(c.id)
  );
  const selectedAudiences = allAudiences.filter((a) =>
    campaign.sourceCampaign.selectedAudienceIds.includes(a.id)
  );
  const sourceEdition = campaign.sourceCampaign.sourceEditionId
    ? zines.find((z) => z.id === campaign.sourceCampaign.sourceEditionId) || null
    : null;

  const resolvedConcordanceBindings = resolveLoomConcordanceBindings({
    tokens: campaign.sourceCampaign.concordanceTokens,
    doctrine,
    zines,
    pocketItems,
  });

  const canonicalThesis = campaign.sourceCampaign.thesisEditedByUser
    ? campaign.sourceCampaign.canonicalThesis
    : compileSourceCampaignThesis({
        originMode: campaign.sourceCampaign.originMode,
        headlineSeed: campaign.sourceCampaign.headlineSeed || campaign.name,
        intention: campaign.sourceCampaign.intention,
        objective: campaign.sourceCampaign.objective,
        productEntryPoint: campaign.sourceCampaign.productEntryPoint,
        unstructuredBrief: campaign.sourceCampaign.unstructuredBrief,
        sourceEdition,
        doctrine,
        selectedAudiences,
      });

  const approvedApproaches = campaign.creativeApproaches.filter(
    (a) => a.status === 'approved' || a.status === 'revised'
  );

  const existingByChannel = new Map(
    campaign.platformDossiers.map((d) => [d.channelId, d])
  );

  const nextDossiers: LoomPlatformDossier[] = selectedChannels.map((channel) => {
    const existing = existingByChannel.get(channel.id);
    // Preserve approved dossiers unless explicitly forced!
    if (existing && existing.status === 'approved' && !forceRecompileAllDossiers) {
      return existing;
    }
    return compilePlatformDossier({
      channel,
      campaignName: campaign.name,
      sourceThesis: canonicalThesis,
      intention: campaign.sourceCampaign.intention,
      objective: campaign.sourceCampaign.objective,
      productEntryPoint: campaign.sourceCampaign.productEntryPoint,
      doctrine,
      approvedApproaches,
      audiences: selectedAudiences,
      existingDossier: existing || null,
    });
  });

  const nextManifest = compileDeduplicatedAssetManifest({
    campaignCanonicalRef: campaign.canonicalRef,
    campaignName: campaign.name,
    dossiers: nextDossiers,
    doctrine,
    previousManifest: campaign.assetManifest,
  });

  return {
    ...campaign,
    brandDoctrineId: doctrine.id,
    brandDoctrineRef: doctrine.canonicalRef,
    sourceCampaign: {
      ...campaign.sourceCampaign,
      sourceEditionTitle: sourceEdition?.title || campaign.sourceCampaign.sourceEditionTitle || null,
      resolvedConcordanceBindings,
      canonicalThesis,
    },
    platformDossiers: nextDossiers,
    assetManifest: nextManifest,
    updatedAt: Date.now(),
  };
}

export function exportLoomCampaignJsonLd(
  campaign: LoomCampaignRecord,
  audiences: LoomAudienceSegment[]
): LoomCampaignJsonLd {
  const selectedAudiences = audiences.filter((a) =>
    campaign.sourceCampaign.selectedAudienceIds.includes(a.id)
  );
  const measuredCount = campaign.observations.filter(
    (o) => o.recordKind === 'measured_observation'
  ).length;
  const recCount = campaign.observations.filter(
    (o) => o.recordKind === 'generated_recommendation'
  ).length;

  return {
    '@context': {
      mimi: 'https://www.mimi.you/ns/',
      schema: 'https://schema.org/',
    },
    '@type': 'mimi:Campaign',
    '@id': campaign.canonicalRef,
    name: campaign.name,
    brandDoctrineRef: campaign.brandDoctrineRef,
    sourceCampaign: {
      originMode: campaign.sourceCampaign.originMode,
      intention: campaign.sourceCampaign.intention,
      thesis: campaign.sourceCampaign.canonicalThesis,
      objective: campaign.sourceCampaign.objective,
      productEntryPoint: campaign.sourceCampaign.productEntryPoint,
      distributionMode: campaign.sourceCampaign.distributionMode,
      concordanceRefs: campaign.sourceCampaign.resolvedConcordanceBindings.map(
        (b) => b.canonicalRef
      ),
    },
    audienceSegments: selectedAudiences.map((a) => ({
      name: a.name,
      attractionVector: a.attractionVector,
      existingFriction: a.existingFriction,
      entryPoint: a.productEntryPoint,
      awarenessStage: a.awarenessStage,
      activationEvent: a.activationEvent,
      platformAffinityHypothesis: a.platformAffinityHypothesis,
    })),
    creativeApproaches: campaign.creativeApproaches.map((ap) => ({
      code: ap.code,
      title: ap.title,
      hook: ap.hook,
      status: ap.status,
    })),
    platformDossiers: campaign.platformDossiers.map((pd) => ({
      channelId: pd.channelId,
      channelName: pd.channelName,
      category: pd.channelCategory,
      status: pd.status,
      deliverableFormats: pd.deliverableFormats,
      openingHook: pd.proposedOpeningHook,
      evaluationCriteria: pd.evaluationCriteria,
    })),
    assetManifest: campaign.assetManifest.map((am) => ({
      id: am.id,
      title: am.title,
      action: am.action,
      status: am.status,
      isSharedMaster: am.isSharedMaster,
      destinationChannels: am.destinationChannelNames,
      dispatchChamber: am.dispatchChamber,
    })),
    evaluationFramework: {
      primarySuccessSignals: campaign.evaluationFramework.primarySuccessSignals,
      measuredObservationsCount: measuredCount,
      generatedRecommendationsCount: recCount,
    },
    revision: campaign.revision,
    status: campaign.status,
  };
}

export function exportIntegratedCampaignBriefMarkdown(
  campaign: LoomCampaignRecord,
  doctrine: LoomBrandDoctrine,
  audiences: LoomAudienceSegment[]
): string {
  const selectedAudiences = audiences.filter((a) =>
    campaign.sourceCampaign.selectedAudienceIds.includes(a.id)
  );
  const completedTasks = campaign.assetManifest.filter(
    (m) => m.status === 'ready' || m.status === 'approved'
  ).length;
  const totalTasks = campaign.assetManifest.length;

  const lines: string[] = [
    `# THE LOOM — Integrated Campaign Build Brief`,
    ``,
    `**Campaign**: ${campaign.name}`,
    `**Canonical URN**: \`${campaign.canonicalRef}\` (Revision ${campaign.revision} · Status: ${campaign.status.toUpperCase()})`,
    `**Brand Doctrine**: ${doctrine.brandName} (${doctrine.versionLabel}) · \`${doctrine.canonicalRef}\``,
    `**Distribution Mode**: ${campaign.sourceCampaign.distributionMode.replace(/_/g, ' ')}`,
    `**Entry Instrument**: ${campaign.sourceCampaign.productEntryPoint}`,
    ``,
    `---`,
    ``,
    `## 1. Brand Doctrine Foundation`,
    `- **Brand Thesis**: ${doctrine.dimensions.brandThesis}`,
    `- **Accessible Proposition**: ${doctrine.dimensions.accessibleProposition}`,
    `- **Visual Promise**: ${doctrine.dimensions.visualPromise}`,
    `- **Content Philosophy**: ${doctrine.dimensions.contentPhilosophy}`,
    `- **Editorial Philosophy**: ${doctrine.dimensions.editorialPhilosophy}`,
    `- **Brand Boundaries**: ${doctrine.dimensions.brandBoundaries}`,
    ...(doctrine.tailorConditioningSummary
      ? [`- **Personal Tailor Conditioning**: ${doctrine.tailorConditioningSummary}`]
      : []),
    ``,
    `## 2. Source Campaign Thesis & Concordance Lineage`,
    `> ${campaign.sourceCampaign.canonicalThesis}`,
    ``,
    `- **Origin Mode**: ${campaign.sourceCampaign.originMode.toUpperCase()}`,
    `- **Intention**: ${campaign.sourceCampaign.intention}`,
    `- **Objective**: ${campaign.sourceCampaign.objective}`,
    ...(campaign.sourceCampaign.sessionAuraOverride?.trim()
      ? [
          `- **Campaign Session Aura Override (Non-Persistent)**: ${campaign.sourceCampaign.sessionAuraOverride.trim()}`,
        ]
      : []),
    ...(campaign.sourceCampaign.sessionChromaticThemeRef
      ? (() => {
          const resolvedTheme = resolveChromaticThemeRef(
            campaign.ownerId,
            campaign.sourceCampaign.sessionChromaticThemeRef
          );
          if (resolvedTheme) {
            return [
              `- **Campaign Chromatic Theme Override (${(
                campaign.sourceCampaign.sessionChromaticThemeRef.adherenceMode ||
                resolvedTheme.adherenceMode
              ).toUpperCase()})**: ${compileChromaticThemeDirective(resolvedTheme, {
                scopeLabel: 'CAMPAIGN CHROMATIC THEME OVERRIDE',
                adherenceOverride: campaign.sourceCampaign.sessionChromaticThemeRef.adherenceMode,
              })}`,
            ];
          }
          return [
            `- **Campaign Chromatic Theme Reference**: \`${campaign.sourceCampaign.sessionChromaticThemeRef.canonicalRef}\` (${campaign.sourceCampaign.sessionChromaticThemeRef.adherenceMode})`,
          ];
        })()
      : []),
    ...(campaign.sourceCampaign.resolvedConcordanceBindings.length > 0
      ? [
          `- **Resolved Concordance References**:`,
          ...campaign.sourceCampaign.resolvedConcordanceBindings.map(
            (b) => `  - \`${b.token}\` → \`${b.canonicalRef}\` (${b.label})`
          ),
        ]
      : []),
    ``,
    `## 3. Selected Audience Intelligence`,
    ...selectedAudiences.map(
      (a) =>
        `- **${a.name}** (${a.awarenessStage.replace('_', '-')}) — *Attraction*: ${a.attractionVector} · *Friction*: ${a.existingFriction} · *Entry*: ${a.productEntryPoint} · *Proof Required*: ${a.proofRequirement} · *Activation*: ${a.activationEvent}`
    ),
    ``,
    `## 4. Creative Approaches`,
    ...campaign.creativeApproaches.map(
      (ap) =>
        `- **[${ap.status.toUpperCase()}] ${ap.code} — ${ap.title}**: "${ap.hook}" (${ap.suitability})`
    ),
    ``,
    `## 5. Independently Reasoned Platform & Stakeholder Dossiers`,
    ...campaign.platformDossiers.flatMap((pd) => [
      `### ${pd.channelName} (${pd.channelSubtitle}) — [${pd.status.toUpperCase()}]`,
      `- **Creative Approach**: ${pd.creativeApproachSummary}`,
      `- **Deliverable Formats**: ${pd.deliverableFormats.join(' · ')}`,
      `- **Proposed Opening Hook**: "${pd.proposedOpeningHook}"`,
      `- **Audience Hypothesis**: ${pd.audienceHypothesis}`,
      `- **Draft Copy / Brief**:\n\n${pd.bodyCopyDraft
        .split('\n')
        .map((l) => `  ${l}`)
        .join('\n')}`,
      `- **Evaluation Criteria**: ${pd.evaluationCriteria.join(', ')}`,
      ``,
    ]),
    `## 6. Deduplicated Production Asset Manifest (${completedTasks}/${totalTasks} Complete)`,
    ...campaign.assetManifest.map(
      (m) =>
        `- **[${m.action.toUpperCase()} · ${m.status.toUpperCase()}] ${m.title}** ${
          m.isSharedMaster ? `(Shared Master → ${m.destinationChannelNames.join(', ')})` : `(${m.destinationChannelNames.join(', ')})`
        } — Chamber: ${m.dispatchChamber.toUpperCase()} · Spec: ${m.specification.dimensionsOrFormat}`
    ),
  ];

  return lines.join('\n');
}

export function exportPlatformDossierMarkdown(
  dossier: LoomPlatformDossier,
  campaignName: string,
  campaignRef: string
): string {
  return [
    `# THE LOOM — Platform & Context Dossier: ${dossier.channelName}`,
    ``,
    `**Parent Campaign**: ${campaignName} (\`${campaignRef}\`)`,
    `**Context Role**: ${dossier.channelSubtitle}`,
    `**Status**: ${dossier.status.toUpperCase()} · **Spec Version**: ${dossier.specVersion} (Verified ${dossier.specVerifiedAt})`,
    ``,
    `## Creative Approach`,
    `${dossier.creativeApproachSummary}`,
    ``,
    `## Deliverable Formats`,
    `${dossier.deliverableFormats.join(' · ')}`,
    ``,
    `## Proposed Opening Hook`,
    `> ${dossier.proposedOpeningHook}`,
    ``,
    `## Audience Hypothesis`,
    `${dossier.audienceHypothesis}`,
    ``,
    `## Draft Copy / Stakeholder Narrative`,
    `${dossier.bodyCopyDraft}`,
    ``,
    `## Asset Specification`,
    ...dossier.assetSpecifications.map(
      (a) => `- **${a.label}** | \`${a.action.toUpperCase()}\` | ${a.specification}`
    ),
    ``,
    `## Verified Platform Requirements`,
    ...dossier.verifiedPlatformRequirements.map((r) => `- ${r}`),
    ``,
    `## Experimental Recommendations (Testable Hypotheses)`,
    ...dossier.experimentalRecommendations.map((r) => `- ${r}`),
    ``,
    `## Evaluation Criteria`,
    `${dossier.evaluationCriteria.join(' · ')}`,
  ].join('\n');
}

export function exportProductionManifestMarkdown(campaign: LoomCampaignRecord): string {
  const completedTasks = campaign.assetManifest.filter(
    (m) => m.status === 'ready' || m.status === 'approved'
  ).length;
  const totalTasks = campaign.assetManifest.length;
  const pct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return [
    `# THE LOOM — Campaign Asset & Production Manifest`,
    ``,
    `**Campaign**: ${campaign.name} (\`${campaign.canonicalRef}\`)`,
    `**Completion**: ${completedTasks} of ${totalTasks} production tasks complete (${pct}%)`,
    ``,
    ...campaign.assetManifest.flatMap((item, idx) => [
      `## ${idx + 1}. ${item.title} — [${item.action.toUpperCase()} · ${item.status.toUpperCase()}]`,
      `- **Source / Provenance**: ${item.subtitle} (\`${item.sourceProvenanceRef}\`)`,
      `- **Deduplication**: ${
        item.isSharedMaster
          ? `Shared Master Asset (${item.derivativeChannelIds.length} derivatives → ${item.destinationChannelNames.join(', ')})`
          : `Single Context Asset (${item.destinationChannelNames.join(', ')})`
      }`,
      `- **Target Chamber**: ${item.dispatchChamber.toUpperCase()}`,
      `- **Dimensions / Format**: ${item.specification.dimensionsOrFormat}`,
      `- **Composition & Subject**: ${item.specification.composition} — ${item.specification.subject}`,
      `- **Visual Hierarchy**: ${item.specification.visualHierarchy}`,
      `- **Typography & Palette**: ${item.specification.typography} · ${item.specification.palette}`,
      `- **Motion & Duration**: ${item.specification.motion} (${item.specification.duration || 'Static / prose'})`,
      ...(item.specification.sonicDirection
        ? [`- **Lyria Sonic Direction**: ${item.specification.sonicDirection}`]
        : []),
      `- **Accessibility**: ${item.specification.accessibilityRequirements}`,
      ...(Array.isArray(item.references) && item.references.length > 0
        ? [
            `- **Attached References (${item.references.length})**: ${item.references
              .map((ref) => ref.fileName)
              .join(', ')}`,
          ]
        : []),
      ``,
    ]),
  ].join('\n');
}

/**
 * Regenerates ONLY a single channel's Platform/Stakeholder Dossier while leaving
 * every other channel dossier (especially approved ones) and the campaign foundation intact.
 */
export function regenerateSinglePlatformDossier(params: {
  campaign: LoomCampaignRecord;
  targetChannelId: string;
  doctrine: LoomBrandDoctrine;
  allAudiences: LoomAudienceSegment[];
  overrideHook?: string;
  overrideBodyCopy?: string;
  overrideAudienceHypothesis?: string;
  overrideApproachSummary?: string;
  overrideCompositionDirective?: string;
  overrideEvaluationCriteria?: string[];
}): LoomCampaignRecord {
  const { campaign, targetChannelId, doctrine, allAudiences } = params;
  const allChannels = [...DEFAULT_LOOM_CHANNELS, ...(campaign.customChannels || [])];
  const channel = allChannels.find((c) => c.id === targetChannelId);
  if (!channel) return campaign;

  const selectedAudiences = allAudiences.filter((a) =>
    campaign.sourceCampaign.selectedAudienceIds.includes(a.id)
  );
  const approvedApproaches = campaign.creativeApproaches.filter(
    (a) => a.status === 'approved' || a.status === 'revised'
  );
  const previous = campaign.platformDossiers.find((d) => d.channelId === targetChannelId) || null;

  const freshDossier = compilePlatformDossier({
    channel,
    campaignName: campaign.name,
    sourceThesis: campaign.sourceCampaign.canonicalThesis,
    intention: campaign.sourceCampaign.intention,
    objective: campaign.sourceCampaign.objective,
    productEntryPoint: campaign.sourceCampaign.productEntryPoint,
    doctrine,
    approvedApproaches,
    audiences: selectedAudiences,
    existingDossier: null,
  });

  const mergedDossier: LoomPlatformDossier = {
    ...freshDossier,
    status: 'draft',
    proposedOpeningHook: params.overrideHook?.trim() || freshDossier.proposedOpeningHook,
    bodyCopyDraft: params.overrideBodyCopy?.trim() || freshDossier.bodyCopyDraft,
    audienceHypothesis:
      params.overrideAudienceHypothesis?.trim() || freshDossier.audienceHypothesis,
    creativeApproachSummary:
      params.overrideApproachSummary?.trim() || freshDossier.creativeApproachSummary,
    compositionDirective:
      params.overrideCompositionDirective?.trim() || freshDossier.compositionDirective,
    evaluationCriteria:
      params.overrideEvaluationCriteria && params.overrideEvaluationCriteria.length > 0
        ? params.overrideEvaluationCriteria
        : freshDossier.evaluationCriteria,
    lastGeneratedAt: Date.now(),
    regeneratedCount: (previous?.regeneratedCount || 0) + 1,
  };

  const nextDossiers = campaign.platformDossiers.some((d) => d.channelId === targetChannelId)
    ? campaign.platformDossiers.map((d) =>
        d.channelId === targetChannelId ? mergedDossier : d
      )
    : [...campaign.platformDossiers, mergedDossier];

  const nextManifest = compileDeduplicatedAssetManifest({
    campaignCanonicalRef: campaign.canonicalRef,
    campaignName: campaign.name,
    dossiers: nextDossiers,
    doctrine,
    previousManifest: campaign.assetManifest,
  });

  return {
    ...campaign,
    platformDossiers: nextDossiers,
    assetManifest: nextManifest,
    updatedAt: Date.now(),
  };
}

export function gatherLoomManifestReferences(
  campaign: LoomCampaignRecord
): CheckpointGatheredReference[] {
  const gathered: CheckpointGatheredReference[] = [];
  for (const asset of campaign.assetManifest || []) {
    if (!Array.isArray(asset.references) || asset.references.length === 0) continue;
    for (const ref of asset.references) {
      gathered.push({
        id: ref.id,
        assetId: asset.id,
        assetTitle: asset.title,
        fileName: ref.fileName,
        mimeType: ref.mimeType,
        sizeBytes: ref.sizeBytes,
        kind: ref.kind,
        previewDataUrl: ref.previewDataUrl,
        destinationChannelNames: asset.destinationChannelNames,
      });
    }
  }
  return gathered;
}

export function buildLoomLiftCheckpointSpec(
  campaign: LoomCampaignRecord,
  doctrine: LoomBrandDoctrine
): {
  actionType: 'publish';
  kicker: string;
  title: string;
  summary: string;
  confirmLabel: string;
  cancelLabel: string;
  scopeToken: string;
  consequenceNotice: string;
  facts: Array<{ label: string; value: string; emphasis?: 'neutral' | 'positive' | 'caution' }>;
  gatheredReferences: CheckpointGatheredReference[];
  blockers: string[];
  warnings: string[];
  canProceed: boolean;
} {
  const blockers: string[] = [];
  const warnings: string[] = [];

  if (!campaign.sourceCampaign.canonicalThesis.trim()) {
    blockers.push('Source Campaign Thesis is required before approving a campaign revision.');
  }
  const approvedApproaches = campaign.creativeApproaches.filter(
    (a) => a.status === 'approved' || a.status === 'revised'
  );
  if (approvedApproaches.length === 0) {
    blockers.push('Approve at least one Creative Approach variation before sealing via Lift.');
  }
  if (campaign.platformDossiers.length === 0) {
    blockers.push('Select and compile at least one target platform or stakeholder context.');
  }

  const completedAssets = campaign.assetManifest.filter(
    (m) => m.status === 'ready' || m.status === 'approved'
  ).length;
  const totalAssets = campaign.assetManifest.length;
  const sharedMasters = campaign.assetManifest.filter((m) => m.isSharedMaster).length;

  const gatheredReferences = gatherLoomManifestReferences(campaign);
  const assetsWithRefsCount = new Set(gatheredReferences.map((r) => r.assetId)).size;
  const refNamesPreview = gatheredReferences
    .slice(0, 3)
    .map((r) => r.fileName)
    .join(', ');
  const extraRefCount = Math.max(0, gatheredReferences.length - 3);
  const gatheredReferencesValue =
    gatheredReferences.length > 0
      ? `${gatheredReferences.length} ${
          gatheredReferences.length === 1 ? 'reference' : 'references'
        } gathered across ${assetsWithRefsCount} ${
          assetsWithRefsCount === 1 ? 'asset' : 'assets'
        } (${refNamesPreview}${extraRefCount > 0 ? ` +${extraRefCount} more` : ''})`
      : 'None uploaded (specs-only review)';

  if (completedAssets < totalAssets) {
    warnings.push(
      `${totalAssets - completedAssets} of ${totalAssets} production tasks remain in progress or queued; approving seals the strategic architecture as Revision ${campaign.revision + 1} while production continues.`
    );
  }

  return {
    actionType: 'publish',
    kicker: 'The Loom · Lift Editorial Review Checkpoint',
    title: `Approve Campaign Revision v${campaign.revision + 1}`,
    summary:
      'Verify Brand Doctrine alignment, canonical Source Campaign Thesis, approved Creative Approaches, gathered asset references, and deduplicated production readiness before recording an immutable Continuum revision.',
    confirmLabel: `Seal Revision v${campaign.revision + 1} via Lift`,
    cancelLabel: 'Return to Campaign',
    scopeToken: `chk_loom_lift_${campaign.id}_${Date.now()}`,
    consequenceNotice:
      'Approving records a versioned campaign architecture snapshot in Continuum and unlocks approved build briefs for execution. No automated social posting or ad spend occurs.',
    facts: [
      {
        label: 'Campaign & Canonical URN',
        value: `${campaign.name} · ${campaign.canonicalRef}`,
      },
      {
        label: 'Brand Doctrine',
        value: `${doctrine.brandName} (${doctrine.versionLabel}) · ${doctrine.dimensions.brandThesis}`,
        emphasis: 'positive',
      },
      {
        label: 'Approved Creative Approaches',
        value:
          approvedApproaches.length > 0
            ? approvedApproaches.map((a) => `${a.code} (${a.title})`).join(' · ')
            : 'None approved',
        emphasis: approvedApproaches.length > 0 ? 'positive' : 'caution',
      },
      {
        label: 'Target Contexts & Dossiers',
        value: campaign.platformDossiers
          .map((d) => `${d.channelName} [${d.status}]`)
          .join(' · '),
      },
      {
        label: 'Deduplicated Asset Manifest',
        value: `${completedAssets}/${totalAssets} complete · ${sharedMasters} shared master assets`,
        emphasis: completedAssets === totalAssets && totalAssets > 0 ? 'positive' : 'neutral',
      },
      {
        label: 'Gathered Asset References',
        value: gatheredReferencesValue,
        emphasis: gatheredReferences.length > 0 ? 'positive' : 'neutral',
      },
      {
        label: 'Distribution & Non-Goals',
        value: `${campaign.sourceCampaign.distributionMode.replace(/_/g, ' ')} · Manual editorial release only (zero auto-posting)`,
        emphasis: 'positive',
      },
    ],
    gatheredReferences,
    blockers,
    warnings,
    canProceed: blockers.length === 0,
  };
}

// =============================================================================
// CONSOLIDATION ENGINE: SEMANTIC SEPARATION, CONTEXTUAL SEEDING & 4-STAGE FLOW
// =============================================================================

/**
 * Semantic Separation:
 * - Platforms are distribution environments (Instagram, X, TikTok, Pinterest, Editorial Dispatch, etc.)
 * - Associates are contributing entities (Executive & Strategy, Product/Design/Engineering, Commercial/GTM, Partners)
 */
export function isAssociateChannelCategory(category: LoomChannelCategory): boolean {
  return category === 'cross_functional_stakeholder' || category === 'partner_commercial';
}

export function isPlatformChannelCategory(category: LoomChannelCategory): boolean {
  return !isAssociateChannelCategory(category);
}

export function partitionChannelsByRole(channels: LoomChannelProfile[]): {
  platforms: LoomChannelProfile[];
  associates: LoomChannelProfile[];
} {
  const platforms: LoomChannelProfile[] = [];
  const associates: LoomChannelProfile[] = [];
  for (const ch of channels) {
    if (isAssociateChannelCategory(ch.category)) {
      associates.push(ch);
    } else {
      platforms.push(ch);
    }
  }
  return { platforms, associates };
}

export function partitionDossiersByRole(dossiers: LoomPlatformDossier[]): {
  platformDossiers: LoomPlatformDossier[];
  associateDossiers: LoomPlatformDossier[];
} {
  const platformDossiers: LoomPlatformDossier[] = [];
  const associateDossiers: LoomPlatformDossier[] = [];
  for (const d of dossiers) {
    if (isAssociateChannelCategory(d.channelCategory)) {
      associateDossiers.push(d);
    } else {
      platformDossiers.push(d);
    }
  }
  return { platformDossiers, associateDossiers };
}

export interface LoomCalibrationCapabilities {
  hasPersonalTailor: boolean;
  hasBrandLikeness: boolean;
  personalTailorSummary: string;
  brandLikenessSummary: string;
  brandName: string;
}

export function detectAvailableCalibrationCapabilities(
  tailorCalibration?: TailorCalibrationInput | null,
  doctrine?: LoomBrandDoctrine | null
): LoomCalibrationCapabilities {
  const personalFragments: string[] = [];
  if (tailorCalibration) {
    const vocab = (tailorCalibration.visualVocabulary || []).filter(Boolean).slice(0, 3);
    const mat = (tailorCalibration.materiality || []).filter(Boolean).slice(0, 2);
    const register = (tailorCalibration.narrativeRegister || []).filter(Boolean).slice(0, 2);
    if (vocab.length) personalFragments.push(vocab.join(', '));
    if (mat.length) personalFragments.push(mat.join(', '));
    if (register.length) personalFragments.push(register.join(', '));
  }
  const hasPersonalTailor =
    personalFragments.length > 0 || Boolean(doctrine?.personalTailorConditioned);

  const brandIdentity = tailorCalibration?.brandIdentity;
  const hasBrandLikeness = Boolean(
    brandIdentity?.brandName?.trim() ||
      brandIdentity?.brandThesis?.trim() ||
      brandIdentity?.houseRules?.trim() ||
      doctrine?.inheritedFromAxis10
  );

  const brandName =
    brandIdentity?.brandName?.trim() || doctrine?.brandName?.trim() || 'Mimi';

  const brandFragments: string[] = [];
  if (brandIdentity?.brandThesis?.trim()) {
    brandFragments.push(brandIdentity.brandThesis.trim());
  } else if (doctrine?.dimensions.visualPromise?.trim()) {
    brandFragments.push(doctrine.dimensions.visualPromise.trim());
  }
  if (brandIdentity?.typographySystem?.trim()) {
    brandFragments.push(`Typography: ${brandIdentity.typographySystem.trim()}`);
  }
  if (brandIdentity?.houseRules?.trim()) {
    brandFragments.push(brandIdentity.houseRules.trim());
  }

  return {
    hasPersonalTailor,
    hasBrandLikeness,
    personalTailorSummary:
      personalFragments.join(' · ') ||
      doctrine?.tailorConditioningSummary ||
      'Archival editorial composition, material tactility, and restrained typography.',
    brandLikenessSummary:
      brandFragments.join(' · ') ||
      `${brandName} brand language: ${doctrine?.dimensions.visualPromise || 'Coherent visual direction.'}`,
    brandName,
  };
}

export function resolveLoomCalibrationMode(params: {
  personalTailorEnabled: boolean;
  brandLikenessEnabled: boolean;
}): LoomCalibrationMode {
  if (params.personalTailorEnabled && params.brandLikenessEnabled) {
    return 'dual_calibration';
  }
  if (params.personalTailorEnabled) {
    return 'personal_tailor';
  }
  if (params.brandLikenessEnabled) {
    return 'brand_likeness';
  }
  return 'unconditioned';
}

export function getCalibrationModeLabel(mode: LoomCalibrationMode): string {
  switch (mode) {
    case 'personal_tailor':
      return 'Personal Tailor';
    case 'brand_likeness':
      return 'Brand Likeness';
    case 'dual_calibration':
      return 'Dual Calibration';
    default:
      return 'Unconditioned';
  }
}

export function buildFoundationSnapshot(params: {
  doctrine: LoomBrandDoctrine;
  selectedAudienceIds: string[];
  calibrationMode: LoomCalibrationMode;
  now?: number;
}): LoomFoundationSnapshot {
  return {
    doctrineId: params.doctrine.id,
    doctrineVersion: params.doctrine.version,
    doctrineVersionLabel: params.doctrine.versionLabel,
    doctrineRef: params.doctrine.canonicalRef,
    brandName: params.doctrine.brandName,
    audienceCount: params.selectedAudienceIds.length,
    calibrationMode: params.calibrationMode,
    capturedAt: params.now || Date.now(),
  };
}

/**
 * Hydrates stageState deterministically for both new staged campaigns and
 * pre-existing durable LoomCampaignRecord objects with zero schema migration.
 */
export function hydrateLoomCampaignStageState(
  campaign: LoomCampaignRecord,
  doctrine?: LoomBrandDoctrine | null
): LoomStageState {
  const existing = campaign.stageState;
  const hasDirection = Boolean(
    campaign.sourceCampaign.canonicalThesis.trim() && campaign.creativeApproaches.length > 0
  );
  const hasDossiers = campaign.platformDossiers.length > 0;
  const hasManifest = campaign.assetManifest.length > 0;
  const isApproved =
    Boolean(campaign.lastLiftApprovedAt) ||
    campaign.status === 'approved' ||
    campaign.status === 'in_production' ||
    campaign.status === 'active';

  const inferredPackageMode: 'none' | 'draft' | 'approved' =
    existing?.packageMode && existing.packageMode !== 'none'
      ? existing.packageMode
      : isApproved
      ? 'approved'
      : hasManifest
      ? 'draft'
      : 'none';

  const inferredStage: LoomCompilerStage =
    existing?.currentStage ||
    (inferredPackageMode !== 'none'
      ? 'package'
      : hasDossiers
      ? 'dossiers'
      : hasDirection
      ? 'direction'
      : 'originate');

  const inferredCalibrationMode: LoomCalibrationMode =
    existing?.calibrationMode ||
    (campaign.applyPersonalTailor && doctrine?.inheritedFromAxis10
      ? 'dual_calibration'
      : campaign.applyPersonalTailor
      ? 'personal_tailor'
      : doctrine?.inheritedFromAxis10
      ? 'brand_likeness'
      : 'unconditioned');

  const foundationSnapshot: LoomFoundationSnapshot | null =
    existing?.foundationSnapshot ||
    (hasDirection && doctrine
      ? {
          doctrineId: doctrine.id,
          doctrineVersion: doctrine.version,
          doctrineVersionLabel: doctrine.versionLabel,
          doctrineRef: doctrine.canonicalRef,
          brandName: doctrine.brandName,
          audienceCount: campaign.sourceCampaign.selectedAudienceIds.length,
          calibrationMode: inferredCalibrationMode,
          capturedAt: campaign.updatedAt || campaign.createdAt,
        }
      : null);

  // Detect if the active doctrine version drifted ahead of the compiled snapshot
  const doctrineDrifted = Boolean(
    doctrine &&
      foundationSnapshot &&
      foundationSnapshot.doctrineId === doctrine.id &&
      doctrine.version > foundationSnapshot.doctrineVersion
  );

  return {
    currentStage: inferredStage,
    directionCompiledAt: existing?.directionCompiledAt ?? (hasDirection ? campaign.updatedAt : null),
    dossiersCompiledAt: existing?.dossiersCompiledAt ?? (hasDossiers ? campaign.updatedAt : null),
    packageBuiltAt:
      existing?.packageBuiltAt ?? (inferredPackageMode !== 'none' ? campaign.updatedAt : null),
    directionStale: Boolean(existing?.directionStale || (doctrineDrifted && hasDirection)),
    dossiersStale: Boolean(existing?.dossiersStale || (doctrineDrifted && hasDossiers)),
    packageStale: Boolean(
      existing?.packageStale || (doctrineDrifted && inferredPackageMode !== 'none')
    ),
    staleReason:
      existing?.staleReason ||
      (doctrineDrifted && doctrine
        ? `Brand Doctrine updated to ${doctrine.versionLabel} (compiled against ${foundationSnapshot?.doctrineVersionLabel}).`
        : null),
    foundationSnapshot,
    contextualSeedingEnabled: existing?.contextualSeedingEnabled ?? false,
    calibrationMode: inferredCalibrationMode,
    fieldProvenance: existing?.fieldProvenance || {},
    packageMode: inferredPackageMode,
  };
}

export interface LoomCampaignProgressSummary {
  completedSegments: number; // 1..4
  activeStage: LoomCompilerStage;
  stageLabel: string;
  statusLabel: string;
  isReference: boolean;
  isStale: boolean;
  packageMode: 'none' | 'draft' | 'approved';
}

export function getLoomCampaignProgressSummary(
  campaign: LoomCampaignRecord,
  doctrine?: LoomBrandDoctrine | null
): LoomCampaignProgressSummary {
  const st = hydrateLoomCampaignStageState(campaign, doctrine);
  const isReference = Boolean(
    campaign.isReferenceCampaign || campaign.id === 'camp_taste_is_a_language'
  );
  const hasDirection = Boolean(st.directionCompiledAt && campaign.creativeApproaches.length > 0);
  const hasDossiers = Boolean(st.dossiersCompiledAt && campaign.platformDossiers.length > 0);
  const hasPackage = Boolean(
    st.packageBuiltAt && st.packageMode && st.packageMode !== 'none' && campaign.assetManifest.length > 0
  );

  let completedSegments = 1;
  if (hasDirection) completedSegments = 2;
  if (hasDossiers) completedSegments = 3;
  if (hasPackage) completedSegments = 4;

  const isStale = Boolean(st.directionStale || st.dossiersStale || st.packageStale);

  let stageLabel = 'Originate';
  let statusLabel = 'Originate · Draft';

  if (isReference && !isStale && campaign.revision === 1 && st.packageMode !== 'approved') {
    stageLabel = 'Package';
    statusLabel = 'Reference campaign';
  } else if (hasPackage && st.packageMode === 'approved') {
    stageLabel = 'Package';
    statusLabel = isStale
      ? `Package · Revision v${campaign.revision} (Stale)`
      : `Approved · Revision v${campaign.revision}`;
  } else if (hasPackage && st.packageMode === 'draft') {
    stageLabel = 'Package';
    statusLabel = isStale ? 'Package · Draft (Stale)' : 'Package · Draft (Awaiting Lift)';
  } else if (hasDossiers) {
    stageLabel = 'Dossiers';
    statusLabel = isStale ? 'Dossiers · Needs Recompile' : 'Dossiers · Awaiting Lift';
  } else if (hasDirection) {
    stageLabel = 'Direction';
    statusLabel = isStale ? 'Direction · Needs Recompile' : 'Direction · Draft';
  }

  return {
    completedSegments,
    activeStage: st.currentStage,
    stageLabel,
    statusLabel,
    isReference,
    isStale,
    packageMode: st.packageMode || 'none',
  };
}

export interface LoomStage1SeedProposal {
  name: string;
  headlineSeed: string;
  intention: string;
  objective: string;
  productEntryPoint: string;
  visualDirection: string;
  selectedAudienceIds: string[];
  selectedChannelIds: string[];
  fieldProvenance: NonNullable<LoomStageState['fieldProvenance']>;
}

/**
 * Computes editable Stage 1 field suggestions strictly conditioned by the
 * selected Aesthetic Calibration mode.
 *
 * Invariants:
 * - Never runs when `contextualSeedingEnabled` is false or `calibrationMode === 'unconditioned'`.
 * - Never silently injects unauthorized Pocket clips or Zine editions.
 * - Exposes explicit provenance on every suggested field.
 */
export function computeContextualStage1Seed(params: {
  doctrine: LoomBrandDoctrine;
  audiences: LoomAudienceSegment[];
  calibrationMode: LoomCalibrationMode;
  contextualSeedingEnabled: boolean;
  tailorCalibration?: TailorCalibrationInput | null;
}): LoomStage1SeedProposal {
  const { doctrine, audiences, calibrationMode, contextualSeedingEnabled, tailorCalibration } =
    params;

  if (!contextualSeedingEnabled || calibrationMode === 'unconditioned') {
    return {
      name: '',
      headlineSeed: '',
      intention: '',
      objective: '',
      productEntryPoint: '',
      visualDirection: '',
      selectedAudienceIds: [],
      selectedChannelIds: [],
      fieldProvenance: {},
    };
  }

  const caps = detectAvailableCalibrationCapabilities(tailorCalibration, doctrine);
  const topAudiences = audiences
    .filter((a) => !a.id.startsWith('aud_xfn_'))
    .slice(0, 2)
    .map((a) => a.id);
  const fallbackAudienceIds =
    topAudiences.length > 0 ? topAudiences : audiences.slice(0, 2).map((a) => a.id);
  const primaryAudience = audiences.find((a) => a.id === fallbackAudienceIds[0]) || audiences[0];
  const suggestedEntryPoint = primaryAudience?.productEntryPoint || 'Studio';
  const suggestedChannels = ['instagram', 'x_twitter', 'pinterest'];

  if (calibrationMode === 'personal_tailor') {
    const title = `Aesthetic Study · ${suggestedEntryPoint}`;
    return {
      name: title,
      headlineSeed: title,
      intention: `Articulate a cohesive creative direction grounded in personal taste DNA (${caps.personalTailorSummary}) for ${suggestedEntryPoint}.`,
      objective: 'Editorial discovery and tangible demonstration of personal creative direction.',
      productEntryPoint: suggestedEntryPoint,
      visualDirection: caps.personalTailorSummary,
      selectedAudienceIds: fallbackAudienceIds,
      selectedChannelIds: suggestedChannels,
      fieldProvenance: {
        name: { source: 'personal_tailor', label: 'From Personal Tailor' },
        intention: { source: 'personal_tailor', label: 'From Personal Tailor' },
        objective: { source: 'brand_doctrine', label: 'From Brand Doctrine' },
        productEntryPoint: { source: 'audience_matrix', label: 'Suggested · Audience Matrix' },
        visualDirection: { source: 'personal_tailor', label: 'From Personal Tailor' },
        audiences: { source: 'audience_matrix', label: 'Suggested · Audience Matrix' },
        channels: { source: 'personal_tailor', label: 'Suggested · Distribution' },
      },
    };
  }

  if (calibrationMode === 'brand_likeness') {
    const title = `${caps.brandName} · ${doctrine.dimensions.accessibleProposition.replace(/\.$/, '')}`;
    return {
      name: title,
      headlineSeed: title,
      intention: `Express ${caps.brandName}'s brand thesis ("${doctrine.dimensions.brandThesis}") through concrete proof of ${suggestedEntryPoint}.`,
      objective: `Brand comprehension and first-use activation anchored to ${caps.brandName} doctrine.`,
      productEntryPoint: suggestedEntryPoint,
      visualDirection: caps.brandLikenessSummary,
      selectedAudienceIds: fallbackAudienceIds,
      selectedChannelIds: suggestedChannels,
      fieldProvenance: {
        name: { source: 'brand_doctrine', label: 'From Brand Doctrine' },
        intention: { source: 'brand_likeness', label: 'From Brand Likeness' },
        objective: { source: 'brand_doctrine', label: 'From Brand Doctrine' },
        productEntryPoint: { source: 'audience_matrix', label: 'Suggested · Audience Matrix' },
        visualDirection: { source: 'brand_likeness', label: 'From Brand Likeness' },
        audiences: { source: 'audience_matrix', label: 'Suggested · Audience Matrix' },
        channels: { source: 'brand_likeness', label: 'Suggested · Distribution' },
      },
    };
  }

  // dual_calibration: Brand strategy informs personal aesthetic interpretation
  const title = `${caps.brandName} · ${suggestedEntryPoint} Direction`;
  return {
    name: title,
    headlineSeed: title,
    intention: `Translate ${caps.brandName}'s thesis ("${doctrine.dimensions.brandThesis}") through personal aesthetic sensibilities for ${suggestedEntryPoint}.`,
    objective: 'Coherent brand discovery paired with authentic, taste-calibrated creative proof.',
    productEntryPoint: suggestedEntryPoint,
    visualDirection: `${caps.brandLikenessSummary} · Tactile cue: ${caps.personalTailorSummary}`,
    selectedAudienceIds: fallbackAudienceIds,
    selectedChannelIds: suggestedChannels,
    fieldProvenance: {
      name: { source: 'brand_doctrine', label: 'From Brand Doctrine' },
      intention: { source: 'dual_calibration', label: 'From Dual Calibration' },
      objective: { source: 'brand_doctrine', label: 'From Brand Doctrine' },
      productEntryPoint: { source: 'audience_matrix', label: 'Suggested · Audience Matrix' },
      visualDirection: { source: 'dual_calibration', label: 'From Dual Calibration' },
      audiences: { source: 'audience_matrix', label: 'Suggested · Audience Matrix' },
      channels: { source: 'dual_calibration', label: 'Suggested · Distribution' },
    },
  };
}

/**
 * Creates a brand-new Stage 1 campaign record.
 * - Never auto-compiles Stages 2–4.
 * - Never silently injects unauthorized chamber records (Pocket/Zines).
 * - Optionally populates editable Stage 1 fields with provenance when
 *   contextualSeedingEnabled is true and calibrationMode !== 'unconditioned'.
 */
export function createNewLoomCampaignDraft(params: {
  uid: string;
  doctrine: LoomBrandDoctrine;
  audiences: LoomAudienceSegment[];
  calibrationMode: LoomCalibrationMode;
  contextualSeedingEnabled: boolean;
  tailorCalibration?: TailorCalibrationInput | null;
  now?: number;
}): LoomCampaignRecord {
  const now = params.now || Date.now();
  const suffix = Math.random().toString(36).slice(2, 6);
  const id = `camp_${now.toString(36)}_${suffix}`;
  const canonicalRef = formatCanonicalRef({
    entityType: 'campaign',
    id,
    version: 1,
  });

  const seed = computeContextualStage1Seed({
    doctrine: params.doctrine,
    audiences: params.audiences,
    calibrationMode: params.calibrationMode,
    contextualSeedingEnabled: params.contextualSeedingEnabled,
    tailorCalibration: params.tailorCalibration,
  });

  const applyPersonalTailor =
    params.calibrationMode === 'personal_tailor' ||
    params.calibrationMode === 'dual_calibration';

  return {
    id,
    ownerId: params.uid,
    canonicalRef,
    name: seed.name || 'Untitled Campaign',
    brandDoctrineId: params.doctrine.id,
    brandDoctrineRef: params.doctrine.canonicalRef,
    applyPersonalTailor,
    sourceCampaign: {
      originMode: 'ideate',
      headlineSeed: seed.headlineSeed,
      intention: seed.intention,
      objective: seed.objective,
      productEntryPoint: seed.productEntryPoint,
      distributionMode: 'organic',
      visualDirection: seed.visualDirection,
      unstructuredBrief: '',
      referenceLinks: [],
      sourceEditionId: null,
      sourceEditionTitle: null,
      concordanceTokens: [],
      resolvedConcordanceBindings: [],
      selectedChannelIds: seed.selectedChannelIds,
      selectedAudienceIds: seed.selectedAudienceIds,
      canonicalThesis: '',
      thesisEditedByUser: false,
    },
    customChannels: [],
    creativeApproaches: [],
    platformDossiers: [],
    assetManifest: [],
    evaluationFramework: {
      primarySuccessSignals: [
        'Verified comprehension of campaign thesis and proof artifact',
        'High-intent saves, shares, or stakeholder sign-off',
        'Adherence to Brand Doctrine boundaries',
      ],
      organicNonGoalsEnforced: true,
      crossChamberLineageNote:
        'Authorized Concordance URNs only; no unauthorized chamber records injected.',
    },
    observations: [],
    revision: 1,
    revisionHistory: [],
    status: 'draft',
    lastLiftApprovedAt: null,
    isReferenceCampaign: false,
    stageState: {
      currentStage: 'originate',
      directionCompiledAt: null,
      dossiersCompiledAt: null,
      packageBuiltAt: null,
      directionStale: false,
      dossiersStale: false,
      packageStale: false,
      staleReason: null,
      foundationSnapshot: null,
      contextualSeedingEnabled: params.contextualSeedingEnabled,
      calibrationMode: params.calibrationMode,
      fieldProvenance: seed.fieldProvenance,
      packageMode: 'none',
    },
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Selective invalidation: marks affected downstream stages stale without
 * deleting or silently overwriting previously compiled or approved outputs.
 */
export function markLoomDownstreamStale(
  campaign: LoomCampaignRecord,
  changedStage: 'originate' | 'direction' | 'dossiers' | 'doctrine',
  reason: string,
  doctrine?: LoomBrandDoctrine | null
): LoomCampaignRecord {
  const prev = hydrateLoomCampaignStageState(campaign, doctrine);
  const hasDirection = Boolean(prev.directionCompiledAt && campaign.creativeApproaches.length > 0);
  const hasDossiers = Boolean(prev.dossiersCompiledAt && campaign.platformDossiers.length > 0);
  const hasPackage = Boolean(prev.packageBuiltAt && prev.packageMode !== 'none');

  const nextState: LoomStageState = {
    ...prev,
    directionStale:
      prev.directionStale ||
      ((changedStage === 'originate' || changedStage === 'doctrine') && hasDirection),
    dossiersStale:
      prev.dossiersStale ||
      ((changedStage === 'originate' ||
        changedStage === 'doctrine' ||
        changedStage === 'direction') &&
        hasDossiers),
    packageStale:
      prev.packageStale ||
      ((changedStage === 'originate' ||
        changedStage === 'doctrine' ||
        changedStage === 'direction' ||
        changedStage === 'dossiers') &&
        hasPackage),
    staleReason:
      hasDirection || hasDossiers || hasPackage ? reason : prev.staleReason || null,
  };

  return {
    ...campaign,
    stageState: nextState,
    updatedAt: Date.now(),
  };
}

/**
 * Stage 1 -> Stage 2 compilation:
 * Compiles canonical Source Campaign Thesis and Creative Approach Variations
 * while preserving user-edited thesis and any previously approved approaches,
 * and leaving existing downstream dossiers untouched (marked stale if present).
 */
export function compileLoomStageDirection(params: {
  campaign: LoomCampaignRecord;
  doctrine: LoomBrandDoctrine;
  allAudiences: LoomAudienceSegment[];
  zines?: ZineMetadata[];
  pocketItems?: PocketItem[];
  now?: number;
}): LoomCampaignRecord {
  const { campaign, doctrine, allAudiences, zines = [], pocketItems = [] } = params;
  const now = params.now || Date.now();
  const prevStage = hydrateLoomCampaignStageState(campaign, doctrine);
  const calibrationMode = prevStage.calibrationMode || 'unconditioned';

  const selectedAudiences = allAudiences.filter((a) =>
    campaign.sourceCampaign.selectedAudienceIds.includes(a.id)
  );
  const sourceEdition = campaign.sourceCampaign.sourceEditionId
    ? zines.find((z) => z.id === campaign.sourceCampaign.sourceEditionId) || null
    : null;

  const resolvedConcordanceBindings = resolveLoomConcordanceBindings({
    tokens: campaign.sourceCampaign.concordanceTokens,
    doctrine,
    zines,
    pocketItems,
  });

  const effectiveName =
    campaign.name.trim() || campaign.sourceCampaign.headlineSeed.trim() || 'Untitled Campaign';
  const effectiveHeadline = campaign.sourceCampaign.headlineSeed.trim() || effectiveName;

  const canonicalThesis =
    campaign.sourceCampaign.thesisEditedByUser && campaign.sourceCampaign.canonicalThesis.trim()
      ? campaign.sourceCampaign.canonicalThesis
      : compileSourceCampaignThesis({
          originMode: campaign.sourceCampaign.originMode,
          headlineSeed: effectiveHeadline,
          intention: campaign.sourceCampaign.intention,
          objective: campaign.sourceCampaign.objective,
          productEntryPoint: campaign.sourceCampaign.productEntryPoint,
          unstructuredBrief: [
            campaign.sourceCampaign.unstructuredBrief,
            campaign.sourceCampaign.visualDirection
              ? `Visual direction: ${campaign.sourceCampaign.visualDirection}`
              : '',
            campaign.sourceCampaign.sessionAuraOverride?.trim()
              ? `Session Aura Override: ${campaign.sourceCampaign.sessionAuraOverride.trim()}`
              : '',
            campaign.sourceCampaign.sessionChromaticThemeRef
              ? (() => {
                  const theme = resolveChromaticThemeRef(
                    campaign.ownerId,
                    campaign.sourceCampaign.sessionChromaticThemeRef
                  );
                  return theme
                    ? compileChromaticThemeDirective(theme, {
                        scopeLabel: 'CAMPAIGN CHROMATIC THEME OVERRIDE',
                        adherenceOverride:
                          campaign.sourceCampaign.sessionChromaticThemeRef.adherenceMode,
                      })
                    : `Session Chromatic Theme Ref: ${campaign.sourceCampaign.sessionChromaticThemeRef.canonicalRef}`;
                })()
              : '',
          ]
            .filter(Boolean)
            .join('\n'),
          sourceEdition,
          doctrine,
          selectedAudiences,
        });

  const generatedApproaches = generateDefaultCreativeApproaches({
    headlineSeed: effectiveHeadline,
    intention: campaign.sourceCampaign.intention,
    productEntryPoint: campaign.sourceCampaign.productEntryPoint,
    doctrine,
  });

  // Preserve user-approved / revised / custom approaches on selective recompilation
  const existingById = new Map(campaign.creativeApproaches.map((a) => [a.id, a]));
  const mergedApproaches: LoomCreativeApproach[] = generatedApproaches.map((gen) => {
    const existing = existingById.get(gen.id);
    if (!existing) return gen;
    if (existing.status === 'approved' || existing.status === 'revised') {
      return existing;
    }
    return { ...gen, status: existing.status };
  });
  const customApproaches = campaign.creativeApproaches.filter(
    (a) => !generatedApproaches.some((g) => g.id === a.id)
  );
  const nextApproaches = [...mergedApproaches, ...customApproaches];

  const hasDossiers = campaign.platformDossiers.length > 0;
  const hasPackage = prevStage.packageMode && prevStage.packageMode !== 'none';

  return {
    ...campaign,
    name: effectiveName,
    brandDoctrineId: doctrine.id,
    brandDoctrineRef: doctrine.canonicalRef,
    sourceCampaign: {
      ...campaign.sourceCampaign,
      headlineSeed: effectiveHeadline,
      sourceEditionTitle: sourceEdition?.title || campaign.sourceCampaign.sourceEditionTitle || null,
      resolvedConcordanceBindings,
      canonicalThesis,
    },
    creativeApproaches: nextApproaches,
    stageState: {
      ...prevStage,
      currentStage: 'direction',
      directionCompiledAt: now,
      directionStale: false,
      dossiersStale: hasDossiers ? true : false,
      packageStale: hasPackage ? true : false,
      staleReason: hasDossiers
        ? 'Direction recompiled. Review and recompile downstream dossiers when ready.'
        : null,
      foundationSnapshot: buildFoundationSnapshot({
        doctrine,
        selectedAudienceIds: campaign.sourceCampaign.selectedAudienceIds,
        calibrationMode,
        now,
      }),
    },
    updatedAt: now,
  };
}

/**
 * Stage 2 -> Stage 3 compilation:
 * Independently compiles selected Platform (distribution environment) and
 * Associate (contributing entity) dossiers while preserving approved dossiers
 * unless `forceRecompileApproved` is explicitly true.
 */
export function compileLoomStageDossiers(params: {
  campaign: LoomCampaignRecord;
  doctrine: LoomBrandDoctrine;
  allAudiences: LoomAudienceSegment[];
  forceRecompileApproved?: boolean;
  now?: number;
}): LoomCampaignRecord {
  const { campaign, doctrine, allAudiences, forceRecompileApproved = false } = params;
  const now = params.now || Date.now();
  const prevStage = hydrateLoomCampaignStageState(campaign, doctrine);

  const allChannels = [...DEFAULT_LOOM_CHANNELS, ...(campaign.customChannels || [])];
  const selectedChannels = allChannels.filter((c) =>
    campaign.sourceCampaign.selectedChannelIds.includes(c.id)
  );
  const selectedAudiences = allAudiences.filter((a) =>
    campaign.sourceCampaign.selectedAudienceIds.includes(a.id)
  );
  const approvedApproaches = campaign.creativeApproaches.filter(
    (a) => a.status === 'approved' || a.status === 'revised'
  );
  const existingByChannel = new Map(campaign.platformDossiers.map((d) => [d.channelId, d]));

  const nextDossiers: LoomPlatformDossier[] = selectedChannels.map((channel) => {
    const existing = existingByChannel.get(channel.id);
    if (existing && existing.status === 'approved' && !forceRecompileApproved) {
      return existing;
    }
    return compilePlatformDossier({
      channel,
      campaignName: campaign.name,
      sourceThesis: campaign.sourceCampaign.canonicalThesis,
      intention: campaign.sourceCampaign.intention,
      objective: campaign.sourceCampaign.objective,
      productEntryPoint: campaign.sourceCampaign.productEntryPoint,
      doctrine,
      approvedApproaches,
      audiences: selectedAudiences,
      existingDossier: existing || null,
    });
  });

  const hasPackage = prevStage.packageMode && prevStage.packageMode !== 'none';

  return {
    ...campaign,
    platformDossiers: nextDossiers,
    stageState: {
      ...prevStage,
      currentStage: 'dossiers',
      dossiersCompiledAt: now,
      dossiersStale: false,
      packageStale: hasPackage ? true : false,
      staleReason: hasPackage
        ? 'Platform & associate dossiers updated. Rebuild package or re-verify via Lift.'
        : null,
    },
    updatedAt: now,
  };
}

/**
 * Stage 3 -> Stage 4 compilation:
 * Builds the deduplicated Asset Production Manifest and transitions to Stage 4.
 * - `mode: 'draft'`: Provisional Draft Build Package for exploration (no Lift required).
 * - `mode: 'approved'`: Lift-approved production package with immutable Continuum revision.
 */
export function buildLoomPackage(params: {
  campaign: LoomCampaignRecord;
  doctrine: LoomBrandDoctrine;
  mode: 'draft' | 'approved';
  liftScopeToken?: string;
  now?: number;
}): LoomCampaignRecord {
  const { campaign, doctrine, mode, liftScopeToken } = params;
  const now = params.now || Date.now();
  const prevStage = hydrateLoomCampaignStageState(campaign, doctrine);

  const nextManifest = compileDeduplicatedAssetManifest({
    campaignCanonicalRef: campaign.canonicalRef,
    campaignName: campaign.name,
    dossiers: campaign.platformDossiers,
    doctrine,
    previousManifest: campaign.assetManifest,
  });

  const completedAssets = nextManifest.filter(
    (m) => m.status === 'ready' || m.status === 'approved'
  ).length;
  const manifestProgressPct =
    nextManifest.length > 0 ? Math.round((completedAssets / nextManifest.length) * 100) : 0;

  const approvedApproachesCount = campaign.creativeApproaches.filter(
    (a) => a.status === 'approved' || a.status === 'revised'
  ).length;

  const snapshot = buildFoundationSnapshot({
    doctrine,
    selectedAudienceIds: campaign.sourceCampaign.selectedAudienceIds,
    calibrationMode: prevStage.calibrationMode || 'unconditioned',
    now,
  });

  if (mode === 'approved') {
    const nextRevision = campaign.revision + 1;
    const gatheredRefs = gatherLoomManifestReferences({
      ...campaign,
      assetManifest: nextManifest,
    });
    const revisionEntry = {
      revisionNumber: nextRevision,
      savedAt: now,
      label: `Lift-Approved Production Package v${nextRevision}`,
      approvedViaLift: true,
      liftScopeToken: liftScopeToken || `chk_loom_lift_${campaign.id}_${now}`,
      thesisSnapshot: campaign.sourceCampaign.canonicalThesis,
      approvedApproachCount: approvedApproachesCount,
      channelCount: campaign.platformDossiers.length,
      manifestProgressPct,
      ...(gatheredRefs.length > 0
        ? {
            attachedReferenceCount: gatheredRefs.length,
            attachedReferenceSummary: gatheredRefs.map(
              (ref) => `${ref.assetTitle}: ${ref.fileName}`
            ),
          }
        : {}),
    };

    return {
      ...campaign,
      assetManifest: nextManifest,
      revision: nextRevision,
      status: 'approved',
      lastLiftApprovedAt: now,
      revisionHistory: [revisionEntry, ...campaign.revisionHistory],
      stageState: {
        ...prevStage,
        currentStage: 'package',
        packageBuiltAt: now,
        packageStale: false,
        staleReason: null,
        foundationSnapshot: snapshot,
        packageMode: 'approved',
      },
      updatedAt: now,
    };
  }

  // Provisional Draft Build Package (exploration allowed without Lift)
  return {
    ...campaign,
    assetManifest: nextManifest,
    stageState: {
      ...prevStage,
      currentStage: 'package',
      packageBuiltAt: now,
      packageStale: false,
      staleReason: null,
      foundationSnapshot: snapshot,
      packageMode: 'draft',
    },
    updatedAt: now,
  };
}

/**
 * Lift Governance Check for Production Chamber Dispatch:
 * Exploration of Draft Build Packages is permitted, while approved production
 * chamber dispatch requires an active, non-stale Lift-approved package.
 */
export function canDispatchAssetForProduction(
  campaign: LoomCampaignRecord,
  doctrine?: LoomBrandDoctrine | null
): { allowed: boolean; reason: string | null } {
  const st = hydrateLoomCampaignStageState(campaign, doctrine);
  if (st.packageMode !== 'approved') {
    return {
      allowed: false,
      reason:
        'Chamber dispatch requires a Lift-approved Build Package. Complete Lift verification to authorize production dispatch.',
    };
  }
  if (st.directionStale || st.dossiersStale || st.packageStale) {
    return {
      allowed: false,
      reason:
        'Upstream specifications changed after Lift approval. Recompile and re-verify via Lift before dispatching updated production tasks.',
    };
  }
  return { allowed: true, reason: null };
}

/**
 * Explicit user-initiated Zine -> The Loom handoff:
 * Originates a Stage 1 `translate` campaign pre-bound to a specific Studio zine edition.
 *
 * Invariants:
 * - Only called when the user explicitly clicks "Translate in The Loom" from a zine.
 * - Sets `originMode: 'translate'`, binds `sourceEditionId` / `sourceEditionTitle` and
 *   authorized Concordance tokens (`@BrandDoctrine` + edition token).
 * - Never auto-compiles Stages 2–4; leaves Direction, Dossiers, and Build Package queued
 *   for deliberate user review and progression.
 */
export function createLoomCampaignFromZine(params: {
  uid: string;
  zine: ZineMetadata;
  doctrine: LoomBrandDoctrine;
  audiences: LoomAudienceSegment[];
  calibrationMode?: LoomCalibrationMode;
  tailorCalibration?: TailorCalibrationInput | null;
  now?: number;
}): LoomCampaignRecord {
  const {
    uid,
    zine,
    doctrine,
    audiences,
    calibrationMode = 'unconditioned',
    now = Date.now(),
  } = params;

  const suffix = Math.random().toString(36).slice(2, 6);
  const id = `camp_${now.toString(36)}_${suffix}`;
  const canonicalRef = formatCanonicalRef({
    entityType: 'campaign',
    id,
    version: 1,
  });

  const cleanTitle = (zine.title || 'Untitled Edition').trim();
  const mirror = (zine.content?.oracular_mirror || '').trim();
  const provocation = (zine.content?.provocation || '').trim();
  const thesis = (zine.conceptualThesis || '').trim();
  const reflection = (zine.content?.expanded_reflection || '').trim();

  const intention =
    mirror ||
    provocation ||
    thesis ||
    (reflection ? reflection.slice(0, 260) : '') ||
    `Translate "${cleanTitle}" into platform-native cultural campaign assets.`;

  const pages = Array.isArray(zine.content?.pages) ? zine.content.pages : [];
  const plateDigest = pages
    .slice(0, 5)
    .map((p, idx) => {
      const h = (p.headline || p.subhead || `Plate ${idx + 1}`).trim();
      const body = (p.bodyCopy || '').trim().slice(0, 140);
      return body ? `${idx + 1}. ${h} — ${body}` : `${idx + 1}. ${h}`;
    })
    .join('\n');

  const briefParts = [
    `Source Edition: ${cleanTitle}`,
    provocation && provocation !== intention ? `Core Provocation: ${provocation}` : '',
    plateDigest ? `Key Plates:\n${plateDigest}` : '',
  ].filter(Boolean);

  const visualDirection = [
    zine.visualAnchor || '',
    zine.tone ? `Tone: ${zine.tone}` : '',
    zine.editorialPresentation?.preset ? `Preset: ${zine.editorialPresentation.preset}` : '',
  ]
    .filter(Boolean)
    .join(' · ');

  const editionTokenSlug = cleanTitle
    .replace(/[^a-zA-Z0-9]+/g, '')
    .slice(0, 28);
  const editionToken = editionTokenSlug ? `@${editionTokenSlug}` : '';
  const concordanceTokens = ['@BrandDoctrine', ...(editionToken ? [editionToken] : [])];

  const resolvedConcordanceBindings = resolveLoomConcordanceBindings({
    tokens: concordanceTokens,
    doctrine,
    zines: [zine],
  });

  const primaryAudiences = audiences
    .filter((a) => !a.id.startsWith('aud_xfn_'))
    .slice(0, 2)
    .map((a) => a.id);
  const selectedAudienceIds =
    primaryAudiences.length > 0 ? primaryAudiences : audiences.slice(0, 2).map((a) => a.id);
  const selectedChannelIds = ['instagram', 'x_twitter', 'pinterest'];

  const applyPersonalTailor =
    calibrationMode === 'personal_tailor' || calibrationMode === 'dual_calibration';

  return {
    id,
    ownerId: uid,
    canonicalRef,
    name: `${cleanTitle} — Edition Campaign`,
    brandDoctrineId: doctrine.id,
    brandDoctrineRef: doctrine.canonicalRef,
    applyPersonalTailor,
    sourceCampaign: {
      originMode: 'translate',
      headlineSeed: cleanTitle,
      intention,
      objective:
        'Translate published Studio edition into platform-native campaign proofs and reader discovery.',
      productEntryPoint: 'Studio · Bound Edition',
      distributionMode: 'organic',
      visualDirection,
      unstructuredBrief: briefParts.join('\n\n'),
      referenceLinks: [],
      sourceEditionId: zine.id,
      sourceEditionTitle: cleanTitle,
      concordanceTokens,
      resolvedConcordanceBindings,
      selectedChannelIds,
      selectedAudienceIds,
      canonicalThesis: '',
      thesisEditedByUser: false,
    },
    customChannels: [],
    creativeApproaches: [],
    platformDossiers: [],
    assetManifest: [],
    evaluationFramework: {
      primarySuccessSignals: [
        'Verified reader comprehension of the source edition thesis',
        'High-intent saves, shares, or full-issue reads from campaign artifacts',
        'Adherence to Brand Doctrine boundaries',
      ],
      organicNonGoalsEnforced: true,
      crossChamberLineageNote: `Explicitly originated from Studio edition "${cleanTitle}" (${zine.id}).`,
    },
    observations: [],
    revision: 1,
    revisionHistory: [],
    status: 'draft',
    lastLiftApprovedAt: null,
    isReferenceCampaign: false,
    stageState: {
      currentStage: 'originate',
      directionCompiledAt: null,
      dossiersCompiledAt: null,
      packageBuiltAt: null,
      directionStale: false,
      dossiersStale: false,
      packageStale: false,
      staleReason: null,
      foundationSnapshot: null,
      contextualSeedingEnabled: false,
      calibrationMode,
      fieldProvenance: {
        name: { source: 'user', label: 'From Studio Edition' },
        intention: { source: 'user', label: 'From Studio Edition' },
        objective: { source: 'user', label: 'From Studio Edition' },
        productEntryPoint: { source: 'user', label: 'From Studio Edition' },
        ...(visualDirection
          ? { visualDirection: { source: 'user', label: 'From Studio Edition' } }
          : {}),
        audiences: { source: 'audience_matrix', label: 'Suggested · Audience Matrix' },
        channels: { source: 'brand_doctrine', label: 'Suggested · Distribution' },
      },
      packageMode: 'none',
    },
    createdAt: now,
    updatedAt: now,
  };
}



