import type {
  BrandDoctrine,
  CreativeApproach,
  LoomAudience,
  LoomCampaign,
  LoomPlatform,
  LoomPlatformProfile,
  PlatformDossier,
  LoomAsset,
} from "../types/loom";
import type { TailorCalibrationInput } from "../types";
import { formatCanonicalRef } from "./canonicalEntityRef";

// Editorial working profiles. No platform claim is treated as verified merely because it is dated.
export const LOOM_PROFILES: Record<LoomPlatform, LoomPlatformProfile> = {
  instagram: {
    id: "instagram",
    name: "Instagram",
    title: "The Gallery",
    version: 1,
    verificationDate: null,
    sources: [
      { title: "Instagram Help Center", url: "https://help.instagram.com/" },
    ],
    requirements: [],
    recommendations: [
      "Proposed 4:5 carousel and 9:16 Reel; verify current upload constraints before production.",
    ],
    formats: "5-slide carousel · Reel · Stories",
    mechanics:
      "Stage a visual reveal: premise, references, transformation, proof, invitation.",
    dimensions: "1080 × 1350 carousel; 1080 × 1920 Reel / Stories",
    duration: "Proposed 20–30 second Reel",
    evaluation: "Saves, shares, profile visits, attributed website visits",
  },
  x: {
    id: "x",
    name: "X",
    title: "The Conversation",
    version: 1,
    verificationDate: null,
    sources: [{ title: "X Help Center", url: "https://help.x.com/" }],
    requirements: [],
    recommendations: [
      "Proposed short thread and annotated proof card; verify account-specific text and media limits.",
    ],
    formats: "Opening post · 4-part thread · proof card",
    mechanics:
      "Make an arguable observation, explain the mechanism, show evidence, invite a reply.",
    dimensions: "Proposed 1600 × 900 proof card",
    duration: "Static; no video required",
    evaluation: "Substantive replies, reposts, attributed link visits",
  },
  tiktok: {
    id: "tiktok",
    name: "TikTok",
    title: "The Demonstration",
    version: 1,
    verificationDate: null,
    sources: [{ title: "TikTok Support", url: "https://support.tiktok.com/" }],
    requirements: [],
    recommendations: [
      "Proposed 9:16 walkthrough with captions; test opening and duration with your audience.",
    ],
    formats: "Vertical walkthrough · creator-led demonstration",
    mechanics:
      "Start with the result, rewind to the problem, demonstrate a concrete action, invite a first attempt.",
    dimensions: "Proposed 1080 × 1920",
    duration: "Proposed 20–35 seconds",
    evaluation:
      "Completion, meaningful comments, profile visits, first-use activation",
  },
  pinterest: {
    id: "pinterest",
    name: "Pinterest",
    title: "The Discovery Index",
    version: 1,
    verificationDate: null,
    sources: [
      {
        title: "Pinterest creative guidance",
        url: "https://help.pinterest.com/en/business/article/pin-specs",
      },
    ],
    requirements: [],
    recommendations: [
      "Proposed 2:3 explanatory Pins with descriptive titles and destination links; verify current specs.",
    ],
    formats: "3 explanatory Pins · reference-to-result guide",
    mechanics:
      "Answer a specific creative search intent with a legible outcome and a durable destination.",
    dimensions: "Proposed 1000 × 1500",
    duration: "Static; no video required",
    evaluation: "Saves, outbound clicks, attributed activation over time",
  },
};

export const doctrineRef = (d: BrandDoctrine) =>
  formatCanonicalRef({
    entityType: "brand_doctrine",
    id: d.id,
    version: d.revision,
  });
