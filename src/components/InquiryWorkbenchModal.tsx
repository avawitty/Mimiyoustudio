import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Compass,
  FileText,
  RefreshCw,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type {
  InquiryIntentKind,
  UserProfile,
  ValidatedInquiryRecord,
} from '../types';
import {
  buildStudioSeedFromInquiry,
  createInquiryDraft,
  INQUIRY_INTENT_CATALOG,
  INQUIRY_STAGE_STEPS,
  reviseInquiryDraft,
  validateInquiryRecord,
  type SupportingContextCorpus,
} from '../utils/inquiryLifecycle';
import { toInquiryObject } from '../utils/intellectualLineage';
import {
  deleteLocalValidatedInquiry,
  getLocalAnchors,
  getLocalPocket,
  getLocalTasteGraph,
  getLocalValidatedInquiries,
  getLocalWardrobeItems,
  getLocalZines,
  recordLocalTasteEvent,
  upsertLocalValidatedInquiry,
} from '../services/localArchive';
import {
  fetchValidatedInquiriesFromCloud,
  isCloudUser,
} from '../services/firebase';
import { hasSignedInFirebaseSession } from '../services/commerceClient';

interface InquiryWorkbenchModalProps {
  isOpen: boolean;
  onClose: () => void;
  uid: string;
  initialThought: string;
  profile?: UserProfile | null;
  onSeedStudioFromInquiry: (payload: {
    record: ValidatedInquiryRecord;
    promptText: string;
    scrySeedQuery: string;
    supportingContextIds: string[];
  }) => void;
  onLaunchScryQuery?: (queryText: string, inquiryId: string) => void;
  onInquiriesUpdated?: (records: ValidatedInquiryRecord[]) => void;
}

const INTENT_ORDER: InquiryIntentKind[] = [
  'editorial_synthesis',
  'material_study',
  'interpretation',
  'discovery',
  'retrieval',
  'action',
];

const CHAMBER_LABELS: Record<string, string> = {
  zine: 'Edition',
  pocket: 'Pocket',
  wardrobe: 'Wardrobe',
  anchor: 'Anchor',
  taste_graph: 'Taste Graph',
  tailor: 'Tailor',
  scry: 'Scry',
};

