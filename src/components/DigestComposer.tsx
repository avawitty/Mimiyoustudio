import React, { useState } from 'react';
import { FriendDigest, DigestItem, FriendUser, saveFriendDigest } from '../services/friendSystem';
import { isCloudSocialReady, publishCloudSocialDigest } from '../services/socialGraphService';
import { useUser } from '../contexts/UserContext';
import { X, Image as ImageIcon, Lock, Users, Building, Globe, Loader2 } from 'lucide-react';

interface DigestComposerProps {
  isOpen: boolean;
  onClose: () => void;
  onCreated: (digest: FriendDigest) => void;
  friends?: FriendUser[];
}

export const DigestComposer: React.FC<DigestComposerProps> = ({
  isOpen,
  onClose,
  onCreated,
  friends = [],
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'subject_01';
  const handle = profile?.handle || 'subject_01';
  const cloudSocialActive = isCloudSocialReady(uid);

  const [title, setTitle] = useState('');
  const [intro, setIntro] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [audience, setAudience] = useState<'clique' | 'proscenium' | 'private' | 'maison'>('clique');
  const [curatorialNote, setCuratorialNote] = useState('');
  const [isPublishing, setIsPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [tagsInput, setTagsInput] = useState('Circulation, Aesthetics, Monograph');
  const [items, setItems] = useState<DigestItem[]>([
    {
      id: 'd_item_1',
      type: 'image',
      title: 'Monolith Travertine Study',
      subtitle: 'Observed aperture & silver halide grain',
      imageUrl: '/assets/editions/psyche-and-the-feed-still.jpg',
      note: 'Focus on cold cyan shadows and high-key backlight.',
    },
  ]);

  const [newItemTitle, setNewItemTitle] = useState('');
  const [newItemType, setNewItemType] = useState<'zine' | 'image' | 'reference' | 'garment'>('image');
  const [newItemUrl, setNewItemUrl] = useState('');
  const [newItemNote, setNewItemNote] = useState('');

  if (!isOpen) return null;

  const handleAddItem = () => {
    if (!newItemTitle.trim()) return;
    const item: DigestItem = {
      id: `item_${Date.now()}`,
      type: newItemType,
      title: newItemTitle.trim(),
      imageUrl: newItemUrl.trim() || undefined,
      note: newItemNote.trim() || undefined,
    };
    setItems((prev) => [...prev, item]);
    setNewItemTitle('');
    setNewItemUrl('');
    setNewItemNote('');
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !intro.trim() || isPublishing) return;

    const tags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const newDigest: FriendDigest = {
      id: `digest_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      authorUid: uid,
      authorHandle: handle,
      authorDisplayName: profile?.displayName || `@${handle}`,
      authorAvatarUrl: profile?.avatarUrl || undefined,
      title: title.trim(),
      intro: intro.trim(),
      coverUrl: coverUrl.trim() || items[0]?.imageUrl || '/assets/editions/psyche-and-the-feed-still.jpg',
      audience,
      items,
      curatorialNote: curatorialNote.trim() || undefined,
      createdAt: Date.now(),
      likes: 1,
      commentsCount: 0,
      tags,
    };

    setPublishError(null);
    if (cloudSocialActive) {
      setIsPublishing(true);
      try {
        await publishCloudSocialDigest({
          digest: newDigest,
          connectedFriends: friends,
        });
        setTitle('');
        setIntro('');
        setCoverUrl('');
        setCuratorialNote('');
        onCreated(newDigest);
        onClose();
      } catch (err: any) {
        setPublishError(err?.message || 'Unable to circulate digest to cloud archive.');
      } finally {
        setIsPublishing(false);
      }
      return;
    }

    saveFriendDigest(newDigest);
    setTitle('');
    setIntro('');
    setCoverUrl('');
    setCuratorialNote('');
    onCreated(newDigest);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 sm:p-6 overflow-y-auto"
    >
      <div className="relative w-full max-w-2xl bg-zinc-950 border border-white/15 rounded-[28px] shadow-2xl p-6 sm:p-8 space-y-6 text-white my-8 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div>
            <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-[#C48B92]">
              CIRCULATION DISPATCH DESK
            </span>
            <h2 className="font-serif italic text-2xl sm:text-3xl text-zinc-100">
              Compose Editorial Digest
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full border border-white/10 hover:border-white/30 text-zinc-400 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handlePublish} className="space-y-6">
          <div className="space-y-2">
            <label className="block font-mono text-[10px] uppercase tracking-widest text-zinc-400">
              Digest Title
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Spectral Travertine // Monolith Reflections SS26"
              className="w-full rounded-2xl bg-black/60 border border-white/15 px-4 py-3 font-serif text-lg text-white focus:outline-none focus:border-[#6E1E24]"
            />
          </div>

          <div className="space-y-2">
            <label className="block font-mono text-[10px] uppercase tracking-widest text-zinc-400">
              Curatorial Introduction
            </label>
            <textarea
              required
              rows={3}
              value={intro}
              onChange={(e) => setIntro(e.target.value)}
              placeholder="Provide a synthesis of why these works, garments, and references are grouped together..."
              className="w-full rounded-2xl bg-black/60 border border-white/15 p-4 font-serif text-base text-zinc-200 focus:outline-none focus:border-[#6E1E24]"
            />
          </div>

          {/* Audience selection */}
          <div className="space-y-2">
            <label className="block font-mono text-[10px] uppercase tracking-widest text-zinc-400">
              Audience & Circulation Circle
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {[
                { id: 'clique', label: 'Friends', desc: 'Connected Peers', icon: Users },
                { id: 'proscenium', label: 'Public', desc: 'Proscenium Stage', icon: Globe },
                { id: 'maison', label: 'Maison', desc: 'House Ensemble', icon: Building },
                { id: 'private', label: 'Private', desc: 'Personal Vault', icon: Lock },
              ].map((opt) => {
                const Icon = opt.icon;
                const isSelected = audience === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAudience(opt.id as any)}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      isSelected
                        ? 'border-[#6E1E24] bg-[#6E1E24]/20 text-white ring-1 ring-[#6E1E24]'
                        : 'border-white/10 bg-black/40 text-zinc-400 hover:text-white hover:border-white/20'
                    }`}
                  >
                    <Icon size={14} className={isSelected ? 'text-rose-300' : 'text-zinc-500'} />
                    <div className="font-mono text-[10px] font-semibold uppercase tracking-wider mt-1.5">
                      {opt.label}
                    </div>
                    <div className="text-[9px] text-zinc-400">{opt.desc}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Included Items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="font-mono text-[10px] uppercase tracking-widest text-zinc-400">
                Included Items & Evidence ({items.length})
              </label>
            </div>

            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {items.map((item, idx) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between p-3 rounded-xl bg-black/40 border border-white/10 text-xs"
                >
                  <div className="flex items-center gap-3">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt="" className="w-10 h-10 rounded-lg object-cover" />
                    ) : (
                      <div className="w-10 h-10 rounded-lg bg-zinc-900 border border-white/10 flex items-center justify-center">
                        <ImageIcon size={14} className="text-zinc-500" />
                      </div>
                    )}
                    <div>
                      <div className="font-serif italic text-sm text-zinc-200">{item.title}</div>
                      <div className="font-mono text-[9px] uppercase tracking-wider text-zinc-400">
                        {item.type} · {item.note || 'No notes'}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                    className="text-zinc-500 hover:text-rose-400"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>

            {/* Quick add item form */}
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-dashed border-white/15 space-y-3">
              <span className="block font-mono text-[9px] uppercase tracking-widest text-[#C48B92]">
                + ATTACH ARTIFACT OR PLATE
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Artifact title..."
                  value={newItemTitle}
                  onChange={(e) => setNewItemTitle(e.target.value)}
                  className="sm:col-span-2 rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white"
                />
                <select
                  value={newItemType}
                  onChange={(e) => setNewItemType(e.target.value as any)}
                  className="rounded-xl bg-black border border-white/10 px-3 py-2 text-xs text-zinc-300 font-mono"
                >
                  <option value="image">Image Specimen</option>
                  <option value="zine">Zine Issue</option>
                  <option value="garment">Wardrobe Record</option>
                  <option value="reference">Cultural Ref</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="url"
                  placeholder="Image URL (optional)..."
                  value={newItemUrl}
                  onChange={(e) => setNewItemUrl(e.target.value)}
                  className="rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white"
                />
                <input
                  type="text"
                  placeholder="Marginal observation note..."
                  value={newItemNote}
                  onChange={(e) => setNewItemNote(e.target.value)}
                  className="rounded-xl bg-black/60 border border-white/10 px-3 py-2 text-xs text-white"
                />
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                disabled={!newItemTitle.trim()}
                className="w-full py-2 rounded-xl bg-white/10 border border-white/15 font-mono text-[9.5px] uppercase tracking-widest text-zinc-200 hover:bg-white/20 disabled:opacity-40"
              >
                Add Item to Digest
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-widest text-zinc-400 mb-1">
                Thematic Tags
              </label>
              <input
                type="text"
                value={tagsInput}
                onChange={(e) => setTagsInput(e.target.value)}
                placeholder="Comma separated tags..."
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 text-xs text-white"
              />
            </div>
            <div>
              <label className="block font-mono text-[10px] uppercase tracking-widest text-zinc-400 mb-1">
                Cover Image URL (Optional)
              </label>
              <input
                type="url"
                value={coverUrl}
                onChange={(e) => setCoverUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 text-xs text-white"
              />
            </div>
          </div>

          {publishError && (
            <p className="font-mono text-[10px] uppercase tracking-wider text-rose-400">
              {publishError}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-4 border-t border-white/10">
            <span className="font-mono text-[9.5px] text-zinc-400">
              {cloudSocialActive
                ? audience === 'clique' || audience === 'maison'
                  ? `Cloud fan-out to ${friends.length} connected ${friends.length === 1 ? 'friend' : 'friends'}`
                  : audience === 'proscenium'
                  ? 'Published to Public Stage'
                  : 'Stored in your Private Vault'
                : 'Local preview storage'}
            </span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-full border border-white/15 font-mono text-[10px] uppercase tracking-widest text-zinc-300 hover:text-white cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!title.trim() || !intro.trim() || isPublishing}
                className="px-6 py-2.5 rounded-full bg-[#6E1E24] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.2em] hover:bg-[#85252c] transition-colors disabled:opacity-40 shadow-lg flex items-center gap-2 cursor-pointer"
              >
                {isPublishing && <Loader2 size={12} className="animate-spin" />}
                <span>{isPublishing ? 'Circulating...' : 'Circulate Digest'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