export function createDoctrine(
  ownerId: string,
  brand?: TailorCalibrationInput["brandIdentity"],
  sourceRef?: string,
): BrandDoctrine {
  const mimi = !brand?.brandName;
  return {
    id: `doctrine_${crypto.randomUUID()}`,
    ownerId,
    revision: 1,
    name: brand?.brandName || "Mimi",
    thesis:
      brand?.brandThesis ||
      (mimi ? "Mimi turns taste into infrastructure." : ""),
    proposition: mimi ? "Turn your inspiration into creative direction." : "",
    visualPromise: mimi
      ? "From references to something entirely your own."
      : "",
    contentPhilosophy: "Demonstrate rather than merely announce.",
    editorialPhilosophy: "Intellectual without being inaccessible.",
    communityPhilosophy: "Invite participation rather than passive admiration.",
    differentiation: mimi
      ? "Aesthetic intelligence that accumulates, translates and evolves."
      : "",
    boundaries:
      brand?.houseRules ||
      "Avoid generic AI imagery, unsupported claims and aesthetic homogenization.",
    typography: brand?.typographySystem || "Editorial serif and indexical mono",
    palette:
      [brand?.primarySwatch, brand?.accentSwatch].filter(Boolean).join(", ") ||
      "Use the approved brand palette",
    sourceRef,
    updatedAt: Date.now(),
  };
}
export function createAudiences(): LoomAudience[] {
  return [
    [
      "Visual creatives",
      "Aesthetic coherence",
      "Scattered references",
      "Commencer",
      "See your references become a creative language.",
      "A reference-to-specification transformation",
      "analysis_completed",
    ],
    [
      "Creative directors",
      "Reusable art direction",
      "Inconsistent brand expression",
      "Brand Likeness",
      "Make your direction reusable.",
      "The same identity across two distinct outputs",
      "brand_direction_saved",
    ],
    [
      "Writers",
      "Visual storytelling",
      "Translating prose into imagery",
      "Studio",
      "Give your narrative a visual vocabulary.",
      "A passage translated into an editorial plate",
      "edition_created",
    ],
    [
      "Cultural enthusiasts",
      "Intellectual discovery",
      "Fragmented research",
      "Scry",
      "Follow an idea beyond its first reference.",
      "A sourced cultural connection",
      "research_saved",
    ],
    [
      "Digital collectors",
      "Personal archives",
      "Passive image accumulation",
      "Pocket",
      "Make your archive useful.",
      "A saved reference resurfacing in a new work",
      "reference_saved",
    ],
    [
      "AI-native creators",
      "Creative control",
      "Generic generated outputs",
      "Tailor",
      "Direct the result with your own taste.",
      "Visible control over two distinct variations",
      "calibration_saved",
    ],
    [
      "Independent publishers",
      "Editorial expression",
      "Production complexity",
      "Edition Lightbox",
      "Turn a point of view into an edition.",
      "A complete edition from a source idea",
      "edition_created",
    ],
  ].map((a, i) => ({
    id: `audience_${crypto.randomUUID()}`,
    name: a[0],
    attractionVector: a[1],
    friction: a[2],
    entryPoint: a[3],
    motivationalLanguage: a[4],
    awareness: "problem-aware",
    objection: "Will this fit my own practice?",
    proofRequirement: a[5],
    activationEvent: a[6],
    platformAffinity: "Untested; review selected platform hypotheses.",
    selected: i === 0,
  }));
}
export function createApproaches(): CreativeApproach[] {
  return [
    [
      "Editorial Seduction",
      "Visual sophistication and conceptual curiosity",
      "Taste is a language. Learn to articulate yours.",
    ],
    [
      "Demonstrative Transformation",
      "Visible transformation from references to a usable specification",
      "Nine images. One creative language.",
    ],
    [
      "Intellectual Provocation",
      "A question about taste, identity and expression",
      "Is taste a preference, or a system of knowledge?",
    ],
    [
      "Creator Utility",
      "A recognizable problem and a practical first action",
      "Stop collecting inspiration you never use.",
    ],
  ].map((a) => ({
    id: `approach_${crypto.randomUUID()}`,
    name: a[0],
    angle: a[1],
    hook: a[2],
    status: "proposed",
  }));
}
export function createCampaign(
  ownerId: string,
  doctrine: BrandDoctrine,
  audiences = createAudiences(),
): LoomCampaign {
  const now = Date.now();
  return {
    id: `campaign_${crypto.randomUUID()}`,
    ownerId,
    name: "",
    revision: 1,
    foundationRevision: 1,
    status: "draft",
    createdAt: now,
    updatedAt: now,
    doctrine: structuredClone(doctrine),
    source: {
      originMode: "ideate",
      intent: "",
      objective: "Product discovery and first-use activation",
      entryPoint: "",
      distributionMode: "organic",
      links: "",
      thesis: "",
      thesisOrigin: "user_declared",
      references: [],
      concordanceManifest: [],
    },
    audiences: structuredClone(audiences),
    approaches: createApproaches(),
    platforms: ["instagram", "x", "tiktok", "pinterest"],
    dossiers: [],
    assets: [],
    history: [],
  };
}
export function reviseCampaign(
  c: LoomCampaign,
  patch: Partial<LoomCampaign>,
  action: string,
  foundation = false,
): LoomCampaign {
  const at = Date.now();
  const next = {
    ...c,
    ...patch,
    id: c.id,
    ownerId: c.ownerId,
    revision: c.revision + 1,
    updatedAt: at,
    status: "draft" as const,
    foundationRevision: c.foundationRevision + (foundation ? 1 : 0),
    history: [...c.history, { revision: c.revision, at, action }],
  };
  if (foundation)
    next.dossiers = next.dossiers.map((d) => ({ ...d, status: "proposed" }));
  return next;
}
export function compileThesis(c: LoomCampaign): string {
  if (!c.source.intent.trim() || !c.name.trim())
    throw new Error("Add a campaign name and intention first.");
  const verb = {
    ideate: "Develop",
    comprehend: "Interpret",
    translate: "Translate",
  }[c.source.originMode];
  return `${verb} “${c.name}” from this intention: ${c.source.intent.trim()}\n\nBrand foundation: ${c.doctrine.thesis}\nObjective: ${c.source.objective}. Entry point: ${c.source.entryPoint || "To be defined"}.\nDemonstrate ${
    c.audiences
      .filter((a) => a.selected)
      .map((a) => a.proofRequirement)
      .join("; ") || "a concrete outcome"
  }. Invite ${
    c.audiences
      .filter((a) => a.selected)
      .map((a) => a.activationEvent)
      .join(", ") || "a meaningful first action"
  }.`;
}
export function dossierIsCurrent(c: LoomCampaign, d: PlatformDossier): boolean {
  return (
    d.foundationRevision === c.foundationRevision &&
    d.profileVersion === LOOM_PROFILES[d.platform].version &&
    d.doctrineRef === doctrineRef(c.doctrine) &&
    c.platforms.includes(d.platform) &&
    d.approachIds.every((id) =>
      c.approaches.some((a) => a.id === id && a.status === "approved"),
    )
  );
}
export function compileDossier(
  c: LoomCampaign,
  platform: LoomPlatform,
): PlatformDossier {
  if (!c.source.thesis.trim())
    throw new Error("Compose and review a source thesis first.");
  const approved = c.approaches.filter((a) => a.status === "approved");
  const audiences = c.audiences.filter((a) => a.selected);
  if (!approved.length || !audiences.length)
    throw new Error(
      "Select an audience and approve at least one creative approach.",
    );
  if (!c.platforms.includes(platform))
    throw new Error("Select this platform before compiling.");
  const profile = LOOM_PROFILES[platform],
    old = c.dossiers.find((d) => d.platform === platform);
  const proof = audiences.map((a) => a.proofRequirement).join("; "),
    activation = audiences.map((a) => a.activationEvent).join(", ");
  const hook =
    platform === "x"
      ? `${c.name}: what changes when ${audiences[0].friction.toLowerCase()} becomes a creative method?`
      : platform === "tiktok"
        ? `Watch ${c.source.entryPoint || c.doctrine.name} turn ${audiences[0].friction.toLowerCase()} into a usable result.`
        : platform === "pinterest"
          ? `${c.name} — a guide for ${audiences[0].name.toLowerCase()}`
          : approved[0].hook;
  return {
    id: old?.id || `dossier_${crypto.randomUUID()}`,
    campaignId: c.id,
    platform,
    revision: (old?.revision || 0) + 1,
    foundationRevision: c.foundationRevision,
    doctrineRef: doctrineRef(c.doctrine),
    approachIds: approved.map((a) => a.id),
    audienceIds: audiences.map((a) => a.id),
    status: "proposed",
    origin: "local_template",
    profileVersion: profile.version,
    audienceHypothesis: `${audiences.map((a) => a.name).join(", ")} may respond to ${audiences.map((a) => a.attractionVector).join(", ")}. Platform affinity is untested.`,
    rationale: `${profile.title}: ${profile.mechanics} Address the friction “${audiences[0].friction}” through ${approved.map((a) => a.angle).join(" + ")}.`,
    hook,
    narrative: `${profile.mechanics}\nSource thesis: ${c.source.thesis}\nProof to show: ${proof}.\nPreserve: ${c.doctrine.contentPhilosophy} ${c.doctrine.boundaries}`,
    copy: `${hook}\n\n${c.source.intent}\n\n${audiences[0].motivationalLanguage} Start with ${c.source.entryPoint || audiences[0].entryPoint}.`,
    formats: profile.formats,
    distribution: `Organic. ${platform === "pinterest" ? "Use descriptive search language and a relevant destination." : platform === "x" ? "Invite replies around the opening question; respond with concrete proof." : platform === "tiktok" ? "Demonstrate the first action and invite viewers to try it." : "Use a carousel for the argument and Stories for a participatory invitation."} Activation: ${activation}.`,
    evaluation: `${profile.evaluation}. Track ${activation}; define baseline and observation window before release.`,
    experiment: `Test ${approved.map((a) => a.name).join(" versus ")} with the same audience and activation event. Record observations separately from recommendations.`,
    assetKeys: [
      "references",
      "hero",
      ...(platform === "instagram" || platform === "tiktok"
        ? ["walkthrough", `video:${platform}`]
        : [`card:${platform}`]),
      ...(platform === "instagram"
        ? ["carousel:instagram", "stories:instagram"]
        : []),
      `copy:${platform}`,
      `links:${platform}`,
    ],
  };
}
export function setDossier(
  c: LoomCampaign,
  dossier: PlatformDossier,
): LoomCampaign {
  const dossiers = [
    ...c.dossiers.filter((d) => d.platform !== dossier.platform),
    dossier,
  ];
  const archived = new Map((c.assetArchive || []).map((a) => [a.id, a]));
  c.assets.forEach((a) => archived.set(a.id, a));
  const next = reviseCampaign(
    c,
    { dossiers, assetArchive: [...archived.values()] },
    `Revised ${dossier.platform} dossier`,
  );
  return { ...next, assets: compileManifest(next) };
}
export function compileManifest(c: LoomCampaign): LoomAsset[] {
  const assets = new Map<string, LoomAsset>();
  for (const d of c.dossiers.filter(
    (d) => d.status === "approved" && dossierIsCurrent(c, d),
  )) {
    for (const key of d.assetKeys) {
      const existing = assets.get(key);
      if (existing) {
        existing.platforms = [...new Set([...existing.platforms, d.platform])];
        existing.dossierIds.push(d.id);
        existing.approachIds = [
          ...new Set([...existing.approachIds, ...d.approachIds]),
        ];
        existing.audienceIds = [
          ...new Set([...existing.audienceIds, ...d.audienceIds]),
        ];
        continue;
      }
      const previous = [...c.assets, ...(c.assetArchive || [])].find(
        (a) =>
          a.key === key &&
          a.foundationRevision === c.foundationRevision &&
          a.doctrineRef === doctrineRef(c.doctrine),
      );
      const retained =
        previous &&
        (!key.includes(":") || previous.dossierRevision === d.revision)
          ? previous
          : undefined;
      const kind = key.split(":")[0];
      const action = (
        {
          references: "Acquire",
          hero: "Create",
          walkthrough: "Capture",
          video: "Adapt",
          card: "Adapt",
          carousel: "Adapt",
          stories: "Adapt",
          copy: "Write",
          links: "Configure",
        } as const
      )[kind];
      if (!action) continue;
      const masterKey =
        kind === "video"
          ? "walkthrough"
          : ["card", "carousel", "stories"].includes(kind)
            ? "hero"
            : undefined;
      const id = previous?.id || `asset_${crypto.randomUUID()}`;
      assets.set(key, {
        id,
        key,
        foundationRevision: c.foundationRevision,
        dossierRevision: d.revision,
        campaignId: c.id,
        doctrineRef: doctrineRef(c.doctrine),
        dossierIds: [d.id],
        approachIds: [...d.approachIds],
        audienceIds: [...d.audienceIds],
        action,
        name:
          {
            references: "Master reference contact sheet",
            hero: "Hero editorial composition",
            walkthrough: "Master product walkthrough",
            video: `${LOOM_PROFILES[d.platform].name} video sequence`,
            card: `${LOOM_PROFILES[d.platform].name} ${d.platform === "pinterest" ? "three-Pin set" : "share card"}`,
            carousel: "Instagram five-slide carousel",
            stories: "Instagram Story invitation",
            copy: `${LOOM_PROFILES[d.platform].name} narrative`,
            links: `${LOOM_PROFILES[d.platform].name} attribution links`,
          }[kind] || key,
        chamber:
          kind === "references"
            ? "Pocket"
            : kind === "copy" || kind === "links"
              ? "Scribe"
              : ["video", "card", "carousel", "stories"].includes(kind)
                ? "Darkroom"
                : "Studio",
        dependencies: [],
        platforms: [d.platform],
        specification: retained?.specification || {
          subject:
            kind === "copy"
              ? d.copy
              : kind === "links"
                ? `Configure destination links for ${c.name}, platform ${d.platform}, approaches ${d.approachIds.join(", ")}; preserve existing URL parameters and add campaign / variation IDs.`
                : `${c.name}: ${c.source.intent}`,
          composition:
            kind === "carousel"
              ? "Produce five slides: campaign cover, reference contact sheet, aesthetic specification, product proof, closing invitation."
              : kind === "stories"
                ? "One vertical Story with a concise invitation, proof crop and destination cue."
                : kind === "card" && d.platform === "pinterest"
                  ? "Produce three distinct explanatory Pins: creative problem, reference-to-result example, practical first-use guide. Give each a descriptive title and relevant destination."
                  : kind === "video"
                    ? d.narrative
                    : kind === "copy"
                      ? `Develop the narrative into ${d.formats}. Keep platform text limits under review.`
                      : kind === "links"
                        ? d.distribution
                        : kind === "walkthrough"
                          ? "Record one real first-use journey, including input and result."
                          : `${c.doctrine.visualPromise} Preserve a clear reference-to-result relationship.`,
          hierarchy:
            "One focal subject; concise primary statement; legible supporting proof; closing invitation.",
          dimensions:
            kind === "walkthrough"
              ? "Master 1920 × 1080; keep the key action centered for vertical derivatives"
              : kind === "hero" || kind === "references"
                ? "Master 2400 × 2400; preserve crop room for derivatives"
                : kind === "copy" || kind === "links"
                  ? "Plain text"
                  : kind === "carousel"
                    ? "1080 × 1350 per slide"
                    : kind === "stories"
                      ? "1080 × 1920"
                      : LOOM_PROFILES[d.platform].dimensions,
          duration:
            kind === "walkthrough"
              ? "Record a complete journey; target 30–60 seconds of source footage"
              : kind === "video"
                ? LOOM_PROFILES[d.platform].duration
                : "Static / not applicable",
          typography: c.doctrine.typography,
          palette: c.doctrine.palette,
          motion:
            kind === "video"
              ? "Show the result first, then the steps. Keep overlays clear of interface controls."
              : "None required",
          sonicDirection:
            "Optional; no licensed audio assumed. All meaning must survive muted playback.",
          accessibility:
            "Describe visual proof in alt text; caption speech; check contrast and legibility at phone size.",
        },
        sourceReferences: structuredClone(c.source.references),
        status: retained?.status || "todo",
        outputRef: retained?.outputRef || "",
        ...(masterKey ? { masterAssetId: masterKey } : {}),
      });
    }
  }
  for (const asset of assets.values()) {
    if (asset.masterAssetId) {
      const master = assets.get(asset.masterAssetId);
      asset.masterAssetId = master?.id;
      if (master) asset.dependencies = [master.id];
    } else if (asset.key === "hero" || asset.key === "walkthrough") {
      const source = assets.get("references");
      if (source) asset.dependencies = [source.id];
    }
  }
  return [...assets.values()];
}
export function updateAssetStatus(
  c: LoomCampaign,
  id: string,
  status: LoomAsset["status"],
): LoomCampaign {
  const asset = c.assets.find((a) => a.id === id);
  if (!asset) throw new Error("Asset no longer exists in the active manifest.");
  if (
    status === "complete" &&
    asset.dependencies.some(
      (dep) => c.assets.find((a) => a.id === dep)?.status !== "complete",
    )
  )
    throw new Error("Complete this asset’s dependencies first.");
  const blocked = new Set(status === "complete" ? [] : [id]);
  // Reopening a master reopens every completed downstream derivative.
  for (let changed = true; changed;) {
    changed = false;
    for (const a of c.assets)
      if (
        !blocked.has(a.id) &&
        a.dependencies.some((dep) => blocked.has(dep))
      ) {
        blocked.add(a.id);
        changed = true;
      }
  }
  return reviseCampaign(
    c,
    {
      assets: c.assets.map((a) =>
        a.id === id
          ? { ...a, status }
          : blocked.has(a.id)
            ? { ...a, status: "todo" }
            : a,
      ),
    },
    `Updated production: ${asset.name}`,
  );
}
export function campaignBlockers(c: LoomCampaign): string[] {
  const blockers: string[] = [];
  if (!c.source.thesis.trim()) blockers.push("A source thesis is required.");
  if (!c.doctrine.thesis.trim()) blockers.push("A brand thesis is required.");
  if (!c.platforms.length) blockers.push("Select at least one platform.");
  if (!c.audiences.some((a) => a.selected))
    blockers.push("Select an audience.");
  if (!c.approaches.some((a) => a.status === "approved"))
    blockers.push("Approve a creative approach.");
  for (const platform of c.platforms)
    if (
      !c.dossiers.some(
        (d) =>
          d.platform === platform &&
          d.status === "approved" &&
          dossierIsCurrent(c, d),
      )
    )
      blockers.push(
        `Review and approve the current ${LOOM_PROFILES[platform].name} dossier.`,
      );
  return blockers;
}
export function assetBuildBrief(c: LoomCampaign, a: LoomAsset): string {
  return [
    `THE LOOM / ${c.name}`,
    `Campaign: ${formatCanonicalRef({ entityType: "campaign", id: c.id, version: c.revision })}`,
    `Doctrine: ${a.doctrineRef}`,
    `Asset: ${a.id} · ${a.action} · ${a.name}`,
    `Dossiers: ${a.dossierIds.join(", ")}`,
    `Approaches: ${a.approachIds.join(", ")}`,
    `Audiences: ${a.audienceIds.join(", ")}`,
    `Source thesis: ${c.source.thesis}`,
    `Platforms: ${a.platforms.join(", ")}`,
    ...Object.entries(a.specification).map(
      ([key, value]) => `${key}: ${value}`,
    ),
    `Sources: ${a.sourceReferences.map((r) => `${r.sourceType}:${r.sourceId}@v${r.sourceVersion}; publication permission: ${r.publicationPermission}`).join(", ") || "Acquire and verify provenance before release."}`,
  ].join("\n\n");
}
