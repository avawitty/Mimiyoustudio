import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronDown,
  Plus,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import {
  LoomAwarenessStage,
  LoomAudienceSegment,
  LoomBrandDoctrine,
  TailorCalibrationInput,
} from '../../types';
import { formatCanonicalRef } from '../../utils/canonicalEntityRef';
import { syncDoctrineWithAxis10AndTailor } from '../../utils/loomIntelligenceEngine';

const DOCTRINE_DIMENSIONS: Array<{
  key: keyof LoomBrandDoctrine['dimensions'];
  label: string;
  hint: string;
}> = [
  {
    key: 'brandThesis',
    label: 'Brand thesis',
    hint: 'Core structural conviction that anchors every campaign.',
  },
  {
    key: 'accessibleProposition',
    label: 'Accessible proposition',
    hint: 'Plain-spoken value clear to an unfamiliar reader in one sentence.',
  },
  {
    key: 'visualPromise',
    label: 'Visual promise',
    hint: 'What aesthetic transformation the work visibly demonstrates.',
  },
  {
    key: 'contentPhilosophy',
    label: 'Content philosophy',
    hint: 'How claims are substantiated rather than merely announced.',
  },
  {
    key: 'editorialPhilosophy',
    label: 'Editorial philosophy',
    hint: 'Register, intellectual tone, and accessibility standard.',
  },
  {
    key: 'communityPhilosophy',
    label: 'Community philosophy',
    hint: 'How audiences or associates are invited to participate.',
  },
  {
    key: 'brandDifferentiation',
    label: 'Brand differentiation',
    hint: 'What sets this system apart from generic alternatives.',
  },
  {
    key: 'brandBoundaries',
    label: 'Brand boundaries',
    hint: 'Explicit exclusions: tropes, claims, and aesthetics never permitted.',
  },
];

const AWARENESS_STAGE_OPTIONS: Array<{ value: LoomAwarenessStage; label: string }> = [
  { value: 'unfamiliar', label: 'Unfamiliar' },
  { value: 'problem_aware', label: 'Problem-aware' },
  { value: 'product_aware', label: 'Product-aware' },
  { value: 'returning', label: 'Returning' },
];

interface LoomFoundationsViewProps {
  mode: 'doctrine' | 'audience';
  ownerId: string;
  doctrines: LoomBrandDoctrine[];
  activeDoctrine: LoomBrandDoctrine;
  audiences: LoomAudienceSegment[];
  tailorCalibration?: TailorCalibrationInput | null;
  onBackToOverview: () => void;
  onSwitchMode: (mode: 'doctrine' | 'audience') => void;
  onSelectDoctrine: (doctrineId: string) => void;
  onSaveDoctrine: (nextDoctrine: LoomBrandDoctrine, isVersionBump: boolean) => Promise<void>;
  onCreateDoctrine: (newDoctrine: LoomBrandDoctrine) => Promise<void>;
  onSaveAudience: (segment: LoomAudienceSegment) => Promise<void>;
  onDeleteAudience: (segmentId: string) => Promise<void>;
}

