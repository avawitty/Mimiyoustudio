import { ChamberInterior, ChamberInstruments } from './ChamberInterior';
import React, { useState, useEffect, useMemo } from 'react';
import {
  RefreshCw,
  Bookmark,
  Check,
  Loader2,
  Compass,
  Sparkles,
  Shield,
  Copy,
  Code2,
  ChevronDown,
  ChevronUp,
  BookOpen,
  ArrowUpRight,
  Download,
} from 'lucide-react';
import { addToPocket } from '../services/firebase';
import {
  generateContemplativeMirrorReading,
  generateQuickNoteMirrorReading,
  type QuickNoteMirrorReading,
} from '../services/geminiService';
import {
  getLocalTasteVersions,
  getLocalAnchors,
  getLocalMirrorReadings,
  saveLocalMirrorReading,
  getLocalZines,
} from '../services/localArchive';
import { useUser } from '../contexts/UserContext';
import { MirrorReading, ZineMetadata } from '../types';
import {
  buildMirrorReadingJsonLd,
  CANONICAL_SITE_JSONLD_FALLBACK,
  DETERMINISTIC_MIRROR_EPIGRAPH,
  inspectSilveredSchema,
  resolveSiteGraphEntityGuide,
  SilveredSchemaReport,
  SiteGraphChamberTarget,
  SiteGraphEntityLink,
} from '../utils/silveredSchema';
import { proposeLexiconTerm } from '../utils/unratifiedLexicon';
import { buildPublicationSemanticInventory } from '../utils/semanticInventory';
import { CosmicCoordinatesEditor } from './CosmicCoordinatesEditor';
import {
  buildLiveSkyTransitReading,
  getZodiacMeta,
  hasConfiguredCelestialProfile,
  synthesizeInformedCosmicReading,
} from '../utils/celestialReadingEngine';
import { buildAstrologyPromptReferenceBlock } from '../data/astrologyReadingReference';
import type { CelestialProfile } from '../types';
import { describeObsidianMirrorMode } from '../utils/interiorContinuity';

interface ObsidianMirrorProps {
  onExploreInScry?: (seed: string) => void;
  onOpenArticle?: (slug: string) => void;
  onNavigateChamber?: (chamber: SiteGraphChamberTarget) => void;
}

type MirrorChamberMode =
  | 'obsidian-reading'
  | 'cosmic-reading'
  | 'site-graph'
  | 'semantic-inventory';

