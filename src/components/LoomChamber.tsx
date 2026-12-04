import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  Layers,
  Plus,
  Sparkles,
} from "lucide-react";
import { useUser } from "../contexts/UserContext";
import type {
  BrandDoctrine,
  LoomAsset,
  LoomAudience,
  LoomCampaign,
  LoomPlatform,
  PlatformDossier,
} from "../types/loom";
import type { UniversalReference } from "../types";
import type { ViewMode } from "./NavigationMenu";
import {
  getLocalPocket,
  getLocalZines,
  getLocalTasteVersions,
  getLocalScryFindings,
  getLocalTreatmentRecipes,
} from "../services/localArchive";
import {
  readSavedState,
  type TailorDraft,
} from "../services/userStatePersistence";
import {
  workspaceRecords,
  saveWorkspaceRecord,
} from "../services/workspaceRecords";
import {
  compileUniversalReferences,
  createUniversalReference,
} from "../utils/universalReferenceCompiler";
import { formatCanonicalRef } from "../utils/canonicalEntityRef";
import {
  LOOM_PROFILES,
  assetBuildBrief,
  campaignBlockers,
  compileDossier,
  compileManifest,
  compileThesis,
  createAudiences,
  createCampaign,
  createDoctrine,
  dossierIsCurrent,
  reviseCampaign,
  setDossier,
  updateAssetStatus,
} from "../utils/loomCompiler";
import { exportLoomBrief, exportLoomJsonLd } from "../utils/loomExport";
import { DOSSIER_TEXT_FIELDS } from "../utils/loomReasoning";
import {
  reasonLoomDossier,
  reasonLoomSource,
} from "../services/loomIntelligence";
import { EditorialCheckpointModal } from "./EditorialCheckpointModal";
import type { EditorialCheckpointSpec } from "../utils/editorialCheckpoint";

const fieldClass =
  "w-full rounded-none border-b border-nous-border bg-transparent py-2 text-sm text-nous-text focus:outline-none focus:border-nous-text disabled:opacity-50";
const buttonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 border border-nous-border px-3 py-2 text-xs font-mono hover:bg-nous-surface focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-40 disabled:cursor-not-allowed";
const labelClass =
  "text-[10px] font-mono uppercase tracking-widest text-nous-subtle";
