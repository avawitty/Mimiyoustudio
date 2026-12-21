import { useCallback, useEffect, useMemo, useState } from 'react';
import { useUser } from '../contexts/UserContext';
import {
  getLocalPocket,
  getLocalScryFindings,
  getLocalTasteGraph,
  getLocalZines,
} from '../services/localArchive';
import { mimiIntelligenceService } from '../services/mimiIntelligenceService';
import {
  compileAestheticIntelligence,
  generateSurfaceSuggestions,
  invalidateIntelligenceCache,
} from '../services/aestheticIntelligenceService';
import {
  recordSuggestionFeedback,
} from '../services/suggestionFeedbackService';
import {
  loadIntelligencePreferences,
  savePendingScryInquiryContext,
} from '../utils/intelligencePrivacy';
import {
  markProactiveObservationSurfaced,
} from '../utils/suggestionEligibility';
import { isConstrainedMobileBrowser, isSafeBootMode } from '../utils/mobileRuntime';
import type {
  AestheticObservation,
  FeedbackAction,
  MimiSuggestion,
  ObservationScope,
  ScryInquiryContext,
  SuggestionSurface,
} from '../types/aestheticIntelligence';

export interface UseMimiSuggestionsOptions {
  surface: SuggestionSurface;
  activeProjectId?: string;
  activeProjectTitle?: string;
  currentInquiryText?: string;
  isUserActivelyEditing?: boolean;
  onExploreInScry?: (query: string, context?: ScryInquiryContext) => void;
}

export function useMimiSuggestions(options: UseMimiSuggestionsOptions) {
  const {
    surface,
    activeProjectId,
    activeProjectTitle,
    currentInquiryText,
    isUserActivelyEditing = false,
    onExploreInScry,
  } = options;

  const { user, profile } = useUser();
  const ownerId = user?.uid || profile?.uid || 'ghost_user';
  const [revision, setRevision] = useState(0);
  const [isReadyForCompile, setIsReadyForCompile] = useState<boolean>(
    () => !isConstrainedMobileBrowser() && !isSafeBootMode()
  );
  const [inspectingTarget, setInspectingTarget] = useState<{
    suggestion?: MimiSuggestion;
    observation?: AestheticObservation;
  } | null>(null);

  useEffect(() => {
    if (isReadyForCompile || isSafeBootMode()) return;
    const timer = window.setTimeout(() => {
      setIsReadyForCompile(true);
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [isReadyForCompile]);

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
    const preferences = loadIntelligencePreferences(ownerId);
    if (!isReadyForCompile) {
      return {
        mios: [],
        pocketItems: [],
        zines: [],
        scryFindings: [],
        tasteNodes: [],
        tasteEdges: [],
        preferences,
      };
    }
    mimiIntelligenceService.setActiveOwner(ownerId);
    const mios = mimiIntelligenceService.getAllMios(ownerId);
    const pocketItems = getLocalPocket(ownerId);
    const zines = getLocalZines(ownerId);
    const scryFindings = getLocalScryFindings(ownerId);
    const graph = getLocalTasteGraph(ownerId);
    return {
      mios,
      pocketItems,
      zines,
      scryFindings,
      tasteNodes: graph.nodes || [],
      tasteEdges: graph.edges || [],
      preferences,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, revision, isReadyForCompile]);

  const bundle = useMemo(() => {
    if (!isReadyForCompile) {
      return {
        observations: [] as AestheticObservation[],
        preferences: workspaceData.preferences,
      };
    }
    return compileAestheticIntelligence({
      ownerId,
      activeProjectId,
      activeProjectTitle,
      currentInquiryText,
      ...workspaceData,
    });
  }, [ownerId, activeProjectId, activeProjectTitle, currentInquiryText, workspaceData, isReadyForCompile]);

  const suggestions = useMemo(() => {
    if (!isReadyForCompile) return [] as MimiSuggestion[];
    return generateSurfaceSuggestions({
      snapshot: {
        ownerId,
        activeProjectId,
        activeProjectTitle,
        currentInquiryText,
        ...workspaceData,
      },
      surface,
      isUserActivelyEditing,
    });
  }, [
    ownerId,
    activeProjectId,
    activeProjectTitle,
    currentInquiryText,
    workspaceData,
    surface,
    isUserActivelyEditing,
    isReadyForCompile,
  ]);

  // Mark proactive surface exposure once rendered on Home or Pocket
  useEffect(() => {
    if ((surface === 'home' || surface === 'pocket') && suggestions.length > 0) {
      markProactiveObservationSurfaced(ownerId, suggestions[0].id);
    }
  }, [ownerId, surface, suggestions]);

  const submitFeedback = useCallback(
    async (params: {
      suggestion: MimiSuggestion;
      action: FeedbackAction;
      correctedText?: string;
      correctedScope?: ObservationScope;
      note?: string;
    }) => {
      const obs = bundle.observations.find((o) => o.id === params.suggestion.observationId);
      await recordSuggestionFeedback({
        ownerId,
        suggestionId: params.suggestion.id,
        observation: obs,
        observationId: params.suggestion.observationId,
        label: params.suggestion.title,
        sourceMioIds: params.suggestion.sourceMioIds,
        action: params.action,
        correctedText: params.correctedText,
        correctedScope: params.correctedScope,
        note: params.note,
        projectId: activeProjectId,
      });
      invalidateIntelligenceCache(ownerId);
      setRevision((r) => r + 1);
    },
    [ownerId, bundle.observations, activeProjectId]
  );

  const exploreSuggestionInScry = useCallback(
    (suggestion: MimiSuggestion) => {
      const exploreAction = suggestion.actions.find((a) => a.type === 'explore_scry');
      const ctx = exploreAction?.scryContext;
      if (ctx) {
        savePendingScryInquiryContext(ownerId, ctx);
      }
      onExploreInScry?.(ctx?.querySeed || suggestion.title, ctx);
    },
    [ownerId, onExploreInScry]
  );

  const openEvidenceDrawer = useCallback(
    (suggestion: MimiSuggestion) => {
      const obs = bundle.observations.find((o) => o.id === suggestion.observationId);
      setInspectingTarget({ suggestion, observation: obs });
    },
    [bundle.observations]
  );

  const closeEvidenceDrawer = useCallback(() => {
    setInspectingTarget(null);
  }, []);

  return {
    ownerId,
    suggestions,
    observations: bundle.observations,
    preferences: bundle.preferences,
    workspaceData,
    inspectingTarget,
    openEvidenceDrawer,
    closeEvidenceDrawer,
    submitFeedback,
    exploreSuggestionInScry,
    refresh: () => {
      invalidateIntelligenceCache(ownerId);
      setRevision((r) => r + 1);
    },
  };
}
