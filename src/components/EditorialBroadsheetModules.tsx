import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  ChevronRight,
  Copy,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import type {
  ContinuumGossipDispatch,
  DollPassportCastingPlate,
  DollRecord,
  EditorialArchiveFrontispiece,
  EditorialDispatchRibbon,
  ZineTombstone,
} from '../types';
import { fetchCompleteDolls } from '../services/workspaceRecords';
import {
  getApprovedManifestations,
  interpolateDollCastingPrompt,
  resolveDollConditioningImageUrl,
} from '../utils/dollPassport';
import { createUniversalReference } from '../utils/universalReferenceCompiler';
import { sanitizeEditorialCopy } from '../utils/zineReaderHelpers';
import { normalizeEditorialSentenceCase } from '../utils/zineLogic';

/**
 * 1. Classic Broadsheet Dispatch Ticker (Gossip Girl × Mimi Salon Report)
 * Scoped strictly to editions carrying `dispatchRibbon` — never alters Mimi's core theme.
 */
export const EditorialDispatchTicker: React.FC<{
  ribbon: EditorialDispatchRibbon;
}> = ({ ribbon }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const headlines = ribbon.headlines.filter(Boolean);

  useEffect(() => {
    if (headlines.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % headlines.length);
    }, 6800);
    return () => window.clearInterval(timer);
  }, [headlines.length]);

  if (headlines.length === 0) return null;

  const currentHeadline = headlines[activeIdx % headlines.length];

  return (
    <div
      data-testid="reader-gossip-ticker"
      aria-label={ribbon.stampLabel}
      className="no-print w-full bg-[#141413] text-[#FAF8F5] border-b border-[#2A2927]"
    >
      <div className="max-w-6xl mx-auto flex items-center gap-0">
        <span className="shrink-0 bg-[#B91C1C] text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.22em] px-3.5 py-2.5 whitespace-nowrap">
          {ribbon.stampLabel}
        </span>

        <div className="flex-1 min-w-0 px-4 py-2 overflow-hidden">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#F2EFE9]/95 truncate">
            {currentHeadline}
          </div>
        </div>

        {headlines.length > 1 && (
          <button
            type="button"
            onClick={() => setActiveIdx((prev) => (prev + 1) % headlines.length)}
            aria-label="Next salon dispatch"
            className="shrink-0 px-3 py-2.5 text-[#A19D95] hover:text-white border-l border-[#2A2927] font-mono text-[9.5px] tabular-nums flex items-center gap-1 transition-colors cursor-pointer"
          >
            <span>
              {String((activeIdx % headlines.length) + 1).padStart(2, '0')}/
              {String(headlines.length).padStart(2, '0')}
            </span>
            <ChevronRight size={12} />
          </button>
        )}
      </div>
    </div>
  );
};

/**
 * 2. Classic Mimi Museum Accession Frontispiece + Oracular Refraction + Vibe Index & Palette Calibration
 * Inspired directly by classic Mimi broadsheet archive cards.
 */