export const ObsidianMirror: React.FC<ObsidianMirrorProps> = ({
  onExploreInScry,
  onOpenArticle,
  onNavigateChamber,
}) => {
  const { user, profile, updateProfile } = useUser();
  const uid = user?.uid || 'ghost_user';

  // Primary view: Obsidian Reading (first); Secondary views: Cosmic Reading, Site Graph, Semantic Inventory
  const [chamberMode, setChamberMode] = useState<MirrorChamberMode>('obsidian-reading');
  const [cosmicLens, setCosmicLens] = useState<'personal' | 'sky'>(() =>
    hasConfiguredCelestialProfile(profile?.celestialProfile) ? 'personal' : 'sky'
  );
  const [showCosmicEditor, setShowCosmicEditor] = useState(false);
  const [cosmicArchived, setCosmicArchived] = useState(false);
  const [cosmicSaving, setCosmicSaving] = useState(false);
  const [cosmicSavedNotice, setCosmicSavedNotice] = useState<string | null>(null);
  const [expandedEntityId, setExpandedEntityId] = useState<string | null>(null);
  const [showDeclaredJsonLd, setShowDeclaredJsonLd] = useState(false);
  const [showReadingJsonLd, setShowReadingJsonLd] = useState(false);

  const [siteJsonLdRaw, setSiteJsonLdRaw] = useState<string | null>(null);
  const [siteLoadStatus, setSiteLoadStatus] = useState<'loaded-live' | 'loaded-fallback'>(
    'loaded-fallback'
  );
  const [copiedSiteJsonLd, setCopiedSiteJsonLd] = useState(false);
  const [copiedReadingJsonLd, setCopiedReadingJsonLd] = useState(false);

  // Obsidian Contemplative Reading state (opt-in synthesis — never runs AI on Site Graph open)
  const [personalizationEnabled, setPersonalizationEnabled] = useState(true);
  const [reading, setReading] = useState<MirrorReading | null>(null);
  const [readingError, setReadingError] = useState<string | null>(null);
  const [history, setHistory] = useState<MirrorReading[]>([]);
  const [loading, setLoading] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [isArchived, setIsArchived] = useState(false);
  const [isProposedToLexicon, setIsProposedToLexicon] = useState(false);
  const [savedZines, setSavedZines] = useState<ZineMetadata[]>([]);
  const [selectedInventoryZineId, setSelectedInventoryZineId] = useState<string>('');
  const [copiedInventoryJsonLd, setCopiedInventoryJsonLd] = useState(false);

  // "Drop a Sentence" Quick Note Mirror Reading state
  const [droppedNote, setDroppedNote] = useState('');
  const [quickReading, setQuickReading] = useState<QuickNoteMirrorReading | null>(null);
  const [quickReadingHistory, setQuickReadingHistory] = useState<QuickNoteMirrorReading[]>(() => {
    try {
      const raw = localStorage.getItem(`mimi_mirror_quick_notes_${uid}`);
      return raw ? (JSON.parse(raw) as QuickNoteMirrorReading[]).slice(0, 8) : [];
    } catch {
      return [];
    }
  });
  const [quickLoading, setQuickLoading] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);
  const [quickArchivedId, setQuickArchivedId] = useState<string | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(`mimi_mirror_quick_notes_${uid}`);
      const parsed = raw ? (JSON.parse(raw) as QuickNoteMirrorReading[]).slice(0, 8) : [];
      setQuickReadingHistory(parsed);
      setQuickReading(parsed[0] || null);
    } catch {
      setQuickReadingHistory([]);
    }
  }, [uid]);

  // Load real public/mimi-you.jsonld artifact deterministically
  useEffect(() => {
    let active = true;
    if (typeof fetch === 'function') {
      fetch('/mimi-you.jsonld', { headers: { Accept: 'application/ld+json, application/json' } })
        .then(async (res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const text = await res.text();
          JSON.parse(text);
          if (active) {
            setSiteJsonLdRaw(text);
            setSiteLoadStatus('loaded-live');
          }
        })
        .catch(() => {
          if (active) {
            setSiteJsonLdRaw(JSON.stringify(CANONICAL_SITE_JSONLD_FALLBACK, null, 2));
            setSiteLoadStatus('loaded-fallback');
          }
        });
    } else {
      setSiteJsonLdRaw(JSON.stringify(CANONICAL_SITE_JSONLD_FALLBACK, null, 2));
      setSiteLoadStatus('loaded-fallback');
    }
    return () => {
      active = false;
    };
  }, []);

  // Load cached contemplative history & local zines (zero automatic AI calls on mount)
  useEffect(() => {
    const existing = getLocalMirrorReadings(uid);
    setHistory(existing);
    setReading(existing[0] || null);
    const localZines = getLocalZines(uid);
    setSavedZines(localZines);
    if (localZines.length > 0 && !selectedInventoryZineId) {
      setSelectedInventoryZineId(localZines[0].id);
    }
  }, [uid]);

  const selectedInventoryZine = useMemo(
    () => savedZines.find((z) => z.id === selectedInventoryZineId) || savedZines[0] || null,
    [savedZines, selectedInventoryZineId]
  );

  const publicationInventory = useMemo(
    () => (selectedInventoryZine ? buildPublicationSemanticInventory(selectedInventoryZine) : null),
    [selectedInventoryZine]
  );

  const inventoryJsonLdString = useMemo(
    () => (publicationInventory ? JSON.stringify(publicationInventory.publicJsonLd, null, 2) : ''),
    [publicationInventory]
  );

  const siteSchemaReport: SilveredSchemaReport = useMemo(
    () =>
      inspectSilveredSchema(siteJsonLdRaw || CANONICAL_SITE_JSONLD_FALLBACK, {
        sourceLabel:
          siteLoadStatus === 'loaded-live'
            ? '/mimi-you.jsonld'
            : 'mimi-you.jsonld (canonical)',
        sourceKind: 'site-graph',
      }),
    [siteJsonLdRaw, siteLoadStatus]
  );

  const readingJsonLdString = useMemo(() => {
    if (!reading) return '';
    return JSON.stringify(buildMirrorReadingJsonLd(reading), null, 2);
  }, [reading]);

  const liveSkyTransit = useMemo(() => buildLiveSkyTransitReading(), [chamberMode]);
  const hasPersonalCosmic = hasConfiguredCelestialProfile(profile?.celestialProfile);

  const [showWhyThisReading, setShowWhyThisReading] = useState(false);

  const activeCosmicReading = useMemo(() => {
    if (cosmicLens === 'personal' && hasPersonalCosmic && profile?.celestialProfile) {
      const cp = profile.celestialProfile;
      const synthesis = synthesizeInformedCosmicReading({
        sunSign: cp.sunSign,
        moonSign: cp.moonSign,
        risingSign: cp.risingSign,
        lunarPhaseLabel: liveSkyTransit.lunarPhaseLabel,
        sourceKind: cp.inputMode === 'manual_big_three' ? 'personal_manual' : 'personal_natal',
        ephemeris: cp.inputMode === 'manual_big_three' ? null : cp.astronomical || null,
        situationContext: 'mirror',
      });
      return {
        mode: 'personal' as const,
        sourceLabel:
          cp.inputMode === 'manual_big_three' || !cp.birthDate
            ? 'Personal Big Three (Manual)'
            : cp.birthLocation
            ? `Natal Chart · ${cp.birthLocation}`
            : 'Personal Natal Chart',
        sunSign: cp.sunSign || '',
        moonSign: cp.moonSign || '',
        risingSign: cp.risingSign || '',
        lunarPhaseLabel: liveSkyTransit.lunarPhaseLabel,
        synthesis,
      };
    }
    return {
      mode: 'sky' as const,
      sourceLabel: `Live Sky Transit · ${liveSkyTransit.dateLabel}`,
      sunSign: liveSkyTransit.sunSign,
      moonSign: liveSkyTransit.moonSign || '',
      risingSign: '',
      lunarPhaseLabel: liveSkyTransit.lunarPhaseLabel,
      synthesis: liveSkyTransit.synthesis,
    };
  }, [cosmicLens, hasPersonalCosmic, profile?.celestialProfile, liveSkyTransit]);

  const mirrorAstrologyPromptContext = useMemo(() => {
    if (!personalizationEnabled || !hasPersonalCosmic || !profile?.celestialProfile) {
      return '';
    }
    const cp = profile.celestialProfile;
    return buildAstrologyPromptReferenceBlock({
      sunSign: cp.sunSign,
      moonSign: cp.moonSign,
      risingSign: cp.risingSign,
      ephemeris: cp.inputMode === 'manual_big_three' ? null : cp.astronomical || null,
      source: cp.inputMode === 'manual_big_three' ? 'user_entry' : 'calculation',
    });
  }, [personalizationEnabled, hasPersonalCosmic, profile?.celestialProfile]);

  const handleSaveMirrorCosmicProfile = async (nextCelestial: CelestialProfile | null) => {
    setCosmicSaving(true);
    setCosmicSavedNotice(null);
    try {
      await updateProfile({ celestialProfile: nextCelestial });
      if (nextCelestial && hasConfiguredCelestialProfile(nextCelestial)) {
        setCosmicLens('personal');
        setCosmicSavedNotice('Saved to your Identity Vault');
      } else {
        setCosmicLens('sky');
        setCosmicSavedNotice('Cleared personal coordinates');
      }
      setTimeout(() => setCosmicSavedNotice(null), 2600);
    } finally {
      setCosmicSaving(false);
    }
  };

  const handleArchiveCosmicReading = async () => {
    if (cosmicArchived) return;
    await addToPocket(uid, 'omen', {
      omenText: `${activeCosmicReading.synthesis.headline} — ${activeCosmicReading.synthesis.interplay}`,
      userHandle: profile?.handle || 'subject_01',
    });
    setCosmicArchived(true);
  };

  const invokeContemplativeReading = async () => {
    setLoading(true);
    setReadingError(null);
    setIsArchived(false);
    setIsProposedToLexicon(false);
    try {
      const versions = getLocalTasteVersions(uid);
      const latestApproved = versions.find(
        (v) => v.approvalState === 'approved' || v.approvalState === 'applied'
      );
      const anchors = getLocalAnchors(uid)
        .filter((a) => a.approvalState === 'approved')
        .map((a) => a.label);

      const generated = await generateContemplativeMirrorReading({
        ownerId: uid,
        personalizationEnabled,
        approvedSummary: latestApproved?.styleDna.summaryStatement,
        recentTitles: anchors,
        astrologyContext: mirrorAstrologyPromptContext,
      });

      const updatedHistory = saveLocalMirrorReading(uid, generated);
      setReading(generated);
      setHistory(updatedHistory);
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Unable to synthesize a Mirror reading right now. Sign in or try again shortly.';
      setReadingError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCastDroppedSentence = async (noteOverride?: string) => {
    const candidate = (noteOverride ?? droppedNote).trim();
    if (!candidate || quickLoading) return;
    if (noteOverride !== undefined) setDroppedNote(noteOverride);
    setQuickLoading(true);
    setQuickError(null);
    setQuickArchivedId(null);
    try {
      const versions = getLocalTasteVersions(uid);
      const latestApproved = versions.find(
        (v) => v.approvalState === 'approved' || v.approvalState === 'applied'
      );
      const result = await generateQuickNoteMirrorReading({
        droppedNote: candidate,
        personalizationEnabled,
        approvedSummary: latestApproved?.styleDna.summaryStatement,
        astrologyContext: mirrorAstrologyPromptContext,
      });
      setQuickReading(result);
      setQuickReadingHistory((prev) => {
        const next = [result, ...prev.filter((item) => item.id !== result.id)].slice(0, 8);
        try {
          localStorage.setItem(`mimi_mirror_quick_notes_${uid}`, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'The mirror could not read your sentence right now. Please try again.';
      setQuickError(msg);
    } finally {
      setQuickLoading(false);
    }
  };

  const handleArchiveQuickReading = async (item: QuickNoteMirrorReading) => {
    if (quickArchivedId === item.id) return;
    await addToPocket(uid, 'omen', {
      omenText: `“${item.echoedNote}” — ${item.title}: ${item.reflection} (${item.counterQuestion})`,
      userHandle: profile?.handle || 'subject_01',
      colors: profile?.tasteProfile?.primary_palette || ['#141413', '#FBF9F5'],
    });
    setQuickArchivedId(item.id);
  };

  const handleArchiveReading = async () => {
    if (!reading || isArchiving || isArchived) return;
    setIsArchiving(true);
    try {
      await addToPocket(uid, 'mirror_reading', {
        omenText: `${reading.todaysMotif.title} — ${reading.reflectiveInterpretation}`,
        mirrorReading: reading,
        userHandle: profile?.handle || 'subject_01',
        colors: profile?.tasteProfile?.primary_palette || ['#141413', '#FBF9F5'],
      });
      setIsArchived(true);
    } finally {
      setIsArchiving(false);
    }
  };

  const handleCopyText = async (text: string, which: 'site' | 'reading') => {
    try {
      await navigator.clipboard.writeText(text);
      if (which === 'site') {
        setCopiedSiteJsonLd(true);
        setTimeout(() => setCopiedSiteJsonLd(false), 2000);
      } else {
        setCopiedReadingJsonLd(true);
        setTimeout(() => setCopiedReadingJsonLd(false), 2000);
      }
    } catch {
      // ignore clipboard errors
    }
  };

  const handleEntityLinkClick = (link: SiteGraphEntityLink) => {
    if (link.kind === 'article' && link.articleSlug) {
      if (onOpenArticle) {
        onOpenArticle(link.articleSlug);
      } else if (typeof window !== 'undefined') {
        window.history.pushState({}, '', `/z/${link.articleSlug}`);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
      return;
    }
    if (link.kind === 'chamber' && link.chamber && onNavigateChamber) {
      onNavigateChamber(link.chamber);
    }
  };

  const toggleEntityExpansion = (entityId: string) => {
    setExpandedEntityId((prev) => (prev === entityId ? null : entityId));
  };

  const focusAndExpandEntity = (entityId: string) => {
    setExpandedEntityId(entityId);
    if (typeof document !== 'undefined') {
      const target = document.getElementById(`site-graph-entity-${encodeURIComponent(entityId)}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  };

  const mirrorModeDescriptor = useMemo(
    () =>
      describeObsidianMirrorMode({
        mode: chamberMode,
        cachedReadingCount: history.length,
        hasPersonalCosmic,
        hideCosmicOnShare: profile?.celestialProfile?.hideOnShareByDefault ?? true,
      }),
    [chamberMode, history.length, hasPersonalCosmic, profile?.celestialProfile?.hideOnShareByDefault]
  );

  return (
    <ChamberInterior chamber="mirror"
      data-testid="obsidian-mirror-observatory"
      className="bg-black text-white min-h-[88vh] rounded-3xl border border-neutral-800/90 p-5 sm:p-10 md:p-12 max-w-6xl mx-auto my-6 space-y-10 shadow-lg relative overflow-hidden"
    >
      {/* Subtle Top Monochromatic Glow */}
      <div className="pointer-events-none absolute inset-0 opacity-15 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-neutral-700 via-black to-black" />

      {/* Clean Minimal Header */}
      <header className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-neutral-800 pb-7">
        <div className="space-y-2">
          <span className="block text-[10px] font-mono uppercase tracking-[0.26em] text-neutral-400">
            CHAMBER 06 · INTERIOR · {mirrorModeDescriptor.headerSubtitle}
          </span>
          <h1 className="font-serif text-4xl sm:text-5xl md:text-6xl italic text-white tracking-tight">
            The Obsidian Mirror
          </h1>
        </div>

        {/* Mode Switch: Reflection · Celestial · Structural · Semantic */}
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Obsidian Mirror mode">
          <button
            type="button"
            role="tab"
            aria-selected={chamberMode === 'obsidian-reading'}
            data-testid="mirror-mode-reading"
            onClick={() => setChamberMode('obsidian-reading')}
            className={`min-h-[44px] px-4 py-2 rounded-full border font-sans text-[10px] font-semibold uppercase tracking-[0.2em] transition-all whitespace-nowrap cursor-pointer ${
              chamberMode === 'obsidian-reading'
                ? 'bg-neutral-900 text-emerald-400 border-emerald-500/40 shadow-xs'
                : 'bg-black text-neutral-400 border-neutral-800 hover:text-neutral-200'
            }`}
          >
            Reflection
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={chamberMode === 'cosmic-reading'}
            data-testid="mirror-mode-cosmic"
            onClick={() => {
              setCosmicArchived(false);
              setChamberMode('cosmic-reading');
            }}
            className={`min-h-[44px] px-4 py-2 rounded-full border font-sans text-[10px] font-semibold uppercase tracking-[0.2em] transition-all whitespace-nowrap cursor-pointer ${
              chamberMode === 'cosmic-reading'
                ? 'bg-neutral-900 text-emerald-400 border-emerald-500/40 shadow-xs'
                : 'bg-black text-neutral-400 border-neutral-800 hover:text-neutral-200'
            }`}
          >
            Celestial
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={chamberMode === 'site-graph'}
            data-testid="mirror-mode-site-graph"
            onClick={() => setChamberMode('site-graph')}
            className={`min-h-[44px] px-4 py-2 rounded-full border font-sans text-[10px] font-semibold uppercase tracking-[0.2em] transition-all whitespace-nowrap cursor-pointer ${
              chamberMode === 'site-graph'
                ? 'bg-neutral-900 text-emerald-400 border-emerald-500/40 shadow-xs'
                : 'bg-black text-neutral-400 border-neutral-800 hover:text-neutral-200'
            }`}
          >
            Structural
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={chamberMode === 'semantic-inventory'}
            data-testid="mirror-mode-semantic-inventory"
            onClick={() => {
              setSavedZines(getLocalZines(uid));
              setChamberMode('semantic-inventory');
            }}
            className={`min-h-[44px] px-4 py-2 rounded-full border font-sans text-[10px] font-semibold uppercase tracking-[0.2em] transition-all whitespace-nowrap cursor-pointer ${
              chamberMode === 'semantic-inventory'
                ? 'bg-neutral-900 text-emerald-400 border-emerald-500/40 shadow-xs'
                : 'bg-black text-neutral-400 border-neutral-800 hover:text-neutral-200'
            }`}
          >
            Semantic
          </button>
        </div>
      </header>

      {/* Epistemic & Privacy Boundary Ledger */}
      <div
        data-testid="mirror-epistemic-strip"
        className="relative z-10 rounded-2xl border border-neutral-800/90 bg-neutral-950/90 px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
      >
        <div className="space-y-1 max-w-3xl">
          <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-emerald-400 block">
            {mirrorModeDescriptor.epistemicBadge}
          </span>
          <p className="font-sans text-xs text-neutral-300 leading-relaxed">
            {mirrorModeDescriptor.epistemicBoundary}{' '}
            <span className="text-neutral-400">{mirrorModeDescriptor.privacyBoundary}</span>
          </p>
        </div>
        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-neutral-400 shrink-0">
          {mirrorModeDescriptor.historyLabel}
        </span>
      </div>

      {/* ===================================================================== */}
      {/* PRIMARY VIEW: SITE GRAPH (mimi-you.jsonld)                            */}
      {/* ===================================================================== */}
      {chamberMode === 'site-graph' && (
        <section
          data-testid="silvered-reading-reflection"
          className="relative z-10 space-y-10"
          aria-label="Site Graph Reflection"
        >
          {/* Classic Split Mirror Card */}
          <div className="bg-neutral-950 border border-neutral-800/90 rounded-3xl p-6 sm:p-10 md:p-12 grid lg:grid-cols-12 gap-10 md:gap-12 items-center shadow-md">
            {/* Left 5 Columns: Signature Circular Obsidian Emblem */}
            <div className="lg:col-span-5 flex flex-col items-center space-y-5 min-w-0">
              <div className="w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-black border border-neutral-800 shadow-lg flex flex-col items-center justify-center p-7 sm:p-8 text-center relative overflow-hidden">
                <div
                  className="pointer-events-none absolute inset-0 opacity-25"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 50% 35%, rgba(16,158,108,0.4), transparent 70%)',
                  }}
                />
                <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-neutral-400 mb-3 relative z-10 whitespace-nowrap">
                  SITE GRAPH · {siteSchemaReport.sourceLabel}
                </span>
                <p
                  data-testid="mirror-deterministic-epigraph"
                  className="font-serif italic text-xl sm:text-2xl text-white leading-snug relative z-10 text-balance"
                >
                  “{DETERMINISTIC_MIRROR_EPIGRAPH}”
                </p>
                <p className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.18em] text-neutral-300 relative z-10 tabular-nums">
                  {siteSchemaReport.reflection.extractedNodeCount} ENTITIES ·{' '}
                  {siteSchemaReport.reflection.relationships.length} RELATIONS
                </p>
                <span className="mt-4 inline-block px-3.5 py-1 rounded-full border border-neutral-700 font-mono text-[8.5px] uppercase tracking-[0.22em] text-emerald-400 relative z-10 bg-black/70">
                  {siteSchemaReport.reflection.errorCount === 0
                    ? 'SCHEMA VERIFIED'
                    : `${siteSchemaReport.reflection.errorCount} ERRORS`}
                </span>
              </div>

              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-500 text-center text-balance max-w-xs">
                DETERMINISTIC REFLECTION · ZERO GENERATIVE AI
              </span>
            </div>

            {/* Right 7 Columns: Clean Numbered Site Graph Breakdown */}
            <div className="lg:col-span-7 space-y-6 min-w-0">
              {/* 01 · Principal Site Entities (clickable to expand full entry) */}
              <div className="space-y-3 border-b border-neutral-800 pb-5 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.24em] text-emerald-400">
                    01 · PRINCIPAL SITE ENTITIES
                  </span>
                  <span className="font-mono text-[9px] text-neutral-400 tabular-nums shrink-0">
                    {siteSchemaReport.reflection.graphDigest}
                  </span>
                </div>

                <div className="divide-y divide-neutral-800/80">
                  {siteSchemaReport.reflection.principalEntities.map((entity) => {
                    const entityKey = entity.id || entity.primaryType;
                    return (
                      <button
                        key={entityKey}
                        type="button"
                        data-testid={`principal-entity-${entity.primaryType}`}
                        onClick={() => focusAndExpandEntity(entityKey)}
                        className="w-full text-left py-3 first:pt-1 last:pb-0 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1.5 group cursor-pointer"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-baseline gap-2.5">
                            <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-emerald-400">
                              {entity.primaryType}
                            </span>
                            <span className="font-serif italic text-xl text-white group-hover:text-emerald-300 transition-colors">
                              {entity.name}
                            </span>
                          </div>
                          {entity.description && (
                            <p className="font-sans text-xs text-neutral-400 leading-relaxed max-w-xl">
                              {entity.description}
                            </p>
                          )}
                        </div>
                        <span className="font-mono text-[9.5px] text-neutral-500 group-hover:text-emerald-400 transition-colors shrink-0">
                          {entity.id?.replace('https://www.mimi.you', '')}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 02 · Extracted Relationships */}
              <div className="space-y-2.5 border-b border-neutral-800 pb-5 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.22em] text-neutral-400">
                    02 · EXTRACTED RELATIONSHIPS
                  </span>
                  <span className="font-mono text-[9px] text-neutral-500 tabular-nums shrink-0">
                    {siteSchemaReport.reflection.relationships.length} RESOLVED EDGES
                  </span>
                </div>

                <div className="space-y-1.5">
                  {siteSchemaReport.reflection.relationships.map((rel, idx) => (
                    <div
                      key={`${rel.sourceId}-${rel.predicate}-${rel.targetId}-${idx}`}
                      className="flex flex-wrap items-baseline justify-between gap-2 text-xs py-1"
                    >
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <button
                          type="button"
                          onClick={() => focusAndExpandEntity(rel.sourceId)}
                          className="font-serif italic text-base text-white hover:text-emerald-300 transition-colors cursor-pointer"
                        >
                          {rel.sourceLabel}
                        </button>
                        <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-emerald-400">
                          {rel.predicate}
                        </span>
                        <button
                          type="button"
                          onClick={() => focusAndExpandEntity(rel.targetId)}
                          className="font-serif italic text-base text-neutral-300 hover:text-emerald-300 transition-colors cursor-pointer"
                        >
                          {rel.targetLabel || rel.targetId}
                        </button>
                      </div>
                      <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-neutral-500">
                        {rel.targetResolved ? 'Resolved' : 'External'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* 03 · Validation Summary + Declared JSON-LD Actions */}
              <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] font-semibold uppercase tracking-[0.24em]">
                  <span className="text-emerald-400">03 · STRUCTURAL VALIDATION</span>
                  <span className="text-neutral-400 tabular-nums">
                    {siteSchemaReport.reflection.errorCount} ERRORS ·{' '}
                    {siteSchemaReport.reflection.warningCount} WARNINGS
                  </span>
                </div>
                {siteSchemaReport.reflection.findings.length === 0 ? (
                  <p className="font-serif italic text-base text-neutral-200 leading-relaxed">
                    All declared site entities carry canonical @id URIs, supported Schema.org
                    types, and resolved internal graph references.
                  </p>
                ) : (
                  <ul className="space-y-1 text-xs text-neutral-300">
                    {siteSchemaReport.reflection.findings.map((f) => (
                      <li key={f.id}>
                        <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-amber-400 mr-2">
                          {f.code}
                        </span>
                        {f.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Action Bar: Inspect / Copy Declared JSON-LD */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  data-testid="toggle-site-jsonld"
                  onClick={() => setShowDeclaredJsonLd((v) => !v)}
                  className="min-h-[44px] px-5 py-2.5 rounded-full border border-neutral-700 bg-neutral-900 text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-2 hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  <Code2 size={13} className="text-emerald-400" />
                  <span>{showDeclaredJsonLd ? 'Hide Declared JSON-LD' : 'Inspect Declared JSON-LD'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleCopyText(siteSchemaReport.declaration.rawJson, 'site')}
                  className="min-h-[44px] px-5 py-2.5 rounded-full bg-white text-black hover:bg-neutral-200 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-2 transition-colors cursor-pointer"
                >
                  {copiedSiteJsonLd ? <Check size={13} /> : <Copy size={13} />}
                  <span>{copiedSiteJsonLd ? 'Copied JSON-LD' : 'Copy Site JSON-LD'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Collapsible Declared Site JSON-LD Drawer */}
          {showDeclaredJsonLd && (
            <div
              data-testid="silvered-reading-declaration"
              className="rounded-3xl border border-neutral-800 bg-neutral-950 p-6 sm:p-8 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-emerald-400">
                  DECLARED JSON-LD · {siteSchemaReport.sourceLabel}
                </span>
                <span className="font-mono text-[9.5px] text-neutral-500 tabular-nums">
                  {siteSchemaReport.declaration.declaredNodeCount} NODES
                </span>
              </div>
              <pre className="rounded-2xl border border-neutral-800 bg-black p-5 overflow-x-auto font-mono text-xs leading-relaxed text-neutral-200 max-h-[440px]">
                <code>{siteSchemaReport.declaration.rawJson}</code>
              </pre>
            </div>
          )}

          {/* Expandable Site Graph Entities & Definitions Directory */}
          <section className="space-y-4 pt-2 border-t border-neutral-800">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="block font-mono text-[10px] uppercase tracking-[0.24em] text-neutral-400">
                SITE GRAPH ENTITIES ({siteSchemaReport.reflection.entities.length})
              </span>
              <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-500">
                SELECT ANY ENTRY FOR DEFINITION & LINKED ARTICLES
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
              {siteSchemaReport.reflection.entities.map((entity, idx) => {
                const entityKey = entity.id || `entity_${idx}`;
                const guide = resolveSiteGraphEntityGuide(
                  entity,
                  siteSchemaReport.reflection.relationships
                );
                const isExpanded = expandedEntityId === entityKey;
                const slugId = guide.shortFragment.replace(/^#/, '');

                return (
                  <article
                    key={entityKey}
                    id={`site-graph-entity-${encodeURIComponent(entityKey)}`}
                    data-testid={`site-graph-entity-${slugId || idx}`}
                    className={`rounded-2xl border transition-colors min-w-0 overflow-hidden ${
                      isExpanded
                        ? 'border-emerald-500/50 bg-neutral-950 md:col-span-2'
                        : 'border-neutral-800 bg-neutral-950 hover:border-neutral-700'
                    }`}
                  >
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => toggleEntityExpansion(entityKey)}
                      className="w-full text-left p-5 space-y-2 cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-widest text-neutral-400">
                        <span className="text-emerald-400">{entity.types.join(', ')}</span>
                        <span className="inline-flex items-center gap-2 shrink-0">
                          <span className="tabular-nums">{entity.properties.length} props</span>
                          {isExpanded ? (
                            <ChevronUp size={13} className="text-emerald-400" />
                          ) : (
                            <ChevronDown size={13} className="text-neutral-500" />
                          )}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                        <p className="font-serif italic text-xl sm:text-2xl text-white">
                          {entity.name}
                        </p>
                        <span className="font-mono text-[10px] text-neutral-500 truncate max-w-full">
                          {guide.shortFragment}
                        </span>
                      </div>

                      {!isExpanded && (
                        <p className="font-sans text-xs text-neutral-400 line-clamp-2 leading-relaxed">
                          {guide.definition}
                        </p>
                      )}
                    </button>

                    {isExpanded && (
                      <div
                        data-testid={`site-graph-entity-panel-${slugId || idx}`}
                        className="px-5 pb-6 pt-1 border-t border-neutral-800/80 space-y-5"
                      >
                        {/* Definition Block */}
                        <div className="pt-4 space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px] uppercase tracking-[0.22em]">
                            <span className="text-emerald-400">DEFINITION</span>
                            <span className="text-neutral-500">
                              {guide.definitionSource === 'declared-jsonld'
                                ? 'DECLARED IN MIMI-YOU.JSONLD'
                                : 'EDITORIAL GLOSSARY'}
                            </span>
                          </div>
                          <p className="font-serif italic text-lg sm:text-xl text-white leading-relaxed">
                            {guide.definition}
                          </p>
                          {guide.editorialNote && (
                            <p className="font-sans text-xs sm:text-sm text-neutral-400 leading-relaxed">
                              {guide.editorialNote}
                            </p>
                          )}
                        </div>

                        {/* Associated Articles & Chambers */}
                        {guide.links.length > 0 && (
                          <div className="space-y-2.5 pt-3 border-t border-neutral-800/80">
                            <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-400">
                              ASSOCIATED ARTICLES & CHAMBERS
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                              {guide.links.map((link) =>
                                link.kind === 'external' && link.href ? (
                                  <a
                                    key={`${link.kind}-${link.label}`}
                                    href={link.href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="p-3.5 rounded-xl border border-neutral-800 bg-black hover:border-emerald-500/50 transition-colors flex items-center justify-between gap-3 group min-w-0"
                                  >
                                    <div className="min-w-0">
                                      <span className="block font-serif italic text-base text-white group-hover:text-emerald-300 truncate">
                                        {link.label}
                                      </span>
                                      <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-500 truncate">
                                        {link.subtitle}
                                      </span>
                                    </div>
                                    <ArrowUpRight
                                      size={14}
                                      className="text-neutral-500 group-hover:text-emerald-400 shrink-0"
                                    />
                                  </a>
                                ) : (
                                  <button
                                    key={`${link.kind}-${link.label}`}
                                    type="button"
                                    data-testid={
                                      link.articleSlug
                                        ? `entity-link-article-${link.articleSlug}`
                                        : link.chamber
                                        ? `entity-link-chamber-${link.chamber}`
                                        : undefined
                                    }
                                    onClick={() => handleEntityLinkClick(link)}
                                    className="p-3.5 rounded-xl border border-neutral-800 bg-black hover:border-emerald-500/50 transition-colors flex items-center justify-between gap-3 text-left group min-w-0 cursor-pointer"
                                  >
                                    <div className="min-w-0">
                                      <span className="flex items-center gap-1.5 font-serif italic text-base text-white group-hover:text-emerald-300 truncate">
                                        {link.kind === 'article' && (
                                          <BookOpen size={13} className="text-emerald-400 shrink-0" />
                                        )}
                                        <span className="truncate">{link.label}</span>
                                      </span>
                                      <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-500 truncate">
                                        {link.subtitle}
                                      </span>
                                    </div>
                                    <ArrowUpRight
                                      size={14}
                                      className="text-neutral-500 group-hover:text-emerald-400 shrink-0"
                                    />
                                  </button>
                                )
                              )}
                            </div>
                          </div>
                        )}

                        {/* Declared Properties & Connected Graph Edges */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-3 border-t border-neutral-800/80">
                          <div className="space-y-2 min-w-0">
                            <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-400">
                              DECLARED PROPERTIES ({entity.properties.length})
                            </span>
                            <dl className="divide-y divide-neutral-800/70 rounded-xl border border-neutral-800/80 bg-black px-3.5">
                              {entity.properties.map((prop) => (
                                <div
                                  key={`${prop.key}-${prop.value}`}
                                  className="py-2 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-xs min-w-0"
                                >
                                  <dt className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-neutral-500 shrink-0">
                                    {prop.key}
                                  </dt>
                                  <dd className="font-mono text-[10.5px] text-neutral-200 break-words sm:text-right min-w-0">
                                    {prop.value}
                                  </dd>
                                </div>
                              ))}
                            </dl>
                          </div>

                          <div className="space-y-2 min-w-0">
                            <span className="block font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-400">
                              GRAPH CONNECTIONS ({guide.outgoing.length + guide.incoming.length})
                            </span>
                            {guide.outgoing.length + guide.incoming.length === 0 ? (
                              <p className="font-sans text-xs text-neutral-500">
                                No internal graph references declared for this node.
                              </p>
                            ) : (
                              <div className="space-y-1.5 rounded-xl border border-neutral-800/80 bg-black p-3.5">
                                {guide.outgoing.map((rel, rIdx) => (
                                  <div
                                    key={`out-${rel.predicate}-${rel.targetId}-${rIdx}`}
                                    className="flex flex-wrap items-baseline gap-x-2 text-xs"
                                  >
                                    <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-emerald-400">
                                      {rel.predicate} →
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => focusAndExpandEntity(rel.targetId)}
                                      className="font-serif italic text-sm text-neutral-200 hover:text-emerald-300 transition-colors cursor-pointer"
                                    >
                                      {rel.targetLabel || rel.targetId}
                                    </button>
                                  </div>
                                ))}
                                {guide.incoming.map((rel, rIdx) => (
                                  <div
                                    key={`in-${rel.sourceId}-${rel.predicate}-${rIdx}`}
                                    className="flex flex-wrap items-baseline gap-x-2 text-xs"
                                  >
                                    <button
                                      type="button"
                                      onClick={() => focusAndExpandEntity(rel.sourceId)}
                                      className="font-serif italic text-sm text-neutral-200 hover:text-emerald-300 transition-colors cursor-pointer"
                                    >
                                      {rel.sourceLabel}
                                    </button>
                                    <span className="font-mono text-[9px] uppercase tracking-[0.16em] text-neutral-500">
                                      {rel.predicate} → this
                                    </span>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="font-mono text-[9.5px] text-neutral-500 break-all pt-1">
                          @id: {entity.id || 'Missing @id'}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          </section>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SECONDARY VIEW: OBSIDIAN READING + RETURN JSON-LD                     */}
      {/* ===================================================================== */}
      {chamberMode === 'obsidian-reading' && (
        <section
          data-testid="silvered-reading-interpretation"
          className="relative z-10 space-y-8"
          aria-label="Obsidian Contemplative Reading"
        >
          {/* Personalization & Alignment Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="font-serif italic text-base sm:text-lg text-neutral-300">
              Mimi is an instrument of interpretation. Not an authority on the interpreted.
            </p>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                aria-pressed={personalizationEnabled}
                onClick={() => setPersonalizationEnabled(!personalizationEnabled)}
                className={`min-h-[44px] px-4 py-2 rounded-full border font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-2 transition-all cursor-pointer ${
                  personalizationEnabled
                    ? 'bg-neutral-900 text-emerald-400 border-emerald-500/40 shadow-xs'
                    : 'bg-black text-neutral-400 border-neutral-800'
                }`}
              >
                <Shield size={12} />
                <span>
                  {personalizationEnabled
                    ? 'PERSONALIZATION: ENABLED'
                    : 'PERSONALIZATION: NEUTRAL'}
                </span>
              </button>

              {reading && (
                <span className="px-4 py-2 rounded-full bg-neutral-900 border border-neutral-800 font-mono text-[10px] uppercase tracking-[0.18em] text-neutral-300">
                  ALIGNMENT: {(reading.qualitativeAlignment || 'CALIBRATED').toUpperCase()}
                </span>
              )}
            </div>
          </div>

          {/* DROP A SENTENCE — Quick Mirror Reading on a Small Note */}
          <div
            data-testid="obsidian-drop-a-sentence-card"
            className="bg-neutral-950 border border-neutral-800/90 rounded-3xl p-6 sm:p-8 space-y-6 shadow-md"
          >
            <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-800 pb-4">
              <div className="space-y-1">
                <span className="font-mono text-[9.5px] font-semibold uppercase tracking-[0.24em] text-emerald-400 block">
                  DROP A SENTENCE · QUICK READING
                </span>
                <h2 className="font-serif italic text-2xl sm:text-3xl text-white">
                  Leave a stray line or small note for an immediate reflection
                </h2>
              </div>
              <span className="font-mono text-[9.5px] uppercase tracking-[0.16em] text-neutral-500 tabular-nums">
                {droppedNote.length}/600
              </span>
            </div>

            <div className="space-y-3">
              <textarea
                data-testid="obsidian-drop-sentence-input"
                value={droppedNote}
                onChange={(e) => setDroppedNote(e.target.value.slice(0, 600))}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    e.preventDefault();
                    void handleCastDroppedSentence();
                  }
                }}
                rows={3}
                placeholder="Write a single sentence, overheard phrase, or small note you want mirrored back…"
                className="w-full rounded-2xl bg-black border border-neutral-800 focus:border-emerald-500/60 focus:outline-none px-4 py-3.5 font-serif italic text-base sm:text-lg text-white placeholder:text-neutral-500 resize-y leading-relaxed"
              />

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    'I keep saving things for a version of me I haven’t met yet.',
                    'Everyone in the room was polite, and none of us said the true thing.',
                    'Morning light on an unmade desk feels more honest than a finished plan.',
                  ].map((promptSample) => (
                    <button
                      key={promptSample}
                      type="button"
                      onClick={() => setDroppedNote(promptSample)}
                      className="px-3 py-1.5 rounded-full border border-neutral-800 bg-black hover:border-neutral-600 text-neutral-400 hover:text-neutral-200 font-serif italic text-xs transition-colors cursor-pointer text-left"
                    >
                      “{promptSample.slice(0, 44)}…”
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  data-testid="obsidian-cast-sentence-btn"
                  onClick={() => void handleCastDroppedSentence()}
                  disabled={quickLoading || !droppedNote.trim()}
                  className="min-h-[42px] px-5 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-black font-mono text-[10px] font-semibold uppercase tracking-[0.2em] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-45 shrink-0"
                >
                  {quickLoading ? (
                    <Loader2 size={13} className="animate-spin" />
                  ) : (
                    <Sparkles size={13} />
                  )}
                  <span>{quickLoading ? 'Reading…' : 'Cast into Mirror'}</span>
                </button>
              </div>
            </div>

            {quickError && (
              <div
                role="alert"
                data-testid="obsidian-quick-reading-error"
                className="rounded-2xl border border-rose-500/40 bg-rose-950/35 px-4 py-3 text-xs text-rose-200 flex items-center justify-between gap-3"
              >
                <span className="font-sans leading-relaxed">{quickError}</span>
                <button
                  type="button"
                  onClick={() => setQuickError(null)}
                  className="font-mono text-[9.5px] uppercase tracking-wider text-rose-300 hover:text-white shrink-0 cursor-pointer"
                >
                  Dismiss
                </button>
              </div>
            )}

            {quickReading && (
              <div
                data-testid="obsidian-quick-reading-result"
                className="rounded-2xl border border-emerald-500/30 bg-black p-5 sm:p-7 space-y-5 animate-in fade-in duration-200"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-neutral-800 pb-3">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.22em] text-emerald-400 font-semibold">
                    MIRROR RETURN · {quickReading.alignment.toUpperCase()}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-neutral-500">
                    {quickReading.subtextTension.poleA} ↔ {quickReading.subtextTension.poleB}
                  </span>
                </div>

                <div className="space-y-2">
                  <p className="font-serif italic text-sm text-neutral-400 border-l-2 border-neutral-700 pl-3">
                    “{quickReading.echoedNote}”
                  </p>
                  <h3 className="font-serif italic text-2xl sm:text-3xl text-white">
                    {quickReading.title}
                  </h3>
                  <p className="font-serif text-base sm:text-lg text-neutral-200 leading-relaxed">
                    {quickReading.reflection}
                  </p>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-neutral-800/80">
                  <div className="space-y-1">
                    <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-neutral-500 block">
                      MATERIAL RESONANCE
                    </span>
                    <p className="font-serif italic text-sm text-neutral-300 leading-relaxed">
                      {quickReading.materialResonance}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-emerald-400 block">
                      COUNTER-QUESTION
                    </span>
                    <p className="font-serif italic text-sm text-white leading-relaxed">
                      {quickReading.counterQuestion}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => void handleArchiveQuickReading(quickReading)}
                    disabled={quickArchivedId === quickReading.id}
                    className="px-3.5 py-2 rounded-full border border-neutral-700 bg-neutral-900 hover:border-emerald-500/60 text-neutral-200 font-mono text-[9.5px] uppercase tracking-[0.18em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {quickArchivedId === quickReading.id ? (
                      <Check size={11} className="text-emerald-400" />
                    ) : (
                      <Bookmark size={11} />
                    )}
                    <span>
                      {quickArchivedId === quickReading.id ? 'Saved to Pocket' : 'Save to Pocket'}
                    </span>
                  </button>
                  {onExploreInScry && (
                    <button
                      type="button"
                      onClick={() =>
                        onExploreInScry(`${quickReading.title} — ${quickReading.echoedNote}`)
                      }
                      className="px-3.5 py-2 rounded-full border border-neutral-800 bg-black hover:border-neutral-600 text-neutral-300 font-mono text-[9.5px] uppercase tracking-[0.18em] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Compass size={11} />
                      <span>Explore in Scry</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {quickReadingHistory.length > 1 && (
              <div className="pt-2 border-t border-neutral-800/80 space-y-2">
                <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-neutral-500 block">
                  RECENT DROPPED NOTES
                </span>
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {quickReadingHistory.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setQuickReading(item);
                        setDroppedNote(item.echoedNote);
                      }}
                      className={`shrink-0 max-w-[240px] truncate px-3 py-1.5 rounded-full border font-serif italic text-xs transition-colors cursor-pointer ${
                        quickReading?.id === item.id
                          ? 'border-emerald-500/50 bg-neutral-900 text-emerald-300'
                          : 'border-neutral-800 bg-black text-neutral-400 hover:text-neutral-200'
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {readingError && (
            <div
              role="alert"
              data-testid="obsidian-daily-reading-error"
              className="rounded-2xl border border-rose-500/40 bg-rose-950/35 px-5 py-3.5 text-xs text-rose-200 flex flex-wrap items-center justify-between gap-3"
            >
              <span className="font-sans leading-relaxed">{readingError}</span>
              <button
                type="button"
                onClick={() => void invokeContemplativeReading()}
                disabled={loading}
                className="px-3 py-1.5 rounded-full border border-rose-400/40 hover:bg-rose-900/40 font-mono text-[9.5px] uppercase tracking-wider text-rose-100 cursor-pointer shrink-0"
              >
                Retry Reading
              </button>
            </div>
          )}

          {!reading ? (
            <div className="bg-neutral-950 border border-neutral-800/90 rounded-3xl p-8 sm:p-12 flex flex-col items-center text-center space-y-6 shadow-md">
              <div className="w-56 h-56 rounded-full bg-black border border-neutral-800 shadow-lg flex flex-col items-center justify-center p-7 text-center relative overflow-hidden">
                <div
                  className="pointer-events-none absolute inset-0 opacity-25"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 50% 35%, rgba(16,158,108,0.4), transparent 70%)',
                  }}
                />
                <span className="font-mono text-[8px] uppercase tracking-[0.26em] text-neutral-400 mb-2 relative z-10">
                  OBSIDIAN SPECIMEN · STANDBY
                </span>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-neutral-200 leading-relaxed relative z-10">
                  A SINGLE, OBSIDIAN-BLACK LEAF RESTING ON A BLOCK OF POROUS WHITE TRAVERTINE
                  STONE.
                </p>
              </div>

              <div className="space-y-2 max-w-md">
                <h2 className="font-serif italic text-3xl text-white">
                  Generate Today’s Full Reading
                </h2>
                <p className="font-sans text-xs sm:text-sm text-neutral-400 leading-relaxed">
                  Invoke a 5-part contemplative mirror reading from your approved Taste Profile and
                  anchors, with a structured JSON-LD return payload ready to inspect or copy.
                </p>
              </div>

              <button
                type="button"
                onClick={invokeContemplativeReading}
                disabled={loading}
                className="min-h-[44px] px-6 py-3 rounded-full bg-white text-black hover:bg-neutral-200 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <Loader2 size={13} className="animate-spin text-black" />
                ) : (
                  <Sparkles size={13} />
                )}
                <span>{loading ? 'Synthesizing…' : 'Invoke Obsidian Reading'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="bg-neutral-950 border border-neutral-800/90 rounded-3xl p-6 sm:p-10 md:p-12 grid lg:grid-cols-12 gap-10 md:gap-12 items-center shadow-md">
                {/* Left 5 Columns: Circular Obsidian Botanical Emblem */}
                <div className="lg:col-span-5 flex flex-col items-center space-y-5">
                  <div className="w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-black border border-neutral-800 shadow-lg flex flex-col items-center justify-center p-8 text-center relative overflow-hidden">
                    <div
                      className="pointer-events-none absolute inset-0 opacity-25"
                      style={{
                        backgroundImage:
                          'radial-gradient(circle at 50% 35%, rgba(16,158,108,0.4), transparent 70%)',
                      }}
                    />
                    <span className="font-mono text-[8px] uppercase tracking-[0.28em] text-neutral-400 mb-3 relative z-10">
                      OBSIDIAN SPECIMEN · {reading.dateKey}
                    </span>
                    <p className="font-serif italic text-xs sm:text-sm text-neutral-200 leading-relaxed relative z-10 line-clamp-5">
                      {reading.todaysMotif.summary ||
                        'A single obsidian specimen held in quiet specular relief.'}
                    </p>
                    <span className="mt-4 inline-block px-3 py-1 rounded-full border border-neutral-700 font-mono text-[8px] uppercase tracking-[0.24em] text-emerald-400 relative z-10 bg-black/60 max-w-full truncate">
                      {reading.todaysMotif.title}
                    </span>
                  </div>

                  <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-neutral-500 text-center">
                    SYMBOLIC EDITORIAL REFLECTION · NON-DIAGNOSTIC
                  </span>
                </div>

                {/* Right 7 Columns: 5-Part Contemplative Reading */}
                <div className="lg:col-span-7 space-y-6">
                  <div className="space-y-1.5 border-b border-neutral-800 pb-5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.24em] text-emerald-400">
                        01 · TODAY’S MOTIF
                      </span>
                      <span className="font-mono text-[9px] text-neutral-400">
                        {reading.todaysMotif.attributedTo}
                      </span>
                    </div>
                    <h2 className="font-serif italic text-3xl sm:text-5xl text-white leading-tight">
                      “{reading.todaysMotif.title}”
                    </h2>
                    <p className="font-serif italic text-base text-neutral-400">
                      {reading.todaysMotif.summary}
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-6 border-b border-neutral-800 pb-5">
                    <div className="space-y-1.5">
                      <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.22em] text-neutral-400">
                        02 · RECURRING CREATIVE TENSION ({reading.recurringCreativeTension.poles[0]}{' '}
                        ↔ {reading.recurringCreativeTension.poles[1]})
                      </span>
                      <p className="font-serif italic text-lg text-neutral-200 leading-relaxed">
                        {reading.recurringCreativeTension.description}
                      </p>
                    </div>

                    <div className="space-y-1.5">
                      <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.22em] text-neutral-400">
                        03 · ASSOCIATED REFERENCE ({reading.associatedReference.sourceType})
                      </span>
                      <p className="font-serif italic text-lg text-neutral-200 leading-relaxed">
                        {reading.associatedReference.title} —{' '}
                        {reading.associatedReference.context}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 border-b border-neutral-800 pb-5">
                    <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.22em] text-neutral-400">
                      04 · REFLECTIVE INTERPRETATION
                    </span>
                    <p className="font-serif italic text-xl sm:text-2xl text-white leading-relaxed">
                      {reading.reflectiveInterpretation}
                    </p>
                  </div>

                  <div className="p-5 rounded-2xl bg-neutral-900 border border-neutral-800 space-y-1.5">
                    <div className="flex items-center gap-2 font-mono text-[9px] font-semibold uppercase tracking-[0.24em] text-emerald-400">
                      <Sparkles size={12} />
                      <span>05 · OPTIONAL CREATIVE EXERCISE</span>
                    </div>
                    <p className="font-serif italic text-lg text-neutral-200 leading-relaxed">
                      {reading.optionalCreativeExercise}
                    </p>
                  </div>

                  {/* Action Controls including Return JSON-LD */}
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={invokeContemplativeReading}
                      disabled={loading}
                      className="min-h-[44px] px-5 py-3 rounded-full border border-neutral-700 bg-neutral-900 text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-2 hover:bg-neutral-800 transition-colors cursor-pointer"
                    >
                      {loading ? (
                        <Loader2 size={13} className="animate-spin text-emerald-400" />
                      ) : (
                        <RefreshCw size={13} />
                      )}
                      <span>Regenerate Reading</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleArchiveReading}
                      disabled={isArchived || isArchiving}
                      className={`min-h-[44px] px-6 py-3 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-2 transition-all cursor-pointer ${
                        isArchived
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white text-black hover:bg-neutral-200'
                      }`}
                    >
                      {isArchiving ? (
                        <Loader2 size={13} className="animate-spin text-black" />
                      ) : isArchived ? (
                        <Check size={13} />
                      ) : (
                        <Bookmark size={13} />
                      )}
                      <span>{isArchived ? 'Saved in Pocket (Private)' : 'Save to Pocket'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="toggle-reading-jsonld"
                      onClick={() => setShowReadingJsonLd((v) => !v)}
                      className="min-h-[44px] px-5 py-3 rounded-full border border-neutral-700 bg-black text-neutral-200 hover:border-emerald-500/50 hover:text-emerald-300 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-2 transition-colors cursor-pointer"
                    >
                      <Code2 size={13} />
                      <span>{showReadingJsonLd ? 'Hide Reading JSON-LD' : 'Return JSON-LD'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="propose-reading-to-lexicon-btn"
                      onClick={() => {
                        if (!reading) return;
                        proposeLexiconTerm(uid, {
                          term: reading.todaysMotif.title,
                          externalDefinition: `${reading.associatedReference.title} — ${reading.associatedReference.context}`,
                          studioMeaning: reading.reflectiveInterpretation,
                          sourceRef: {
                            label: `Obsidian Mirror Reading (${reading.todaysMotif.title})`,
                            chamber: 'Obsidian Mirror',
                          },
                        });
                        setIsProposedToLexicon(true);
                      }}
                      disabled={isProposedToLexicon}
                      className={`min-h-[44px] px-5 py-3 rounded-full border font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-2 transition-colors cursor-pointer ${
                        isProposedToLexicon
                          ? 'bg-emerald-900/60 border-emerald-500/60 text-emerald-200'
                          : 'border-neutral-700 bg-neutral-900 text-neutral-200 hover:border-emerald-500/60 hover:text-emerald-300'
                      }`}
                    >
                      {isProposedToLexicon ? <Check size={13} /> : <BookOpen size={13} />}
                      <span>{isProposedToLexicon ? 'Proposed to Lexicon' : 'Propose to Lexicon'}</span>
                    </button>

                    {onExploreInScry && (
                      <button
                        type="button"
                        onClick={() =>
                          onExploreInScry(
                            `${reading.todaysMotif.title} — ${reading.associatedReference.title}`
                          )
                        }
                        className="min-h-[44px] px-5 py-3 rounded-full bg-emerald-950/80 text-emerald-300 border border-emerald-700/50 font-sans text-[10px] font-semibold uppercase tracking-[0.2em] flex items-center gap-2 hover:bg-emerald-900 transition-all cursor-pointer"
                      >
                        <Compass size={13} />
                        <span>Explore in Scry</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Collapsible Return JSON-LD Payload for the Active Obsidian Reading */}
              {showReadingJsonLd && (
                <div
                  data-testid="reading-jsonld-panel"
                  className="rounded-3xl border border-neutral-800 bg-neutral-950 p-6 sm:p-8 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-800 pb-3">
                    <div>
                      <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-emerald-400 block">
                        OBSIDIAN READING · RETURN JSON-LD
                      </span>
                      <span className="font-mono text-[9.5px] text-neutral-500">
                        Linked to #website, #application, and #organization · epistemicRole: non-authoritative-interpretation
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleCopyText(readingJsonLdString, 'reading')}
                      className="px-4 py-2 rounded-full border border-neutral-700 bg-neutral-900 text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center gap-2 hover:bg-neutral-800 transition-colors cursor-pointer"
                    >
                      {copiedReadingJsonLd ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                      <span>{copiedReadingJsonLd ? 'Copied' : 'Copy Reading JSON-LD'}</span>
                    </button>
                  </div>

                  <pre className="rounded-2xl border border-neutral-800 bg-black p-5 overflow-x-auto font-mono text-xs leading-relaxed text-neutral-200 max-h-[420px]">
                    <code>{readingJsonLdString}</code>
                  </pre>
                </div>
              )}
            </div>
          )}

          {/* Cached Reading History Archive Instrument (Available Without AI) */}
          {history.length > 0 && (
            <div data-testid="mirror-history-archive-instrument" className="pt-4 border-t border-neutral-800">
              <ChamberInstruments
                label={`Archive · Cached Local Readings (${history.length}) — available without AI`}
                className="rounded-2xl border border-neutral-800 bg-neutral-950/90 text-neutral-200 px-5 py-3"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                  {history.slice(0, 6).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setReading(item)}
                      className={`p-5 rounded-2xl border text-left transition-all space-y-2 cursor-pointer ${
                        reading?.id === item.id
                          ? 'border-emerald-500 bg-emerald-950/40 text-white'
                          : 'border-neutral-800 bg-black text-neutral-300 hover:border-neutral-600'
                      }`}
                    >
                      <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-widest text-neutral-400">
                        <span>{item.dateKey}</span>
                        <span>{item.personalizationEnabled ? 'PERSONALIZED' : 'NEUTRAL'}</span>
                      </div>
                      <p className="font-serif italic text-xl text-white line-clamp-1">
                        “{item.todaysMotif.title}”
                      </p>
                      <p className="font-sans text-xs text-neutral-400 line-clamp-2">
                        {item.associatedReference.title}
                      </p>
                    </button>
                  ))}
                </div>
              </ChamberInstruments>
            </div>
          )}
        </section>
      )}

      {/* ===================================================================== */}
      {/* THIRD VIEW: PUBLICATION SEMANTIC INVENTORY (THE CONCORDANCE)          */}
      {/* ===================================================================== */}
      {chamberMode === 'semantic-inventory' && (
        <section
          data-testid="obsidian-semantic-inventory"
          className="relative z-10 space-y-6"
          aria-label="Publication Semantic Inventory"
        >
          <div className="bg-neutral-950 border border-neutral-800 rounded-3xl p-6 sm:p-8 space-y-6">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b border-neutral-800 pb-5">
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-emerald-400 font-semibold block">
                  Obsidian Mirror · Semantic Inventory &amp; Portability
                </span>
                <h2 className="font-serif italic text-2xl sm:text-3xl text-white">
                  Inspectable Publication Graph
                </h2>
                <p className="text-xs text-neutral-400 max-w-2xl">
                  Separates authored declarations, extracted relationships, and generated interpretations. Private workspace declarations are withheld from Public JSON-LD export.
                </p>
              </div>

              {savedZines.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedInventoryZine?.id || ''}
                    onChange={(e) => setSelectedInventoryZineId(e.target.value)}
                    aria-label="Select saved publication to inspect"
                    className="px-3 py-2 rounded-xl bg-black border border-neutral-700 text-xs text-white font-mono cursor-pointer max-w-xs"
                  >
                    {savedZines.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {!publicationInventory ? (
              <div className="p-10 text-center border border-dashed border-neutral-800 rounded-2xl space-y-2">
                <BookOpen size={22} className="mx-auto text-neutral-500" />
                <p className="font-serif italic text-sm text-neutral-400">
                  No saved publications in your local archive yet. Create a Zine in Studio to inspect its Semantic Inventory here.
                </p>
              </div>
            ) : (
              <div className="space-y-6">
                {/* Summary Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-4 rounded-2xl border border-neutral-800 bg-black/60 space-y-1">
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-neutral-400 block">
                      Authored Declarations
                    </span>
                    <span className="font-mono text-2xl text-white tabular-nums">
                      {publicationInventory.authoredDeclarations.length}
                    </span>
                  </div>
                  <div className="p-4 rounded-2xl border border-neutral-800 bg-black/60 space-y-1">
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-neutral-400 block">
                      Extracted Relations
                    </span>
                    <span className="font-mono text-2xl text-white tabular-nums">
                      {publicationInventory.extractedRelationships.length}
                    </span>
                  </div>
                  <div className="p-4 rounded-2xl border border-neutral-800 bg-black/60 space-y-1">
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-neutral-400 block">
                      Withheld Private
                    </span>
                    <span className="font-mono text-2xl text-emerald-400 tabular-nums">
                      {publicationInventory.withheldPrivateCount}
                    </span>
                  </div>
                  <div className="p-4 rounded-2xl border border-neutral-800 bg-black/60 space-y-1">
                    <span className="font-mono text-[9.5px] uppercase tracking-wider text-neutral-400 block">
                      Visibility Scope
                    </span>
                    <span className="font-mono text-sm uppercase tracking-wider text-neutral-200 block pt-1">
                      {publicationInventory.visibility}
                    </span>
                  </div>
                </div>

                {/* 3 Separated Columns: Authored / Relationships / Interpretations */}
                <div className="grid lg:grid-cols-3 gap-4">
                  <div className="p-4 rounded-2xl border border-neutral-800 bg-black/50 space-y-3">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400 font-semibold block">
                      01 · Authored Declarations
                    </span>
                    {publicationInventory.authoredDeclarations.length === 0 ? (
                      <p className="text-xs text-neutral-500">
                        No chamber references declared on this edition.
                      </p>
                    ) : (
                      <div className="divide-y divide-neutral-800">
                        {publicationInventory.authoredDeclarations.map((d) => (
                          <div key={`${d.chamber}_${d.entityId}`} className="py-2 first:pt-0 space-y-0.5">
                            <div className="font-mono text-[9.5px] text-neutral-400">
                              {d.chamber} · v{d.version} ·{' '}
                              <span className={d.publicPermitted ? 'text-emerald-400' : 'text-amber-400'}>
                                {d.publicPermitted ? 'Public OK' : 'Private (Withheld)'}
                              </span>
                            </div>
                            <p className="font-serif italic text-sm text-white">{d.label}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-2xl border border-neutral-800 bg-black/50 space-y-3">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-300 font-semibold block">
                      02 · Extracted Relationships
                    </span>
                    {publicationInventory.extractedRelationships.length === 0 ? (
                      <p className="text-xs text-neutral-500">
                        No explicit cross-chamber relationship edges yet.
                      </p>
                    ) : (
                      <div className="divide-y divide-neutral-800">
                        {publicationInventory.extractedRelationships.map((rel, i) => (
                          <div key={i} className="py-2 first:pt-0 space-y-0.5">
                            <span className="font-mono text-[9.5px] text-emerald-400 block">
                              {rel.predicate}
                            </span>
                            <p className="text-xs text-neutral-200">{rel.object}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="p-4 rounded-2xl border border-neutral-800 bg-black/50 space-y-3">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-300 font-semibold block">
                      03 · Generated Interpretations
                    </span>
                    {publicationInventory.generatedInterpretations.length === 0 ? (
                      <p className="text-xs text-neutral-500">
                        No generated interpretations recorded.
                      </p>
                    ) : (
                      <div className="divide-y divide-neutral-800">
                        {publicationInventory.generatedInterpretations.map((interp, i) => (
                          <div key={i} className="py-2 first:pt-0 space-y-0.5">
                            <span className="font-mono text-[9.5px] text-neutral-400 block">
                              {interp.instrument} · Generated Interpretation
                            </span>
                            <p className="font-serif italic text-xs text-neutral-200">
                              {interp.summary}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* 04 · 5-Category Validation Findings */}
                <div className="space-y-3">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-300 font-semibold block">
                    04 · Semantic Validation &amp; Discoverability Boundaries
                  </span>
                  <div className="divide-y divide-neutral-800 border border-neutral-800 rounded-2xl bg-black/50 px-4">
                    {publicationInventory.validationFindings.map((f, idx) => (
                      <div key={idx} className="py-3 flex flex-wrap items-baseline justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="font-mono text-[9.5px] uppercase tracking-wider text-neutral-400">
                            {f.category.replace(/_/g, ' ')}
                          </div>
                          <p className="text-xs text-neutral-200">{f.message}</p>
                        </div>
                        <span
                          className={`font-mono text-[9.5px] uppercase tracking-wider shrink-0 ${
                            f.status === 'pass'
                              ? 'text-emerald-400'
                              : f.status === 'advisory'
                              ? 'text-amber-400'
                              : 'text-red-400'
                          }`}
                        >
                          {f.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Public JSON-LD Export */}
                <div className="space-y-3 pt-2 border-t border-neutral-800">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-emerald-400 font-semibold">
                      Public-Safe JSON-LD Artifact (Private Workspace Fields Excluded)
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (typeof navigator !== 'undefined' && navigator.clipboard) {
                            navigator.clipboard.writeText(inventoryJsonLdString);
                            setCopiedInventoryJsonLd(true);
                            setTimeout(() => setCopiedInventoryJsonLd(false), 2000);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg border border-neutral-700 hover:border-emerald-500 font-mono text-[10px] text-neutral-200 flex items-center gap-1.5 cursor-pointer"
                      >
                        {copiedInventoryJsonLd ? <Check size={12} className="text-emerald-400" /> : <Copy size={12} />}
                        <span>{copiedInventoryJsonLd ? 'Copied' : 'Copy JSON-LD'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const blob = new Blob([inventoryJsonLdString], {
                            type: 'application/ld+json',
                          });
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `${publicationInventory.slug || 'publication'}.semantic-inventory.jsonld`;
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-mono text-[10px] uppercase tracking-wider flex items-center gap-1.5 cursor-pointer"
                      >
                        <Download size={12} />
                        <span>Download JSON-LD</span>
                      </button>
                    </div>
                  </div>
                  <pre className="p-4 rounded-2xl bg-black border border-neutral-800 font-mono text-[11px] text-neutral-300 overflow-x-auto max-h-72">
                    {inventoryJsonLdString}
                  </pre>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* COSMIC READING PANEL (BIG THREE & LIVE SKY TRANSIT)                   */}
      {/* ===================================================================== */}
      {chamberMode === 'cosmic-reading' && (
        <section
          data-testid="obsidian-cosmic-reading"
          className="relative z-10 space-y-8"
          aria-label="Cosmic Reading Panel"
        >
          {/* Perspective Switch & Quick Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-xl bg-neutral-950 border border-neutral-800 gap-1">
              <button
                type="button"
                aria-pressed={activeCosmicReading.mode === 'personal'}
                onClick={() => {
                  if (hasPersonalCosmic) {
                    setCosmicLens('personal');
                  } else {
                    setShowCosmicEditor(true);
                  }
                }}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer ${
                  activeCosmicReading.mode === 'personal'
                    ? 'bg-neutral-900 text-emerald-400 border border-emerald-500/35'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Personal Chart
              </button>
              <button
                type="button"
                aria-pressed={activeCosmicReading.mode === 'sky'}
                onClick={() => setCosmicLens('sky')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-lg font-sans text-xs font-medium transition-colors cursor-pointer ${
                  activeCosmicReading.mode === 'sky'
                    ? 'bg-neutral-900 text-emerald-400 border border-emerald-500/35'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                Today’s Sky Transit
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {cosmicSavedNotice && (
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-emerald-400">
                  {cosmicSavedNotice}
                </span>
              )}
              <button
                type="button"
                onClick={() => setShowCosmicEditor((prev) => !prev)}
                className="min-h-[44px] px-4 py-2 rounded-xl border border-neutral-700 bg-neutral-950 hover:border-emerald-500/60 font-sans text-xs font-medium text-neutral-200 transition-colors cursor-pointer"
              >
                {showCosmicEditor
                  ? 'Close Chart Setup'
                  : hasPersonalCosmic
                  ? 'Edit Sun · Moon · Rising'
                  : 'Set Your Big Three'}
              </button>
              <button
                type="button"
                onClick={handleArchiveCosmicReading}
                disabled={cosmicArchived}
                className={`min-h-[44px] px-4 py-2 rounded-xl border font-sans text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  cosmicArchived
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                    : 'border-neutral-800 bg-black text-neutral-300 hover:border-neutral-600'
                }`}
              >
                {cosmicArchived ? <Check size={13} /> : <Bookmark size={13} />}
                <span>{cosmicArchived ? 'Archived to Pocket (Private)' : 'Archive Reading'}</span>
              </button>
            </div>
          </div>

          {/* Inline Cosmic Editor (Birth City Search + Manual Big Three) */}
          {showCosmicEditor && (
            <div className="rounded-3xl border border-neutral-800 bg-neutral-950 p-6 sm:p-8 space-y-4">
              <div className="flex items-center justify-between gap-2 border-b border-neutral-800 pb-3">
                <div>
                  <span className="block font-mono text-[9.5px] uppercase tracking-[0.2em] text-emerald-400">
                    PERSONAL COSMIC COORDINATES
                  </span>
                  <h2 className="font-serif italic text-xl text-white">
                    Birth Chart or Manual Rising · Moon · Sun
                  </h2>
                </div>
                {cosmicSaving && <Loader2 size={14} className="animate-spin text-emerald-400" />}
              </div>

              <CosmicCoordinatesEditor
                value={profile?.celestialProfile || null}
                onChange={handleSaveMirrorCosmicProfile}
                variant="obsidian"
                showInfluenceStrength={false}
                showHideOnShareDefault
                onClear={() => handleSaveMirrorCosmicProfile(null)}
              />
            </div>
          )}

          {/* Split Mirror Cosmic Reading Card */}
          <div className="bg-neutral-950 border border-neutral-800/90 rounded-3xl p-6 sm:p-10 md:p-12 grid lg:grid-cols-12 gap-10 md:gap-12 items-center shadow-md">
            {/* Left 5 Columns: Circular Celestial Emblem */}
            <div className="lg:col-span-5 flex flex-col items-center space-y-5 min-w-0">
              <div className="w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-black border border-neutral-800 shadow-lg flex flex-col items-center justify-center p-7 sm:p-8 text-center relative overflow-hidden">
                <div
                  className="pointer-events-none absolute inset-0 opacity-25"
                  style={{
                    backgroundImage:
                      'radial-gradient(circle at 50% 35%, rgba(16,158,108,0.42), transparent 70%)',
                  }}
                />
                <span className="font-mono text-[8.5px] uppercase tracking-[0.22em] text-neutral-400 mb-3 relative z-10">
                  {activeCosmicReading.mode === 'personal' ? 'NATAL TRIAD' : 'LIVE SKY TRANSIT'}
                </span>

                <div className="flex items-center justify-center gap-3 text-2xl text-emerald-400 mb-2 relative z-10">
                  <span>{getZodiacMeta(activeCosmicReading.sunSign)?.glyph || '☉'}</span>
                  <span>{getZodiacMeta(activeCosmicReading.moonSign)?.glyph || '☽'}</span>
                  {activeCosmicReading.risingSign && (
                    <span>{getZodiacMeta(activeCosmicReading.risingSign)?.glyph}</span>
                  )}
                </div>

                <p className="font-serif italic text-xl sm:text-2xl text-white leading-snug relative z-10 text-balance">
                  {activeCosmicReading.synthesis.headline}
                </p>

                <p className="mt-3 font-mono text-[9.5px] uppercase tracking-[0.16em] text-neutral-300 relative z-10">
                  {activeCosmicReading.lunarPhaseLabel}
                </p>

                <span className="mt-3 font-mono text-[9px] text-neutral-400 relative z-10">
                  {activeCosmicReading.synthesis.elementalSummary}
                </span>
              </div>

              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-neutral-500 text-center max-w-xs">
                {activeCosmicReading.sourceLabel}
              </span>
            </div>

            {/* Right 7 Columns: Numbered Cosmic Reading Breakdown */}
            <div className="lg:col-span-7 space-y-6 min-w-0">
              {/* 01 · In One Moment (Situational Big Three Reading + Why This Reading?) */}
              {activeCosmicReading.synthesis.situationalReading && (
                <div className="space-y-3 border-b border-neutral-800 pb-5">
                  <span className="block font-mono text-[9.5px] font-semibold uppercase tracking-[0.22em] text-emerald-400">
                    01 · IN ONE MOMENT
                  </span>
                  <p className="font-serif text-lg sm:text-[19px] text-neutral-100 leading-relaxed">
                    {activeCosmicReading.synthesis.situationalReading}
                  </p>
                  {activeCosmicReading.synthesis.reflectionQuestion && (
                    <p className="font-serif italic text-[15px] text-emerald-300/95 leading-relaxed">
                      {activeCosmicReading.synthesis.reflectionQuestion}
                    </p>
                  )}

                  {activeCosmicReading.synthesis.whyThisReading &&
                    activeCosmicReading.synthesis.whyThisReading.entries.length > 0 && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => setShowWhyThisReading((prev) => !prev)}
                          aria-expanded={showWhyThisReading}
                          className="w-full flex items-center justify-between gap-2 text-left py-1.5 border-t border-neutral-800/80 text-neutral-300 hover:text-white transition-colors cursor-pointer"
                        >
                          <span className="font-mono text-[9.5px] uppercase tracking-[0.18em]">
                            Why this reading? ·{' '}
                            {activeCosmicReading.synthesis.whyThisReading.entries
                              .map((e) => e.label)
                              .join(' · ')}
                          </span>
                          {showWhyThisReading ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                        </button>

                        {showWhyThisReading && (
                          <div className="mt-2.5 space-y-3 rounded-xl border border-neutral-800 bg-black/70 p-4">
                            {activeCosmicReading.synthesis.whyThisReading.sharedSignNotes.length >
                              0 && (
                              <div className="space-y-1 border-b border-neutral-800 pb-2.5">
                                <span className="block font-mono text-[9px] uppercase tracking-[0.16em] text-emerald-400">
                                  Repeated Sign Distinction
                                </span>
                                {activeCosmicReading.synthesis.whyThisReading.sharedSignNotes.map(
                                  (note, idx) => (
                                    <p
                                      key={idx}
                                      className="font-sans text-xs text-neutral-300 leading-relaxed"
                                    >
                                      {note}
                                    </p>
                                  )
                                )}
                              </div>
                            )}

                            <dl className="divide-y divide-neutral-800/80">
                              {activeCosmicReading.synthesis.whyThisReading.entries.map((entry) => (
                                <div key={entry.placementId} className="py-2 first:pt-0 last:pb-0 space-y-1">
                                  <dt className="flex flex-wrap items-baseline justify-between gap-2">
                                    <span className="font-serif text-sm text-white">
                                      {entry.label}
                                    </span>
                                    <span className="font-mono text-[9px] tracking-wider text-neutral-400">
                                      {entry.placementId} · {entry.modality} {entry.element} · ruler: {entry.traditionalRuler}
                                    </span>
                                  </dt>
                                  <dd className="space-y-0.5">
                                    <p className="font-sans text-[11px] text-neutral-400">
                                      {entry.roleQuestion}
                                    </p>
                                    <p className="font-serif text-[13px] text-neutral-200 leading-relaxed">
                                      {entry.promptText}
                                    </p>
                                  </dd>
                                </div>
                              ))}
                            </dl>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-800 text-[10.5px] text-neutral-400">
                              <span className="font-sans">
                                {activeCosmicReading.synthesis.whyThisReading.epistemicNote}
                              </span>
                              <a
                                href={activeCosmicReading.synthesis.whyThisReading.referenceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-mono text-[9px] uppercase tracking-[0.16em] text-emerald-400 underline underline-offset-4 hover:text-emerald-300"
                              >
                                Reference JSON-LD (v{activeCosmicReading.synthesis.whyThisReading.referenceVersion})
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                </div>
              )}

              {/* 02 · The Big Three */}
              <div className="space-y-3 border-b border-neutral-800 pb-5">
                <span className="block font-mono text-[9.5px] font-semibold uppercase tracking-[0.22em] text-neutral-400">
                  02 · THE BIG THREE
                </span>
                <div className="grid sm:grid-cols-3 gap-3">
                  {[
                    {
                      label: 'Rising',
                      question: 'First move in an unfamiliar setting',
                      sign: activeCosmicReading.risingSign,
                      voice: activeCosmicReading.synthesis.risingVoice,
                    },
                    {
                      label: 'Sun',
                      question: 'Worth putting your name on',
                      sign: activeCosmicReading.sunSign,
                      voice: activeCosmicReading.synthesis.sunVoice,
                    },
                    {
                      label: 'Moon',
                      question: 'What helps you settle honestly',
                      sign: activeCosmicReading.moonSign,
                      voice: activeCosmicReading.synthesis.moonVoice,
                    },
                  ].map((slot) => {
                    const meta = getZodiacMeta(slot.sign);
                    return (
                      <div
                        key={slot.label}
                        className="rounded-2xl border border-neutral-800/90 bg-black/70 p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-mono text-[9px] uppercase tracking-[0.18em] text-neutral-400">
                            {slot.label}
                          </span>
                          {meta && <span className="text-sm text-emerald-400">{meta.glyph}</span>}
                        </div>
                        <p className="font-serif italic text-xl text-white">
                          {meta ? meta.sign : 'Not set'}
                        </p>
                        <p className="font-mono text-[8.5px] uppercase tracking-[0.12em] text-neutral-500">
                          {slot.question}
                        </p>
                        <p className="font-sans text-[11.5px] text-neutral-300 leading-relaxed">
                          {slot.voice}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 03 · Solar Season, Personal Transit & Creative Directive */}
              <div className="space-y-3">
                <span className="block font-mono text-[9.5px] font-semibold uppercase tracking-[0.22em] text-neutral-400">
                  03 · SOLAR SEASON &amp; CREATIVE DIRECTIVE
                </span>
                {activeCosmicReading.synthesis.solarSeason && (
                  <p className="font-serif text-base text-neutral-100 leading-relaxed">
                    {activeCosmicReading.synthesis.solarSeason.seasonalNote}
                  </p>
                )}
                {activeCosmicReading.synthesis.personalSolarTransit && (
                  <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3.5 space-y-1">
                    <p className="font-serif text-sm text-white leading-relaxed">
                      {activeCosmicReading.synthesis.personalSolarTransit.summary}{' '}
                      <span className="italic text-emerald-300">
                        {activeCosmicReading.synthesis.personalSolarTransit.reflectionPrompt}
                      </span>
                    </p>
                    <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-neutral-400">
                      {activeCosmicReading.synthesis.personalSolarTransit.aspect} · orb{' '}
                      {activeCosmicReading.synthesis.personalSolarTransit.orbDegrees}° (≤
                      {activeCosmicReading.synthesis.personalSolarTransit.orbLimitDegrees}° policy) ·{' '}
                      {activeCosmicReading.synthesis.personalSolarTransit.zodiac} ·{' '}
                      {activeCosmicReading.synthesis.personalSolarTransit.transitInstantUtc.slice(0, 10)} UTC
                    </p>
                  </div>
                )}
                <p className="font-sans text-sm text-neutral-300 leading-relaxed">
                  {activeCosmicReading.synthesis.creativeDirective}
                </p>
                {activeCosmicReading.synthesis.lunarPhaseNote && (
                  <p className="font-sans text-xs text-emerald-400/90 leading-relaxed">
                    {activeCosmicReading.synthesis.lunarPhaseNote}
                  </p>
                )}
                <p className="font-sans text-xs text-neutral-400 leading-relaxed pt-1">
                  {activeCosmicReading.synthesis.shadowTension}
                </p>
              </div>
            </div>
          </div>
        </section>
      )}
    </ChamberInterior>
  );
};
