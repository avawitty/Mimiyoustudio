import React, { useRef, useState } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Check,
  FileSpreadsheet,
  FileText,
  Loader2,
  Presentation,
  Send,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  analyzeDocumentFile,
  type DocumentAnalysisSummaryResult,
} from '../services/geminiService';

const ACCEPTED_DOC_EXTENSIONS =
  '.pdf,.docx,.xlsx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.openxmlformats-officedocument.presentationml.presentation';

interface QaExchange {
  question: string;
  answer: string;
  citations: Array<{ location: string; excerpt: string }>;
  confidence: string;
}

export interface DocumentAnalysisPanelProps {
  title?: string;
  compact?: boolean;
  onClose?: () => void;
  onUseInStudio?: (payload: {
    fileName: string;
    title: string;
    promptText: string;
  }) => void;
  onSaveToPocket?: (payload: {
    fileName: string;
    title: string;
    summary: string;
    keyPoints: string[];
    entities: string[];
  }) => void;
}

function getDocIcon(fileName: string) {
  const lower = fileName.toLowerCase();
  if (lower.endsWith('.xlsx')) return <FileSpreadsheet size={15} className="text-[#0D7A53]" />;
  if (lower.endsWith('.pptx')) return <Presentation size={15} className="text-[#0D7A53]" />;
  return <FileText size={15} className="text-[#0D7A53]" />;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.readAsDataURL(file);
  });
}