export const EditorialArchiveFrontispieceCard: React.FC<{
  title: string;
  subtitle?: string;
  episodeCode?: string;
  editorialRegister?: string;
  userHandle?: string;
  isDraft?: boolean;
  platesCount: number;
  tombstone?: ZineTombstone;
  oracularMirror: string;
  narrativeHeading?: string;
  expandedReflection: string;
  frontispiece: EditorialArchiveFrontispiece;
  bodyFontFamily?: string;
  bodyFontClass?: string;
}> = ({
  title,
  subtitle,
  episodeCode,
  editorialRegister,
  userHandle = 'omni_loop',
  isDraft = true,
  platesCount,
  tombstone,
  oracularMirror,
  narrativeHeading,
  expandedReflection,
  frontispiece,
  bodyFontFamily,
  bodyFontClass = 'font-serif',
}) => {
  const paragraphs = expandedReflection
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div data-testid="reader-archive-frontispiece" className="space-y-10">
      {/* Classic Museum Accession Tombstone Box */}
      <section className="bg-white border border-[#E2DDD5] p-6 sm:p-10 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em]">
          <div className="flex items-center gap-2 text-[#B91C1C] font-semibold">
            <span className="w-2 h-2 rounded-full bg-[#B91C1C] inline-block" aria-hidden="true" />
            <span>{frontispiece.provenanceLabel || 'PROVENANCE VALIDATED'}</span>
          </div>
          <span className="text-[#8A857D] tabular-nums">
            {frontispiece.accessionCode} · {isDraft ? 'DRAFT REVIEW' : 'PUBLISHED'} · {platesCount}{' '}
            PLATES
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2.5 max-w-3xl">
            {(frontispiece.sectionKicker || episodeCode) && (
              <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#6E6A63] block">
                {episodeCode || frontispiece.sectionKicker}
                {editorialRegister ? ` · ${editorialRegister}` : ''}
              </span>
            )}
            <h1 className="font-serif italic text-4xl sm:text-6xl text-[#141413] leading-[1.04] tracking-tight">
              {title}
            </h1>
            {subtitle && (
              <p className="font-serif italic text-lg sm:text-xl text-[#524E48] leading-snug">
                {subtitle}
              </p>
            )}
          </div>

          <div className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#6E6A63] sm:text-right shrink-0 space-y-0.5">
            <div>BY @{userHandle}</div>
            <div>[{episodeCode ? episodeCode.split('·').pop()?.trim() : 'ARCHIVE'}]</div>
          </div>
        </div>

        {/* Two-Column Museum Accession Ledger */}
        <div className="pt-6 border-t border-[#E8E3DB] grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8">
          <dl className="md:col-span-5 space-y-4">
            <div>
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#8A857D]">
                DATE / SEASON
              </dt>
              <dd className="font-sans text-xs sm:text-sm text-[#141413] mt-0.5">
                {tombstone?.temporal_range || 'Contemporary Archive'}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#8A857D]">
                MEDIUM / MATERIALS
              </dt>
              <dd className="font-serif italic text-sm text-[#141413] mt-0.5">
                {tombstone?.materials || 'Digital Monograph'}
              </dd>
            </div>
            <div>
              <dt className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#8A857D]">
                SOURCE
              </dt>
              <dd className="font-sans text-xs sm:text-sm text-[#141413] mt-0.5">
                {tombstone?.source || 'Omni Loop House Press'}
              </dd>
            </div>
          </dl>

          <div className="md:col-span-7 md:border-l md:border-[#E8E3DB] md:pl-8 space-y-2">
            <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#8A857D] block">
              ACCESSION NOTE
            </span>
            <p className="font-serif italic text-sm sm:text-base text-[#3E3B36] leading-relaxed">
              {tombstone?.accession_note}
            </p>
          </div>
        </div>
      </section>

      {/* Centered Oracular Refraction Quote */}
      <section
        data-testid="reader-threshold-quote"
        className="text-center max-w-2xl mx-auto py-4 border-b border-[#E5E0D8] pb-8 space-y-3"
      >
        <span className="font-mono text-[9.5px] uppercase tracking-[0.26em] text-[#8A857D] block">
          ORACULAR REFRACTION
        </span>
        <blockquote className="font-serif italic text-xl sm:text-2xl text-[#141413] leading-relaxed">
          “{normalizeEditorialSentenceCase(sanitizeEditorialCopy(oracularMirror))}”
        </blockquote>
      </section>

      {/* Classic 2-Column Editorial Insights + Vibe Index & Palette Calibration */}
      <section
        data-testid="reader-narrative-essay"
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start"
      >
        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between border-b border-[#E5E0D8] pb-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[#8A857D]">
            <span>{narrativeHeading || 'EDITORIAL INSIGHTS'}</span>
            {episodeCode && <span>{episodeCode}</span>}
          </div>
          <div className="space-y-4 pt-1">
            {paragraphs.map((paragraph, pIdx) => (
              <p
                key={pIdx}
                style={bodyFontFamily ? { fontFamily: bodyFontFamily } : undefined}
                className={`${bodyFontClass} text-base sm:text-[18px] text-[#262523] leading-[1.85] ${
                  pIdx === 0
                    ? 'first-letter:text-5xl first-letter:font-serif first-letter:float-left first-letter:mr-3 first-letter:leading-none first-letter:text-[#141413]'
                    : ''
                }`}
              >
                {sanitizeEditorialCopy(paragraph)}
              </p>
            ))}
          </div>
        </div>

        <aside className="lg:col-span-5 space-y-7 pt-1">
          {frontispiece.vibeIndex && frontispiece.vibeIndex.length > 0 && (
            <div className="space-y-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#8A857D] block">
                VIBE INDEX
              </span>
              <div className="flex flex-wrap gap-2">
                {frontispiece.vibeIndex.map((tag) => (
                  <span
                    key={tag}
                    className="px-2.5 py-1 border border-[#D8D3CA] bg-white font-mono text-[10px] uppercase tracking-[0.14em] text-[#3E3B36]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {frontispiece.paletteSwatches && frontispiece.paletteSwatches.length > 0 && (
            <div className="space-y-3">
              <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#8A857D] block">
                PALETTE CALIBRATION
              </span>
              <div className="flex items-center gap-3">
                {frontispiece.paletteSwatches.map((swatch) => (
                  <div key={swatch.hex + swatch.label} className="flex flex-col items-center gap-1">
                    <span
                      title={`${swatch.label} (${swatch.hex})`}
                      className="w-8 h-8 rounded-full border border-[#D8D3CA] shadow-xs block"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <span className="font-mono text-[8.5px] uppercase tracking-wider text-[#6E6A63] max-w-[66px] text-center leading-tight">
                      {swatch.label}
                    </span>
                  </div>
                ))}
              </div>
              {frontispiece.paletteNote && (
                <p className="font-serif italic text-xs text-[#6E6A63] leading-relaxed">
                  {frontispiece.paletteNote}
                </p>
              )}
            </div>
          )}

          {frontispiece.internalLogicTrace && (
            <div className="border border-[#E5E0D8] bg-[#FBF9F6] p-4 space-y-1.5">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-[#8A857D] block">
                INTERNAL LOGIC TRACE
              </span>
              <p className="font-sans text-xs text-[#524E48] leading-relaxed">
                {frontispiece.internalLogicTrace}
              </p>
            </div>
          )}
        </aside>
      </section>
    </div>
  );
};

/**
 * 3. Interactive Doll Passport Casting Plate
 * Ready-to-use image plate that references the user's saved Doll Passport entry (or customizable tag)
 * and sends both the prompt & Concordance Doll reference straight into Mimi Studio.
 */
export const DollPassportCastingPlateCard: React.FC<{
  plate: DollPassportCastingPlate;
  uid: string;
  onCastInStudio: () => void;
  onOpenDollPassport: () => void;
}> = ({ plate, uid, onCastInStudio, onOpenDollPassport }) => {
  const [dolls, setDolls] = useState<DollRecord[]>([]);
  const [selectedChoiceKey, setSelectedChoiceKey] = useState<string>('custom');
  const [customTag, setCustomTag] = useState<string>(plate.defaultDollPlaceholder || '*Mimi');
  const [editedPrompt, setEditedPrompt] = useState<string>('');
  const [hasManuallyEditedPrompt, setHasManuallyEditedPrompt] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [stagedNotice, setStagedNotice] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    void fetchCompleteDolls(uid)
      .then((records) => {
        if (cancelled) return;
        setDolls(records);
        if (records.length > 0) {
          const primary = records[0];
          const activeManif = primary.activeManifestationId
            ? getApprovedManifestations(primary).find(
                (m) => m.id === primary.activeManifestationId
              )
            : undefined;
          setSelectedChoiceKey(
            activeManif ? `${primary.id}::${activeManif.id}` : primary.id
          );
        }
      })
      .catch(() => {
        if (!cancelled) setDolls([]);
      });
    return () => {
      cancelled = true;
    };
  }, [uid]);

  // Reset manual edit state when switching between episodes
  useEffect(() => {
    setHasManuallyEditedPrompt(false);
    setCustomTag(plate.defaultDollPlaceholder || '*Mimi');
  }, [plate.plateCode, plate.defaultDollPlaceholder]);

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
        label: `${d.name} (${d.starTag || `*${d.name}`}) · Canonical Passport`,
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

  const interpolated = useMemo(
    () =>
      interpolateDollCastingPrompt(plate.promptTemplate, {
        doll: activeOption?.doll || null,
        manifestationId: activeOption?.manifestationId || null,
        customTag,
        defaultPlaceholder: plate.defaultDollPlaceholder,
      }),
    [plate.promptTemplate, plate.defaultDollPlaceholder, activeOption, customTag]
  );

  const livePrompt = hasManuallyEditedPrompt ? editedPrompt : interpolated.prompt;

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(livePrompt);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  const handleCastInStudio = () => {
    try {
      localStorage.setItem('mimi_pending_studio_prompt', livePrompt);
      if (activeOption) {
        const dollRef = createUniversalReference({
          sourceType: activeOption.manifestationId ? 'doll_manifestation' : 'doll_subject',
          sourceId: activeOption.manifestationId
            ? `${activeOption.doll.id}::${activeOption.manifestationId}`
            : activeOption.doll.id,
          sourceVersion: 1,
          displayLabel: interpolated.resolvedName,
          aliasToken: interpolated.resolvedTag,
          intent: 'feature',
          fidelity: 'literal',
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
      data-testid="reader-doll-casting-plate"
      className="rounded-[15px] border border-[#141413] bg-white overflow-hidden"
    >
      <div className="px-6 sm:px-8 py-4 bg-[#FAF8F5] border-b border-[#D8D3CA] flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.22em]">
        <span className="text-[#0D7A53] font-semibold">{plate.plateCode}</span>
        {plate.accountMotifTag && (
          <span className="text-[#524E48]">{plate.accountMotifTag}</span>
        )}
      </div>

      <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Visual Scene Frame + Active Doll Passport Strip */}
        <div className="lg:col-span-5 space-y-3">
          <div className="overflow-hidden rounded-[12px] border border-[#D8D3CA] bg-[#121214] aspect-[4/5]">
            <img
              src={plate.referenceImageUrl}
              alt={plate.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center"
            />
          </div>
          <div className="rounded-[10px] bg-[#141413] border border-[#2A2927] p-3 flex items-center gap-3 text-[#FAF8F5]">
            {activeOption?.previewUrl ? (
              <img
                src={activeOption.previewUrl}
                alt={interpolated.resolvedName}
                className="w-10 h-10 rounded-full object-cover object-top border border-[#109E6C] shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full border border-dashed border-[#A19D95] flex items-center justify-center shrink-0">
                <UserCheck size={15} className="text-[#109E6C]" />
              </div>
            )}
            <div className="min-w-0">
              <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#109E6C] font-semibold">
                PASSPORT SLOT · {interpolated.resolvedTag}
              </div>
              <div className="font-serif italic text-sm truncate">
                {activeOption
                  ? `${interpolated.resolvedName} ready for Studio`
                  : 'Ready for your Doll Passport entry'}
              </div>
            </div>
          </div>
          <p className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E6A63]">
            Scene: {plate.sceneSetting}
          </p>
        </div>

        {/* Interactive Doll Selector + Ready-to-Cast Prompt */}
        <div className="lg:col-span-7 space-y-5">
          <div className="space-y-1.5">
            <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413] leading-tight">
              {plate.title}
            </h3>
            <p className="font-sans text-xs sm:text-sm text-[#524E48] leading-relaxed">
              {plate.subtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="space-y-1.5 block">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
                DOLL PASSPORT ENTRY
              </span>
              <select
                data-testid="casting-plate-doll-select"
                value={selectedChoiceKey}
                onChange={(e) => {
                  setSelectedChoiceKey(e.target.value);
                  setHasManuallyEditedPrompt(false);
                }}
                className="w-full px-3 py-2 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#109E6C]"
              >
                {passportOptions.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label}
                  </option>
                ))}
                <option value="custom">
                  {passportOptions.length > 0
                    ? 'Custom / New Doll Tag (*Mimi)'
                    : 'No saved Doll yet — use custom tag (*Mimi)'}
                </option>
              </select>
            </label>

            <label className="space-y-1.5 block">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63] block">
                CHARACTER TOKEN IN PROMPT
              </span>
              <input
                type="text"
                data-testid="casting-plate-tag-input"
                value={activeOption ? interpolated.resolvedTag : customTag}
                onChange={(e) => {
                  if (activeOption) {
                    setSelectedChoiceKey('custom');
                  }
                  setCustomTag(e.target.value);
                  setHasManuallyEditedPrompt(false);
                }}
                placeholder="*Mimi"
                className="w-full px-3 py-2 border border-[#D8D3CA] bg-white text-xs font-mono text-[#141413] focus:outline-none focus:border-[#109E6C]"
              />
            </label>
          </div>

          {(plate.wardrobeCue || plate.lightingCue) && (
            <div className="grid sm:grid-cols-2 gap-3 border-y border-[#E5E0D8] py-3 text-xs">
              {plate.wardrobeCue && (
                <div>
                  <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#8A857D] block">
                    WARDROBE DIRECTION
                  </span>
                  <span className="font-sans text-[#262523]">{plate.wardrobeCue}</span>
                </div>
              )}
              {plate.lightingCue && (
                <div>
                  <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#8A857D] block">
                    OPTICAL / LIGHTING CUE
                  </span>
                  <span className="font-sans text-[#262523]">{plate.lightingCue}</span>
                </div>
              )}
            </div>
          )}

          <label className="space-y-1.5 block">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#6E6A63]">
                READY-TO-CAST STUDIO PROMPT (EDITABLE)
              </span>
              {hasManuallyEditedPrompt && (
                <button
                  type="button"
                  onClick={() => setHasManuallyEditedPrompt(false)}
                  className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] underline cursor-pointer"
                >
                  Reset to Template
                </button>
              )}
            </div>
            <textarea
              data-testid="casting-plate-prompt-textarea"
              rows={5}
              value={livePrompt}
              onChange={(e) => {
                setEditedPrompt(e.target.value);
                setHasManuallyEditedPrompt(true);
              }}
              className="w-full p-3.5 border border-[#D8D3CA] bg-[#FAF8F5] font-serif text-sm text-[#141413] leading-relaxed focus:outline-none focus:border-[#109E6C]"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              data-testid="reader-cast-in-studio-btn"
              onClick={handleCastInStudio}
              className="px-4 py-2.5 bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles size={13} />
              <span>{stagedNotice ? 'Opening Studio…' : 'Cast in Studio'}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleCopyPrompt()}
              className="px-4 py-2.5 border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[10px] uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {copied ? <Check size={12} className="text-[#0D7A53]" /> : <Copy size={12} />}
              <span>{copied ? 'Prompt Copied' : 'Copy Casting Prompt'}</span>
            </button>

            <button
              type="button"
              onClick={onOpenDollPassport}
              className="px-4 py-2.5 border border-[#D8D3CA] bg-[#FAF8F5] hover:border-[#141413] text-[#3E3B36] font-mono text-[10px] uppercase tracking-[0.16em] transition-colors cursor-pointer"
            >
              {dolls.length > 0 ? 'Manage Doll Passport' : 'Set Up Doll Passport'}
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

/**
 * 4. Speculative Continuum Gossip Dispatches (Linked Zine Wire)
 * Connects sibling zines with in-world fictional salon rumors weaving 🕷️👻🦢 & onboarding seasons.
 */
export const ContinuumGossipDispatchesSection: React.FC<{
  dispatches: ContinuumGossipDispatch[];
  onNavigateToSlug?: (slug: string) => void;
}> = ({ dispatches, onNavigateToSlug }) => {
  if (!dispatches || dispatches.length === 0) return null;

  return (
    <section
      data-testid="reader-continuum-dispatches"
      className="pt-8 border-t border-[#D8D3CA] space-y-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div className="space-y-1">
          <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-[#B91C1C] font-semibold block">
            CONTINUUM DISPATCHES · SPECULATIVE SALON WIRE
          </span>
          <h3 className="font-serif italic text-2xl sm:text-3xl text-[#141413]">
            Elsewhere in the Omni Loop Continuum
          </h3>
        </div>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63]">
          Fictional Universe · Linked Monographs
        </span>
      </div>

      <div className="grid md:grid-cols-2 gap-5">
        {dispatches.map((item) => (
          <article
            key={item.id}
            data-testid={`continuum-dispatch-${item.slug}`}
            className="border border-[#D8D3CA] bg-white p-6 flex flex-col justify-between gap-5 hover:border-[#141413] transition-colors"
          >
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.2em]">
                <span className="text-[#B91C1C] font-semibold">{item.stamp}</span>
                <span className="text-[#6E6A63]">{item.episodeCode}</span>
              </div>

              <h4 className="font-serif italic text-xl sm:text-2xl text-[#141413] leading-snug">
                {item.headline}
              </h4>

              <p className="font-sans text-xs sm:text-sm text-[#3E3B36] leading-relaxed">
                {item.excerpt}
              </p>

              {item.motifs.length > 0 && (
                <div className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-[#6E6A63] pt-1">
                  {item.motifs.join(' · ')}
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#E5E0D8] flex items-center justify-between">
              <span className="font-mono text-[9.5px] text-[#8A857D]">/z/{item.slug}</span>
              <button
                type="button"
                onClick={() => onNavigateToSlug?.(item.slug)}
                className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#0D7A53] hover:text-[#141413] flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>{item.ctaLabel || 'Open Linked Edition'}</span>
                <ArrowRight size={12} />
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
};
