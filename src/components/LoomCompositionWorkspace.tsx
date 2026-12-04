import React, { useEffect, useRef, useState } from "react";
import type {
  LoomComposition,
  CompositionContext,
  CompositionEdition,
  SemanticElement,
  FoundationalIntelligence,
  IntelligenceKind,
} from "../types/loomComposition";
import {
  loadCompositionWorkspace,
  saveComposition,
} from "../services/loomCompositionRecords";
import { saveWorkspaceRecord } from "../services/workspaceRecords";
import { useUser } from "../contexts/UserContext";
import {
  compositionContext,
  intelligenceRef,
} from "../utils/loomFoundationals";
import {
  approveCompositionEdition,
  binding,
  changeElement,
  compileCompositionBindings,
  compileSourceElements,
  createComposition,
  editionRef,
  editionReviewReasons,
  fromExistingEdition,
  fromFramework,
  renderCompositionEdition,
  resolveSourceImage,
  reviseComposition,
} from "../utils/loomCompositionCompiler";
import {
  compositionEditionSvg,
  downloadCompositionFile,
  downloadEditionPdf,
  downloadEditionPng,
  exportCompositionJsonLd,
  safeImageUrl,
} from "../utils/loomCompositionExport";
import { createUniversalReference } from "../utils/universalReferenceCompiler";
import { parseCanonicalRef } from "../utils/canonicalEntityRef";
import {
  regenerateCompositionCopy,
  regenerateCompositionImagery,
} from "../services/loomCompositionIntelligence";
import { attachApprovedComposition } from "../services/loomCompositionProduction";
import { EditorialCheckpointModal } from "./EditorialCheckpointModal";
import type { EditorialCheckpointSpec } from "../utils/editorialCheckpoint";

const control =
  "w-full bg-transparent border-b border-nous-border py-2 text-sm focus:outline-none focus:border-nous-text";
const button =
  "min-h-10 border border-nous-border px-3 py-2 text-xs font-mono hover:bg-nous-surface disabled:opacity-40 disabled:cursor-not-allowed";
const label =
  "text-[10px] font-mono uppercase tracking-widest text-nous-subtle";
