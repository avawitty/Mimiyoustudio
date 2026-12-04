import type {
  CompositionContext,
  CompositionEdition,
  LoomComposition,
} from "../types/loomComposition";
import type { LoomCampaign } from "../types/loom";
import { workspaceRecords, saveWorkspaceRecord } from "./workspaceRecords";
import {
  editionRef,
  editionReviewReasons,
} from "../utils/loomCompositionCompiler";
import { specificationRef } from "../utils/loomFoundationals";
import {
  formatCanonicalRef,
  parseCanonicalRef,
} from "../utils/canonicalEntityRef";
import {
  reviseCampaign,
  updateAssetStatus,
  dossierIsCurrent,
} from "../utils/loomCompiler";
export async function attachApprovedComposition(
  c: LoomComposition,
  e: CompositionEdition,
  context: CompositionContext,
) {
  if (e.status !== "approved" || editionReviewReasons(c, e, context).length)
    throw new Error(
      "Review and approve the current artifact before attaching it.",
    );
  if (c.origin.kind !== "productionSpecification")
    throw new Error("This composition has no originating manifest task.");
  const campaign = (
    await workspaceRecords.list<LoomCampaign>(c.ownerId, "campaigns")
  ).find((item) => item.id === c.origin.campaignId);
  const asset = campaign?.assets.find((a) => a.id === c.origin.assetId);
  if (!campaign || !asset)
    throw new Error(
      "The originating task is no longer in the active manifest.",
    );
  if (!e.bindingRefs.includes(specificationRef(asset)))
    throw new Error(
      "The production specification changed. Rebind and review before attachment.",
    );
  const dossierRefs = e.bindingRefs.filter(
    (ref) => parseCanonicalRef(ref)?.entityType === "platform_dossier",
  );
  if (
    !dossierRefs.length ||
    dossierRefs.some((ref) => {
      const parsed = parseCanonicalRef(ref);
      const dossier = campaign.dossiers.find(
        (d) => d.id === parsed?.id && asset.dossierIds.includes(d.id),
      );
      return (
        !dossier ||
        !dossierIsCurrent(campaign, dossier) ||
        dossier.status !== "approved" ||
        ref !==
          formatCanonicalRef({
            entityType: "platform_dossier",
            id: dossier.id,
            version: dossier.revision,
          })
      );
    })
  )
    throw new Error(
      "Campaign direction changed. Refresh and review before attachment.",
    );
  const progressed = updateAssetStatus(campaign, asset.id, "complete");
  return saveWorkspaceRecord(
    c.ownerId,
    "campaigns",
    reviseCampaign(
      progressed,
      {
        assets: progressed.assets.map((a) =>
          a.id === asset.id ? { ...a, outputRef: editionRef(e) } : a,
        ),
      },
      "Attached an approved Composition edition",
    ),
  );
}
