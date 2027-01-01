import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  FileJson,
  Sparkles,
  Upload,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import type {
  DollPassportCastingPlate,
  DollRecord,
  MonographEnclosureManifest,
  ZineMetadata,
} from '../types';
import {
  BIOFRAGMENT_CASTING_REPERTOIRE,
  BIOFRAGMENT_CASTING_ROADMAP,
  CASTING_LIKENESS_DIRECTIONS,
  CASTING_SEASONS,
  CASTING_SYMBOLIC_REGISTERS,
  buildCastingPresetJson,
  compileCastingPresetPrompt,
  type CastingLikenessDirectionId,
  type CastingSeason,
  type CastingSymbolicRegisterId,
} from '../data/biofragmentCastingRepertoire';
import { fetchCompleteDolls, saveCompleteDoll } from '../services/workspaceRecords';
import { DOLL_CABINET_UPDATED_EVENT } from '../services/localArchive';
import {
  attachUploadedImageToDollPassport,
  buildAutoDollRecordFromMention,
  formatAutoDollDisplayName,
  getApprovedManifestations,
  normalizeDollMentionKey,
  resolveDollConditioningImageUrl,
} from '../utils/dollPassport';
import { normalizeUploadedImageFile } from '../utils/imageNormalization';
import { buildEnclosureHandoffPayload } from '../utils/monographEnclosure';
import { createUniversalReference } from '../utils/universalReferenceCompiler';
import {
  UseDollPassportModal,
  UseDollPassportTag,
  loadPrivatePassportCastOverrides,
  removePrivatePassportCastOverride,
  savePrivatePassportCastOverride,
} from './UseDollPassportModal';

interface BiofragmentCastingOfficeProps {
  plate: DollPassportCastingPlate;
  uid: string;
  sourceZine?: ZineMetadata;
  enclosure?: MonographEnclosureManifest;
  onCastInStudio: () => void;
  onOpenDollPassport: () => void;
}

const PROGRESSION_STEPS = [
  'Manifestation',
  'Accession',
  'Construction',
  'Symbolism',
  'Worldbuilding',
] as const;

