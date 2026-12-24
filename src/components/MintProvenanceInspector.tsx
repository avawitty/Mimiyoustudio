import React, { useRef, useState } from 'react';
import { Check, ExternalLink, FileSearch, Search, Upload, AlertTriangle } from 'lucide-react';
import {
  extractSlugFromUrnOrInput,
  parseSvgProvenanceManifest,
  type ParsedMintProvenanceManifest,
} from '../utils/mintProvenanceParser';
import { fetchMintLineageApi } from '../services/mimiMintClient';

export const MintProvenanceInspector: React.FC = () => {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [urnInput, setUrnInput] = useState('');
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ParsedMintProvenanceManifest | null>(null);
  const [remoteLineage, setRemoteLineage] = useState<Awaited<
    ReturnType<typeof fetchMintLineageApi>
  > | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookingUp, setLookingUp] = useState(false);

  const inspectFile = (file: File | null) => {
    if (!file) return;
    setLookupError(null);
    setRemoteLineage(null);
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = parseSvgProvenanceManifest(text);
      setParsed(result);
      const slug = result.editionSlug || extractSlugFromUrnOrInput(result.assetUrn || '');
      if (result.valid && slug) {
        void fetchMintLineageApi(slug)
          .then((lin) => setRemoteLineage(lin))
          .catch(() => {
            // File may be valid offline or from a different instance
          });
      }
    };
    reader.readAsText(file);
  };

  const handleUrnLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const slug = extractSlugFromUrnOrInput(urnInput);
    if (!slug) return;
    setLookingUp(true);
    setLookupError(null);
    setParsed(null);
    setFileName(null);
    try {
      const lin = await fetchMintLineageApi(slug);
      setRemoteLineage(lin);
    } catch (err) {
      setRemoteLineage(null);
      setLookupError(
        err instanceof Error
          ? err.message
          : 'No published Mint matched that URN or edition slug.'
      );
    } finally {
      setLookingUp(false);
    }
  };

  return (
    <section
      data-testid="mint-provenance-inspector"
      className="border border-nous-border bg-[#FAF8F5] dark:bg-[#18181B] text-[#141413] dark:text-[#F5F5F7] p-6 space-y-5"
    >
      <div className="space-y-1">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-300">
          Verify a Mint
        </p>
        <h3 className="font-serif italic text-2xl leading-snug">
          Inspect embedded provenance or look up an edition URN.
        </h3>
        <p className="font-serif text-sm text-[#524E48] dark:text-stone-300">
          Drop an exported SVG to read its embedded Mimi manifest locally — nothing is uploaded —
          or paste a persistent <span className="font-mono text-xs">mimi:</span> URN to check its
          authorized lineage.
        </p>
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        {/* Drop / Upload SVG */}
        <div
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            inspectFile(e.dataTransfer.files?.[0] || null);
          }}
          className="border border-dashed border-[#D8D3CA] dark:border-white/20 bg-white/70 dark:bg-black/20 p-5 flex flex-col items-center justify-center text-center gap-2.5"
        >
          <FileSearch size={20} className="text-[#0D7A53]" />
          <p className="text-xs text-[#524E48] dark:text-stone-300">
            {fileName ? `Inspected: ${fileName}` : 'Drop a Mimi SVG file here'}
          </p>
          <input
            ref={fileRef}
            type="file"
            accept=".svg,image/svg+xml"
            className="hidden"
            onChange={(e) => inspectFile(e.target.files?.[0] || null)}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 border border-[#141413] dark:border-white/40 font-mono text-[10px] uppercase tracking-[0.12em] hover:bg-[#141413] hover:text-[#F7F4ED] transition-colors cursor-pointer"
          >
            <Upload size={11} />
            Choose SVG
          </button>
        </div>

        {/* Lookup by URN / slug */}
        <form
          onSubmit={handleUrnLookup}
          className="border border-[#D8D3CA] dark:border-white/15 bg-white/70 dark:bg-black/20 p-5 flex flex-col justify-between gap-3"
        >
          <label className="block space-y-1.5">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#524E48] dark:text-stone-400">
              Lookup by asset URN or slug
            </span>
            <input
              type="text"
              value={urnInput}
              onChange={(e) => setUrnInput(e.target.value)}
              placeholder="mimi:object:orchid-cameo-001"
              className="w-full px-3 py-2 border border-[#D8D3CA] dark:border-white/20 bg-white dark:bg-black/30 font-mono text-xs focus:border-[#0D7A53] focus:outline-none"
            />
          </label>
          <button
            type="submit"
            disabled={lookingUp || !urnInput.trim()}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#141413] dark:bg-white text-[#F7F4ED] dark:text-[#141413] font-mono text-[10px] uppercase tracking-[0.12em] disabled:opacity-40 cursor-pointer"
          >
            <Search size={11} />
            {lookingUp ? 'Checking…' : 'Check Lineage'}
          </button>
        </form>
      </div>

      {lookupError && (
        <div className="p-3 border border-[#9E2A2B]/40 bg-[#FAF0F0] text-[#9E2A2B] text-xs flex items-center gap-2">
          <AlertTriangle size={14} />
          <span>{lookupError}</span>
        </div>
      )}

      {parsed && !parsed.valid && (
        <div className="p-4 border border-[#9E6B24]/40 bg-[#FDF7EC] text-[#7A4F10] text-xs flex items-start gap-2">
          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
          <span>{parsed.error || 'No valid Mimi provenance manifest found.'}</span>
        </div>
      )}

      {parsed?.valid && (
        <div className="border border-[#0D7A53]/40 bg-white dark:bg-black/25 p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 text-[#0D7A53] font-mono text-[10px] uppercase tracking-[0.14em]">
            <Check size={13} />
            <span>Embedded Mimi provenance found</span>
          </div>
          <dl className="grid sm:grid-cols-2 gap-x-6 gap-y-2">
            {parsed.editionLabel && (
              <div>
                <dt className="text-[#6E6A63]">Edition</dt>
                <dd className="font-serif text-base">{parsed.editionLabel}</dd>
              </div>
            )}
            {(parsed.creatorCredit || parsed.creatorHandle) && (
              <div>
                <dt className="text-[#6E6A63]">Originator</dt>
                <dd>
                  {parsed.creatorCredit || parsed.creatorHandle}{' '}
                  {parsed.creatorHandle && (
                    <span className="font-mono text-[#6E6A63]">@{parsed.creatorHandle}</span>
                  )}
                </dd>
              </div>
            )}
            {parsed.assetUrn && (
              <div className="sm:col-span-2">
                <dt className="text-[#6E6A63]">Persistent URN</dt>
                <dd className="font-mono break-all">{parsed.assetUrn}</dd>
              </div>
            )}
            {parsed.c2paAssertion?.label && (
              <div>
                <dt className="text-[#6E6A63]">Assertion</dt>
                <dd className="font-mono">
                  {parsed.c2paAssertion.label}
                  {parsed.c2paAssertion.relationship
                    ? ` · ${parsed.c2paAssertion.relationship}`
                    : ''}
                </dd>
              </div>
            )}
            {parsed.licenseType && (
              <div>
                <dt className="text-[#6E6A63]">License</dt>
                <dd className="font-mono">{parsed.licenseType}</dd>
              </div>
            )}
          </dl>
        </div>
      )}

      {remoteLineage && (
        <div className="border border-[#D8D3CA] dark:border-white/15 bg-white dark:bg-black/25 p-5 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#0D7A53]">
              Live Registry Match · {remoteLineage.mintKind || 'object'}
            </span>
            <a
              href={`/editions/${encodeURIComponent(remoteLineage.slug)}`}
              className="inline-flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.12em] text-[#0D7A53] hover:underline"
            >
              Open Edition <ExternalLink size={10} />
            </a>
          </div>
          <p className="font-serif text-base">
            {remoteLineage.creatorCredit}{' '}
            <span className="font-mono text-xs text-[#6E6A63]">@{remoteLineage.creatorHandle}</span>
          </p>
          {remoteLineage.assetUrn && (
            <p className="font-mono text-[11px] text-[#524E48] break-all">
              {remoteLineage.assetUrn}
            </p>
          )}
          {remoteLineage.characterIdentity && (
            <p className="text-[#524E48]">
              Character appearances logged:{' '}
              {remoteLineage.characterIdentity.authorizedAppearances?.length ?? 0}
            </p>
          )}
        </div>
      )}

      <p className="text-[11px] text-[#6E6A63] leading-relaxed border-t border-[#D8D3CA]/70 pt-3">
        Embedded provenance records authorship and authorized lineage on Mimi. It does not alone
        establish legal ownership or infringement.
      </p>
    </section>
  );
};