export const LoomFoundationsView: React.FC<LoomFoundationsViewProps> = ({
  mode,
  ownerId,
  doctrines,
  activeDoctrine,
  audiences,
  tailorCalibration,
  onBackToOverview,
  onSwitchMode,
  onSelectDoctrine,
  onSaveDoctrine,
  onCreateDoctrine,
  onSaveAudience,
  onDeleteAudience,
}) => {
  // Doctrine editor local state
  const [doctrineNote, setDoctrineNote] = useState('');
  const [showNewDoctrineForm, setShowNewDoctrineForm] = useState(false);
  const [newBrandName, setNewBrandName] = useState('');
  const [newBrandThesis, setNewBrandThesis] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Audience editor local state
  const [selectedAudienceId, setSelectedAudienceId] = useState<string>(audiences[0]?.id || '');
  const [audienceSearch, setAudienceSearch] = useState('');
  const [isMobileSegmentPickerOpen, setIsMobileSegmentPickerOpen] = useState(false);
  const [showNewAudienceForm, setShowNewAudienceForm] = useState(false);
  const [newAudName, setNewAudName] = useState('');
  const [newAudAttraction, setNewAudAttraction] = useState('');
  const [newAudFriction, setNewAudFriction] = useState('');
  const [newAudEntry, setNewAudEntry] = useState('');

  const headingRef = useRef<HTMLHeadingElement | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      requestAnimationFrame(() => {
        headingRef.current?.focus({ preventScroll: true });
      });
    }
  }, [mode]);

  const filteredAudiences = useMemo(() => {
    const q = audienceSearch.trim().toLowerCase();
    if (!q) return audiences;
    return audiences.filter(
      (a) =>
        a.name.toLowerCase().includes(q) ||
        a.attractionVector.toLowerCase().includes(q) ||
        a.productEntryPoint.toLowerCase().includes(q)
    );
  }, [audiences, audienceSearch]);

  const inspectedAudience = useMemo(
    () =>
      audiences.find((a) => a.id === selectedAudienceId) ||
      filteredAudiences[0] ||
      audiences[0] ||
      null,
    [audiences, selectedAudienceId, filteredAudiences]
  );

  const handleUpdateDimension = (
    key: keyof LoomBrandDoctrine['dimensions'],
    value: string
  ) => {
    const updated: LoomBrandDoctrine = {
      ...activeDoctrine,
      dimensions: {
        ...activeDoctrine.dimensions,
        [key]: value,
      },
      updatedAt: Date.now(),
    };
    void onSaveDoctrine(updated, false);
  };

  const handleSaveDoctrineVersion = async () => {
    const nextVersion = activeDoctrine.version + 1;
    const nextLabel = `v${nextVersion}.0`;
    const nextDoc: LoomBrandDoctrine = {
      ...activeDoctrine,
      version: nextVersion,
      versionLabel: nextLabel,
      canonicalRef: formatCanonicalRef({
        entityType: 'brand_doctrine',
        id: activeDoctrine.id,
        version: nextVersion,
      }),
      revisionHistory: [
        {
          version: nextVersion,
          versionLabel: nextLabel,
          savedAt: Date.now(),
          note:
            doctrineNote.trim() ||
            `Saved Brand Doctrine ${nextLabel} (campaigns compiled on earlier versions will be marked stale without overwriting approved outputs).`,
        },
        ...(activeDoctrine.revisionHistory || []),
      ],
      updatedAt: Date.now(),
    };
    await onSaveDoctrine(nextDoc, true);
    setDoctrineNote('');
    setFeedback(`Saved ${nextDoc.brandName} Brand Doctrine ${nextLabel}.`);
  };

  const handleSyncAxis10 = async (includePersonalTailor: boolean) => {
    const synced = syncDoctrineWithAxis10AndTailor({
      doctrine: activeDoctrine,
      brandIdentity: tailorCalibration?.brandIdentity || null,
      tailorCalibration: tailorCalibration || null,
      applyPersonalTailor: includePersonalTailor,
      overwriteThesisFromAxis10: Boolean(tailorCalibration?.brandIdentity?.brandThesis),
    });
    await onSaveDoctrine(synced, true);
    setFeedback(
      includePersonalTailor
        ? `Synchronized ${synced.brandName} Doctrine with Axis 10 Brand Likeness and Personal Tailor (${synced.versionLabel}).`
        : `Synchronized ${synced.brandName} Doctrine with Axis 10 Brand Likeness (${synced.versionLabel}).`
    );
  };

  const handleCreateCustomDoctrine = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newBrandName.trim();
    if (!cleanName) return;
    const slug =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '')
        .slice(0, 32) || `brand_${Date.now().toString(36)}`;
    const id = `doctrine_${slug}_${Date.now().toString(36).slice(-4)}`;
    const now = Date.now();
    const created: LoomBrandDoctrine = {
      ...activeDoctrine,
      id,
      ownerId,
      canonicalRef: formatCanonicalRef({ entityType: 'brand_doctrine', id, version: 1 }),
      brandSlug: slug,
      brandName: cleanName,
      version: 1,
      versionLabel: 'v1.0',
      inheritedFromAxis10: false,
      personalTailorConditioned: false,
      dimensions: {
        ...activeDoctrine.dimensions,
        brandThesis:
          newBrandThesis.trim() || `${cleanName} turns coherent taste into lasting creative direction.`,
      },
      revisionHistory: [
        {
          version: 1,
          versionLabel: 'v1.0',
          savedAt: now,
          note: `Initialized ${cleanName} Brand Doctrine.`,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    await onCreateDoctrine(created);
    setNewBrandName('');
    setNewBrandThesis('');
    setShowNewDoctrineForm(false);
    setFeedback(`Created Brand Doctrine for ${cleanName} (v1.0).`);
  };

  const handleCreateAudience = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAudName.trim()) return;
    const now = Date.now();
    const segment: LoomAudienceSegment = {
      id: `aud_custom_${now.toString(36)}`,
      ownerId,
      name: newAudName.trim(),
      attractionVector: newAudAttraction.trim() || 'Coherent aesthetic direction',
      existingFriction: newAudFriction.trim() || 'Fragmented references without structure',
      productEntryPoint: newAudEntry.trim() || 'Studio',
      motivationalLanguage: 'Curious about repeatable, high-taste creative workflows.',
      awarenessStage: 'problem_aware',
      objection: 'Skeptical of generic automated tooling.',
      proofRequirement: 'Concrete before-and-after demonstration.',
      activationEvent: 'Complete first guided calibration or edition.',
      platformAffinityHypothesis: ['Instagram', 'X'],
      isCustom: true,
      updatedAt: now,
    };
    await onSaveAudience(segment);
    setSelectedAudienceId(segment.id);
    setNewAudName('');
    setNewAudAttraction('');
    setNewAudFriction('');
    setNewAudEntry('');
    setShowNewAudienceForm(false);
    setFeedback(`Added audience segment "${segment.name}".`);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 pb-24 space-y-6">
      {/* Navigation Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBackToOverview}
            className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            Workspace
          </button>
          <span className="text-xs text-stone-500 dark:text-zinc-400">
            Foundations · Persistent Intelligence
          </span>
        </div>

        <div className="flex items-center gap-1 p-1 bg-stone-100 dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-lg">
          <button
            type="button"
            onClick={() => onSwitchMode('doctrine')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'doctrine'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            Brand Doctrine
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('audience')}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              mode === 'audience'
                ? 'bg-white dark:bg-zinc-800 text-stone-900 dark:text-zinc-100 shadow-xs'
                : 'text-stone-600 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-zinc-100'
            }`}
          >
            Audience Intelligence ({audiences.length})
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-lg border border-stone-200 dark:border-zinc-800 bg-stone-100/80 dark:bg-zinc-900 text-xs text-stone-800 dark:text-zinc-200 flex items-center justify-between gap-4"
        >
          <span>{feedback}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="underline whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* BRAND DOCTRINE VIEW */}
      {mode === 'doctrine' && (
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-8 space-y-6">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-5">
            <div className="space-y-2 min-w-0">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  className="font-serif text-2xl sm:text-3xl font-normal text-stone-900 dark:text-zinc-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 dark:focus-visible:ring-zinc-300 rounded"
                >
                  Brand Doctrine — {activeDoctrine.brandName}
                </h1>
                <span className="font-mono text-xs tabular-nums text-stone-500 dark:text-zinc-400">
                  {activeDoctrine.versionLabel}
                </span>
              </div>
              <p className="text-sm text-stone-600 dark:text-zinc-400 max-w-2xl">
                Reusable, versioned foundation referenced by campaigns. Updating a version marks
                campaigns compiled on earlier snapshots as stale without overwriting approved work.
              </p>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-stone-500 dark:text-zinc-400">
                {activeDoctrine.inheritedFromAxis10 && <span>Axis 10 Brand Likeness</span>}
                {activeDoctrine.inheritedFromAxis10 && activeDoctrine.personalTailorConditioned && (
                  <span aria-hidden="true">·</span>
                )}
                {activeDoctrine.personalTailorConditioned && (
                  <span>Personal Tailor conditioned</span>
                )}
              </div>
              <details className="text-xs text-stone-500 dark:text-zinc-400 pt-0.5">
                <summary className="cursor-pointer select-none hover:text-stone-800 dark:hover:text-zinc-200 inline-flex items-center gap-1">
                  Provenance &amp; canonical identifier
                </summary>
                <div className="mt-2 px-3 py-2 rounded-lg bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 font-mono text-[11px] text-stone-600 dark:text-zinc-300 break-all">
                  {activeDoctrine.canonicalRef}
                </div>
              </details>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <select
                aria-label="Select brand doctrine"
                value={activeDoctrine.id}
                onChange={(e) => onSelectDoctrine(e.target.value)}
                className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs text-stone-900 dark:text-zinc-100"
              >
                {doctrines.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.brandName} ({d.versionLabel})
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setShowNewDoctrineForm((v) => !v)}
                className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                New doctrine
              </button>

              <button
                type="button"
                onClick={() => void handleSyncAxis10(false)}
                className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs font-medium text-stone-700 dark:text-zinc-200 hover:bg-stone-100 dark:hover:bg-zinc-800 whitespace-nowrap inline-flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                Sync Axis 10
              </button>
            </div>
          </div>

          {showNewDoctrineForm && (
            <form
              onSubmit={handleCreateCustomDoctrine}
              className="p-4 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-3"
            >
              <div className="text-xs font-medium text-stone-800 dark:text-zinc-200">
                Create a reusable Brand Doctrine
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newBrandName}
                  onChange={(e) => setNewBrandName(e.target.value)}
                  placeholder="Brand or house name"
                  className="h-10 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
                />
                <input
                  type="text"
                  value={newBrandThesis}
                  onChange={(e) => setNewBrandThesis(e.target.value)}
                  placeholder="Core brand thesis"
                  className="h-10 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium whitespace-nowrap"
                >
                  Create doctrine
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewDoctrineForm(false)}
                  className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs text-stone-600 dark:text-zinc-300 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* 8-Dimension Calibration Fields */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {DOCTRINE_DIMENSIONS.map((dim) => (
              <div key={dim.key} className="space-y-1.5">
                <label
                  htmlFor={`doc-dim-${dim.key}`}
                  className="block text-sm font-medium text-stone-800 dark:text-zinc-200"
                >
                  {dim.label}
                </label>
                <textarea
                  id={`doc-dim-${dim.key}`}
                  rows={2}
                  value={activeDoctrine.dimensions[dim.key]}
                  onChange={(e) => handleUpdateDimension(dim.key, e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-stone-900 dark:focus:ring-zinc-300"
                />
                <p className="text-xs text-stone-500 dark:text-zinc-500">{dim.hint}</p>
              </div>
            ))}
          </div>

          {/* Save Version Bar */}
          <div className="border-t border-stone-200 dark:border-zinc-800 pt-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <input
              type="text"
              value={doctrineNote}
              onChange={(e) => setDoctrineNote(e.target.value)}
              placeholder={`Optional revision note for v${activeDoctrine.version + 1}.0...`}
              className="flex-1 h-10 px-3.5 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
            />
            <button
              type="button"
              onClick={() => void handleSaveDoctrineVersion()}
              className="h-10 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 hover:bg-stone-800 dark:hover:bg-white text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5"
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              Save version v{activeDoctrine.version + 1}.0
            </button>
          </div>

          {/* Version History */}
          {activeDoctrine.revisionHistory.length > 0 && (
            <div className="border-t border-stone-200 dark:border-zinc-800 pt-5 space-y-2.5">
              <div className="text-xs tracking-[0.1em] uppercase text-stone-500 dark:text-zinc-400 font-medium">
                Doctrine Version History
              </div>
              <div className="divide-y divide-stone-200 dark:divide-zinc-800">
                {activeDoctrine.revisionHistory.slice(0, 6).map((rev) => (
                  <div
                    key={`${rev.version}-${rev.savedAt}`}
                    className="py-2.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 text-xs"
                  >
                    <div className="flex items-baseline gap-2.5">
                      <span className="font-mono tabular-nums font-medium text-stone-800 dark:text-zinc-200">
                        {rev.versionLabel}
                      </span>
                      <span className="text-stone-600 dark:text-zinc-400">{rev.note}</span>
                    </div>
                    <span className="text-stone-400 dark:text-zinc-500 tabular-nums shrink-0">
                      {new Date(rev.savedAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* AUDIENCE INTELLIGENCE MATRIX VIEW */}
      {mode === 'audience' && (
        <div className="bg-white dark:bg-zinc-900 border border-stone-200 dark:border-zinc-800 rounded-2xl p-5 sm:p-8 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200 dark:border-zinc-800 pb-5">
            <div className="space-y-1">
              <h1
                ref={headingRef}
                tabIndex={-1}
                className="font-serif text-2xl sm:text-3xl font-normal text-stone-900 dark:text-zinc-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-stone-900 dark:focus-visible:ring-zinc-300 rounded"
              >
                Audience Intelligence Matrix
              </h1>
              <p className="text-sm text-stone-600 dark:text-zinc-400 max-w-2xl">
                Persistent library of attraction vectors, friction points, objections, and testable
                channel hypotheses selectable per campaign.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowNewAudienceForm((v) => !v)}
              className="h-9 px-3.5 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 self-start sm:self-auto"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Add segment
            </button>
          </div>

          {showNewAudienceForm && (
            <form
              onSubmit={handleCreateAudience}
              className="p-4 rounded-xl bg-stone-50 dark:bg-zinc-950 border border-stone-200 dark:border-zinc-800 space-y-3"
            >
              <div className="text-xs font-medium text-stone-800 dark:text-zinc-200">
                New audience segment
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  required
                  value={newAudName}
                  onChange={(e) => setNewAudName(e.target.value)}
                  placeholder="Segment name (e.g. Editorial Art Directors)"
                  className="h-10 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
                />
                <input
                  type="text"
                  value={newAudEntry}
                  onChange={(e) => setNewAudEntry(e.target.value)}
                  placeholder="Product entry point (e.g. Commencer)"
                  className="h-10 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
                />
                <input
                  type="text"
                  value={newAudAttraction}
                  onChange={(e) => setNewAudAttraction(e.target.value)}
                  placeholder="Attraction vector"
                  className="h-10 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
                />
                <input
                  type="text"
                  value={newAudFriction}
                  onChange={(e) => setNewAudFriction(e.target.value)}
                  placeholder="Existing friction"
                  className="h-10 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-stone-900 dark:text-zinc-100"
                />
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="submit"
                  className="h-9 px-4 rounded-lg bg-stone-900 dark:bg-zinc-100 text-white dark:text-zinc-950 text-xs font-medium whitespace-nowrap"
                >
                  Save segment
                </button>
                <button
                  type="button"
                  onClick={() => setShowNewAudienceForm(false)}
                  className="h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 text-xs text-stone-600 dark:text-zinc-300 whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Mobile & Tablet Collapsible Searchable Segment Picker */}
          <div className="lg:hidden space-y-2">
            <button
              type="button"
              aria-expanded={isMobileSegmentPickerOpen}
              onClick={() => setIsMobileSegmentPickerOpen((open) => !open)}
              className="w-full px-4 py-3 rounded-xl border border-stone-300 dark:border-zinc-700 bg-stone-50/80 dark:bg-zinc-950/70 text-left flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[11px] uppercase tracking-[0.1em] text-stone-500 dark:text-zinc-400">
                  Selected segment ({audiences.length} total)
                </div>
                <div className="text-sm font-medium text-stone-900 dark:text-zinc-100 truncate">
                  {inspectedAudience ? inspectedAudience.name : 'Choose a segment'}
                </div>
                {inspectedAudience && (
                  <div className="text-xs text-stone-500 dark:text-zinc-400 truncate">
                    {inspectedAudience.attractionVector} · {inspectedAudience.productEntryPoint}
                  </div>
                )}
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 dark:text-zinc-300 shrink-0 whitespace-nowrap">
                <span>{isMobileSegmentPickerOpen ? 'Close' : 'Switch'}</span>
                <ChevronDown
                  className={`w-4 h-4 transition-transform ${
                    isMobileSegmentPickerOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </span>
            </button>

            {isMobileSegmentPickerOpen && (
              <div className="p-3 rounded-xl border border-stone-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2.5 shadow-sm">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={audienceSearch}
                    onChange={(e) => setAudienceSearch(e.target.value)}
                    placeholder="Search segments..."
                    className="w-full h-10 pl-9 pr-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
                  />
                </div>

                <div className="max-h-72 overflow-y-auto divide-y divide-stone-200 dark:divide-zinc-800 border border-stone-200 dark:border-zinc-800 rounded-lg">
                  {filteredAudiences.length === 0 ? (
                    <div className="px-4 py-3 text-xs text-stone-500 dark:text-zinc-400">
                      No matching segments.
                    </div>
                  ) : (
                    filteredAudiences.map((aud) => {
                      const isActive = inspectedAudience?.id === aud.id;
                      return (
                        <button
                          key={aud.id}
                          type="button"
                          onClick={() => {
                            setSelectedAudienceId(aud.id);
                            setIsMobileSegmentPickerOpen(false);
                          }}
                          className={`w-full text-left px-3.5 py-3 transition-colors flex items-center justify-between gap-3 ${
                            isActive
                              ? 'bg-stone-100 dark:bg-zinc-800/90'
                              : 'bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800/40'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-sm font-medium text-stone-900 dark:text-zinc-100 truncate">
                              {aud.name}
                            </div>
                            <div className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5 truncate">
                              {aud.attractionVector} · {aud.productEntryPoint}
                            </div>
                          </div>
                          {isActive && (
                            <Check className="w-4 h-4 text-[#6B3F5E] dark:text-[#B483A4] shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Desktop Left List */}
            <div className="hidden lg:block lg:col-span-5 space-y-3">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={audienceSearch}
                  onChange={(e) => setAudienceSearch(e.target.value)}
                  placeholder="Filter segments..."
                  className="w-full h-10 pl-9 pr-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
                />
              </div>

              <div className="divide-y divide-stone-200 dark:divide-zinc-800 border border-stone-200 dark:border-zinc-800 rounded-xl overflow-hidden">
                {filteredAudiences.map((aud) => {
                  const isActive = inspectedAudience?.id === aud.id;
                  return (
                    <button
                      key={aud.id}
                      type="button"
                      onClick={() => setSelectedAudienceId(aud.id)}
                      className={`w-full text-left px-4 py-3.5 transition-colors ${
                        isActive
                          ? 'bg-stone-100 dark:bg-zinc-800/90'
                          : 'bg-white dark:bg-zinc-900 hover:bg-stone-50 dark:hover:bg-zinc-800/40'
                      }`}
                    >
                      <div className="text-sm font-medium text-stone-900 dark:text-zinc-100">
                        {aud.name}
                      </div>
                      <div className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5 truncate">
                        {aud.attractionVector} · {aud.productEntryPoint}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Segment Inspector (directly below picker on mobile, right column on desktop) */}
            {inspectedAudience && (
              <div className="lg:col-span-7 border border-stone-200 dark:border-zinc-800 rounded-xl p-5 space-y-4">
                <div className="flex items-start justify-between gap-3 border-b border-stone-200 dark:border-zinc-800 pb-3">
                  <div className="space-y-0.5">
                    <div className="text-base font-medium text-stone-900 dark:text-zinc-100">
                      {inspectedAudience.name}
                    </div>
                    <div className="text-xs text-stone-500 dark:text-zinc-400">
                      Entry point: {inspectedAudience.productEntryPoint} · Stage:{' '}
                      {inspectedAudience.awarenessStage.replace(/_/g, ' ')}
                    </div>
                  </div>
                  {audiences.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void onDeleteAudience(inspectedAudience.id)}
                      aria-label={`Delete ${inspectedAudience.name}`}
                      className="p-2 rounded-lg text-stone-400 hover:text-red-600 hover:bg-stone-100 dark:hover:bg-zinc-800"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                      Attraction vector
                    </label>
                    <input
                      type="text"
                      value={inspectedAudience.attractionVector}
                      onChange={(e) =>
                        void onSaveAudience({
                          ...inspectedAudience,
                          attractionVector: e.target.value,
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                      Existing friction
                    </label>
                    <input
                      type="text"
                      value={inspectedAudience.existingFriction}
                      onChange={(e) =>
                        void onSaveAudience({
                          ...inspectedAudience,
                          existingFriction: e.target.value,
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                      Product entry point
                    </label>
                    <input
                      type="text"
                      value={inspectedAudience.productEntryPoint}
                      onChange={(e) =>
                        void onSaveAudience({
                          ...inspectedAudience,
                          productEntryPoint: e.target.value,
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                      Awareness stage
                    </label>
                    <select
                      value={inspectedAudience.awarenessStage}
                      onChange={(e) =>
                        void onSaveAudience({
                          ...inspectedAudience,
                          awarenessStage: e.target.value as LoomAwarenessStage,
                        })
                      }
                      className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
                    >
                      {AWARENESS_STAGE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {(
                  [
                    ['motivationalLanguage', 'Motivational language'],
                    ['objection', 'Primary objection'],
                    ['proofRequirement', 'Proof requirement'],
                    ['activationEvent', 'Activation event'],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field} className="space-y-1">
                    <label className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                      {label}
                    </label>
                    <textarea
                      rows={2}
                      value={inspectedAudience[field]}
                      onChange={(e) =>
                        void onSaveAudience({
                          ...inspectedAudience,
                          [field]: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
                    />
                  </div>
                ))}

                <div className="space-y-1">
                  <label className="text-xs font-medium text-stone-700 dark:text-zinc-300">
                    Platform affinity hypothesis (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={inspectedAudience.platformAffinityHypothesis.join(', ')}
                    onChange={(e) =>
                      void onSaveAudience({
                        ...inspectedAudience,
                        platformAffinityHypothesis: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full h-9 px-3 rounded-lg border border-stone-300 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-stone-900 dark:text-zinc-100"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
