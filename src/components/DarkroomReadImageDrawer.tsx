import React, { useEffect, useState } from 'react';
import { Eye, Loader2, Sparkles, X, BookmarkPlus, Check } from 'lucide-react';
import { ImageReadingReport } from '../types';
import { performDarkroomImageReading } from '../services/geminiService';
import { saveLocalAnchor } from '../services/localArchive';
import {
  analyzeImageSourceLocally,
  buildLocalOpticalReadingReport,
  LocalOpticalAnalysis,
} from '../utils/darkroomOpticalEngine';

export interface ReadableImageSubject {
  id: 'test' | 'reference';
  roleLabel: string;
  name: string;
  url: string;
}

interface DarkroomReadImageDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  uid: string;
  subjects: ReadableImageSubject[];
  initialSubjectId?: 'test' | 'reference';
}

export const DarkroomReadImageDrawer: React.FC<DarkroomReadImageDrawerProps> = ({
  isOpen,
  onClose,
  uid,
  subjects,
  initialSubjectId = 'test',
}) => {
  const [activeId, setActiveId] = useState<'test' | 'reference'>(initialSubjectId);
  const [optical, setOptical] = useState<LocalOpticalAnalysis | null>(null);
  const [report, setReport] = useState<ImageReadingReport | null>(null);
  const [isAnalyzingLocal, setIsAnalyzingLocal] = useState(false);
  const [isDeepReading, setIsDeepReading] = useState(false);
  const [deepError, setDeepError] = useState<string | null>(null);
  const [anchorSaved, setAnchorSaved] = useState(false);

  const activeSubject =
    subjects.find((s) => s.id === activeId) || subjects[0] || null;

  useEffect(() => {
    if (!isOpen) return;
    if (subjects.some((s) => s.id === initialSubjectId)) {
      setActiveId(initialSubjectId);
    } else if (subjects[0]) {
      setActiveId(subjects[0].id);
    }
  }, [isOpen, initialSubjectId, subjects]);

  useEffect(() => {
    if (!isOpen || !activeSubject?.url) return;
    let cancelled = false;
    setIsAnalyzingLocal(true);
    setDeepError(null);
    setAnchorSaved(false);

    analyzeImageSourceLocally(activeSubject.url)
      .then((res) => {
        if (cancelled) return;
        setOptical(res);
        setReport(buildLocalOpticalReadingReport(res, activeSubject.name));
      })
      .catch(() => {
        if (cancelled) return;
        setOptical(null);
        setReport(null);
      })
      .finally(() => {
        if (!cancelled) setIsAnalyzingLocal(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, activeSubject?.url, activeSubject?.name]);

  if (!isOpen) return null;

  const handleRunDeepReading = async () => {
    if (!activeSubject?.url) return;
    setIsDeepReading(true);
    setDeepError(null);
    try {
      const response = await fetch(activeSubject.url);
      const blob = await response.blob();
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read image data'));
        reader.readAsDataURL(blob);
      });
      const base64 = dataUrl.includes(',') ? dataUrl.split(',')[1] : dataUrl;
      const aiReport = await performDarkroomImageReading({
        id: `read_${Date.now()}`,
        url: activeSubject.url,
        name: activeSubject.name,
        type: 'image',
        data: base64,
        mimeType: blob.type || 'image/jpeg',
      });
      setReport(aiReport);
      setAnchorSaved(false);
    } catch (err: any) {
      setDeepError(err?.message || 'Could not complete editorial critique right now.');
    } finally {
      setIsDeepReading(false);
    }
  };

  const handleSavePrivateAnchor = () => {
    if (!report || !activeSubject) return;
    const summary =
      report.observedVisualFacts?.subjectMatter ||
      report.interpretiveHypotheses?.symbolicReading ||
      'Darkroom image reading';
    saveLocalAnchor(uid, {
      id: `anchor_darkroom_${Date.now()}`,
      type: 'aesthetic_reading',
      title: `Reading · ${activeSubject.name.replace(/\.[^.]+$/, '')}`,
      summary,
      content: [
        report.observedVisualFacts?.subjectMatter,
        report.observedVisualFacts?.lightingAndContrast,
        report.observedVisualFacts?.compositionAndFraming,
        report.observedVisualFacts?.textureAndMedium,
        report.interpretiveHypotheses?.symbolicReading,
      ]
        .filter(Boolean)
        .join('\n\n'),
      sourceImageUrl: activeSubject.url,
      palette: optical?.palette.map((p) => p.hex) || [],
      createdAt: Date.now(),
    } as any);
    setAnchorSaved(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Read image"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg h-full bg-nous-surface paper-card border-l border-nous-border flex flex-col shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header — mirrors TailorHistoryDrawer */}
        <div className="px-6 py-5 border-b border-nous-border flex items-start justify-between gap-3 shrink-0">
          <div className="space-y-1 min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400 flex items-center gap-1.5">
              <Eye size={12} className="shrink-0" />
              <span>Darkroom reading</span>
            </p>
            <h3 className="font-serif italic text-2xl text-nous-text leading-tight truncate">
              Read image
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close image reading"
            className="w-9 h-9 rounded-xl border border-nous-border bg-nous-base flex items-center justify-center text-nous-subtle hover:text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {!activeSubject ? (
            <p className="text-sm font-sans text-nous-subtle leading-relaxed">
              Load a reference or test photo on the bench first to read its light, tonal balance, and framing.
            </p>
          ) : (
            <>
              {/* Subject switcher when both Test photo & Look reference exist */}
              {subjects.length > 1 && (
                <div className="flex items-center gap-2 border-b border-nous-border pb-3.5">
                  {subjects.map((subj) => {
                    const selected = subj.id === activeSubject.id;
                    return (
                      <button
                        key={subj.id}
                        type="button"
                        onClick={() => setActiveId(subj.id)}
                        className={`px-3.5 py-1.5 min-h-[36px] text-xs font-sans font-medium transition-colors cursor-pointer border rounded-xl whitespace-nowrap shrink-0 ${
                          selected
                            ? 'bg-nous-text text-nous-base border-nous-text'
                            : 'bg-nous-surface text-nous-subtle border-nous-border hover:border-[#0D7A53] hover:text-nous-text'
                        }`}
                      >
                        {subj.roleLabel}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Explicitly named & thumbnailed subject */}
              <div className="flex items-start gap-4 p-4 rounded-2xl border border-nous-border/80 bg-nous-base/65">
                <div className="w-20 h-24 rounded-xl bg-nous-base dark:bg-black/45 border border-nous-border/70 overflow-hidden shrink-0 flex items-center justify-center">
                  <img
                    src={activeSubject.url}
                    alt={activeSubject.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-400">
                    Reading {activeSubject.roleLabel}
                  </p>
                  <p className="font-serif italic text-lg text-nous-text truncate">
                    {activeSubject.name}
                  </p>
                  {optical && (
                    <p className="text-xs font-sans text-nous-subtle tabular-nums">
                      {optical.tonalKey} · {optical.kelvinEstimate}K · {optical.aspectRatioLabel}
                    </p>
                  )}
                </div>
              </div>

              {/* Optical breakdown */}
              {isAnalyzingLocal ? (
                <div className="py-10 flex items-center justify-center gap-2 text-xs font-sans text-nous-subtle">
                  <Loader2 size={14} className="animate-spin text-[#0D7A53]" />
                  <span>Measuring light and tonal balance…</span>
                </div>
              ) : (
                <>
                  {optical && (
                    <div className="space-y-4">
                      {/* Swatches */}
                      <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle mb-2.5">
                          Extracted palette
                        </p>
                        <div className="grid grid-cols-5 gap-2">
                          {optical.palette.slice(0, 5).map((sw) => (
                            <div key={sw.hex} className="space-y-1">
                              <div
                                className="h-9 rounded-xl border border-black/10 dark:border-white/10 shadow-xs"
                                style={{ backgroundColor: sw.hex }}
                              />
                              <p className="font-mono text-[9.5px] text-nous-subtle truncate tabular-nums">
                                {sw.hex}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Key metrics */}
                      <div className="grid grid-cols-3 gap-3 border-y border-nous-border py-4 text-left">
                        <div>
                          <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                            Shadows / Mid / High
                          </p>
                          <p className="font-sans text-xs font-medium text-nous-text mt-1 tabular-nums">
                            {optical.zones.shadowsPct}% · {optical.zones.midtonesPct}% · {optical.zones.highlightsPct}%
                          </p>
                        </div>
                        <div>
                          <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                            Contrast
                          </p>
                          <p className="font-sans text-xs font-medium text-nous-text mt-1 tabular-nums">
                            {optical.rmsContrast} / 100
                          </p>
                        </div>
                        <div>
                          <p className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-nous-subtle">
                            Highlight clip
                          </p>
                          <p className="font-sans text-xs font-medium text-nous-text mt-1 tabular-nums">
                            {optical.highlightClippingPct}%
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Reading notes */}
                  {report && (
                    <div className="space-y-4">
                      {report.observedVisualFacts?.subjectMatter && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle mb-1">
                            Subject & surface
                          </p>
                          <p className="font-serif text-[16px] leading-relaxed text-nous-text">
                            {report.observedVisualFacts.subjectMatter}
                          </p>
                        </div>
                      )}
                      {report.observedVisualFacts?.lightingAndContrast && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle mb-1">
                            Light & contrast
                          </p>
                          <p className="text-sm font-sans leading-relaxed text-nous-subtle">
                            {report.observedVisualFacts.lightingAndContrast}
                          </p>
                        </div>
                      )}
                      {report.observedVisualFacts?.compositionAndFraming && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle mb-1">
                            Framing & hierarchy
                          </p>
                          <p className="text-sm font-sans leading-relaxed text-nous-subtle">
                            {report.observedVisualFacts.compositionAndFraming}
                          </p>
                        </div>
                      )}
                      {report.interpretiveHypotheses?.symbolicReading && (
                        <div>
                          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-nous-subtle mb-1">
                            Editorial reading
                          </p>
                          <p className="text-sm font-sans leading-relaxed text-nous-subtle">
                            {report.interpretiveHypotheses.symbolicReading}
                          </p>
                        </div>
                      )}
                    </div>
                  )}

                  {deepError && (
                    <p className="text-xs font-sans text-rose-600 dark:text-rose-400">{deepError}</p>
                  )}

                  {/* Deep critique trigger */}
                  <div className="pt-1">
                    <button
                      type="button"
                      disabled={isDeepReading}
                      onClick={handleRunDeepReading}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[38px] rounded-xl border border-nous-border bg-nous-surface text-xs font-sans font-medium text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      {isDeepReading ? (
                        <Loader2 size={13} className="animate-spin" />
                      ) : (
                        <Sparkles size={13} className="text-[#0D7A53]" />
                      )}
                      <span>
                        {isDeepReading ? 'Writing editorial reading…' : 'Deepen with AI critique'}
                      </span>
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </div>

        {/* Footer — explicit Private Anchor action */}
        {activeSubject && report && (
          <div className="px-6 py-4 border-t border-nous-border bg-nous-base/60 flex items-center justify-between gap-3 shrink-0">
            <p className="text-xs font-sans text-nous-subtle">
              Readings stay private unless you save one.
            </p>
            <button
              type="button"
              onClick={handleSavePrivateAnchor}
              disabled={anchorSaved}
              className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[38px] rounded-xl text-xs font-sans font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                anchorSaved
                  ? 'bg-[#E6F7F0] text-[#0D7A53] dark:bg-emerald-950/50 dark:text-emerald-300 border border-[#0D7A53]/25'
                  : 'bg-nous-text text-nous-base hover:opacity-90'
              }`}
            >
              {anchorSaved ? <Check size={13} /> : <BookmarkPlus size={13} />}
              <span>{anchorSaved ? 'Saved private anchor' : 'Save private anchor'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
