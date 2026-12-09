import React, { useState } from 'react';
import { ZineMetadata } from '../types';
import { buildEditionManifestFromZine, buildZineSlug } from '../services/localArchive';
import {
  buildSanitizedZineJsonManifest,
  buildZineMarkdownExport,
  downloadA4MonographHtml,
  downloadVertical9x16DeckHtml,
  exportAllPlatesPngs,
  exportSinglePlatePng,
  exportZineAsPrintReadyPdf,
  exportZineSocialCarouselPack,
  triggerA4PdfPrint,
} from '../utils/exportUtils';
import {
  buildZineSocialShareSpec,
  openSocialShareCard9x16,
} from '../utils/socialShareCard9x16';
import { sanitizeZineProvenanceAndCitations } from '../utils/zineResearchIntelligence';
import { formatArchivalPageFooter, sanitizeEditorialCopy } from '../utils/zineReaderHelpers';
import {
  Printer,
  Download,
  Copy,
  Check,
  X,
  FileText,
  Image as ImageIcon,
  Layers,
  Smartphone,
  Share2,
  FolderArchive,
} from 'lucide-react';
import { ZineBundleExportModal } from './ZineBundleExportModal';

interface ZineExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  zine: ZineMetadata;
}

export const ZineExportModal: React.FC<ZineExportModalProps> = ({ isOpen, onClose, zine }) => {
  const [copiedMd, setCopiedMd] = useState(false);
  const [activeTab, setActiveTab] = useState<'print' | 'plates' | 'vertical' | 'json' | 'markdown'>('print');
  const [selectedPlateIdx, setSelectedPlateIdx] = useState(0);
  const [exportStatus, setExportStatus] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [showZipBundleModal, setShowZipBundleModal] = useState(false);

  if (!isOpen) return null;

  const canonicalSlug = buildZineSlug(zine.title, zine.id, zine.slug);
  const canonicalUrl = `https://www.mimi.you/z/${canonicalSlug}`;

  const safeContent = sanitizeZineProvenanceAndCitations(zine.content);
  const safeZine: ZineMetadata = { ...zine, content: safeContent };
  const manifest = buildEditionManifestFromZine(
    safeZine,
    safeZine.visibility || (safeZine.isPublic ? 'public' : 'unlisted')
  );

  const notify = (msg: string) => {
    setExportStatus(msg);
    setTimeout(() => setExportStatus(null), 2800);
  };

  const handleExportPrintPdf = async () => {
    setIsExporting(true);
    try {
      const outcome = await exportZineAsPrintReadyPdf({
        manifest,
        zine: safeZine,
      });
      notify(
        outcome.ok
          ? outcome.message
          : outcome.message || 'Unable to compile print-ready PDF right now.'
      );
    } finally {
      setIsExporting(false);
    }
  };

  const handlePrint = () => {
    triggerA4PdfPrint(manifest, safeZine);
    notify('Opened A4 Archival Monograph print dialog.');
  };

  const handleDownloadJson = () => {
    const publicationManifest = buildSanitizedZineJsonManifest(
      safeZine,
      canonicalUrl
    );

    const blob = new Blob([JSON.stringify(publicationManifest, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${zine.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-manifest.mimi.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const generateMarkdownTranscript = (): string =>
    buildZineMarkdownExport(safeZine, canonicalUrl);

  const handleCopyMarkdown = async () => {
    const md = generateMarkdownTranscript();
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2400);
    } catch {
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2400);
    }
  };

  return (
    <>
      {/* Interactive Modal (hidden during print) */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="export-modal-title"
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-md animate-in fade-in duration-200 print:hidden"
      >
        <div className="relative w-full max-w-2xl bg-[#FAF8F5] text-[#141414] rounded-3xl p-6 sm:p-9 shadow-2xl border border-black/10 space-y-6 animate-in zoom-in-95 duration-200 max-h-[92vh] overflow-y-auto">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Export Modal"
            className="absolute top-5 right-5 w-8 h-8 rounded-full border border-black/10 flex items-center justify-center text-zinc-500 hover:text-black hover:border-black/30 transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>

          {/* Header */}
          <div className="space-y-2 border-b border-black/10 pb-5">
            <div className="flex items-center gap-2 font-mono text-[9.5px] uppercase tracking-[0.2em] text-[#0D7A53] font-semibold">
              <FileText size={12} />
              <span>Archival Publication Export</span>
              <span className="text-zinc-400">·</span>
              <span className="text-zinc-500">PDF · Plates · Social Carousel</span>
            </div>

            <h2 id="export-modal-title" className="font-serif italic text-3xl sm:text-4xl text-[#141413]">
              {zine.title}
            </h2>

            <p className="text-xs font-sans text-zinc-600">
              Export readable print or 4:5 social PDFs, individual plate sheets, swipeable social carousels with captions, JSON manifests, or Markdown.
            </p>
          </div>

          {exportStatus && (
            <div className="p-3 rounded-xl border border-[#109E6C]/40 bg-[#E6F7F0] text-[#0D7A53] font-mono text-[10px] uppercase tracking-wider">
              {exportStatus}
            </div>
          )}

          {/* Mode Selector */}
          <div className="flex flex-wrap items-center gap-2 border-b border-black/10 pb-4">
            <button
              type="button"
              data-testid="export-modal-open-zip-btn"
              onClick={() => setShowZipBundleModal(true)}
              className="px-3.5 py-2 border border-[#109E6C] bg-[#E6F7F0] text-[#0D7A53] hover:bg-[#0D7A53] hover:text-white font-sans text-[10px] font-semibold uppercase tracking-[0.16em] transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <FolderArchive size={12} />
              <span>ZIP + Brand Kit</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('print')}
              className={`px-3.5 py-2 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.16em] transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'print'
                  ? 'bg-[#141413] text-white'
                  : 'bg-white border border-black/10 text-zinc-600 hover:text-black'
              }`}
            >
              <Printer size={12} />
              <span>PDF &amp; Print</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('plates')}
              className={`px-3.5 py-2 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.16em] transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'plates'
                  ? 'bg-[#141413] text-white'
                  : 'bg-white border border-black/10 text-zinc-600 hover:text-black'
              }`}
            >
              <Layers size={12} />
              <span>Plate-by-Plate</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('vertical')}
              className={`px-3.5 py-2 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.16em] transition-all flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                activeTab === 'vertical'
                  ? 'bg-[#141413] text-white'
                  : 'bg-white border border-black/10 text-zinc-600 hover:text-black'
              }`}
            >
              <Smartphone size={12} />
              <span>Social &amp; Carousel</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('json')}
              className={`px-3.5 py-2 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.16em] transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'json'
                  ? 'bg-[#141413] text-white'
                  : 'bg-white border border-black/10 text-zinc-600 hover:text-black'
              }`}
            >
              <Download size={12} />
              <span>Manifest</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('markdown')}
              className={`px-3.5 py-2 rounded-full font-sans text-[10px] font-semibold uppercase tracking-[0.16em] transition-all flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'markdown'
                  ? 'bg-[#141413] text-white'
                  : 'bg-white border border-black/10 text-zinc-600 hover:text-black'
              }`}
            >
              <Copy size={12} />
              <span>Markdown</span>
            </button>
          </div>

          {/* Tab Content */}
          {activeTab === 'print' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-white border border-black/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-zinc-500">
                    ARCHIVAL EDITORIAL MONOGRAPH SPEC
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-[#0D7A53] font-semibold">
                    A4 / LETTER · PORTRAIT OR LANDSCAPE
                  </span>
                </div>

                <ul className="text-xs font-sans text-zinc-700 space-y-1.5 list-disc list-inside">
                  <li>Choose Print Monograph (A4 / US Letter) or 4:5 Social Reader PDF for LinkedIn &amp; mobile</li>
                  <li>Pair Cormorant Garamond italic display titles with crisp upright Source Serif 4 body prose</li>
                  <li>Pick Editorial Paper, Warm Parchment, or Gallery Dark themes with generous margins</li>
                  <li>Intact Plate spreads keeping artwork images paired with headlines and commentary</li>
                </ul>

                <div className="space-y-2.5 pt-1">
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      data-testid="zine-modal-export-pdf-btn"
                      disabled={isExporting}
                      onClick={() => void handleExportPrintPdf()}
                      className="w-full py-3.5 rounded-2xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <FileText size={14} />
                      <span>{isExporting ? 'OPENING PDF...' : 'PRINT MONOGRAPH PDF'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="zine-modal-export-social-pdf-btn"
                      disabled={isExporting}
                      onClick={async () => {
                        setIsExporting(true);
                        try {
                          const outcome = await exportZineAsPrintReadyPdf({
                            manifest,
                            zine: safeZine,
                            layoutPreset: 'social-book',
                          });
                          notify(
                            outcome.ok
                              ? outcome.message
                              : outcome.message || 'Unable to open 4:5 Social Reader PDF.'
                          );
                        } finally {
                          setIsExporting(false);
                        }
                      }}
                      className="w-full py-3.5 rounded-2xl border border-[#109E6C] bg-[#E6F7F0] hover:bg-[#D5F2E6] text-[#0D7A53] font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 whitespace-nowrap"
                    >
                      <FileText size={14} />
                      <span>4:5 SOCIAL READER PDF</span>
                    </button>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={handlePrint}
                      className="w-full py-3 rounded-2xl bg-[#141413] hover:bg-black text-white font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Printer size={14} />
                      <span>OPEN PRINT DIALOG</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadA4MonographHtml(manifest, safeZine);
                        notify('Downloaded A4 Monograph print HTML.');
                      }}
                      className="w-full py-3 rounded-2xl border border-black/15 bg-[#FAF8F5] hover:border-black text-[#141413] font-sans text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-2 transition-all cursor-pointer whitespace-nowrap"
                    >
                      <Download size={14} />
                      <span>DOWNLOAD A4 (.HTML)</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'plates' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-white border border-black/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-500">
                    PLATE-BY-PLATE EXPORT (A4 / LETTER · PORTRAIT / LANDSCAPE)
                  </span>
                  <div className="flex gap-1 flex-wrap">
                    {manifest.plates.map((p, idx) => (
                      <button
                        key={p.plateCode || idx}
                        type="button"
                        onClick={() => setSelectedPlateIdx(idx)}
                        className={`px-2 py-0.5 rounded font-mono text-[9px] border cursor-pointer ${
                          selectedPlateIdx === idx
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-[#FAF8F5] text-zinc-600 border-black/10'
                        }`}
                      >
                        P{String(idx + 1).padStart(2, '0')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    data-testid="zine-modal-export-plate-png-btn"
                    disabled={isExporting}
                    onClick={async () => {
                      setIsExporting(true);
                      try {
                        const ok = await exportSinglePlatePng({
                          manifest,
                          zine: safeZine,
                          plateIndex: selectedPlateIdx,
                          format: 'plate-a4',
                        });
                        notify(
                          ok
                            ? `Opened PNG Export Setup for Plate ${String(selectedPlateIdx + 1).padStart(2, '0')} (choose size & orientation).`
                            : 'Unable to open Plate PNG Export Sheet.'
                        );
                      } finally {
                        setIsExporting(false);
                      }
                    }}
                    className="py-3 px-3 rounded-2xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <ImageIcon size={14} />
                    <span>{isExporting ? 'RENDERING...' : `PLATE ${String(selectedPlateIdx + 1).padStart(2, '0')} PNG`}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="zine-modal-share-plate-png-btn"
                    disabled={isExporting}
                    onClick={async () => {
                      setIsExporting(true);
                      try {
                        const ok = await exportSinglePlatePng({
                          manifest,
                          zine: safeZine,
                          plateIndex: selectedPlateIdx,
                          format: 'plate-a4',
                          preferSheet: true,
                        });
                        notify(
                          ok
                            ? `Opened PNG Distribution Sheet for Plate ${String(selectedPlateIdx + 1).padStart(2, '0')}.`
                            : 'Unable to open PNG Distribution Sheet.'
                        );
                      } finally {
                        setIsExporting(false);
                      }
                    }}
                    className="py-3 px-3 rounded-2xl border border-[#109E6C]/40 bg-[#E6F7F0] hover:bg-[#D5F2E6] text-[#0D7A53] font-sans text-[10px] font-semibold uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Share2 size={13} />
                    <span>SHARE / PWA SAVE</span>
                  </button>

                  <button
                    type="button"
                    data-testid="zine-modal-export-all-plates-png-btn"
                    disabled={isExporting}
                    onClick={async () => {
                      setIsExporting(true);
                      try {
                        const count = await exportAllPlatesPngs({
                          manifest,
                          zine: safeZine,
                          format: 'plate-a4',
                        });
                        notify(
                          count > 0
                            ? `Compiled ${count} Plate PNGs in Distribution Sheet (Share All or Save).`
                            : 'No Plate PNGs could be rendered.'
                        );
                      } finally {
                        setIsExporting(false);
                      }
                    }}
                    className="py-3 px-3 rounded-2xl bg-[#141413] hover:bg-black text-white font-sans text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                  >
                    <Layers size={14} />
                    <span>ALL {manifest.plates.length} PLATES PNGs</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'vertical' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-white border border-black/10 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-zinc-500">
                    SOCIAL CAROUSEL &amp; STORY STUDIO (4:5 · 9:16 · 1:1 · 16:9)
                  </span>
                  <div className="flex gap-1 flex-wrap">
                    {manifest.plates.map((p, idx) => (
                      <button
                        key={p.plateCode || idx}
                        type="button"
                        onClick={() => setSelectedPlateIdx(idx)}
                        className={`px-2 py-0.5 rounded font-mono text-[9px] border cursor-pointer ${
                          selectedPlateIdx === idx
                            ? 'bg-[#141413] text-white border-[#141413]'
                            : 'bg-[#FAF8F5] text-zinc-600 border-black/10'
                        }`}
                      >
                        P{String(idx + 1).padStart(2, '0')}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Primary Carousel & Cover Post Actions */}
                <div className="grid sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid="zine-modal-export-carousel-pack-btn"
                    onClick={() => {
                      void exportZineSocialCarouselPack({
                        zine: safeZine,
                        manifest,
                        socialAspect: '4:5',
                        theme: 'alabaster',
                      });
                      notify('Opened Social Carousel Pack Studio (4:5 / 9:16 · 4 Themes).');
                    }}
                    className="sm:col-span-2 py-3 px-3 rounded-2xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <Layers size={13} />
                    <span>EXPORT FULL SOCIAL CAROUSEL PACK (COVER + PLATES + PROVOCATION)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      openSocialShareCard9x16(buildZineSocialShareSpec(safeZine, manifest), {
                        initialAspect: '4:5',
                      });
                      notify('Opened Cover Post Card Studio.');
                    }}
                    className="py-3 px-3 rounded-2xl bg-[#141413] hover:bg-black text-white font-sans text-[10px] font-semibold uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <ImageIcon size={13} />
                    <span>COVER POST CARD (4:5 / 9:16)</span>
                  </button>

                  <button
                    type="button"
                    data-testid="zine-modal-export-9x16-png-btn"
                    disabled={isExporting}
                    onClick={async () => {
                      setIsExporting(true);
                      try {
                        const ok = await exportSinglePlatePng({
                          manifest,
                          zine: safeZine,
                          plateIndex: selectedPlateIdx,
                          format: '9:16',
                        });
                        notify(
                          ok
                            ? `Opened Social Card Studio for Plate ${String(selectedPlateIdx + 1).padStart(2, '0')}.`
                            : 'Unable to render social PNG right now.'
                        );
                      } finally {
                        setIsExporting(false);
                      }
                    }}
                    className="py-3 px-3 rounded-2xl border border-[#109E6C]/40 bg-[#E6F7F0] hover:bg-[#D5F2E6] text-[#0D7A53] font-sans text-[10px] font-semibold uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Smartphone size={13} />
                    <span>{isExporting ? 'RENDERING...' : `PLATE ${String(selectedPlateIdx + 1).padStart(2, '0')} SOCIAL PNG`}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="zine-modal-share-9x16-png-btn"
                    disabled={isExporting}
                    onClick={async () => {
                      setIsExporting(true);
                      try {
                        const ok = await exportSinglePlatePng({
                          manifest,
                          zine: safeZine,
                          plateIndex: selectedPlateIdx,
                          format: '9:16',
                          preferSheet: true,
                        });
                        notify(
                          ok
                            ? `Opened Social PNG Studio for Plate ${String(selectedPlateIdx + 1).padStart(2, '0')}.`
                            : 'Unable to open Social PNG Studio.'
                        );
                      } finally {
                        setIsExporting(false);
                      }
                    }}
                    className="py-3 px-3 rounded-2xl border border-black/15 bg-[#FAF8F5] hover:border-black text-[#141413] font-sans text-[10px] font-semibold uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Share2 size={13} />
                    <span>SHARE / SAVE CARD</span>
                  </button>

                  <button
                    type="button"
                    data-testid="zine-modal-export-all-9x16-png-btn"
                    disabled={isExporting}
                    onClick={async () => {
                      setIsExporting(true);
                      try {
                        const count = await exportAllPlatesPngs({
                          manifest,
                          zine: safeZine,
                          format: '9:16',
                        });
                        notify(
                          count > 0
                            ? `Opened Social Pack Studio for ${count} plates.`
                            : 'No Social PNGs could be rendered.'
                        );
                      } finally {
                        setIsExporting(false);
                      }
                    }}
                    className="py-3 px-3 rounded-2xl border border-black/15 bg-[#FAF8F5] hover:border-black text-[#141413] font-sans text-[10px] font-semibold uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                  >
                    <Download size={13} />
                    <span>ALL {manifest.plates.length} SOCIAL PLATES</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      downloadVertical9x16DeckHtml(manifest, safeZine);
                      notify('Downloaded 9:16 Story Deck HTML.');
                    }}
                    className="sm:col-span-2 py-2.5 px-3 rounded-2xl border border-black/10 bg-[#FAF8F5] hover:border-black text-zinc-700 font-sans text-[10px] font-semibold uppercase tracking-[0.15em] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    <FileText size={13} />
                    <span>DOWNLOAD 9:16 STORY DECK (.HTML)</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'json' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-white border border-black/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-zinc-500">
                    PUBLICATION MANIFEST
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                    SCHEMA V1.0
                  </span>
                </div>

                <p className="text-xs font-sans text-zinc-700 leading-relaxed">
                  Export the complete machine-readable manifest including all plate metadata, image prompts, visual parameters, grounding links, and revision history checkpoints.
                </p>

                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="w-full py-3.5 rounded-2xl bg-[#141413] hover:bg-black text-white font-sans text-[10px] font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 transition-all shadow-sm"
                >
                  <Download size={14} />
                  <span>DOWNLOAD .MIMI.JSON MANIFEST</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'markdown' && (
            <div className="space-y-4">
              <div className="p-5 rounded-2xl bg-white border border-black/10 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[9px] uppercase tracking-[0.24em] text-zinc-500">
                    EDITORIAL TRANSCRIPT
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-500">
                    MARKDOWN FORMAT
                  </span>
                </div>

                <pre className="max-h-48 overflow-y-auto p-3 rounded-xl bg-[#F4F0E8] font-mono text-[10px] text-zinc-800 leading-relaxed whitespace-pre-wrap select-all">
                  {generateMarkdownTranscript()}
                </pre>

                <button
                  type="button"
                  onClick={handleCopyMarkdown}
                  className="w-full py-3.5 rounded-2xl bg-[#141413] hover:bg-black text-white font-sans text-[10px] font-semibold uppercase tracking-[0.22em] flex items-center justify-center gap-2 transition-all shadow-sm"
                >
                  {copiedMd ? <Check size={14} className="text-[#109E6C]" /> : <Copy size={14} />}
                  <span>{copiedMd ? 'TRANSCRIPT COPIED TO CLIPBOARD' : 'COPY EDITORIAL TRANSCRIPT'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Dedicated Print Sheet: rendered only when window.print() is active */}
      <div className="hidden print:block print:w-full print:m-0 print:p-0 bg-white text-[#141413]">
        <style>{`
          @page {
            size: A4 portrait;
            margin: 18mm;
          }
          @media print {
            body {
              background: #FFFFFF !important;
              color: #141413 !important;
            }
          }
        `}</style>

        {/* Print Cover */}
        <div className="min-h-[90vh] flex flex-col justify-between border-b border-[#D8D3CA] pb-12 mb-12 print-page-break">
          <div className="space-y-4">
            <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-zinc-600 block">
              MIMI::YOU // ARCHIVAL MONOGRAPH // REV {zine.revisionNumber || 1}
            </span>
            <h1 className="font-serif italic text-6xl uppercase tracking-tight leading-none text-[#141413]">
              {sanitizeEditorialCopy(zine.title)}
            </h1>
            <p className="font-serif italic text-2xl text-zinc-700 pt-4 leading-relaxed max-w-2xl">
              “{sanitizeEditorialCopy(zine.content.oracular_mirror)}”
            </p>
          </div>

          <div className="grid grid-cols-3 gap-6 pt-8 border-t border-zinc-300 font-mono text-xs text-zinc-700">
            <div>
              <span className="block uppercase tracking-wider text-[10px] text-zinc-500">AUTHOR</span>
              <span>@{zine.userHandle}</span>
            </div>
            <div>
              <span className="block uppercase tracking-wider text-[10px] text-zinc-500">DATE</span>
              <span>{new Date(zine.timestamp).toLocaleDateString()}</span>
            </div>
            <div>
              <span className="block uppercase tracking-wider text-[10px] text-zinc-500">REGISTER</span>
              <span>{zine.tone.toUpperCase()}</span>
            </div>
          </div>
        </div>

        {/* Expanded Reflection */}
        <div className="py-8 border-b border-zinc-300 space-y-4 mb-8 print-page-break">
          <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-zinc-500 block">
            ORACULAR JUDGMENT &amp; POETIC INTERPRETATION
          </span>
          <p className="font-serif italic text-2xl leading-relaxed text-[#141413]">
            {sanitizeEditorialCopy(zine.content.expanded_reflection)}
          </p>
        </div>

        {/* Spreads */}
        {zine.content.pages.map((p, idx) => (
          <div key={idx} className="py-10 border-b border-zinc-300 space-y-6 break-inside-avoid mb-8 print-page-break">
            <div className="mb-6">
              <span className="font-mono text-[10px] uppercase tracking-widest text-zinc-500 block mb-2">
                PLATE_{String(idx + 1).padStart(2, '0')} // ARCHIVE SPREAD
              </span>
              <h3 className="font-serif italic text-3xl text-[#141413]">
                {sanitizeEditorialCopy(p.headline || `Untitled Plate ${idx + 1}`)}
              </h3>
            </div>

            {p.originalMediaUrl && (
              <img
                src={p.originalMediaUrl}
                alt={p.headline || 'Plate visual'}
                className="w-full max-h-[520px] object-cover border border-zinc-200"
              />
            )}

            {p.bodyCopy && (
              <p className="font-serif text-xl leading-relaxed text-zinc-800 pl-6 border-l border-zinc-300">
                {sanitizeEditorialCopy(p.bodyCopy)}
              </p>
            )}
          </div>
        ))}

        {/* Semiotic Touchpoints Print Section (Vertical Stack) */}
        {zine.content.semioticTouchpoints && (
          <div className="py-10 border-b border-zinc-300 space-y-6 break-inside-avoid mb-8 print-page-break">
            <span className="font-mono text-[10px] uppercase tracking-[0.26em] text-zinc-500 block">
              {zine.content.semioticTouchpoints.numberCode}
            </span>
            <h3 className="font-serif italic text-3xl text-[#141413]">
              {zine.content.semioticTouchpoints.subtitle}
            </h3>

            <div className="space-y-4 pt-2">
              <div className="p-5 border border-amber-200 bg-[#FEF9E7] space-y-1.5">
                <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-600">01 // OBJECT OF INTEREST — THE EDIT / WARDROBE</span>
                <h4 className="font-serif italic text-xl">{sanitizeEditorialCopy(zine.content.semioticTouchpoints.object.title)}</h4>
                <p className="text-sm text-zinc-700">{sanitizeEditorialCopy(zine.content.semioticTouchpoints.object.description)}</p>
              </div>

              <div className="p-5 border border-rose-200 bg-[#FDF2F4] space-y-1.5">
                <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-600">02 // LEXICON ADDITION</span>
                <h4 className="font-serif italic text-xl">{sanitizeEditorialCopy(zine.content.semioticTouchpoints.lexicon.term)}</h4>
                <p className="text-sm text-zinc-700">{sanitizeEditorialCopy(zine.content.semioticTouchpoints.lexicon.definition)}</p>
              </div>

              <div className="p-5 border border-zinc-200 bg-white space-y-1.5">
                <span className="font-mono text-[9px] uppercase tracking-wider text-zinc-600">03 // RELATIVE INQUIRY</span>
                <h4 className="font-serif italic text-xl">{sanitizeEditorialCopy(zine.content.semioticTouchpoints.inquiry.fieldOrTopic)}</h4>
                <p className="text-sm text-zinc-700">{sanitizeEditorialCopy(zine.content.semioticTouchpoints.inquiry.guidingQuestion)}</p>
              </div>
            </div>
          </div>
        )}

        {/* Print Footer */}
        <div className="pt-8 border-t border-zinc-300 text-center font-mono text-[8pt] uppercase tracking-[0.14em] text-zinc-600">
          {formatArchivalPageFooter(
            {
              handle: zine.userHandle || 'curator',
              issueId: manifest.provenanceCode || zine.id,
              shortUrl: `mimi.you/z/${canonicalSlug}`,
            },
            1,
            1
          )}
        </div>
      </div>

      <ZineBundleExportModal
        isOpen={showZipBundleModal}
        onClose={() => setShowZipBundleModal(false)}
        zine={safeZine}
        presentation={safeZine.editorialPresentation || safeZine.content?.editorialPresentation}
        canonicalUrl={canonicalUrl}
      />
    </>
  );
};
