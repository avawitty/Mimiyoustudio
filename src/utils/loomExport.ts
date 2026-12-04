import type { LoomCampaign } from "../types/loom";
import { formatCanonicalRef } from "./canonicalEntityRef";
import { CANONICAL_SITE_IDS } from "./semanticGraph";
import { DOSSIER_TEXT_FIELDS } from "./loomReasoning";
import { LOOM_PROFILES, doctrineRef } from "./loomCompiler";
/** Private portable edition: schema.org terms and Mimi's existing versioned URN grammar. */
export function exportLoomJsonLd(c: LoomCampaign) {
  return {
    "@context": {
      "@version": 1.1,
      "@vocab": "https://schema.org/",
      campaignData: { "@id": "https://schema.org/text", "@type": "@json" },
    },
    "@id": formatCanonicalRef({
      entityType: "campaign",
      id: c.id,
      version: c.revision,
    }),
    "@type": "CreativeWork",
    additionalType: "Campaign build brief",
    name: c.name,
    version: c.revision,
    creativeWorkStatus: c.status,
    dateModified: new Date(c.updatedAt).toISOString(),
    conditionsOfAccess: "Private campaign export; not a public publication.",
    creator: { "@id": CANONICAL_SITE_IDS.application },
    isBasedOn: [
      {
        "@id": doctrineRef(c.doctrine),
        "@type": "CreativeWork",
        name: c.doctrine.name,
        version: c.doctrine.revision,
        text: c.doctrine.thesis,
      },
    ],
    hasPart: [
      ...c.dossiers.map((d) => ({
        "@id": formatCanonicalRef({
          entityType: "platform_dossier",
          id: d.id,
          version: d.revision,
        }),
        "@type": "CreativeWork",
        name: `${LOOM_PROFILES[d.platform].name} dossier`,
        text: d.narrative,
        isBasedOn: { "@id": doctrineRef(c.doctrine) },
      })),
      ...c.assets.map((a) => ({
        "@id": formatCanonicalRef({
          entityType: "campaign_asset",
          id: a.id,
          version: c.revision,
        }),
        "@type": "CreativeWork",
        name: a.name,
        creativeWorkStatus: a.status,
        isBasedOn: a.masterAssetId
          ? {
              "@id": formatCanonicalRef({
                entityType: "campaign_asset",
                id: a.masterAssetId,
                version: c.revision,
              }),
            }
          : {
              "@id": formatCanonicalRef({
                entityType: "campaign",
                id: c.id,
                version: c.revision,
              }),
            },
      })),
    ],
    campaignData: c,
  };
}
export function exportLoomBrief(c: LoomCampaign): string {
  const blocks = [
    `# The Loom — ${c.name}`,
    `Revision ${c.revision} · ${c.status} · Organic`,
    "## Brand Doctrine",
    `${c.doctrine.name} / v${c.doctrine.revision}\n${c.doctrine.thesis}\n${c.doctrine.boundaries}`,
    "## Source Campaign Thesis",
    c.source.thesis,
    "## Audiences",
    ...c.audiences
      .filter((a) => a.selected)
      .map(
        (a) =>
          `${a.name}: ${a.attractionVector}\nFriction: ${a.friction}\nProof: ${a.proofRequirement}\nActivation: ${a.activationEvent}`,
      ),
    "## Creative approaches",
    ...c.approaches.map(
      (a) => `${a.name} [${a.status}]\n${a.angle}\n${a.hook}`,
    ),
  ];
  for (const d of c.dossiers)
    blocks.push(
      `## ${LOOM_PROFILES[d.platform].name} [${d.status}]`,
      `Profile v${d.profileVersion}; verification pending. Origin: ${d.origin}.`,
      ...DOSSIER_TEXT_FIELDS.map((k) => `${k}: ${d[k]}`),
    );
  blocks.push(
    "## Production Manifest",
    ...c.assets.map(
      (a) =>
        `${a.name} · ${a.action} · ${a.status}\nID: ${a.id}\nDependencies: ${a.dependencies.join(", ") || "None"}\nPlatforms: ${a.platforms.join(", ")}\n${Object.entries(
          a.specification,
        )
          .map(([k, v]) => `${k}: ${v}`)
          .join("\n")}`,
    ),
  );
  return blocks.join("\n\n");
}
