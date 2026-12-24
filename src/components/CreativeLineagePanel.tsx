import React, { useState } from 'react';
import { ChevronDown, ChevronUp, Download, Plus } from 'lucide-react';
import type {
  MimiMintAuthorizedAppearance,
  MimiMintPublicEditionView,
} from '../types/mimiMint';
import { recordMintAppearanceApi } from '../services/mimiMintClient';
import { useUser } from '../contexts/UserContext';

interface CreativeLineagePanelProps {
  edition: MimiMintPublicEditionView;
  onAppearanceAdded?: (appearance: MimiMintAuthorizedAppearance) => void;
}

export const CreativeLineagePanel: React.FC<CreativeLineagePanelProps> = ({
  edition,
  onAppearanceAdded,
}) => {
  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'creator_orchid_studio';

  const [expanded, setExpanded] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [title, setTitle] = useState('');
  const [roleSummary, setRoleSummary] = useState('Art direction and interpretation');
  const [publicationPath, setPublicationPath] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [localAppearances, setLocalAppearances] = useState<MimiMintAuthorizedAppearance[]>(
    edition.characterIdentity?.authorizedAppearances || []
  );

  const ingredients = edition.compositionIngredients || [];
  const character = edition.characterIdentity;

  const handleRecordAppearance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const appearance = await recordMintAppearanceApi(
        edition.editionId,
        {
          title: title.trim(),
          interpreterHandle: profile?.handle || 'orchid_studio',
          interpreterDisplayName: profile?.displayName || 'Orchid Studio',
          roleSummary: roleSummary.trim() || 'Authorized appearance',
          publicationPath: publicationPath.trim().startsWith('/')
            ? publicationPath.trim()
            : undefined,
        },
        uid
      );
      setLocalAppearances((prev) => [appearance, ...prev]);
      onAppearanceAdded?.(appearance);
      setTitle('');
      setPublicationPath('');
      setShowAddForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not record appearance.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="border border-[#D8D3CA] bg-[#FAF8F5] text-[#141413]">
      <div className="flex items-center justify-between px-5 py-4 border-b border-[#D8D3CA]/80">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53]">
            Creative Lineage
          </p>
          <h3 className="font-serif italic text-xl leading-snug mt-0.5">
            Every creation has a history.
          </h3>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#524E48] hover:text-[#141413] cursor-pointer"
        >
          {expanded ? 'Hide' : 'Show'}
          {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {expanded && (
        <div className="p-5 space-y-5 text-sm">
          {/* Originator */}
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                Originator
              </p>
              <p className="font-serif text-lg mt-0.5">{edition.creatorCredit}</p>
              <p className="font-mono text-[11px] text-[#524E48]">@{edition.creatorHandle}</p>
            </div>
            {edition.assetUrn && (
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                  Persistent identity
                </p>
                <p className="font-mono text-[11px] mt-1 break-all text-[#141413]">
                  {edition.assetUrn}
                </p>
                {edition.provenanceSvgPath && (
                  <a
                    href={edition.provenanceSvgPath}
                    download={`${edition.slug}.svg`}
                    className="inline-flex items-center gap-1.5 mt-2 font-mono text-[10px] uppercase tracking-[0.12em] text-[#0D7A53] hover:underline"
                  >
                    <Download className="w-3 h-3" />
                    Download Provenance SVG
                  </a>
                )}
              </div>
            )}
          </div>

          {/* Character details */}
          {character && (
            <div className="border-t border-[#D8D3CA] pt-4 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                Character permissions
              </p>
              <p className="text-xs text-[#524E48]">
                {character.characterName}
                {character.canonicalTraits?.length
                  ? ` · Signature traits: ${character.canonicalTraits.join(', ')}`
                  : ''}
                {character.restrictedRepresentations?.length
                  ? ` · Notes: ${character.restrictedRepresentations.join(', ')}`
                  : ''}
              </p>
              <p className="font-mono text-[10px] text-[#524E48]">
                {character.adaptationPermissions.restyle ? 'Restyle allowed' : 'No restyle'} ·{' '}
                {character.adaptationPermissions.wardrobe ? 'Wardrobe changes' : 'Fixed wardrobe'} ·{' '}
                {character.adaptationPermissions.stories ? 'Stories allowed' : 'No stories'} ·{' '}
                {character.adaptationPermissions.commercialCampaigns
                  ? 'Commercial campaigns'
                  : 'Editorial only'}
              </p>
            </div>
          )}

          {/* Contributing Ingredients */}
          {ingredients.length > 0 && (
            <div className="border-t border-[#D8D3CA] pt-4 space-y-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                Contributing Mints
              </p>
              <ul className="divide-y divide-[#D8D3CA]/70">
                {ingredients.map((item) => (
                  <li key={`${item.assetUrn}-${item.role}`} className="py-2 flex flex-wrap justify-between gap-2 text-xs">
                    <span>
                      <strong className="font-serif text-sm font-normal">{item.editionLabel}</strong>{' '}
                      <span className="text-[#524E48]">· {item.role}</span>
                    </span>
                    <span className="font-mono text-[10px] text-[#524E48]">
                      @{item.creatorHandle} · {item.componentRevision}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Authorized Appearances */}
          <div className="border-t border-[#D8D3CA] pt-4 space-y-3">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48]">
                Authorized Appearances ({localAppearances.length})
              </p>
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#0D7A53] hover:underline cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                Log appearance
              </button>
            </div>

            {showAddForm && (
              <form onSubmit={handleRecordAppearance} className="border border-[#D8D3CA] bg-[#F7F4ED] p-3.5 space-y-2.5">
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Work title, e.g. Orchidelirium — Plate XVII"
                  className="w-full px-3 py-1.5 border border-[#D8D3CA] bg-[#FAF8F5] text-xs focus:border-[#0D7A53] focus:outline-none"
                />
                <div className="grid sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={roleSummary}
                    onChange={(e) => setRoleSummary(e.target.value)}
                    placeholder="Interpreter role"
                    className="w-full px-3 py-1.5 border border-[#D8D3CA] bg-[#FAF8F5] text-xs focus:border-[#0D7A53] focus:outline-none"
                  />
                  <input
                    type="text"
                    value={publicationPath}
                    onChange={(e) => setPublicationPath(e.target.value)}
                    placeholder="Optional path, e.g. /p/orchidelirium"
                    className="w-full px-3 py-1.5 border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-mono focus:border-[#0D7A53] focus:outline-none"
                  />
                </div>
                {error && <p className="text-[11px] text-[#9E2A2B]">{error}</p>}
                <button
                  type="submit"
                  disabled={saving}
                  className="px-3.5 py-1.5 bg-[#141413] text-[#F7F4ED] font-mono text-[10px] uppercase tracking-[0.12em] disabled:opacity-50"
                >
                  {saving ? 'Recording…' : 'Save appearance'}
                </button>
              </form>
            )}

            {localAppearances.length === 0 ? (
              <p className="font-serif italic text-xs text-[#524E48]">
                No authorized appearances logged yet.
              </p>
            ) : (
              <ul className="divide-y divide-[#D8D3CA]/70">
                {localAppearances.map((app) => (
                  <li key={app.appearanceId} className="py-2 flex flex-wrap justify-between gap-2 text-xs">
                    <div>
                      <p className="font-serif text-sm">{app.title}</p>
                      <p className="text-[#524E48]">
                        {app.interpreterDisplayName} (@{app.interpreterHandle}) · {app.roleSummary}
                      </p>
                    </div>
                    {app.publicationPath && (
                      <a
                        href={app.publicationPath}
                        className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#0D7A53] hover:underline self-center"
                      >
                        View
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <p className="border-t border-[#D8D3CA] pt-3 text-[11px] text-[#524E48] leading-relaxed">
            Embedded provenance records authorship and authorized lineage on Mimi. It does not
            alone establish legal ownership or infringement. No blockchain or token is required.
          </p>
        </div>
      )}
    </section>
  );
};
