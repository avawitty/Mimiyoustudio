import type { LoomAsset, LoomCampaign } from "../types/loom";
import type {
  LoomComposition,
  CompositionContext,
  CompiledCompositionBindings,
  CompositionEdition,
  IntelligenceBinding,
  SemanticElement,
  CompositionSource,
  FoundationalIntelligence,
  CompositionLayer,
} from "../types/loomComposition";
import { compileUniversalReferences } from "./universalReferenceCompiler";
import { parseCanonicalRef, formatCanonicalRef } from "./canonicalEntityRef";
import { doctrineRef, dossierIsCurrent } from "./loomCompiler";
import { intelligenceRef, specificationRef } from "./loomFoundationals";

const uid = (prefix: string) => `${prefix}_${crypto.randomUUID()}`;
export const compositionRef = (c: LoomComposition) =>
  formatCanonicalRef({
    entityType: "loom_composition",
    id: c.id,
    version: c.revision,
  });
export const editionRef = (e: CompositionEdition) =>
  formatCanonicalRef({
    entityType: "loom_edition",
    id: e.id,
    version: e.revision,
  });
export function binding(
  ref: string,
  kind: IntelligenceBinding["kind"],
  scope: IntelligenceBinding["scope"],
  targetIds: string[] = [],
): IntelligenceBinding {
  return { id: uid("binding"), ref, kind, scope, targetIds };
}
export function createComposition(
  ownerId: string,
  artifactType: LoomComposition["intent"]["artifactType"] = "visual_asset",
): LoomComposition {
  const now = Date.now(),
    grammarRef = formatCanonicalRef({
      entityType: "loom_intelligence",
      id: "loom_grammar_architectural",
      version: 1,
    });
  const packet = artifactType === "report" || artifactType === "standup";
  return {
    id: uid("composition"),
    ownerId,
    revision: 1,
    name: "",
    createdAt: now,
    updatedAt: now,
    origin: { kind: "independent" },
    intent: { purpose: "", brief: "", artifactType, audience: "" },
    sourceBoard: [],
    bindings: [binding(grammarRef, "grammar", "persistent")],
    constraints: [],
    elements: [],
    targets: [
      {
        id: uid("target"),
        name: packet ? "A4 packet" : "Portrait asset",
        width: packet ? 794 : 1080,
        height: packet ? 1123 : 1350,
        revision: 1,
      },
    ],
    compositionField: {
      grammarRef,
      freedom: "adaptive",
      relationships: [],
      invariants: [],
      variables: {},
      revision: 1,
    },
    editions: [],
    provenance: [],
  };
}
export function reviseComposition(
  c: LoomComposition,
  patch: Partial<LoomComposition>,
  action: string,
): LoomComposition {
  return {
    ...c,
    ...patch,
    id: c.id,
    ownerId: c.ownerId,
    revision: c.revision + 1,
    updatedAt: Date.now(),
    provenance: [
      ...c.provenance,
      {
        at: Date.now(),
        action,
        refs: c.bindings.map((b) => b.ref),
        revision: c.revision,
      },
    ],
  };
}
export function fromProductionSpecification(
  campaign: LoomCampaign,
  asset: LoomAsset,
): LoomComposition {
  const dossiers = campaign.dossiers.filter(
    (d) =>
      asset.dossierIds.includes(d.id) &&
      d.status === "approved" &&
      dossierIsCurrent(campaign, d),
  );
  if (
    !dossiers.length ||
    asset.foundationRevision !== campaign.foundationRevision
  )
    throw new Error(
      "Compose requires an approved, current production specification.",
    );
  if (asset.key.startsWith("video:"))
    throw new Error(
      "Video production remains in Studio or Darkroom. Compose supports static visual editions and packets.",
    );
  if (
    asset.action === "Capture" ||
    asset.action === "Configure" ||
    asset.action === "Acquire"
  )
    throw new Error(
      "This task requires acquisition, capture or configuration. Use its existing production handoff.",
    );
  let c = createComposition(campaign.ownerId);
  c.name = asset.name;
  c.origin = {
    kind: "productionSpecification",
    ref: specificationRef(asset),
    campaignId: campaign.id,
    assetId: asset.id,
  };
  c.intent = {
    purpose: asset.name,
    brief: `${campaign.source.thesis}\n\n${asset.specification.subject}\n${asset.specification.composition}`,
    artifactType: "visual_asset",
    audience: campaign.audiences
      .filter((a) => asset.audienceIds.includes(a.id))
      .map((a) => a.name)
      .join(", "),
  };
  const targets: LoomComposition["targets"] = asset.platforms.map(
    (platform) => {
      const dims =
        platform === "x"
          ? [1600, 900]
          : platform === "pinterest"
            ? [1000, 1500]
            : platform === "tiktok" ||
                asset.key.startsWith("stories:") ||
                asset.key.startsWith("video:")
              ? [1080, 1920]
              : [1080, 1350];
      return {
        id: uid("target"),
        name: platform,
        width: dims[0],
        height: dims[1],
        revision: 1,
      };
    },
  );
  const specifiedDimensions = asset.specification.dimensions.match(
    /(\d{3,4})\s*[×x]\s*(\d{3,4})/i,
  );
  if (!asset.key.includes(":") && specifiedDimensions) {
    targets.splice(0, targets.length, {
      id: uid("target"),
      name: "Shared master",
      width: Number(specifiedDimensions[1]),
      height: Number(specifiedDimensions[2]),
      revision: 1,
    });
  } else if (specifiedDimensions) {
    targets.forEach((t) => {
      t.width = Number(specifiedDimensions[1]);
      t.height = Number(specifiedDimensions[2]);
    });
  }
  c.targets = targets;
  c.bindings.push(
    binding(doctrineRef(campaign.doctrine), "identity", "persistent"),
    binding(specificationRef(asset), "specification", "contextual"),
  );
  for (const d of dossiers)
    c.bindings.push(
      binding(
        formatCanonicalRef({
          entityType: "platform_dossier",
          id: d.id,
          version: d.revision,
        }),
        "dossier",
        "contextual",
        targets.filter((t) => t.name === d.platform).map((t) => t.id),
      ),
    );
  for (const a of campaign.audiences.filter((a) =>
    asset.audienceIds.includes(a.id),
  ))
    c.bindings.push(
      binding(
        formatCanonicalRef({
          entityType: "audience_segment",
          id: `${campaign.id}.${a.id}`,
          version: campaign.foundationRevision,
        }),
        "audience",
        "contextual",
      ),
    );
  if (campaign.personalTailor)
    c.bindings.push(
      binding(campaign.personalTailor.sourceRef, "aesthetic", "contextual"),
    );
  if (campaign.personalTailor)
    c.sourceBoard.push({
      id: uid("source"),
      kind: "note",
      name: "Personal Tailor conditioning",
      text: campaign.personalTailor.direction,
      origin: "user_declared",
      revision: 1,
    });
  for (const reference of asset.sourceReferences)
    c.sourceBoard.push({
      id: uid("source"),
      kind: "reference",
      name: reference.displayLabel || reference.sourceId,
      text: "",
      reference: structuredClone(reference),
      origin: "concordance",
      revision: 1,
    });
  c.elements = [
    {
      id: uid("element"),
      role: "title",
      content: campaign.name,
      sourceIds: [],
      locked: true,
      revision: 1,
    },
    {
      id: uid("element"),
      role: "body",
      content: dossiers[0].copy,
      sourceIds: [],
      locked: false,
      revision: 1,
    },
    {
      id: uid("element"),
      role: "caption",
      content:
        campaign.doctrine.proposition ||
        `Begin with ${campaign.source.entryPoint || campaign.doctrine.name}.`,
      sourceIds: [],
      locked: false,
      revision: 1,
    },
  ];
  c.provenance.push({
    at: Date.now(),
    action: "Instantiated approved production specification",
    refs: [specificationRef(asset), ...c.bindings.map((b) => b.ref)],
    revision: 1,
  });
  return c;
}
export function fromFramework(
  ownerId: string,
  framework: FoundationalIntelligence,
): LoomComposition {
  if (
    framework.ownerId !== ownerId ||
    framework.kind !== "operational" ||
    !framework.framework ||
    framework.status !== "approved"
  )
    throw new Error(
      "Select an approved operational framework from this account.",
    );
  const c = createComposition(ownerId, framework.framework);
  c.name = framework.name;
  c.origin = { kind: "operationalFramework", ref: intelligenceRef(framework) };
  c.bindings.push(
    binding(intelligenceRef(framework), "operational", "persistent"),
  );
  return c;
}
export function fromExistingEdition(
  c: LoomComposition,
  edition: CompositionEdition,
): LoomComposition {
  if (!c.editions.some((e) => e.id === edition.id))
    throw new Error("The edition is not part of this composition.");
  const next = structuredClone(c);
  next.id = uid("composition");
  const originalIntent = JSON.parse(edition.intentSnapshot) as {
    name: string;
    intent: LoomComposition["intent"];
  };
  next.name = `${originalIntent.name} — recomposed`;
  next.intent = structuredClone(originalIntent.intent);
  next.elements = structuredClone(edition.semanticSnapshot);
  next.sourceBoard = structuredClone(edition.sourceSnapshot);
  next.compositionField = structuredClone(edition.fieldSnapshot);
  next.bindings = edition.resolvedIntelligence.map((n) =>
    binding(n.ref, n.kind, n.scope),
  );
  next.targets = [
    {
      id: uid("target"),
      name: "Recomposed output",
      width: edition.width,
      height: edition.height,
      revision: 1,
    },
  ];
  next.revision = 1;
  next.createdAt = next.updatedAt = Date.now();
  next.editions = [];
  next.origin = { kind: "existingEdition", ref: editionRef(edition) };
  next.provenance = [
    {
      at: Date.now(),
      action: "Recomposed an existing edition",
      refs: [compositionRef(c), editionRef(edition)],
      revision: 1,
    },
  ];
  return next;
}
export function compileCompositionBindings(
  c: LoomComposition,
  context: CompositionContext,
  targetId?: string,
): CompiledCompositionBindings {
  const blockers: string[] = [],
    warnings: string[] = [],
    resolved: CompiledCompositionBindings["resolved"] = [];
  if (c.ownerId !== context.ownerId)
    blockers.push("Composition ownership does not match this account.");
  for (const b of c.bindings.filter(
    (b) => !targetId || !b.targetIds.length || b.targetIds.includes(targetId),
  )) {
    const node = context.intelligence.find(
      (n) => n.ref === b.ref && n.scope === b.scope && n.kind === b.kind,
    );
    if (!node) {
      blockers.push(
        `Binding unavailable or revised: ${b.ref}. Rebind explicitly.`,
      );
      continue;
    }
    const bound = parseCanonicalRef(b.ref);
    if (
      bound &&
      context.intelligence.some((candidate) => {
        const parsed = parseCanonicalRef(candidate.ref);
        return (
          candidate.scope === b.scope &&
          candidate.kind === b.kind &&
          parsed?.baseRef === bound.baseRef &&
          Number(parsed.version) > Number(bound.version)
        );
      })
    )
      blockers.push(`Intelligence revised: ${node.name}. Rebind explicitly.`);
    if (node.kind !== b.kind || node.scope !== b.scope) {
      blockers.push(`Binding scope/type mismatch: ${node.name}`);
      continue;
    }
    if (node.status !== "approved")
      blockers.push(
        `Review intelligence before artifact approval: ${node.name}`,
      );
    resolved.push(node);
  }
  const refs = c.sourceBoard
    .filter((s) => s.kind === "reference" && s.reference)
    .map((s) => s.reference!);
  const concordance = compileUniversalReferences({
    references: refs,
    library: context.library,
  });
  blockers.push(...concordance.missingReferences.map((r) => r.reason));
  if (refs.some((r) => !r.publicationPermission))
    warnings.push(
      "Selected references include private or unlicensed material. Exports remain private; public reuse requires separate permission.",
    );
  const constraints = [
    ...resolved.flatMap((n) =>
      n.constraints.map((k) => ({ ...k, originRef: n.ref })),
    ),
    ...c.constraints,
  ];
  const variables: Record<string, string> = {};
  for (const node of resolved)
    for (const [key, value] of Object.entries(node.variables)) {
      if (
        variables[key] &&
        variables[key] !== value &&
        (key === "palette" || key === "typography")
      )
        blockers.push(
          `Conflicting ${key} bindings. Resolve the conflict before rendering.`,
        );
      variables[key] = value;
    }
  Object.assign(variables, c.compositionField.variables);
  const palettes = [
    ...new Set(
      constraints.filter((k) => k.kind === "palette").map((k) => k.value),
    ),
  ];
  if (palettes.length > 1) blockers.push("Conflicting required palettes.");
  if (palettes[0]) variables.palette = palettes[0];
  for (const k of constraints) {
    if (
      k.kind === "max_elements" &&
      (!Number.isInteger(Number(k.value)) ||
        Number(k.value) < 1 ||
        Number(k.value) > 1000)
    )
      blockers.push("Maximum element count must be an integer from 1 to 1000.");
    if (
      k.kind === "palette" &&
      !/^(#[0-9a-f]{6})([ ,]+#[0-9a-f]{6})*$/i.test(k.value)
    )
      blockers.push("A required palette must contain six-digit hex colors.");
    if (
      k.kind === "required_role" &&
      !["title", "body", "image", "caption", "metric"].includes(k.value)
    )
      blockers.push("Unknown required semantic role.");
    if (
      k.kind === "preserve_text" &&
      !c.elements.some(
        (e) => (!k.elementId || k.elementId === e.id) && e.content === k.value,
      )
    )
      blockers.push(`Required text was changed or removed: ${k.value}`);
    if (k.kind === "max_elements" && c.elements.length > Number(k.value))
      blockers.push(`At most ${k.value} elements are permitted.`);
    if (
      k.kind === "required_role" &&
      !c.elements.some((e) => e.role === k.value)
    )
      blockers.push(`Required element role missing: ${k.value}`);
    if (
      k.kind === "no_ai_images" &&
      c.sourceBoard.some((s) => s.origin === "model_generated" && s.imageUrl)
    )
      blockers.push("Bound intelligence prohibits generated imagery.");
    if (k.kind === "aspect_ratio")
      for (const target of c.targets.filter(
        (t) => !targetId || t.id === targetId,
      )) {
        const [w, h] = k.value.split(":").map(Number);
        if (!w || !h || Math.abs(target.width / target.height - w / h) > 0.01)
          blockers.push(`Target ${target.name} must preserve ${k.value}.`);
      }
  }
  for (const id of c.compositionField.invariants)
    if (!c.elements.some((e) => e.id === id && e.locked))
      blockers.push("A declared invariant must remain present and locked.");
  const grammar = resolved.find(
    (n) => n.ref === c.compositionField.grammarRef,
  )?.grammar;
  if (!grammar) blockers.push("Bind an available composition grammar.");
  const ids = new Set(c.elements.map((e) => e.id));
  if (ids.size !== c.elements.length)
    blockers.push("Duplicate semantic element identifiers.");
  for (const r of c.compositionField.relationships)
    if (!ids.has(r.from) || !ids.has(r.to) || r.from === r.to)
      blockers.push("An element relationship is invalid.");
  return {
    resolved,
    constraints,
    variables,
    grammar: grammar || "architectural",
    blockers: [...new Set(blockers)],
    warnings,
    manifest: concordance.manifest,
  };
}
export function compileSourceElements(c: LoomComposition): LoomComposition {
  const keep = c.elements.filter((e) => e.locked);
  const noteSources = c.sourceBoard.filter(
    (s) => s.kind === "note" || s.kind === "dataset",
  );
  const body =
    noteSources.map((s) => `${s.name}\n${s.text}`).join("\n\n") ||
    c.intent.brief;
  const element = (
    role: SemanticElement["role"],
    content: string,
    sourceIds: string[] = [],
  ) => ({
    id: uid("element"),
    role,
    content,
    sourceIds,
    locked: false,
    revision: 1,
  });
  const elements = [...keep];
  if (!elements.some((e) => e.role === "title"))
    elements.push(
      element("title", c.name || c.intent.purpose || "Untitled composition"),
    );
  if (
    c.intent.artifactType === "standup" ||
    c.intent.artifactType === "report"
  ) {
    const sections =
      c.intent.artifactType === "standup"
        ? ["Progress", "Next actions", "Blockers"]
        : ["Summary", "Evidence", "Decisions"];
    for (const label of sections) {
      const matching = noteSources.filter((s) =>
        s.name.toLowerCase().includes(label.toLowerCase()),
      );
      elements.push(
        element(
          "body",
          `${label}\n${matching.map((s) => s.text).join("\n\n") || "Not supplied — review and add source evidence."}`,
          matching.map((s) => s.id),
        ),
      );
    }
    if (
      noteSources.some(
        (s) =>
          !sections.some((label) =>
            s.name.toLowerCase().includes(label.toLowerCase()),
          ),
      )
    )
      elements.push(
        element(
          "body",
          `Source notes\n${body}`,
          noteSources.map((s) => s.id),
        ),
      );
  } else
    elements.push(
      element(
        "body",
        body || "Add a brief or source evidence.",
        noteSources.map((s) => s.id),
      ),
    );
  return reviseComposition(
    c,
    { elements },
    "Compiled semantic elements from declared sources; retained locked elements",
  );
}
export function changeElement(
  c: LoomComposition,
  id: string,
  patch: Partial<Pick<SemanticElement, "content" | "sourceIds" | "role">>,
): LoomComposition {
  const element = c.elements.find((e) => e.id === id);
  if (!element || element.locked || c.compositionField.invariants.includes(id))
    throw new Error(
      "This element is an approved invariant. Unlock it explicitly before changing it.",
    );
  return reviseComposition(
    c,
    {
      elements: c.elements.map((e) =>
        e.id === id ? { ...e, ...patch, revision: e.revision + 1 } : e,
      ),
    },
    "Edited semantic element",
  );
}
export function applyGeneratedCopy(
  c: LoomComposition,
  raw: string,
  selectedIds: string[],
): LoomComposition {
  const parsed = JSON.parse(
    raw
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/, ""),
  );
  if (
    !Array.isArray(parsed.elements) ||
    parsed.elements.length !== selectedIds.length
  )
    throw new Error(
      "Generated copy must match the selected semantic elements.",
    );
  let next = c;
  const seen = new Set<string>();
  for (const item of parsed.elements) {
    if (
      !item ||
      typeof item.id !== "string" ||
      !selectedIds.includes(item.id) ||
      seen.has(item.id) ||
      typeof item.content !== "string" ||
      !item.content.trim() ||
      item.content.length > 20000
    )
      throw new Error(
        "Invalid generated element. The existing composition is preserved.",
      );
    const e = c.elements.find((e) => e.id === item.id);
    if (!e || e.role === "image")
      throw new Error("Copy regeneration cannot modify imagery.");
    next = changeElement(next, item.id, { content: item.content });
    seen.add(item.id);
  }
  return reviseComposition(
    next,
    {},
    "Generated copy for selected unlocked elements; source evidence retained",
  );
}
export function resolveSourceImage(
  source: CompositionSource,
  context: CompositionContext,
): string | undefined {
  if (source.kind === "generated_image") return source.imageUrl;
  if (!source.reference?.authorizedFields.includes("images")) return undefined;
  const r = source.reference;
  if (r.sourceType === "pocket_item")
    return context.library.pocketItems?.find((p) => p.id === r.sourceId)
      ?.content.imageUrl;
  if (r.sourceType === "previous_zine")
    return (
      context.library.previousZines?.find((p) => p.id === r.sourceId)
        ?.coverImageUrl || undefined
    );
  return undefined;
}
const hexes = (s: string) => s.match(/#[0-9a-f]{6}\b/gi) || [];
function orderedElements(c: LoomComposition): SemanticElement[] {
  const nodes = [...c.elements],
    result: SemanticElement[] = [],
    visited = new Set<string>(),
    active = new Set<string>();
  const visit = (e: SemanticElement) => {
    if (active.has(e.id))
      throw new Error("Sequence relationships contain a cycle.");
    if (visited.has(e.id)) return;
    active.add(e.id);
    for (const r of c.compositionField.relationships.filter(
      (r) => r.kind !== "emphasis" && r.to === e.id,
    ))
      visit(nodes.find((n) => n.id === r.from)!);
    active.delete(e.id);
    visited.add(e.id);
    result.push(e);
  };
  nodes.forEach(visit);
  return result;
}
export function renderCompositionEdition(
  c: LoomComposition,
  context: CompositionContext,
  targetId: string,
  operation: CompositionEdition["operation"] = "render",
  parent?: CompositionEdition,
): CompositionEdition {
  const target = c.targets.find((t) => t.id === targetId);
  if (
    !target ||
    !Number.isFinite(target.width) ||
    !Number.isFinite(target.height) ||
    target.width < 320 ||
    target.height < 320 ||
    target.width > 4096 ||
    target.height > 4096
  )
    throw new Error(
      "Choose an output between 320 and 4096 pixels on each side.",
    );
  const compiled = compileCompositionBindings(c, context, targetId);
  if (compiled.blockers.length) throw new Error(compiled.blockers.join(" "));
  if (c.elements.some((e) => !e.content.trim()))
    throw new Error(
      "Every semantic element needs content or an image description.",
    );
  if (!c.elements.length)
    throw new Error("Add semantic elements before rendering.");
  if (
    parent &&
    (parent.targetId !== targetId ||
      editionReviewReasons(c, parent, context).length)
  )
    throw new Error(
      "Regeneration requires a current parent edition for the selected output.",
    );
  const variant = c.editions.filter((e) => e.targetId === targetId).length;
  const palette = hexes(compiled.variables.palette || "");
  const background = palette[0] || "#f6f3ed",
    foreground = palette[1] || "#191919",
    accent = palette[2] || "#895c45";
  const margin = Math.round(target.width * 0.065),
    gap = Math.round(target.width * 0.025);
  const layers: CompositionLayer[] = [];
  let page = 0,
    y = margin;
  const seed = operation === "layout" ? variant : 0;
  for (const [index, e] of orderedElements(c).entries()) {
    const image =
      e.role === "image"
        ? c.sourceBoard
            .filter((s) => e.sourceIds.includes(s.id))
            .map((s) => resolveSourceImage(s, context))
            .find(Boolean)
        : undefined;
    if (e.role === "image" && !image)
      throw new Error(
        "An image element requires an authorized, available image source.",
      );
    let x = margin,
      width = target.width - margin * 2;
    if (compiled.grammar === "associative" && e.role !== "title") {
      width *= 0.82;
      x += (index + seed) % 2 ? target.width - margin * 2 - width : 0;
    }
    if (compiled.grammar === "generative" && e.role !== "title") {
      width *= 0.88;
      x += ((index + seed) % 3) * gap;
    }
    if (compiled.grammar === "interwoven" && e.role !== "title") {
      x += ((index + seed) % 2) * gap * 2;
      width -= gap * 2;
    }
    if (
      operation === "layout" &&
      c.compositionField.freedom !== "strict" &&
      compiled.grammar === "architectural"
    ) {
      x += (seed % 2) * gap;
      width -= (seed % 2) * gap;
    }
    const baseSize =
      e.role === "title"
        ? target.width * 0.065
        : e.role === "caption"
          ? target.width * 0.018
          : e.role === "metric"
            ? target.width * 0.05
            : target.width * 0.025;
    const fontSize = Math.max(
      12,
      Math.round(
        baseSize *
          (c.compositionField.relationships.some(
            (r) => r.kind === "emphasis" && r.to === e.id,
          )
            ? 1.2
            : 1),
      ),
    );
    if (image) {
      const height = Math.min(target.height * 0.35, width * 0.65);
      if (y + height > target.height - margin) {
        page++;
        y = margin;
      }
      layers.push({
        elementId: e.id,
        page,
        x,
        y,
        width,
        height,
        fontSize,
        content: e.content,
        role: e.role,
        imageUrl: image,
      });
      y += height + gap;
      continue;
    }
    const maxChars = Math.max(8, Math.floor(width / (fontSize * 0.57)));
    const lines: string[] = [];
    for (const paragraph of e.content.split(/\r?\n/)) {
      let line = "";
      for (const word of paragraph.trim().split(/\s+/)) {
        for (const part of word.match(new RegExp(`.{1,${maxChars}}`, "gu")) || [
          "",
        ]) {
          if (line && line.length + part.length + 1 > maxChars) {
            lines.push(line);
            line = "";
          }
          line += `${line ? " " : ""}${part}`;
        }
      }
      lines.push(line);
    }
    const lineHeight = Math.ceil(fontSize * 1.4);
    while (lines.length) {
      let capacity = Math.floor((target.height - margin - y) / lineHeight);
      if (capacity < 1) {
        page++;
        y = margin;
        capacity = Math.floor((target.height - margin * 2) / lineHeight);
      }
      const chunk = lines.splice(0, capacity),
        height = chunk.length * lineHeight;
      layers.push({
        elementId: e.id,
        page,
        x,
        y,
        width,
        height,
        fontSize,
        content: chunk.join("\n"),
        role: e.role,
      });
      y += height + gap;
    }
  }
  const edition: CompositionEdition = {
    id: uid("edition"),
    revision: 1,
    targetId,
    targetRevision: target.revision,
    createdAt: Date.now(),
    operation,
    status: "proposed",
    parentEditionId: parent?.id,
    compositionRevision: c.revision,
    semanticSnapshot: structuredClone(c.elements),
    sourceSnapshot: structuredClone(c.sourceBoard),
    fieldSnapshot: structuredClone(c.compositionField),
    intentSnapshot: JSON.stringify({ name: c.name, intent: c.intent }),
    bindingRefs: compiled.resolved.map((n) => n.ref),
    elementRevisions: Object.fromEntries(
      c.elements.map((e) => [e.id, e.revision]),
    ),
    sourceRevisions: Object.fromEntries(
      c.sourceBoard
        .filter((s) => c.elements.some((e) => e.sourceIds.includes(s.id)))
        .map((s) => [s.id, s.revision]),
    ),
    fieldRevision: c.compositionField.revision,
    width: target.width,
    height: target.height,
    background,
    foreground,
    accent,
    typography: /sans/i.test(compiled.variables.typography || "")
      ? "sans-serif"
      : "serif",
    layers,
    pages: page + 1,
    resolvedIntelligence: structuredClone(compiled.resolved),
    concordanceManifest: compiled.manifest,
  };
  if (parent && operation === "aesthetic") {
    edition.layers = structuredClone(parent.layers);
    edition.pages = parent.pages;
    if (!palette.length) {
      edition.background = variant % 2 ? "#191919" : "#f6f3ed";
      edition.foreground = variant % 2 ? "#f6f3ed" : "#191919";
    }
  }
  if (parent && operation === "layout") {
    edition.background = parent.background;
    edition.foreground = parent.foreground;
    edition.accent = parent.accent;
    edition.typography = parent.typography;
  }
  return edition;
}
export function editionReviewReasons(
  c: LoomComposition,
  e: CompositionEdition,
  context: CompositionContext,
): string[] {
  const reasons = compileCompositionBindings(c, context, e.targetId).blockers;
  if (e.intentSnapshot !== JSON.stringify({ name: c.name, intent: c.intent }))
    reasons.push("Composition intent changed.");
  const target = c.targets.find((t) => t.id === e.targetId);
  if (!target || target.revision !== e.targetRevision)
    reasons.push("Output target changed.");
  if (c.compositionField.revision !== e.fieldRevision)
    reasons.push("Composition field changed.");
  if (
    Object.keys(e.elementRevisions).length !== c.elements.length ||
    c.elements.some((el) => e.elementRevisions[el.id] !== el.revision)
  )
    reasons.push("Semantic elements changed.");
  if (
    Object.entries(e.sourceRevisions).some(
      ([id, revision]) =>
        c.sourceBoard.find((s) => s.id === id)?.revision !== revision,
    )
  )
    reasons.push("A used source changed.");
  const refs = c.bindings
    .filter((b) => !b.targetIds.length || b.targetIds.includes(e.targetId))
    .map((b) => b.ref);
  if (
    refs.length !== e.bindingRefs.length ||
    refs.some((ref) => !e.bindingRefs.includes(ref))
  )
    reasons.push("Intelligence bindings changed.");
  return [...new Set(reasons)];
}
export function approveCompositionEdition(
  c: LoomComposition,
  id: string,
  context: CompositionContext,
): LoomComposition {
  const e = c.editions.find((e) => e.id === id);
  if (!e) throw new Error("Edition unavailable.");
  const reasons = editionReviewReasons(c, e, context);
  if (reasons.length) throw new Error(reasons.join(" "));
  return reviseComposition(
    c,
    {
      editions: c.editions.map((e) =>
        e.id === id ? { ...e, status: "approved", approvedAt: Date.now() } : e,
      ),
    },
    "Lift approved artifact edition separately from strategy",
  );
}
