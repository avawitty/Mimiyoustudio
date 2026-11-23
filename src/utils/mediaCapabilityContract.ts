/**
 * MIMI MEDIA CAPABILITY CONTRACT
 * Provider-neutral orchestration layer for images, SVG, and motion plate generation.
 * Specification · November 9, 2026
 */

export type ProviderId = 'google_gemini' | 'openai_images' | 'local_canvas' | 'runway_mcp';
export type PlateActionIntent = 'create' | 'revise_selection' | 'explore_variation' | 'animate' | 'export_svg';

export interface ReferenceRoleBinding {
  id: string;
  role: 'character' | 'product' | 'style' | 'composition' | 'mask_region';
  label: string;
  assetUrl: string;
  isRequired: boolean;
}

export interface MutableSelectionMask {
  x: number; // 0..100 %
  y: number; // 0..100 %
  width: number; // 0..100 %
  height: number; // 0..100 %
  promptInstruction: string;
}

export interface MediaCapabilityConfig {
  provider: ProviderId;
  intent: PlateActionIntent;
  acceptedRoles: ReferenceRoleBinding[];
  maskRegion?: MutableSelectionMask;
  lockedElements: string[];
  maxCostUsd: number;
  allowTraining: boolean;
  requiresPermissionCheck: boolean;
}

export interface ExecutionReceipt {
  receiptId: string;
  provider: ProviderId;
  intent: PlateActionIntent;
  costUsd: number;
  generationDurationMs: number;
  isLocalFallback: boolean;
  modelVersion: string;
  provenanceHash: string;
  timestamp: string;
}

const PROVIDER_COST_TABLE: Record<ProviderId, Record<PlateActionIntent, number>> = {
  google_gemini: {
    create: 0.04,
    revise_selection: 0.03,
    explore_variation: 0.03,
    animate: 0.35, // 5sec @ $0.07/sec = $0.35
    export_svg: 0.01,
  },
  openai_images: {
    create: 0.08,
    revise_selection: 0.05,
    explore_variation: 0.05,
    animate: 0.50,
    export_svg: 0.02,
  },
  runway_mcp: {
    create: 0.10,
    revise_selection: 0.08,
    explore_variation: 0.08,
    animate: 0.60,
    export_svg: 0.05,
  },
  local_canvas: {
    create: 0.0,
    revise_selection: 0.0,
    explore_variation: 0.0,
    animate: 0.0,
    export_svg: 0.0,
  },
};

/**
 * Validate that private user context and consent flags permit sending references to an external provider.
 */
export function validateMediaPermissions(config: MediaCapabilityConfig, userConsent: { allowAnalysis: boolean; allowSharing: boolean }): {
  isPermitted: boolean;
  violationReason?: string;
} {
  if (config.provider !== 'local_canvas' && !userConsent.allowAnalysis) {
    return {
      isPermitted: false,
      violationReason: 'User revoked automated AI analysis. External provider execution blocked.',
    };
  }

  if (config.provider !== 'local_canvas' && !userConsent.allowSharing && config.requiresPermissionCheck) {
    return {
      isPermitted: false,
      violationReason: 'Private-use restriction active. External provider calls blocked without explicit approval.',
    };
  }

  const estimatedCost = PROVIDER_COST_TABLE[config.provider]?.[config.intent] || 0;
  if (estimatedCost > config.maxCostUsd) {
    return {
      isPermitted: false,
      violationReason: `Estimated cost ($${estimatedCost.toFixed(2)}) exceeds max cost ceiling ($${config.maxCostUsd.toFixed(2)}).`,
    };
  }

  return { isPermitted: true };
}

/**
 * Compute provider execution receipt and record cost + provenance hash.
 */
export function createExecutionReceipt(
  config: MediaCapabilityConfig,
  isFallback: boolean = false
): ExecutionReceipt {
  const effectiveProvider = isFallback ? 'local_canvas' : config.provider;
  const cost = PROVIDER_COST_TABLE[effectiveProvider]?.[config.intent] || 0;

  return {
    receiptId: `rcpt_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
    provider: effectiveProvider,
    intent: config.intent,
    costUsd: cost,
    generationDurationMs: isFallback ? 120 : 2400,
    isLocalFallback: isFallback,
    modelVersion: effectiveProvider === 'google_gemini' ? 'gemini-3.8-flash / omni-1.2' : effectiveProvider === 'openai_images' ? 'images-2.6-sunburst' : 'mimi-local-canvas-v1',
    provenanceHash: `sha256_mimi_${Date.now()}_${config.intent}`,
    timestamp: new Date().toISOString(),
  };
}
