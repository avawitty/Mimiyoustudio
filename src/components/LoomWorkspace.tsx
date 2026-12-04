import React, { useState } from "react";
import type { ViewMode } from "./NavigationMenu";
import type { LoomCampaign, LoomAsset } from "../types/loom";
import type { LoomComposition } from "../types/loomComposition";
import { LoomChamber } from "./LoomChamber";
import { LoomCompositionWorkspace } from "./LoomCompositionWorkspace";
import { fromProductionSpecification } from "../utils/loomCompositionCompiler";
import { saveWorkspaceRecord } from "../services/workspaceRecords";
export function LoomWorkspace({
  onNavigate,
}: {
  onNavigate: (view: ViewMode) => void;
}) {
  const [mode, setMode] = useState<"campaign" | "composition">(() =>
    window.location.pathname.startsWith("/loom/composition")
      ? "composition"
      : "campaign",
  );
  const [incoming, setIncoming] = useState<LoomComposition | null>(null);
  const [error, setError] = useState("");
  async function compose(c: LoomCampaign, a: LoomAsset) {
    try {
      const composition = fromProductionSpecification(c, a);
      await saveWorkspaceRecord(c.ownerId, "campaigns", c);
      setIncoming(composition);
      setMode("composition");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <>
      <nav
        aria-label="Loom workspaces"
        className="max-w-6xl mx-auto px-4 sm:px-8 pt-6 flex gap-6 font-mono text-xs"
      >
        <button
          className="min-h-10 border-b border-nous-border"
          aria-pressed={mode === "campaign"}
          onClick={() => setMode("campaign")}
        >
          Campaign intelligence
        </button>
        <button
          className="min-h-10 border-b border-nous-border"
          aria-pressed={mode === "composition"}
          onClick={() => {
            setIncoming(null);
            setMode("composition");
          }}
        >
          Composition workspace
        </button>
      </nav>
      {error && (
        <p role="alert" className="max-w-6xl mx-auto p-4">
          {error}
        </p>
      )}
      {mode === "campaign" ? (
        <LoomChamber onNavigate={onNavigate} onCompose={compose} />
      ) : (
        <LoomCompositionWorkspace
          incoming={incoming}
          onConsumed={() => setIncoming(null)}
        />
      )}
    </>
  );
}
