import test from "node:test";
import assert from "node:assert/strict";
import {
  createCampaign,
  createDoctrine,
  compileThesis,
  compileDossier,
  setDossier,
  reviseCampaign,
} from "./loomCompiler";
import {
  foundationalDefaults,
  compositionContext,
  intelligenceRef,
  specificationRef,
} from "./loomFoundationals";
import {
  createComposition,
  fromFramework,
  fromProductionSpecification,
  compileSourceElements,
  compileCompositionBindings,
  renderCompositionEdition,
  approveCompositionEdition,
  editionReviewReasons,
  binding,
  changeElement,
  applyGeneratedCopy,
  fromExistingEdition,
} from "./loomCompositionCompiler";
import {
  compositionEditionSvg,
  exportCompositionJsonLd,
} from "./loomCompositionExport";
import type {
  LoomComposition,
  CompositionContext,
} from "../types/loomComposition";
function independent() {
  const nodes = foundationalDefaults("owner");
  let c = fromFramework(
    "owner",
    nodes.find((n) => n.framework === "standup")!,
  );
  c.name = "Weekly product stand-up";
  c.intent.brief = "Review source evidence.";
  c.sourceBoard = [
    {
      id: "progress",
      kind: "note",
      name: "Progress",
      text: "Composition prototype completed.",
      origin: "user_declared",
      revision: 1,
    },
    {
      id: "next",
      kind: "note",
      name: "Next actions",
      text: "Test the export packet.",
      origin: "user_declared",
      revision: 1,
    },
    {
      id: "blockers",
      kind: "dataset",
      name: "Blockers",
      text: "Signed-in integration not verified.",
      origin: "user_declared",
      revision: 1,
    },
  ];
  c = compileSourceElements(c);
  return { c, context: compositionContext("owner", nodes, [], [], {}) };
}
function campaign() {
  let c = createCampaign("owner", createDoctrine("owner"));
  c.name = "Taste is a language";
  c.source.intent =
    "Introduce Commencer through a visible first-use demonstration.";
  c.source.thesis = compileThesis(c);
  c.approaches[0].status = "approved";
  for (const platform of c.platforms)
    c = setDossier(c, { ...compileDossier(c, platform), status: "approved" });
  return c;
}
function rendered() {
  const { c, context } = independent();
  const edition = renderCompositionEdition(c, context, c.targets[0].id);
  c.editions.push(edition);
  return { c, context, edition };
}
test("operational Source Board produces semantic packet and edition-specific paginated geometry", () => {
  const { c, context, edition } = rendered();
  assert.equal(c.origin.kind, "operationalFramework");
  assert.ok(
    c.elements.some((e) =>
      e.content.includes("Composition prototype completed."),
    ),
  );
  assert.ok(c.elements.every((e) => !("x" in e) && !("y" in e)));
  assert.ok(
    edition.layers.every(
      (l) => Number.isFinite(l.x) && Number.isFinite(l.y) && l.width > 0,
    ),
  );
  assert.equal(edition.status, "proposed");
  assert.ok(edition.pages >= 1);
  assert.equal(compileCompositionBindings(c, context).blockers.length, 0);
});
test("approved manifest task binds original doctrine, scoped audiences, dossier and specification", () => {
  const source = campaign(),
    asset = source.assets.find((a) => a.key === "carousel:instagram")!;
  const c = fromProductionSpecification(source, asset);
  const context = compositionContext(
    "owner",
    foundationalDefaults("owner"),
    [source],
    [],
    {},
  );
  assert.equal(c.origin.ref, specificationRef(asset));
  assert.equal(c.targets[0].width, 1080);
  assert.equal(c.targets[0].height, 1350);
  assert.ok(
    c.bindings.some((b) => b.kind === "dossier" && b.targetIds.length === 1),
  );
  assert.equal(compileCompositionBindings(c, context).blockers.length, 0);
  assert.ok(c.elements.find((e) => e.role === "title")?.locked);
});
test("unapproved production requirements and wrong-owner frameworks cannot instantiate execution", () => {
  const source = campaign(),
    asset = source.assets.find((a) => a.key === "card:x")!;
  source.dossiers.forEach((d) => {
    d.status = "rejected";
  });
  assert.throws(() => fromProductionSpecification(source, asset), /approved/);
  assert.throws(
    () =>
      fromFramework(
        "foreign",
        foundationalDefaults("owner").find((n) => n.framework === "report")!,
      ),
    /account/,
  );
});
test("revised X dossier invalidates only X-target editions and preserves other output approval", () => {
  const source = campaign(),
    asset = source.assets.find((a) => a.key === "carousel:instagram")!,
    c = fromProductionSpecification(source, asset);
  c.targets = source.platforms.map((name) => ({
    id: `target-${name}`,
    name,
    width: 1080,
    height: 1350,
    revision: 1,
  }));
  c.bindings = c.bindings.filter((b) => b.kind !== "dossier");
  for (const d of source.dossiers)
    c.bindings.push(
      binding(
        `urn:mimi:edition:platform_dossier:${d.id}@v${d.revision}`,
        "dossier",
        "contextual",
        [`target-${d.platform}`],
      ),
    );
  let ctx = compositionContext(
    "owner",
    foundationalDefaults("owner"),
    [source],
    [],
    {},
  );
  const x = renderCompositionEdition(
      c,
      ctx,
      c.targets.find((t) => t.name === "x")!.id,
    ),
    ig = renderCompositionEdition(
      c,
      ctx,
      c.targets.find((t) => t.name === "instagram")!.id,
    );
  c.editions = [x, ig];
  const xd = source.dossiers.find((d) => d.platform === "x")!;
  xd.revision++;
  xd.copy = "A revised platform narrative.";
  ctx = compositionContext(
    "owner",
    foundationalDefaults("owner"),
    [source],
    [],
    {},
  );
  assert.ok(editionReviewReasons(c, x, ctx).length);
  assert.deepEqual(editionReviewReasons(c, ig, ctx), []);
});
test("foundation edits mark affected compositions and approved editions for review", () => {
  const source = campaign(),
    c = fromProductionSpecification(
      source,
      source.assets.find((a) => a.key === "hero")!,
    );
  const context = compositionContext(
    "owner",
    foundationalDefaults("owner"),
    [source],
    [],
    {},
  );
  const e = renderCompositionEdition(c, context, c.targets[0].id);
  c.editions = [e];
  const approved = approveCompositionEdition(c, e.id, context);
  const changed = reviseCampaign(
    source,
    {
      doctrine: { ...source.doctrine, revision: source.doctrine.revision + 1 },
    },
    "Changed doctrine",
    true,
  );
  const nextContext = compositionContext(
    "owner",
    foundationalDefaults("owner"),
    [changed],
    [],
    {},
  );
  assert.ok(editionReviewReasons(approved, e, nextContext).length);
  assert.throws(() => approveCompositionEdition(approved, e.id, nextContext));
});
test("registry keeps contextual dossiers out of persistent intelligence and rejects scope forgery", () => {
  const source = campaign(),
    ctx = compositionContext(
      "owner",
      foundationalDefaults("owner"),
      [source],
      [],
      {},
    );
  assert.ok(
    ctx.intelligence
      .filter((n) => n.kind === "dossier")
      .every((n) => n.scope === "contextual"),
  );
  const c = createComposition("owner");
  const d = ctx.intelligence.find((n) => n.kind === "dossier")!;
  c.bindings.push(binding(d.ref, d.kind, "persistent"));
  assert.ok(compileCompositionBindings(c, ctx).blockers.length);
  const foreign = { ...ctx, ownerId: "foreign" };
  assert.ok(
    compileCompositionBindings(c, foreign).blockers.some((x) =>
      /ownership/.test(x),
    ),
  );
});
test("layout variation preserves content and aesthetic; aesthetic variation preserves geometry", () => {
  const { c, context, edition } = rendered();
  const before = structuredClone(c.elements);
  const layout = renderCompositionEdition(
    c,
    context,
    c.targets[0].id,
    "layout",
    edition,
  );
  const aesthetic = renderCompositionEdition(
    c,
    context,
    c.targets[0].id,
    "aesthetic",
    edition,
  );
  assert.deepEqual(c.elements, before);
  assert.equal(layout.foreground, edition.foreground);
  assert.deepEqual(aesthetic.layers, edition.layers);
  assert.equal(layout.status, "proposed");
  assert.equal(aesthetic.parentEditionId, edition.id);
});
test("selective copy accepts only unlocked selected text and never changes source or identifiers", () => {
  const { c } = independent();
  const id = c.elements.find((e) => e.role === "body")!.id;
  c.elements[0].locked = true;
  const before = structuredClone(c);
  assert.throws(
    () =>
      applyGeneratedCopy(
        c,
        JSON.stringify({
          elements: [{ id: c.elements[0].id, content: "Replace invariant" }],
        }),
        [c.elements[0].id],
      ),
    /invariant/,
  );
  assert.throws(
    () =>
      applyGeneratedCopy(
        c,
        JSON.stringify({ elements: [{ id: "foreign", content: "bad" }] }),
        [id],
      ),
    /Invalid/,
  );
  const next = applyGeneratedCopy(
    c,
    JSON.stringify({
      elements: [{ id, content: "Revised copy", ownerId: "foreign" }],
    }),
    [id],
  );
  assert.equal(next.ownerId, "owner");
  assert.deepEqual(next.sourceBoard, before.sourceBoard);
  assert.equal(next.elements.find((e) => e.id === id)?.content, "Revised copy");
});
test("hard constraints and malformed spatial specifications stop rendering", () => {
  const { c, context } = independent();
  c.constraints = [
    { id: "lock", kind: "preserve_text", value: "Missing invariant" },
  ];
  assert.throws(
    () => renderCompositionEdition(c, context, c.targets[0].id),
    /Required text/,
  );
  c.constraints = [{ id: "bad", kind: "max_elements", value: "NaN" }];
  assert.throws(
    () => renderCompositionEdition(c, context, c.targets[0].id),
    /integer/,
  );
  c.constraints = [];
  c.targets[0].width = Infinity;
  assert.throws(
    () => renderCompositionEdition(c, context, c.targets[0].id),
    /output/,
  );
});
test("relationship cycles and unavailable image references fail without producing an edition", () => {
  const { c, context } = independent();
  const [a, b] = c.elements;
  c.compositionField.relationships = [
    { from: a.id, to: b.id, kind: "sequence" },
    { from: b.id, to: a.id, kind: "sequence" },
  ];
  assert.throws(
    () => renderCompositionEdition(c, context, c.targets[0].id),
    /cycle/,
  );
  c.compositionField.relationships = [];
  c.elements.push({
    id: "image",
    role: "image",
    content: "Required proof",
    sourceIds: [],
    locked: false,
    revision: 1,
  });
  assert.throws(
    () => renderCompositionEdition(c, context, c.targets[0].id),
    /authorized/,
  );
  assert.equal(c.editions.length, 0);
});
test("long packets paginate complete source text without truncating or overflowing their artboards", () => {
  const { c, context } = independent();
  c.elements = [
    {
      id: "long",
      role: "body",
      content: "evidence ".repeat(5000),
      sourceIds: [],
      locked: false,
      revision: 1,
    },
  ];
  const e = renderCompositionEdition(c, context, c.targets[0].id);
  assert.ok(e.pages > 1);
  assert.equal(
    e.layers
      .map((l) => l.content)
      .join(" ")
      .replace(/\s+/g, " ")
      .trim(),
    c.elements[0].content.trim(),
  );
  assert.ok(e.layers.every((l) => l.y + l.height <= e.height));
});
test("private semantic export is lossless and SVG escapes text and provenance", () => {
  const { c, edition } = rendered();
  c.name = "<script>alert(1)</script>";
  edition.layers[0].content = "<script>alert(1)</script>";
  const svg = compositionEditionSvg(c, edition);
  assert.ok(!svg.includes("<script>"));
  assert.ok(svg.includes("&lt;script&gt;"));
  assert.deepEqual(
    JSON.parse(JSON.stringify(exportCompositionJsonLd(c))).compositionData,
    JSON.parse(JSON.stringify(c)),
  );
  const re = fromExistingEdition(c, edition);
  assert.equal(re.origin.kind, "existingEdition");
  assert.notEqual(re.id, c.id);
  assert.equal(re.editions.length, 0);
  assert.deepEqual(re.elements, c.elements);
});
test("editing unused sources leaves current editions intact; used source revisions invalidate them", () => {
  const { c, context, edition } = rendered();
  c.sourceBoard.push({
    id: "unused",
    kind: "note",
    name: "Extra",
    text: "Unused",
    origin: "user_declared",
    revision: 1,
  });
  assert.deepEqual(editionReviewReasons(c, edition, context), []);
  c.sourceBoard[0].revision++;
  assert.ok(
    editionReviewReasons(c, edition, context).some((x) =>
      /source changed/.test(x),
    ),
  );
});

test("recomposing a historical edition uses its frozen semantics, sources and field instead of later working edits", () => {
  const { c, context, edition } = rendered();
  const original = structuredClone(c.elements);
  c.elements[1].content = "Later semantic revision";
  c.sourceBoard[0].text = "Later source";
  c.compositionField.freedom = "strict";
  const next = fromExistingEdition(c, edition);
  assert.deepEqual(next.elements, original);
  assert.notEqual(next.sourceBoard[0].text, "Later source");
  assert.equal(next.compositionField.freedom, "adaptive");
  assert.equal(next.targets.length, 1);
});
