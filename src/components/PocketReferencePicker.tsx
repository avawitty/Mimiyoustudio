import { sha256 } from '../utils/editorialBaton';
import React, { useEffect, useRef, useState } from 'react';
import {
  DollRecord,
  PocketItem,
  ReferenceBinding,
  ReferenceRole,
  ReferenceScope,
  TreatmentRecipe,
} from '../types';
import {
  getLocalDolls,
  getLocalPocket,
  getLocalTreatmentRecipes,
} from '../services/localArchive';
import {
  X,
  User,
  Sparkles,
  Sliders,
  Check,
  Search,
  ChevronRight,
  Lock,
} from 'lucide-react';

interface PocketReferencePickerProps {
  isOpen: boolean;
  onClose: () => void;
  onBindReference: (binding: ReferenceBinding) => void;
  userId?: string;
}

export const PocketReferencePicker: React.FC<PocketReferencePickerProps> = ({
  isOpen,
  onClose,
  onBindReference,
  userId = 'ghost_user',
}) => {
  const [activeCabinet, setActiveCabinet] = useState<'dolls' | 'specimens' | 'treatments'>('specimens');
  const [searchQuery, setSearchQuery] = useState('');

  // Selected item stage
  const [selectedDoll, setSelectedDoll] = useState<DollRecord | null>(null);
  const [selectedPocketItem, setSelectedPocketItem] = useState<PocketItem | null>(null);
  const [selectedTreatment, setSelectedTreatment] = useState<TreatmentRecipe | null>(null);

  // Reference Role Selection State
  const [selectedRoles, setSelectedRoles] = useState<ReferenceRole[]>(['identity', 'narrative']);
  const [scope, setScope] = useState<ReferenceScope>('zine');
  const [influenceStrength, setInfluenceStrength] = useState<number>(85);
  const [userInstruction, setUserInstruction] = useState('');
  const [bindingError, setBindingError] = useState<string | null>(null);
  const [isBinding, setIsBinding] = useState(false);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previouslyFocusedRef.current?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const dolls = getLocalDolls(userId);
  const pocketItems = getLocalPocket(userId);
  const treatments = getLocalTreatmentRecipes(userId);

  const filteredDolls = dolls.filter(
    (d) =>
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.appearanceTraits.some((t) => t.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  const filteredItems = pocketItems.filter(
    (item) =>
      (item.content.zineTitle || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (item.content.prompt || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.id.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const filteredTreatments = treatments.filter(
    (t) =>
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const toggleRole = (role: ReferenceRole) => {
    setSelectedRoles((prev) =>
      prev.includes(role) ? prev.filter((r) => r !== role) : [...prev, role]
    );
  };

  const handleConfirmBinding = async () => {
    if (isBinding) return;
    setIsBinding(true);
    setBindingError(null);
    try {
      if (selectedRoles.length === 0) return;

      if (selectedDoll) {
        onBindReference({
          id: `ref_${Date.now()}`,
          sourceObjectId: selectedDoll.id,
          sourceType: 'doll',
          objectName: selectedDoll.name,
          previewUrl: selectedDoll.canonicalPortraitUrl,
          roles: selectedRoles,
          scope,
          influenceStrength,
          userInstruction,
          dollRecord: selectedDoll,
        });
      } else if (selectedPocketItem) {
        if (selectedPocketItem.userId !== userId) return;
        onBindReference({
          id: `ref_${Date.now()}`,
          sourceObjectId: selectedPocketItem.id,
          ...(selectedPocketItem.content.imageUrl && scope === 'zine' && selectedRoles.some(role => ['identity', 'generate', 'aesthetic'].includes(role))
            ? { pocketSource: { ownerId: userId, savedAt: selectedPocketItem.savedAt, contentDigest: await sha256(selectedPocketItem.content.imageUrl) } } : {}),
          sourceType: 'specimen',
          objectName: selectedPocketItem.content.zineTitle || selectedPocketItem.content.prompt?.slice(0, 48) || 'Pocket Specimen',
          previewUrl: selectedPocketItem.content.imageUrl,
          roles: selectedRoles,
          scope,
          influenceStrength,
          userInstruction,
        });
      } else if (selectedTreatment) {
        onBindReference({
          id: `ref_${Date.now()}`,
          sourceObjectId: selectedTreatment.id,
          sourceType: 'treatment',
          objectName: selectedTreatment.name,
          roles: selectedRoles,
          scope,
          influenceStrength,
          userInstruction,
        });
      }

      onClose();
    } catch {
      setBindingError('Unable to pin this reference. Please try again.');
    } finally {
      setIsBinding(false);
    }
  };

  const roleDefinitions: { role: ReferenceRole; title: string; description: string }[] = [
    {
      role: 'identity',
      title: 'Preserve identity',
      description: 'Keep the character or subject recognizable across all generated images.',
    },
    {
      role: 'insert',
      title: 'Use original image',
      description: 'Place the uploaded asset directly into a zine plate spread.',
    },
    {
      role: 'generate',
      title: 'Generate new imagery',
      description: 'Create approved new visual variations using this reference as input.',
    },
    {
      role: 'narrative',
      title: 'Narrative presence',
      description: 'Incorporate character biography, traits, or meaning into written text.',
    },
    {
      role: 'aesthetic',
      title: 'Aesthetic influence',
      description: 'Borrow selected visual, color, or texture traits as creative direction.',
    },
    {
      role: 'citation',
      title: 'Reference or cite',
      description: 'Mention the specimen and its origin in editorial commentary.',
    },
  ];

  const currentSelectedItem = selectedDoll || selectedPocketItem || selectedTreatment;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pocket-reference-picker-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/60 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div className="absolute inset-0" onClick={onClose} />

      <div
        className="relative z-10 w-full max-w-3xl max-h-[90vh] rounded-[24px] bg-nous-surface border border-nous-border text-nous-text shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 sm:px-7 py-4 border-b border-nous-border flex items-center justify-between gap-3 bg-nous-surface">
          <div className="space-y-0.5">
            <span className="block font-mono text-[11px] text-[#0D7A53] dark:text-emerald-400">
              Pocket → Studio · Permission-aware reference picker
            </span>
            <h3 id="pocket-reference-picker-title" className="font-serif italic text-2xl text-nous-text">
              Select Creative Reference
            </h3>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close Reference Picker"
            className="min-h-[44px] min-w-[44px] rounded-full border border-nous-border bg-nous-panel text-nous-text flex items-center justify-center hover:border-nous-text transition-colors shadow-2xs cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content Container */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 space-y-6 no-scrollbar">
          {!currentSelectedItem ? (
            /* Step 1: Browse Cabinets */
            <div className="space-y-5">
              {/* Search & Cabinet Tabs */}
              <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                <div className="flex items-center gap-1.5 p-1 rounded-full border border-nous-border bg-nous-panel">
                  <button
                    type="button"
                    onClick={() => setActiveCabinet('dolls')}
                    className={`px-3.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                      activeCabinet === 'dolls'
                        ? 'bg-nous-text text-nous-base shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <User size={12} />
                    <span>DOLL CABINET ({dolls.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveCabinet('specimens')}
                    className={`px-3.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                      activeCabinet === 'specimens'
                        ? 'bg-nous-text text-nous-base shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <Sparkles size={12} />
                    <span>SPECIMENS ({pocketItems.length})</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveCabinet('treatments')}
                    className={`px-3.5 py-1 rounded-full font-mono text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all ${
                      activeCabinet === 'treatments'
                        ? 'bg-nous-text text-nous-base shadow-2xs'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    <Sliders size={12} />
                    <span>TREATMENTS ({treatments.length})</span>
                  </button>
                </div>

                <div className="relative flex-1 sm:max-w-xs">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-nous-subtle" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search by name, traits..."
                    className="w-full pl-9 pr-3 py-1.5 rounded-full border border-nous-border bg-nous-base font-serif italic text-sm text-nous-text focus:outline-none focus:border-nous-text"
                  />
                </div>
              </div>

              {/* Cabinet Items Grid */}
              {activeCabinet === 'dolls' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredDolls.map((doll) => (
                    <button
                      key={doll.id}
                      type="button"
                      onClick={() => setSelectedDoll(doll)}
                      className="p-4 rounded-2xl border border-nous-border bg-nous-panel hover:border-nous-text text-left transition-all flex items-start gap-3 group shadow-2xs"
                    >
                      {doll.canonicalPortraitUrl ? (
                        <img
                          src={doll.canonicalPortraitUrl}
                          alt={doll.name}
                          className="w-14 h-14 rounded-xl object-cover border border-nous-border shrink-0"
                        />
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-nous-surface border border-nous-border flex items-center justify-center shrink-0">
                          <User size={20} className="text-nous-subtle" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between">
                          <h4 className="font-serif italic text-lg text-nous-text truncate">
                            {doll.name}
                          </h4>
                          <ChevronRight size={14} className="text-nous-subtle group-hover:translate-x-0.5 transition-transform" />
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {doll.appearanceTraits.slice(0, 3).map((t, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md bg-nous-surface border border-nous-border/80 font-mono text-[9px] uppercase tracking-wider text-nous-subtle"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {activeCabinet === 'specimens' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedPocketItem(item)}
                      className="p-3.5 rounded-2xl border border-nous-border bg-nous-panel hover:border-nous-text text-left transition-all flex items-center gap-3 group shadow-2xs"
                    >
                      {item.content.imageUrl ? (
                        <img
                          src={item.content.imageUrl}
                          alt={item.content.zineTitle || 'Specimen'}
                          className="w-12 h-12 rounded-xl object-cover border border-nous-border shrink-0"
                        />
                      ) : (
                        <div className="w-12 h-12 rounded-xl bg-nous-surface border border-nous-border flex items-center justify-center shrink-0">
                          <Sparkles size={16} className="text-nous-subtle" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <span className="font-mono text-[9px] uppercase tracking-wider text-[#109E6C] font-bold block">
                          {item.content.zineArchetype || 'SPECIMEN'}
                        </span>
                        <h4 className="font-serif italic text-base text-nous-text truncate">
                          {item.content.zineTitle || item.content.prompt || 'Untitled Specimen'}
                        </h4>
                      </div>
                    </button>
                  ))}
                </div>
              )}

              {activeCabinet === 'treatments' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredTreatments.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTreatment(t)}
                      className="p-4 rounded-2xl border border-nous-border bg-nous-panel hover:border-nous-text text-left transition-all space-y-1 shadow-2xs"
                    >
                      <span className="font-mono text-[9px] uppercase tracking-wider text-amber-600 font-bold block">
                        TREATMENT RECIPE
                      </span>
                      <h4 className="font-serif italic text-lg text-nous-text">{t.name}</h4>
                      <p className="font-sans text-xs text-nous-subtle line-clamp-2">
                        {t.description}
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            /* Step 2: Configure Reference Intent & Roles */
            <div className="space-y-6 animate-in fade-in duration-150">
              {/* Selected Item Preview Bar */}
              <div className="p-4 rounded-2xl border border-nous-border bg-nous-panel flex items-center justify-between gap-3 shadow-2xs">
                <div className="flex items-center gap-3">
                  {selectedDoll?.canonicalPortraitUrl ? (
                    <img
                      src={selectedDoll.canonicalPortraitUrl}
                      alt={selectedDoll.name}
                      className="w-12 h-12 rounded-xl object-cover border border-nous-border shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-nous-surface border border-nous-border flex items-center justify-center shrink-0">
                      <User size={18} className="text-[#109E6C]" />
                    </div>
                  )}

                  <div>
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#109E6C] font-bold block">
                      SELECTED REFERENCE
                    </span>
                    <h4 className="font-serif italic text-xl text-nous-text">
                      {selectedDoll?.name || selectedPocketItem?.content.zineTitle || selectedTreatment?.name}
                    </h4>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedDoll(null);
                    setSelectedPocketItem(null);
                    setSelectedTreatment(null);
                  }}
                  className="px-3 py-1 rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-wider transition-colors"
                >
                  CHANGE ITEM
                </button>
              </div>

              {/* Reference Roles / Intent Selection */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.24em] text-nous-subtle font-bold">
                    REFERENCE INTENT // CHOOSE ROLES
                  </span>
                  <span className="font-mono text-xs font-bold text-[#109E6C]">
                    {selectedRoles.length} ROLES SELECTED
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {roleDefinitions.map((def) => {
                    const active = selectedRoles.includes(def.role);
                    return (
                      <button
                        key={def.role}
                        type="button"
                        onClick={() => toggleRole(def.role)}
                        className={`p-3.5 rounded-2xl border text-left flex items-start gap-3 transition-all ${
                          active
                            ? 'bg-[#E6F7F0] dark:bg-emerald-950/60 border-[#109E6C] text-[#0D7A53] dark:text-emerald-300 shadow-xs'
                            : 'bg-nous-surface border-nous-border text-nous-text hover:border-nous-text shadow-2xs'
                        }`}
                      >
                        <div
                          className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 mt-0.5 ${
                            active
                              ? 'bg-[#109E6C] border-[#109E6C] text-white'
                              : 'border-nous-border bg-nous-panel'
                          }`}
                        >
                          {active && <Check size={12} />}
                        </div>

                        <div className="min-w-0 flex-1 space-y-0.5">
                          <span className="font-mono text-xs font-bold uppercase tracking-wider block">
                            {def.title}
                          </span>
                          <p className="font-sans text-[11px] text-nous-subtle leading-tight">
                            {def.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Influence Strength Slider */}
              <div className="space-y-2 p-4 rounded-2xl border border-nous-border bg-nous-panel">
                <div className="flex items-center justify-between font-mono text-xs uppercase tracking-wider text-nous-text">
                  <span>INFLUENCE STRENGTH</span>
                  <span className="font-bold text-[#109E6C]">{influenceStrength}%</span>
                </div>
                <input
                  type="range"
                  min="20"
                  max="100"
                  value={influenceStrength}
                  onChange={(e) => setInfluenceStrength(Number(e.target.value))}
                  className="w-full accent-[#109E6C] cursor-pointer"
                />
              </div>

              {bindingError && (
                <p role="alert" className="text-xs font-sans text-rose-600 dark:text-rose-400">
                  {bindingError}
                </p>
              )}

              <div className="p-3.5 rounded-2xl border border-nous-border bg-nous-panel flex items-start gap-2.5 text-xs text-nous-subtle">
                <Lock size={14} className="text-[#0D7A53] dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="leading-relaxed">
                  {selectedPocketItem && selectedPocketItem.content.imageUrl && scope === 'zine' && selectedRoles.some(role => ['identity', 'generate', 'aesthetic'].includes(role))
                    ? 'Binding grants this Pocket image as a visual reference for your next Studio composition. It does not copy the record or grant public disclosure.'
                    : 'Binding references this canonical item for your current Studio draft only. It does not duplicate the source record or grant publication rights.'}
                </p>
              </div>

              {/* Confirm CTA */}
              <button
                type="button"
                onClick={handleConfirmBinding}
                disabled={isBinding || selectedRoles.length === 0}
                className="w-full min-h-[44px] py-3.5 px-4 rounded-full bg-nous-text text-nous-base font-sans text-xs font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 hover:opacity-90 disabled:opacity-40 transition-opacity shadow-2xs cursor-pointer"
              >
                <Check size={15} />
                <span>Bind Reference to Studio Worktable</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
