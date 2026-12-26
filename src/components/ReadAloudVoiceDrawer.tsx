import React, { useEffect, useRef, useState } from 'react';
import { BookmarkPlus, Check, Download, Library, Loader2, Sparkles, X } from 'lucide-react';
import type { ZineMetadata } from '../types';
import {
  READ_ALOUD_VOICE_PROFILES,
  resolveVoiceProfile,
  type ReadAloudVoiceProfile,
} from '../utils/readAloudProfiles';
import {
  listSavedReadAloudClips,
  READ_ALOUD_ARCHIVE_CHANGED_EVENT,
} from '../utils/readAloudArchive';
import { SavedReadAloudClipsList } from './SavedReadAloudClipsList';

interface ReadAloudVoiceDrawerProps {
  selectedVoiceName: string;
  onSelectProfile: (profile: ReadAloudVoiceProfile) => void;
  onClose: () => void;
  uid?: string | null;
  activeZine?: ZineMetadata | null;
  hasActiveZine?: boolean;
  hasAudioReady: boolean;
  isSaving?: boolean;
  saveStatus?: string | null;
  onSaveToArchive: () => void;
  onDownloadAudio: () => void;
  onStatus?: (message: string) => void;
  onZineUpdated?: (updatedZine: ZineMetadata) => void;
}