function Input({
  name,
  value,
  onChange,
  multiline = false,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block min-w-0">
      <span className={label}>{name}</span>
      {multiline ? (
        <textarea
          className={control}
          aria-label={name}
          rows={4}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className={control}
          aria-label={name}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}
const instruments = [
  "Intent",
  "Sources",
  "Bindings",
  "Field",
  "Editions",
] as const;
type WorkspaceData = Awaited<ReturnType<typeof loadCompositionWorkspace>>;
export function LoomCompositionWorkspace({
  incoming,
  onConsumed,
}: {
  incoming: LoomComposition | null;
  onConsumed: () => void;
}) {
  const { user, profile } = useUser(),
    ownerId = user?.uid || profile?.uid || "ghost_user";
  const [data, setData] = useState<WorkspaceData | null>(null),
    [c, setC] = useState<LoomComposition | null>(null);
  const expected = useRef<Record<string, string>>({});
  const current = useRef<LoomComposition | null>(null),
    alive = useRef(true),
    saveQueue = useRef<Promise<unknown>>(Promise.resolve());
  const [instrument, setInstrument] =
      useState<(typeof instruments)[number]>("Intent"),
    [error, setError] = useState(""),
    [status, setStatus] = useState("Loading compositions…"),
    [busy, setBusy] = useState(false);
  const [selectedTarget, setSelectedTarget] = useState(""),
    [selectedEdition, setSelectedEdition] = useState(""),
    [page, setPage] = useState(0),
    [selectedElements, setSelectedElements] = useState<string[]>([]);
  const [nodeDraft, setNodeDraft] = useState<FoundationalIntelligence | null>(
      null,
    ),
    [constraintKind, setConstraintKind] =
      useState<LoomComposition["constraints"][number]["kind"]>("preserve_text"),
    [constraintValue, setConstraintValue] = useState("");
  const [checkpoint, setCheckpoint] = useState<EditorialCheckpointSpec | null>(
      null,
    ),
    [refresh, setRefresh] = useState(0);
  const [relationship, setRelationship] = useState({
    from: "",
    to: "",
    kind: "sequence" as "sequence" | "adjacent" | "emphasis",
  });
  useEffect(() => {
    alive.current = true;
    let cancelled = false;
    (async () => {
      const loaded = await loadCompositionWorkspace(ownerId);
      if (cancelled) return;
      setData(loaded);
      if (!current.current) {
        expected.current = loaded.changeIds;
        const value =
          incoming ||
          loaded.compositions.sort((a, b) => b.updatedAt - a.updatedAt)[0] ||
          createComposition(ownerId);
        current.current = value;
        setC(value);
        setSelectedTarget(value.targets[0]?.id || "");
        setStatus(
          "Private workspace. Edits save on this device and queue account sync.",
        );
      }
    })().catch((e) => {
      if (!cancelled) setError(e.message);
    });
    return () => {
      cancelled = true;
      alive.current = false;
    };
  }, [ownerId, refresh]);
  useEffect(() => {
    if (!incoming || !data) return;
    commit(incoming);
    onConsumed();
  }, [incoming?.id, data !== null]);
  useEffect(() => {
    const refreshContext = (event: Event) => {
      const detail = (event as CustomEvent).detail;
      if (
        detail &&
        (detail.uid !== ownerId || !detail.id || detail.id === "collection")
      )
        return;
      if (
        detail &&
        ![
          "campaigns",
          "brandDoctrines",
          "loomIntelligence",
          "loomAudiences",
        ].includes(detail.family)
      )
        return;
      if (detail && !["local", "synced"].includes(detail.state)) return;
      setRefresh((v) => v + 1);
    };
    window.addEventListener("mimi:record-save-status", refreshContext);
    window.addEventListener("focus", refreshContext);
    return () => {
      window.removeEventListener("mimi:record-save-status", refreshContext);
      window.removeEventListener("focus", refreshContext);
    };
  }, [ownerId]);
  function commit(next: LoomComposition) {
    current.current = next;
    setC(next);
    setCheckpoint(null);
    setData((old) =>
      old
        ? {
            ...old,
            compositions: [
              next,
              ...old.compositions.filter((x) => x.id !== next.id),
            ],
          }
        : old,
    );
    setStatus("Saving composition…");
    saveQueue.current = saveQueue.current
      .catch(() => {})
      .then(() =>
        saveComposition(ownerId, next, {
          expectedChangeId: expected.current[next.id] || null,
          onCommitted: (record) => {
            expected.current[next.id] = record.changeId;
            setData((old) =>
              old
                ? {
                    ...old,
                    changeIds: { ...old.changeIds, [next.id]: record.changeId },
                  }
                : old,
            );
          },
        }),
      );
    saveQueue.current
      .then(() => {
        if (
          alive.current &&
          current.current?.id === next.id &&
          current.current.revision === next.revision
        )
          setStatus(
            "Saved on this device. Account sync follows when available.",
          );
      })
      .catch((e) => {
        if (alive.current) setError(e.message);
      });
  }
  function edit(patch: Partial<LoomComposition>, action: string) {
    if (current.current)
      commit(reviseComposition(current.current, patch, action));
  }
  function run(action: () => void) {
    try {
      setError("");
      action();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function task(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      if (alive.current) setBusy(false);
    }
  }
  if (!data || !c)
    return (
      <div className="max-w-6xl mx-auto p-8">
        <p role="status">{status}</p>
        {error && <p role="alert">{error}</p>}
        <button className={button} onClick={() => setRefresh((r) => r + 1)}>
          Retry workspace load
        </button>
      </div>
    );
  const context: CompositionContext = compositionContext(
    ownerId,
    data.nodes,
    data.campaigns,
    data.doctrines,
    data.library,
    data.audiences,
  );
  const target = c.targets.find((t) => t.id === selectedTarget) || c.targets[0],
    edition =
      c.editions.find((e) => e.id === selectedEdition) || c.editions.at(-1);
  const compiled = compileCompositionBindings(c, context, target?.id),
    reviewReasons = edition ? editionReviewReasons(c, edition, context) : [],
    exportReady = edition?.status === "approved" && !reviewReasons.length;
  const references = [
    ...data.library.pocketItems.map((p) => ({
      type: "pocket_item" as const,
      id: p.id,
      name:
        p.content.zineTitle ||
        p.content.plateHeadline ||
        p.content.prompt?.slice(0, 60) ||
        "Pocket reference",
    })),
    ...data.library.previousZines.map((z) => ({
      type: "previous_zine" as const,
      id: z.id,
      name: z.title,
    })),
  ];
  const imageSources = c.sourceBoard.filter((s) => {
    const image = resolveSourceImage(s, context);
    return image && safeImageUrl(image);
  });
  function render(operation: CompositionEdition["operation"] = "render") {
    if (!target) return;
    const e = renderCompositionEdition(
      c!,
      context,
      target.id,
      operation,
      operation === "render" ? undefined : edition,
    );
    edit(
      { editions: [...c!.editions, e] },
      `${operation} edition for ${target.name}`,
    );
    setSelectedEdition(e.id);
    setPage(0);
    setInstrument("Editions");
  }
  function setGrammar(node: FoundationalIntelligence) {
    edit(
      {
        bindings: [
          ...c!.bindings.filter((b) => b.kind !== "grammar"),
          binding(intelligenceRef(node), "grammar", "persistent"),
        ],
        compositionField: {
          ...c!.compositionField,
          grammarRef: intelligenceRef(node),
          revision: c!.compositionField.revision + 1,
        },
      },
      "Selected reusable composition grammar",
    );
  }
  function newNode() {
    setNodeDraft({
      id: `intelligence_${crypto.randomUUID()}`,
      ownerId,
      revision: 1,
      scope: "persistent",
      kind: "strategy",
      name: "",
      status: "proposed",
      directives: [],
      constraints: [],
      variables: {},
      updatedAt: Date.now(),
    });
  }
  async function saveNode(node: FoundationalIntelligence) {
    if (node.ownerId !== ownerId)
      throw new Error("Intelligence ownership mismatch.");
    await saveWorkspaceRecord(ownerId, "loomIntelligence", node);
    setData((old) =>
      old
        ? {
            ...old,
            nodes: [node, ...old.nodes.filter((n) => n.id !== node.id)],
          }
        : old,
    );
    setNodeDraft(null);
    setStatus(
      "Versioned intelligence saved. Existing bindings remain pinned until explicitly rebound.",
    );
  }
  function review() {
    if (!edition) return;
    const reasons = editionReviewReasons(c!, edition, context);
    setCheckpoint({
      actionType: "generate",
      kicker: "THE LOOM / ARTIFACT LIFT",
      title: "Approve this artifact edition",
      summary: "Artifact approval is separate from campaign strategy approval.",
      confirmLabel: "Approve artifact",
      cancelLabel: "Continue composing",
      scopeToken: `${c!.id}@${c!.revision}/${edition.id}`,
      consequenceNotice:
        "Records approval of this private edition. Public distribution remains a separate action.",
      facts: [
        { label: "Artifact", value: c!.name || "Untitled composition" },
        {
          label: "Output",
          value: `${edition.width} × ${edition.height} · ${edition.pages} page(s)`,
        },
        {
          label: "Bound intelligence",
          value: `${edition.bindingRefs.length} pinned references`,
        },
      ],
      blockers: reasons,
      warnings: compiled.warnings,
      canProceed: reasons.length === 0,
    });
  }
  let preview = "";
  try {
    if (edition)
      preview = compositionEditionSvg(
        c,
        edition,
        Math.min(page, edition.pages - 1),
      );
  } catch (e) {
    preview = "";
  }
  return (
    <section
      aria-label="Loom Composition Workspace"
      className="max-w-6xl mx-auto px-4 sm:px-8 py-8 pb-28 text-nous-text"
    >
      <header className="border-b border-nous-border pb-7">
        <p className={label}>The Loom / Compositional execution</p>
        <h1 className="font-serif text-4xl sm:text-5xl italic mt-3">
          Intelligence into form.
        </h1>
        <p className="text-sm text-nous-subtle mt-3">
          Semantic precision with spatial freedom. Compose from a production
          specification, a Source Board, or a reusable framework.
        </p>
      </header>
      <div className="flex flex-wrap gap-3 py-5 items-end">
        <label className="flex-1 min-w-48">
          <span className={label}>Saved compositions</span>
          <select
            aria-label="Saved compositions"
            className={control}
            value={c.id}
            disabled={busy}
            onChange={(e) => {
              const value = data.compositions.find(
                (x) => x.id === e.target.value,
              );
              if (value) {
                expected.current[value.id] = data.changeIds[value.id];
                current.current = value;
                setC(value);
                setSelectedTarget(value.targets[0]?.id || "");
                setSelectedEdition("");
                setSelectedElements([]);
                setCheckpoint(null);
              }
            }}
          >
            {!data.compositions.some((x) => x.id === c.id) && (
              <option value={c.id}>{c.name || "Untitled composition"}</option>
            )}
            {data.compositions.map((x) => (
              <option key={x.id} value={x.id}>
                {x.name || "Untitled composition"}
              </option>
            ))}
          </select>
        </label>
        <button
          className={button}
          disabled={busy}
          onClick={() => {
            const value = createComposition(ownerId);
            commit(value);
            setSelectedTarget(value.targets[0].id);
            setInstrument("Intent");
            setSelectedEdition("");
          }}
        >
          New independent composition
        </button>
        <button
          className={button}
          disabled={busy}
          onClick={() =>
            task(async () => {
              await saveQueue.current;
              const loaded = await loadCompositionWorkspace(ownerId);
              if (alive.current) {
                setData(loaded);
                setStatus(
                  "Source intelligence refreshed. Revised bindings require explicit rebind and artifact review.",
                );
              }
            })
          }
        >
          Refresh intelligence
        </button>
      </div>
      <p role="status" className="text-xs text-nous-subtle">
        {busy ? "Working on selected composition…" : status}
      </p>
      {error && (
        <p role="alert" className="border border-rose-500/50 p-3 my-4 text-sm">
          {error}
          <button className="underline ml-3" onClick={() => setError("")}>
            Dismiss
          </button>
        </p>
      )}
      <nav
        aria-label="Composition instruments"
        className="flex gap-6 overflow-x-auto border-b border-nous-border mt-5"
      >
        {instruments.map((item, i) => (
          <button
            key={item}
            className={`min-h-12 font-mono text-xs border-b-2 ${instrument === item ? "border-nous-text" : "border-transparent text-nous-subtle"}`}
            aria-current={instrument === item ? "page" : undefined}
            onClick={() => setInstrument(item)}
          >
            0{i + 1} / {item}
          </button>
        ))}
      </nav>
      <div className="py-7 space-y-7">
        {instrument === "Intent" && (
          <>
            <p className="text-xs text-nous-subtle break-all">
              Origin: {c.origin.kind} {c.origin.ref && `· ${c.origin.ref}`}
            </p>
            <div className="grid sm:grid-cols-2 gap-6">
              <Input
                name="Composition name"
                value={c.name}
                onChange={(name) => edit({ name }, "Edited composition name")}
              />
              <Input
                name="Purpose"
                value={c.intent.purpose}
                onChange={(purpose) =>
                  edit({ intent: { ...c.intent, purpose } }, "Edited purpose")
                }
              />
            </div>
            <Input
              name="Composition brief"
              value={c.intent.brief}
              multiline
              onChange={(brief) =>
                edit(
                  { intent: { ...c.intent, brief } },
                  "Edited declared intent",
                )
              }
            />
            <div className="grid sm:grid-cols-2 gap-6">
              <Input
                name="Audience"
                value={c.intent.audience}
                onChange={(audience) =>
                  edit(
                    { intent: { ...c.intent, audience } },
                    "Edited intended audience",
                  )
                }
              />
              <label>
                <span className={label}>Artifact type</span>
                <select
                  aria-label="Artifact type"
                  className={control}
                  value={c.intent.artifactType}
                  onChange={(e) =>
                    edit(
                      {
                        intent: {
                          ...c.intent,
                          artifactType: e.target
                            .value as LoomComposition["intent"]["artifactType"],
                        },
                      },
                      "Changed artifact type",
                    )
                  }
                >
                  {[
                    "visual_asset",
                    "report",
                    "standup",
                    "proposal",
                    "concept_board",
                  ].map((x) => (
                    <option key={x} value={x}>
                      {x.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div>
              <h2 className="font-serif text-2xl mb-3">
                Begin from an operational framework.
              </h2>
              <div className="flex flex-wrap gap-3">
                {data.nodes
                  .filter(
                    (n) =>
                      n.kind === "operational" &&
                      n.framework &&
                      n.status === "approved",
                  )
                  .map((n) => (
                    <button
                      key={n.id}
                      className={button}
                      disabled={busy}
                      onClick={() =>
                        run(() => {
                          const value = fromFramework(ownerId, n);
                          commit(value);
                          setSelectedTarget(value.targets[0].id);
                          setSelectedEdition("");
                          setInstrument("Sources");
                        })
                      }
                    >
                      {n.name}
                    </button>
                  ))}
              </div>
            </div>
            <div>
              <h2 className="font-serif text-2xl mb-3">Output targets</h2>
              {c.targets.map((t) => (
                <div key={t.id} className="grid grid-cols-3 gap-3 mb-4">
                  <Input
                    name="Target name"
                    value={t.name}
                    onChange={(name) =>
                      edit(
                        {
                          targets: c.targets.map((x) =>
                            x.id === t.id
                              ? { ...x, name, revision: x.revision + 1 }
                              : x,
                          ),
                        },
                        "Updated output name",
                      )
                    }
                  />
                  <Input
                    name="Width in pixels"
                    value={String(t.width)}
                    onChange={(value) =>
                      edit(
                        {
                          targets: c.targets.map((x) =>
                            x.id === t.id
                              ? {
                                  ...x,
                                  width: Number(value),
                                  revision: x.revision + 1,
                                }
                              : x,
                          ),
                        },
                        "Updated output width",
                      )
                    }
                  />
                  <Input
                    name="Height in pixels"
                    value={String(t.height)}
                    onChange={(value) =>
                      edit(
                        {
                          targets: c.targets.map((x) =>
                            x.id === t.id
                              ? {
                                  ...x,
                                  height: Number(value),
                                  revision: x.revision + 1,
                                }
                              : x,
                          ),
                        },
                        "Updated output height",
                      )
                    }
                  />
                </div>
              ))}
              <button
                className={button}
                onClick={() =>
                  edit(
                    {
                      targets: [
                        ...c.targets,
                        {
                          id: `target_${crypto.randomUUID()}`,
                          name: "New output",
                          width: 1080,
                          height: 1350,
                          revision: 1,
                        },
                      ],
                    },
                    "Added output target",
                  )
                }
              >
                Add output target
              </button>
            </div>
          </>
        )}
        {instrument === "Sources" && (
          <>
            <div>
              <h2 className="font-serif text-3xl">Source Board</h2>
              <p className="text-sm text-nous-subtle mt-2">
                Declare evidence, add a dataset, or bind selected Concordance
                sources. Existing chamber objects keep their canonical identity.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              {(["note", "dataset"] as const).map((kind) => (
                <button
                  key={kind}
                  className={button}
                  onClick={() =>
                    edit(
                      {
                        sourceBoard: [
                          ...c.sourceBoard,
                          {
                            id: `source_${crypto.randomUUID()}`,
                            kind,
                            name: kind === "note" ? "Source note" : "Dataset",
                            text: "",
                            origin: "user_declared",
                            revision: 1,
                          },
                        ],
                      },
                      `Added ${kind} source`,
                    )
                  }
                >
                  Add {kind}
                </button>
              ))}
            </div>
            {c.sourceBoard.map((s) => (
              <article
                className="border border-nous-border p-5 space-y-4"
                key={s.id}
              >
                <p className={label}>
                  {s.kind} / {s.origin}
                </p>
                <Input
                  name="Source title"
                  value={s.name}
                  onChange={(name) =>
                    edit(
                      {
                        sourceBoard: c.sourceBoard.map((x) =>
                          x.id === s.id
                            ? { ...x, name, revision: x.revision + 1 }
                            : x,
                        ),
                      },
                      "Edited source label",
                    )
                  }
                />
                {s.kind !== "reference" && s.kind !== "generated_image" && (
                  <Input
                    name={
                      s.kind === "dataset"
                        ? "Dataset content / CSV / observations"
                        : "Source evidence"
                    }
                    value={s.text}
                    multiline
                    onChange={(text) =>
                      edit(
                        {
                          sourceBoard: c.sourceBoard.map((x) =>
                            x.id === s.id
                              ? { ...x, text, revision: x.revision + 1 }
                              : x,
                          ),
                        },
                        "Edited source evidence",
                      )
                    }
                  />
                )}
                {s.reference && (
                  <p className="text-xs break-all">
                    {s.reference.sourceType}:{s.reference.sourceId} · Authorized
                    fields: {s.reference.authorizedFields.join(", ")}
                  </p>
                )}
                <button
                  className={button}
                  onClick={() =>
                    edit(
                      {
                        sourceBoard: c.sourceBoard.filter((x) => x.id !== s.id),
                      },
                      "Removed source from composition",
                    )
                  }
                >
                  Remove source
                </button>
              </article>
            ))}
            <details className="border-y border-nous-border py-4">
              <summary className="cursor-pointer font-mono text-xs">
                Concordance reference library
              </summary>
              <div className="max-h-80 overflow-y-auto space-y-3 py-4">
                {references.map((r) => (
                  <div
                    key={`${r.type}:${r.id}`}
                    className="flex gap-3 items-center justify-between"
                  >
                    <span className="text-sm">{r.name}</span>
                    <button
                      className={button}
                      onClick={() => {
                        const reference = createUniversalReference({
                          sourceType: r.type,
                          sourceId: r.id,
                          sourceVersion: 1,
                          displayLabel: r.name,
                          intent: "composition",
                          fidelity: "interpretive",
                          authorizedFields: ["metadata", "images"],
                          publicationPermission: false,
                        });
                        edit(
                          {
                            sourceBoard: [
                              ...c.sourceBoard,
                              {
                                id: `source_${crypto.randomUUID()}`,
                                kind: "reference",
                                name: r.name,
                                text: "",
                                reference,
                                origin: "concordance",
                                revision: 1,
                              },
                            ],
                          },
                          "Bound authorized Concordance source",
                        );
                      }}
                    >
                      Add reference & image permission
                    </button>
                  </div>
                ))}
              </div>
              <p className="text-xs text-nous-subtle">
                This grants reading permission inside this private composition.
                Public reuse rights remain separate.
              </p>
            </details>
            <button
              className={button}
              onClick={() =>
                run(() => {
                  commit(compileSourceElements(c));
                  setInstrument("Field");
                })
              }
            >
              Compile source elements
            </button>
            <p className="text-xs text-nous-subtle">
              Local compilation organizes declared material and marks missing
              information. Locked semantic elements are retained.
            </p>
          </>
        )}
        {instrument === "Bindings" && (
          <>
            <div>
              <h2 className="font-serif text-3xl">
                Resolve. Inherit. Condition. Constrain.
              </h2>
              <p className="text-sm text-nous-subtle mt-2">
                Persistent intelligence is reusable. Campaign dossiers and
                production specifications retain their contextual scope.
              </p>
            </div>
            <div className="space-y-3">
              {c.bindings.map((b) => {
                const n = context.intelligence.find(
                  (n) =>
                    n.ref === b.ref && n.scope === b.scope && n.kind === b.kind,
                );
                const parsed = parseCanonicalRef(b.ref);
                const latest = [...context.intelligence]
                  .sort(
                    (a, b) =>
                      Number(parseCanonicalRef(b.ref)?.version || 0) -
                      Number(parseCanonicalRef(a.ref)?.version || 0),
                  )
                  .find((n) => {
                    const next = parseCanonicalRef(n.ref);
                    return (
                      parsed &&
                      next?.baseRef === parsed.baseRef &&
                      n.ref !== b.ref
                    );
                  });
                return (
                  <article key={b.id} className="border border-nous-border p-4">
                    <p className="font-serif text-xl">
                      {n?.name || "Revised or unavailable intelligence"}
                    </p>
                    <p className="text-xs text-nous-subtle break-all my-2">
                      {b.kind} / {b.scope} / {b.ref}
                    </p>
                    {b.kind !== "grammar" && (
                      <label className="block">
                        <span className={label}>Applies to output</span>
                        <select
                          aria-label="Applies to output"
                          className={control}
                          value={b.targetIds[0] || ""}
                          onChange={(e) =>
                            edit(
                              {
                                bindings: c.bindings.map((x) =>
                                  x.id === b.id
                                    ? {
                                        ...x,
                                        targetIds: e.target.value
                                          ? [e.target.value]
                                          : [],
                                      }
                                    : x,
                                ),
                              },
                              "Changed binding output scope",
                            )
                          }
                        >
                          <option value="">All outputs</option>
                          {c.targets.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    <div className="flex gap-2 mt-3">
                      {latest && (
                        <button
                          className={button}
                          onClick={() =>
                            edit(
                              {
                                bindings: c.bindings.map((x) =>
                                  x.id === b.id
                                    ? {
                                        ...x,
                                        ref: latest.ref,
                                        scope: latest.scope,
                                        kind: latest.kind,
                                      }
                                    : x,
                                ),
                              },
                              "Explicitly rebound revised intelligence",
                            )
                          }
                        >
                          Rebind current version
                        </button>
                      )}
                      <button
                        className={button}
                        disabled={b.kind === "grammar"}
                        onClick={() =>
                          edit(
                            {
                              bindings: c.bindings.filter((x) => x.id !== b.id),
                            },
                            "Removed intelligence binding",
                          )
                        }
                      >
                        Unbind
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
            <details className="border-y border-nous-border py-4">
              <summary className="cursor-pointer font-mono text-xs">
                Intelligence registry / select reusable or contextual records
              </summary>
              <div className="max-h-96 overflow-auto space-y-3 py-4">
                {context.intelligence
                  .filter((n) => n.kind !== "grammar")
                  .map((n) => (
                    <div
                      key={`${n.ref}:${n.scope}`}
                      className="border border-nous-border p-4 flex justify-between gap-3"
                    >
                      <div>
                        <p className="text-sm">{n.name}</p>
                        <p className="text-xs text-nous-subtle">
                          {n.kind} / {n.scope} / {n.status}
                        </p>
                      </div>
                      <button
                        className={button}
                        disabled={c.bindings.some((b) => b.ref === n.ref)}
                        onClick={() =>
                          edit(
                            {
                              bindings: [
                                ...c.bindings,
                                binding(n.ref, n.kind, n.scope),
                              ],
                            },
                            "Bound selected intelligence",
                          )
                        }
                      >
                        Bind
                      </button>
                    </div>
                  ))}
              </div>
            </details>
            <div>
              <h3 className="font-serif text-2xl mb-3">Explicit constraints</h3>
              {c.constraints.map((k) => (
                <div
                  key={k.id}
                  className="flex gap-3 py-2 text-sm items-center"
                >
                  <span className="flex-1">
                    {k.kind}: {k.value}
                  </span>
                  <button
                    className={button}
                    onClick={() =>
                      edit(
                        {
                          constraints: c.constraints.filter(
                            (x) => x.id !== k.id,
                          ),
                        },
                        "Removed explicit constraint",
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              <div className="grid sm:grid-cols-3 gap-3">
                <label>
                  <span className={label}>Constraint</span>
                  <select
                    aria-label="Constraint"
                    className={control}
                    value={constraintKind}
                    onChange={(e) =>
                      setConstraintKind(e.target.value as typeof constraintKind)
                    }
                  >
                    {[
                      "preserve_text",
                      "palette",
                      "aspect_ratio",
                      "max_elements",
                      "required_role",
                      "no_ai_images",
                    ].map((k) => (
                      <option key={k} value={k}>
                        {k.replaceAll("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <Input
                  name="Constraint value"
                  value={constraintValue}
                  onChange={setConstraintValue}
                />
                <button
                  className={button}
                  onClick={() => {
                    if (!constraintValue.trim()) return;
                    edit(
                      {
                        constraints: [
                          ...c.constraints,
                          {
                            id: `constraint_${crypto.randomUUID()}`,
                            kind: constraintKind,
                            value: constraintValue,
                          },
                        ],
                      },
                      "Added explicit invariant constraint",
                    );
                    setConstraintValue("");
                  }}
                >
                  Add constraint
                </button>
              </div>
            </div>
            <details className="border-t border-nous-border pt-5">
              <summary className="cursor-pointer font-serif text-2xl">
                Maintain reusable intelligence
              </summary>
              <div className="flex flex-wrap gap-3 py-4">
                <button className={button} onClick={newNode}>
                  New intelligence record
                </button>
                {data.nodes
                  .filter(
                    (n) =>
                      !n.id.startsWith("loom_grammar_") &&
                      !n.id.startsWith("loom_framework_"),
                  )
                  .map((n) => (
                    <button
                      key={n.id}
                      className={button}
                      onClick={() =>
                        setNodeDraft({
                          ...structuredClone(n),
                          revision: n.revision + 1,
                          status: "proposed",
                        })
                      }
                    >
                      {n.name} / v{n.revision}
                    </button>
                  ))}
              </div>
              {nodeDraft && (
                <div className="border border-nous-border p-5 space-y-4">
                  <Input
                    name="Intelligence name"
                    value={nodeDraft.name}
                    onChange={(name) => setNodeDraft({ ...nodeDraft, name })}
                  />
                  <label>
                    <span className={label}>Intelligence category</span>
                    <select
                      aria-label="Intelligence category"
                      className={control}
                      value={nodeDraft.kind}
                      onChange={(e) =>
                        setNodeDraft({
                          ...nodeDraft,
                          kind: e.target.value as IntelligenceKind,
                        })
                      }
                    >
                      {[
                        "identity",
                        "audience",
                        "platform",
                        "account",
                        "strategy",
                        "aesthetic",
                        "operational",
                      ].map((k) => (
                        <option key={k}>{k}</option>
                      ))}
                    </select>
                  </label>
                  <Input
                    name="Reusable directives"
                    value={nodeDraft.directives.join("\n")}
                    multiline
                    onChange={(text) =>
                      setNodeDraft({
                        ...nodeDraft,
                        directives: text.split("\n"),
                      })
                    }
                  />
                  <Input
                    name="Palette / hex values"
                    value={nodeDraft.variables.palette || ""}
                    onChange={(palette) =>
                      setNodeDraft({
                        ...nodeDraft,
                        variables: { ...nodeDraft.variables, palette },
                      })
                    }
                  />
                  <Input
                    name="Typography direction"
                    value={nodeDraft.variables.typography || ""}
                    onChange={(typography) =>
                      setNodeDraft({
                        ...nodeDraft,
                        variables: { ...nodeDraft.variables, typography },
                      })
                    }
                  />
                  <button
                    className={button}
                    disabled={!nodeDraft.name.trim()}
                    onClick={() =>
                      task(async () =>
                        saveNode({
                          ...nodeDraft,
                          status: "approved",
                          updatedAt: Date.now(),
                        }),
                      )
                    }
                  >
                    Approve reusable intelligence
                  </button>
                </div>
              )}
            </details>
            {(compiled.blockers.length > 0 || compiled.warnings.length > 0) && (
              <div className="border-l-2 border-nous-border pl-4 text-sm space-y-2">
                {compiled.blockers.map((x) => (
                  <p key={x}>{x}</p>
                ))}
                {compiled.warnings.map((x) => (
                  <p className="text-nous-subtle" key={x}>
                    {x}
                  </p>
                ))}
              </div>
            )}
          </>
        )}
        {instrument === "Field" && (
          <>
            <div>
              <h2 className="font-serif text-3xl">Meaning before geometry.</h2>
              <p className="text-sm text-nous-subtle mt-2">
                Edit semantic elements and preferred relationships. Each edition
                resolves its own positions.
              </p>
            </div>
            <div className="grid sm:grid-cols-2 gap-5">
              <label>
                <span className={label}>Composition grammar</span>
                <select
                  aria-label="Composition grammar"
                  className={control}
                  value={c.compositionField.grammarRef}
                  onChange={(e) => {
                    const node = data.nodes.find(
                      (n) => intelligenceRef(n) === e.target.value,
                    );
                    if (node) setGrammar(node);
                  }}
                >
                  {data.nodes
                    .filter((n) => n.kind === "grammar")
                    .map((n) => (
                      <option key={n.id} value={intelligenceRef(n)}>
                        {n.name}
                      </option>
                    ))}
                </select>
              </label>
              <label>
                <span className={label}>Spatial freedom</span>
                <select
                  aria-label="Spatial freedom"
                  className={control}
                  value={c.compositionField.freedom}
                  onChange={(e) =>
                    edit(
                      {
                        compositionField: {
                          ...c.compositionField,
                          freedom: e.target
                            .value as LoomComposition["compositionField"]["freedom"],
                          revision: c.compositionField.revision + 1,
                        },
                      },
                      "Changed spatial freedom",
                    )
                  }
                >
                  {["strict", "adaptive", "exploratory"].map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                className={button}
                onClick={() =>
                  edit(
                    {
                      elements: [
                        ...c.elements,
                        {
                          id: `element_${crypto.randomUUID()}`,
                          role: "body",
                          content: "",
                          sourceIds: [],
                          locked: false,
                          revision: 1,
                        },
                      ],
                    },
                    "Added semantic element",
                  )
                }
              >
                Add text element
              </button>
              <button
                className={button}
                onClick={() => {
                  const source = imageSources[0];
                  edit(
                    {
                      elements: [
                        ...c.elements,
                        {
                          id: `element_${crypto.randomUUID()}`,
                          role: "image",
                          content:
                            source?.name || "Describe the required imagery",
                          sourceIds: source ? [source.id] : [],
                          locked: false,
                          revision: 1,
                        },
                      ],
                    },
                    "Added image semantic element",
                  );
                }}
              >
                Add source image
              </button>
              <button
                className={button}
                onClick={() => run(() => commit(compileSourceElements(c)))}
              >
                Recompile source elements
              </button>
            </div>
            <div className="space-y-4">
              {c.elements.map((el) => (
                <article
                  key={el.id}
                  className="border border-nous-border p-5 space-y-4"
                >
                  <div className="flex flex-wrap gap-4 items-center">
                    <label className="text-xs flex gap-2">
                      <input
                        type="checkbox"
                        checked={selectedElements.includes(el.id)}
                        disabled={el.locked || el.role === "image"}
                        onChange={(e) =>
                          setSelectedElements(
                            e.target.checked
                              ? [...selectedElements, el.id]
                              : selectedElements.filter((id) => id !== el.id),
                          )
                        }
                      />
                      Select copy
                    </label>
                    <label className="text-xs flex gap-2">
                      <input
                        type="checkbox"
                        checked={el.locked}
                        onChange={(e) => {
                          edit(
                            {
                              elements: c.elements.map((x) =>
                                x.id === el.id
                                  ? {
                                      ...x,
                                      locked: e.target.checked,
                                      revision: x.revision + 1,
                                    }
                                  : x,
                              ),
                              compositionField: {
                                ...c.compositionField,
                                invariants: e.target.checked
                                  ? [
                                      ...new Set([
                                        ...c.compositionField.invariants,
                                        el.id,
                                      ]),
                                    ]
                                  : c.compositionField.invariants.filter(
                                      (id) => id !== el.id,
                                    ),
                                revision: c.compositionField.revision + 1,
                              },
                            },
                            e.target.checked
                              ? "Locked semantic invariant"
                              : "Explicitly unlocked semantic element",
                          );
                        }}
                      />
                      Invariant / locked
                    </label>
                    <span className={label}>
                      {el.role} / v{el.revision}
                    </span>
                  </div>
                  <label>
                    <span className={label}>Element role</span>
                    <select
                      aria-label="Element role"
                      className={control}
                      disabled={el.locked}
                      value={el.role}
                      onChange={(e) =>
                        run(() =>
                          commit(
                            changeElement(c, el.id, {
                              role: e.target.value as SemanticElement["role"],
                            }),
                          ),
                        )
                      }
                    >
                      {["title", "body", "caption", "metric", "image"].map(
                        (role) => (
                          <option key={role}>{role}</option>
                        ),
                      )}
                    </select>
                  </label>
                  <label className="block">
                    <span className={label}>
                      {el.role === "image"
                        ? "Image alt description"
                        : "Semantic content"}
                    </span>
                    <textarea
                      rows={4}
                      className={control}
                      aria-label={
                        el.role === "image"
                          ? "Image alt description"
                          : "Semantic content"
                      }
                      value={el.content}
                      disabled={el.locked}
                      onChange={(e) =>
                        run(() =>
                          commit(
                            changeElement(c, el.id, {
                              content: e.target.value,
                            }),
                          ),
                        )
                      }
                    />
                  </label>
                  {el.role === "image" && (
                    <label>
                      <span className={label}>Image source</span>
                      <select
                        aria-label="Image source"
                        className={control}
                        disabled={el.locked}
                        value={el.sourceIds[0] || ""}
                        onChange={(e) =>
                          run(() =>
                            commit(
                              changeElement(c, el.id, {
                                sourceIds: [e.target.value],
                              }),
                            ),
                          )
                        }
                      >
                        <option value="">Select authorized image</option>
                        {imageSources.map((s) => (
                          <option value={s.id} key={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  <button
                    className={button}
                    disabled={el.locked}
                    onClick={() =>
                      edit(
                        {
                          elements: c.elements.filter((x) => x.id !== el.id),
                          compositionField: {
                            ...c.compositionField,
                            relationships:
                              c.compositionField.relationships.filter(
                                (r) => r.from !== el.id && r.to !== el.id,
                              ),
                            revision: c.compositionField.revision + 1,
                          },
                        },
                        "Removed semantic element",
                      )
                    }
                  >
                    Remove element
                  </button>
                </article>
              ))}
            </div>
            <div className="border-t border-nous-border pt-5 space-y-3">
              <h3 className="font-serif text-2xl">Relationships</h3>
              {c.compositionField.relationships.map((r, i) => (
                <div key={i} className="text-xs flex gap-3 items-center">
                  <span className="flex-1">
                    {c.elements
                      .find((e) => e.id === r.from)
                      ?.content.slice(0, 24)}{" "}
                    → {r.kind} →{" "}
                    {c.elements
                      .find((e) => e.id === r.to)
                      ?.content.slice(0, 24)}
                  </span>
                  <button
                    className={button}
                    onClick={() =>
                      edit(
                        {
                          compositionField: {
                            ...c.compositionField,
                            relationships:
                              c.compositionField.relationships.filter(
                                (_, j) => j !== i,
                              ),
                            revision: c.compositionField.revision + 1,
                          },
                        },
                        "Removed relationship",
                      )
                    }
                  >
                    Remove
                  </button>
                </div>
              ))}
              <div className="grid sm:grid-cols-4 gap-3">
                {(["from", "to"] as const).map((key) => (
                  <label key={key}>
                    <span className={label}>{key} element</span>
                    <select
                      className={control}
                      value={relationship[key]}
                      onChange={(e) =>
                        setRelationship({
                          ...relationship,
                          [key]: e.target.value,
                        })
                      }
                    >
                      <option value="">Select element</option>
                      {c.elements.map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.role}: {e.content.slice(0, 25)}
                        </option>
                      ))}
                    </select>
                  </label>
                ))}
                <label>
                  <span className={label}>Relationship</span>
                  <select
                    aria-label="Relationship"
                    className={control}
                    value={relationship.kind}
                    onChange={(e) =>
                      setRelationship({
                        ...relationship,
                        kind: e.target.value as typeof relationship.kind,
                      })
                    }
                  >
                    {["sequence", "adjacent", "emphasis"].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <button
                  className={button}
                  disabled={
                    !relationship.from ||
                    !relationship.to ||
                    relationship.from === relationship.to
                  }
                  onClick={() =>
                    edit(
                      {
                        compositionField: {
                          ...c.compositionField,
                          relationships: [
                            ...c.compositionField.relationships,
                            relationship,
                          ],
                          revision: c.compositionField.revision + 1,
                        },
                      },
                      "Added semantic relationship",
                    )
                  }
                >
                  Add relationship
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                className={button}
                disabled={busy || !selectedElements.length}
                onClick={() =>
                  task(async () => {
                    const base = c,
                      revision = c.revision;
                    const next = await regenerateCompositionCopy(
                      c,
                      context,
                      selectedElements,
                    );
                    if (!alive.current) return;
                    if (
                      current.current?.id !== base.id ||
                      current.current.revision !== revision
                    )
                      throw new Error(
                        "Composition changed during copy regeneration. Your edits are preserved.",
                      );
                    commit(next);
                  })
                }
              >
                Regenerate selected copy with Mimi
              </button>
              <button
                className={button}
                disabled={
                  busy ||
                  !c.elements.some((e) => e.role === "image" && !e.locked)
                }
                onClick={() =>
                  task(async () => {
                    const revision = c.revision;
                    const next = await regenerateCompositionImagery(c, context);
                    if (!alive.current) return;
                    if (
                      current.current?.id !== c.id ||
                      current.current.revision !== revision
                    )
                      throw new Error(
                        "Composition changed during image generation. Existing imagery is preserved.",
                      );
                    commit(next);
                  })
                }
              >
                Generate imagery with Mimi
              </button>
              <button
                className={button}
                disabled={
                  !c.elements.some((e) => e.role === "image" && !e.locked) ||
                  imageSources.length < 2
                }
                onClick={() =>
                  run(() => {
                    let next = c;
                    for (const e of c.elements.filter(
                      (e) => e.role === "image" && !e.locked,
                    )) {
                      const index = imageSources.findIndex((s) =>
                        e.sourceIds.includes(s.id),
                      );
                      next = changeElement(next, e.id, {
                        sourceIds: [
                          imageSources[(index + 1) % imageSources.length].id,
                        ],
                      });
                    }
                    commit(next);
                  })
                }
              >
                Vary source imagery
              </button>
            </div>
            <p className="text-xs text-nous-subtle">
              Copy regeneration uses existing AI access. Source variation reuses
              authorized Source Board imagery. Generating new imagery uses
              existing AI access. Layout and aesthetic variations operate on
              editions; invariant elements remain intact.
            </p>
            <div className="flex flex-wrap gap-3 items-end">
              <label className="min-w-48">
                <span className={label}>Render output</span>
                <select
                  aria-label="Render output"
                  className={control}
                  value={target?.id}
                  onChange={(e) => setSelectedTarget(e.target.value)}
                >
                  {c.targets.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} / {t.width} × {t.height}
                    </option>
                  ))}
                </select>
              </label>
              <button className={button} onClick={() => run(() => render())}>
                Render edition
              </button>
            </div>
          </>
        )}
        {instrument === "Editions" && (
          <>
            <div className="flex flex-wrap gap-3 items-end">
              <label className="min-w-48 flex-1">
                <span className={label}>Edition history</span>
                <select
                  aria-label="Edition history"
                  className={control}
                  value={edition?.id || ""}
                  onChange={(e) => {
                    setSelectedEdition(e.target.value);
                    setPage(0);
                    const value = c.editions.find(
                      (x) => x.id === e.target.value,
                    );
                    if (value) setSelectedTarget(value.targetId);
                  }}
                >
                  {!c.editions.length && (
                    <option value="">No editions yet</option>
                  )}
                  {c.editions.map((e, i) => (
                    <option key={e.id} value={e.id}>
                      {i + 1} /{" "}
                      {c.targets.find((t) => t.id === e.targetId)?.name} /{" "}
                      {e.operation} / {e.status}
                    </option>
                  ))}
                </select>
              </label>
              <button className={button} onClick={() => run(() => render())}>
                Render new edition
              </button>
              <button
                className={button}
                onClick={() =>
                  downloadCompositionFile(
                    JSON.stringify(exportCompositionJsonLd(c), null, 2),
                    `${c.id}.jsonld`,
                    "application/ld+json",
                  )
                }
              >
                Composition JSON-LD
              </button>
            </div>
            {!edition && (
              <p className="text-sm">
                Compile source elements in Field, then render an output.
              </p>
            )}
            {edition && (
              <>
                <div className="flex flex-wrap gap-3">
                  <button
                    className={button}
                    disabled={!!reviewReasons.length}
                    onClick={() => run(() => render("layout"))}
                  >
                    Vary layout only
                  </button>
                  <button
                    className={button}
                    disabled={!!reviewReasons.length}
                    onClick={() => run(() => render("aesthetic"))}
                  >
                    Vary aesthetic only
                  </button>
                  <button
                    className={button}
                    disabled={busy}
                    onClick={() => {
                      const value = fromExistingEdition(c, edition);
                      commit(value);
                      setSelectedTarget(value.targets[0].id);
                      setSelectedEdition("");
                      setInstrument("Intent");
                    }}
                  >
                    Recompose as new project
                  </button>
                </div>
                <p className="text-xs text-nous-subtle break-all">
                  {editionRef(edition)} · {edition.status}
                  {reviewReasons.length ? " / requires review" : ""} ·{" "}
                  {edition.pages} page(s)
                </p>
                {reviewReasons.length > 0 && (
                  <div className="text-sm border-l-2 border-nous-border pl-4">
                    {reviewReasons.map((x) => (
                      <p key={x}>{x}</p>
                    ))}
                  </div>
                )}
                <div className="bg-nous-surface border border-nous-border p-3 sm:p-6">
                  <div
                    className="max-w-2xl mx-auto shadow-sm"
                    dangerouslySetInnerHTML={{
                      __html: preview.replace(
                        "<svg ",
                        '<svg style="width:100%;height:auto;display:block" ',
                      ),
                    }}
                  />
                </div>
                <div className="flex gap-3 items-center">
                  <button
                    className={button}
                    disabled={page === 0}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous page
                  </button>
                  <span className="text-xs">
                    Page {Math.min(page, edition.pages - 1) + 1} /{" "}
                    {edition.pages}
                  </span>
                  <button
                    className={button}
                    disabled={page >= edition.pages - 1}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next page
                  </button>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button className={button} onClick={review}>
                    Lift / Review artifact
                  </button>
                  <button
                    className={button}
                    disabled={!exportReady}
                    onClick={() =>
                      run(() =>
                        downloadCompositionFile(
                          compositionEditionSvg(
                            c,
                            edition,
                            Math.min(page, edition.pages - 1),
                          ),
                          `${edition.id}-page-${page + 1}.svg`,
                          "image/svg+xml",
                        ),
                      )
                    }
                  >
                    Export SVG
                  </button>
                  <button
                    className={button}
                    disabled={!exportReady || busy}
                    onClick={() =>
                      task(async () =>
                        downloadEditionPng(
                          c,
                          edition,
                          Math.min(page, edition.pages - 1),
                        ),
                      )
                    }
                  >
                    Export PNG
                  </button>
                  <button
                    className={button}
                    disabled={!exportReady || busy}
                    onClick={() =>
                      task(async () => downloadEditionPdf(c, edition))
                    }
                  >
                    Export PDF packet
                  </button>
                  {c.origin.kind === "productionSpecification" && (
                    <button
                      className={button}
                      disabled={!exportReady || busy}
                      onClick={() =>
                        task(async () => {
                          await saveQueue.current;
                          await attachApprovedComposition(c, edition, context);
                          setStatus(
                            "Approved edition linked to the originating production task.",
                          );
                        })
                      }
                    >
                      Attach approved edition to manifest
                    </button>
                  )}
                </div>
                <p className="text-xs text-nous-subtle">
                  Artifact exports require current Lift approval. Exports are
                  private; no publishing or advertising action is performed.
                </p>
              </>
            )}
            <details className="border-t border-nous-border pt-4">
              <summary className="text-xs font-mono cursor-pointer">
                Composition provenance / {c.provenance.length} decisions
              </summary>
              <ol className="text-xs space-y-2 py-4">
                {c.provenance
                  .slice()
                  .reverse()
                  .map((p, i) => (
                    <li key={i}>
                      v{p.revision} · {p.action}
                    </li>
                  ))}
              </ol>
            </details>
          </>
        )}
      </div>
      <EditorialCheckpointModal
        spec={checkpoint}
        onCancel={() => setCheckpoint(null)}
        onConfirm={(spec) =>
          run(() => {
            if (
              !edition ||
              spec.scopeToken !==
                `${current.current?.id}@${current.current?.revision}/${edition.id}`
            )
              throw new Error(
                "The reviewed artifact changed. Open Lift again.",
              );
            commit(approveCompositionEdition(c, edition.id, context));
          })
        }
      />
    </section>
  );
}
