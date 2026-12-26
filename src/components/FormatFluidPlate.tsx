import React, { useState } from 'react';
import {
  Layers,
  Crop,
  Film,
  Download,
  Sparkles,
  Lock,
  CheckCircle2,
  GitBranch,
  DollarSign,
  FileCode,
  FileText,
  Play,
  Share2,
} from 'lucide-react';
import { PlateActionIntent, createExecutionReceipt, ExecutionReceipt } from '../utils/mediaCapabilityContract';
import { buildDefaultCanonPack, compileCanonPackDirective } from '../utils/canonPack';
import { MotionBriefDrawer, MotionBrief } from './MotionBriefDrawer';
import { DestinationControls } from './DestinationControls';
import { useUser } from '../contexts/UserContext';

interface FormatFluidPlateProps {
  plateId?: string;
  title?: string;
  seedText?: string;
  initialImageUrl?: string;
}

export const FormatFluidPlate: React.FC<FormatFluidPlateProps> = ({
  plateId = 'plate_ff_001',
  title = 'A Study in Tactile Restraint',
  seedText = 'Travertine column, raw unhemmed virgin wool, Venetian water channel',
  initialImageUrl = '/assets/aistudio/IMG_5608_3ce53e21.jpeg',
}) => {
  const { user } = useUser();
  const uid = user?.uid || 'ghost_user';
  const [activeIntent, setActiveIntent] = useState<PlateActionIntent>('create');
  const [activeImageUrl, setActiveImageUrl] = useState<string>(initialImageUrl);
  const [isMotionDrawerOpen, setIsMotionDrawerOpen] = useState(false);
  const [activeMotionBrief, setActiveMotionBrief] = useState<MotionBrief | null>(null);
  const [receiptHistory, setReceiptHistory] = useState<ExecutionReceipt[]>([]);
  const [selectedRegion, setSelectedRegion] = useState<string>('Upper Column Detail');
  const [revisionPrompt, setRevisionPrompt] = useState('Sharpen silver halide grain and restrain contrast by 15%');
  const [canonPack] = useState(() => buildDefaultCanonPack());

  const handleExecuteRevision = (intent: PlateActionIntent) => {
    setActiveIntent(intent);
    const receipt = createExecutionReceipt({
      provider: 'google_gemini',
      intent,
      acceptedRoles: [
        { id: 'ref_1', role: 'character', label: 'Monastic Model', assetUrl: initialImageUrl, isRequired: true },
        { id: 'ref_2', role: 'style', label: 'Carlo Scarpa Travertine', assetUrl: initialImageUrl, isRequired: true },
      ],
      lockedElements: ['Travertine Column', '1:1 Square Frame'],
      maxCostUsd: 1.0,
      allowTraining: false,
      requiresPermissionCheck: true,
    });

    setReceiptHistory((prev) => [receipt, ...prev]);
  };

  const handleGenerateMotion = (brief: MotionBrief) => {
    setActiveMotionBrief(brief);
    handleExecuteRevision('animate');
  };

  const totalCostUsd = receiptHistory.reduce((acc, r) => acc + r.costUsd, 0);

  return (
    <div
      data-testid="format-fluid-plate"
      className="p-5 sm:p-6 rounded-3xl bg-white dark:bg-[#121110] paper-card border border-nous-border shadow-xl space-y-5 font-mono text-xs"
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-nous-border pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-[#FAF8F5] dark:bg-stone-800 border border-nous-border text-[#109E6C]">
            <Layers size={18} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-nous-text uppercase tracking-wider text-xs">
                FORMAT-FLUID EDITORIAL PLATE
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#109E6C]/15 border border-[#109E6C]/30 text-[#0D7A53] dark:text-emerald-300 font-mono text-[8.5px] uppercase font-bold">
                MIO LINEAGE
              </span>
            </div>
            <p className="font-serif italic text-sm text-nous-subtle truncate max-w-sm mt-0.5">
              "{title}"
            </p>
          </div>
        </div>

        {/* Total Cost Display */}
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF8F5] dark:bg-stone-800 border border-nous-border text-[10px]">
          <DollarSign size={12} className="text-[#109E6C]" />
          <span className="text-nous-subtle font-semibold">Total Plate Cost:</span>
          <span className="font-bold text-[#109E6C]">${totalCostUsd.toFixed(2)} USD</span>
        </div>
      </div>

      {/* Action Intent Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 font-mono text-[9.5px]">
        {[
          { key: 'create', label: '01. Create Base', icon: <Sparkles size={11} /> },
          { key: 'revise_selection', label: '02. Revise Region', icon: <Crop size={11} /> },
          { key: 'explore_variation', label: '03. Variation', icon: <GitBranch size={11} /> },
          { key: 'animate', label: '04. Motion Brief', icon: <Film size={11} /> },
          { key: 'export_svg', label: '05. Export Formats', icon: <Download size={11} /> },
        ].map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => {
              if (item.key === 'animate') {
                setIsMotionDrawerOpen(true);
              } else {
                handleExecuteRevision(item.key as PlateActionIntent);
              }
            }}
            className={`p-2.5 rounded-xl border font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeIntent === item.key
                ? 'bg-[#141413] text-white dark:bg-white dark:text-stone-900 border-black shadow-xs'
                : 'bg-[#FAF8F5] dark:bg-stone-900 border-nous-border text-nous-subtle hover:text-nous-text hover:border-[#109E6C]'
            }`}
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </div>

      {/* Main Plate Visual & Region Selection Area */}
      <div className="grid md:grid-cols-12 gap-5">
        <div className="md:col-span-7 space-y-3">
          <div className="aspect-square rounded-2xl bg-black border border-nous-border overflow-hidden relative group">
            {activeImageUrl?.trim() && (
              <img src={activeImageUrl.trim()} alt={title} className="w-full h-full object-cover" />
            )}
            <DestinationControls
              canonicalObjectId={plateId}
              sourceType="pocket_item"
              sourceChamber="darkroom"
              title={title}
              subtitle="Format-Fluid Editorial Plate"
              summary={seedText}
              imageUrl={activeImageUrl}
              tags={['format-fluid', 'plate', selectedRegion]}
              visibility="private"
              publicationAuthorized={false}
              variant="overlay"
              position="top-right"
              size="sm"
              uid={uid}
            />

            {/* Region Selection Mask Overlay */}
            {activeIntent === 'revise_selection' && (
              <div className="absolute inset-0 bg-black/40 backdrop-blur-2xs flex items-center justify-center p-4">
                <div className="p-3 rounded-2xl border-2 border-dashed border-[#109E6C] bg-black/60 text-white font-mono text-[10px] space-y-1 text-center animate-in zoom-in-95">
                  <span className="font-bold text-[#109E6C] block uppercase tracking-wider">
                    [Region Mask: {selectedRegion}]
                  </span>
                  <p className="text-[9px] text-stone-300">
                    Locked: Travertine column geometry & 1:1 margins
                  </p>
                </div>
              </div>
            )}

            {/* Motion Variant Play Indicator */}
            {activeMotionBrief && (
              <div className="absolute bottom-3 left-3 px-3 py-1.5 rounded-full bg-black/80 text-white border border-white/20 font-mono text-[9px] flex items-center gap-1.5 backdrop-blur-xs">
                <Play size={10} className="text-emerald-400 fill-emerald-400" />
                <span>Motion Variant Active ({activeMotionBrief.durationSeconds}s)</span>
              </div>
            )}
          </div>
        </div>

        {/* Region Revision Controls & Context Box */}
        <div className="md:col-span-5 space-y-3 flex flex-col justify-between">
          <div className="space-y-3">
            <div className="p-3 rounded-2xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border space-y-2">
              <span className="font-bold text-[10px] uppercase tracking-wider text-nous-text block">
                Region Revision & Prompt
              </span>
              <div className="space-y-1.5">
                <label className="text-[9px] text-nous-subtle block">Target Region:</label>
                <select
                  value={selectedRegion}
                  onChange={(e) => setSelectedRegion(e.target.value)}
                  className="w-full p-2 rounded-xl border border-nous-border bg-white dark:bg-stone-800 text-nous-text font-mono text-[10px]"
                >
                  <option value="Upper Column Detail">Upper Column Detail</option>
                  <option value="Boiled Wool Fabric Fold">Boiled Wool Fabric Fold</option>
                  <option value="Venetian Water Channel Threshold">Venetian Water Channel Threshold</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-[9px] text-nous-subtle block">Instruction:</label>
                <textarea
                  value={revisionPrompt}
                  onChange={(e) => setRevisionPrompt(e.target.value)}
                  className="w-full p-2.5 rounded-xl border border-nous-border bg-white dark:bg-stone-800 text-nous-text font-sans text-xs focus:outline-none"
                  rows={2}
                />
              </div>

              <button
                type="button"
                onClick={() => handleExecuteRevision('revise_selection')}
                className="w-full py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-mono text-[10px] font-bold uppercase tracking-wider transition-colors flex items-center justify-center gap-1 cursor-pointer"
              >
                <Crop size={12} />
                <span>Execute Region Revision</span>
              </button>
            </div>

            {/* Non-Training Canon Pack Status */}
            <div className="p-3 rounded-2xl bg-[#FAF8F5] dark:bg-stone-900 border border-nous-border space-y-1 text-[9px]">
              <div className="flex items-center justify-between font-bold">
                <span className="text-nous-text uppercase">Canon Pack: {canonPack.title}</span>
                <span className="text-[#109E6C]">NON-TRAINING</span>
              </div>
              <p className="text-nous-subtle">
                Positive: {canonPack.positiveConstraints.slice(0, 1).join(', ')}
              </p>
              <p className="text-nous-subtle">
                Negative Safeguard: {canonPack.negativeConstraints.slice(0, 2).join(', ')}
              </p>
            </div>
          </div>

          {/* Export Format Actions */}
          <div className="pt-2 border-t border-nous-border space-y-2">
            <span className="font-bold text-[9.5px] uppercase tracking-wider text-nous-subtle block">
              Multi-Format Export Package
            </span>
            <div className="grid grid-cols-3 gap-2 font-mono text-[9px]">
              <button
                type="button"
                className="p-2 rounded-xl border border-nous-border bg-white dark:bg-stone-800 text-nous-text font-bold uppercase hover:border-[#109E6C] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download size={11} />
                <span>PNG (3K)</span>
              </button>
              <button
                type="button"
                className="p-2 rounded-xl border border-nous-border bg-white dark:bg-stone-800 text-nous-text font-bold uppercase hover:border-[#109E6C] flex items-center justify-center gap-1 cursor-pointer"
              >
                <FileCode size={11} />
                <span>SVG Vector</span>
              </button>
              <button
                type="button"
                className="p-2 rounded-xl border border-nous-border bg-white dark:bg-stone-800 text-nous-text font-bold uppercase hover:border-[#109E6C] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Film size={11} />
                <span>MP4 Motion</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Motion Brief Drawer */}
      <MotionBriefDrawer
        isOpen={isMotionDrawerOpen}
        onClose={() => setIsMotionDrawerOpen(false)}
        plateId={plateId}
        plateTitle={title}
        plateImageUrl={activeImageUrl}
        onGenerateMotion={handleGenerateMotion}
      />
    </div>
  );
};