export const ReadAloudVoiceDrawer: React.FC<ReadAloudVoiceDrawerProps> = ({
  selectedVoiceName,
  onSelectProfile,
  onClose,
  uid = null,
  activeZine = null,
  hasActiveZine = false,
  hasAudioReady,
  isSaving = false,
  saveStatus = null,
  onSaveToArchive,
  onDownloadAudio,
  onStatus,
  onZineUpdated,
}) => {
  const activeProfile = resolveVoiceProfile(selectedVoiceName);
  const [activeTab, setActiveTab] = useState<'voices' | 'clips'>('voices');
  const [clipCount, setClipCount] = useState<number>(
    () => listSavedReadAloudClips(uid, activeZine).length
  );

  const activeZineRef = useRef(activeZine);
  activeZineRef.current = activeZine;
  const activeZineId = activeZine?.id ?? null;
  const activeZineAudioCount = activeZine?.content?.readAloudAudio?.length ?? 0;

  useEffect(() => {
    const refreshCount = () => {
      const next = listSavedReadAloudClips(uid, activeZineRef.current).length;
      setClipCount((prev) => (prev === next ? prev : next));
    };
    refreshCount();
    window.addEventListener(READ_ALOUD_ARCHIVE_CHANGED_EVENT, refreshCount);
    return () => window.removeEventListener(READ_ALOUD_ARCHIVE_CHANGED_EVENT, refreshCount);
  }, [uid, activeZineId, activeZineAudioCount]);

  return (
    <div
      data-testid="read-aloud-voice-drawer"
      role="dialog"
      aria-label="Read-aloud voice selection, saved clips, and audio export"
      className="read-aloud-preset-popover w-[min(352px,calc(100vw-1.5rem))] rounded-2xl bg-[#141413]/96 dark:bg-zinc-900/96 text-[#F9F8F6] backdrop-blur-xl border border-white/15 shadow-2xl p-3.5 space-y-3"
    >
      {/* Header & Tabs */}
      <div className="flex items-center justify-between gap-2 pb-2 border-b border-white/10">
        <div
          role="tablist"
          aria-label="Voice drawer sections"
          className="inline-flex items-center gap-1 p-0.5 rounded-full bg-white/6 border border-white/10"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'voices'}
            data-testid="voice-drawer-tab-voices"
            onClick={() => setActiveTab('voices')}
            className={`px-2.5 py-1 rounded-full font-mono text-[8.5px] uppercase tracking-[0.12em] inline-flex items-center gap-1 transition-colors cursor-pointer ${
              activeTab === 'voices'
                ? 'bg-white/16 text-white'
                : 'text-white/60 hover:text-white/90'
            }`}
          >
            <Sparkles size={10} />
            <span>Voices</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'clips'}
            data-testid="voice-drawer-tab-clips"
            onClick={() => setActiveTab('clips')}
            className={`px-2.5 py-1 rounded-full font-mono text-[8.5px] uppercase tracking-[0.12em] inline-flex items-center gap-1 transition-colors cursor-pointer ${
              activeTab === 'clips'
                ? 'bg-white/16 text-white'
                : 'text-white/60 hover:text-white/90'
            }`}
          >
            <Library size={10} />
            <span>Saved Clips</span>
            {clipCount > 0 && (
              <span className="px-1.5 py-[1px] rounded-full bg-[#0D7A53]/60 text-[8px] leading-none tabular-nums">
                {clipCount}
              </span>
            )}
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close voice drawer"
          className="w-6 h-6 rounded-full hover:bg-white/12 flex items-center justify-center text-white/70 hover:text-white cursor-pointer"
        >
          <X size={12} />
        </button>
      </div>

      {activeTab === 'voices' ? (
        <div className="space-y-1.5">
          {READ_ALOUD_VOICE_PROFILES.map((profile) => {
            const isSelected = activeProfile.id === profile.id;
            return (
              <button
                key={profile.id}
                type="button"
                data-testid={`voice-profile-${profile.id}`}
                aria-pressed={isSelected}
                onClick={() => onSelectProfile(profile)}
                className={`w-full px-3 py-2.5 rounded-xl border text-left transition-colors cursor-pointer flex items-start justify-between gap-2.5 ${
                  isSelected
                    ? 'border-[#109E6C] bg-[#0D7A53]/30 text-white'
                    : 'border-white/10 bg-white/5 hover:border-white/30 text-white/85'
                }`}
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span className="font-serif text-sm leading-tight">{profile.label}</span>
                    <span className="font-mono text-[8px] uppercase tracking-[0.14em] px-1.5 py-0.5 rounded-full bg-white/10 text-emerald-200">
                      {profile.badge}
                    </span>
                  </div>
                  <p className="text-[11px] leading-snug text-white/65">{profile.description}</p>
                </div>
                <span
                  className={`mt-0.5 w-5 h-5 rounded-full shrink-0 flex items-center justify-center border ${
                    isSelected
                      ? 'border-[#109E6C] bg-[#0D7A53] text-white'
                      : 'border-white/20 text-transparent'
                  }`}
                >
                  <Check size={11} />
                </span>
              </button>
            );
          })}
        </div>
      ) : (
        <SavedReadAloudClipsList
          uid={uid}
          activeZine={activeZine}
          variant="dark"
          onStatus={onStatus}
          onZineUpdated={onZineUpdated}
        />
      )}

      <div className="pt-2.5 border-t border-white/10 space-y-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            data-testid="read-aloud-save-pocket-btn"
            disabled={isSaving || !hasAudioReady}
            onClick={onSaveToArchive}
            title={
              hasAudioReady
                ? hasActiveZine
                  ? 'Cache recitation audio into active Zine metadata and local Pocket archive'
                  : 'Cache recitation audio into local Pocket archive'
                : 'Play recitation once to generate downloadable audio'
            }
            className="flex-1 h-8 px-3 rounded-full bg-[#0D7A53] hover:bg-[#109E6C] disabled:opacity-40 disabled:cursor-not-allowed text-white font-mono text-[9px] uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isSaving ? (
              <Loader2 size={11} className="animate-spin" />
            ) : saveStatus?.startsWith('Saved') ? (
              <Check size={11} />
            ) : (
              <BookmarkPlus size={11} />
            )}
            <span>{hasActiveZine ? 'Save to Zine & Pocket' : 'Save to Pocket'}</span>
          </button>

          <button
            type="button"
            data-testid="read-aloud-download-btn"
            disabled={!hasAudioReady}
            onClick={onDownloadAudio}
            title={
              hasAudioReady ? 'Download recitation audio file' : 'Play recitation once to download'
            }
            aria-label="Download recitation audio"
            className="h-8 px-3 rounded-full border border-white/20 bg-white/8 hover:bg-white/16 disabled:opacity-40 disabled:cursor-not-allowed text-white/90 font-mono text-[9px] uppercase tracking-[0.12em] inline-flex items-center justify-center gap-1 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download size={11} />
            <span>Save</span>
          </button>
        </div>

        <p className="font-mono text-[8.5px] tracking-[0.06em] text-white/55 leading-snug">
          {saveStatus
            ? saveStatus
            : hasAudioReady
            ? `Ready to download or cache (${activeProfile.label}).`
            : 'Press Play to synthesize studio audio for caching or download.'}
        </p>
      </div>
    </div>
  );
};
