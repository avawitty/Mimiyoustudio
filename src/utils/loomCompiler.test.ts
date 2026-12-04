import test from "node:test";
import assert from "node:assert/strict";
import {
  createCampaign,
  createDoctrine,
  compileThesis,
  compileDossier,
  setDossier,
  compileManifest,
  reviseCampaign,
  dossierIsCurrent,
  updateAssetStatus,
  campaignBlockers,
} from "./loomCompiler";
import { parseCanonicalRef } from "./canonicalEntityRef";
import { exportLoomJsonLd } from "./loomExport";
import { DOSSIER_TEXT_FIELDS, parseLoomReasoning } from "./loomReasoning";
import type { LoomCampaign } from "../types/loom";
function source(): LoomCampaign {
  const c = createCampaign("owner", createDoctrine("owner"));
  c.name = "Taste is a language";
  c.source.intent =
    "Introduce Commencer as a way to turn references into creative direction.";
  c.source.entryPoint = "Commencer";
  c.source.thesis = compileThesis(c);
  c.approaches[1].status = "approved";
  return c;
}
function approved(): LoomCampaign {
  let c = source();
  for (const p of c.platforms)
    c = setDossier(c, { ...compileDossier(c, p), status: "approved" });
  return c;
}
test("one source yields four independently structured and traceable platform dossiers", () => {
  const c = approved();
  assert.equal(new Set(c.dossiers.map((d) => d.hook)).size, 4);
  assert.equal(new Set(c.dossiers.map((d) => d.rationale)).size, 4);
  assert.deepEqual(campaignBlockers(c), []);
  assert.ok(
    c.dossiers.every(
      (d) =>
        d.campaignId === c.id &&
        d.doctrineRef.includes("@v1") &&
        d.audienceIds.length &&
        d.approachIds.length,
    ),
  );
});
test("manifest deduplicates masters and links separate video derivatives", () => {
  const c = approved();
  const master = c.assets.filter((a) => a.key === "walkthrough");
  assert.equal(master.length, 1);
  assert.deepEqual(master[0].platforms, ["instagram", "tiktok"]);
  const derivatives = c.assets.filter((a) => a.key.startsWith("video:"));
  assert.equal(derivatives.length, 2);
  assert.ok(
    derivatives.every(
      (d) =>
        d.masterAssetId === master[0].id &&
        d.dependencies.includes(master[0].id),
    ),
  );
  assert.ok(
    c.assets.every(
      (a) =>
        a.action &&
        a.doctrineRef &&
        a.audienceIds.length &&
        Object.values(a.specification).every((v) => v.length > 0),
    ),
  );
});
test("platform regeneration retains source, unrelated approval and completed shared masters", () => {
  let c = approved();
  for (const key of ["references", "walkthrough"])
    c = updateAssetStatus(
      c,
      c.assets.find((a) => a.key === key)!.id,
      "complete",
    );
  const prior = structuredClone(c);
  c = setDossier(c, compileDossier(c, "instagram"));
  assert.deepEqual(c.source, prior.source);
  assert.deepEqual(c.doctrine, prior.doctrine);
  assert.deepEqual(
    c.dossiers.find((d) => d.platform === "tiktok"),
    prior.dossiers.find((d) => d.platform === "tiktok"),
  );
  assert.equal(
    c.assets.find((a) => a.key === "walkthrough")?.status,
    "complete",
  );
  assert.equal(
    c.dossiers.find((d) => d.platform === "instagram")?.status,
    "proposed",
  );
});
test("foundation revision makes old approvals unusable and prevents obsolete assets entering production", () => {
  const c = approved();
  const next = reviseCampaign(
    c,
    { source: { ...c.source, thesis: "A new campaign foundation." } },
    "Revised thesis",
    true,
  );
  assert.ok(
    next.dossiers.every(
      (d) => !dossierIsCurrent(next, d) && d.status === "proposed",
    ),
  );
  assert.deepEqual(compileManifest(next), []);
  assert.equal(campaignBlockers(next).length, 4);
});
test("dependency completion is enforced and reopening masters reopens derivatives", () => {
  let c = approved();
  const refs = c.assets.find((a) => a.key === "references")!,
    master = c.assets.find((a) => a.key === "walkthrough")!,
    video = c.assets.find((a) => a.key === "video:tiktok")!;
  assert.throws(
    () => updateAssetStatus(c, video.id, "complete"),
    /dependencies/,
  );
  c = updateAssetStatus(c, refs.id, "complete");
  c = updateAssetStatus(c, master.id, "complete");
  c = updateAssetStatus(c, video.id, "complete");
  c = updateAssetStatus(c, master.id, "in_progress");
  assert.equal(c.assets.find((a) => a.id === video.id)?.status, "todo");
});
test("unapproved approaches and empty source cannot produce dossiers", () => {
  const c = source();
  c.approaches.forEach((a) => {
    a.status = "rejected";
  });
  assert.throws(() => compileDossier(c, "x"), /approve/);
  c.source.thesis = "";
  assert.throws(() => compileDossier(c, "x"), /thesis/);
});
test("semantic export uses existing canonical grammar and preserves portable campaign data", () => {
  const c = approved(),
    exported = exportLoomJsonLd(c);
  assert.equal(parseCanonicalRef(exported["@id"])?.entityType, "campaign");
  assert.equal(
    parseCanonicalRef(exported.isBasedOn[0]["@id"])?.entityType,
    "brand_doctrine",
  );
  assert.deepEqual(
    JSON.parse(JSON.stringify(exported)).campaignData,
    JSON.parse(JSON.stringify(c)),
  );
  assert.ok(exported.hasPart.every((p) => parseCanonicalRef(p["@id"])));
});
test("reasoning validator strips unknown identity and review fields and rejects malformed proposals", () => {
  const fields = Object.fromEntries(
    DOSSIER_TEXT_FIELDS.map((f) => [f, `Proposed ${f}`]),
  );
  const parsed = parseLoomReasoning(
    JSON.stringify({
      ...fields,
      id: "injected",
      status: "approved",
      campaignId: "other",
    }),
    true,
  );
  assert.deepEqual(parsed, fields);
  assert.throws(() => parseLoomReasoning('{"hook":"Only a hook"}', true));
  assert.throws(() => parseLoomReasoning('{"thesis":"x","approaches":[]}'));
});

