import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  FileJson,
  ShieldCheck,
  AlertTriangle,
} from 'lucide-react';
import type {
  PublicationEditionManifest,
  SovereignPresentationProfile,
  ZineMetadata,
} from '../types';
import {
  buildSovereignManuscriptPackage,
  reconstructSovereignManuscript,
} from '../utils/sovereignManuscript';
import { getUnratifiedLexicon } from '../utils/unratifiedLexicon';

interface SovereignManuscriptPanelProps {
  zine: ZineMetadata;
  manifest: PublicationEditionManifest;
  onExported?: (editionId: string) => void;
}

type InspectableFile =
  | 'manifest.jsonld'
  | 'manuscript.json'
  | 'presentation.json'
  | 'provenance.json'
  | 'assets';

const PROFILE_LABELS: Record<SovereignPresentationProfile, string> = {
  archival_folio: 'Archival Folio',
  stark_monograph: 'Stark Monograph',
  plaintext_reader: 'Plaintext Reader',
};

export const SovereignManuscriptPanel: React.FC<SovereignManuscriptPanelProps> = ({
  zine,
  manifest,
  onExported,
}) => {
  const [profile, setProfile] = useState<SovereignPresentationProfile>('archival_folio');
  const [includeEmbeddedDataAssets, setIncludeEmbeddedDataAssets] = useState(true);
  const [activeFile, setActiveFile] = useState<InspectableFile>('manifest.jsonld');
  const [previewProfile, setPreviewProfile] =
    useState<SovereignPresentationProfile>('stark_monograph');
  const [showReconstructor, setShowReconstructor] = useState(false);
  const [copied, setCopied] = useState(false);

  const adoptedLexicon = useMemo(
    () => getUnratifiedLexicon(zine.userId || 'ghost_user'),
    [zine.userId]
  );

  const pkg = useMemo(
    () =>
      buildSovereignManuscriptPackage({
        zine,
        manifest,
        presentationProfile: profile,
        adoptedLexicon,
        includeEmbeddedDataAssets,
      }),
    [zine, manifest, profile, adoptedLexicon, includeEmbeddedDataAssets]
  );

  const serializedPackage = useMemo(() => JSON.stringify(pkg, null, 2), [pkg]);

  const reconstructed = useMemo(
    () => reconstructSovereignManuscript(serializedPackage, previewProfile),
    [serializedPackage, previewProfile]
  );

  const inspectedContent = useMemo(
    () => JSON.stringify(pkg.files[activeFile], null, 2),
    [pkg, activeFile]
  );

  const handleDownload = () => {
    const blob = new Blob([serializedPackage], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mimi_sovereign_manuscript_${pkg.editionIdentity.slug}.sovereign.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    onExported?.(pkg.editionIdentity.editionId);
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(serializedPackage).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div data-testid="sovereign-manuscript-panel" className="space-y-5">
      {/* Header & Privacy Boundary Guarantee */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-nous-border/70 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-nous-subtle tabular-nums">
            <span>Portable Publication Package</span>
            <span aria-hidden="true">·</span>
            <span>Edition {pkg.editionIdentity.provenanceCode}</span>
            <span aria-hidden="true">·</span>
            <span>{pkg.files['manuscript.json'].plates.length} Plates</span>
          </div>
          <h4 className="font-serif italic text-2xl text-nous-text">
            The Sovereign Manuscript
          </h4>
          <p className="text-xs text-nous-subtle leading-relaxed max-w-xl">
            Export an inspectable, creator-owned publication package separating semantic identity, editable prose, presentation profile, provenance, and asset disclosure—recoverable outside Mimi.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 text-xs font-mono">
          {pkg.privacyAudit.passed ? (
            <span className="flex items-center gap-1.5 text-[#0D7A53] dark:text-emerald-300 font-semibold">
              <ShieldCheck size={14} />
              <span>Privacy Audit Passed · {pkg.privacyAudit.excludedCount} Withheld</span>
            </span>
          ) : (
            <span className="flex items-center gap-1.5 text-red-600 dark:text-red-400 font-semibold">
              <AlertTriangle size={14} />
              <span>{pkg.privacyAudit.violations.length} Redaction Warnings</span>
            </span>
          )}
        </div>
      </div>

      {/* Presentation Profile & Asset Inclusion Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <span className="block font-mono text-[10px] text-nous-subtle">
            Default Presentation Profile
          </span>
          <div className="flex items-center gap-1 p-1 rounded-xl border border-nous-border bg-nous-base">
            {(Object.keys(PROFILE_LABELS) as SovereignPresentationProfile[]).map((pKey) => (
              <button
                key={pKey}
                type="button"
                onClick={() => setProfile(pKey)}
                className={`flex-1 px-2.5 py-1.5 rounded-lg font-mono text-[10px] whitespace-nowrap transition-colors cursor-pointer ${
                  profile === pKey
                    ? 'bg-[#109E6C] text-white font-semibold'
                    : 'text-nous-subtle hover:text-nous-text'
                }`}
              >
                {PROFILE_LABELS[pKey]}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5 flex flex-col justify-between">
          <span className="block font-mono text-[10px] text-nous-subtle">
            Asset Disclosure Summary
          </span>
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-[11px] font-mono tabular-nums">
            <span className="text-nous-text">
              {pkg.files.assets.included.length} Included ·{' '}
              {pkg.files.assets.externalDependencies.length} External ·{' '}
              {pkg.files.assets.excludedPrivateMaterial.length} Private Excluded
            </span>
            <label className="flex items-center gap-1.5 cursor-pointer text-[10px] text-nous-subtle">
              <input
                type="checkbox"
                checked={includeEmbeddedDataAssets}
                onChange={(e) => setIncludeEmbeddedDataAssets(e.target.checked)}
                className="accent-[#109E6C]"
              />
              <span>Embed data URIs</span>
            </label>
          </div>
        </div>
      </div>

      {/* Package File Inspector Tabs */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar p-1 rounded-xl border border-nous-border bg-nous-base">
          {(
            [
              'manifest.jsonld',
              'manuscript.json',
              'presentation.json',
              'provenance.json',
              'assets',
            ] as InspectableFile[]
          ).map((fileKey) => (
            <button
              key={fileKey}
              type="button"
              onClick={() => setActiveFile(fileKey)}
              className={`px-3 py-1.5 rounded-lg font-mono text-[10px] whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeFile === fileKey
                  ? 'bg-nous-text text-nous-base font-semibold'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              {fileKey === 'assets' ? 'assets/manifest' : fileKey}
            </button>
          ))}
        </div>

        <pre className="max-h-56 overflow-auto p-3.5 rounded-xl border border-nous-border bg-nous-base font-mono text-[10.5px] text-nous-text leading-relaxed">
          {inspectedContent}
        </pre>
      </div>

      {/* Independent Round-Trip Reconstructor Verification */}
      <div className="rounded-xl border border-nous-border bg-nous-base p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-300 font-semibold block">
              Presentation-Independent Reconstructor
            </span>
            <p className="text-xs text-nous-subtle">
              Verify round-trip recovery under an alternate layout profile without regenerating text.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowReconstructor((v) => !v)}
            className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface hover:border-[#109E6C] font-mono text-[10px] text-nous-text flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Eye size={12} />
            <span>{showReconstructor ? 'Hide Reconstructor' : 'Test Reconstruction'}</span>
          </button>
        </div>

        {showReconstructor && reconstructed.ok && (
          <div className="pt-3 border-t border-nous-border/70 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] text-nous-subtle">Apply Profile:</span>
                {(Object.keys(PROFILE_LABELS) as SovereignPresentationProfile[]).map((pKey) => (
                  <button
                    key={pKey}
                    type="button"
                    onClick={() => setPreviewProfile(pKey)}
                    className={`px-2.5 py-1 rounded-md font-mono text-[9.5px] cursor-pointer ${
                      previewProfile === pKey
                        ? 'bg-[#109E6C] text-white font-semibold'
                        : 'border border-nous-border text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {PROFILE_LABELS[pKey]}
                  </button>
                ))}
              </div>
              <span className="font-mono text-[10px] text-nous-subtle tabular-nums">
                Identity preserved: {reconstructed.editionId}
              </span>
            </div>

            <div
              className={`p-4 rounded-xl border border-nous-border space-y-2 ${
                previewProfile === 'stark_monograph'
                  ? 'bg-white text-neutral-950 font-sans'
                  : previewProfile === 'plaintext_reader'
                  ? 'bg-stone-50 text-stone-900 font-mono text-xs'
                  : 'bg-[#FAF8F5] text-[#141413] font-serif'
              }`}
            >
              <div className="text-[10px] font-mono opacity-60">
                {reconstructed.provenanceCode} · {reconstructed.plateCount} Plates ·{' '}
                {PROFILE_LABELS[reconstructed.appliedProfile]}
              </div>
              <h5 className="text-xl italic font-medium">{reconstructed.title}</h5>
              {reconstructed.plates.slice(0, 2).map((pl) => (
                <div key={pl.plateCode} className="pt-2 border-t border-black/10 space-y-1">
                  <div className="text-xs font-semibold">
                    {pl.plateCode} — {pl.headline}
                  </div>
                  <p className="text-xs opacity-80 leading-relaxed line-clamp-2">
                    {pl.bodyCopy}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Primary Download & Copy Actions */}
      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          data-testid="download-sovereign-manuscript-btn"
          onClick={handleDownload}
          className="flex-1 min-w-[220px] py-2.5 px-4 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[11px] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Download size={14} />
          <span>Download Sovereign Manuscript (.sovereign.json)</span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          className="py-2.5 px-4 rounded-xl border border-nous-border bg-nous-base hover:border-nous-text font-mono text-[11px] text-nous-text flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          {copied ? <Check size={14} className="text-[#109E6C]" /> : <Copy size={14} />}
          <span>{copied ? 'Copied' : 'Copy Package'}</span>
        </button>
      </div>
    </div>
  );
};