function Field({
  label,
  value,
  onChange,
  multiline = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
}) {
  return (
    <label className="block min-w-0">
      <span className={labelClass}>{label}</span>
      {multiline ? (
        <textarea
          className={fieldClass}
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <input
          className={fieldClass}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </label>
  );
}
const SECTIONS = [
  "Doctrine",
  "Campaign",
  "Audience",
  "Platforms",
  "Manifest",
] as const;
type Section = (typeof SECTIONS)[number];
export function LoomChamber({
  onNavigate,
  onCompose,
}: {
  onNavigate: (view: ViewMode) => void;
  onCompose?: (campaign: LoomCampaign, asset: LoomAsset) => void;
}) {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || "ghost_user";
  const [campaign, setCampaign] = useState<LoomCampaign | null>(null);
  const current = useRef<LoomCampaign | null>(null);
  const [saved, setSaved] = useState<LoomCampaign[]>([]);
  const [reusableAudiences, setReusableAudiences] = useState<
    LoomAudience[] | undefined
  >(undefined);
  const [doctrines, setDoctrines] = useState<BrandDoctrine[]>([]);
  const [section, setSection] = useState<Section>("Campaign");
  const [platform, setPlatform] = useState<LoomPlatform>("instagram");
  const [message, setMessage] = useState("Loading campaign archive…");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [checkpoint, setCheckpoint] = useState<EditorialCheckpointSpec | null>(
    null,
  );
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const generation = useRef(0);
  const mounted = useRef(true);
  const [assetOpen, setAssetOpen] = useState<string | null>(null);
  const [referenceTick, setReferenceTick] = useState(0);
  const library = {
    pocketItems: getLocalPocket(uid),
    previousZines: getLocalZines(uid),
    scryFindings: getLocalScryFindings(uid),
    treatments: getLocalTreatmentRecipes(uid),
  };
  const availableReferences: UniversalReference[] = [
    ...library.pocketItems.map((item) =>
      createUniversalReference({
        sourceType: "pocket_item",
        sourceId: item.id,
        sourceVersion: 1,
        displayLabel:
          item.content.zineTitle ||
          item.content.plateHeadline ||
          item.content.fileName ||
          item.content.textExcerpt?.slice(0, 72) ||
          "Pocket reference",
        intent: "material",
        fidelity: "interpretive",
        authorizedFields: ["metadata"],
        publicationPermission: false,
      }),
    ),
    ...library.previousZines.map((item) =>
      createUniversalReference({
        sourceType: "previous_zine",
        sourceId: item.id,
        sourceVersion: item.revisionNumber || 1,
        displayLabel: item.title,
        intent: "narrative",
        fidelity: "interpretive",
        authorizedFields: ["metadata"],
        publicationPermission: item.isPublic === true,
      }),
    ),
  ];
  void referenceTick;
  useEffect(() => {
    const refresh = () => setReferenceTick((t) => t + 1);
    window.addEventListener("mimi:local-archive-mutated", refresh);
    return () =>
      window.removeEventListener("mimi:local-archive-mutated", refresh);
  }, []);
  useEffect(() => {
    mounted.current = true;
    let cancelled = false;
    setLoadFailed(false);
    (async () => {
      const [campaigns, doctrineList, audienceLists, tailor] =
        await Promise.all([
          workspaceRecords.list<LoomCampaign>(uid, "campaigns"),
          workspaceRecords.list<BrandDoctrine>(uid, "brandDoctrines"),
          workspaceRecords.list<{ id: string; audiences: LoomAudience[] }>(
            uid,
            "loomAudiences",
          ),
          readSavedState<TailorDraft>(uid, "tailor"),
        ]);
      if (cancelled) return;
      const version = getLocalTasteVersions(uid)[0];
      const brand =
        tailor?.payload.calibration.brandIdentity ||
        version?.calibration.brandIdentity;
      const doctrine =
        doctrineList.sort((a, b) => b.updatedAt - a.updatedAt)[0] ||
        createDoctrine(
          uid,
          brand,
          version
            ? formatCanonicalRef({
                entityType: "tailor_directive",
                id: version.id,
                version: version.versionNumber,
              })
            : undefined,
        );
      const ordered = campaigns.sort((a, b) => b.updatedAt - a.updatedAt);
      const c =
        ordered[0] ||
        createCampaign(
          uid,
          doctrine,
          audienceLists[0]?.audiences || createAudiences(),
        );
      setReusableAudiences(audienceLists[0]?.audiences);
      setSaved(ordered);
      setDoctrines(doctrineList);
      setCampaign(c);
      current.current = c;
      setMessage(
        "Edits save to this device; account sync follows when available.",
      );
    })().catch((e) => {
      if (!cancelled) {
        setError(e.message);
        setLoadFailed(true);
      }
    });
    return () => {
      cancelled = true;
      mounted.current = false;
      generation.current++;
    };
  }, [uid, reload]);
  function commit(next: LoomCampaign) {
    current.current = next;
    setCampaign(next);
    setCheckpoint(null);
    setSaved((prev) => [next, ...prev.filter((c) => c.id !== next.id)]);
    setMessage("Saving campaign…");
    saveWorkspaceRecord(uid, "campaigns", next)
      .then(() => {
        if (
          mounted.current &&
          current.current?.revision === next.revision &&
          current.current?.id === next.id
        )
          setMessage(
            "Saved on this device. Account sync follows when available.",
          );
      })
      .catch((e) => {
        if (mounted.current) setError(e.message);
      });
  }
  function edit(
    patch: Partial<LoomCampaign>,
    action: string,
    foundation = false,
  ) {
    if (!current.current) return;
    const next = reviseCampaign(current.current, patch, action, foundation);
    if (foundation || patch.platforms) next.assets = compileManifest(next);
    commit(next);
  }
  function run(action: () => void) {
    try {
      setError("");
      action();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  function download(value: unknown, suffix: string, mime = "application/json") {
    const url = URL.createObjectURL(
      new Blob(
        [typeof value === "string" ? value : JSON.stringify(value, null, 2)],
        { type: mime },
      ),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download = `loom-${(campaign?.name || "campaign").replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-${suffix}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setMessage("Copied build specification.");
    } catch {
      setError("Clipboard unavailable. Export the brief to copy its contents.");
    }
  }
  async function reason(dossier?: PlatformDossier) {
    const c = current.current;
    if (!c) return;
    const revision = c.revision,
      token = ++generation.current;
    setBusy(true);
    setError("");
    try {
      if (!c.name.trim() || !c.source.intent.trim())
        throw new Error(
          "Add a campaign name and intention before requesting Mimi reasoning.",
        );
      if (dossier) {
        const fields = await reasonLoomDossier(c, dossier);
        if (generation.current !== token || !mounted.current) return;
        if (
          current.current?.id !== c.id ||
          current.current?.revision !== revision
        )
          throw new Error(
            "The campaign changed during reasoning. Your edits are preserved; request a fresh interpretation.",
          );
        commit(
          setDossier(c, {
            ...dossier,
            ...fields,
            origin: "model_generated",
            status: "proposed",
          }),
        );
      } else {
        const result = await reasonLoomSource(c);
        if (generation.current !== token || !mounted.current) return;
        if (
          current.current?.id !== c.id ||
          current.current?.revision !== revision
        )
          throw new Error(
            "The campaign changed during reasoning. Your edits are preserved; request a fresh interpretation.",
          );
        const next = reviseCampaign(
          c,
          {
            source: {
              ...c.source,
              thesis: result.thesis,
              thesisOrigin: "model_generated",
            },
            approaches: result.approaches.map((a) => ({
              ...a,
              id: `approach_${crypto.randomUUID()}`,
              status: "proposed",
            })),
          },
          "Mimi source interpretation",
          true,
        );
        next.assets = compileManifest(next);
        commit(next);
      }
    } catch (e) {
      if (mounted.current) setError((e as Error).message);
    } finally {
      if (mounted.current && generation.current === token) setBusy(false);
    }
  }
  if (!campaign)
    return (
      <div className="max-w-6xl mx-auto p-8">
        <p role="status">{message}</p>
        {error && <p role="alert">{error}</p>}
        {loadFailed && (
          <button
            className={buttonClass}
            onClick={() => {
              setError("");
              setReload((v) => v + 1);
            }}
          >
            Retry loading archive
          </button>
        )}
      </div>
    );
  const c = campaign;
  const dossier = c.dossiers.find((d) => d.platform === platform);
  const profileSpec = LOOM_PROFILES[platform];
  const completed = c.assets.filter((a) => a.status === "complete").length;
  const approvalBlockers = campaignBlockers(c);
  function reviewCampaign() {
    setCheckpoint({
      actionType: "generate",
      kicker: "THE LOOM / LIFT",
      title: "Approve the campaign build brief",
      summary: "Review the current campaign direction and production scope.",
      confirmLabel: "Approve build brief",
      cancelLabel: "Continue editing",
      scopeToken: `${c.id}@v${c.revision}`,
      consequenceNotice:
        "This records editorial approval. Production and public distribution remain manual.",
      facts: [
        { label: "Source", value: c.name },
        {
          label: "Doctrine",
          value: `${c.doctrine.name} · v${c.doctrine.revision}`,
        },
        {
          label: "Platform dossiers",
          value: `${c.dossiers.filter((d) => d.status === "approved" && dossierIsCurrent(c, d)).length} approved`,
        },
        {
          label: "Production",
          value: `${completed} of ${c.assets.length} tasks complete`,
        },
        {
          label: "Distribution",
          value: "Organic · no advertising account or spend",
        },
      ],
      blockers: approvalBlockers,
      warnings: [
        "Platform recommendations require verification before production.",
      ],
      canProceed: approvalBlockers.length === 0,
    });
  }
  const updateDossier = (patch: Partial<PlatformDossier>) => {
    if (dossier)
      commit(
        setDossier(c, {
          ...dossier,
          ...patch,
          revision: dossier.revision + 1,
          status: "proposed",
        }),
      );
  };
  const updateAudience = (id: string, patch: Partial<LoomAudience>) =>
    edit(
      {
        audiences: c.audiences.map((a) =>
          a.id === id ? { ...a, ...patch } : a,
        ),
      },
      "Updated audience intelligence",
      true,
    );
  function setReferences(references: UniversalReference[]) {
    const resolved = compileUniversalReferences({
      references,
      promptText: c.source.intent,
      library,
    });
    if (resolved.missingReferences.length)
      setError(resolved.missingReferences.map((r) => r.reason).join(" "));
    edit(
      {
        source: {
          ...c.source,
          references: resolved.resolved.map((r) => r.reference),
          concordanceManifest: resolved.manifest,
        },
      },
      "Updated Concordance sources",
      true,
    );
  }
  return (
    <section
      className="max-w-6xl mx-auto px-4 sm:px-8 lg:px-12 py-10 pb-28 text-nous-text"
      aria-label="The Loom campaign workspace"
    >
      <header className="border-b border-nous-border pb-8 flex flex-wrap gap-6 justify-between items-end">
        <div className="max-w-xl">
          <p className={`${labelClass} flex items-center gap-2`}>
            <Layers size={14} /> Chamber 14 / Campaign intelligence
          </p>
          <h1 className="font-serif text-5xl sm:text-6xl mt-4 italic">
            The Loom
          </h1>
          <p className="font-serif text-xl mt-4">
            One campaign. Multiple expressions.
          </p>
          <p className="text-sm text-nous-subtle mt-2">
            Translate creative intent into platform-native narratives and
            production-ready specifications.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            className={buttonClass}
            onClick={() =>
              download(exportLoomBrief(c), "build-brief.md", "text/markdown")
            }
          >
            <Download size={13} /> Build brief
          </button>
          <button
            className={buttonClass}
            onClick={() =>
              download(
                exportLoomJsonLd(c),
                "campaign.jsonld",
                "application/ld+json",
              )
            }
          >
            JSON-LD
          </button>
        </div>
      </header>
      <div className="flex flex-wrap items-center gap-3 py-5">
        <label className="flex-1 min-w-48">
          <span className="sr-only">Saved campaigns</span>
          <select
            className={fieldClass}
            value={c.id}
            disabled={busy}
            onChange={(e) => {
              const selected = saved.find((item) => item.id === e.target.value);
              if (selected) {
                setCampaign(selected);
                current.current = selected;
                setCheckpoint(null);
              }
            }}
          >
            {!saved.some((item) => item.id === c.id) && (
              <option value={c.id}>{c.name || "Untitled campaign"}</option>
            )}
            {saved.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name || "Untitled campaign"}
              </option>
            ))}
          </select>
        </label>
        <button
          className={buttonClass}
          disabled={busy}
          onClick={() => {
            commit(
              createCampaign(
                uid,
                doctrines[0] || c.doctrine,
                reusableAudiences,
              ),
            );
            setSection("Campaign");
          }}
        >
          <Plus size={13} /> New campaign
        </button>
        <span className={labelClass}>
          v{c.revision} / {c.status}
        </span>
      </div>
      <p className="text-xs text-nous-subtle" role="status">
        {busy ? "Mimi is reasoning about this campaign…" : message}
      </p>
      {error && (
        <div
          role="alert"
          className="my-4 border border-rose-500/40 p-3 text-sm"
        >
          {error}
          <button className="underline ml-3" onClick={() => setError("")}>
            Dismiss
          </button>
        </div>
      )}
      <nav
        className="flex gap-5 sm:gap-8 overflow-x-auto border-b border-nous-border mt-5"
        aria-label="Campaign sections"
      >
        {SECTIONS.map((s, i) => (
          <button
            key={s}
            aria-current={section === s ? "page" : undefined}
            onClick={() => setSection(s)}
            className={`min-h-12 whitespace-nowrap text-xs font-mono border-b-2 ${section === s ? "border-nous-text" : "border-transparent text-nous-subtle"}`}
          >
            0{i + 1} / {s}
          </button>
        ))}
      </nav>
      <div className="py-8 space-y-8">
        {section === "Doctrine" && (
          <>
            <div>
              <h2 className="font-serif text-3xl">A coherent foundation.</h2>
              <p className="text-sm text-nous-subtle mt-2">
                A versioned doctrine, inherited from Tailor Axis 10 when
                available. Save it for future campaigns; each campaign retains
                its own approved version.
              </p>
            </div>
            {doctrines.length > 0 && (
              <label className="block">
                <span className={labelClass}>Saved brand doctrine</span>
                <select
                  className={fieldClass}
                  value={c.doctrine.id}
                  onChange={(e) => {
                    const d = doctrines.find((d) => d.id === e.target.value);
                    if (d)
                      edit(
                        { doctrine: structuredClone(d) },
                        "Applied saved doctrine",
                        true,
                      );
                  }}
                >
                  {!doctrines.some((d) => d.id === c.doctrine.id) && (
                    <option value={c.doctrine.id}>{c.doctrine.name}</option>
                  )}
                  {doctrines.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} / v{d.revision}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-5">
              {(
                [
                  "name",
                  "thesis",
                  "proposition",
                  "visualPromise",
                  "contentPhilosophy",
                  "editorialPhilosophy",
                  "communityPhilosophy",
                  "differentiation",
                  "boundaries",
                  "typography",
                  "palette",
                ] as const
              ).map((key) => (
                <Field
                  key={key}
                  label={key.replace(/([A-Z])/g, " $1")}
                  value={c.doctrine[key]}
                  onChange={(value) =>
                    edit(
                      {
                        doctrine: {
                          ...c.doctrine,
                          [key]: value,
                          revision: c.doctrine.revision + 1,
                          updatedAt: Date.now(),
                        },
                      },
                      `Revised doctrine ${key}`,
                      true,
                    )
                  }
                />
              ))}
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                className={buttonClass}
                onClick={async () => {
                  try {
                    await saveWorkspaceRecord(
                      uid,
                      "brandDoctrines",
                      c.doctrine,
                    );
                    setDoctrines([
                      c.doctrine,
                      ...doctrines.filter((d) => d.id !== c.doctrine.id),
                    ]);
                    setMessage("Doctrine saved for future campaigns.");
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                Save reusable doctrine
              </button>
              <button
                className={buttonClass}
                onClick={() =>
                  edit(
                    {
                      doctrine: createDoctrine(uid, { brandName: "New brand" }),
                    },
                    "Started a separate brand doctrine",
                    true,
                  )
                }
              >
                New brand doctrine
              </button>
              <button
                className={buttonClass}
                onClick={() =>
                  run(() => {
                    const v = getLocalTasteVersions(uid)[0];
                    if (!v)
                      throw new Error(
                        "Save a Tailor calibration before applying Personal Tailor.",
                      );
                    edit(
                      {
                        personalTailor: {
                          sourceRef: formatCanonicalRef({
                            entityType: "tailor_directive",
                            id: v.id,
                            version: v.versionNumber,
                          }),
                          direction: JSON.stringify({
                            narrativeRegister: v.calibration.narrativeRegister,
                            editorialIntent: v.calibration.editorialIntent,
                            detailing: v.calibration.detailing,
                          }),
                        },
                      },
                      "Applied optional Personal Tailor",
                      true,
                    );
                  })
                }
              >
                Condition with Personal Tailor
              </button>
              {c.personalTailor && (
                <button
                  className={buttonClass}
                  onClick={() =>
                    edit(
                      { personalTailor: undefined },
                      "Removed Personal Tailor",
                      true,
                    )
                  }
                >
                  Remove Personal Tailor
                </button>
              )}
            </div>
            <p className="text-xs text-nous-subtle break-all">
              Doctrine:{" "}
              {formatCanonicalRef({
                entityType: "brand_doctrine",
                id: c.doctrine.id,
                version: c.doctrine.revision,
              })}
              {c.doctrine.sourceRef &&
                ` · Inherited from ${c.doctrine.sourceRef}`}
              {c.personalTailor &&
                ` · Personal Tailor: ${c.personalTailor.sourceRef}`}
            </p>
          </>
        )}
        {section === "Campaign" && (
          <>
            <div className="grid sm:grid-cols-3 gap-3">
              {(["ideate", "comprehend", "translate"] as const).map((mode) => (
                <button
                  key={mode}
                  className={`text-left border p-5 ${c.source.originMode === mode ? "border-nous-text bg-nous-surface" : "border-nous-border"}`}
                  aria-pressed={c.source.originMode === mode}
                  onClick={() =>
                    edit(
                      { source: { ...c.source, originMode: mode } },
                      "Changed campaign origin",
                      true,
                    )
                  }
                >
                  <span className="font-serif text-2xl capitalize">{mode}</span>
                  <span className="block text-xs text-nous-subtle mt-2">
                    {mode === "ideate"
                      ? "Begin with an objective or intention."
                      : mode === "comprehend"
                        ? "Read an existing concept and its references."
                        : "Give existing work a new audience and expression."}
                  </span>
                </button>
              ))}
            </div>
            <Field
              label="Campaign name"
              value={c.name}
              onChange={(name) => edit({ name }, "Renamed campaign", true)}
            />
            <Field
              label="Campaign intention / concept / references"
              value={c.source.intent}
              multiline
              onChange={(intent) =>
                edit(
                  { source: { ...c.source, intent } },
                  "Edited campaign intention",
                  true,
                )
              }
            />
            <div className="grid sm:grid-cols-2 gap-8">
              <Field
                label="Objective"
                value={c.source.objective}
                onChange={(objective) =>
                  edit(
                    { source: { ...c.source, objective } },
                    "Updated objective",
                    true,
                  )
                }
              />
              <Field
                label="Product entry point"
                value={c.source.entryPoint}
                onChange={(entryPoint) =>
                  edit(
                    { source: { ...c.source, entryPoint } },
                    "Updated entry point",
                    true,
                  )
                }
              />
            </div>
            <Field
              label="Source links and reference notes"
              multiline
              value={c.source.links}
              onChange={(links) =>
                edit(
                  { source: { ...c.source, links } },
                  "Updated source notes",
                  true,
                )
              }
            />
            <p className="text-xs text-nous-subtle">
              Links remain source pointers. Only selected Concordance metadata
              is read here; linked pages and image contents are not
              automatically analyzed.
            </p>
            <details className="border-y border-nous-border py-4">
              <summary className="cursor-pointer font-mono text-xs">
                Concordance / {c.source.references.length} selected references
              </summary>
              <div className="grid sm:grid-cols-2 gap-3 py-4 max-h-72 overflow-auto">
                {availableReferences.map((ref) => (
                  <label
                    key={`${ref.sourceType}:${ref.sourceId}`}
                    className="flex gap-3 items-start text-sm"
                  >
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={c.source.references.some(
                        (r) =>
                          r.sourceType === ref.sourceType &&
                          r.sourceId === ref.sourceId,
                      )}
                      onChange={(e) =>
                        setReferences(
                          e.target.checked
                            ? [...c.source.references, ref]
                            : c.source.references.filter(
                                (r) =>
                                  !(
                                    r.sourceType === ref.sourceType &&
                                    r.sourceId === ref.sourceId
                                  ),
                              ),
                        )
                      }
                    />
                    <span>
                      {ref.displayLabel}
                      <span className="block text-xs text-nous-subtle">
                        {ref.sourceType} · metadata only
                      </span>
                    </span>
                  </label>
                ))}
              </div>
              {!availableReferences.length && (
                <p className="text-sm py-3">
                  Save references in Pocket or create a Mimi edition to
                  reference them here.
                </p>
              )}
              <button
                className={buttonClass}
                onClick={() => onNavigate("archive")}
              >
                Open Pocket <ArrowRight size={13} />
              </button>
              <button
                className={`${buttonClass} ml-2`}
                onClick={() => setReferences(c.source.references)}
              >
                Refresh reference resolution
              </button>
            </details>
            <div className="flex flex-wrap gap-3">
              <button
                className={buttonClass}
                onClick={() =>
                  run(() => {
                    const thesis = compileThesis(c);
                    const approaches = c.approaches.map((a, i) => ({
                      ...a,
                      status: "proposed" as const,
                      hook:
                        [
                          c.name,
                          `${c.audiences.find((a) => a.selected)?.proofRequirement || "One intention. One visible result."}`,
                          `What does ${c.name.toLowerCase()} reveal about your creative practice?`,
                          `Move beyond ${c.audiences.find((a) => a.selected)?.friction.toLowerCase() || "a stalled idea"}.`,
                        ][i] || c.name,
                    }));
                    edit(
                      {
                        source: {
                          ...c.source,
                          thesis,
                          thesisOrigin: "local_template",
                        },
                        approaches,
                      },
                      "Compiled local source draft",
                      true,
                    );
                  })
                }
              >
                Compile local draft
              </button>
              <button
                className={buttonClass}
                disabled={busy}
                onClick={() => reason()}
              >
                <Sparkles size={13} /> Reason with Mimi
              </button>
            </div>
            <p className="text-xs text-nous-subtle">
              Local compilation uses editable editorial templates. Mimi
              reasoning uses your existing AI access and allowance. Both produce
              proposals for review.
            </p>
            <Field
              label={`Source campaign thesis / ${c.source.thesisOrigin.replaceAll("_", " ")}`}
              value={c.source.thesis}
              multiline
              onChange={(thesis) =>
                edit(
                  {
                    source: {
                      ...c.source,
                      thesis,
                      thesisOrigin: "user_declared",
                    },
                  },
                  "Revised source thesis",
                  true,
                )
              }
            />
            <div>
              <h3 className="font-serif text-2xl mb-4">Creative approaches</h3>
              <p className="text-xs text-nous-subtle mb-4">
                Approve multiple approaches to combine their direction in each
                platform brief.
              </p>
              <div className="grid sm:grid-cols-2 gap-5">
                {c.approaches.map((a) => (
                  <article
                    key={a.id}
                    className="border border-nous-border p-5 space-y-4"
                  >
                    <Field
                      label="Approach"
                      value={a.name}
                      onChange={(name) =>
                        edit(
                          {
                            approaches: c.approaches.map((x) =>
                              x.id === a.id
                                ? { ...x, name, status: "proposed" }
                                : x,
                            ),
                          },
                          "Revised creative approach",
                          true,
                        )
                      }
                    />
                    <Field
                      label="Angle"
                      value={a.angle}
                      onChange={(angle) =>
                        edit(
                          {
                            approaches: c.approaches.map((x) =>
                              x.id === a.id
                                ? { ...x, angle, status: "proposed" }
                                : x,
                            ),
                          },
                          "Revised creative angle",
                          true,
                        )
                      }
                    />
                    <Field
                      label="Hook"
                      value={a.hook}
                      onChange={(hook) =>
                        edit(
                          {
                            approaches: c.approaches.map((x) =>
                              x.id === a.id
                                ? { ...x, hook, status: "proposed" }
                                : x,
                            ),
                          },
                          "Revised creative hook",
                          true,
                        )
                      }
                    />
                    <div className="flex flex-wrap gap-2">
                      {(["approved", "rejected", "proposed"] as const).map(
                        (status) => (
                          <button
                            key={status}
                            className={buttonClass}
                            aria-pressed={a.status === status}
                            onClick={() =>
                              edit(
                                {
                                  approaches: c.approaches.map((x) =>
                                    x.id === a.id ? { ...x, status } : x,
                                  ),
                                },
                                `Approach ${status}`,
                                true,
                              )
                            }
                          >
                            {a.status === status && <Check size={12} />}
                            {status === "proposed"
                              ? "Revisit"
                              : status === "approved"
                                ? "Approve"
                                : "Reject"}
                          </button>
                        ),
                      )}
                    </div>
                  </article>
                ))}
              </div>
            </div>
          </>
        )}
        {section === "Audience" && (
          <>
            <div>
              <h2 className="font-serif text-3xl">Who will find a way in?</h2>
              <p className="text-sm text-nous-subtle mt-2">
                Editable motivations and entry points. Platform affinities are
                hypotheses to test.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <button
                className={buttonClass}
                onClick={() =>
                  updateAudienceList([
                    ...c.audiences,
                    {
                      ...createAudiences()[0],
                      name: "New audience",
                      selected: false,
                    },
                  ])
                }
              >
                <Plus size={13} /> Add audience
              </button>
              <button
                className={buttonClass}
                onClick={async () => {
                  try {
                    await saveWorkspaceRecord(uid, "loomAudiences", {
                      id: "loom_audience_matrix",
                      audiences: c.audiences,
                    });
                    setReusableAudiences(c.audiences);
                    setMessage("Audience matrix saved for reuse.");
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                Save reusable matrix
              </button>
              <button
                className={buttonClass}
                onClick={async () => {
                  try {
                    const records = await workspaceRecords.list<{
                      id: string;
                      audiences: LoomAudience[];
                    }>(uid, "loomAudiences");
                    if (!records.length)
                      throw new Error("Save a reusable audience matrix first.");
                    updateAudienceList(records[0].audiences);
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              >
                Load saved matrix
              </button>
            </div>
            <div className="space-y-4">
              {c.audiences.map((a) => (
                <details key={a.id} className="border border-nous-border p-5">
                  <summary className="cursor-pointer">
                    <span className="font-serif text-xl">{a.name}</span>
                    <span className="text-xs text-nous-subtle ml-3">
                      {a.selected ? "Selected" : "Not selected"} ·{" "}
                      {a.entryPoint}
                    </span>
                  </summary>
                  <div className="mt-5 space-y-5">
                    <label className="flex gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={a.selected}
                        onChange={(e) =>
                          updateAudience(a.id, { selected: e.target.checked })
                        }
                      />
                      Include in this campaign
                    </label>
                    <div className="grid sm:grid-cols-2 gap-5">
                      {(
                        [
                          "name",
                          "attractionVector",
                          "friction",
                          "entryPoint",
                          "motivationalLanguage",
                          "objection",
                          "proofRequirement",
                          "activationEvent",
                          "platformAffinity",
                        ] as const
                      ).map((key) => (
                        <Field
                          key={key}
                          label={key.replace(/([A-Z])/g, " $1")}
                          value={a[key]}
                          onChange={(value) =>
                            updateAudience(a.id, { [key]: value })
                          }
                        />
                      ))}
                      <label>
                        <span className={labelClass}>Awareness stage</span>
                        <select
                          className={fieldClass}
                          value={a.awareness}
                          onChange={(e) =>
                            updateAudience(a.id, {
                              awareness: e.target
                                .value as LoomAudience["awareness"],
                            })
                          }
                        >
                          {[
                            "unfamiliar",
                            "problem-aware",
                            "product-aware",
                            "returning",
                          ].map((stage) => (
                            <option key={stage}>{stage}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          </>
        )}
        {section === "Platforms" && (
          <>
            <div>
              <h2 className="font-serif text-3xl">Independent expressions.</h2>
              <p className="text-sm text-nous-subtle mt-2">
                Every platform has its own hypothesis, narrative mechanics and
                production plan.
              </p>
            </div>
            <div className="flex flex-wrap gap-4">
              {Object.values(LOOM_PROFILES).map((p) => (
                <label key={p.id} className="text-sm flex gap-2">
                  <input
                    type="checkbox"
                    checked={c.platforms.includes(p.id)}
                    onChange={(e) =>
                      edit(
                        {
                          platforms: e.target.checked
                            ? [...c.platforms, p.id]
                            : c.platforms.filter((id) => id !== p.id),
                        },
                        "Changed distribution platforms",
                        false,
                      )
                    }
                  />
                  {p.name}
                </label>
              ))}
            </div>
            <nav
              className="flex gap-2 overflow-x-auto"
              aria-label="Platform dossiers"
            >
              {Object.values(LOOM_PROFILES)
                .filter((p) => c.platforms.includes(p.id))
                .map((p) => (
                  <button
                    key={p.id}
                    className={buttonClass}
                    aria-pressed={platform === p.id}
                    onClick={() => setPlatform(p.id)}
                  >
                    {p.name}
                  </button>
                ))}
            </nav>
            {c.platforms.includes(platform) ? (
              <>
                <div className="border-l-2 border-nous-text pl-5">
                  <p className={labelClass}>
                    {profileSpec.name} / profile v{profileSpec.version}
                  </p>
                  <h3 className="font-serif text-4xl mt-2">
                    {profileSpec.title}
                  </h3>
                  <p className="text-xs text-nous-subtle mt-3">
                    Verification pending. These are editorial recommendations;
                    no verified platform requirements are asserted.
                  </p>
                  {profileSpec.recommendations.map((r) => (
                    <p className="text-sm mt-2" key={r}>
                      {r}
                    </p>
                  ))}
                  <div className="mt-3">
                    {profileSpec.sources.map((s) => (
                      <a
                        key={s.url}
                        className="underline text-xs"
                        href={s.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {s.title}
                      </a>
                    ))}
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <button
                    className={buttonClass}
                    onClick={() =>
                      run(() =>
                        commit(setDossier(c, compileDossier(c, platform))),
                      )
                    }
                  >
                    {dossier
                      ? "Regenerate local dossier"
                      : "Compile platform dossier"}
                  </button>
                  <button
                    className={buttonClass}
                    disabled={busy}
                    onClick={() =>
                      run(() => {
                        const draft = compileDossier(c, platform);
                        void reason(draft);
                      })
                    }
                  >
                    <Sparkles size={13} /> Reason for {profileSpec.name}
                  </button>
                  {dossier && (
                    <button
                      className={buttonClass}
                      onClick={() =>
                        download(dossier, `${platform}-dossier.json`)
                      }
                    >
                      Export dossier
                    </button>
                  )}
                </div>
                {dossier && (
                  <article className="space-y-5">
                    <p className={labelClass}>
                      {dossier.status} · {dossier.origin.replaceAll("_", " ")} ·
                      v{dossier.revision}
                      {!dossierIsCurrent(c, dossier) &&
                        " · Foundation changed — regenerate before approval"}
                    </p>
                    <div className="grid sm:grid-cols-2 gap-6">
                      {DOSSIER_TEXT_FIELDS.map((key) => (
                        <Field
                          key={key}
                          label={key.replace(/([A-Z])/g, " $1")}
                          value={dossier[key]}
                          multiline
                          onChange={(value) => updateDossier({ [key]: value })}
                        />
                      ))}
                    </div>
                    <div className="flex gap-3">
                      <button
                        className={buttonClass}
                        disabled={!dossierIsCurrent(c, dossier)}
                        onClick={() =>
                          commit(
                            setDossier(c, { ...dossier, status: "approved" }),
                          )
                        }
                      >
                        <Check size={13} /> Approve dossier
                      </button>
                      <button
                        className={buttonClass}
                        onClick={() =>
                          commit(
                            setDossier(c, { ...dossier, status: "rejected" }),
                          )
                        }
                      >
                        Reject dossier
                      </button>
                      <button
                        className={buttonClass}
                        onClick={() => copy(JSON.stringify(dossier, null, 2))}
                      >
                        <Copy size={13} /> Copy specification
                      </button>
                    </div>
                    <p className="text-xs text-nous-subtle">
                      Approval compiles this dossier’s requirements into the
                      shared production manifest.
                    </p>
                  </article>
                )}
              </>
            ) : (
              <p className="text-sm">
                Select a platform above, then open its dossier.
              </p>
            )}
          </>
        )}
        {section === "Manifest" && (
          <>
            <div className="flex flex-wrap gap-4 justify-between items-end">
              <div>
                <h2 className="font-serif text-3xl">What needs to exist.</h2>
                <p className="text-sm text-nous-subtle mt-2">
                  Shared masters are produced once. Derivatives retain their
                  campaign, audience and approach relationships.
                </p>
              </div>
              <button
                className={buttonClass}
                onClick={() => download(c.assets, "manifest.json")}
              >
                Export manifest
              </button>
            </div>
            <div>
              <p className={labelClass}>
                {completed} of {c.assets.length} production tasks complete
              </p>
              <progress
                className="w-full h-1 mt-3 accent-current"
                max={c.assets.length || 1}
                value={completed}
                aria-label="Campaign production progress"
              />
            </div>
            {!c.assets.length && (
              <p className="text-sm py-8">
                Approve a current platform dossier to compile its production
                requirements.
              </p>
            )}
            <div className="space-y-3">
              {c.assets.map((a) => (
                <article key={a.id} className="border border-nous-border">
                  <button
                    className="w-full text-left p-5 flex gap-4 justify-between items-center"
                    aria-expanded={assetOpen === a.id}
                    onClick={() =>
                      setAssetOpen(assetOpen === a.id ? null : a.id)
                    }
                  >
                    <span>
                      <span className="font-serif text-xl">{a.name}</span>
                      <span className="block text-xs text-nous-subtle mt-1">
                        {a.chamber} ·{" "}
                        {a.platforms
                          .map((p) => LOOM_PROFILES[p].name)
                          .join(" / ")}{" "}
                        · {a.status.replace("_", " ")}
                      </span>
                    </span>
                    <span className={labelClass}>{a.action}</span>
                  </button>
                  {assetOpen === a.id && (
                    <div className="border-t border-nous-border p-5 space-y-5">
                      <p className="text-xs text-nous-subtle">
                        {a.masterAssetId
                          ? `Derivative of ${c.assets.find((master) => master.id === a.masterAssetId)?.name}`
                          : "Shared master / campaign source"}{" "}
                        · Dependencies:{" "}
                        {a.dependencies
                          .map((id) => c.assets.find((x) => x.id === id)?.name)
                          .join(", ") || "None"}
                      </p>
                      <div className="grid sm:grid-cols-2 gap-5">
                        {Object.entries(a.specification).map(([key, value]) => (
                          <Field
                            key={key}
                            label={key.replace(/([A-Z])/g, " $1")}
                            value={value}
                            multiline
                            onChange={(value) =>
                              run(() => {
                                const next = updateAssetStatus(c, a.id, "todo");
                                commit({
                                  ...next,
                                  assets: next.assets.map((x) =>
                                    x.id === a.id
                                      ? {
                                          ...x,
                                          specification: {
                                            ...x.specification,
                                            [key]: value,
                                          },
                                        }
                                      : x,
                                  ),
                                });
                              })
                            }
                          />
                        ))}
                      </div>
                      <Field
                        label="Produced asset reference / location"
                        value={a.outputRef}
                        onChange={(outputRef) =>
                          edit(
                            {
                              assets: c.assets.map((x) =>
                                x.id === a.id ? { ...x, outputRef } : x,
                              ),
                            },
                            "Linked produced asset",
                          )
                        }
                      />
                      <div className="flex flex-wrap gap-3">
                        <label className="text-xs">
                          Production status{" "}
                          <select
                            className={fieldClass}
                            value={a.status}
                            onChange={(e) =>
                              run(() =>
                                commit(
                                  updateAssetStatus(
                                    c,
                                    a.id,
                                    e.target.value as LoomAsset["status"],
                                  ),
                                ),
                              )
                            }
                          >
                            {["todo", "in_progress", "complete"].map((s) => (
                              <option key={s} value={s}>
                                {s.replace("_", " ")}
                              </option>
                            ))}
                          </select>
                        </label>
                        {onCompose && !a.key.startsWith('video:') && ['Create','Adapt','Write'].includes(a.action) && <button className={buttonClass} onClick={()=>onCompose(c,a)}>Compose</button>}
                        <button
                          className={buttonClass}
                          onClick={() => copy(assetBuildBrief(c, a))}
                        >
                          Copy production brief
                        </button>
                        <button
                          className={buttonClass}
                          onClick={() =>
                            run(() => {
                              const brief = assetBuildBrief(c, a);
                              if (
                                a.chamber === "Studio" ||
                                a.chamber === "Scribe"
                              ) {
                                localStorage.setItem(
                                  "mimi_pending_studio_prompt",
                                  brief,
                                );
                                onNavigate("studio");
                              } else {
                                void copy(brief);
                                onNavigate(
                                  a.chamber === "Pocket"
                                    ? "archive"
                                    : "darkroom",
                                );
                              }
                            })
                          }
                        >
                          {a.chamber === "Studio" || a.chamber === "Scribe"
                            ? "Send brief to Studio"
                            : `Copy brief & open ${a.chamber}`}{" "}
                          <ArrowRight size={13} />
                        </button>
                      </div>
                      <p className="text-xs break-all text-nous-subtle">
                        Campaign {a.campaignId} · Approaches{" "}
                        {a.approachIds.join(", ")} · Audiences{" "}
                        {a.audienceIds.join(", ")} · Dossiers{" "}
                        {a.dossierIds.join(", ")}
                      </p>
                    </div>
                  )}
                </article>
              ))}
            </div>
            <div className="border-t border-nous-border pt-6">
              <button className={buttonClass} onClick={reviewCampaign}>
                Lift / Review campaign <ArrowRight size={13} />
              </button>
              <p className="text-xs text-nous-subtle mt-3">
                Approve the brief when every selected platform has a current,
                reviewed interpretation. Production can continue after editorial
                approval.
              </p>
            </div>
            <details className="py-4">
              <summary className="text-xs font-mono cursor-pointer">
                Revision journal / {c.history.length} decisions
              </summary>
              <ol className="text-xs space-y-2 py-4">
                {c.history
                  .slice()
                  .reverse()
                  .map((h, i) => (
                    <li key={`${h.revision}-${i}`}>
                      v{h.revision} · {h.action} ·{" "}
                      {new Date(h.at).toLocaleString()}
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
              spec.scopeToken !==
                `${current.current?.id}@v${current.current?.revision}` ||
              campaignBlockers(c).length
            )
              throw new Error(
                "The reviewed campaign changed. Open Lift again.",
              );
            const approved = reviseCampaign(
              c,
              {},
              "Lift approved campaign build brief",
            );
            commit({ ...approved, status: "approved" });
          })
        }
      />
    </section>
  );
  function updateAudienceList(audiences: LoomAudience[]) {
    edit({ audiences }, "Updated reusable audience matrix", true);
  }
}
