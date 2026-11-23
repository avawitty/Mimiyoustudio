import React, { useState } from "react";
import { Check, Copy, Eye, Sparkles, X } from "lucide-react";
import { Mode, PaletteDefinition } from "../theme/types";
import { useTheme } from "../theme/ThemeProvider";
import { AppearanceControl } from "./AppearanceControl";
import { MaterialPicker } from "./MaterialPicker";

interface PalettePickerProps {
  compact?: boolean;
  showHeader?: boolean;
}

export const PalettePicker: React.FC<PalettePickerProps> = ({
  compact = false,
  showHeader = true,
}) => {
  const {
    paletteDefinition,
    setPaletteById,
    resolvedMode,
    setModePreference,
    corePalettes,
    extendedPalettes,
  } = useTheme();

  const [isStudyOpen, setIsStudyOpen] = useState(false);
  const [studyPaletteId, setStudyPaletteId] = useState<string>(
    paletteDefinition.id
  );
  const [studyPreviewMode, setStudyPreviewMode] = useState<Mode>(resolvedMode);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const allPalettes = [...corePalettes, ...extendedPalettes];
  const inspectedPalette =
    allPalettes.find((p) => p.id === studyPaletteId) || paletteDefinition;

  const handleCopyHex = (hex: string) => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      navigator.clipboard.writeText(hex).catch(() => {});
    }
    setCopiedHex(hex);
    setTimeout(() => setCopiedHex(null), 1600);
  };

  const renderPaletteButton = (p: PaletteDefinition) => {
    const isSelected = paletteDefinition.id === p.id;
    const modeColors = p[resolvedMode].colors;
    return (
      <button
        key={p.id}
        type="button"
        onClick={() => {
          setPaletteById(p.id);
          setStudyPaletteId(p.id);
        }}
        className={`group relative flex flex-col justify-between p-2.5 border text-left transition-all ${
          isSelected
            ? "border-nous-text bg-nous-surface shadow-sm"
            : "border-nous-border bg-nous-base/60 hover:border-nous-text/50 hover:bg-nous-surface/50"
        }`}
      >
        <div className="flex items-center justify-between gap-2 w-full mb-1.5">
          <span
            className={`font-serif text-sm tracking-tight truncate ${
              isSelected ? "text-nous-text font-semibold" : "text-nous-text/90"
            }`}
          >
            {p.name}
          </span>
          {isSelected && (
            <span className="font-mono text-[8px] uppercase tracking-[0.18em] px-1.5 py-0.5 bg-nous-text text-nous-base">
              Active
            </span>
          )}
        </div>

        <p className="font-serif italic text-[11px] text-nous-subtle line-clamp-1 mb-2">
          {p.subtitle}
        </p>

        {/* 5-Swatch Chromatic Bar */}
        <div className="grid grid-cols-5 gap-0.5 w-full h-2.5 border border-black/10 overflow-hidden">
          {p.swatches.map((hex, idx) => (
            <span
              key={`${p.id}_sw_${idx}`}
              style={{ backgroundColor: hex }}
              title={hex}
              className="w-full h-full"
            />
          ))}
        </div>

        {/* Mode surface & material micro-caption */}
        <div className="mt-1.5 flex items-center justify-between w-full font-mono text-[8px] uppercase tracking-[0.15em] text-nous-subtle">
          <span>{p[resolvedMode].material.name}</span>
          <span>{modeColors.canvas}</span>
        </div>
      </button>
    );
  };

  return (
    <div className="space-y-4">
      {showHeader && (
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-nous-subtle block">
              02 // Chromatic System
            </span>
            <p className="font-serif italic text-xs text-nous-subtle mt-0.5">
              Palette identity, light/dark mode, and surface finish
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setStudyPaletteId(paletteDefinition.id);
              setStudyPreviewMode(resolvedMode);
              setIsStudyOpen((prev) => !prev);
            }}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-nous-border bg-nous-surface hover:border-nous-text font-mono text-[9px] uppercase tracking-[0.18em] text-nous-text transition-colors"
          >
            <Eye className="w-3 h-3" />
            <span>{isStudyOpen ? "Close Study" : "Open Study"}</span>
          </button>
        </div>
      )}

      {/* Mode + Default Day/Night Pairings */}
      <AppearanceControl compact={compact} />

      {/* Core 4 Palettes */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-nous-subtle">
            Core Four · Editorial Signatures
          </span>
          <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-nous-subtle">
            Porcelain · Atelier · Void · Tabloid Blood
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {corePalettes.map(renderPaletteButton)}
        </div>
      </div>

      {/* Extended 5 Palettes */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-nous-subtle">
            Extended Five · Atmospheric Studies
          </span>
          <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-nous-subtle">
            5 Studies
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {extendedPalettes.map(renderPaletteButton)}
        </div>
      </div>

      {/* Surface Treatment Picker */}
      <MaterialPicker compact={compact} />

      {/* NO. 02 / CHROMATIC STUDY Interactive Specimen Card */}
      {isStudyOpen && (
        <div className="border border-nous-border bg-nous-surface p-4 space-y-4">
          <div className="flex items-start justify-between gap-3 border-b border-nous-border pb-3">
            <div>
              <div className="font-mono text-[9px] uppercase tracking-[0.24em] text-nous-subtle">
                Mimi:: Studio · No. 02 / Chromatic Study
              </div>
              <h4 className="font-serif italic text-lg text-nous-text mt-0.5">
                {inspectedPalette.name} — A study in atmosphere.
              </h4>
              <p className="font-serif text-xs text-nous-subtle mt-0.5">
                {inspectedPalette.description}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsStudyOpen(false)}
              className="p-1 text-nous-subtle hover:text-nous-text border border-transparent hover:border-nous-border"
              aria-label="Close Chromatic Study"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Study Palette Selector */}
          <div className="flex flex-wrap gap-1">
            {allPalettes.map((p) => (
              <button
                key={`study_tab_${p.id}`}
                type="button"
                onClick={() => setStudyPaletteId(p.id)}
                className={`px-2 py-1 font-mono text-[9px] uppercase tracking-[0.15em] border transition-colors ${
                  inspectedPalette.id === p.id
                    ? "border-nous-text bg-nous-text text-nous-base"
                    : "border-nous-border bg-nous-base text-nous-subtle hover:text-nous-text"
                }`}
              >
                {p.name}
              </button>
            ))}
          </div>

          {/* Dual Light + Dark Preview Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(["light", "dark"] as Mode[]).map((modeKey) => {
              const modeSpec = inspectedPalette[modeKey];
              const isModeActive =
                paletteDefinition.id === inspectedPalette.id &&
                resolvedMode === modeKey;
              return (
                <div
                  key={`preview_${inspectedPalette.id}_${modeKey}`}
                  style={{
                    backgroundColor: modeSpec.colors.canvas,
                    color: modeSpec.colors.foreground,
                    borderColor: modeSpec.colors.border,
                  }}
                  className="border p-3.5 flex flex-col justify-between space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span
                      style={{ color: modeSpec.colors.foregroundMuted }}
                      className="font-mono text-[8px] uppercase tracking-[0.22em]"
                    >
                      {modeKey.toUpperCase()} · {modeSpec.material.name}
                    </span>
                    <span
                      style={{
                        backgroundColor: modeSpec.colors.surfaceRaised,
                        color: modeSpec.colors.foreground,
                        borderColor: modeSpec.colors.border,
                      }}
                      className="font-mono text-[8px] px-1.5 py-0.5 border"
                    >
                      {modeSpec.colors.canvas}
                    </span>
                  </div>

                  <div>
                    <div className="font-serif italic text-base leading-snug">
                      {inspectedPalette.name} ({modeKey === "light" ? "Day" : "Night"})
                    </div>
                    <p
                      style={{ color: modeSpec.colors.foregroundMuted }}
                      className="font-serif text-xs mt-1 leading-relaxed"
                    >
                      {inspectedPalette.subtitle}. Calibrated for{" "}
                      {modeSpec.material.name.toLowerCase()} finish.
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t" style={{ borderColor: modeSpec.colors.border }}>
                    <button
                      type="button"
                      onClick={() => {
                        setPaletteById(inspectedPalette.id);
                        setModePreference(modeKey);
                      }}
                      style={{
                        backgroundColor: modeSpec.colors.accent,
                        color: modeSpec.colors.onAccent,
                      }}
                      className="px-2.5 py-1 font-mono text-[8px] uppercase tracking-[0.18em] inline-flex items-center gap-1"
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      <span>{isModeActive ? "Active in Studio" : `Apply ${modeKey}`}</span>
                    </button>
                    <span
                      style={{ color: modeSpec.colors.foregroundMuted }}
                      className="font-mono text-[8px] uppercase tracking-[0.16em]"
                    >
                      Ink {modeSpec.colors.foreground}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 5 Signature Hex Swatches with Copy Action */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[8px] uppercase tracking-[0.2em] text-nous-subtle">
                Signature Swatches · Click to copy Hex
              </span>
              {copiedHex && (
                <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-nous-text flex items-center gap-1">
                  <Check className="w-2.5 h-2.5" /> Copied {copiedHex}
                </span>
              )}
            </div>
            <div className="grid grid-cols-5 gap-1.5">
              {inspectedPalette.swatches.map((hex) => (
                <button
                  key={`copy_${inspectedPalette.id}_${hex}`}
                  type="button"
                  onClick={() => handleCopyHex(hex)}
                  className="group border border-nous-border bg-nous-base p-1.5 text-left hover:border-nous-text transition-colors"
                >
                  <div
                    className="w-full h-6 border border-black/10 mb-1"
                    style={{ backgroundColor: hex }}
                  />
                  <div className="flex items-center justify-between font-mono text-[8px] text-nous-text">
                    <span>{hex}</span>
                    <Copy className="w-2.5 h-2.5 opacity-50 group-hover:opacity-100" />
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