export const InquiryWorkbenchModal: React.FC<InquiryWorkbenchModalProps> = ({
  isOpen,
  onClose,
  uid,
  initialThought,
  profile,
  onSeedStudioFromInquiry,
  onLaunchScryQuery,
  onInquiriesUpdated,
}) => {
  const [activeTab, setActiveTab] = useState<'assess' | 'library'>('assess');
  const [savedInquiries, setSavedInquiries] = useState<ValidatedInquiryRecord[]>(() =>
    getLocalValidatedInquiries(uid)
  );
  const [draft, setDraft] = useState<ValidatedInquiryRecord | null>(null);
  const [thoughtInput, setThoughtInput] = useState('');
  const [reviewNoteInput, setReviewNoteInput] = useState('');
  const [libraryQuery, setLibraryQuery] = useState('');
  const [validationError, setValidationError] = useState<string | null>(null);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isHydratingCloud, setIsHydratingCloud] = useState(false);

  const cloudBacked = useMemo(
    () => Boolean(isCloudUser(uid) && hasSignedInFirebaseSession()),
    [uid]
  );

  const buildArchiveCorpus = (): SupportingContextCorpus => {
    const graph = getLocalTasteGraph(uid);
    const rawKeywords = profile?.tasteProfile?.keywords;
    const parsedKeywords = typeof rawKeywords === 'string'
      ? rawKeywords.split(/[,;]+/).map((s) => s.trim()).filter(Boolean)
      : [];
    const archetypes = Array.isArray(profile?.tasteProfile?.dominant_archetypes)
      ? profile.tasteProfile.dominant_archetypes
      : [];
    return {
      zines: getLocalZines(uid),
      pocketItems: getLocalPocket(uid),
      wardrobeItems: getLocalWardrobeItems(uid),
      anchors: getLocalAnchors(uid),
      tasteGraphNodes: graph.nodes || [],
      tailorPaletteName:
        profile?.tasteProfile?.primary_palette?.join(' · ') ||
        profile?.activeStyleDna?.primaryColors?.join(' · ') ||
        profile?.activeStyleDna?.paletteHexes?.slice(0, 3).join(' · '),
      tailorKeywords: [
        ...parsedKeywords,
        ...archetypes,
        ...(profile?.activeStyleDna?.materialDirectives || []),
      ],
    };
  };

  // Hydrate saved inquiries & initialize active draft when modal opens
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setValidationError(null);
    setStatusNotice(null);
    setReviewNoteInput('');

    const localRecords = getLocalValidatedInquiries(uid);
    setSavedInquiries(localRecords);
    onInquiriesUpdated?.(localRecords);

    const corpus = buildArchiveCorpus();
    const seedThought = (initialThought || '').trim();
    setThoughtInput(seedThought);
    setDraft(
      createInquiryDraft({
        ownerId: uid,
        originalThought: seedThought,
        corpus,
      })
    );
    setActiveTab(seedThought || localRecords.length === 0 ? 'assess' : 'assess');

    if (cloudBacked) {
      setIsHydratingCloud(true);
      void fetchValidatedInquiriesFromCloud(uid)
        .then((merged) => {
          if (cancelled) return;
          setSavedInquiries(merged);
          onInquiriesUpdated?.(merged);
        })
        .catch(() => {
          // Local records remain intact
        })
        .finally(() => {
          if (!cancelled) setIsHydratingCloud(false);
        });
    }

    return () => {
      cancelled = true;
    };
  }, [isOpen, uid, initialThought, cloudBacked]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const filteredLibrary = useMemo(() => {
    const q = libraryQuery.trim().toLowerCase();
    if (!q) return savedInquiries;
    return savedInquiries.filter((rec) =>
      [
        rec.title,
        rec.originalThought,
        rec.structuredAssessment.coreThesis,
        rec.intent,
        ...rec.structuredAssessment.aestheticDimensions,
      ]
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [savedInquiries, libraryQuery]);

  if (!isOpen || !draft) return null;

  const activeStageIndex = Math.max(
    0,
    INQUIRY_STAGE_STEPS.findIndex((s) => s.id === draft.stage)
  );
  const includedContextCount = draft.supportingContext.filter((c) => c.included).length;

  const handleReassessThought = () => {
    const trimmed = thoughtInput.trim();
    if (!trimmed) {
      setValidationError('Enter an original thought or creative question to assess.');
      return;
    }
    setValidationError(null);
    const corpus = buildArchiveCorpus();
    const rebuilt = createInquiryDraft({
      ownerId: uid,
      originalThought: trimmed,
      corpus,
      existingId: draft.status === 'validated' ? undefined : draft.id,
    });
    setDraft(rebuilt);
    setStatusNotice('Structured assessment, intent, and supporting archive context refreshed.');
  };

  const handleSelectIntent = (intent: InquiryIntentKind) => {
    setValidationError(null);
    setDraft((prev) => (prev ? reviseInquiryDraft(prev, { intent }) : prev));
  };

  const handleToggleContext = (contextItemId: string) => {
    setDraft((prev) =>
      prev ? reviseInquiryDraft(prev, { toggledContextId: contextItemId }) : prev
    );
  };

  const handleApplyRevision = () => {
    const trimmedNote = reviewNoteInput.trim();
    const trimmedThought = thoughtInput.trim();
    if (!trimmedThought) {
      setValidationError('Enter an original thought before revising the proposal.');
      return;
    }
    setValidationError(null);
    setDraft((prev) =>
      prev
        ? reviseInquiryDraft(prev, {
            originalThought: trimmedThought,
            newReviewNote: trimmedNote || undefined,
          })
        : prev
    );
    setReviewNoteInput('');
    setStatusNotice(
      trimmedNote
        ? 'Revision recorded and proposal re-synthesized with your new information.'
        : 'Proposal refreshed from your current assessment.'
    );
  };

  const handleValidateInquiry = () => {
    const trimmedThought = thoughtInput.trim();
    if (!trimmedThought) {
      setValidationError('An original thought is required before validating an inquiry.');
      return;
    }
    setValidationError(null);
    try {
      const prepared =
        trimmedThought !== draft.originalThought
          ? reviseInquiryDraft(draft, { originalThought: trimmedThought })
          : draft;
      const { record, tasteEvent } = validateInquiryRecord(prepared, uid);
      const updatedList = upsertLocalValidatedInquiry(record, uid);
      recordLocalTasteEvent(tasteEvent, uid);
      setDraft(record);
      setSavedInquiries(updatedList);
      onInquiriesUpdated?.(updatedList);
      setStatusNotice(
        cloudBacked
          ? 'Inquiry validated, synced to your cloud knowledge library, and logged to your Taste Event ledger.'
          : 'Inquiry validated locally and logged to your Taste Event ledger.'
      );
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : 'Unable to validate this inquiry.'
      );
    }
  };

  const handleSeedStudio = (record: ValidatedInquiryRecord) => {
    const seed = buildStudioSeedFromInquiry(record);
    onSeedStudioFromInquiry({
      record,
      promptText: seed.promptText,
      scrySeedQuery: seed.scrySeedQuery,
      supportingContextIds: seed.supportingContextIds,
    });
    onClose();
  };

  const handleLaunchScry = (record: ValidatedInquiryRecord) => {
    const seed = buildStudioSeedFromInquiry(record);
    const now = Date.now();
    const nextQueryEntry = {
      id: `qry_scry_${now}`,
      queryText: seed.scrySeedQuery.slice(0, 240),
      source: 'scry' as const,
      mode: 'workbench_launch',
      executedAt: now,
      resultCount: 0,
    };
    const updated: ValidatedInquiryRecord = {
      ...record,
      origin: record.origin || 'studio',
      linkedScryQueries: Array.from(
        new Set([seed.scrySeedQuery, ...(record.linkedScryQueries || [])])
      ).slice(0, 12),
      queries: [...(record.queries || []), nextQueryEntry].slice(-20),
      updatedAt: now,
    };
    const isPersisted =
      record.status === 'validated' || savedInquiries.some((item) => item.id === record.id);
    if (isPersisted) {
      const nextList = upsertLocalValidatedInquiry(updated, uid);
      setSavedInquiries(nextList);
      onInquiriesUpdated?.(nextList);
    }
    onLaunchScryQuery?.(seed.scrySeedQuery, record.id);
    onClose();
  };

  const handleReopenFromLibrary = (record: ValidatedInquiryRecord) => {
    setThoughtInput(record.originalThought);
    setDraft(record);
    setActiveTab('assess');
    setStatusNotice(`Loaded "${record.title}" for review or revision.`);
  };

  const handleDeleteInquiry = (inquiryId: string) => {
    const nextList = deleteLocalValidatedInquiry(inquiryId, uid);
    setSavedInquiries(nextList);
    onInquiriesUpdated?.(nextList);
    if (draft.id === inquiryId) {
      const fresh = createInquiryDraft({
        ownerId: uid,
        originalThought: thoughtInput.trim(),
        corpus: buildArchiveCorpus(),
      });
      setDraft(fresh);
    }
    setStatusNotice('Removed inquiry from your knowledge library.');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="inquiry-workbench-title"
      data-testid="inquiry-workbench-modal"
      className="fixed inset-0 z-[270] bg-black/55 backdrop-blur-xs flex items-start sm:items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl bg-nous-base text-nous-text border border-nous-border rounded-[15px] shadow-2xl my-auto overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-5 border-b border-nous-border flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-nous-subtle font-mono tabular-nums">
              <span className="text-[#0D7A53] dark:text-emerald-400">Studio Intake</span>
              <span aria-hidden="true">·</span>
              <span>Inquiry-to-Knowledge Lifecycle</span>
              <span aria-hidden="true">·</span>
              <span data-testid="inquiry-persistence-status">
                {cloudBacked
                  ? isHydratingCloud
                    ? 'Syncing Cloud Knowledge…'
                    : `Cloud Knowledge · ${savedInquiries.length} validated`
                  : `Device Local · ${savedInquiries.length} validated`}
              </span>
            </div>
            <h2
              id="inquiry-workbench-title"
              className="font-serif italic text-2xl sm:text-3xl text-nous-text leading-tight"
              style={{ textWrap: 'balance' }}
            >
              Assess &amp; Validate Inquiry
            </h2>
            <p className="font-sans text-xs text-nous-subtle max-w-2xl leading-relaxed">
              Structure an initial thought, inspect matched archival context, revise the proposal, and promote validated interpretations into reusable Studio and Scry knowledge.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="tablist"
              aria-label="Inquiry Workbench Views"
              className="inline-flex items-center p-1 rounded-lg bg-nous-surface border border-nous-border"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'assess'}
                data-testid="inquiry-tab-assess"
                onClick={() => setActiveTab('assess')}
                className={`min-h-[36px] px-3 py-1.5 rounded-md font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'assess'
                    ? 'bg-nous-text text-nous-base'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Active Assessment
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'library'}
                data-testid="inquiry-tab-library"
                onClick={() => setActiveTab('library')}
                className={`min-h-[36px] px-3 py-1.5 rounded-md font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  activeTab === 'library'
                    ? 'bg-nous-text text-nous-base'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                Knowledge Library ({savedInquiries.length})
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Inquiry Workbench"
              className="min-h-[40px] min-w-[40px] rounded-lg flex items-center justify-center text-nous-subtle hover:text-nous-text hover:bg-nous-surface transition-colors cursor-pointer shrink-0"
            >
              <X size={17} />
            </button>
          </div>
        </div>

        {/* 8-Stage Lifecycle Progress Rail */}
        {activeTab === 'assess' && (
          <div
            data-testid="inquiry-stage-rail"
            className="px-6 py-3 border-b border-nous-border bg-nous-surface/50 overflow-x-auto"
          >
            <ol className="flex items-center gap-3 min-w-max font-mono text-[11px] tabular-nums">
              {INQUIRY_STAGE_STEPS.map((step, idx) => {
                const isDone = idx < activeStageIndex || draft.status === 'validated' && idx <= 6;
                const isCurrent = step.id === draft.stage;
                return (
                  <li key={step.id} className="flex items-center gap-2">
                    <span
                      className={
                        isCurrent
                          ? 'text-[#0D7A53] dark:text-emerald-400 font-semibold'
                          : isDone
                          ? 'text-nous-text'
                          : 'text-nous-subtle/60'
                      }
                    >
                      {step.num} {step.shortLabel}
                    </span>
                    {idx < INQUIRY_STAGE_STEPS.length - 1 && (
                      <span className="text-nous-border" aria-hidden="true">
                        /
                      </span>
                    )}
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-7">
          {validationError && (
            <div
              role="alert"
              className="p-3.5 rounded-[12px] border border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200 text-xs font-sans"
            >
              {validationError}
            </div>
          )}

          {statusNotice && (
            <div
              role="status"
              data-testid="inquiry-status-notice"
              className="p-3.5 rounded-[12px] border border-[#109E6C]/35 bg-[#109E6C]/8 text-[#0D7A53] dark:text-emerald-300 text-xs font-sans flex items-center gap-2"
            >
              <CheckCircle2 size={14} className="shrink-0" aria-hidden="true" />
              <span>{statusNotice}</span>
            </div>
          )}

          {activeTab === 'assess' ? (
            <>
              {/* Stage 01: Original Thought */}
              <section className="space-y-2.5">
                <div className="flex items-center justify-between gap-3">
                  <label
                    htmlFor="inquiry-original-thought"
                    className="font-sans text-sm font-semibold text-nous-text"
                  >
                    01. Original Thought
                  </label>
                  <button
                    type="button"
                    data-testid="inquiry-reassess-btn"
                    onClick={handleReassessThought}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-nous-border text-xs font-sans font-medium text-nous-text hover:border-[#109E6C] inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <RefreshCw size={12} aria-hidden="true" />
                    <span>Assess Thought</span>
                  </button>
                </div>
                <textarea
                  id="inquiry-original-thought"
                  data-testid="inquiry-thought-input"
                  rows={3}
                  value={thoughtInput}
                  onChange={(e) => setThoughtInput(e.target.value)}
                  placeholder="Describe what you want to investigate, compare, retrieve, or synthesize…"
                  className="w-full rounded-[12px] border border-nous-border bg-nous-surface/60 px-4 py-3 font-sans text-sm text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#109E6C] leading-relaxed"
                />
              </section>

              {/* Stages 02 & 03: Structured Assessment + Inquiry Intent */}
              <section className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-5 border-t border-nous-border">
                <div className="space-y-3">
                  <h3 className="font-sans text-sm font-semibold text-nous-text">
                    02. Structured Assessment
                  </h3>
                  <div className="space-y-3">
                    <div>
                      <label
                        htmlFor="inquiry-core-thesis"
                        className="block font-mono text-[11px] text-nous-subtle mb-1"
                      >
                        Core Thesis
                      </label>
                      <textarea
                        id="inquiry-core-thesis"
                        rows={2}
                        value={draft.structuredAssessment.coreThesis}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? reviseInquiryDraft(prev, { coreThesis: e.target.value }) : prev
                          )
                        }
                        className="w-full rounded-[10px] border border-nous-border bg-nous-base px-3 py-2 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C] leading-relaxed"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="inquiry-tension"
                        className="block font-mono text-[11px] text-nous-subtle mb-1"
                      >
                        Conceptual Tension
                      </label>
                      <input
                        id="inquiry-tension"
                        type="text"
                        value={draft.structuredAssessment.conceptualTension}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev
                              ? reviseInquiryDraft(prev, { conceptualTension: e.target.value })
                              : prev
                          )
                        }
                        className="w-full rounded-[10px] border border-nous-border bg-nous-base px-3 py-2 font-sans text-xs text-nous-text focus:outline-none focus:border-[#109E6C]"
                      />
                    </div>
                    <div className="text-xs text-nous-subtle font-sans">
                      <span className="font-mono text-[11px] mr-2">Dimensions:</span>
                      <span className="text-nous-text">
                        {draft.structuredAssessment.aestheticDimensions.join(' · ')}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="font-sans text-sm font-semibold text-nous-text">
                      03. Identify Inquiry Intent
                    </h3>
                    <span className="font-mono text-[11px] text-[#0D7A53] dark:text-emerald-400">
                      {INQUIRY_INTENT_CATALOG[draft.intent].label}
                    </span>
                  </div>
                  <div
                    role="group"
                    aria-label="Inquiry Intent Selector"
                    className="grid grid-cols-2 sm:grid-cols-3 gap-2"
                  >
                    {INTENT_ORDER.map((intentKey) => {
                      const active = draft.intent === intentKey;
                      return (
                        <button
                          key={intentKey}
                          type="button"
                          aria-pressed={active}
                          data-testid={`inquiry-intent-${intentKey}`}
                          onClick={() => handleSelectIntent(intentKey)}
                          className={`min-h-[38px] px-3 py-2 rounded-[10px] border text-left font-sans text-xs font-medium transition-colors cursor-pointer whitespace-nowrap truncate ${
                            active
                              ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                              : 'border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text hover:border-nous-text/40'
                          }`}
                        >
                          {INQUIRY_INTENT_CATALOG[intentKey].shortLabel}
                        </button>
                      );
                    })}
                  </div>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    {draft.intentRationale}
                  </p>
                  <div className="pt-1 space-y-1">
                    <div className="font-mono text-[11px] text-nous-subtle">Guiding Questions</div>
                    <ul className="space-y-1 text-xs font-sans text-nous-text list-disc pl-4">
                      {draft.structuredAssessment.guidingQuestions.map((q, idx) => (
                        <li key={`gq_${idx}`}>{q}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              </section>

              {/* Stage 04: Attach Supporting Context */}
              <section className="space-y-3 pt-5 border-t border-nous-border">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-sans text-sm font-semibold text-nous-text">
                    04. Attach Supporting Context
                  </h3>
                  <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
                    {includedContextCount} of {draft.supportingContext.length} archive matches included · Excluded Taste Graph boundaries withheld
                  </span>
                </div>

                {draft.supportingContext.length === 0 ? (
                  <p className="text-xs font-sans text-nous-subtle py-2">
                    No direct lexical matches were found in your current archive yet. You can still validate this inquiry as a clean-slate thesis or save references in Pocket, Wardrobe, or Scry first.
                  </p>
                ) : (
                  <div className="divide-y divide-nous-border border-y border-nous-border">
                    {draft.supportingContext.map((item) => (
                      <div
                        key={item.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-sans font-medium text-nous-text truncate">
                              {item.title}
                            </span>
                            <span className="text-nous-subtle" aria-hidden="true">·</span>
                            <span className="font-mono text-[11px] text-nous-subtle">
                              {CHAMBER_LABELS[item.sourceChamber] || item.sourceChamber}
                            </span>
                            <span className="text-nous-subtle" aria-hidden="true">·</span>
                            <span className="font-mono text-[11px] text-nous-subtle tabular-nums">
                              {Math.round(item.relevanceScore * 100)}% match
                            </span>
                          </div>
                          <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                            {item.snippet} — {item.reason}
                          </p>
                        </div>

                        <button
                          type="button"
                          aria-pressed={item.included}
                          onClick={() => handleToggleContext(item.id)}
                          className={`min-h-[36px] px-3 py-1.5 rounded-lg border font-sans text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer whitespace-nowrap transition-colors ${
                            item.included
                              ? 'border-[#109E6C] bg-[#109E6C]/10 text-[#0D7A53] dark:text-emerald-300'
                              : 'border-nous-border text-nous-subtle hover:text-nous-text'
                          }`}
                        >
                          {item.included && <Check size={12} aria-hidden="true" />}
                          <span>{item.included ? 'Included' : 'Attach'}</span>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Stages 05 & 06: Proposal + User Review Loop */}
              <section className="space-y-4 pt-5 border-t border-nous-border">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h3 className="font-sans text-sm font-semibold text-nous-text">
                    05. Generated Proposal &amp; 06. User Review
                  </h3>
                  <span
                    data-testid="inquiry-revision-meta"
                    className="font-mono text-[11px] text-nous-subtle tabular-nums"
                  >
                    Status: {draft.status} · Revisions: {draft.revisionCount} · Grounded Archive Synthesis
                  </span>
                </div>

                <div
                  data-testid="inquiry-proposal-summary"
                  className="p-4 rounded-[12px] border border-nous-border bg-nous-surface/50 space-y-2.5"
                >
                  <p className="font-sans text-sm text-nous-text leading-relaxed">
                    {draft.proposal.summary}
                  </p>
                  <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                    <span className="font-medium text-nous-text">Editorial Angle: </span>
                    {draft.proposal.editorialAngle}
                  </p>
                  {draft.userReviewNotes.length > 0 && (
                    <div className="pt-2 border-t border-nous-border/70 space-y-1">
                      <div className="font-mono text-[11px] text-nous-subtle">
                        Recorded User Review Notes ({draft.userReviewNotes.length})
                      </div>
                      <ul className="space-y-1 text-xs font-sans text-nous-text list-disc pl-4">
                        {draft.userReviewNotes.map((note, idx) => (
                          <li key={`rev_note_${idx}`}>{note}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* User Review Input */}
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <label htmlFor="inquiry-review-note" className="sr-only">
                    Add new information or revision guidance
                  </label>
                  <input
                    id="inquiry-review-note"
                    data-testid="inquiry-review-note-input"
                    type="text"
                    value={reviewNoteInput}
                    onChange={(e) => setReviewNoteInput(e.target.value)}
                    placeholder="Provide new information, constraints, or counterpoints before validating…"
                    className="flex-1 min-h-[42px] rounded-[10px] border border-nous-border bg-nous-base px-3.5 py-2 font-sans text-xs text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#109E6C]"
                  />
                  <button
                    type="button"
                    data-testid="inquiry-revise-btn"
                    onClick={handleApplyRevision}
                    className="min-h-[42px] px-4 py-2 rounded-[10px] border border-nous-border bg-nous-surface text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Revise Proposal
                  </button>
                </div>
              </section>
            </>
          ) : (
            /* Knowledge Library Tab */
            <section className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-md">
                  <Search
                    size={14}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Filter validated inquiries"
                    value={libraryQuery}
                    onChange={(e) => setLibraryQuery(e.target.value)}
                    placeholder="Search validated inquiries, dimensions, or thesis…"
                    className="w-full min-h-[40px] pl-9 pr-3.5 py-2 rounded-[10px] border border-nous-border bg-nous-surface/60 font-sans text-xs text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#109E6C]"
                  />
                </div>
                <div className="font-mono text-[11px] text-nous-subtle tabular-nums">
                  {filteredLibrary.length} reusable knowledge record
                  {filteredLibrary.length === 1 ? '' : 's'}
                </div>
              </div>

              {filteredLibrary.length === 0 ? (
                <div className="py-12 text-center space-y-2 border-y border-nous-border">
                  <p className="font-serif italic text-xl text-nous-text">
                    No validated inquiries yet.
                  </p>
                  <p className="font-sans text-xs text-nous-subtle max-w-md mx-auto">
                    Switch to Active Assessment to review an inquiry, attach supporting archive context, and validate it into reusable creative knowledge.
                  </p>
                </div>
              ) : (
                <div
                  data-testid="inquiry-knowledge-list"
                  className="divide-y divide-nous-border border-y border-nous-border"
                >
                  {filteredLibrary.map((rec) => {
                    const obj = toInquiryObject(rec);
                    return (
                    <article
                      key={rec.id}
                      className="py-4 flex flex-col gap-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-nous-subtle font-mono tabular-nums">
                            <span className="text-[#0D7A53] dark:text-emerald-400">
                              {INQUIRY_INTENT_CATALOG[rec.intent].label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{obj.origin}</span>
                            <span aria-hidden="true">·</span>
                            <span>{obj.status}</span>
                            <span aria-hidden="true">·</span>
                            <span>{obj.queries.length} {obj.queries.length === 1 ? 'query' : 'queries'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{obj.evidence_ids.length} evidence</span>
                            <span aria-hidden="true">·</span>
                            <span>{obj.receipt_ids.length} {obj.receipt_ids.length === 1 ? 'receipt' : 'receipts'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{obj.edition_ids.length} {obj.edition_ids.length === 1 ? 'edition' : 'editions'}</span>
                          </div>
                          <h4 className="font-serif italic text-xl text-nous-text leading-snug">
                            {rec.title}
                          </h4>
                          <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                            {rec.structuredAssessment.coreThesis}
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <button
                            type="button"
                            data-testid={`inquiry-library-seed-${rec.id}`}
                            onClick={() => handleSeedStudio(rec)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                          >
                            <FileText size={12} aria-hidden="true" />
                            <span>Seed Studio</span>
                          </button>
                          {onLaunchScryQuery && (
                            <button
                              type="button"
                              onClick={() => handleLaunchScry(rec)}
                              className="min-h-[36px] px-3 py-1.5 rounded-lg border border-nous-border text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
                            >
                              <Compass size={12} aria-hidden="true" />
                              <span>Scry</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleReopenFromLibrary(rec)}
                            className="min-h-[36px] px-3 py-1.5 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text font-sans text-xs font-medium cursor-pointer whitespace-nowrap transition-colors"
                          >
                            Revise
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete validated inquiry ${rec.title}`}
                            onClick={() => handleDeleteInquiry(rec.id)}
                            className="min-h-[36px] min-w-[36px] rounded-lg border border-nous-border text-nous-subtle hover:text-rose-600 hover:border-rose-400 flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </article>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-nous-border bg-nous-surface/40 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs font-sans text-nous-subtle min-w-0">
            {draft.status === 'validated'
              ? 'Validated record active — ready for Studio or Scry.'
              : 'Validating logs a canonical Taste Event for cross-chamber reuse.'}
          </div>

          <div className="flex items-center justify-end gap-2.5 shrink-0">
            {activeTab === 'assess' && draft.status === 'validated' && onLaunchScryQuery && (
              <button
                type="button"
                data-testid="inquiry-launch-scry-btn"
                onClick={() => handleLaunchScry(draft)}
                className="min-h-[42px] px-4 py-2 rounded-[10px] border border-nous-border bg-nous-base text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors"
              >
                <Compass size={14} aria-hidden="true" />
                <span>Research in Scry</span>
              </button>
            )}

            {activeTab === 'assess' && draft.status === 'validated' ? (
              <button
                type="button"
                data-testid="inquiry-seed-studio-btn"
                onClick={() => handleSeedStudio(draft)}
                className="min-h-[42px] px-5 py-2 rounded-[10px] bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
              >
                <BookOpen size={14} aria-hidden="true" />
                <span>Seed Studio Composition</span>
                <ArrowRight size={14} aria-hidden="true" />
              </button>
            ) : activeTab === 'assess' ? (
              <button
                type="button"
                data-testid="inquiry-validate-btn"
                onClick={handleValidateInquiry}
                className="min-h-[42px] px-5 py-2 rounded-[10px] bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
              >
                <CheckCircle2 size={14} aria-hidden="true" />
                <span>Validate Inquiry</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('assess')}
                className="min-h-[42px] px-4 py-2 rounded-[10px] border border-nous-border bg-nous-base text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] cursor-pointer whitespace-nowrap transition-colors"
              >
                New Assessment
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