export const BiofragmentCastingOffice: React.FC<BiofragmentCastingOfficeProps> = ({
  plate,
  uid,
  sourceZine,
  enclosure,
  onCastInStudio,
  onOpenDollPassport,
}) => {
  const [dolls, setDolls] = useState<DollRecord[]>([]);
  const [selectedChoiceKey, setSelectedChoiceKey] = useState<string>('new_doll');
  const [customTag, setCustomTag] = useState<string>(plate.defaultDollPlaceholder || '*Mimi');
  const [activePlateId, setActivePlateId] = useState<string>(
    BIOFRAGMENT_CASTING_REPERTOIRE[0].id
  );
  const [likenessDirection, setLikenessDirection] = useState<CastingLikenessDirectionId>(
    'portrait_faithful'
  );
  const [selectedRegisters, setSelectedRegisters] = useState<CastingSymbolicRegisterId[]>(
    BIOFRAGMENT_CASTING_REPERTOIRE[0].defaultSymbolicRegisters
  );
  const [season, setSeason] = useState<CastingSeason>(
    BIOFRAGMENT_CASTING_REPERTOIRE[0].defaultSeason
  );
  const [editedPrompt, setEditedPrompt] = useState<string>('');
  const [hasManuallyEditedPrompt, setHasManuallyEditedPrompt] = useState<boolean>(false);
  const [copiedBrief, setCopiedBrief] = useState<boolean>(false);
  const [copiedJson, setCopiedJson] = useState<boolean>(false);
  const [stagedNotice, setStagedNotice] = useState<boolean>(false);
  const [passportFeedback, setPassportFeedback] = useState<string | null>(null);
  const [isSyncingPassport, setIsSyncingPassport] = useState<boolean>(false);
  const [showRoadmap, setShowRoadmap] = useState<boolean>(false);
  const [isFaceModalOpen, setIsFaceModalOpen] = useState<boolean>(false);
  const [castOverrides, setCastOverrides] = useState<Record<string, string>>(() =>
    loadPrivatePassportCastOverrides(uid)
  );

  const createNewDollInputRef = useRef<HTMLInputElement | null>(null);
  const attachToExistingInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setCastOverrides(loadPrivatePassportCastOverrides(uid));
  }, [uid]);

  useEffect(() => {
    let cancelled = false;
    const loadDolls = () => {
      void fetchCompleteDolls(uid)
        .then((records) => {
          if (cancelled) return;
          setDolls(records);
          if (records.length > 0) {
            setSelectedChoiceKey((prev) => {
              if (prev && prev !== 'new_doll') {
                const dollIdPart = prev.split('::')[0];
                if (records.some((r) => r.id === dollIdPart)) return prev;
              }
              const primary = records[0];
              const activeManif = primary.activeManifestationId
                ? getApprovedManifestations(primary).find(
                    (m) => m.id === primary.activeManifestationId
                  )
                : undefined;
              return activeManif ? `${primary.id}::${activeManif.id}` : primary.id;
            });
          }
        })
        .catch(() => {
          if (!cancelled) setDolls([]);
        });
    };
    loadDolls();
    window.addEventListener(DOLL_CABINET_UPDATED_EVENT, loadDolls);
    return () => {
      cancelled = true;
      window.removeEventListener(DOLL_CABINET_UPDATED_EVENT, loadDolls);
    };
  }, [uid]);

  const activePlate = useMemo(
    () =>
      BIOFRAGMENT_CASTING_REPERTOIRE.find((item) => item.id === activePlateId) ||
      BIOFRAGMENT_CASTING_REPERTOIRE[0],
    [activePlateId]
  );

  const passportOptions = useMemo(() => {
    const opts: Array<{
      key: string;
      label: string;
      doll: DollRecord;
      manifestationId?: string;
      previewUrl?: string;
    }> = [];
    for (const d of dolls) {
      const canonicalPreview = resolveDollConditioningImageUrl(d, null);
      opts.push({
        key: d.id,
        label: `${d.name} (${d.starTag || `*${d.name}`}) · Canonical`,
        doll: d,
        previewUrl: canonicalPreview,
      });
      for (const m of getApprovedManifestations(d)) {
        opts.push({
          key: `${d.id}::${m.id}`,
          label: `${d.name} (${d.starTag || `*${d.name}`}) · ${m.label}`,
          doll: d,
          manifestationId: m.id,
          previewUrl: m.derivativeAssetUrl || canonicalPreview,
        });
      }
    }
    return opts;
  }, [dolls]);

  const activeOption = useMemo(
    () => passportOptions.find((o) => o.key === selectedChoiceKey) || null,
    [passportOptions, selectedChoiceKey]
  );

  const resolvedTag = useMemo(() => {
    if (activeOption) {
      const raw = (activeOption.doll.starTag || `*${activeOption.doll.name}`).trim();
      return raw.startsWith('*') ? raw : `*${raw}`;
    }
    const clean = customTag.trim();
    if (!clean) return '*Mimi';
    return clean.startsWith('*') || clean.startsWith('@') ? clean : `*${clean}`;
  }, [activeOption, customTag]);

  const resolvedName = useMemo(() => {
    if (activeOption) return activeOption.doll.name;
    const stripped = resolvedTag.replace(/^[*@]+/, '').trim();
    return stripped ? formatAutoDollDisplayName(stripped) : 'Your Mimi';
  }, [activeOption, resolvedTag]);

  const compiledPrompt = useMemo(
    () =>
      compileCastingPresetPrompt({
        plate: activePlate,
        dollTag: resolvedTag,
        dollName: resolvedName,
        season,
        likenessDirection,
        symbolicRegisters: selectedRegisters,
      }),
    [activePlate, resolvedTag, resolvedName, season, likenessDirection, selectedRegisters]
  );

  const livePrompt = hasManuallyEditedPrompt ? editedPrompt : compiledPrompt;

  const presetJsonObject = useMemo(
    () =>
      buildCastingPresetJson({
        plate: activePlate,
        characterRef: activeOption
          ? activeOption.manifestationId
            ? `${activeOption.doll.id}::${activeOption.manifestationId}`
            : activeOption.doll.id
          : resolvedTag,
        season,
        likenessDirection,
        symbolicRegisters: selectedRegisters,
      }),
    [activePlate, activeOption, resolvedTag, season, likenessDirection, selectedRegisters]
  );

  const activeLikenessSpec = useMemo(
    () =>
      CASTING_LIKENESS_DIRECTIONS.find((l) => l.id === likenessDirection) ||
      CASTING_LIKENESS_DIRECTIONS[0],
    [likenessDirection]
  );

  const activeRegisterSpecs = useMemo(
    () =>
      selectedRegisters
        .map((id) => CASTING_SYMBOLIC_REGISTERS.find((r) => r.id === id))
        .filter((r): r is (typeof CASTING_SYMBOLIC_REGISTERS)[number] => Boolean(r)),
    [selectedRegisters]
  );

  const selectionContextSummary = useMemo(() => {
    const regNames =
      activeRegisterSpecs.length > 0
        ? activeRegisterSpecs.map((r) => r.label).join(' + ')
        : 'Minimalist';
    return `${activePlate.title} · ${season} · ${activeLikenessSpec.label} · ${regNames}`;
  }, [activePlate.title, season, activeLikenessSpec.label, activeRegisterSpecs]);

  const canMintAutoDollFromTag = useMemo(() => {
    if (activeOption) return false;
    const clean = customTag.trim().replace(/^[*@]+/, '');
    if (clean.length < 2) return false;
    const key = normalizeDollMentionKey(clean);
    if (!key || key === 'mimi') return false;
    return !dolls.some(
      (d) =>
        normalizeDollMentionKey(d.name) === key ||
        normalizeDollMentionKey(d.starTag || '') === key ||
        (d.aliases || []).some((a) => normalizeDollMentionKey(a) === key)
    );
  }, [activeOption, customTag, dolls]);

  const handleSelectPlate = (plateId: string) => {
    const next = BIOFRAGMENT_CASTING_REPERTOIRE.find((item) => item.id === plateId);
    if (!next) return;
    setActivePlateId(next.id);
    setSelectedRegisters(next.defaultSymbolicRegisters);
    setSeason(next.defaultSeason);
    setHasManuallyEditedPrompt(false);
    setPassportFeedback(null);
  };

  const handleToggleRegister = (registerId: CastingSymbolicRegisterId) => {
    setSelectedRegisters((prev) =>
      prev.includes(registerId)
        ? prev.filter((id) => id !== registerId)
        : [...prev, registerId]
    );
    setHasManuallyEditedPrompt(false);
  };

  const handleCopyBrief = async () => {
    try {
      await navigator.clipboard.writeText(livePrompt);
      setCopiedBrief(true);
      window.setTimeout(() => setCopiedBrief(false), 1800);
    } catch {
      // clipboard denied
    }
  };

  const handleCopyPresetJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(presetJsonObject, null, 2));
      setCopiedJson(true);
      window.setTimeout(() => setCopiedJson(false), 1800);
    } catch {
      // clipboard denied
    }
  };

  const handleMintAutoDollFromTag = async () => {
    const clean = customTag.trim().replace(/^[*@]+/, '');
    if (!clean || isSyncingPassport) return;
    setIsSyncingPassport(true);
    setPassportFeedback(null);
    try {
      const newDoll = buildAutoDollRecordFromMention({
        mention: {
          rawToken: customTag.trim(),
          handle: clean,
          displayName: formatAutoDollDisplayName(clean),
          starTag: `*${clean}`,
          contextExcerpt: selectionContextSummary,
        },
        uid,
        editionSlug: sourceZine?.slug || 'omni-loop-001-origin-fragment',
        editionTitle: sourceZine?.title || 'Biofragment Merge',
      });
      const updated = await saveCompleteDoll(uid, newDoll);
      setDolls(updated);
      setSelectedChoiceKey(newDoll.id);
      setHasManuallyEditedPrompt(false);
      setPassportFeedback(
        `Private Doll "${newDoll.name}" created from ${activePlate.code}. Account avatar unchanged.`
      );
    } catch {
      setPassportFeedback('Could not create Doll right now. Please try again.');
    } finally {
      setIsSyncingPassport(false);
    }
  };

  /**
   * Auto-creates a brand-new private Doll Passport record exclusively from this zine selection
   * and uploaded portrait — never mutating any existing Doll or account profile avatar.
   */
  const handleUploadCreateNewDoll = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isSyncingPassport) return;
    setIsSyncingPassport(true);
    setPassportFeedback(null);
    let normalized: Awaited<ReturnType<typeof normalizeUploadedImageFile>>;
    try {
      normalized = await normalizeUploadedImageFile(file, {
        maxEdge: 1280,
        quality: 0.86,
        maxBytes: 420_000,
      });
    } catch {
      setPassportFeedback('Could not read that portrait. Try JPG, PNG, WebP, or HEIC.');
      setIsSyncingPassport(false);
      return;
    }

    try {
      const cleanCustom = customTag.trim().replace(/^[*@]+/, '');
      const useCustomMention =
        !activeOption &&
        cleanCustom.length >= 2 &&
        normalizeDollMentionKey(cleanCustom) !== 'mimi';

      const attached = attachUploadedImageToDollPassport({
        dataUrl: normalized.dataUrl,
        fileName: normalized.fileName || file.name,
        uid,
        targetDoll: null,
        slotLabel: selectionContextSummary,
        editionSlug: sourceZine?.slug || 'omni-loop-001-origin-fragment',
        editionTitle: sourceZine?.title || 'Biofragment Merge',
        autoMention: useCustomMention
          ? {
              rawToken: customTag.trim(),
              handle: cleanCustom,
              displayName: formatAutoDollDisplayName(cleanCustom),
              starTag: `*${cleanCustom}`,
              contextExcerpt: selectionContextSummary,
            }
          : undefined,
      });

      const stampedDoll: DollRecord = {
        ...attached.doll,
        narrativeDossier: attached.doll.narrativeDossier
          ? `${attached.doll.narrativeDossier} Cast privately from ${selectionContextSummary}.`
          : `Cast privately from Biofragment Merge · ${selectionContextSummary}.`,
      };

      const updated = await saveCompleteDoll(uid, stampedDoll);
      setDolls(updated);
      setSelectedChoiceKey(`${stampedDoll.id}::${attached.manifestation.id}`);
      setHasManuallyEditedPrompt(false);
      setPassportFeedback(
        `New private Doll "${stampedDoll.name}" created from your portrait & casting selection.`
      );
    } catch (saveErr) {
      setPassportFeedback(
        saveErr instanceof Error && saveErr.message
          ? saveErr.message
          : 'Could not save that Doll to your Passport right now.'
      );
    } finally {
      setIsSyncingPassport(false);
    }
  };

  /**
   * Explicitly attaches a portrait upload as a new private manifestation on the currently selected Doll.
   */
  const handleUploadToExistingDoll = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !activeOption || isSyncingPassport) return;
    setIsSyncingPassport(true);
    setPassportFeedback(null);
    let normalized: Awaited<ReturnType<typeof normalizeUploadedImageFile>>;
    try {
      normalized = await normalizeUploadedImageFile(file, {
        maxEdge: 1280,
        quality: 0.86,
        maxBytes: 420_000,
      });
    } catch {
      setPassportFeedback('Could not read that portrait. Try JPG, PNG, WebP, or HEIC.');
      setIsSyncingPassport(false);
      return;
    }

    try {
      const attached = attachUploadedImageToDollPassport({
        dataUrl: normalized.dataUrl,
        fileName: normalized.fileName || file.name,
        uid,
        targetDoll: activeOption.doll,
        slotLabel: selectionContextSummary,
        editionSlug: sourceZine?.slug || 'omni-loop-001-origin-fragment',
        editionTitle: sourceZine?.title || 'Biofragment Merge',
      });
      const updated = await saveCompleteDoll(uid, attached.doll);
      setDolls(updated);
      setSelectedChoiceKey(`${attached.doll.id}::${attached.manifestation.id}`);
      setHasManuallyEditedPrompt(false);
      setPassportFeedback(
        `Portrait added as a private manifestation on ${attached.doll.name}.`
      );
    } catch (saveErr) {
      setPassportFeedback(
        saveErr instanceof Error && saveErr.message
          ? saveErr.message
          : 'Could not save that study to your Doll Passport right now.'
      );
    } finally {
      setIsSyncingPassport(false);
    }
  };

  const handleCastInStudio = () => {
    try {
      localStorage.setItem('mimi_pending_studio_prompt', livePrompt);
      sessionStorage.setItem(
        'mimi_pending_casting_preset_json',
        JSON.stringify(presetJsonObject)
      );
      if (sourceZine) {
        const handoff = buildEnclosureHandoffPayload({
          mode: 'reinterpret',
          zine: sourceZine,
          enclosure,
          preferredDollId: activeOption?.doll.id,
          preferredManifestationId: activeOption?.manifestationId,
          overridePromptSeed: livePrompt,
        });
        sessionStorage.setItem(
          'mimi_pending_enclosure_handoff',
          JSON.stringify({
            ...handoff,
            castingSceneTitle: activePlate.code,
            castingScenePrompt: livePrompt,
            castingSceneImageUrl: activePlate.referenceImageUrl,
            treatmentRecipeIds: activePlate.recommendedRecipeId
              ? [activePlate.recommendedRecipeId]
              : handoff.treatmentRecipeIds,
          })
        );
      } else {
        sessionStorage.setItem(
          'mimi_pending_enclosure_handoff',
          JSON.stringify({
            version: 1 as const,
            mode: 'reinterpret' as const,
            sourceEditionId: activePlate.presetId,
            sourceEditionSlug: 'omni-loop-001-origin-fragment',
            sourceEditionTitle: activePlate.title,
            imprintName: 'Omni Loop House Press',
            enclosureUrn: `urn:mimi:casting:${activePlate.presetId}@v1`,
            attributionNote: `Casting Office selection: ${selectionContextSummary}.`,
            createdAtIso: new Date().toISOString(),
            promptSeed: livePrompt,
            treatmentRecipeIds: [activePlate.recommendedRecipeId],
            foundryPresetIds: [],
            wardrobeCues: [
              {
                id: `wardrobe_${activePlate.id}`,
                label: activePlate.wardrobeCue,
                materialNote: activePlate.lightingCue,
              },
            ],
            castingScenePrompt: livePrompt,
            castingSceneTitle: activePlate.code,
            castingSceneImageUrl: activePlate.referenceImageUrl,
            preferredDollId: activeOption?.doll.id,
            preferredManifestationId: activeOption?.manifestationId,
          })
        );
      }

      if (activeOption) {
        const dollRef = createUniversalReference({
          sourceType: activeOption.manifestationId
            ? 'doll_manifestation'
            : 'doll_subject',
          sourceId: activeOption.manifestationId
            ? `${activeOption.doll.id}::${activeOption.manifestationId}`
            : activeOption.doll.id,
          sourceVersion: 1,
          displayLabel: resolvedName,
          aliasToken: resolvedTag,
          intent: 'feature',
          fidelity:
            likenessDirection === 'imagined_character' ? 'interpretive' : 'literal',
          authorizedFields: ['metadata', 'images', 'directives'],
          publicationPermission: false,
          bindingRole: activeOption.manifestationId
            ? 'manifestation_reference'
            : 'subject_anchor',
        });
        sessionStorage.setItem(
          'mimi_pending_studio_concordance_refs',
          JSON.stringify([dollRef])
        );
      }
      setStagedNotice(true);
      window.setTimeout(() => setStagedNotice(false), 1200);
    } catch {
      // storage unavailable; still navigate
    }
    onCastInStudio();
  };

  return (
    <section
      id="doll-passport-casting-plate"
      data-testid="reader-doll-casting-plate"
      className="rounded-3xl border border-black/10 bg-white overflow-hidden scroll-mt-24 shadow-[0_1px_3px_rgba(20,20,19,0.03)]"
    >
      {/* Top Institutional Hairline Header (Rounded white + soft pink Court accent) */}
      <div className="px-6 sm:px-8 py-4 bg-[#FAF8F5] border-b border-[#EAE5DD] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-block w-2.5 h-2.5 rounded-full bg-[#E5BCC8] border border-[#C68D9E]"
            aria-hidden="true"
          />
          <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-[#7B3F4F] font-semibold">
            {plate.plateCode}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#7A746B]">
          {PROGRESSION_STEPS.map((step, idx) => {
            const isCurrent = step === activePlate.progressionStage;
            return (
              <React.Fragment key={step}>
                {idx > 0 && <span className="text-[#C8C1B7]">→</span>}
                <span className={isCurrent ? 'text-[#141413] font-semibold' : ''}>
                  {step}
                </span>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Intro Heading + Tagline */}
      <div className="px-6 sm:px-8 pt-7 pb-5 border-b border-[#F0ECE6] flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#7B3F4F] block">
            01 · Inaugural Casting Repertoire · Biofragment Merge
          </span>
          <h3 className="font-serif italic text-3xl sm:text-4xl text-[#141413] tracking-tight leading-tight">
            {plate.title}
          </h3>
          <p className="font-sans text-sm text-[#57524B] leading-relaxed">
            An authored likeness. An identity with room for revisions. Choose a plate from the
            casting repertoire below, layer your symbolic companions and season, and create a
            collectible private Doll directly from your portrait.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {activeRegisterSpecs.map((reg) => (
            <span
              key={reg.id}
              title={`${reg.label} — ${reg.meaning}`}
              className="w-4 h-4 rounded-full border border-black/15"
              style={{ backgroundColor: reg.swatchHex }}
            />
          ))}
          <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E6A63] pl-1">
            {season}
          </span>
        </div>
      </div>

      {/* 4-Plate Repertoire Selector Strip */}
      <div className="px-6 sm:px-8 py-5 bg-[#FAF8F5]/60 border-b border-[#EAE5DD]">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {BIOFRAGMENT_CASTING_REPERTOIRE.map((item) => {
            const isActive = item.id === activePlate.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`casting-repertoire-plate-${item.id}`}
                onClick={() => handleSelectPlate(item.id)}
                className={`text-left rounded-2xl p-2.5 border transition-all cursor-pointer flex flex-col gap-2.5 ${
                  isActive
                    ? 'bg-white border-[#7B3F4F]/50 shadow-[0_2px_10px_rgba(123,63,79,0.08)] ring-1 ring-[#E8C5CF]'
                    : 'bg-white/80 border-black/10 hover:border-black/25'
                }`}
              >
                <div className="relative overflow-hidden rounded-xl aspect-[4/3] bg-[#F1ECE6]">
                  <img
                    src={item.referenceImageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover object-center"
                  />
                  {isActive && (
                    <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-white/95 text-[#7B3F4F] font-mono text-[8.5px] uppercase tracking-[0.14em] font-semibold border border-[#E5BCC8]">
                      Active
                    </span>
                  )}
                </div>
                <div className="px-0.5 space-y-0.5">
                  <div className="font-mono text-[9px] uppercase tracking-[0.14em] text-[#7B3F4F]">
                    {item.code.split(' · ')[0]} · {item.progressionStage}
                  </div>
                  <div className="font-serif italic text-sm text-[#141413] leading-snug">
                    {item.title}
                  </div>
                  <div className="font-sans text-[11px] text-[#6E6A63] leading-snug">
                    {item.tagline}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Casting Office Workspace */}
      <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-8 items-start">
        {/* Left Column: Active Baseline Plate + Vertical Casting Receipt Drawer */}
        <div className="lg:col-span-5 space-y-5">
          <div className="overflow-hidden rounded-2xl border border-black/10 bg-[#F4EFEA] aspect-[4/5] relative">
            <img
              src={castOverrides[`biofragment-${activePlate.id}`] || activePlate.referenceImageUrl}
              alt={activePlate.title}
              className="w-full h-full object-cover object-center"
            />
            <UseDollPassportTag
              hasOverride={Boolean(castOverrides[`biofragment-${activePlate.id}`])}
              onClick={() => setIsFaceModalOpen(true)}
              className="absolute top-3 left-3 z-10"
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-[#141413]/70 via-[#141413]/25 to-transparent text-white">
              <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-white/85">
                {activePlate.code} · {activePlate.seasonLabel}
              </div>
              <div className="font-serif italic text-lg leading-snug">
                {activePlate.tagline}
              </div>
            </div>
          </div>

          {/* Active Doll Passport Chip */}
          <div className="rounded-2xl bg-[#F7E8EC]/55 border border-[#E7CBD3] p-3.5 flex items-center gap-3">
            {activeOption?.previewUrl ? (
              <img
                src={activeOption.previewUrl}
                alt={resolvedName}
                className="w-11 h-11 rounded-full object-cover object-top border border-[#C68D9E] shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-full bg-white border border-dashed border-[#C68D9E] flex items-center justify-center shrink-0">
                <UserCheck size={16} className="text-[#7B3F4F]" />
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#7B3F4F] font-semibold">
                {activeOption ? `CASTING · ${resolvedTag}` : `NEW DOLL DRAFT · ${resolvedTag}`}
              </div>
              <div className="font-serif italic text-sm text-[#141413] truncate">
                {activeOption
                  ? `${resolvedName} selected from Passport`
                  : 'Upload a portrait to mint a new Doll'}
              </div>
            </div>
          </div>

          {/* Vertical Casting Receipt Drawer (Notes & Provenance aesthetic) */}
          <div
            data-testid="casting-receipt-drawer"
            className="rounded-2xl bg-[#FAF8F5] border border-[#EAE5DD] p-5 space-y-3"
          >
            <div className="flex items-center justify-between border-b border-[#E5DFD6] pb-2.5">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#524E48] font-semibold">
                Casting Receipt
              </span>
              <div className="flex items-center gap-1.5">
                {activeRegisterSpecs.length > 0 ? (
                  activeRegisterSpecs.map((reg) => (
                    <span
                      key={reg.id}
                      className="w-2.5 h-2.5 rounded-full border border-black/15"
                      style={{ backgroundColor: reg.swatchHex }}
                      title={reg.label}
                    />
                  ))
                ) : (
                  <span className="w-2.5 h-2.5 rounded-full border border-black/15 bg-white" />
                )}
              </div>
            </div>

            <dl className="divide-y divide-[#EAE5DD] text-xs">
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#807A71]">
                  Plate
                </dt>
                <dd className="font-sans text-[#141413] text-right">
                  {activePlate.code.split(' · ')[0]} · {activePlate.title}
                </dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#807A71]">
                  Character
                </dt>
                <dd className="font-mono text-[11px] text-[#141413] text-right">
                  {resolvedTag}
                </dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#807A71]">
                  Likeness
                </dt>
                <dd className="font-sans text-[#141413] text-right">
                  {activeLikenessSpec.label}
                </dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#807A71]">
                  Registers
                </dt>
                <dd className="font-sans text-[#141413] text-right">
                  {activeRegisterSpecs.length > 0
                    ? activeRegisterSpecs.map((r) => r.label).join(' · ')
                    : 'Minimalist'}
                </dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#807A71]">
                  Season
                </dt>
                <dd className="font-sans text-[#141413] text-right">{season}</dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#807A71]">
                  Material
                </dt>
                <dd className="font-sans text-[#141413] text-right">
                  {activePlate.material}
                </dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#807A71]">
                  Destination
                </dt>
                <dd className="font-sans text-[#7B3F4F] text-right">
                  Doll Passport · private
                </dd>
              </div>
              <div className="py-2 flex items-baseline justify-between gap-3">
                <dt className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#807A71]">
                  Avatar
                </dt>
                <dd className="font-sans text-[#57524B] text-right">
                  Account avatar untouched
                </dd>
              </div>
            </dl>
          </div>
        </div>

        {/* Right Column: Layered Conditioning Controls + Upload-to-Create + Prompt */}
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-1">
            <h4 className="font-serif italic text-2xl text-[#141413] leading-snug">
              {activePlate.title}
            </h4>
            <p className="font-sans text-xs sm:text-sm text-[#57524B] leading-relaxed">
              {activePlate.summary}
            </p>
          </div>

          {/* Character / Doll Passport Fulfillment Block */}
          <div className="rounded-2xl bg-[#FAF8F5] border border-[#EAE5DD] p-4 sm:p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1.5 block">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63] block">
                  Doll Passport Entry
                </span>
                <select
                  data-testid="casting-plate-doll-select"
                  value={selectedChoiceKey}
                  onChange={(e) => {
                    setSelectedChoiceKey(e.target.value);
                    setHasManuallyEditedPrompt(false);
                    setPassportFeedback(null);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DFD9CE] bg-white text-xs font-sans text-[#141413] focus:outline-none focus:border-[#7B3F4F]"
                >
                  <option value="new_doll">Create a new Doll from this selection</option>
                  {passportOptions.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1.5 block">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63] block">
                  Character Token
                </span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    data-testid="casting-plate-tag-input"
                    value={activeOption ? resolvedTag : customTag}
                    onChange={(e) => {
                      if (activeOption) {
                        setSelectedChoiceKey('new_doll');
                      }
                      setCustomTag(e.target.value);
                      setHasManuallyEditedPrompt(false);
                      setPassportFeedback(null);
                    }}
                    placeholder="*Mimi"
                    className="w-full px-3 py-2.5 rounded-xl border border-[#DFD9CE] bg-white text-xs font-mono text-[#141413] focus:outline-none focus:border-[#7B3F4F]"
                  />
                  {canMintAutoDollFromTag && (
                    <button
                      type="button"
                      disabled={isSyncingPassport}
                      data-testid="casting-plate-mint-auto-doll-btn"
                      onClick={() => void handleMintAutoDollFromTag()}
                      className="min-h-[38px] px-3 rounded-xl border border-[#D9B6C1] bg-[#F7E8EC] text-[#7B3F4F] hover:bg-[#7B3F4F] hover:text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                    >
                      <UserPlus size={12} />
                      <span>{isSyncingPassport ? 'Saving…' : 'Mint'}</span>
                    </button>
                  )}
                </div>
              </label>
            </div>

            <input
              ref={createNewDollInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              onChange={handleUploadCreateNewDoll}
              className="hidden"
              aria-label="Upload portrait to auto-create a new Doll from this casting selection"
            />
            <input
              ref={attachToExistingInputRef}
              type="file"
              accept="image/*,.heic,.heif"
              onChange={handleUploadToExistingDoll}
              className="hidden"
              aria-label="Add portrait to selected Doll Passport"
            />

            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              <button
                type="button"
                disabled={isSyncingPassport}
                data-testid="casting-plate-upload-passport-btn"
                onClick={() => createNewDollInputRef.current?.click()}
                className="min-h-[38px] px-4 rounded-full bg-[#141413] hover:bg-[#7B3F4F] text-white font-sans text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
              >
                <Upload size={13} />
                <span>
                  {isSyncingPassport
                    ? 'Creating Doll…'
                    : 'Upload portrait → Create new Doll'}
                </span>
              </button>

              {activeOption && (
                <button
                  type="button"
                  disabled={isSyncingPassport}
                  onClick={() => attachToExistingInputRef.current?.click()}
                  className="min-h-[38px] px-4 rounded-full border border-[#DFD9CE] bg-white hover:border-[#141413] text-[#141413] font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                  <UserCheck size={13} />
                  <span>Add study to {activeOption.doll.name}</span>
                </button>
              )}
            </div>

            <p className="font-sans text-[11px] text-[#7A746B] leading-relaxed">
              Uploading creates a new private Doll Passport record from this zine selection
              only. Existing Dolls and your account profile picture stay unchanged.
            </p>

            {passportFeedback && (
              <div className="rounded-xl bg-white border border-[#E5BCC8] px-3.5 py-2.5 font-sans text-xs text-[#7B3F4F]">
                {passportFeedback}
              </div>
            )}
          </div>

          {/* Likeness Direction */}
          <div className="space-y-2">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
              Likeness Direction
            </span>
            <div className="grid sm:grid-cols-3 gap-2">
              {CASTING_LIKENESS_DIRECTIONS.map((dir) => {
                const isSelected = dir.id === likenessDirection;
                return (
                  <button
                    key={dir.id}
                    type="button"
                    data-testid={`casting-likeness-${dir.id}`}
                    onClick={() => {
                      setLikenessDirection(dir.id);
                      setHasManuallyEditedPrompt(false);
                    }}
                    className={`rounded-2xl p-3 text-left border transition-all cursor-pointer space-y-1 ${
                      isSelected
                        ? 'bg-[#F7E8EC]/60 border-[#C68D9E] text-[#141413]'
                        : 'bg-white border-black/10 hover:border-black/25 text-[#3E3B36]'
                    }`}
                  >
                    <div className="font-sans text-xs font-semibold leading-snug">
                      {dir.label}
                    </div>
                    <div className="font-sans text-[11px] text-[#6E6A63] leading-snug">
                      {dir.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Symbolic Registers (Multi-select Conditioning) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
                Symbolic Companions · Select one or more
              </span>
              <span className="font-mono text-[9.5px] text-[#8A857D]">
                {selectedRegisters.length} active
              </span>
            </div>
            <div className="grid sm:grid-cols-2 gap-2.5">
              {CASTING_SYMBOLIC_REGISTERS.map((reg) => {
                const isSelected = selectedRegisters.includes(reg.id);
                return (
                  <button
                    key={reg.id}
                    type="button"
                    aria-pressed={isSelected}
                    data-testid={`casting-register-${reg.id}`}
                    onClick={() => handleToggleRegister(reg.id)}
                    className={`rounded-2xl p-3 text-left border transition-all cursor-pointer flex items-start gap-3 ${
                      isSelected
                        ? 'bg-[#FAF8F5] border-[#141413]/35 shadow-[0_1px_4px_rgba(20,20,19,0.05)]'
                        : 'bg-white border-black/10 hover:border-black/25'
                    }`}
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/20 shrink-0 mt-0.5"
                      style={{ backgroundColor: reg.swatchHex }}
                    />
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-sans text-xs font-semibold text-[#141413]">
                          {reg.label}
                        </span>
                        {isSelected && (
                          <Check size={12} className="text-[#7B3F4F] shrink-0" />
                        )}
                      </div>
                      <div className="font-sans text-[11px] text-[#6E6A63] leading-snug">
                        {reg.meaning}
                      </div>
                      <div className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#8F8980]">
                        {reg.materials}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Season */}
          <div className="space-y-2">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
              Season Atmosphere
            </span>
            <div className="flex flex-wrap gap-2">
              {CASTING_SEASONS.map((item) => {
                const isSelected = season === item;
                return (
                  <button
                    key={item}
                    type="button"
                    data-testid={`casting-season-${item.toLowerCase()}`}
                    onClick={() => {
                      setSeason(item);
                      setHasManuallyEditedPrompt(false);
                    }}
                    className={`px-4 py-1.5 rounded-full font-mono text-[10px] uppercase tracking-[0.16em] border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#141413] text-white border-[#141413]'
                        : 'bg-white text-[#524E48] border-black/10 hover:border-black/30'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Editable Casting Prompt */}
          <label className="space-y-2 block">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
                Editable Casting Brief · Character Injected
              </span>
              {hasManuallyEditedPrompt && (
                <button
                  type="button"
                  onClick={() => setHasManuallyEditedPrompt(false)}
                  className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#7B3F4F] underline cursor-pointer"
                >
                  Reset to template
                </button>
              )}
            </div>
            <textarea
              data-testid="casting-plate-prompt-textarea"
              rows={8}
              value={livePrompt}
              onChange={(e) => {
                setEditedPrompt(e.target.value);
                setHasManuallyEditedPrompt(true);
              }}
              className="w-full p-4 rounded-2xl border border-[#DFD9CE] bg-[#FAF8F5] font-serif text-[13.5px] text-[#141413] leading-relaxed focus:outline-none focus:border-[#7B3F4F]"
            />
          </label>

          {/* Primary Actions */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              data-testid="casting-generate-passport-face-btn"
              onClick={() => setIsFaceModalOpen(true)}
              className="px-5 py-2.5 rounded-full bg-[#0D7A53] hover:bg-[#0A6242] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <UserCheck size={13} />
              <span>Cast With My Face</span>
            </button>

            <button
              type="button"
              data-testid="reader-cast-in-studio-btn"
              onClick={handleCastInStudio}
              className="px-5 py-2.5 rounded-full bg-[#141413] hover:bg-[#7B3F4F] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Sparkles size={13} />
              <span>{stagedNotice ? 'Opening Studio…' : 'Cast in Studio'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyBrief()}
              className="px-4 py-2.5 rounded-full border border-black/15 bg-white hover:border-black/40 text-[#141413] font-mono text-[10px] uppercase tracking-[0.15em] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedBrief ? <Check size={12} className="text-[#7B3F4F]" /> : <Copy size={12} />}
              <span>{copiedBrief ? 'Brief copied' : 'Copy casting brief'}</span>
            </button>

            <button
              type="button"
              data-testid="casting-copy-preset-json-btn"
              onClick={() => void handleCopyPresetJson()}
              className="px-4 py-2.5 rounded-full border border-black/15 bg-white hover:border-black/40 text-[#141413] font-mono text-[10px] uppercase tracking-[0.15em] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copiedJson ? (
                <Check size={12} className="text-[#7B3F4F]" />
              ) : (
                <FileJson size={12} />
              )}
              <span>{copiedJson ? 'JSON copied' : 'Copy preset JSON'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenDollPassport}
              className="px-4 py-2.5 rounded-full bg-[#FAF8F5] hover:bg-[#F1ECE4] border border-[#E5DFD6] text-[#3E3B36] font-mono text-[10px] uppercase tracking-[0.15em] transition-colors cursor-pointer"
            >
              {dolls.length > 0 ? 'Open Doll Passport' : 'Set up Doll Passport'}
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible 10-Scene Progression Roadmap */}
      <div className="border-t border-[#EAE5DD] bg-[#FAF8F5]/70 px-6 sm:px-8 py-4">
        <button
          type="button"
          data-testid="casting-roadmap-toggle-btn"
          onClick={() => setShowRoadmap((prev) => !prev)}
          className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
        >
          <div>
            <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#7B3F4F] font-semibold block">
              Worldbuilding Progression · 10 Scenes
            </span>
            <span className="font-serif italic text-base text-[#141413]">
              From The First Manifestation to The Unfinished Sculpt
            </span>
          </div>
          <span className="inline-flex items-center gap-1.5 font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#524E48]">
            {showRoadmap ? 'Hide roadmap' : 'View roadmap'}
            {showRoadmap ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </span>
        </button>

        {showRoadmap && (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-[#E5DFD6] bg-white">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#EAE5DD] bg-[#FAF8F5]">
                  <th className="py-2.5 px-4 font-mono text-[9px] uppercase tracking-[0.18em] text-[#7A746B]">
                    Scene
                  </th>
                  <th className="py-2.5 px-4 font-mono text-[9px] uppercase tracking-[0.18em] text-[#7A746B]">
                    Narrative Function
                  </th>
                  <th className="py-2.5 px-4 font-mono text-[9px] uppercase tracking-[0.18em] text-[#7A746B] text-right">
                    Season
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F0ECE6] text-xs">
                {BIOFRAGMENT_CASTING_ROADMAP.map((row, idx) => (
                  <tr key={row.scene} className={idx < 4 ? 'bg-[#FDF7F8]/60' : ''}>
                    <td className="py-2.5 px-4 font-serif italic text-[13.5px] text-[#141413]">
                      {row.scene}
                    </td>
                    <td className="py-2.5 px-4 font-sans text-[#57524B]">
                      {row.narrativeFunction}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#7B3F4F] text-right whitespace-nowrap">
                      {row.season}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <UseDollPassportModal
        isOpen={isFaceModalOpen}
        target={{
          plateKey: `biofragment-${activePlate.id}`,
          plateCode: activePlate.code,
          headline: activePlate.title,
          subhead: activePlate.tagline,
          imagePrompt: livePrompt,
          baseImageUrl: activePlate.referenceImageUrl,
          aspectRatio: '3:4',
          editionSlug: sourceZine?.slug || 'omni-loop-001-origin-fragment',
          editionTitle: sourceZine?.title || 'The Biofragment Merge',
        }}
        uid={uid}
        currentOverrideUrl={castOverrides[`biofragment-${activePlate.id}`]}
        onClose={() => setIsFaceModalOpen(false)}
        onApplyToPlate={(url) => {
          const next = savePrivatePassportCastOverride(
            uid,
            `biofragment-${activePlate.id}`,
            url
          );
          setCastOverrides(next);
        }}
        onResetPlate={() => {
          const next = removePrivatePassportCastOverride(
            uid,
            `biofragment-${activePlate.id}`
          );
          setCastOverrides(next);
        }}
        onOpenDollPassport={onOpenDollPassport}
      />
    </section>
  );
};
