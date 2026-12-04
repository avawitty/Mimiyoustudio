import { sendSalonChatMessage } from "./geminiService";
import {
  buildLoomReasoningPrompt,
  parseLoomReasoning,
} from "../utils/loomReasoning";
import type { LoomCampaign, PlatformDossier } from "../types/loom";
export async function reasonLoomSource(campaign: LoomCampaign) {
  const response = await sendSalonChatMessage({
    mode: "general",
    useSearch: false,
    messages: [
      {
        id: crypto.randomUUID(),
        role: "user",
        text: buildLoomReasoningPrompt(campaign),
        timestamp: Date.now(),
      },
    ],
  });
  return parseLoomReasoning(response.reply);
}
export async function reasonLoomDossier(
  campaign: LoomCampaign,
  dossier: PlatformDossier,
) {
  const response = await sendSalonChatMessage({
    mode: "general",
    useSearch: false,
    messages: [
      {
        id: crypto.randomUUID(),
        role: "user",
        text: buildLoomReasoningPrompt(campaign, dossier),
        timestamp: Date.now(),
      },
    ],
  });
  return parseLoomReasoning(response.reply, true);
}