test("revising one dossier refreshes its copy but retains shared masters and unrelated production work", () => {
  let c = approved();
  const original = c.dossiers.find((d) => d.platform === "x")!;
  const textAsset = c.assets.find((a) => a.key === "copy:x")!;
  c = updateAssetStatus(c, textAsset.id, "complete");
  const otherCopy = c.assets.find((a) => a.key === "copy:pinterest")!;
  c = updateAssetStatus(c, otherCopy.id, "complete");
  c = setDossier(c, {
    ...original,
    revision: original.revision + 1,
    copy: "An entirely new narrative.",
    status: "proposed",
  });
  c = setDossier(c, {
    ...c.dossiers.find((d) => d.platform === "x")!,
    status: "approved",
  });
  assert.equal(c.assets.find((a) => a.key === "copy:x")?.status, "todo");
  assert.equal(
    c.assets.find((a) => a.key === "copy:x")?.specification.subject,
    "An entirely new narrative.",
  );
  assert.equal(
    c.assets.find((a) => a.key === "copy:pinterest")?.status,
    "complete",
  );
  assert.ok(c.assetArchive?.some((a) => a.id === textAsset.id));
});

test("single-platform regeneration restores completed masters from the asset archive", () => {
  let c = source();
  c.platforms = ["tiktok"];
  c = setDossier(c, { ...compileDossier(c, "tiktok"), status: "approved" });
  for (const key of ["references", "walkthrough"])
    c = updateAssetStatus(
      c,
      c.assets.find((a) => a.key === key)!.id,
      "complete",
    );
  const master = c.assets.find((a) => a.key === "walkthrough")!;
  c = setDossier(c, compileDossier(c, "tiktok"));
  assert.equal(c.assets.length, 0);
  c = setDossier(c, { ...c.dossiers[0], status: "approved" });
  assert.equal(c.assets.find((a) => a.key === "walkthrough")?.id, master.id);
  assert.equal(
    c.assets.find((a) => a.key === "walkthrough")?.status,
    "complete",
  );
});
