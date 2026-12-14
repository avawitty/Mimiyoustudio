import { ChamberInterior, MobileBottomSheet } from './ChamberInterior';
import React, { useEffect, useRef, useState, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  TasteEdge,
  TasteEdgeRelation,
  TasteNode,
  TasteNodeType,
  TasteSemanticRing,
} from '../types';
import { useUser } from '../contexts/UserContext';
import { useTheme } from '../contexts/ThemeContext';
import {
  computeNodeWeightBreakdown,
  getLocalDossier,
  getLocalTasteEvents,
  getLocalTasteGraph,
  recordLocalTasteDecision,
  recordLocalTasteEvent,
  reconcileAccountTasteGraph,
  saveLocalTasteGraph,
} from '../services/localArchive';
import {
  fetchTasteEventsFromCloud,
  fetchTasteGraphFromCloud,
  isCloudUser,
  syncTasteGraphToCloud,
} from '../services/firebase';
import { mergeTasteGraphs } from '../utils/tasteLedger';
import { filterPositiveTasteNodes } from '../utils/zineLogic';
import {
  describeTasteGraphNodeSummary,
  PocketObjectHandoff,
  isPocketHandoffValidForOwner,
  findMatchingTasteNodeForHandoff,
} from '../utils/interiorContinuity';
import { MioApprovalGatewayModal } from './MioApprovalGatewayModal';
import { mimiIntelligenceService } from '../services/mimiIntelligenceService';
import { useTasteObservations } from '../hooks/useTasteObservations';
import { TasteOverview } from './intelligence/TasteOverview';
import { SuggestionEvidenceDrawer } from './intelligence/SuggestionEvidenceDrawer';
import { IntelligenceMemorySettings } from './intelligence/IntelligenceMemorySettings';
import { buildScryContextFromTasteGraphNode } from '../utils/scryInquiryCompiler';
import { savePendingScryInquiryContext } from '../utils/intelligencePrivacy';
import type { ScryInquiryContext } from '../types/aestheticIntelligence';
import {
  Check,
  Compass,
  Filter,
  GitBranch,
  Layers,
  List,
  Network,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';

interface TasteGraphChamberProps {
  onExploreInScry?: (query: string, context?: ScryInquiryContext) => void;
  onCreateBriefInStudio?: (promptSeed: string) => void;
  incomingPocketHandoff?: PocketObjectHandoff | null;
  onClearPocketHandoff?: () => void;
}

const NODE_TYPE_LABELS: Record<TasteNodeType, string> = {
  cultural_reference: 'Cultural Reference',
  artist: 'Artist / Maker',
  motif: 'Visual Motif',
  color_material: 'Color & Material',
  archetype: 'Archetype',
  zine: 'Zine / Monograph',
  plate: 'Visual Plate',
  saved_asset: 'Account Artifact',
  approved_style: 'Approved Style DNA',
  rejected_characteristic: 'Excluded Boundary',
};

const SEMANTIC_RING_META: Record<
  TasteSemanticRing,
  { label: string; radius3d: number; radius2d: number; description: string }
> = {
  core: {
    label: 'Ring 01 · Core Identity & Tailor DNA',
    radius3d: 1.8,
    radius2d: 65,
    description: 'Identity Vault avatar, approved style DNA, and Celestial calibration.',
  },
  artifacts: {
    label: 'Ring 02 · Account Artifacts (Zines, Wardrobe, Specimens)',
    radius3d: 3.4,
    radius2d: 120,
    description: 'Published Continuum issues, Saved Edits, Wardrobe garments, looks, and Specimens.',
  },
  references: {
    label: 'Ring 03 · Cultural Lineages, Scry & Darkroom',
    radius3d: 4.8,
    radius2d: 165,
    description: 'Approved Anchors, Scry cultural references, and Darkroom optical recipes.',
  },
  boundary: {
    label: 'Ring 04 · Excluded Boundaries (Not Me)',
    radius3d: 6.0,
    radius2d: 205,
    description: 'Explicitly rejected aesthetics quarantined from positive generation.',
  },
};

const CHAMBER_LABELS: Record<string, string> = {
  identity: 'Identity Vault',
  tailor: 'Tailor & Celestial',
  zine: 'Continuum Zine',
  edit: 'The Edit (Chamber 10)',
  wardrobe: 'The Wardrobe',
  specimen: 'Pocket Cabinet',
  anchor: 'Approved Anchor',
  scry: 'Scry Research',
  darkroom: 'Darkroom Lab',
};

export const TasteGraphChamber: React.FC<TasteGraphChamberProps> = ({
  onExploreInScry,
  onCreateBriefInStudio,
  incomingPocketHandoff,
  onClearPocketHandoff,
}) => {
  const { user, profile } = useUser();
  const { resolvedMode, currentPalette } = useTheme();
  const isDark = resolvedMode === 'dark' || Boolean(currentPalette?.isDark);
  const uid = user?.uid || profile?.uid || 'ghost_user';

  const validPocketHandoff = isPocketHandoffValidForOwner(incomingPocketHandoff, uid)
    ? incomingPocketHandoff
    : null;

  const [graph, setGraph] = useState<{ nodes: TasteNode[]; edges: TasteEdge[] }>(() =>
    reconcileAccountTasteGraph(uid, profile)
  );
  const [chamberTab, setChamberTab] = useState<'overview' | 'graph' | 'evidence' | 'boundaries'>(() =>
    validPocketHandoff ? 'graph' : 'overview'
  );
  const [viewMode, setViewMode] = useState<'3d' | '2d' | 'list'>(() =>
    typeof window !== 'undefined' && (window.innerWidth < 640 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ? 'list' : '2d'
  );
  const [isMioGatewayOpen, setIsMioGatewayOpen] = useState(false);

  const tasteIntel = useTasteObservations({
    tasteNodes: graph.nodes,
    tasteEdges: graph.edges,
    onExploreInScry,
  });

  const handleStructuredExploreNodeInScry = (node: TasteNode) => {
    const context = buildScryContextFromTasteGraphNode({
      ownerId: uid,
      selectedNode: node,
      allNodes: graph.nodes,
      edges: graph.edges,
    });
    savePendingScryInquiryContext(uid, context);
    onExploreInScry?.(context.querySeed, context);
  };
  const [graphSearchQuery, setGraphSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<TasteNodeType | 'all'>('all');
  const [filterRing, setFilterRing] = useState<TasteSemanticRing | 'all'>('all');
  const [filterApproval, setFilterApproval] = useState<
    'all' | 'approved' | 'proposed' | 'rejected'
  >('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string>(
    () => graph.nodes[0]?.id || 'node_style_porcelain'
  );
  const [mobileNodeSheetOpen, setMobileNodeSheetOpen] = useState(false);
  const evidenceReceiptRef = useRef<HTMLDivElement | null>(null);
  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [newNodeType, setNewNodeType] = useState<TasteNodeType>('cultural_reference');
  const [newEdgeTargetId, setNewEdgeTargetId] = useState<string>('');
  const [newEdgeRelation, setNewEdgeRelation] =
    useState<TasteEdgeRelation>('references');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [cloudGraphSyncState, setCloudGraphSyncState] = useState<
    'local' | 'hydrating' | 'synced'
  >('local');
  const [tasteLedgerCount, setTasteLedgerCount] = useState<number>(
    () => getLocalTasteEvents(uid).length
  );
  const [windowWidth, setWindowWidth] = useState(typeof window !== 'undefined' ? window.innerWidth : 1200);
  const isMobile = windowWidth < 640;

  useEffect(() => {
    const handleResize = () => setWindowWidth(window.innerWidth);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Reactive sync whenever uid or profile updates (local-first + Firestore hydration for verified cloud users)
  useEffect(() => {
    let cancelled = false;
    mimiIntelligenceService.setActiveOwner(uid);
    const reconciled = reconcileAccountTasteGraph(uid, profile);
    setGraph(reconciled);
    setTasteLedgerCount(getLocalTasteEvents(uid).length);
    setSelectedNodeId((prev) =>
      reconciled.nodes.some((n) => n.id === prev)
        ? prev
        : reconciled.nodes[0]?.id || 'node_style_porcelain'
    );

    if (!isCloudUser(uid)) {
      setCloudGraphSyncState('local');
      return () => {
        cancelled = true;
      };
    }

    setCloudGraphSyncState('hydrating');
    Promise.all([
      fetchTasteGraphFromCloud(uid).catch(() => null),
      fetchTasteEventsFromCloud(uid).catch(() => getLocalTasteEvents(uid)),
    ]).then(([cloudGraph, mergedEvents]) => {
      if (cancelled) return;
      setTasteLedgerCount(Array.isArray(mergedEvents) ? mergedEvents.length : 0);
      if (cloudGraph && (cloudGraph.nodes.length > 0 || cloudGraph.edges.length > 0)) {
        const merged = mergeTasteGraphs(getLocalTasteGraph(uid), cloudGraph);
        saveLocalTasteGraph(merged, uid, { skipCloudSync: true });
        const reReconciled = reconcileAccountTasteGraph(uid, profile);
        setGraph(reReconciled);
        setSelectedNodeId((prev) =>
          reReconciled.nodes.some((n) => n.id === prev)
            ? prev
            : reReconciled.nodes[0]?.id || 'node_style_porcelain'
        );
      }
      setCloudGraphSyncState('synced');
    });

    return () => {
      cancelled = true;
    };
  }, [uid, profile]);

  const handleManualReconcile = () => {
    const reconciled = reconcileAccountTasteGraph(uid, profile);
    setGraph(reconciled);
    setTasteLedgerCount(getLocalTasteEvents(uid).length);
    if (isCloudUser(uid)) {
      void syncTasteGraphToCloud(uid, reconciled)
        .then(({ nodesSynced, edgesSynced }) => {
          setCloudGraphSyncState('synced');
          setSyncNotice(
            `Reconciled ${reconciled.nodes.length} nodes & ${reconciled.edges.length} edges · Synced ${nodesSynced} nodes & ${edgesSynced} edges to Firestore.`
          );
        })
        .catch(() => {
          setSyncNotice(
            `Reconciled ${reconciled.nodes.length} nodes & ${reconciled.edges.length} edges locally (cloud sync deferred).`
          );
        });
    } else {
      setSyncNotice(
        `Reconciled ${reconciled.nodes.length} nodes & ${reconciled.edges.length} edges across Identity Vault, Wardrobe, Zines, Specimens, Anchors, Scry & Darkroom.`
      );
    }
    setTimeout(() => setSyncNotice(null), 4000);
  };

  const resolveSemanticRing = (n: TasteNode): TasteSemanticRing => {
    if (
      n.nodeType === 'rejected_characteristic' ||
      n.approvalState === 'rejected'
    ) {
      return 'boundary';
    }
    if (n.semanticRing) return n.semanticRing;
    if (n.nodeType === 'approved_style' || n.nodeType === 'archetype') {
      return 'core';
    }
    if (
      n.nodeType === 'zine' ||
      n.nodeType === 'saved_asset' ||
      n.nodeType === 'plate'
    ) {
      return 'artifacts';
    }
    return 'references';
  };

  const filteredNodes = useMemo(() => {
    const q = graphSearchQuery.trim().toLowerCase();
    return graph.nodes.filter((n) => {
      if (filterType !== 'all' && n.nodeType !== filterType) return false;
      if (filterRing !== 'all' && resolveSemanticRing(n) !== filterRing) return false;
      if (filterApproval === 'approved') {
        if (!(n.approvalState === 'approved' || n.approvalState === 'applied')) return false;
      } else if (filterApproval === 'proposed') {
        if (n.approvalState !== 'proposed') return false;
      } else if (filterApproval === 'rejected') {
        if (!(n.approvalState === 'rejected' || n.nodeType === 'rejected_characteristic')) return false;
      }
      if (q) {
        const hay = `${n.label} ${n.subtitle || ''} ${n.description || ''} ${n.provenanceNote || ''} ${n.sourceChamber || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [graph.nodes, filterType, filterRing, filterApproval, graphSearchQuery]);

  const filteredEdges = useMemo(() => {
    const nodeIds = new Set(filteredNodes.map((n) => n.id));
    return graph.edges.filter(
      (e) => nodeIds.has(e.sourceNodeId) && nodeIds.has(e.targetNodeId)
    );
  }, [graph.edges, filteredNodes]);

  const proposedNodes = useMemo(
    () => graph.nodes.filter((n) => n.approvalState === 'proposed'),
    [graph.nodes]
  );

  const selectedNode =
    graph.nodes.find((n) => n.id === selectedNodeId) || filteredNodes[0] || null;

  const selectedBreakdown = useMemo(() => {
    if (!selectedNode) return null;
    if (selectedNode.weightBreakdown) return selectedNode.weightBreakdown;
    return computeNodeWeightBreakdown(
      selectedNode,
      graph.edges,
      getLocalDossier(uid)
    );
  }, [selectedNode, graph.edges, uid]);

  const positiveInfluenceCount = useMemo(
    () => filterPositiveTasteNodes(graph.nodes).length,
    [graph.nodes]
  );

  // Chamber ingestion counts
  const chamberSummary = useMemo(() => {
    const counts = {
      core: 0,
      artifacts: 0,
      references: 0,
      boundary: 0,
    };
    graph.nodes.forEach((n) => {
      counts[resolveSemanticRing(n)] += 1;
    });
    return counts;
  }, [graph.nodes]);

  // Deterministic 3D coordinates grouped by Semantic Domain Rings
  const nodePositions = useMemo(() => {
    const map = new Map<string, [number, number, number]>();
    const rings: Record<TasteSemanticRing, TasteNode[]> = {
      core: [],
      artifacts: [],
      references: [],
      boundary: [],
    };
    filteredNodes.forEach((n) => {
      rings[resolveSemanticRing(n)].push(n);
    });

    (Object.keys(rings) as TasteSemanticRing[]).forEach((ringKey) => {
      const list = rings[ringKey];
      const baseRadius = SEMANTIC_RING_META[ringKey].radius3d;
      list.forEach((node, idx) => {
        if (ringKey === 'core' && idx === 0) {
          map.set(node.id, [0, 0, 0]);
          return;
        }
        const angle = (idx / Math.max(list.length, 1)) * Math.PI * 2;
        const verticalOffset =
          ringKey === 'core'
            ? 0.35 * Math.sin(angle * 2)
            : ringKey === 'artifacts'
            ? 0.55 * Math.cos(angle * 1.5)
            : ringKey === 'references'
            ? -0.45 * Math.sin(angle * 2)
            : 0.7 * Math.cos(angle);
        const x = Number((baseRadius * Math.cos(angle)).toFixed(2));
        const y = Number(verticalOffset.toFixed(2));
        const z = Number((baseRadius * Math.sin(angle)).toFixed(2));
        map.set(node.id, [x, y, z]);
      });
    });

    return map;
  }, [filteredNodes]);

  // Deterministic 2D Constellation coordinates grouped by Semantic Domain Rings
  const nodePositions2D = useMemo(() => {
    const map = new Map<string, { x: number; y: number; ring: TasteSemanticRing }>();
    const rings: Record<TasteSemanticRing, TasteNode[]> = {
      core: [],
      artifacts: [],
      references: [],
      boundary: [],
    };
    filteredNodes.forEach((n) => {
      rings[resolveSemanticRing(n)].push(n);
    });

    (Object.keys(rings) as TasteSemanticRing[]).forEach((ringKey) => {
      const list = rings[ringKey];
      const radius = SEMANTIC_RING_META[ringKey].radius2d;
      list.forEach((node, idx) => {
        if (ringKey === 'core' && idx === 0) {
          map.set(node.id, { x: 420, y: 260, ring: ringKey });
          return;
        }
        const totalInRing = Math.max(list.length, 1);
        const angleOffset =
          ringKey === 'core'
            ? 0
            : ringKey === 'artifacts'
            ? 0.35
            : ringKey === 'references'
            ? 0.7
            : 1.05;
        const angle =
          angleOffset + (idx / totalInRing) * Math.PI * 2;
        
        // Match exact aspect ratio (1.25 for rx, 0.92 for ry) of the visual ring ellipse
        const dR = (idx % 2 === 0 ? 1 : 1.06);
        const x = 420 + Math.cos(angle) * radius * 1.25 * dR;
        const y = 260 + Math.sin(angle) * radius * 0.92 * dR;
        map.set(node.id, { x, y, ring: ringKey });
      });
    });

    return map;
  }, [filteredNodes]);

  // Three.js 3D Spatial Graph with Semantic Domain Rings & Theme-Aware Dark/Light Mode
  useEffect(() => {
    if (viewMode !== '3d' || !canvasRef.current) return;
    const canvas = canvasRef.current;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        antialias: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setViewMode('2d');
      return;
    }

    const gl = renderer.getContext();
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
      : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software/i.test(rendererStr);

    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.shadowMap.enabled = !isSoftwareGl;

    const width = canvas.parentElement?.clientWidth || 720;
    const height = canvas.parentElement?.clientHeight || 480;
    renderer.setSize(width, height, false);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(isDark ? '#0D0C0D' : '#F7F4EE');

    if (!isSoftwareGl) {
      const pmrem = new THREE.PMREMGenerator(renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    } else {
      scene.add(
        new THREE.HemisphereLight(
          0xffffff,
          isDark ? 0x18181b : 0x78716c,
          isDark ? 1.35 : 1.2
        )
      );
      const dirLight = new THREE.DirectionalLight(0xffffff, 1.4);
      dirLight.position.set(5, 8, 6);
      scene.add(dirLight);
    }

    const camera = new THREE.PerspectiveCamera(isMobile ? 58 : 48, width / height, 0.1, 100);
    camera.position.set(0, isMobile ? 5.2 : 3.8, isMobile ? 13.5 : 10.6);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;

    const group = new THREE.Group();
    scene.add(group);

    // 4 Semantic Domain Orbital Rings
    const ringConfigs: Array<{ radius: number; color: number; opacity: number }> = [
      { radius: 1.8, color: 0x109e6c, opacity: isDark ? 0.45 : 0.4 },
      { radius: 3.4, color: isDark ? 0x52525b : 0xa8a29e, opacity: 0.38 },
      { radius: 4.8, color: isDark ? 0x3f3f46 : 0xd6cebe, opacity: 0.35 },
      { radius: 6.0, color: 0xdc2626, opacity: 0.25 },
    ];
    ringConfigs.forEach((rc) => {
      const ringGeo = new THREE.RingGeometry(rc.radius - 0.02, rc.radius + 0.02, 72);
      const ringMat = new THREE.MeshBasicMaterial({
        color: rc.color,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: rc.opacity,
      });
      const ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.rotation.x = Math.PI / 2;
      group.add(ringMesh);
    });

    // Edges
    filteredEdges.forEach((edge) => {
      const p1 = nodePositions.get(edge.sourceNodeId);
      const p2 = nodePositions.get(edge.targetNodeId);
      if (!p1 || !p2) return;
      const points = [new THREE.Vector3(...p1), new THREE.Vector3(...p2)];
      const lineGeo = new THREE.BufferGeometry().setFromPoints(points);
      const isApproved = edge.approvalState === 'approved';
      const isRejected = edge.approvalState === 'rejected';
      const lineMat = new THREE.LineBasicMaterial({
        color: isRejected
          ? 0xdc2626
          : isApproved
          ? 0x109e6c
          : isDark
          ? 0x71717a
          : 0xa8a29e,
        transparent: true,
        opacity: isApproved ? 0.72 : 0.42,
      });
      const line = new THREE.Line(lineGeo, lineMat);
      group.add(line);
    });

    // Nodes
    const nodeMeshes: THREE.Mesh[] = [];
    filteredNodes.forEach((node) => {
      const pos = nodePositions.get(node.id) || [0, 0, 0];
      const isSelected = node.id === selectedNodeId;
      const isApproved =
        node.approvalState === 'approved' || node.approvalState === 'applied';
      const isProposed = node.approvalState === 'proposed';
      const isRejected =
        node.nodeType === 'rejected_characteristic' ||
        node.approvalState === 'rejected';

      const radius = isMobile
        ? (isSelected ? 0.36 : 0.18 + (node.weight || 5) * 0.012)
        : (isSelected ? 0.44 : 0.24 + (node.weight || 5) * 0.016);
      const geo = isRejected
        ? new THREE.OctahedronGeometry(radius, 0)
        : isProposed
        ? new THREE.DodecahedronGeometry(radius, 0)
        : new THREE.SphereGeometry(
            radius,
            isSoftwareGl ? 16 : 32,
            isSoftwareGl ? 12 : 24
          );

      const colorHex = isRejected
        ? '#DC2626'
        : isProposed
        ? '#D97706'
        : isSelected
        ? '#109E6C'
        : isApproved
        ? '#0D7A53'
        : node.colorHex || (isDark ? '#E4E4E7' : '#141413');

      const mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(colorHex),
        roughness: isSelected ? 0.15 : 0.28,
        metalness: isSelected ? 0.25 : 0.15,
        emissive: isSelected ? new THREE.Color('#109E6C') : new THREE.Color('#000000'),
        emissiveIntensity: isSelected ? 0.25 : 0,
      });

      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      mesh.userData = { nodeId: node.id };
      group.add(mesh);
      nodeMeshes.push(mesh);
    });

    let rafId = 0;
    const renderScene = () => {
      rafId = 0;
      if (!isSoftwareGl) controls.update();
      renderer.render(scene, camera);
    };

    const requestRender = () => {
      if (!rafId) rafId = requestAnimationFrame(renderScene);
    };

    controls.addEventListener('change', requestRender);

    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const handlePointerDown = (ev: MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(nodeMeshes, false);
      if (hits.length > 0 && hits[0].object.userData?.nodeId) {
        setSelectedNodeId(hits[0].object.userData.nodeId);
      }
    };
    canvas.addEventListener('click', handlePointerDown);

    const handleResize = () => {
      if (!canvas.parentElement) return;
      const w = canvas.parentElement.clientWidth;
      const h = canvas.parentElement.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      requestRender();
    };
    window.addEventListener('resize', handleResize);

    requestRender();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      controls.removeEventListener('change', requestRender);
      canvas.removeEventListener('click', handlePointerDown);
      window.removeEventListener('resize', handleResize);
      controls.dispose();
      renderer.dispose();
    };
  }, [viewMode, filteredNodes, filteredEdges, nodePositions, selectedNodeId, isDark]);

  const handleNodeDecision = (
    nodeId: string,
    decision: 'approved' | 'rejected'
  ) => {
    const now = Date.now();
    const dossier = getLocalDossier(uid);
    const nextNodes = graph.nodes.map((n) => {
      if (n.id !== nodeId) return n;
      const updatedNode: TasteNode = {
        ...n,
        approvalState: decision,
        source: 'user_stated',
        nodeType:
          decision === 'rejected' ? 'rejected_characteristic' : n.nodeType,
        semanticRing:
          decision === 'rejected'
            ? 'boundary'
            : n.semanticRing === 'boundary'
            ? 'references'
            : n.semanticRing,
        updatedAt: now,
      };
      const breakdown = computeNodeWeightBreakdown(
        updatedNode,
        graph.edges,
        dossier
      );
      return {
        ...updatedNode,
        weightBreakdown: breakdown,
        weight: decision === 'rejected' ? 2 : Math.max(5, Math.round(breakdown.total / 10)),
      };
    });
    const nextGraph = { ...graph, nodes: nextNodes };
    setGraph(nextGraph);
    saveLocalTasteGraph(nextGraph, uid);
    recordLocalTasteDecision(
      {
        id: `dec_node_${now}`,
        ownerId: uid,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: decision,
        visibility: 'private',
        targetType: 'taste_node',
        targetId: nodeId,
        decision,
      },
      uid
    );
    setTasteLedgerCount(getLocalTasteEvents(uid).length);
  };

  const handleAddManualNode = () => {
    if (!newNodeLabel.trim()) return;
    const now = Date.now();
    const isRejected = newNodeType === 'rejected_characteristic';
    const semanticRing: TasteSemanticRing = isRejected
      ? 'boundary'
      : newNodeType === 'approved_style' || newNodeType === 'archetype'
      ? 'core'
      : newNodeType === 'zine' || newNodeType === 'saved_asset'
      ? 'artifacts'
      : 'references';

    const newNode: TasteNode = {
      id: `node_${now}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: isRejected ? 'rejected' : 'approved',
      visibility: 'private',
      nodeType: newNodeType,
      label: newNodeLabel.trim(),
      subtitle: NODE_TYPE_LABELS[newNodeType],
      description: 'Added manually by curator in the Taste Graph chamber.',
      colorHex: isRejected ? '#DC2626' : '#109E6C',
      provenanceNote: 'User-stated manual Taste Graph node.',
      accessionCode: `CUR.${String(now).slice(-4)}`,
      semanticRing,
      weight: isRejected ? 2 : 9,
    };

    const nextEdges = [...graph.edges];
    if (selectedNode && selectedNode.id !== newNode.id) {
      nextEdges.push({
        id: `edge_${now}`,
        ownerId: uid,
        createdAt: now,
        updatedAt: now,
        schemaVersion: 1,
        source: 'user_stated',
        approvalState: 'approved',
        visibility: 'private',
        sourceNodeId: newNode.id,
        targetNodeId: selectedNode.id,
        relation: newEdgeRelation,
        rationale: `Manually linked (${newEdgeRelation}) by curator.`,
      });
    }

    const breakdown = computeNodeWeightBreakdown(
      newNode,
      nextEdges,
      getLocalDossier(uid)
    );
    newNode.weightBreakdown = breakdown;

    const nextGraph = {
      nodes: [newNode, ...graph.nodes],
      edges: nextEdges,
    };
    setGraph(nextGraph);
    saveLocalTasteGraph(nextGraph, uid);
    recordLocalTasteEvent(
      {
        id: `te_node_${now}`,
        gesture: 'evolve',
        polarity: isRejected ? 'negative' : 'positive',
        origin: isRejected ? 'user_rejected' : 'user_confirmed',
        approvalState: isRejected ? 'rejected' : 'approved',
        targetType: newNodeType,
        targetId: newNode.id,
        label: newNode.label,
        note: `Curator added ${NODE_TYPE_LABELS[newNodeType]} node to Taste Graph.`,
        sourceChamber: 'identity',
        fragmentIds: [newNode.id],
        dimensionTags: [newNode.label, newNodeType],
        weight: isRejected ? -1 : 1.15,
        createdAt: now,
        updatedAt: now,
      },
      uid
    );
    setTasteLedgerCount(getLocalTasteEvents(uid).length);
    setSelectedNodeId(newNode.id);
    setNewNodeLabel('');
  };

  const matchedPocketHandoffNode = useMemo(
    () =>
      validPocketHandoff
        ? findMatchingTasteNodeForHandoff(graph.nodes, validPocketHandoff)
        : null,
    [graph.nodes, validPocketHandoff]
  );

  useEffect(() => {
    if (!validPocketHandoff || !matchedPocketHandoffNode) return;
    setSelectedNodeId(matchedPocketHandoffNode.id);
    setGraphSearchQuery('');
    setFilterType('all');
    setFilterRing('all');
    setFilterApproval('all');
  }, [validPocketHandoff?.handoffId, matchedPocketHandoffNode?.id]);

  const handleAnchorPocketHandoffAsProposed = () => {
    if (!validPocketHandoff) return;
    const existing = findMatchingTasteNodeForHandoff(graph.nodes, validPocketHandoff);
    if (existing) {
      setSelectedNodeId(existing.id);
      return;
    }

    const now = Date.now();
    const mappedType: TasteNodeType =
      validPocketHandoff.sourceType === 'image'
        ? 'saved_asset'
        : validPocketHandoff.sourceType === 'palette'
        ? 'color_material'
        : validPocketHandoff.sourceType === 'zine_card'
        ? 'zine'
        : 'cultural_reference';

    const proposedNode: TasteNode = {
      id: `node_pocket_${validPocketHandoff.sourcePocketId}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'proposed',
      visibility: 'private',
      nodeType: mappedType,
      label: validPocketHandoff.title,
      subtitle: validPocketHandoff.artifactTypeLabel,
      description:
        validPocketHandoff.excerpt ||
        'Proposed reference staged from The Pocket for relationship inspection.',
      colorHex: '#7C6FA6',
      provenanceNote: `Staged from Pocket record ${validPocketHandoff.sourcePocketId} · Proposed only until explicitly approved.`,
      linkedEntityId: validPocketHandoff.sourcePocketId,
      thumbnailUrl: validPocketHandoff.imageUrl || undefined,
      sourceChamber: 'specimen',
      accessionCode: `PKT.${String(now).slice(-4)}`,
      semanticRing: 'artifacts',
      weight: 4,
    };

    const nextEdges = [...graph.edges];
    const breakdown = computeNodeWeightBreakdown(
      proposedNode,
      nextEdges,
      getLocalDossier(uid)
    );
    proposedNode.weightBreakdown = breakdown;

    const nextGraph = {
      nodes: [proposedNode, ...graph.nodes],
      edges: nextEdges,
    };
    setGraph(nextGraph);
    saveLocalTasteGraph(nextGraph, uid);
    setSelectedNodeId(proposedNode.id);
    setFilterApproval('all');
    setFilterRing('all');
    setFilterType('all');
    setGraphSearchQuery('');
    setSyncNotice(
      `Anchored "${validPocketHandoff.title}" as a proposed node from Pocket. Review and approve explicitly before it can influence generation.`
    );
  };

  const handleLinkToTarget = () => {
    if (!selectedNode || !newEdgeTargetId || selectedNode.id === newEdgeTargetId)
      return;
    const now = Date.now();
    const edge: TasteEdge = {
      id: `edge_${now}`,
      ownerId: uid,
      createdAt: now,
      updatedAt: now,
      schemaVersion: 1,
      source: 'user_stated',
      approvalState: 'approved',
      visibility: 'private',
      sourceNodeId: selectedNode.id,
      targetNodeId: newEdgeTargetId,
      relation: newEdgeRelation,
      rationale: `Explicitly linked (${newEdgeRelation}) by curator.`,
    };
    const nextGraph = { ...graph, edges: [edge, ...graph.edges] };
    setGraph(nextGraph);
    saveLocalTasteGraph(nextGraph, uid);
  };

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return graph.edges.filter(
      (e) =>
        e.sourceNodeId === selectedNode.id || e.targetNodeId === selectedNode.id
    );
  }, [graph.edges, selectedNode]);

  const isSignedInCloudAccount = Boolean(
    user && !user.isAnonymous && !uid.startsWith('ghost_')
  );

  const selectedNodeDescriptor = useMemo(() => {
    if (!selectedNode) return null;
    return describeTasteGraphNodeSummary({
      node: selectedNode,
      connectedEdgeCount: connectedEdges.length,
      isSignedInCloudAccount,
    });
  }, [selectedNode, connectedEdges.length, isSignedInCloudAccount]);

  return (
    <ChamberInterior chamber="graph" className="w-full max-w-7xl mx-auto px-3 sm:px-6 md:px-12 pt-4 sm:pt-8 pb-8 sm:pb-12 space-y-4 sm:space-y-6 overflow-x-hidden">
      {/* Header */}
      <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-nous-border pb-6">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
            <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
              CHAMBER 04 · OBSERVATORY · VISUAL TASTE CARTOGRAPHY
            </span>
            <span aria-hidden="true">·</span>
            <span>
              ACCOUNT: @{profile?.handle || uid.slice(0, 8)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {positiveInfluenceCount} APPROVED SIGNALS · {graph.edges.length} EDGES
            </span>
          </div>
          <h1 className="font-serif italic text-3xl sm:text-6xl text-nous-text tracking-tight">
            Taste Graph.
          </h1>
          <p className="font-sans text-xs text-nous-subtle max-w-2xl">
            Inspect and organize relationships across Identity Vault, Tailor, Continuum zines, Edits, Wardrobe, Pocket, Anchors, Scry, and Darkroom. Proposed inferences stay distinct and never steer generation until explicitly approved.
          </p>
        </div>

        {/* View Mode Switcher + Reconcile Button */}
        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto w-full sm:w-auto">
          <button
            type="button"
            onClick={handleManualReconcile}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-nous-border bg-nous-surface text-nous-text hover:border-[#109E6C] font-mono text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RefreshCw size={12} className="text-[#109E6C]" />
            <span>Reconcile Account Signals</span>
          </button>

          <button
            type="button"
            onClick={() => setIsMioGatewayOpen(true)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300 font-mono text-[10px] font-bold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-colors cursor-pointer hover:bg-amber-500/20"
          >
            <Shield size={12} />
            <span>MIO Consent Gateway ({mimiIntelligenceService.getPendingProposals(uid).length})</span>
          </button>

          <div
            data-testid="taste-graph-view-switcher"
            role="group"
            aria-label="Taste Graph Visualization Mode"
            className="inline-flex items-center gap-1 p-1 rounded-xl bg-nous-surface border border-nous-border"
          >
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg font-sans text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-[#109E6C] text-white'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <List size={12} />
              <span>LEDGER</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('2d')}
              aria-pressed={viewMode === '2d'}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg font-sans text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === '2d'
                  ? 'bg-[#109E6C] text-white'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <GitBranch size={12} />
              <span>2D CONSTELLATION</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('3d')}
              aria-pressed={viewMode === '3d'}
              className={`min-h-[38px] px-3 py-1.5 rounded-lg font-sans text-[10px] font-semibold uppercase tracking-[0.16em] flex items-center gap-1.5 transition-all cursor-pointer ${
                viewMode === '3d'
                  ? 'bg-[#109E6C] text-white'
                  : 'text-nous-subtle hover:text-nous-text'
              }`}
            >
              <Network size={12} />
              <span>3D RINGS</span>
            </button>
          </div>
        </div>
      </header>

      {/* Observatory Persistence & Non-WebGL Accessibility Bar */}
      <div
        data-testid="taste-graph-observatory-status"
        className="paper-card rounded-2xl border border-nous-border/80 bg-nous-surface/90 px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2"
      >
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-nous-subtle tabular-nums">
          <span className="px-2.5 py-0.5 rounded-full bg-nous-base border border-nous-border text-nous-text font-semibold uppercase tracking-[0.14em]">
            {isSignedInCloudAccount
              ? cloudGraphSyncState === 'synced'
                ? 'Cloud Taste Graph · Firestore Synced'
                : cloudGraphSyncState === 'hydrating'
                ? 'Cloud Taste Graph · Hydrating…'
                : 'Cloud Account · Local Graph'
              : 'Guest Workspace Graph · Device Local'}
          </span>
          <span aria-hidden="true">·</span>
          <span>
            {positiveInfluenceCount} Approved · {proposedNodes.length} Proposed · {chamberSummary.boundary} Excluded · {tasteLedgerCount} Ledger Events
          </span>
        </div>
        <p className="font-sans text-[11px] text-nous-subtle">
          Full relationship data remains accessible in Ledger and 2D Constellation views without WebGL.
        </p>
      </div>

      {/* Top-Level Editorial Navigation: Overview | Graph | Evidence | Boundaries */}
      <nav
        data-testid="taste-graph-top-tabs"
        role="tablist"
        aria-label="Taste Graph Sections"
        className="flex flex-wrap items-center gap-1 border-b border-nous-border pb-2"
      >
        {(
          [
            { id: 'overview', label: 'Overview' },
            { id: 'graph', label: 'Graph' },
            { id: 'evidence', label: `Evidence (${tasteIntel.bundle.observations.length})` },
            { id: 'boundaries', label: `Boundaries & Settings (${chamberSummary.boundary})` },
          ] as const
        ).map((tab) => {
          const active = chamberTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setChamberTab(tab.id)}
              className={`px-4 py-2 text-xs font-mono uppercase tracking-[0.16em] border-b-2 transition-colors cursor-pointer ${
                active
                  ? 'border-[#109E6C] text-nous-text font-semibold'
                  : 'border-transparent text-nous-subtle hover:text-nous-text'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* EDITORIAL OVERVIEW TAB */}
      {chamberTab === 'overview' && (
        <TasteOverview
          bundle={tasteIntel.bundle}
          onOpenGraphView={() => setChamberTab('graph')}
          onExploreInScry={tasteIntel.exploreObservationInScry}
          onInspectEvidence={(obs) => tasteIntel.setInspectingObservation(obs)}
          onFeedback={(obs, action, details) => {
            void tasteIntel.actOnObservation({
              observation: obs,
              action,
              correctedText: details?.correctedText,
              correctedScope: details?.correctedScope,
              note: details?.note,
            });
          }}
        />
      )}

      {/* EVIDENCE LEDGER TAB */}
      {chamberTab === 'evidence' && (
        <section data-testid="taste-evidence-tab" className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b border-nous-border">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-nous-subtle">
                Inspectable observations &amp; provenance
              </p>
              <h2 className="mt-1 font-serif text-2xl text-nous-text">Evidence Ledger</h2>
            </div>
            <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
              Every observation is inspectable, correctable, and reversible
            </span>
          </div>
          {tasteIntel.bundle.observations.length === 0 ? (
            <p className="text-xs text-nous-subtle py-6">
              No active observations right now. Save references across Pocket, Scry, or Studio, or review pending proposals in the MIO Consent Gateway.
            </p>
          ) : (
            <div className="divide-y divide-nous-border border-y border-nous-border">
              {tasteIntel.bundle.observations.map((obs) => (
                <article key={obs.id} className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-mono uppercase tracking-[0.14em] text-nous-subtle">
                      <span>{obs.type}</span>
                      <span aria-hidden="true">·</span>
                      <span>{obs.evidenceStrengthLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{obs.scope === 'personal' ? 'Personal taste' : 'Project context'}</span>
                    </div>
                    <h3 className="mt-1 font-serif text-lg text-nous-text">
                      {obs.correctedLabel || obs.label}
                    </h3>
                    <p className="mt-1 text-xs text-nous-subtle">
                      {obs.correctedSummary || obs.summary}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 text-[10px] font-mono uppercase tracking-[0.14em] shrink-0">
                    <button
                      type="button"
                      onClick={() => tasteIntel.setInspectingObservation(obs)}
                      className="px-3 py-1.5 border border-nous-border hover:border-nous-text transition-colors cursor-pointer"
                    >
                      Why this?
                    </button>
                    <button
                      type="button"
                      onClick={() => tasteIntel.exploreObservationInScry(obs)}
                      className="px-3 py-1.5 border border-[#109E6C]/50 text-[#0D7A53] dark:text-emerald-300 hover:border-[#109E6C] transition-colors cursor-pointer"
                    >
                      Explore in Scry
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* BOUNDARIES & INTELLIGENCE SETTINGS TAB */}
      {chamberTab === 'boundaries' && (
        <div data-testid="taste-boundaries-tab" className="space-y-8">
          <IntelligenceMemorySettings
            preferences={tasteIntel.bundle.preferences}
            suppressions={tasteIntel.workspaceData.suppressions}
            feedbackHistory={tasteIntel.workspaceData.feedbackHistory}
            pendingProposalCount={mimiIntelligenceService.getPendingProposals(uid).length}
            confirmedSignatureCount={tasteIntel.bundle.confirmedSignatures.length}
            onUpdatePreferences={tasteIntel.updatePreferences}
            onRestoreSuppression={tasteIntel.restoreSuppression}
            onOpenMioGateway={() => setIsMioGatewayOpen(true)}
            onJumpToOverview={() => setChamberTab('overview')}
          />

          <section className="space-y-3">
            <div className="pb-2 border-b border-nous-border">
              <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-nous-subtle">
                Ring 04 · Quarantined aesthetics
              </p>
              <h3 className="mt-1 font-serif text-xl text-nous-text">
                Explicit Boundaries ({tasteIntel.bundle.excludedBoundaryLabels.length})
              </h3>
            </div>
            {tasteIntel.bundle.excludedBoundaryLabels.length === 0 ? (
              <p className="text-xs text-nous-subtle">
                No explicit boundaries marked yet. Mark any node as Excluded in the Graph tab to quarantine it from suggestions and Scry Disrupt mode.
              </p>
            ) : (
              <ul className="divide-y divide-nous-border border-y border-nous-border text-xs">
                {tasteIntel.bundle.excludedBoundaryLabels.map((label) => (
                  <li key={label} className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-medium text-nous-text">{label}</span>
                    <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-rose-500">
                      Excluded across suggestions &amp; Disrupt
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}

      {/* INTERACTIVE GRAPH WORKSPACE (visible when Graph tab is active) */}
      <div className={chamberTab === 'graph' ? 'space-y-4 sm:space-y-6' : 'hidden'}>

      {validPocketHandoff && (
        <div
          data-testid="taste-graph-pocket-handoff-banner"
          className="paper-card rounded-2xl border border-[#109E6C]/35 bg-[#E6F7F0]/45 dark:bg-emerald-950/30 px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            {validPocketHandoff.hasMedia && validPocketHandoff.imageUrl && (
              <img
                src={validPocketHandoff.imageUrl}
                alt={validPocketHandoff.title}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-xl object-cover border border-nous-border shrink-0"
              />
            )}
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em]">
                <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold">
                  POCKET REFERENCE FOCUS
                </span>
                <span className="text-nous-subtle">·</span>
                <span className="text-nous-subtle">{validPocketHandoff.sourcePocketId}</span>
              </div>
              <p className="font-serif italic text-base text-nous-text truncate">
                {validPocketHandoff.title}
              </p>
              <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                {matchedPocketHandoffNode
                  ? `Focused matching graph node "${matchedPocketHandoffNode.label}" (${matchedPocketHandoffNode.approvalState || 'approved'}).`
                  : 'No existing Taste Graph node matches this Pocket artifact yet. Your graph has not been mutated automatically.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {matchedPocketHandoffNode ? (
              <button
                type="button"
                onClick={() => setSelectedNodeId(matchedPocketHandoffNode.id)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full border border-[#109E6C]/40 bg-nous-surface text-nous-text font-mono text-[10px] uppercase tracking-[0.14em] hover:border-[#109E6C] transition-colors cursor-pointer"
              >
                Focus node
              </button>
            ) : (
              <button
                type="button"
                data-testid="taste-graph-anchor-handoff-btn"
                onClick={handleAnchorPocketHandoffAsProposed}
                className="min-h-[38px] px-4 py-1.5 rounded-full bg-nous-text text-nous-base font-mono text-[10px] font-semibold uppercase tracking-[0.14em] hover:opacity-90 transition-opacity cursor-pointer"
              >
                Anchor as Proposed Node
              </button>
            )}
            <button
              type="button"
              aria-label="Clear Pocket reference focus"
              onClick={() => onClearPocketHandoff?.()}
              className="min-h-[38px] px-3 py-1.5 rounded-full border border-nous-border bg-nous-surface text-nous-subtle hover:text-nous-text font-mono text-[10px] uppercase tracking-[0.14em] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <X size={12} />
              <span>Clear</span>
            </button>
          </div>
        </div>
      )}

      {syncNotice && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-xl bg-[#E6F7F0] dark:bg-emerald-950/60 border border-[#109E6C]/40 text-[#0D7A53] dark:text-emerald-300 font-mono text-[10px] uppercase tracking-wider flex items-center justify-between"
        >
          <span>{syncNotice}</span>
          <button
            type="button"
            aria-label="Dismiss reconcile notice"
            onClick={() => setSyncNotice(null)}
            className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-full hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Semantic Domain Rings Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        {(
          [
            {
              id: 'core',
              title: '01. Core Identity & DNA',
              count: chamberSummary.core,
              sub: 'Vault Avatar · Tailor · Celestial',
            },
            {
              id: 'artifacts',
              title: '02. Account Artifacts',
              count: chamberSummary.artifacts,
              sub: 'Zines · Edits · Wardrobe · Specimens',
            },
            {
              id: 'references',
              title: '03. Cultural & Optical',
              count: chamberSummary.references,
              sub: 'Anchors · Scry · Darkroom Recipes',
            },
            {
              id: 'boundary',
              title: '04. Excluded',
              count: chamberSummary.boundary,
              sub: 'Boundaries',
            },
          ] as const
        ).map((ring) => {
          const active = filterRing === ring.id;
          return (
            <button
              key={ring.id}
              type="button"
              onClick={() =>
                setFilterRing((prev) => (prev === ring.id ? 'all' : ring.id))
              }
              className={`p-3 sm:p-3.5 rounded-2xl border text-left transition-all ${
                active
                  ? 'border-[#109E6C] bg-[#E6F7F0]/50 dark:bg-emerald-950/40'
                  : 'border-nous-border bg-nous-surface hover:border-nous-text'
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-nous-subtle">
                <span className="truncate mr-1">{ring.title}</span>
                <span className="font-bold text-nous-text shrink-0">{ring.count}</span>
              </div>
              <p className="font-sans text-[10px] sm:text-[11px] text-nous-subtle mt-1 truncate">
                {ring.sub}
              </p>
            </button>
          );
        })}
      </div>

      {/* AI Proposed Inferences Review Queue */}
      {proposedNodes.length > 0 && (
        <div className="p-3.5 sm:p-4 rounded-2xl border border-amber-500/40 bg-amber-500/5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[9px] sm:text-[10px] uppercase tracking-[0.18em] text-amber-700 dark:text-amber-300 font-bold">
              <Sparkles size={12} className="shrink-0" />
              <span className="truncate">
                PROPOSED DNA ({proposedNodes.length})
              </span>
            </div>
            <span className="font-sans text-[10.5px] sm:text-[11px] text-nous-subtle leading-tight">
              Proposed nodes never steer Studio generation until you explicitly approve them.
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5">
            {proposedNodes.map((pNode) => (
              <div
                key={pNode.id}
                className="p-3 rounded-xl border border-nous-border bg-nous-surface flex items-center justify-between gap-2.5"
              >
                <button
                  type="button"
                  onClick={() => setSelectedNodeId(pNode.id)}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle truncate">
                    {CHAMBER_LABELS[pNode.sourceChamber || 'scry'] || pNode.subtitle}
                  </div>
                  <div className="font-serif italic text-sm sm:text-base text-nous-text truncate">
                    {pNode.label}
                  </div>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleNodeDecision(pNode.id, 'approved')}
                    className="px-2 py-1 rounded-lg bg-[#109E6C] text-white font-mono text-[8.5px] uppercase tracking-wider font-semibold cursor-pointer"
                    title="Approve to Core DNA"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNodeDecision(pNode.id, 'rejected')}
                    className="px-2 py-1 rounded-lg border border-red-400/50 text-red-600 dark:text-red-400 font-mono text-[8.5px] uppercase tracking-wider cursor-pointer"
                    title="Exclude as Not-Me Boundary"
                  >
                    Exclude
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Unified Search Graph / Filter Relationships Utility Bar */}
      <div
        data-testid="taste-graph-search-bar"
        className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 sm:gap-3 rounded-2xl border border-nous-border bg-nous-surface px-3.5 sm:px-4 py-2.5 sm:py-3"
      >
        <div className="flex flex-1 flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-nous-subtle pointer-events-none" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search graph nodes and relationships"
              value={graphSearchQuery}
              onChange={(e) => setGraphSearchQuery(e.target.value)}
              placeholder="Search graph / filter relationships…"
              className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-xl bg-nous-base border border-nous-border text-xs font-sans text-nous-text placeholder:text-nous-subtle/70 focus:outline-none focus:border-[#109E6C]"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0 min-w-0">
            <Filter size={13} className="text-nous-subtle shrink-0 mr-0.5" aria-hidden="true" />
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'approved', label: 'Verified' },
                { id: 'proposed', label: `Proposed (${proposedNodes.length})` },
                { id: 'rejected', label: 'Excluded' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilterApproval(f.id)}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg font-sans text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.14em] transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  filterApproval === f.id
                    ? 'bg-[#109E6C] text-white'
                    : 'text-nous-subtle hover:text-nous-text bg-nous-base/40 border border-transparent'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {(filterRing !== 'all' || graphSearchQuery.trim()) && (
            <button
              type="button"
              onClick={() => {
                setFilterRing('all');
                setGraphSearchQuery('');
              }}
              className="px-2.5 py-1.5 rounded-lg border border-nous-border font-mono text-[9px] uppercase text-nous-subtle hover:text-nous-text whitespace-nowrap cursor-pointer"
            >
              Clear ×
            </button>
          )}
          <select
            aria-label="Filter by Node Type"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value as any)}
            className="rounded-xl bg-nous-base border border-nous-border px-3 py-1.5 font-mono text-[9.5px] sm:text-[10px] uppercase tracking-wider text-nous-text appearance-none pr-7 relative bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20fill%3D%22none%22%20viewBox%3D%220%200%2020%2020%22%3E%3Cpath%20stroke%3D%22currentColor%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%20stroke-width%3D%221.5%22%20d%3D%22M6%208l4%204%204-4%22%2F%3E%3C%2Fsvg%3E')] bg-[position:right_0.5rem_center] bg-[size:1.1rem_1.1rem] bg-no-repeat cursor-pointer"
          >
            <option value="all">TYPES ({filteredNodes.length})</option>
            {Object.entries(NODE_TYPE_LABELS).map(([k, label]) => (
              <option key={k} value={k}>
                {label.toUpperCase()}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Main Grid: Dominant Graph Canvas (8 cols) + Sticky Selected Node Inspector (4 cols) */}
      <div className="grid lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        <div className="lg:col-span-8 space-y-4">
          {viewMode === '3d' && (
            <div className="relative h-[320px] xs:h-[380px] sm:h-[540px] rounded-3xl overflow-hidden border border-nous-border/80 bg-nous-surface shadow-xs">
              <canvas
                ref={canvasRef}
                className="w-full h-full block cursor-grab active:cursor-grabbing"
              />
              {/* Floating Legend Overlay */}
              <div className="absolute top-2.5 left-2.5 px-2 py-1.5 rounded-xl bg-nous-surface/90 backdrop-blur-md border border-nous-border flex items-center gap-2 text-[8px] sm:text-[8.5px] font-mono uppercase tracking-wider text-nous-text pointer-events-none z-10">
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#109E6C]" />
                  <span>Verified</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#D97706]" />
                  <span>Proposed</span>
                </span>
                <span className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#DC2626]" />
                  <span>Excluded</span>
                </span>
              </div>

              {/* Active Node & Connected Neighbors 3D HUD */}
              {selectedNode && (
                <div className="absolute top-2.5 right-2.5 max-w-[150px] xs:max-w-[180px] sm:max-w-xs px-2.5 py-1.5 sm:py-2.5 rounded-xl sm:rounded-2xl bg-nous-surface/95 backdrop-blur-md border border-[#109E6C]/40 shadow-sm space-y-0.5 z-10">
                  <div className="flex items-center justify-between gap-1 font-mono text-[7.5px] sm:text-[8.5px] uppercase tracking-[0.16em] text-[#0D7A53] dark:text-emerald-300">
                    <span className="truncate">
                      {CHAMBER_LABELS[selectedNode.sourceChamber || ''] ||
                        NODE_TYPE_LABELS[selectedNode.nodeType]}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {selectedNode.thumbnailUrl && (
                      <img
                        src={selectedNode.thumbnailUrl}
                        alt={selectedNode.label}
                        className="w-5 h-5 sm:w-8 sm:h-8 rounded-lg object-cover border border-nous-border shrink-0"
                      />
                    )}
                    <div className="font-serif italic text-xs sm:text-base text-nous-text leading-tight truncate">
                      {selectedNode.label}
                    </div>
                  </div>
                </div>
              )}

              {/* Bottom Node Quick-Select Strip */}
              <div className="absolute bottom-2 left-2 right-2 sm:bottom-3 sm:left-3 sm:right-3 px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-2xl bg-nous-surface/90 backdrop-blur-md border border-nous-border flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
                {filteredNodes.map((n) => {
                  const active = n.id === selectedNode?.id;
                  return (
                    <button
                      key={n.id}
                      type="button"
                      onClick={() => setSelectedNodeId(n.id)}
                      className={`px-2.5 py-1 rounded-xl font-serif italic text-[11px] sm:text-xs whitespace-nowrap shrink-0 transition-all border flex items-center gap-1.5 cursor-pointer ${
                        active
                          ? 'bg-[#109E6C] text-white border-[#109E6C]'
                          : 'bg-nous-base text-nous-text border-nous-border hover:border-nous-text'
                      }`}
                    >
                      {n.thumbnailUrl && (
                        <img
                          src={n.thumbnailUrl}
                          alt=""
                          className="w-3.5 h-3.5 rounded-xs object-cover"
                        />
                      )}
                      <span>{n.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {viewMode === '2d' && (
            <div className="rounded-3xl border border-nous-border/80 p-2 sm:p-4 h-[320px] xs:h-[380px] sm:h-[520px] relative overflow-hidden bg-nous-surface paper-card shadow-xs">
              <svg
                viewBox="0 0 840 520"
                role="img"
                aria-label={`2D Taste Graph constellation showing ${filteredNodes.length} nodes and ${filteredEdges.length} relationships across 4 semantic rings`}
                className="w-full h-full"
                preserveAspectRatio="xMidYMid meet"
              >
                {/* Semantic Domain Concentric Rings */}
                {(Object.keys(SEMANTIC_RING_META) as TasteSemanticRing[]).map(
                  (ringKey) => {
                    const r = SEMANTIC_RING_META[ringKey].radius2d;
                    return (
                      <g key={ringKey}>
                        <ellipse
                          cx={420}
                          cy={260}
                          rx={r * 1.25}
                          ry={r * 0.92}
                          fill="none"
                          stroke={
                            ringKey === 'boundary'
                              ? '#DC2626'
                              : ringKey === 'core'
                              ? '#109E6C'
                              : isDark
                              ? '#3F3F46'
                              : '#D6CEBE'
                          }
                          strokeWidth={1}
                          strokeDasharray="4 4"
                          opacity={0.55}
                        />
                      </g>
                    );
                  }
                )}

                {/* Edges */}
                {filteredEdges.map((edge) => {
                  const p1 = nodePositions2D.get(edge.sourceNodeId);
                  const p2 = nodePositions2D.get(edge.targetNodeId);
                  if (!p1 || !p2) return null;
                  return (
                    <line
                      key={edge.id}
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={
                        edge.approvalState === 'rejected'
                          ? '#DC2626'
                          : edge.approvalState === 'approved'
                          ? '#109E6C'
                          : isDark
                          ? '#71717A'
                          : '#A8A29E'
                      }
                      strokeWidth={1.5}
                      strokeDasharray={
                        edge.approvalState === 'proposed' ? '4 4' : undefined
                      }
                      opacity={0.7}
                    />
                  );
                })}

                {/* Nodes */}
                {filteredNodes.map((node) => {
                  const pos = nodePositions2D.get(node.id);
                  if (!pos) return null;
                  const isSelected = node.id === selectedNode?.id;
                  const isRejected =
                    node.nodeType === 'rejected_characteristic' ||
                    node.approvalState === 'rejected';
                  const isProposed = node.approvalState === 'proposed';
                  const statusLabel = isRejected
                    ? 'Excluded'
                    : isProposed
                    ? 'Proposed'
                    : 'Approved';
                  const fill = isRejected
                    ? '#DC2626'
                    : isProposed
                    ? '#D97706'
                    : isSelected ||
                      node.approvalState === 'approved' ||
                      node.approvalState === 'applied'
                    ? '#109E6C'
                    : isDark
                    ? '#F5F5F7'
                    : '#141413';
                  return (
                    <g
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      aria-label={`${node.label}, ${NODE_TYPE_LABELS[node.nodeType]}, ${statusLabel}`}
                      aria-pressed={isSelected}
                      onClick={() => setSelectedNodeId(node.id)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          setSelectedNodeId(node.id);
                        }
                      }}
                      className="cursor-pointer focus:outline-none"
                    >
                      <circle
                        cx={pos.x}
                        cy={pos.y}
                        r={isSelected ? 16 : 11}
                        fill={fill}
                        stroke={isDark ? '#0D0C0D' : '#FFFFFF'}
                        strokeWidth={2.5}
                      />
                      <text
                        x={pos.x}
                        y={pos.y + (isSelected ? 26 : 22)}
                        textAnchor="middle"
                        fill={isDark ? '#F5F5F7' : '#141413'}
                        fontSize="10.5"
                        fontFamily="Georgia, serif"
                        fontStyle="italic"
                      >
                        {node.label.slice(0, 18)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          )}

          {viewMode === 'list' && (
            <div
              data-testid="taste-graph-ledger"
              className="space-y-2.5 max-h-[480px] sm:max-h-[540px] overflow-y-auto pr-1"
            >
              {filteredNodes.map((node) => {
                const active = node.id === selectedNode?.id;
                const isRejected =
                  node.nodeType === 'rejected_characteristic' ||
                  node.approvalState === 'rejected';
                const isProposed = !isRejected && node.approvalState === 'proposed';
                const statusText = isRejected
                  ? 'Excluded'
                  : isProposed
                  ? 'Proposed'
                  : 'Approved';
                const ring = resolveSemanticRing(node);
                return (
                  <button
                    key={node.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`min-h-[44px] w-full text-left rounded-2xl border bg-nous-surface p-3.5 sm:p-4 flex items-center justify-between gap-3 sm:gap-4 transition-all cursor-pointer ${
                      active
                        ? 'border-[#109E6C] ring-1 ring-[#109E6C]'
                        : 'border-nous-border hover:border-nous-text'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {node.thumbnailUrl && (
                        <img
                          src={node.thumbnailUrl}
                          alt={node.label}
                          className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl object-cover border border-nous-border shrink-0"
                        />
                      )}
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[8.5px] sm:text-[9px] uppercase tracking-wider text-nous-subtle">
                          <span>{NODE_TYPE_LABELS[node.nodeType]}</span>
                          <span aria-hidden="true">·</span>
                          <span className="truncate">{SEMANTIC_RING_META[ring].label.split('·')[0]}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`px-1.5 py-0.5 rounded-full border font-semibold ${
                              isRejected
                                ? 'border-red-500/40 bg-red-500/10 text-red-600 dark:text-red-400'
                                : isProposed
                                ? 'border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                                : 'border-[#109E6C]/40 bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300'
                            }`}
                          >
                            {statusText}
                          </span>
                        </div>
                        <h3 className="font-serif italic text-lg sm:text-xl text-nous-text truncate">
                          {node.label}
                        </h3>
                        <p className="font-sans text-[11px] sm:text-xs text-nous-subtle line-clamp-1">
                          {node.description}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 font-mono text-xs text-nous-text font-semibold tabular-nums">
                      {node.weightBreakdown?.total ?? (node.weight || 5) * 10}%
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Add New Node & Relationship Card */}
          <div className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card shadow-xs p-4 sm:p-5 space-y-3">
            <span className="block font-mono text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.2em] sm:tracking-[0.22em] text-nous-subtle">
              ADD CURATORIAL NODE TO GRAPH
            </span>
            <div className="flex flex-col sm:grid sm:grid-cols-3 gap-2 sm:gap-2.5">
              <input
                type="text"
                aria-label="New Curatorial Node Label"
                value={newNodeLabel}
                onChange={(e) => setNewNodeLabel(e.target.value)}
                placeholder="Node label (e.g. Donald Judd)..."
                className="min-h-[44px] rounded-xl bg-nous-base border border-nous-border px-3.5 py-2 sm:py-2.5 text-xs font-serif text-nous-text focus:outline-none focus:border-[#109E6C]"
              />
              <select
                aria-label="New Node Type"
                value={newNodeType}
                onChange={(e) => setNewNodeType(e.target.value as TasteNodeType)}
                className="min-h-[44px] rounded-xl bg-nous-base border border-nous-border px-3 py-2 sm:py-2.5 text-[9.5px] sm:text-[10px] font-mono uppercase text-nous-text focus:outline-none focus:border-[#109E6C] cursor-pointer"
              >
                {Object.entries(NODE_TYPE_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={handleAddManualNode}
                className="min-h-[44px] px-4 py-2.5 sm:py-3 rounded-xl bg-[#109E6C] text-white font-sans text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.18em] flex items-center justify-center gap-1.5 shadow-sm cursor-pointer hover:opacity-95 transition-opacity"
              >
                <Plus size={12} />
                <span>ANCHOR NODE</span>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Sticky Selected-Node Thumb Bar (<1024px) */}
        {selectedNode && selectedNodeDescriptor && (
          <div
            data-testid="taste-graph-mobile-node-bar"
            className="lg:hidden sticky bottom-3 z-30 rounded-2xl border border-[#109E6C]/45 bg-nous-surface/95 backdrop-blur-md shadow-lg px-3.5 py-2.5 flex items-center justify-between gap-3"
          >
            <div className="min-w-0">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#0D7A53] dark:text-emerald-400 font-semibold block">
                SELECTED NODE
              </span>
              <span className="font-serif italic text-base text-nous-text truncate block">
                {selectedNode.label}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setMobileNodeSheetOpen(true)}
                className="min-h-[38px] px-3.5 py-1.5 rounded-full bg-nous-text text-nous-base font-sans text-xs font-semibold cursor-pointer"
              >
                Inspect node
              </button>
            </div>
          </div>
        )}

        {/* Mobile Selected-Node Bottom Sheet (<1024px) */}
        {selectedNode && selectedNodeDescriptor && (
          <MobileBottomSheet
            isOpen={mobileNodeSheetOpen}
            onClose={() => setMobileNodeSheetOpen(false)}
            kicker={`SELECTED NODE · ${NODE_TYPE_LABELS[selectedNode.nodeType].toUpperCase()}`}
            title={selectedNode.label}
            testId="taste-graph-mobile-node-sheet"
          >
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-wider">
                <span className="px-2.5 py-0.5 rounded-full bg-nous-panel border border-nous-border text-nous-text">
                  {selectedNodeDescriptor.approvalBadgeLabel}
                </span>
                <span className="text-nous-subtle">
                  {connectedEdges.length} {connectedEdges.length === 1 ? 'connection' : 'connections'}
                </span>
              </div>
              {selectedNode.description && (
                <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                  {selectedNode.description}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-nous-border">
                <button
                  type="button"
                  onClick={() => {
                    setMobileNodeSheetOpen(false);
                    setTimeout(() => {
                      evidenceReceiptRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      });
                    }, 80);
                  }}
                  className="min-h-[42px] px-3.5 py-2 rounded-full border border-nous-border bg-nous-panel text-nous-text font-sans text-xs font-semibold cursor-pointer"
                >
                  Inspect evidence
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileNodeSheetOpen(false);
                    if (onCreateBriefInStudio) {
                      onCreateBriefInStudio(
                        `Explore ${selectedNode.label} (${NODE_TYPE_LABELS[selectedNode.nodeType]}): ${
                          selectedNode.description || selectedNodeDescriptor.downstreamEffectLabel
                        }`
                      );
                    } else {
                      setSyncNotice(`Prepared brief note for “${selectedNode.label}”. Open Studio to compose.`);
                    }
                  }}
                  className="min-h-[42px] px-3.5 py-2 rounded-full bg-[#109E6C] text-white font-sans text-xs font-semibold cursor-pointer"
                >
                  Create brief
                </button>
              </div>
            </div>
          </MobileBottomSheet>
        )}

        {/* Right 4 Columns (Desktop Sticky) / Below Canvas (Mobile): Selected Node Inspector */}
        <div className="lg:col-span-4 lg:sticky lg:top-20 space-y-6">
          {selectedNode && selectedNodeDescriptor && (
            <div
              data-testid="taste-graph-inspector"
              className="rounded-3xl border border-nous-border/80 bg-nous-surface paper-card shadow-xs p-4 sm:p-6 space-y-5"
            >
              {/* 01. Selected Node Identity / Type & 02. Approval State */}
              <div className="space-y-2.5">
                <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-nous-subtle block">
                  SELECTED NODE
                </span>
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[8.5px] sm:text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                      <span>{NODE_TYPE_LABELS[selectedNode.nodeType]}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {CHAMBER_LABELS[selectedNode.sourceChamber || ''] ||
                          selectedNode.source.toUpperCase()}
                      </span>
                    </div>
                    <h2 className="font-serif italic text-2xl sm:text-3xl text-nous-text truncate">
                      {selectedNode.label}
                    </h2>
                  </div>

                  <span
                    className={`px-2.5 py-1 rounded-lg font-mono text-[8.5px] sm:text-[9px] font-semibold uppercase tracking-wider shrink-0 ${
                      selectedNodeDescriptor.approvalKind === 'excluded'
                        ? 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30'
                        : selectedNodeDescriptor.approvalKind === 'approved'
                        ? 'bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 border border-[#109E6C]/40'
                        : 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {selectedNodeDescriptor.approvalBadgeLabel}
                  </span>
                </div>

                <p className="font-sans text-[11px] text-nous-subtle leading-relaxed">
                  {selectedNodeDescriptor.downstreamEffectLabel}
                </p>

                {/* Primary Observatory Actions: Inspect Evidence & Create Brief */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="taste-graph-inspect-evidence-btn"
                    onClick={() =>
                      evidenceReceiptRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
                    }
                    className="min-h-[40px] px-3 py-2 rounded-xl border border-nous-border bg-nous-base text-nous-text hover:border-[#109E6C] font-sans text-xs font-medium transition-colors cursor-pointer"
                  >
                    Inspect evidence
                  </button>
                  <button
                    type="button"
                    data-testid="taste-graph-create-brief-btn"
                    onClick={() => {
                      const neighborLabels = connectedEdges
                        .slice(0, 4)
                        .map((e) => {
                          const otherId =
                            e.sourceNodeId === selectedNode.id ? e.targetNodeId : e.sourceNodeId;
                          return graph.nodes.find((n) => n.id === otherId)?.label;
                        })
                        .filter(Boolean);
                      const briefSeed = neighborLabels.length
                        ? `Editorial brief anchored in ${selectedNode.label} (${NODE_TYPE_LABELS[selectedNode.nodeType]}), in dialogue with ${neighborLabels.join(', ')}.`
                        : `Editorial brief anchored in ${selectedNode.label} (${NODE_TYPE_LABELS[selectedNode.nodeType]}): ${selectedNode.description}`;
                      if (onCreateBriefInStudio) {
                        onCreateBriefInStudio(briefSeed);
                      } else {
                        handleStructuredExploreNodeInScry(selectedNode);
                      }
                    }}
                    className="min-h-[40px] px-3 py-2 rounded-xl bg-[#109E6C] hover:bg-[#0D7A53] text-white font-sans text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Create brief
                  </button>
                </div>
              </div>

              {/* 03. Typed Relationships + Accessible Source / Relation / Target Editor */}
              <div
                data-testid="taste-graph-relationship-editor"
                className="space-y-3 pt-3.5 border-t border-nous-border"
              >
                <span className="block font-mono text-[8.5px] sm:text-[9px] uppercase tracking-[0.2em] text-nous-subtle font-semibold">
                  TYPED RELATIONSHIPS ({connectedEdges.length})
                </span>
                <div className="space-y-1.5 max-h-40 sm:max-h-48 overflow-y-auto pr-1 no-scrollbar">
                  {connectedEdges.length === 0 ? (
                    <p className="font-sans text-xs text-nous-subtle italic py-1">
                      No relationships linked yet. Connect a target node below.
                    </p>
                  ) : (
                    connectedEdges.map((edge) => {
                      const otherId =
                        edge.sourceNodeId === selectedNode.id
                          ? edge.targetNodeId
                          : edge.sourceNodeId;
                      const otherNode = graph.nodes.find((n) => n.id === otherId);
                      return (
                        <button
                          key={edge.id}
                          type="button"
                          onClick={() => otherNode && setSelectedNodeId(otherNode.id)}
                          className="min-h-[44px] w-full text-left p-2.5 sm:p-3 rounded-2xl bg-nous-base border border-nous-border space-y-0.5 cursor-pointer hover:border-[#109E6C] transition-colors"
                        >
                          <div className="flex items-center justify-between text-[9.5px] sm:text-[10px] font-mono uppercase">
                            <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold truncate mr-2">
                              {edge.relation.replace('_', ' ')} → {otherNode?.label || otherId}
                            </span>
                            <span className="text-nous-subtle shrink-0">{edge.approvalState}</span>
                          </div>
                          <p className="font-serif italic text-xs text-nous-subtle truncate">
                            {edge.rationale}
                          </p>
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Accessible Source -> Relation -> Target Edge Creation */}
                <div className="p-3 rounded-2xl bg-nous-base border border-nous-border space-y-2.5">
                  <span className="block font-mono text-[8.5px] uppercase tracking-[0.18em] text-nous-subtle">
                    Create Relationship (Source → Relation → Target)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <label className="space-y-1 block">
                      <span className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                        Source Node
                      </span>
                      <input
                        type="text"
                        readOnly
                        aria-label="Source Node"
                        value={selectedNode.label}
                        className="w-full min-h-[40px] rounded-xl bg-nous-surface border border-nous-border px-3 py-1.5 text-[10px] font-mono text-nous-text truncate"
                      />
                    </label>

                    <label className="space-y-1 block">
                      <span className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                        Relation
                      </span>
                      <select
                        aria-label="Relationship Type"
                        value={newEdgeRelation}
                        onChange={(e) =>
                          setNewEdgeRelation(e.target.value as TasteEdgeRelation)
                        }
                        className="w-full min-h-[40px] rounded-xl bg-nous-surface border border-nous-border px-3 py-1.5 text-[10px] font-mono uppercase text-nous-text cursor-pointer"
                      >
                        <option value="references">references</option>
                        <option value="resembles">resembles</option>
                        <option value="contrasts">contrasts</option>
                        <option value="influenced">influenced</option>
                        <option value="appears_in">appears_in</option>
                        <option value="derived_from">derived_from</option>
                      </select>
                    </label>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2">
                    <label className="flex-1 space-y-1 block min-w-0">
                      <span className="block font-mono text-[8.5px] uppercase tracking-wider text-nous-subtle">
                        Target Node
                      </span>
                      <select
                        aria-label="Target Node"
                        value={newEdgeTargetId}
                        onChange={(e) => setNewEdgeTargetId(e.target.value)}
                        className="w-full min-h-[44px] rounded-xl bg-nous-surface border border-nous-border px-3 py-1.5 text-[10px] font-mono text-nous-text cursor-pointer truncate"
                      >
                        <option value="">Select target node...</option>
                        {graph.nodes
                          .filter((n) => n.id !== selectedNode.id)
                          .map((n) => (
                            <option key={n.id} value={n.id}>
                              {n.label}
                            </option>
                          ))}
                      </select>
                    </label>

                    <button
                      type="button"
                      disabled={!newEdgeTargetId}
                      onClick={handleLinkToTarget}
                      className="min-h-[44px] px-4 py-2 rounded-xl bg-[#109E6C] text-white font-mono text-[9.5px] uppercase tracking-wider font-semibold cursor-pointer shrink-0 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      Link
                    </button>
                  </div>
                </div>
              </div>

              {/* 04. Evidence: Live Artifact Provenance Receipt & Influence Weight Breakdown */}
              <div
                ref={evidenceReceiptRef}
                className="p-3.5 sm:p-4 rounded-2xl bg-nous-base border border-nous-border space-y-2.5"
              >
                <div className="flex items-center justify-between font-mono text-[8.5px] sm:text-[9px] uppercase tracking-[0.18em] text-nous-subtle">
                  <span>ARTIFACT PROVENANCE RECEIPT</span>
                  <span className="text-[#0D7A53] dark:text-emerald-300 font-semibold truncate ml-2">
                    {selectedNode.accessionCode ||
                      SEMANTIC_RING_META[resolveSemanticRing(selectedNode)].label.split('·')[0]}
                  </span>
                </div>

                <div className="flex items-start gap-3">
                  {selectedNode.thumbnailUrl && (
                    <img
                      src={selectedNode.thumbnailUrl}
                      alt={selectedNode.label}
                      className="w-14 h-16 sm:w-16 sm:h-20 rounded-xl object-cover border border-nous-border shrink-0"
                    />
                  )}
                  <div className="space-y-1 min-w-0">
                    <p className="font-serif italic text-sm sm:text-base text-nous-text leading-snug">
                      “{selectedNode.description}”
                    </p>
                    <p className="font-sans text-[11px] sm:text-xs text-nous-subtle">
                      {selectedNode.provenanceNote || 'Origin not documented'}
                    </p>
                  </div>
                </div>

                {selectedNodeDescriptor.approvalKind === 'excluded' && (
                  <p className="font-mono text-[9.5px] text-red-600 dark:text-red-400 flex items-center gap-1.5 pt-1">
                    <ShieldAlert size={12} className="shrink-0" />
                    <span>
                      Excluded Boundary: Never used as a positive generation influence.
                    </span>
                  </p>
                )}
              </div>

              {selectedBreakdown && (
                <div className="p-3.5 sm:p-4 rounded-2xl bg-nous-base border border-nous-border space-y-2.5">
                  <div className="flex items-center justify-between font-mono text-[8.5px] sm:text-[9px] uppercase tracking-[0.18em]">
                    <span className="text-nous-subtle flex items-center gap-1.5">
                      <Layers size={11} className="text-[#109E6C]" />
                      <span>INFLUENCE WEIGHT BREAKDOWN</span>
                    </span>
                    <span className="font-bold text-nous-text tabular-nums">
                      {selectedBreakdown.total} / 100
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[8.5px] sm:text-[9px] text-nous-subtle">
                        <span>Explicit Curatorial Approval (Max 40)</span>
                        <span className="text-nous-text font-semibold tabular-nums">
                          {selectedBreakdown.explicitApproval}/40
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-nous-surface overflow-hidden">
                        <div
                          className="h-full bg-[#109E6C]"
                          style={{
                            width: `${(selectedBreakdown.explicitApproval / 40) * 100}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[8.5px] sm:text-[9px] text-nous-subtle">
                        <span>Cross-Chamber Recurrence & Edges (Max 35)</span>
                        <span className="text-nous-text font-semibold tabular-nums">
                          {selectedBreakdown.crossChamberRecurrence}/35
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-nous-surface overflow-hidden">
                        <div
                          className="h-full bg-[#109E6C]"
                          style={{
                            width: `${(selectedBreakdown.crossChamberRecurrence / 35) * 100}%`,
                          }}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between font-mono text-[8.5px] sm:text-[9px] text-nous-subtle">
                        <span>Aesthetic Dossier Alignment (Max 25)</span>
                        <span className="text-nous-text font-semibold tabular-nums">
                          {selectedBreakdown.dossierAlignment}/25
                        </span>
                      </div>
                      <div className="h-1.5 rounded-full bg-nous-surface overflow-hidden">
                        <div
                          className="h-full bg-[#109E6C]"
                          style={{
                            width: `${(selectedBreakdown.dossierAlignment / 25) * 100}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 05. Supported Actions */}
              <div className="space-y-3 pt-2 border-t border-nous-border">
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => handleNodeDecision(selectedNode.id, 'approved')}
                    className={`min-h-[44px] py-2.5 px-3 sm:px-4 rounded-xl font-sans text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.16em] sm:tracking-[0.18em] flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      selectedNodeDescriptor.approvalKind === 'approved'
                        ? 'bg-[#109E6C] text-white'
                        : 'bg-[#E6F7F0] dark:bg-emerald-950/60 text-[#0D7A53] dark:text-emerald-300 border border-[#109E6C]'
                    }`}
                  >
                    <Check size={13} />
                    <span>APPROVE NODE</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleNodeDecision(selectedNode.id, 'rejected')}
                    className="min-h-[44px] py-2.5 px-3 sm:px-4 rounded-xl border border-red-400/50 text-red-600 dark:text-red-400 hover:bg-red-500/10 font-sans text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.16em] sm:tracking-[0.18em] flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <X size={13} />
                    <span>MARK EXCLUDED</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => handleStructuredExploreNodeInScry(selectedNode)}
                  className="min-h-[44px] w-full py-2.5 sm:py-3 px-4 sm:px-5 rounded-xl bg-nous-text text-nous-base font-sans text-[9.5px] sm:text-[10px] font-semibold uppercase tracking-[0.18em] sm:tracking-[0.22em] flex items-center justify-center gap-2 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <Compass size={13} />
                  <span className="truncate">SCRY LINEAGE FOR “{selectedNode.label.slice(0, 18)}”</span>
                  <Sparkles size={12} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
      </div>

      {/* WHY THIS? EVIDENCE INSPECTION DRAWER */}
      <SuggestionEvidenceDrawer
        ownerId={uid}
        isOpen={Boolean(tasteIntel.inspectingObservation)}
        observation={tasteIntel.inspectingObservation}
        mios={tasteIntel.workspaceData.mios}
        pocketItems={tasteIntel.workspaceData.pocketItems}
        zines={tasteIntel.workspaceData.zines}
        tasteNodes={graph.nodes}
        onClose={() => tasteIntel.setInspectingObservation(null)}
        onExploreInScry={
          tasteIntel.inspectingObservation
            ? () => tasteIntel.exploreObservationInScry(tasteIntel.inspectingObservation!)
            : undefined
        }
        onFeedback={
          tasteIntel.inspectingObservation
            ? (action, details) => {
                void tasteIntel.actOnObservation({
                  observation: tasteIntel.inspectingObservation!,
                  action,
                  correctedText: details?.correctedText,
                  correctedScope: details?.correctedScope,
                  note: details?.note,
                });
              }
            : undefined
        }
      />

      {/* MIO CONSENT & APPROVAL GATEWAY MODAL */}
      <MioApprovalGatewayModal
        isOpen={isMioGatewayOpen}
        onClose={() => setIsMioGatewayOpen(false)}
      />
    </ChamberInterior>
  );
};
