import React from "react";
import { Sun, Moon, Monitor, Sparkles } from "lucide-react";
import { ModePreference } from "../theme/types";
import { useTheme } from "../theme/ThemeProvider";

interface AppearanceControlProps {
  compact?: boolean;
}

export const AppearanceControl: React.FC<AppearanceControlProps> = ({
  compact = false,
}) => {
  const {
    modePreference,
    setModePreference,
    resolvedMode,
    paletteDefinition,
    activeMaterial,
    applyDayPorcelainPairing,
    applyNightLeadGrainPairing,
  } = useTheme();

  const modes: { id: ModePreference; label: string; icon: React.ReactNode }[] = [
    { id: "light", label: "Light", icon: <Sun className="w-3 h-3" /> },
    { id: "dark", label: "Dark", icon: <Moon className="w-3 h-3" /> },
    { id: "system", label: "System", icon: <Monitor className="w-3 h-3" /> },
  ];

  const isDayPorcelain =
    paletteDefinition.id === "porcelain" && resolvedMode === "light";
  const isNightLeadGrain =
    resolvedMode === "dark" && activeMaterial.id === "lead-grain";

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[9px] uppercase tracking-[0.22em] text-nous-subtle">
          Mode · Light / Dark / System
        </span>
        <div
          role="group"
          aria-label="Color mode preference"
          className="inline-flex items-center border border-nous-border bg-nous-base p-0.5"
        >
          {modes.map((m) => {
            const active = modePreference === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setModePreference(m.id)}
                className={`flex items-center gap-1.5 px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] transition-colors ${
                  active
                    ? "bg-nous-text text-nous-base font-medium"
                    : "text-nous-subtle hover:text-nous-text"
                }`}
              >
                {m.icon}
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {!compact && (
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <button
            type="button"
            onClick={applyDayPorcelainPairing}
            className={`group flex items-center justify-between px-3 py-2 border text-left transition-all ${
              isDayPorcelain
                ? "border-nous-text bg-nous-surface text-nous-text"
                : "border-nous-border bg-nous-base/60 text-nous-subtle hover:border-nous-text/50 hover:text-nous-text"
            }`}
          >
            <div>
              <div className="font-mono text-[8px] uppercase tracking-[0.2em] opacity-75">
                Default Day
              </div>
              <div className="font-serif italic text-xs text-nous-text">
                Day / Porcelain
              </div>
            </div>
            <span
              className="w-3.5 h-3.5 border border-black/15 shrink-0"
              style={{ backgroundColor: "#FFFFFF" }}
              title="#FFFFFF Clean Porcelain White"
            />
          </button>

          <button
            type="button"
            onClick={applyNightLeadGrainPairing}
            className={`group flex items-center justify-between px-3 py-2 border text-left transition-all ${
              isNightLeadGrain
                ? "border-nous-text bg-nous-surface text-nous-text"
                : "border-nous-border bg-nous-base/60 text-nous-subtle hover:border-nous-text/50 hover:text-nous-text"
            }`}
          >
            <div>
              <div className="font-mono text-[8px] uppercase tracking-[0.2em] opacity-75 flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" /> Default Night
              </div>
              <div className="font-serif italic text-xs text-nous-text">
                Night / Lead Grain
              </div>
            </div>
            <span
              className="w-3.5 h-3.5 border border-white/20 shrink-0"
              style={{ backgroundColor: "#000000" }}
              title="#000000 Night Black"
            />
          </button>
        </div>
      )}
    </div>
  );
};
