import { saveCompleteIssue } from '../services/workspaceRecords';
import React, { useEffect, useState, useMemo } from 'react';
import { fetchCommunityZines, fetchUserZines } from '../services/firebase';
import { ZineMetadata, ZineLifecycleState } from '../types';
import { useUser } from '../contexts/UserContext';
import { Loader2, RefreshCcw, GitBranch, CheckCircle2, Share2, Link2, Download, FileText, FileCode, Printer } from 'lucide-react';
import { exportToPDF, exportToEPUB, exportToMarkdown } from '../utils/exportUtils';
import { ZineCard } from './ZineCard';
import { CirculateModal } from './CirculateModal';
import { ShareZineModal } from './ShareZineModal';
import { CirculatedPublicationSnapshot } from '../services/publication';
import { createForkedZineDraft } from '../utils/continuumBridge';

interface ShelfProps {
  variant: 'community' | 'personal';
  onSelectZine: (zine: ZineMetadata) => void;
  subNavSlot?: React.ReactNode;
}

type StandsFilter = 'all' | 'recent' | 'in_progress' | 'review' | 'finalized' | 'archived';

const LIFECYCLE_OPTIONS: ZineLifecycleState[] = [
  'draft',
  'composing',
  'review',
  'finalized',
  'archived',
];

