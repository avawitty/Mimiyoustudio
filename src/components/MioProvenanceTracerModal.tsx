import React, { useState, useEffect } from 'react';
import { X, GitBranch, Shield, ArrowRight, Download, FileJson, CheckCircle2, Lock } from 'lucide-react';
import { ProvenanceGraph, ExportResult } from '../types/mimiIntelligence';
import { mimiIntelligenceService } from '../services/mimiIntelligenceService';

interface MioProvenanceTracerModalProps {
  isOpen: boolean;
  onClose: () => void;
  artifactId: string;
}

export const MioProvenanceTracerModal: React.FC<MioProvenanceTracerModalProps> = ({
  isOpen,
  onClose,
  artifactId,
}) => {
  const [graph, setGraph] = useState<ProvenanceGraph | null>(null);
  const [exportResult, setExportResult] = useState<ExportResult | null>(null);

  useEffect(() => {
    if (isOpen && artifactId) {
      mimiIntelligenceService.trace(artifactId).then((g) => setGraph(g));
    }
  }, [isOpen, artifactId]);

  if (!isOpen) return null;

  const handleExport = async () => {
    if (!graph) return;
    const objectIds = graph.nodes.map((n) => n.id);
    const result = await mimiIntelligenceService.export(objectIds, 'json');
    setExportResult(result);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="MIO Provenance Lineage Tracer"
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 animate-in fade-in duration-200"
    >
      <div className="w-full max-w-2xl bg-white dark:bg-[#121110] paper-card rounded-3xl border border-nous-border shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-4 sm:p-5 border-b border-nous-border bg-[#FAF8F5] dark:bg-stone-900/80 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white dark:bg-stone-800 border border-nous-border text-[#109E6C]">
              <GitBranch size={20} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-nous-text">
                  Provenance Ledger & DAG Tracer
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-[#109E6C]/15 border border-[#109E6C]/30 text-[#0D7A53] dark:text-emerald-300 font-mono text-[8.5px] uppercase font-bold">
                  VERIFIED
                </span>
              </div>
              <p className="font-mono text-[9.5px] text-nous-subtle mt-0.5">
                Target Artifact: <code className="text-nous-text">{artifactId}</code>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close provenance modal"
            className="w-8 h-8 rounded-full border border-nous-border bg-white dark:bg-stone-800 flex items-center justify-center text-nous-subtle hover:text-nous-text hover:border-[#109E6C] transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5 font-mono text-xs max-h-[70vh]">
          {/* DAG Nodes Trace */}
          {graph && (
            <div className="space-y-4">
              <span className="text-[10px] font-bold uppercase tracking-wider text-nous-subtle block">
                Derived Lineage & Transformation Chain
              </span>

              <div className="space-y-3 relative before:absolute before:left-4 before:top-4 before:bottom-4 before:w-0.5 before:bg-nous-border">
                {graph.nodes.map((node, idx) => (
                  <div key={node.id} className="relative flex items-start gap-3 pl-8">
                    <span className="absolute left-2.5 top-3 w-3 h-3 rounded-full bg-[#109E6C] border-2 border-white dark:border-stone-900 -translate-x-1/2" />
                    <div className="p-3.5 rounded-2xl border border-nous-border bg-white dark:bg-stone-900 w-full space-y-1.5 shadow-2xs">
                      <div className="flex items-center justify-between text-[9.5px]">
                        <span className="font-bold text-[#109E6C] uppercase">
                          STEP 0{idx + 1} :: {node.type.toUpperCase()}
                        </span>
                        <span className="px-2 py-0.2 rounded-full bg-emerald-500/10 text-emerald-600 font-bold uppercase text-[8.5px]">
                          {node.epistemicStatus}
                        </span>
                      </div>
                      <p className="font-serif italic text-sm text-nous-text">"{node.label}"</p>
                      <div className="text-[9px] text-nous-subtle flex items-center justify-between pt-1 border-t border-nous-border/60">
                        <span>ID: {node.id}</span>
                        <span>STATE: {node.lifecycle.toUpperCase()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Cryptographic Export Card */}
          {exportResult ? (
            <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-800 dark:text-emerald-300 space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 size={16} />
                  <span>Provenance Package Exported</span>
                </span>
                <span className="text-[9px] uppercase font-mono">{exportResult.format.toUpperCase()}</span>
              </div>
              <p className="text-[10px] text-nous-subtle font-mono truncate">
                HASH: {exportResult.sha256Hash}
              </p>
              <a
                href={exportResult.dataUrl}
                download={`mimi_provenance_${artifactId}.json`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#109E6C] text-white font-bold text-[10px] uppercase tracking-wider"
              >
                <Download size={12} />
                <span>Download JSON Payload</span>
              </a>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-[#FAF8F5] dark:bg-stone-900/60 border border-nous-border flex items-center justify-between">
              <div>
                <span className="font-bold text-nous-text block">Export Verifiable Provenance</span>
                <span className="text-[9.5px] text-nous-subtle">
                  Download JSON package with cryptographic SHA-256 ledger and citation links.
                </span>
              </div>
              <button
                type="button"
                onClick={handleExport}
                className="px-3.5 py-2 rounded-xl bg-[#141413] text-white dark:bg-white dark:text-stone-900 font-bold uppercase tracking-wider text-[10px] flex items-center gap-1.5 cursor-pointer"
              >
                <FileJson size={14} />
                <span>Export Package</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
