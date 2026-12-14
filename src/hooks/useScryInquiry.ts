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
  invalidateIntelligenceCache,
} from '../services/aestheticIntelligenceService';
import {
  clearPendingScryInquiryContext,
  loadIntelligencePreferences,
  loadPendingScryInquiryContext,
} from '../utils/intelligencePrivacy';
import {
  compileScryInitializationPlan,
  mapIntuitionModeToLegacyScryMode,
} from '../utils/scryInquiryCompiler';
import type {
  IntuitionDiscoveryMode,
  ScryInquiryContext,
  ScryInquiryStarter,
} from '../types/aestheticIntelligence';

export interface UseScryInquiryOptions {
  explicitIncomingQuery?: string;
  incomingContext?: ScryInquiryContext | null;
  activeProject?: { id: string; title: string; seedPrompt?: string } | null;
}

export function useScryInquiry(options: UseScryInquiryOptions) {
  const { explicitIncomingQuery, incomingContext, activeProject } = options;
  const { user, profile } = useUser();
  const ownerId = user?.uid || profile?.uid || 'ghost_user';
  const [revision, setRevision] = useState(0);
  const [discoveryMode, setDiscoveryMode] = useState<IntuitionDiscoveryMode>('bridge');
  const [activeContext, setActiveContext] = useState<ScryInquiryContext | null>(null);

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

  const bundle = useMemo(() => {
    mimiIntelligenceService.setActiveOwner(ownerId);
    const mios = mimiIntelligenceService.getAllMios(ownerId);
    const pocketItems = getLocalPocket(ownerId);
    const zines = getLocalZines(ownerId);
    const scryFindings = getLocalScryFindings(ownerId);
    const graph = getLocalTasteGraph(ownerId);
    const preferences = loadIntelligencePreferences(ownerId);
    return compileAestheticIntelligence({
      ownerId,
      activeProjectId: activeProject?.id,
      activeProjectTitle: activeProject?.title,
      mios,
      pocketItems,
      zines,
      scryFindings,
      tasteNodes: graph.nodes || [],
      tasteEdges: graph.edges || [],
      preferences,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, activeProject?.id, activeProject?.title, revision]);

  const resolvedIncomingContext = useMemo(() => {
    if (incomingContext && incomingContext.ownerId === ownerId) return incomingContext;
    return loadPendingScryInquiryContext(ownerId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ownerId, incomingContext, revision]);

  const initializationPlan = useMemo(() => {
    return compileScryInitializationPlan({
      ownerId,
      explicitIncomingQuery,
      activeProject,
      incomingGraphContext: resolvedIncomingContext,
      observations: bundle.observations,
      excludedBoundaryLabels: bundle.excludedBoundaryLabels,
      preferences: bundle.preferences,
    });
  }, [
    ownerId,
    explicitIncomingQuery,
    activeProject,
    resolvedIncomingContext,
    bundle.observations,
    bundle.excludedBoundaryLabels,
    bundle.preferences,
  ]);

  useEffect(() => {
    if (initializationPlan.activeContext) {
      setActiveContext(initializationPlan.activeContext);
    }
    if (initializationPlan.recommendedMode) {
      setDiscoveryMode(initializationPlan.recommendedMode);
    }
  }, [initializationPlan.activeContext, initializationPlan.recommendedMode]);

  const applyStarter = useCallback((starter: ScryInquiryStarter) => {
    setDiscoveryMode(starter.recommendedMode);
    setActiveContext(starter.context || null);
    return {
      inputs: starter.prompt
        .split('::')
        .map((s) => s.trim())
        .filter(Boolean),
      legacyMode: mapIntuitionModeToLegacyScryMode(starter.recommendedMode),
      discoveryMode: starter.recommendedMode,
    };
  }, []);

  const clearContext = useCallback(() => {
    clearPendingScryInquiryContext(ownerId);
    setActiveContext(null);
  }, [ownerId]);

  return {
    ownerId,
    bundle,
    initializationPlan,
    discoveryMode,
    setDiscoveryMode,
    activeContext,
    setActiveContext,
    applyStarter,
    clearContext,
    excludedBoundaryLabels: bundle.excludedBoundaryLabels,
  };
}
