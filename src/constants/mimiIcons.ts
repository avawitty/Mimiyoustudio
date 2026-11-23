/**
 * MIMI::YOU — Symbol & Instrument Reference
 * ICONOGRAPHY REGISTER / V1.0
 * 
 * Unified symbolic operating language across Studio, Tailor, Pocket,
 * Taste Graph, Darkroom, and Publishing system.
 */

export const mimiIcons = {
  // 01. Established Symbolic Register
  specimens: "⁂",
  drafts: "▤",
  templates: "▦",
  anchors: "⌁",
  accession: "⊕",
  treatments: "◇",
  preflight: "∴",
  annotations: "§",
  circulate: "↗",
  mediaMode: "♧",
  advanced: "···",

  // 02. Studio Toolbar Mapping
  add: "+",
  voiceInput: "♩",
  reasoning: "✳",
  liteMode: "⚡",
  parameters: "☷",
  searchGrounding: "◎",
  mapsGrounding: "⌖",
  taskIntelligence: "☑",
  promptEngine: "✎",
  reset: "↺",
  compose: "↵",

  // 03. Studio Writing Instruments
  scribe: "¶",
  structure: "≡",
  continuum: "◷",
  drift: "∿",
  tone: "≈",
  addSection: "⊞",
  rewrite: "⇄",
  inspect: "◫",
  undo: "↶",
  redo: "↷",
  search: "⌕",

  // 04. Tailor Taste & Identity
  tasteProfile: "◈",
  calibration: "⊞",
  signature: "◉",
  palette: "▧",
  appearance: "◐",
  materiality: "♧",
  celestial: "✧",
  refine: "↻",
  typography: "Aa",

  // 05. Social, Publishing, & Utilities
  clique: "♧♧", // Reserved multi-person symbol distinct from Media Mode ♧
  maison: "⌂",
  appreciation: "♡",
  invitationAccept: "✓",
  invitationDecline: "⊖",
  permissions: "⚿",
  download: "↓",
  close: "×",
  expand: "⌄",
  collapse: "⌃",
  settings: "⚙",
  help: "?",
} as const;

export type MimiIconKey = keyof typeof mimiIcons;

/**
 * Returns the corresponding Mimi symbolic icon for a given key,
 * falling back to a string if unmapped.
 */
export function getMimiIcon(key: MimiIconKey): string {
  return mimiIcons[key] || "";
}
