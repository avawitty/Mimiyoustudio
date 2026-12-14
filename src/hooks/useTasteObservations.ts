import { useCallback, useEffect, useMemo, useState } from 'react';
import { useUser } from '../contexts/UserContext';
import {
  getLocalPocket,
  getLocalScryFindings,
  getLocalZines,
} from '../services/localArchive';
import { mimiIntelligenceService } from '../services/mimiIntelligenceService';
import {
  compileAestheticIntelligence,
  invalidateIntelligenceCache,
} from '../services/aestheticIntelligenceService';
import {
  loadAllSuppressions,
  loadSuggestionFeedbackHistory,
  recordSuggestionFeedback,
  removeSuppression,
} from '../services/suggestionFeedbackService';
import {
  loadIntelligencePreferences,
  saveIntelligencePreferences,
  savePendingScryInquiryContext,
} from '../utils/intelligencePrivacy';
import { buildScryContextFromObservation } from '../utils/scryInquiryCompiler';
import type { TasteEdge, TasteNode } from '../types';
import type {
  AestheticObservation,
  FeedbackAction,
  IntelligencePreferences,
  ObservationScope,
  ScryInquiryContext,
} from '../types/aestheticIntelligence';

export interface UseTasteObservationsOptions {
  tasteNodes: TasteNode[];
  tasteEdges: TasteEdge[];
  activeProjectId?: string;
  onExploreInScry?: (query: string, context?: ScryInquiryContext) => void;
}

export function useTasteObservations(options: UseTasteObservationsOptions) {
  const { tasteNodes, tasteEdges, activeProjectId, onExploreInScry } = options;
  const { user, profile } = useUser();
  const ownerId = user?.uid || profile?.uid || 'ghost_user';
  const [revision, setRevision] = useState(0);
  const [inspectingObservation, setInspectingObservation] =
    useState<AestheticObservation | null>(null);

  useEffect(() => {
    const onInvalidated = (evt: Event) => {
      const detail = (evt as CustomEvent<{ ownerId?: string }>).detail;
      if (!detail?.ownerId || detail.ownerId === ownerId) {
        invalidateIntelligenceCache(ownerId);
        setRevision((r) => r + 1);
      }
    };
    window.addEventListener('mimi:intelligence-invalidated', onInvalidated);
    return () => window.removeEventListener('mimi:intelligence-invalidated', onInvalidated);
  }, [ownerId]);

  const workspaceData = useMemo(() => {
    mimiIntelligenceService.setActiveOwner(ownerId);
    const mios = mimiIntelligenceService.getAllMios(ownerId);
    const pocketItems = getLocalPocket(ownerId);
    const zines = getLocalZines(ownerId);
    const scryFindings = getLocalScryFindings(ownerId);
    const preferences = loadIntelligencePreferences(ownerId);
    const suppressions = loadAllSuppressions(ownerId);
    const feedbackHistory = loadSuggestionFeedbackHistory(ownerId);
    return {
      mios,
      pocketItems,
      zines,
      scryFindings,
      preferences,
      suppressions,
      feedbackHistory,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, revision]);

  const bundle = useMemo(() => {
    return compileAestheticIntelligence({
      ownerId,
      activeProjectId,
      mios: workspaceData.mios,
      pocketItems: workspaceData.pocketItems,
      zines: workspaceData.zines,
      scryFindings: workspaceData.scryFindings,
      tasteNodes,
      tasteEdges,
      preferences: workspaceData.preferences,
    });
  }, [ownerId, activeProjectId, workspaceData, tasteNodes, tasteEdges]);

  const actOnObservation = useCallback(
    async (params: {
      observation: AestheticObservation;
      action: FeedbackAction;
      correctedText?: string;
      correctedScope?: ObservationScope;
      note?: string;
    }) => {
      await recordSuggestionFeedback({
        ownerId,
        suggestionId: `obs_action_${params.observation.id}`,
        observation: params.observation,
        observationId: params.observation.id,
        label: params.observation.correctedLabel || params.observation.label,
        sourceMioIds: params.observation.sourceMioIds,
        action: params.action,
        correctedText: params.correctedText,
        correctedScope: params.correctedScope,
        note: params.note,
        projectId: activeProjectId,
      });
      if (params.action === 'revoke' || params.action === 'suppress' || params.action === 'dismiss') {
        setInspectingObservation((cur) => (cur?.id === params.observation.id ? null : cur));
      }
      invalidateIntelligenceCache(ownerId);
      setRevision((r) => r + 1);
    },
    [ownerId, activeProjectId]
  );

  const exploreObservationInScry = useCallback(
    (observation: AestheticObservation) => {
      const ctx = buildScryContextFromObservation({
        ownerId,
        observation,
        excludedBoundaryLabels: bundle.excludedBoundaryLabels,
      });
      savePendingScryInquiryContext(ownerId, ctx);
      onExploreInScry?.(ctx.querySeed, ctx);
    },
    [ownerId, bundle.excludedBoundaryLabels, onExploreInScry]
  );

  const updatePreferences = useCallback(
    (patch: Partial<Omit<IntelligencePreferences, 'ownerId'>>) => {
      saveIntelligencePreferences(ownerId, patch);
      invalidateIntelligenceCache(ownerId);
      setRevision((r) => r + 1);
    },
    [ownerId]
  );

  const restoreSuppression = useCallback(
    (suppressionId: string) => {
      removeSuppression(ownerId, suppressionId);
      invalidateIntelligenceCache(ownerId);
      setRevision((r) => r + 1);
    },
    [ownerId]
  );

  return {
    ownerId,
    bundle,
    workspaceData,
    inspectingObservation,
    setInspectingObservation,
    actOnObservation,
    exploreObservationInScry,
    updatePreferences,
    restoreSuppression,
    refresh: () => {
      invalidateIntelligenceCache(ownerId);
      setRevision((r) => r + 1);
    },
  };
}
