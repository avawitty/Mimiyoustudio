import type {
  FoundationalIntelligence,
  ResolvedIntelligence,
  CompositionContext,
} from "../types/loomComposition";
import type {
  LoomCampaign,
  BrandDoctrine,
  LoomAudience,
  LoomAsset,
} from "../types/loom";
import { formatCanonicalRef } from "./canonicalEntityRef";
import { doctrineRef, dossierIsCurrent } from "./loomCompiler";
const ref = (
  entityType: "platform_dossier" | "campaign_asset" | "audience_segment",
  id: string,
  version: number | string,
) => formatCanonicalRef({ entityType, id, version });
export const intelligenceRef = (node: FoundationalIntelligence) =>
  formatCanonicalRef({
    entityType: "loom_intelligence",
    id: node.id,
    version: node.revision,
  });
export function specificationRef(a: LoomAsset): string {
  let fingerprint = 2166136261;
  for (const ch of JSON.stringify(a.specification))
    fingerprint = Math.imul(fingerprint ^ ch.charCodeAt(0), 16777619);
  return ref(
    "campaign_asset",
    a.id,
    `${a.foundationRevision}.${a.key.includes(":") ? a.dossierRevision || 0 : 0}.${(fingerprint >>> 0).toString(16)}`,
  );
}
export function foundationalDefaults(
  ownerId: string,
): FoundationalIntelligence[] {
  const base = {
    ownerId,
    revision: 1,
    scope: "persistent" as const,
    status: "approved" as const,
    constraints: [],
    variables: {},
    updatedAt: 0,
  };
  return [
    ...(
      ["architectural", "interwoven", "generative", "associative"] as const
    ).map((grammar) => ({
      ...base,
      id: `loom_grammar_${grammar}`,
      kind: "grammar" as const,
      name: `${grammar[0].toUpperCase()}${grammar.slice(1)} grammar`,
      grammar,
      directives: [
        {
          architectural:
            "Prefer ordered hierarchy, proportion and a legible grid.",
          interwoven:
            "Emphasize dependencies and convergence between related elements.",
          generative:
            "Explore families, repetition and controlled permutations.",
          associative:
            "Use juxtaposition and conceptual proximity with a clear reading path.",
        }[grammar],
      ],
    })),
    ...(["standup", "report"] as const).map((framework) => ({
      ...base,
      id: `loom_framework_${framework}`,
      kind: "operational" as const,
      name: framework === "standup" ? "Stand-up packet" : "Project report",
      framework,
      directives: [
        framework === "standup"
          ? "Organize declared evidence into Progress, Next actions and Blockers. Mark missing information explicitly."
          : "Organize declared evidence into Summary, Evidence and Decisions. Do not invent metrics or outcomes.",
      ],
    })),
  ];
}
export function doctrineIntelligence(d: BrandDoctrine): ResolvedIntelligence {
  return {
    ref: doctrineRef(d),
    kind: "identity",
    scope: "persistent",
    name: `${d.name} doctrine`,
    status: "approved",
    directives: [
      d.thesis,
      d.contentPhilosophy,
      d.editorialPhilosophy,
      d.boundaries,
    ],
    constraints: [],
    variables: { typography: d.typography, palette: d.palette },
  };
}
function audienceVersion(a: LoomAudience): string {
  let version = 2166136261;
  for (const ch of JSON.stringify(a))
    version = Math.imul(version ^ ch.charCodeAt(0), 16777619);
  return `snapshot-${(version >>> 0).toString(16)}`;
}
export function audienceIntelligence(a: LoomAudience): ResolvedIntelligence {
  return {
    ref: ref("audience_segment", a.id, audienceVersion(a)),
    kind: "audience",
    scope: "persistent",
    name: a.name,
    status: "approved",
    directives: [
      a.attractionVector,
      a.friction,
      a.proofRequirement,
      a.activationEvent,
    ],
    constraints: [],
    variables: {},
  };
}
export function compositionContext(
  ownerId: string,
  nodes: FoundationalIntelligence[],
  campaigns: LoomCampaign[],
  doctrines: BrandDoctrine[],
  library: CompositionContext["library"],
  audiences: LoomAudience[] = [],
): CompositionContext {
  const intelligence: ResolvedIntelligence[] = nodes
    .filter((n) => n.ownerId === ownerId)
    .map((n) => ({ ...n, ref: intelligenceRef(n) }));
  doctrines
    .filter((d) => d.ownerId === ownerId)
    .forEach((d) => intelligence.push(doctrineIntelligence(d)));
  audiences.forEach((a) => intelligence.push(audienceIntelligence(a)));
  for (const c of campaigns.filter((c) => c.ownerId === ownerId)) {
    // Campaign-scoped snapshots deliberately remain contextual: never promote a dossier to a universal rule.
    intelligence.push(doctrineIntelligence(c.doctrine));
    c.audiences
      .filter((a) => a.selected)
      .forEach((a) =>
        intelligence.push({
          ...audienceIntelligence(a),
          ref: `${ref("audience_segment", `${c.id}.${a.id}`, c.foundationRevision)}`,
          scope: "contextual",
        }),
      );
    if (c.personalTailor)
      intelligence.push({
        ref: c.personalTailor.sourceRef,
        kind: "aesthetic",
        scope: "contextual",
        name: `${c.name} / Personal Tailor`,
        status: "approved",
        directives: [c.personalTailor.direction],
        constraints: [],
        variables: {},
      });
    for (const d of c.dossiers)
      intelligence.push({
        ref: ref("platform_dossier", d.id, d.revision),
        kind: "dossier",
        scope: "contextual",
        name: `${c.name} / ${d.platform}`,
        status: dossierIsCurrent(c, d) ? d.status : "rejected",
        directives: [
          d.audienceHypothesis,
          d.rationale,
          d.narrative,
          d.copy,
          d.distribution,
          d.evaluation,
        ],
        constraints: [],
        variables: {},
      });
    for (const a of c.assets)
      intelligence.push({
        ref: specificationRef(a),
        kind: "specification",
        scope: "contextual",
        name: a.name,
        status: c.dossiers.some(
          (d) =>
            a.dossierIds.includes(d.id) &&
            d.status === "approved" &&
            dossierIsCurrent(c, d),
        )
          ? "approved"
          : "rejected",
        directives: Object.entries(a.specification).map(
          ([k, v]) => `${k}: ${v}`,
        ),
        constraints: [],
        variables: {
          palette: a.specification.palette,
          typography: a.specification.typography,
        },
      });
  }
  const unique = new Map<string, ResolvedIntelligence>();
  intelligence.forEach((n) => {
    if (!unique.has(`${n.ref}:${n.scope}`))
      unique.set(`${n.ref}:${n.scope}`, n);
  });
  return { ownerId, intelligence: [...unique.values()], library };
}