export const DocumentAnalysisPanel: React.FC<DocumentAnalysisPanelProps> = ({
  title = 'Document & File Analysis',
  compact = false,
  onClose,
  onUseInStudio,
  onSaveToPocket,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    mimeType: string;
    size: number;
    dataUrl: string;
  } | null>(null);
  const [focusPrompt, setFocusPrompt] = useState('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<DocumentAnalysisSummaryResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [questionInput, setQuestionInput] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [qaHistory, setQaHistory] = useState<QaExchange[]>([]);
  const [savedPocket, setSavedPocket] = useState(false);

  const runAnalysis = async (fileObj: { name: string; mimeType: string; dataUrl: string }, focus?: string) => {
    setIsAnalyzing(true);
    setError(null);
    setSavedPocket(false);
    try {
      const res = await analyzeDocumentFile({
        fileData: fileObj.dataUrl,
        fileName: fileObj.name,
        mimeType: fileObj.mimeType,
        focusPrompt: focus?.trim() || undefined,
      });
      if (res.mode === 'analysis') {
        setAnalysisResult(res);
      }
    } catch (err: any) {
      setError(err?.message || 'Document analysis failed.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleFilePicked = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setAnalysisResult(null);
    setQaHistory([]);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const nextFile = {
        name: file.name,
        mimeType: file.type,
        size: file.size,
        dataUrl,
      };
      setSelectedFile(nextFile);
      await runAnalysis(nextFile, focusPrompt);
    } catch (err: any) {
      setError(err?.message || 'Failed to read file.');
    }
  };

  const handleAskQuestion = async (qOverride?: string) => {
    if (!selectedFile) return;
    const q = (qOverride ?? questionInput).trim();
    if (!q) return;
    setIsAsking(true);
    setError(null);
    try {
      const res = await analyzeDocumentFile({
        fileData: selectedFile.dataUrl,
        fileName: selectedFile.name,
        mimeType: selectedFile.mimeType,
        question: q,
      });
      if (res.mode === 'qa') {
        setQaHistory((prev) => [
          ...prev,
          {
            question: q,
            answer: res.qa.answer,
            citations: res.qa.citations,
            confidence: res.qa.confidence,
          },
        ]);
        setQuestionInput('');
      }
    } catch (err: any) {
      setError(err?.message || 'Could not answer question from document.');
    } finally {
      setIsAsking(false);
    }
  };

  const handleSendToStudio = () => {
    if (!analysisResult || !onUseInStudio) return;
    const a = analysisResult.analysis;
    const promptLines = [
      `Source Document: ${a.title} (${analysisResult.fileName})`,
      `Summary: ${a.summary}`,
      a.keyPoints.length > 0 ? `Key Points:\n- ${a.keyPoints.slice(0, 5).join('\n- ')}` : '',
      a.editorialAngles.length > 0 ? `Editorial Angles:\n- ${a.editorialAngles.join('\n- ')}` : '',
    ]
      .filter(Boolean)
      .join('\n\n');
    onUseInStudio({
      fileName: analysisResult.fileName,
      title: a.title,
      promptText: promptLines,
    });
  };

  const handleSavePocket = () => {
    if (!analysisResult || !onSaveToPocket) return;
    const a = analysisResult.analysis;
    onSaveToPocket({
      fileName: analysisResult.fileName,
      title: a.title,
      summary: a.summary,
      keyPoints: a.keyPoints,
      entities: a.entities,
    });
    setSavedPocket(true);
  };

  return (
    <div
      data-testid="document-analysis-panel"
      className={`rounded-2xl border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 text-nous-text ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } space-y-4`}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
            <FileText size={12} />
            <span>{title}</span>
          </div>
          <p className="font-sans text-xs text-nous-subtle">
            Upload PDF, Word (.docx), Excel (.xlsx), or PowerPoint (.pptx) files to summarize, extract structured data, and ask grounded questions.
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close document analysis"
            className="p-1.5 rounded-lg border border-nous-border text-nous-subtle hover:text-nous-text transition-colors cursor-pointer"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {/* Upload + Optional Focus */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
        <input
          ref={fileInputRef}
          data-testid="document-analysis-file-input"
          type="file"
          accept={ACCEPTED_DOC_EXTENSIONS}
          onChange={(e) => {
            const file = e.target.files?.[0] || null;
            void handleFilePicked(file);
            e.target.value = '';
          }}
          className="hidden"
        />
        <button
          type="button"
          data-testid="document-analysis-upload-btn"
          onClick={() => fileInputRef.current?.click()}
          disabled={isAnalyzing}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#141413] dark:bg-white text-white dark:text-[#141413] font-mono text-[10px] uppercase tracking-wider font-semibold hover:opacity-90 transition-opacity disabled:opacity-50 cursor-pointer shrink-0"
        >
          {isAnalyzing ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />}
          <span>{selectedFile ? 'Replace File' : 'Upload PDF / Office File'}</span>
        </button>

        <input
          type="text"
          value={focusPrompt}
          onChange={(e) => setFocusPrompt(e.target.value)}
          placeholder="Optional editorial focus (e.g. extract budget figures & dates)..."
          className="flex-1 px-3 py-2 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 font-sans text-xs text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#0D7A53]"
        />

        {selectedFile && (
          <button
            type="button"
            onClick={() => void runAnalysis(selectedFile, focusPrompt)}
            disabled={isAnalyzing}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[10px] uppercase tracking-wider text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer shrink-0"
          >
            <Sparkles size={11} />
            <span>Re-Analyze</span>
          </button>
        )}
      </div>

      {/* Selected File Meta */}
      {selectedFile && (
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl border border-nous-border/70 bg-white/80 dark:bg-zinc-900/70">
          <div className="flex items-center gap-2 min-w-0">
            {getDocIcon(selectedFile.name)}
            <span className="font-mono text-xs text-nous-text truncate">{selectedFile.name}</span>
            <span className="font-mono text-[10px] text-nous-subtle shrink-0">
              {(selectedFile.size / 1024).toFixed(1)} KB
            </span>
          </div>
          {isAnalyzing && (
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#0D7A53]">
              <Loader2 size={11} className="animate-spin" />
              Reading document...
            </span>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-xl border border-red-300/70 bg-red-50/80 dark:bg-red-950/30 text-xs font-sans text-red-700 dark:text-red-300"
        >
          {error}
        </div>
      )}

      {/* Analysis Result */}
      {analysisResult && (
        <div data-testid="document-analysis-results" className="space-y-4">
          <div className="p-4 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <span className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400">
                  {analysisResult.analysis.documentType}
                </span>
                <h4 className="font-serif text-lg text-nous-text leading-snug">
                  {analysisResult.analysis.title}
                </h4>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {onSaveToPocket && (
                  <button
                    type="button"
                    onClick={handleSavePocket}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border font-mono text-[10px] uppercase tracking-wider transition-colors cursor-pointer ${
                      savedPocket
                        ? 'border-[#0D7A53] bg-[#0D7A53] text-white'
                        : 'border-nous-border bg-[#FAF8F5] dark:bg-zinc-800 text-nous-text hover:border-[#0D7A53]'
                    }`}
                  >
                    {savedPocket ? <Check size={11} /> : <Bookmark size={11} />}
                    <span>{savedPocket ? 'Saved to Pocket' : 'Save to Pocket'}</span>
                  </button>
                )}
                {onUseInStudio && (
                  <button
                    type="button"
                    onClick={handleSendToStudio}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0D7A53] text-white font-mono text-[10px] uppercase tracking-wider font-semibold hover:bg-[#0B6645] transition-colors cursor-pointer"
                  >
                    <span>Send to Studio</span>
                    <ArrowUpRight size={11} />
                  </button>
                )}
              </div>
            </div>

            <p className="font-sans text-sm text-nous-text/90 leading-relaxed">
              {analysisResult.analysis.summary}
            </p>

            {/* Key Points */}
            {analysisResult.analysis.keyPoints.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-nous-border/60">
                <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                  Key Takeaways
                </div>
                <ul className="space-y-1 text-xs font-sans text-nous-text/90 list-disc pl-4">
                  {analysisResult.analysis.keyPoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>
            )}

            {/* Extracted Structured Data */}
            {analysisResult.analysis.extractedData.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-nous-border/60">
                <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                  Extracted Data
                </div>
                <div className="grid sm:grid-cols-2 gap-2">
                  {analysisResult.analysis.extractedData.slice(0, 8).map((row, idx) => (
                    <div
                      key={idx}
                      className="px-2.5 py-2 rounded-lg border border-nous-border/70 bg-[#FAF8F5] dark:bg-zinc-950/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[9px] uppercase tracking-wider text-nous-subtle">
                          {row.label}
                        </span>
                        {row.location && (
                          <span className="font-mono text-[9px] text-[#0D7A53]">
                            {row.location}
                          </span>
                        )}
                      </div>
                      <div className="font-sans text-xs font-medium text-nous-text mt-0.5">
                        {row.value}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Editorial Angles */}
            {analysisResult.analysis.editorialAngles.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-nous-border/60">
                <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                  Editorial Angles
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {analysisResult.analysis.editorialAngles.map((angle, idx) => (
                    <span
                      key={idx}
                      className="px-2.5 py-1 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 font-serif italic text-xs text-nous-text"
                    >
                      {angle}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Grounded Q&A */}
          <div className="p-4 rounded-xl border border-nous-border bg-white dark:bg-zinc-900 space-y-3">
            <div className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 font-semibold">
              Ask Grounded Questions About This File
            </div>

            {analysisResult.analysis.suggestedQuestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {analysisResult.analysis.suggestedQuestions.map((sq, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={isAsking}
                    onClick={() => void handleAskQuestion(sq)}
                    className="px-2.5 py-1 rounded-lg border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 text-[11px] font-sans text-nous-subtle hover:text-nous-text hover:border-[#0D7A53] transition-colors cursor-pointer text-left"
                  >
                    {sq}
                  </button>
                ))}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                data-testid="document-qa-input"
                value={questionInput}
                onChange={(e) => setQuestionInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleAskQuestion();
                  }
                }}
                placeholder="Ask anything grounded strictly in this uploaded document..."
                className="flex-1 px-3 py-2 rounded-xl border border-nous-border bg-[#FAF8F5] dark:bg-zinc-950 font-sans text-xs text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#0D7A53]"
              />
              <button
                type="button"
                data-testid="document-qa-submit"
                disabled={isAsking || !questionInput.trim()}
                onClick={() => void handleAskQuestion()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141413] dark:bg-white text-white dark:text-[#141413] font-mono text-[10px] uppercase tracking-wider font-semibold disabled:opacity-40 cursor-pointer"
              >
                {isAsking ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
                <span>Ask</span>
              </button>
            </div>

            {qaHistory.length > 0 && (
              <div className="space-y-2.5 pt-2 border-t border-nous-border/60">
                {qaHistory.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl border border-nous-border/70 bg-[#FAF8F5] dark:bg-zinc-950/60 space-y-1.5"
                  >
                    <div className="font-mono text-[10px] text-nous-subtle">Q: {item.question}</div>
                    <p className="font-sans text-xs text-nous-text leading-relaxed">{item.answer}</p>
                    {item.citations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.citations.map((cit, cIdx) => (
                          <span
                            key={cIdx}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-nous-border bg-white dark:bg-zinc-900 font-mono text-[9px] text-nous-subtle"
                            title={cit.excerpt}
                          >
                            <span className="text-[#0D7A53] font-semibold">{cit.location}:</span>
                            <span className="truncate max-w-[220px]">{cit.excerpt}</span>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
