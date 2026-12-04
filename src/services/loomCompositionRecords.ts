import type { BrandDoctrine, LoomCampaign, LoomAudience } from "../types/loom";
import type {
  FoundationalIntelligence,
  LoomComposition,
} from "../types/loomComposition";
import type { RecordSaveOptions } from "./durableRecords";
import { workspaceRecords, saveWorkspaceRecord } from "./workspaceRecords";
import {
  getLocalPocket,
  getLocalZines,
  getLocalScryFindings,
  getLocalTreatmentRecipes,
} from "./localArchive";
import {
  foundationalDefaults,
  compositionContext,
} from "../utils/loomFoundationals";
export async function loadCompositionWorkspace(ownerId: string) {
  const [compositions, records, campaigns, doctrines, audiences] =
    await Promise.all([
      workspaceRecords.list<LoomComposition>(ownerId, "loomCompositions"),
      workspaceRecords.list<FoundationalIntelligence>(
        ownerId,
        "loomIntelligence",
      ),
      workspaceRecords.list<LoomCampaign>(ownerId, "campaigns"),
      workspaceRecords.list<BrandDoctrine>(ownerId, "brandDoctrines"),
      workspaceRecords.list<{ id: string; audiences: LoomAudience[] }>(
        ownerId,
        "loomAudiences",
      ),
    ]);
  const changeIds = Object.fromEntries(
    (await workspaceRecords.records(ownerId, "loomCompositions")).map((r) => [
      r.id,
      r.changeId,
    ]),
  );
  const nodes = [
    ...records,
    ...foundationalDefaults(ownerId).filter(
      (n) => !records.some((r) => r.id === n.id),
    ),
  ];
  const library = {
    pocketItems: getLocalPocket(ownerId),
    previousZines: getLocalZines(ownerId),
    scryFindings: getLocalScryFindings(ownerId),
    treatments: getLocalTreatmentRecipes(ownerId),
  };
  return {
    changeIds,
    compositions,
    nodes,
    campaigns,
    doctrines,
    library,
    audiences: audiences[0]?.audiences || [],
    context: compositionContext(
      ownerId,
      nodes,
      campaigns,
      doctrines,
      library,
      audiences[0]?.audiences,
    ),
  };
}
export async function saveComposition(
  ownerId: string,
  composition: LoomComposition,
  options?: RecordSaveOptions,
) {
  if (ownerId !== composition.ownerId)
    throw new Error("Composition ownership mismatch.");
  return saveWorkspaceRecord(ownerId, "loomCompositions", composition, options);
}
