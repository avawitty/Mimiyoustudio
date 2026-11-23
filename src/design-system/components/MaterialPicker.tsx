import React from "react";
import { Layers } from "lucide-react";
import { MaterialId } from "../theme/types";
import { useTheme } from "../theme/ThemeProvider";

interface MaterialPickerProps {
  compact?: boolean;
}

export const MaterialPicker: React.FC<MaterialPickerProps> = ({
  compact = false,
}) => {
  const {
    availableMaterials,
    activeMaterial,
    materialOverrideId,
    setMaterialOverrideId,
    paletteDefinition,
    resolvedMode,
  } = useTheme();

  const defaultMaterial = paletteDefinition[resolvedMode].material;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-nous-subtle flex items-center gap-1.5">
          <Layers className="w-3 h-3" /> Surface Treatment
        </span>
        <span className="font-mono text-[8px] uppercase tracking-[0.18em] text-nous-subtle">
          {materialOverrideId
            ? `${activeMaterial.name} (Pinned)`
            : `Auto · ${defaultMaterial.name}`}
        </span>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setMaterialOverrideId(undefined)}
          className={`px-2.5 py-1 border font-mono text-[9px] uppercase tracking-[0.16em] transition-all ${
            !materialOverrideId
              ? "border-nous-text bg-nous-text text-nous-base"
              : "border-nous-border bg-nous-base text-nous-subtle hover:border-nous-text/50 hover:text-nous-text"
          }`}
        >
          Palette Default
        </button>

        {availableMaterials.map((mat) => {
          const isSelected = materialOverrideId === mat.id;
          return (
            <button
              key={mat.id}
              type="button"
              onClick={() => setMaterialOverrideId(mat.id as MaterialId)}
              title={mat.subtitle}
              className={`px-2.5 py-1 border font-mono text-[9px] uppercase tracking-[0.16em] transition-all ${
                isSelected
                  ? "border-nous-text bg-nous-text text-nous-base"
                  : "border-nous-border bg-nous-base text-nous-subtle hover:border-nous-text/50 hover:text-nous-text"
              }`}
            >
              {mat.name}
            </button>
          );
        })}
      </div>

      {!compact && (
        <p className="font-mono text-[9px] text-nous-subtle leading-relaxed">
          {activeMaterial.subtitle} · opacity{" "}
          {Math.round(activeMaterial.textureOpacity * 100)}%
        </p>
      )}
    </div>
  );
};