export const Shelf: React.FC<ShelfProps> = ({ variant, onSelectZine, subNavSlot }) => {
  const { user, profile } = useUser();
  const uid = user?.uid || 'ghost_user';
  const [zines, setZines] = useState<ZineMetadata[]>([]);
  const [loading, setLoading] = useState(true);
  const [saveError, setSaveError] = useState('');
  const [standsFilter, setStandsFilter] = useState<StandsFilter>('all');
  const [circulateTargetZine, setCirculateTargetZine] = useState<ZineMetadata | null>(null);
  const [shareTargetZine, setShareTargetZine] = useState<ZineMetadata | null>(null);
  const [activeExportMenuId, setExportMenuId] = useState<string | null>(null);

  const sortNewestFirst = (items: ZineMetadata[]) =>
    [...items].sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  const loadShelf = async () => {
    setLoading(true);
    try {
      const data =
        variant === 'personal'
          ? await fetchUserZines(uid)
          : await fetchCommunityZines(20);
      setZines(sortNewestFirst(data));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadShelf().catch(error => setSaveError(error.message));
  }, [variant, uid]);

  const handleStatusChange = async (zineId: string, nextStatus: ZineLifecycleState) => {
    const current = zines.find(issue => issue.id === zineId);
    if (!current) return;
    let updated;
    try { updated = await saveCompleteIssue({ ...current, userId: uid, lifecycleState: nextStatus }); }
    catch (error) { setSaveError(error instanceof Error ? error.message : 'Save failed.'); return; }
    if (updated) {
      setZines((prev) => sortNewestFirst(prev.map((z) => (z.id === zineId ? updated : z))));
    }
  };

  const handleForkIssue = async (zineId: string) => {
    const current = zines.find(issue => issue.id === zineId);
    if (!current) return;
    const forkDraft = createForkedZineDraft(current, {
      uid,
      userHandle: profile?.handle || current.userHandle,
    });
    let forked;
    try { forked = await saveCompleteIssue(forkDraft); }
    catch (error) { setSaveError(error instanceof Error ? error.message : 'Save failed.'); return; }
    if (forked) {
      setZines((prev) => sortNewestFirst([forked, ...prev]));
    }
  };

  const filteredZines = useMemo(() => {
    const ordered = sortNewestFirst(zines);
    if (standsFilter === 'all') return ordered;
    if (standsFilter === 'recent') {
      return ordered.slice(0, 6);
    }
    if (standsFilter === 'in_progress') {
      return ordered.filter((z) => {
        const s = z.lifecycleState || 'finalized';
        return s === 'draft' || s === 'composing';
      });
    }
    if (standsFilter === 'review') {
      return ordered.filter((z) => z.lifecycleState === 'review');
    }
    if (standsFilter === 'finalized') {
      return ordered.filter((z) => (z.lifecycleState || 'finalized') === 'finalized');
    }
    if (standsFilter === 'archived') {
      return ordered.filter((z) => z.lifecycleState === 'archived');
    }
    return ordered;
  }, [zines, standsFilter]);

  if (loading) {
    return (
      <div className="w-full flex items-center justify-center py-24">
      {saveError && <p role="alert">{saveError}</p>}
        <Loader2 className="animate-spin text-nous-subtle" size={24} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      {saveError && <p role="alert">{saveError}</p>}
      {/* Stands Lifecycle Workspace Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-nous-border pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-sans uppercase tracking-widest text-nous-subtle">
            <span>{variant === 'personal' ? 'Stands · Publication Workspace' : 'Public Exhibition Shelf'}</span>
            <span>·</span>
            <span className="font-mono tabular-nums">{filteredZines.length} Volumes</span>
          </div>
          <p className="font-serif italic text-lg text-nous-subtle">
            Manage draft, composing, review, finalized, and branched companion issues.
          </p>
        </div>

        <button
          type="button"
          onClick={loadShelf}
          className="px-4 py-2 rounded-full border border-nous-border text-[10px] font-sans font-semibold uppercase tracking-[0.2em] flex items-center gap-1.5 hover:border-nous-text transition-colors self-start md:self-auto"
        >
          <RefreshCcw size={12} />
          <span>Refresh Stands</span>
        </button>
      </div>

      {subNavSlot}

      {/* Stands Lifecycle Filter Pills */}
      {variant === 'personal' && (
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: 'All Volumes' },
              { id: 'recent', label: 'Recently Edited' },
              { id: 'in_progress', label: 'In Progress' },
              { id: 'review', label: 'In Review' },
              { id: 'finalized', label: 'Finalized' },
              { id: 'archived', label: 'Archived' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setStandsFilter(f.id)}
              className={`px-4 py-2 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.18em] transition-all cursor-pointer ${
                standsFilter === f.id
                  ? 'bg-[#109E6C] text-white shadow-xs'
                  : 'bg-white dark:bg-[#121110] border border-nous-border/80 text-nous-subtle hover:text-nous-text shadow-2xs'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      {filteredZines.length === 0 ? (
        <div className="py-20 text-center mimi-card">
          <p className="font-serif italic text-2xl text-nous-subtle">
            No issues match this lifecycle state.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 lg:gap-8 xl:gap-9">
          {filteredZines.map((zine) => {
            const currentStatus = zine.lifecycleState || 'finalized';
            const revNumber = zine.revisionNumber || 1;
            return (
              <div key={zine.id} className="space-y-3.5 flex flex-col justify-between">
                <ZineCard
                  zine={zine}
                  onClick={() => onSelectZine(zine)}
                  currentUserId={user?.uid}
                />

                {variant === 'personal' && (
                  <div className="px-4 sm:px-5 py-3.5 rounded-2xl bg-white dark:bg-[#121110] paper-card border border-nous-border/80 shadow-xs flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 size={12} className="text-[#109E6C]" />
                      <select
                        aria-label={`Lifecycle status for ${zine.title}`}
                        value={currentStatus}
                        onChange={(e) =>
                          handleStatusChange(
                            zine.id,
                            e.target.value as ZineLifecycleState
                          )
                        }
                        className="bg-transparent font-mono text-[10px] uppercase tracking-wider text-nous-text focus:outline-none cursor-pointer"
                      >
                        {LIFECYCLE_OPTIONS.map((st) => (
                          <option key={st} value={st}>
                            {st.toUpperCase()} (REV {revNumber})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {/* High-Fidelity Export Menu */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => setExportMenuId(activeExportMenuId === zine.id ? null : zine.id)}
                          title="High-Fidelity Export (PDF, EPUB, MD)"
                          className={`px-2 py-1 rounded-md border transition-all flex items-center gap-1 font-mono text-[9px] font-bold uppercase tracking-wider ${
                            activeExportMenuId === zine.id
                              ? 'bg-[#109E6C] text-white border-[#109E6C]'
                              : 'bg-white border-nous-border text-nous-subtle hover:border-nous-text'
                          }`}
                        >
                          <Download size={10} />
                          <span>Export</span>
                        </button>

                        {activeExportMenuId === zine.id && (
                          <div className="absolute bottom-full right-0 sm:right-auto sm:left-0 mb-2 w-44 rounded-2xl bg-white dark:bg-[#121110] border border-nous-border/80 shadow-lg p-1.5 space-y-1 z-[100] animate-in fade-in slide-in-from-bottom-2 duration-200">
                            <div className="px-3 py-1.5 border-b border-nous-border/40 mb-1">
                              <span className="font-mono text-[8px] uppercase tracking-widest text-nous-subtle font-bold">Export Options</span>
                            </div>
                            <button
                              onClick={() => { exportToPDF(zine); setExportMenuId(null); }}
                              className="w-full px-3 py-2 rounded-lg text-left font-mono text-[9px] uppercase tracking-wider text-nous-text hover:bg-[#E6F7F0] hover:text-[#0D7A53] flex items-center gap-2 transition-colors"
                            >
                              <Printer size={11} className="text-[#109E6C]" />
                              <span>Export as PDF</span>
                            </button>
                            <button
                              onClick={() => { exportToEPUB(zine); setExportMenuId(null); }}
                              className="w-full px-3 py-2 rounded-lg text-left font-mono text-[9px] uppercase tracking-wider text-nous-text hover:bg-[#E6F7F0] hover:text-[#0D7A53] flex items-center gap-2 transition-colors"
                            >
                              <FileCode size={11} className="text-[#109E6C]" />
                              <span>Export as EPUB</span>
                            </button>
                            <button
                              onClick={() => { exportToMarkdown(zine); setExportMenuId(null); }}
                              className="w-full px-3 py-2 rounded-lg text-left font-mono text-[9px] uppercase tracking-wider text-nous-text hover:bg-[#E6F7F0] hover:text-[#0D7A53] flex items-center gap-2 transition-colors"
                            >
                              <FileText size={11} className="text-[#109E6C]" />
                              <span>Export as MD</span>
                            </button>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        data-testid={`shelf-share-zine-${zine.id}`}
                        onClick={() => setShareTargetZine(zine)}
                        title="Generate public link or share with connected friends"
                        className="px-2.5 py-1 rounded-md border border-nous-border bg-white/80 dark:bg-zinc-900 hover:border-[#109E6C] hover:text-[#0D7A53] font-mono text-[9px] font-semibold uppercase tracking-wider text-nous-text flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Link2 size={10} />
                        <span>Share</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCirculateTargetZine(zine)}
                        title="Circulate issue to Clique, Maison, or Proscenium"
                        className="px-2.5 py-1 rounded-md bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 transition-colors shadow-2xs"
                      >
                        <Share2 size={10} />
                        <span>Circulate ↗</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleForkIssue(zine.id)}
                        title="Branch into a companion issue while preserving parent issue"
                        className="px-2.5 py-1 rounded-md bg-[#F4F0E8] hover:bg-[#109E6C] hover:text-white font-mono text-[9px] uppercase tracking-wider text-nous-text flex items-center gap-1 transition-colors"
                      >
                        <GitBranch size={10} />
                        <span>Fork</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Circulate Audience Permission Modal */}
      {circulateTargetZine && (
        <CirculateModal
          isOpen={Boolean(circulateTargetZine)}
          onClose={() => setCirculateTargetZine(null)}
          zine={circulateTargetZine}
          authorHandle={profile?.handle || 'subject_01'}
          onSuccess={(circulated: CirculatedPublicationSnapshot) => {
            // Update local zine metadata status
            setZines((prev) =>
              prev.map((z) =>
                z.id === circulateTargetZine.id
                  ? {
                      ...z,
                      publicationStatus: circulated.publicationStatus,
                      audiencePermission: circulated.audience,
                      isPublic: circulated.audience === 'proscenium',
                    }
                  : z
              )
            );
            setCirculateTargetZine(null);
          }}
        />
      )}

      {/* Public & Friend-Gated Share Zine Modal */}
      {shareTargetZine && (
        <ShareZineModal
          isOpen={Boolean(shareTargetZine)}
          onClose={() => setShareTargetZine(null)}
          zineMetadata={shareTargetZine}
          onPublished={(updated) => {
            setZines((prev) =>
              prev.map((z) => (z.id === updated.id ? { ...z, ...updated } : z))
            );
          }}
        />
      )}
    </div>
  );
};

