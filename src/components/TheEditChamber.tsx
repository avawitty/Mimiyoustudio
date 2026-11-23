import { useUser } from '../contexts/UserContext';
import { useRecordCollection } from '../hooks/useRecordCollection';
import { useRecordDraft } from '../hooks/useRecordDraft';
import { fetchWardrobeSnapshot, fetchAuthoredCollection, importLegacyCollection, legacyAvailable, saveEditCompilation } from '../services/collectionPersistence';
import { fetchCompleteIssues, saveWorkspaceRecord } from '../services/workspaceRecords';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  BookOpen,
  Eye,
  CheckCircle,
  ShieldCheck,
  ShoppingBag,
  ExternalLink,
  Code,
  Download,
  Share2,
  Layers,
  ArrowRight,
  Plus,
  Trash2,
  Compass,
  FolderPlus,
  Bookmark,
  Image as ImageIcon,
  Send,
  RefreshCw,
  Check,
  X,
  FileText,
  Users,
  AlertTriangle,
  Info,
  CheckCircle2,
  Sliders,
  Sparkle,
} from 'lucide-react';
import {
  EditLayoutTemplate,
  EditReport,
  EditReportMotif,
  EditRecommendation,
  EditCuratorialMember,
  EditCuratorialRelationship,
  EditCuratorialRelationshipType,
  MaterialReference,
  ProductMention,
  WardrobeItem,
  WardrobeLook,
  WornCitationState,
} from '../types';
import { PublicEmbedCard } from './PublicEmbedCard';
import { EvidenceDrawer, EvidenceItem } from './EvidenceDrawer';
import { EmbedPreviewModal } from './EmbedPreviewModal';
import { ObjectDossierDrawer } from './ObjectDossierDrawer';
import { SourceRegistryModal } from './SourceRegistryModal';
import {
  EditObject,
  EditCompilation,
  EditCompilationIntent,
  EditOutputFormat,
  EDIT_COMPILATION_INTENTS,
  EDIT_OUTPUT_FORMATS,
  buildCanonicalEditObjects,
  buildDefaultCompilation,
  auditEditCompilation,
  extractTasteGraphObservations,
  IntelligenceAuditFlag,
  TasteGraphObservation,
} from '../utils/editIntelligenceDesk';
import { buildDefaultAccessions } from '../utils/editorialIntelligence';
import { getLocalSpecimens, getLocalWardrobeItems, getLocalZines } from '../services/localArchive';
import {
  buildEditAlias,
  createEditMaterialReference,
  EDIT_RELATIONSHIP_TYPE_LABELS,
  normalizeAliasHandle,
} from '../utils/materialReferenceResolver';
import html2canvas from 'html2canvas';

const CLIQUE_POSTS_STORAGE_KEY = 'mimi_clique_posts_v1';

interface TheEditChamberProps {
  onSendEditToStudio?: (ref: MaterialReference, promptSeed?: string) => void;
}

export const TheEditChamber: React.FC<TheEditChamberProps> = ({ onSendEditToStudio }) => {
  // Navigation: 3-Stage workflow
  const [activeTab, setActiveTab] = useState<'accession' | 'direction' | 'circulation'>('accession');

  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const objectPersistence = useRecordCollection<EditObject>(uid, 'editObjects', buildCanonicalEditObjects);
  const { items: allEditObjects, setItems: setAllEditObjects } = objectPersistence;
  const [compilation, setCompilation] = useState<EditCompilation>(() => buildDefaultCompilation(buildCanonicalEditObjects()));
  const [saveError, setSaveError] = useState('');
  const [savedCompilations, setSavedCompilations] = useState<EditCompilation[]>([]);
  const [canImportBrowserEdit, setCanImportBrowserEdit] = useState(false);

  // Modals & Drawers
  const [selectedDossier, setSelectedDossier] = useState<EditObject | null>(null);
  const [isDossierDrawerOpen, setIsDossierDrawerOpen] = useState(false);
  const [isSourcePickerOpen, setIsSourcePickerOpen] = useState(false);
  const [isEvidenceDrawerOpen, setIsEvidenceDrawerOpen] = useState(false);
  const [highlightedEvidenceId, setHighlightedEvidenceId] = useState<string | null>(null);
  const [isEmbedModalOpen, setIsEmbedModalOpen] = useState(false);
  const [isTasteApprovalModalOpen, setIsTasteApprovalModalOpen] = useState(false);

  // Curatorial Set Intelligence (Canonical Wardrobe links + Approved Relationships)
  const canonicalWardrobeItems = useMemo(() => getLocalWardrobeItems(uid), [uid]);
  const [editAlias, setEditAlias] = useState<string>('');
  const [curatorialMembers, setCuratorialMembers] = useState<EditCuratorialMember[]>(() =>
    getLocalWardrobeItems(uid)
      .slice(0, 2)
      .map((item, idx) => ({
        itemId: item.id,
        itemVersion: item.version || 1,
        role: idx === 0 ? 'Primary material anchor' : 'Chromatic counterpoint',
      }))
  );
  const [curatorialRelationships, setCuratorialRelationships] = useState<EditCuratorialRelationship[]>([]);
  const [newMemberId, setNewMemberId] = useState<string>('');
  const [newMemberRole, setNewMemberRole] = useState<string>('Compositional foil');
  const [relSourceId, setRelSourceId] = useState<string>('');
  const [relTargetId, setRelTargetId] = useState<string>('');
  const [relType, setRelType] = useState<EditCuratorialRelationshipType>('material_rhyme');
  const [relRationale, setRelRationale] = useState<string>('');

  // Notifications & UI feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  // Live Ecosystem Data
  const [liveWardrobeItems, setLiveWardrobeItems] = useState<WardrobeItem[]>([]);
  const [liveSavedLooks, setLiveSavedLooks] = useState<WardrobeLook[]>([]);
  const [liveSpecimens, setLiveSpecimens] = useState<EvidenceItem[]>([]);
  const [liveZines, setLiveZines] = useState<EvidenceItem[]>([]);

  // Motifs and Tensions editor inputs
  const [newTensionInput, setNewTensionInput] = useState('');
  const [editorialMode, setEditorialMode] = useState<
    'independent_critique' | 'commissioned_editorial' | 'opt_in_research'
  >('independent_critique');
  const compilationPersistence = useRecordDraft(uid, 'editCompilations', { id: 'current_edit', compilation, editorialMode, pendingTension: newTensionInput }, saved => {
    setCompilation(saved.compilation); setEditorialMode(saved.editorialMode || 'independent_critique'); setNewTensionInput(saved.pendingTension || '');
  }, objectPersistence.ready, snapshot => objectPersistence.flush(undefined, snapshot.compilation.objectIds));

  // Load live ecosystem items on mount and merge them into the Source Registry
  useEffect(() => {
    if (!objectPersistence.ready) return;
    let active = true;
    const load = async () => {
    try {
      const snapshot = await fetchWardrobeSnapshot(uid);
      if (!active) return;
      const parsedW = snapshot.items;
      setLiveSavedLooks(snapshot.looks);
      const validWardrobe = Array.isArray(parsedW)
        ? parsedW.filter((w) => Boolean(w.assetDataUrl || w.imageUrl))
        : [];
      setLiveWardrobeItems(validWardrobe);

      // Merge newly discovered wardrobe items into allEditObjects if not present
      setAllEditObjects((prev) => {
        const existingIds = new Set(prev.map((o) => o.id));
        const newDossiers: EditObject[] = [];

        validWardrobe.forEach((w) => {
          const dossierId = `dossier_w_${w.id}`;
          if (!existingIds.has(dossierId)) {
            newDossiers.push({
              id: dossierId,
              kind: 'product',
              title: w.title,
              sourceIds: [w.id],
              collectionIds: ['col_live_wardrobe'],
              mediaIds: [`media_w_${w.id}`],
              mediaUrl: w.assetDataUrl || w.imageUrl,
              category: w.category || 'Wardrobe Garment',
              brandOrMaker: w.brandOrMaker || 'Independent Maker',
              materials: w.materials || w.fiber || 'Verified textile',
              color: (w as { colorway?: string }).colorway || undefined,
              starTag: w.starTag || `*${w.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
              attributes: {
                wearCount: w.wearCount || 0,
                purchasePrice: w.purchasePrice,
                fiber: w.fiber || w.materials,
                weight: w.weight,
                condition: w.condition,
              },
              semioticTags: [
                w.starTag || `*${w.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 16)}`,
                `*${(w.materials || 'garment').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 16)}`,
              ],
              ownershipStatus: w.status === 'considering' ? 'desired' : 'owned',
              evidenceIds: [`ev_w_${w.id}`],
              evidenceRecords: [
                {
                  id: `ev_w_${w.id}`,
                  kind: 'verified_fact',
                  claim: `${w.wearCount || 0} logged wear(s) in Mimi Wardrobe.`,
                  sourceCitation: 'Mimi Wardrobe Wear Ledger',
                  verifiedAt: new Date().toISOString(),
                },
              ],
              commerceOfferIds: w.sourceUrl || w.affiliateUrl ? [`offer_w_${w.id}`] : [],
              commerceOffers:
                w.sourceUrl || w.affiliateUrl
                  ? [
                      {
                        id: `offer_w_${w.id}`,
                        merchantName: w.brandOrMaker || 'Direct Merchant',
                        merchantUrl: w.sourceUrl || w.affiliateUrl || '',
                        price: w.purchasePrice,
                        currency: 'USD',
                        availability: 'in_stock',
                        affiliateDisclosure: 'Independent owned piece link.',
                        isVerifiedUrl: true,
                      },
                    ]
                  : [],
              verificationStatus: w.sourceUrl ? 'verified' : 'partially_verified',
              provenance: {
                originalUrl: w.sourceUrl || w.affiliateUrl,
                uploader: 'Wardrobe Owner',
                collection: 'Live Wardrobe',
                captureDate: new Date().toISOString().split('T')[0],
                sourcePermissions: 'Author verified, full publish rights',
                whySaved: w.makerProvenanceNotes || 'Owned wardrobe garment.',
                sourceEcosystemKind: 'wardrobe',
              },
            });
          }
        });

        // Also merge Ascension Pile items
        const defaultAccessions = buildDefaultAccessions();
        defaultAccessions.forEach((acc) => {
          const dossierId = `dossier_acc_${acc.id}`;
          if (!existingIds.has(dossierId)) {
            newDossiers.push({
              id: dossierId,
              kind: acc.role === 'subject' ? 'product' : 'reference',
              title: acc.title,
              sourceIds: [acc.id],
              collectionIds: ['col_ascension_pile'],
              mediaIds: [`media_acc_${acc.id}`],
              mediaUrl: acc.mediaUrl,
              category: acc.subtitle || 'Ascension Specimen',
              brandOrMaker: 'Ascension Source',
              materials: 'Archival Reference',
              starTag: acc.starTag,
              attributes: {
                accessionCode: acc.accessionCode,
                role: acc.role,
              },
              semioticTags: [acc.starTag || `*acc-${acc.accessionCode.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`],
              ownershipStatus: 'reference',
              evidenceIds: [`ev_acc_${acc.id}`],
              evidenceRecords: [
                {
                  id: `ev_acc_${acc.id}`,
                  kind: 'source_citation',
                  claim: `Accession Code ${acc.accessionCode} in Ascension Pile.`,
                  sourceCitation: 'Mimi Ascension Ledger',
                  verifiedAt: acc.createdAt,
                },
              ],
              commerceOfferIds: [],
              commerceOffers: [],
              verificationStatus: acc.permissions.publish ? 'partially_verified' : 'unverified',
              provenance: {
                uploader: 'Curator Desk',
                collection: 'Ascension Pile',
                captureDate: acc.createdAt.split('T')[0],
                sourcePermissions: 'Analytical evidence accessions',
                whySaved: acc.subtitle || 'Ascension reference item.',
                sourceEcosystemKind: 'ascension_pile',
              },
            });
          }
        });

        const byId = new Map(validWardrobe.map(item => [`dossier_w_${item.id}`, item]));
        const refreshed = prev.map(object => {
          const item = byId.get(object.id);
          return item ? { ...object, attributes: { ...object.attributes, wearCount: item.wearCount, purchasePrice: item.purchasePrice, condition: item.condition } } : object;
        });
        return [...refreshed, ...newDossiers];
      });
    } catch {}

    try {
      const specs = getLocalSpecimens(uid);
      const mappedSpecs: EvidenceItem[] = specs
        .filter((s) => Boolean(s.imageUrl || s.dataUrl || s.previewSvgUrl || s.assetDataUrl))
        .map((s) => ({
          id: s.id,
          title: s.title,
          brandOrMaker: s.category || 'Cabinet Specimen',
          starTag: s.starTag || `*${s.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          category: `Pocket Specimen · ${s.category}`,
          sourceType: 'specimen',
          description: s.description || s.notes || 'Verified Pocket Specimen',
          imageUrl: s.imageUrl || s.dataUrl || s.previewSvgUrl || s.assetDataUrl,
          notes: s.notes,
        }));
      setLiveSpecimens(mappedSpecs);
    } catch {}

    try {
      const zines = await fetchCompleteIssues(uid);
      const mappedZines: EvidenceItem[] = zines.slice(0, 12).map((z) => ({
        id: z.id,
        title: z.title,
        brandOrMaker: z.content?.archetype_identity || 'Mimi Continuum Issue',
        starTag: `*issue-${z.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 18)}`,
        category: `Published Zine · ${z.tone || 'Editorial'}`,
        sourceType: 'zine',
        description:
          z.content?.oracular_mirror ||
          z.content?.structuralConclusion ||
          z.content?.culturalContext,
        imageUrl:
          z.coverImageUrl ||
          z.content?.coverMediaUrl ||
          z.content?.pages?.[0]?.originalMediaUrl ||
          undefined,
        notes: z.content?.expanded_reflection?.slice(0, 180),
      }));
      if (active) setLiveZines(mappedZines);
      const available = await fetchAuthoredCollection<EditCompilation>(uid, 'editCompilations');
      await fetchAuthoredCollection<EditReport>(uid, 'editReports');
      if (active) {
        setSavedCompilations(available.filter(value => value.id !== 'current_edit'));
        setCanImportBrowserEdit(['editObjects', 'editCompilations', 'editReports', 'editObservations'].some(family => legacyAvailable(uid, family as any)));
      }
    } catch (error) { if (active) setSaveError(error instanceof Error ? error.message : 'Could not load saved sources.'); }
    };
    let refreshTimer: ReturnType<typeof setTimeout>;
    const refresh = (event: Event) => {
      const status = (event as CustomEvent).detail;
      if (status?.uid === uid && status.id && status.id !== 'collection' && ['wardrobe', 'capsules'].includes(status.family) && ['local', 'synced'].includes(status.state)) { clearTimeout(refreshTimer); refreshTimer = setTimeout(() => load().catch(() => {}), 250); }
    };
    load().catch(error => setSaveError(error.message));
    window.addEventListener('mimi:record-save-status', refresh);
    return () => { active = false; clearTimeout(refreshTimer); window.removeEventListener('mimi:record-save-status', refresh); };
  }, [uid, objectPersistence.ready]);

  // Active objects participating in the current compilation
  const activeObjects = useMemo(() => {
    return allEditObjects.filter((o) => compilation.objectIds.includes(o.id));
  }, [allEditObjects, compilation.objectIds]);

  // Run intelligence audit (missing links, duplicates, unverified attributes)
  const auditFlags = useMemo(() => {
    return auditEditCompilation(compilation, allEditObjects);
  }, [compilation, allEditObjects]);

  // Extract Taste Graph observations for user review & consent
  const tasteObservations = useMemo(() => {
    return extractTasteGraphObservations(compilation, allEditObjects);
  }, [compilation, allEditObjects]);

  // Convert current compilation & active objects to EditReport for PublicEmbedCard and downstream rendering
  const activeReport: EditReport = useMemo(() => {
    const primaryObj = activeObjects[0];
    const secondaryObj = activeObjects[1];

    const motifs: EditReportMotif[] = activeObjects.slice(0, 3).map((obj, idx) => ({
      id: `motif_${compilation.id}_${idx}`,
      label: obj.semioticTags[0] ? obj.semioticTags[0].replace('*', '').replace(/-/g, ' ') : `${obj.category} Discipline`,
      confidenceBand: obj.verificationStatus === 'verified' ? 'established' : idx === 1 ? 'emergent' : 'speculative',
      evidenceArtifactIds: [obj.id],
      editorialCommentary: `${obj.title} (${obj.brandOrMaker}) anchors the study via ${obj.materials || 'tactile restraint'}.`,
    }));

    const tensions = [
      primaryObj && secondaryObj && primaryObj.id !== secondaryObj.id
        ? `${primaryObj.title} vs ${secondaryObj.title}`
        : 'Architectural Rigor vs Lived Patina',
      'Documented Cost-Per-Wear vs Ephemeral Seasonal Novelty',
    ];

    const recommendations: EditRecommendation[] = [
      {
        id: `rec_${compilation.id}_1`,
        action: `Anchor curatorial stance around ${primaryObj?.title || 'core provenance'}`,
        rationale: 'Documented wear metrics and verified material provenance build authentic discernment.',
        category: 'positioning',
        evidenceArtifactIds: primaryObj ? [primaryObj.id] : [],
      },
      {
        id: `rec_${compilation.id}_2`,
        action: 'Prioritize unvarnished material tactile documentation',
        rationale: 'Macro textile inspection substantiates craft claims without resorting to promotional hyperbole.',
        category: 'content',
        evidenceArtifactIds: activeObjects.slice(0, 2).map((o) => o.id),
      },
    ];

    const productMentions: ProductMention[] = activeObjects.map((obj, idx) => {
      const wearCount = typeof obj.attributes.wearCount === 'number' ? obj.attributes.wearCount : undefined;
      const purchasePrice =
        obj.commerceOffers[0]?.price || (obj.attributes.purchasePrice as number) || undefined;
      const cpw =
        purchasePrice && purchasePrice > 0 && wearCount && wearCount > 0
          ? Math.round(purchasePrice / wearCount)
          : undefined;

      const facts: string[] = obj.evidenceRecords
        .filter((r) => r.kind === 'verified_fact' || r.kind === 'inferred_attribute')
        .map((r) => `${r.kind === 'verified_fact' ? 'Verified' : 'Observed'}: ${r.claim}`);

      if (facts.length === 0) {
        if (wearCount) facts.push(`Documented: ${wearCount} logged wear(s)`);
        if (obj.materials) facts.push(`Materials: ${obj.materials}`);
        if (facts.length === 0) facts.push(`Accessioned record from ${obj.provenance.collection}`);
      }

      const opinion =
        obj.evidenceRecords.find((r) => r.kind === 'subjective_commentary')?.claim ||
        obj.notes ||
        `Exhibits strict structural discipline and enduring material presence across repeated study.`;

      const offer = obj.commerceOffers[0];

      return {
        productId: obj.id,
        productTitle: obj.title,
        brandOrMaker: obj.brandOrMaker,
        observedFacts: facts,
        curatorialOpinion: opinion,
        affiliateDisclosure:
          offer?.affiliateDisclosure ||
          (obj.ownershipStatus === 'owned'
            ? 'Independent review of owned object · Non-sponsored.'
            : 'Curatorial reference and unverified candidate.'),
        sourceUrl: offer?.merchantUrl || obj.provenance.originalUrl || '',
        imageUrl: obj.mediaUrl,
        starTag: obj.starTag,
        wearCount,
        purchasePrice,
        costPerWear: cpw,
        fiber: obj.materials,
        weight: (obj.attributes.weight as string) || undefined,
      };
    });

    return {
      id: compilation.id,
      ownerId: uid,
      sourceSnapshotIds: compilation.objectIds,
      title: compilation.title,
      subtitle: compilation.subtitle,
      inquiryQuestion: 'Intentional data compilation & aesthetic intelligence synthesis',
      editorialThesis: compilation.thesis,
      status: compilation.status === 'published' ? 'approved' : 'draft',
      visibility: 'public',
      version: 1,
      createdAt: compilation.createdAt,
      updatedAt: compilation.updatedAt,
      sourcePackId: 'compilation_active',
      sourcePackName: `${compilation.title} Pack`,
      layoutTemplate: compilation.outputFormat as EditLayoutTemplate,
      alias: editAlias.trim()
        ? normalizeAliasHandle(editAlias)
        : buildEditAlias({ id: compilation.id, title: compilation.title }),
      aestheticTags: Array.from(
        new Set(activeObjects.flatMap((o) => o.semioticTags || []).filter(Boolean))
      ),
      members: curatorialMembers,
      relationships: curatorialRelationships,
      motifs,
      tensions,
      recommendations,
      productMentions,
    };
  }, [compilation, activeObjects, uid, editAlias, curatorialMembers, curatorialRelationships]);

  // Convert active objects to EvidenceItems for EvidenceDrawer
  const evidenceDrawerItems: EvidenceItem[] = useMemo(() => {
    return activeObjects.map((obj) => ({
      id: obj.id,
      title: obj.title,
      category: `${obj.category} · ${obj.verificationStatus.toUpperCase()}`,
      description: obj.materials || obj.notes,
      imageUrl: obj.mediaUrl,
      notes: obj.notes,
      sourceUri: obj.commerceOffers[0]?.merchantUrl || obj.provenance.originalUrl,
      sourceType: obj.provenance.sourceEcosystemKind === 'wardrobe' ? 'wardrobe' : 'specimen',
      starTag: obj.starTag,
      brandOrMaker: obj.brandOrMaker,
      wearCount: (obj.attributes.wearCount as number) || undefined,
      purchasePrice: obj.commerceOffers[0]?.price,
      fiber: obj.materials,
      status: obj.ownershipStatus === 'owned' ? 'owned' : 'wishlist',
    }));
  }, [activeObjects]);

  // Handle Object Dossier updates
  const handleUpdateDossier = (updated: EditObject) => {
    setAllEditObjects((prev) => prev.map((o) => (o.id === updated.id ? updated : o)));
    if (selectedDossier && selectedDossier.id === updated.id) {
      setSelectedDossier(updated);
    }
    showToast(`Updated dossier for "${updated.title}"`);
  };

  // Open Dossier Drawer for inspect
  const handleOpenDossier = (obj: EditObject) => {
    setSelectedDossier(obj);
    setIsDossierDrawerOpen(true);
  };

  // Toggle selection of object for current compilation
  const handleToggleSelectObject = (objectId: string) => {
    setCompilation((prev) => {
      const exists = prev.objectIds.includes(objectId);
      const nextIds = exists
        ? prev.objectIds.filter((id) => id !== objectId)
        : [...prev.objectIds, objectId];
      return {
        ...prev,
        objectIds: nextIds,
        updatedAt: new Date().toISOString(),
      };
    });
  };

  const handleBulkSelectObjects = (objectIds: string[]) => {
    setCompilation((prev) => ({
      ...prev,
      objectIds,
      updatedAt: new Date().toISOString(),
    }));
  };

  const handleAddCustomObject = (newObj: EditObject) => {
    setAllEditObjects((prev) => [newObj, ...prev]);
    showToast(`Accessioned "${newObj.title}" into Source Registry`);
  };

  // Save Compilation
  const handleSaveCompilation = async () => {
    const updated = { ...compilation, updatedAt: new Date().toISOString() };
    try {
      await compilationPersistence.saveNow({ id: 'current_edit', compilation: updated, editorialMode, pendingTension: newTensionInput });
      await saveEditCompilation(uid, updated, allEditObjects, { ...activeReport, updatedAt: updated.updatedAt }, true);
      setSavedCompilations(await fetchAuthoredCollection<EditCompilation>(uid, 'editCompilations'));
      showToast('Compilation and full report saved on this device.');
    } catch (error) { setSaveError(error instanceof Error ? error.message : 'Compilation could not be saved.'); }
  };
  const handleImportBrowserEdit = async () => {
    await objectPersistence.importExisting();
    try {
      const imported = await importLegacyCollection<EditCompilation>(uid, 'editCompilations');
      await importLegacyCollection<EditReport>(uid, 'editReports');
      await importLegacyCollection(uid, 'editObservations');
      setSavedCompilations(imported.filter(value => value.id !== 'current_edit'));
      setCanImportBrowserEdit(false);
    } catch (error) { setSaveError(error instanceof Error ? error.message : 'Import could not finish.'); }
  };

  // Approve & Publish Circulation Gate
  const handleProceedToCirculation = () => {
    setActiveTab('circulation');
  };

  // Write Back to Taste Graph (with user approval)
  const handleApproveTasteGraphEnrichment = async () => {
    try {
      for (const observation of tasteObservations) await saveWorkspaceRecord(uid, 'editObservations', observation);

      setCompilation((prev) => ({
        ...prev,
        approvedForTasteGraph: true,
      }));
      setIsTasteApprovalModalOpen(false);
      showToast('Approved! Taste Graph enriched with curated aesthetic observations.');
    } catch {
      showToast('Could not enrich Taste Graph.');
    }
  };

  // Circulate to The Clique / Proscenium
  const handleCirculateToClique = () => {
    try {
      const existingRaw = localStorage.getItem(CLIQUE_POSTS_STORAGE_KEY);
      const posts = existingRaw ? JSON.parse(existingRaw) : [];
      const newPost = {
        id: `post_edit_${Date.now()}`,
        authorName: 'Curator Desk',
        authorHandle: '@mimi_desk',
        createdAt: new Date().toISOString(),
        caption: `[THE EDIT] ${compilation.title} — ${compilation.subtitle}\n\n${compilation.thesis.slice(0, 240)}...`,
        imageUrl: activeObjects[0]?.mediaUrl,
        starTag: activeObjects[0]?.starTag || '*curated-edit',
        verified: true,
        editReportId: compilation.id,
      };
      localStorage.setItem(CLIQUE_POSTS_STORAGE_KEY, JSON.stringify([newPost, ...posts]));
      showToast('Circulated to The Clique community stream.');
    } catch {
      showToast('Failed to circulate post.');
    }
  };

  // Bridge to Studio Zine Seed
  const handleSendToStudioZine = () => {
    try {
      const seedPrompt = `[THE EDIT MONOGRAPH SEED]
Title: ${compilation.title}
Subtitle: ${compilation.subtitle}
Intent: ${compilation.intent.replace('_', ' ')}
Thesis: ${compilation.thesis}
Accessioned Objects: ${activeObjects.map((o) => `${o.title} (${o.brandOrMaker}, ${o.materials || 'Textile'})`).join('; ')}
Semiotic Motifs: ${activeObjects.flatMap((o) => o.semioticTags).join(', ')}`;

      localStorage.setItem('mimi_edit_to_zine_seed', seedPrompt);
      localStorage.setItem('mimi_edit_to_zine_cover', activeObjects[0]?.mediaUrl || '');
      showToast('Bridged to Studio Zines! Open Chamber 01 to generate.');
    } catch {
      showToast('Failed to seed Studio Zine.');
    }
  };

  // Download Markdown Export
  const handleDownloadMarkdown = () => {
    const md = `# ${compilation.title}
## ${compilation.subtitle}

**Curatorial Intent:** ${compilation.intent.replace('_', ' ')}  
**Output Format:** ${compilation.outputFormat.replace('_', ' ')}  
**Compiled:** ${new Date().toLocaleDateString()}  

---

### Curatorial Thesis
${compilation.thesis}

---

### Object Dossiers & Marketplace Intelligence (${activeObjects.length} Objects)

${activeObjects
  .map(
    (obj, i) => `#### ${i + 1}. ${obj.title}
- **Category:** ${obj.category}
- **Maker / Brand:** ${obj.brandOrMaker}
- **Materials:** ${obj.materials || 'Inferred'}
- **Verification Status:** ${obj.verificationStatus.toUpperCase()}
- **Ownership:** ${obj.ownershipStatus}
- **Provenance:** ${obj.provenance.collection} (${obj.provenance.whySaved || 'Reference'})
${
  obj.commerceOffers.length > 0
    ? obj.commerceOffers
        .map(
          (o) =>
            `- **Merchant Offer:** [${o.merchantName}](${o.merchantUrl}) — ${
              o.price ? `$${o.price}` : 'Price on request'
            } (${o.availability.replace('_', ' ')})  
  *Disclosure:* ${o.affiliateDisclosure}`
        )
        .join('\n')
    : '- **Merchant Offer:** Link needed'
}

**Evidence & Claims:**
${
  obj.evidenceRecords.length > 0
    ? obj.evidenceRecords
        .map(
          (r) =>
            `- [${r.kind.replace('_', ' ')}] ${r.claim} ${
              r.sourceCitation ? `*(Source: ${r.sourceCitation})*` : ''
            }`
        )
        .join('\n')
    : '- No formal claims logged'
}
`
  )
  .join('\n---\n')}

### Aesthetic Coordinates & Semiotic Motifs
${activeObjects
  .flatMap((o) => o.semioticTags)
  .filter((v, i, a) => a.indexOf(v) === i)
  .map((t) => `- ${t}`)
  .join('\n')}

---
*Generated via Mimi The Edit · Editorial Intelligence & Commerce Desk*
`;

    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `the-edit-${compilation.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Downloaded Markdown monograph.');
  };

  // Toast feedback helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3500);
  };

  return (
    <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 text-nous-text">
      <div aria-label="The Edit saving">
        {canImportBrowserEdit && <button type="button" onClick={handleImportBrowserEdit}>Import this browser’s existing Edit work into this account</button>}
        {(saveError || objectPersistence.error || compilationPersistence.error) && <p role="alert">{saveError || objectPersistence.error || compilationPersistence.error}</p>}
        {objectPersistence.error && <button type="button" onClick={() => objectPersistence.flush().catch(() => {})}>Retry saving dossiers</button>}
        {savedCompilations.filter(value => value.id !== 'current_edit').length > 0 && <label>Saved compilations <select value={compilation.id} onChange={event => {
          const saved = savedCompilations.find(value => value.id === event.target.value); if (saved) setCompilation(saved);
        }}>{savedCompilations.filter(value => value.id !== 'current_edit').map(value => <option key={value.id} value={value.id}>{value.title}</option>)}</select></label>}
        {(!objectPersistence.ready || !compilationPersistence.ready) && <p role="status">Restoring your Edit workspace…</p>}
      </div>
      <fieldset className="contents" disabled={!objectPersistence.ready || !compilationPersistence.ready}>
      {/* Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-nous-text text-nous-base text-xs font-medium shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <Check size={14} className="text-[#109E6C]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Chamber Header: Exactly adhering to Mimi's reclaimed purpose */}
      <div className="mb-8 pb-6 border-b border-nous-border flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[#109E6C] mb-1">
            <span>NO. 010</span>
            <span aria-hidden="true">·</span>
            <span>MIMI STUDIO</span>
            <span aria-hidden="true">·</span>
            <span>PRODUCT ARCHITECTURE & COMMERCE INTELLIGENCE</span>
          </div>
          <h1 className="font-serif italic text-3xl sm:text-4xl text-nous-text tracking-tight">
            The Edit
          </h1>
          <p className="text-sm font-serif italic text-[#109E6C] mt-0.5">
            An editorial intelligence and commerce desk.
          </p>
          <p className="text-xs sm:text-sm text-nous-subtle mt-1.5 max-w-3xl leading-relaxed">
            Compile objects, materials, and references from across Mimi into structured aesthetic knowledge. Research provenance, compare products, construct curated collections, and circulate evidence-backed recommendations through shoppable editorial experiences.
          </p>
        </div>

        {/* 3-Stage Navigation */}
        <div className="flex items-center p-1 bg-nous-base rounded-xl border border-nous-border self-start md:self-auto text-xs font-mono shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('accession')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'accession'
                ? 'bg-nous-surface text-nous-text shadow-xs font-semibold'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            01 · Accession
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('direction')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'direction'
                ? 'bg-nous-surface text-nous-text shadow-xs font-semibold'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            02 · Direction
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('circulation')}
            className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
              activeTab === 'circulation'
                ? 'bg-nous-surface text-nous-text shadow-xs font-semibold'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            03 · Circulation
          </button>
        </div>
      </div>

      {/* =========================================================================
          STAGE 01: ACCESSION
          Gather references, extract metadata, identify objects, verify provenance,
          and resolve duplicates.
      ========================================================================= */}
      {activeTab === 'accession' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Subheader */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-nous-border">
            <div>
              <span className="font-mono text-xs uppercase tracking-wider text-[#109E6C] font-semibold block">
                01 / ACCESSION STAGE
              </span>
              <p className="text-xs text-nous-subtle mt-0.5">
                Gather references, extract metadata, identify objects, verify provenance, and resolve duplicates.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsSourcePickerOpen(true)}
                className="px-4 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-medium flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
              >
                <Layers size={14} />
                <span>Select Sources ({compilation.objectIds.length} Selected)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('direction')}
                className="px-4 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text font-medium flex items-center gap-1.5 hover:bg-nous-base transition-colors cursor-pointer"
              >
                <span>Proceed to Direction</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* Persistent Evidence & Provenance Audit Drawer / Status Bar */}
          <div className="p-4 rounded-xl bg-nous-base/70 border border-nous-border space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-mono">
                <ShieldCheck size={16} className="text-[#109E6C]" />
                <span className="font-semibold uppercase text-nous-text">
                  Evidence & Provenance Audit Ledger
                </span>
                <span className="text-nous-subtle">·</span>
                <span className="text-nous-subtle">
                  {auditFlags.length === 0
                    ? 'All active dossiers pass provenance checks'
                    : `${auditFlags.length} notice(s) flagged for curatorial review`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHighlightedEvidenceId(null);
                  setIsEvidenceDrawerOpen(true);
                }}
                className="text-xs font-mono text-[#109E6C] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Evidence Ledger</span>
                <ArrowRight size={12} />
              </button>
            </div>

            {auditFlags.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
                {auditFlags.map((flag) => {
                  const targetObj = allEditObjects.find((o) => o.id === flag.objectId);
                  return (
                    <div
                      key={flag.id}
                      className="p-3 rounded-lg bg-nous-surface border border-nous-border text-xs space-y-1.5 flex flex-col justify-between"
                    >
                      <div className="flex items-start gap-2">
                        {flag.severity === 'warning' ? (
                          <AlertTriangle size={14} className="text-amber-500 shrink-0 mt-0.5" />
                        ) : (
                          <Info size={14} className="text-blue-500 shrink-0 mt-0.5" />
                        )}
                        <div className="min-w-0">
                          <p className="font-medium text-nous-text leading-tight">{flag.message}</p>
                          <p className="text-[11px] text-nous-subtle mt-0.5 leading-snug">
                            {flag.suggestion}
                          </p>
                        </div>
                      </div>

                      {targetObj && (
                        <button
                          type="button"
                          onClick={() => handleOpenDossier(targetObj)}
                          className="self-end text-[11px] font-mono text-[#109E6C] hover:underline cursor-pointer pt-1"
                        >
                          Resolve in Dossier →
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Shared Source Registry Ecosystem Overview */}
          <div>
            <div className="flex items-center justify-between mb-3 text-xs font-mono">
              <span className="uppercase tracking-wider text-nous-subtle">
                Mimi Source Registry (6 First-Class Collections)
              </span>
              <button
                type="button"
                onClick={() => setIsSourcePickerOpen(true)}
                className="text-[#109E6C] hover:underline cursor-pointer"
              >
                Browse & Filter Registry →
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                {
                  id: 'wardrobe',
                  title: 'Wardrobe',
                  count: allEditObjects.filter((o) => o.provenance.sourceEcosystemKind === 'wardrobe')
                    .length,
                  note: 'Owned & field-tested',
                },
                {
                  id: 'pocket',
                  title: 'Pocket',
                  count: allEditObjects.filter((o) => o.provenance.sourceEcosystemKind === 'pocket')
                    .length,
                  note: 'Visual references',
                },
                {
                  id: 'ascension_pile',
                  title: 'Ascension Pile',
                  count: allEditObjects.filter(
                    (o) => o.provenance.sourceEcosystemKind === 'ascension_pile'
                  ).length,
                  note: 'First-class source materials',
                },
                {
                  id: 'cover_material',
                  title: 'Cover Materials',
                  count: allEditObjects.filter(
                    (o) => o.provenance.sourceEcosystemKind === 'cover_material'
                  ).length,
                  note: 'Facades & color studies',
                },
                {
                  id: 'zine',
                  title: 'Zines',
                  count: allEditObjects.filter((o) => o.provenance.sourceEcosystemKind === 'zine')
                    .length,
                  note: 'Published issues',
                },
                {
                  id: 'external',
                  title: 'External Links',
                  count: allEditObjects.filter((o) => o.provenance.sourceEcosystemKind === 'external')
                    .length,
                  note: 'Web provenance',
                },
              ].map((c) => (
                <div
                  key={c.id}
                  onClick={() => setIsSourcePickerOpen(true)}
                  className="p-3 rounded-xl bg-nous-surface border border-nous-border hover:border-[#109E6C] transition-colors cursor-pointer text-left"
                >
                  <span className="text-[10px] font-mono uppercase text-nous-subtle block">
                    {c.title}
                  </span>
                  <div className="text-xl font-serif italic text-nous-text font-medium mt-0.5">
                    {c.count} <span className="text-xs font-mono not-italic text-nous-subtle">items</span>
                  </div>
                  <span className="text-[10px] text-nous-subtle block mt-1 leading-tight">
                    {c.note}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Active Accessioned Dossiers Grid */}
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-nous-subtle block">
                  Active Accessioned Dossiers ({activeObjects.length} in compilation)
                </span>
                <p className="text-xs text-nous-subtle">
                  Every object below maintains a permanent structured record with provenance, ownership, evidence, and outbound merchant links.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsSourcePickerOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-nous-surface border border-nous-border font-mono text-xs text-nous-text hover:border-[#109E6C] cursor-pointer"
                >
                  + Add / Remove Sources
                </button>
              </div>
            </div>

            {activeObjects.length === 0 ? (
              <div className="p-8 rounded-2xl bg-nous-base/50 border border-dashed border-nous-border text-center space-y-3">
                <FolderPlus size={32} className="mx-auto text-nous-subtle" />
                <p className="font-serif italic text-lg text-nous-text">No objects accessioned yet.</p>
                <p className="text-xs text-nous-subtle max-w-md mx-auto">
                  Click below to open the Source Registry and select garments, pocket references, or cover materials to begin compilation.
                </p>
                <button
                  type="button"
                  onClick={() => setIsSourcePickerOpen(true)}
                  className="px-4 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-medium cursor-pointer"
                >
                  Open Source Registry Picker
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {activeObjects.map((obj) => (
                  <div
                    key={obj.id}
                    className="p-4 rounded-2xl bg-nous-surface border border-nous-border flex flex-col justify-between hover:border-nous-subtle transition-all shadow-xs"
                  >
                    <div>
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2 mb-3 text-[10px] font-mono">
                        <span className="uppercase text-nous-subtle">
                          {obj.provenance.sourceEcosystemKind.replace('_', ' ')}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded font-bold uppercase ${
                              obj.verificationStatus === 'verified'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                : obj.verificationStatus === 'partially_verified'
                                ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                                : 'bg-zinc-500/15 text-zinc-600 dark:text-zinc-400'
                            }`}
                          >
                            {obj.verificationStatus.replace('_', ' ')}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-nous-base border border-nous-border uppercase text-nous-subtle">
                            {obj.ownershipStatus}
                          </span>
                        </div>
                      </div>

                      {/* Media & Identity */}
                      <div className="flex items-start gap-3 mb-3">
                        {obj.mediaUrl ? (
                          <img
                            src={obj.mediaUrl}
                            alt={obj.title}
                            className="w-16 h-16 rounded-xl object-cover border border-nous-border shrink-0"
                          />
                        ) : (
                          <div className="w-16 h-16 rounded-xl bg-nous-base border border-nous-border flex items-center justify-center text-nous-subtle shrink-0">
                            <ImageIcon size={22} />
                          </div>
                        )}

                        <div className="min-w-0 flex-1">
                          <h3 className="font-serif italic text-base text-nous-text font-medium truncate">
                            {obj.title}
                          </h3>
                          <p className="font-mono text-xs text-nous-subtle truncate">
                            {obj.brandOrMaker} · {obj.category}
                          </p>
                          <p className="text-xs text-nous-subtle line-clamp-1 mt-0.5">
                            {obj.materials || 'Textile / Material Spec'}
                          </p>
                        </div>
                      </div>

                      {/* Linked Intelligence Summary */}
                      <div className="p-2.5 rounded-xl bg-nous-base/60 border border-nous-border text-xs space-y-1 mb-3">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-nous-subtle font-mono">Source</span>
                          <span className="text-nous-text truncate ml-2">
                            {obj.provenance.collection}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-nous-subtle font-mono">Commerce</span>
                          <span className="text-nous-text font-mono truncate ml-2">
                            {obj.commerceOffers.length > 0 ? (
                              <span className="text-[#109E6C]">
                                {obj.commerceOffers[0].merchantName}{' '}
                                {obj.commerceOffers[0].price
                                  ? `($${obj.commerceOffers[0].price})`
                                  : ''}
                              </span>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400">Link needed</span>
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-nous-subtle font-mono">Evidence</span>
                          <span className="text-nous-text font-mono">
                            {obj.evidenceRecords.length} claim
                            {obj.evidenceRecords.length === 1 ? '' : 's'} logged
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="pt-2 border-t border-nous-border flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => handleOpenDossier(obj)}
                        className="text-xs font-mono text-[#109E6C] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <span>Inspect Dossier</span>
                        <ArrowRight size={12} />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleToggleSelectObject(obj.id)}
                        className="text-xs font-mono text-nous-subtle hover:text-red-500 cursor-pointer"
                        title="Remove from active compilation"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          STAGE 02: DIRECTION
          Inverted order per user specifications:
          01 / Compilation Intent
          02 / Active Object Dossiers
          03 / Aesthetic Relationships, Semiotic Motifs & Dialectical Tensions
          04 / Editorial Narrative & Output Format Configuration
      ========================================================================= */}
      {activeTab === 'direction' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Subheader & Quick Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-nous-border">
            <div>
              <span className="font-mono text-xs uppercase tracking-wider text-[#109E6C] font-semibold block">
                02 / DIRECTION STAGE
              </span>
              <p className="text-xs text-nous-subtle mt-0.5">
                Interpret aesthetic relationships, compare products, develop editorial narratives, and construct collections.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsSourcePickerOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-nous-text font-mono text-[11px] flex items-center gap-1.5 hover:bg-nous-base transition-colors cursor-pointer"
              >
                <Layers size={13} className="text-[#109E6C]" />
                <span>Select Sources ({compilation.objectIds.length})</span>
              </button>
              <button
                type="button"
                onClick={handleSaveCompilation}
                className="px-3.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-nous-text font-mono text-[11px] flex items-center gap-1.5 hover:bg-nous-base transition-colors cursor-pointer"
              >
                <Bookmark size={13} className="text-[#109E6C]" />
                <span>Save Compilation</span>
              </button>
              {onSendEditToStudio && (
                <button
                  type="button"
                  data-testid="send-edit-to-studio-btn"
                  onClick={async () => {
                    await handleSaveCompilation();
                    const ref = createEditMaterialReference(activeReport, {
                      intent: 'composition',
                    });
                    onSendEditToStudio(
                      ref,
                      `Compose an editorial edition anchored by ${ref.aliasToken} (${activeReport.title}).`
                    );
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#0D7A53] text-white font-mono text-[11px] flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer"
                >
                  <Send size={12} />
                  <span>Send Edit to Studio</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleProceedToCirculation}
                className="px-4 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
              >
                <span>Proceed to Circulation</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* 01 // Compilation Intent (Top per inversion instructions) */}
          <div className="p-6 rounded-3xl bg-nous-surface paper-card border border-nous-border/80 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-nous-border">
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-nous-subtle block">
                  01 // Compilation Intent
                </span>
                <p className="text-xs text-nous-subtle">
                  Select the structural purpose of this compilation.
                </p>
              </div>
              <span className="font-mono text-[11px] text-[#109E6C] uppercase font-semibold">
                ACTIVE: {compilation.intent.replace('_', ' ')}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
              {EDIT_COMPILATION_INTENTS.map((intent) => {
                const isSelected = compilation.intent === intent.id;
                return (
                  <button
                    key={intent.id}
                    type="button"
                    onClick={() =>
                      setCompilation({
                        ...compilation,
                        intent: intent.id,
                        outputFormat:
                          intent.id === 'product_comparison'
                            ? 'comparison_matrix'
                            : intent.id === 'material_research'
                            ? 'material_study'
                            : intent.id === 'editorial_monograph'
                            ? 'citation_slip'
                            : 'capsule_lookbook',
                      })
                    }
                    className={`p-4 rounded-xl text-left border transition-all cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#109E6C] bg-[#109E6C]/8 ring-1 ring-[#109E6C]/40 shadow-xs'
                        : 'border-nous-border bg-nous-base/50 hover:border-nous-subtle'
                    }`}
                  >
                    <div>
                      <h3 className="font-serif italic text-base text-nous-text font-medium mb-1">
                        {intent.label}
                      </h3>
                      <p className="text-xs text-nous-subtle leading-relaxed mb-3">
                        {intent.description}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-nous-border text-[10px] font-mono text-[#0D7A53] dark:text-[#109E6C]">
                      Output: {intent.primaryOutput}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 02 // Active Object Dossiers in Compilation */}
          <div className="p-6 rounded-3xl bg-nous-surface paper-card border border-nous-border/80 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-nous-border">
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-nous-subtle block">
                  02 // Active Object Dossiers ({activeObjects.length})
                </span>
                <p className="text-xs text-nous-subtle">
                  Structured records forming the epistemic basis of this curation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsSourcePickerOpen(true)}
                className="px-3 py-1.5 rounded-lg bg-nous-base border border-nous-border text-xs font-mono text-nous-text hover:border-[#109E6C] cursor-pointer"
              >
                + Add / Manage Sources
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {activeObjects.map((obj) => (
                <div
                  key={obj.id}
                  onClick={() => handleOpenDossier(obj)}
                  className="p-3 rounded-xl bg-nous-base/50 border border-nous-border hover:border-[#109E6C] transition-all cursor-pointer flex flex-col justify-between text-left"
                >
                  <div className="flex items-start gap-2.5">
                    {obj.mediaUrl ? (
                      <img
                        src={obj.mediaUrl}
                        alt={obj.title}
                        className="w-12 h-12 rounded-lg object-cover border border-nous-border shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-lg bg-nous-surface border border-nous-border flex items-center justify-center text-nous-subtle shrink-0">
                        <ImageIcon size={16} />
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <h4 className="font-serif italic text-sm text-nous-text font-medium truncate">
                        {obj.title}
                      </h4>
                      <p className="font-mono text-[10px] text-nous-subtle truncate">
                        {obj.brandOrMaker}
                      </p>
                      <span className="text-[9.5px] font-mono text-[#109E6C] block truncate">
                        {obj.commerceOffers.length > 0
                          ? `Shop Link (${obj.commerceOffers[0].merchantName})`
                          : 'Commerce Link Needed'}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 pt-2 border-t border-nous-border flex items-center justify-between text-[9px] font-mono">
                    <span className="uppercase text-nous-subtle">{obj.ownershipStatus}</span>
                    <span
                      className={`capitalize ${
                        obj.verificationStatus === 'verified'
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          : obj.verificationStatus === 'partially_verified'
                          ? 'text-amber-600 dark:text-amber-400'
                          : 'text-zinc-500'
                      }`}
                    >
                      {obj.verificationStatus.replace('_', ' ')}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 03 // Aesthetic Relationships, Semiotic Motifs & Dialectical Tensions */}
          <div className="p-6 rounded-3xl bg-nous-surface paper-card border border-nous-border/80 shadow-xs space-y-4">
            <span className="font-mono text-xs uppercase tracking-wider text-nous-subtle block">
              03 // Aesthetic Relationships, Semiotic Motifs & Dialectical Tensions
            </span>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Motifs */}
              <div className="p-4 rounded-xl bg-nous-base/50 border border-nous-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase text-nous-subtle">
                    Correlated Semiotic Motifs
                  </span>
                  <span className="text-[10px] font-mono text-[#109E6C]">
                    {activeObjects.flatMap((o) => o.semioticTags).length} tags
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeObjects
                    .flatMap((o) => o.semioticTags)
                    .filter((v, i, a) => a.indexOf(v) === i)
                    .map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 rounded-lg bg-nous-surface border border-nous-border font-mono text-xs text-[#0D7A53] dark:text-[#109E6C]"
                      >
                        {tag}
                      </span>
                    ))}
                </div>
                <p className="text-[11px] text-nous-subtle leading-relaxed">
                  These semiotic coordinates represent verified material and stylistic linkages between accessioned objects.
                </p>
              </div>

              {/* Canonical Wardrobe Members & Relational Intelligence */}
              <div
                data-testid="edit-curatorial-set-panel"
                className="p-4 rounded-xl bg-nous-base/50 border border-nous-border space-y-3 md:col-span-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-mono uppercase text-[#0D7A53] dark:text-emerald-400 font-semibold block">
                      Curatorial Set · Canonical Wardrobe Links &amp; Relational Intelligence
                    </span>
                    <p className="text-[11px] text-nous-subtle">
                      Link Wardrobe items by stable ID (never duplicated) and approve relationships that should guide Studio generation.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <label className="font-mono text-[10px] text-nous-subtle">Studio @Alias</label>
                    <input
                      type="text"
                      value={editAlias}
                      onChange={(e) => setEditAlias(e.target.value)}
                      placeholder={buildEditAlias({ id: compilation.id, title: compilation.title })}
                      className="px-2.5 py-1 rounded-lg bg-nous-surface border border-nous-border font-mono text-[11px] text-nous-text w-48"
                    />
                  </div>
                </div>

                {/* Linked Canonical Wardrobe Members */}
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {curatorialMembers.map((member) => {
                      const wItem = canonicalWardrobeItems.find((w) => w.id === member.itemId);
                      return (
                        <div
                          key={member.itemId}
                          className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-nous-surface border border-nous-border text-xs"
                        >
                          <span className="font-serif italic text-nous-text">
                            {wItem?.title || member.itemId}
                          </span>
                          <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                            · {member.role} (v{member.itemVersion})
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setCuratorialMembers((prev) =>
                                prev.filter((m) => m.itemId !== member.itemId)
                              )
                            }
                            aria-label={`Remove ${wItem?.title || member.itemId} from Edit`}
                            className="text-nous-subtle hover:text-red-600 cursor-pointer"
                          >
                            <X size={11} />
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={newMemberId}
                      onChange={(e) => setNewMemberId(e.target.value)}
                      aria-label="Select Wardrobe item to link"
                      className="px-2.5 py-1.5 rounded-lg bg-nous-surface border border-nous-border font-mono text-[11px] text-nous-text"
                    >
                      <option value="">Link Wardrobe specimen…</option>
                      {canonicalWardrobeItems
                        .filter((w) => !curatorialMembers.some((m) => m.itemId === w.id))
                        .map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.title} ({w.brandOrMaker})
                          </option>
                        ))}
                    </select>
                    <input
                      type="text"
                      value={newMemberRole}
                      onChange={(e) => setNewMemberRole(e.target.value)}
                      placeholder="Compositional role"
                      className="px-2.5 py-1.5 rounded-lg bg-nous-surface border border-nous-border text-xs text-nous-text w-44"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newMemberId) return;
                        const wItem = canonicalWardrobeItems.find((w) => w.id === newMemberId);
                        if (!wItem) return;
                        setCuratorialMembers((prev) => [
                          ...prev,
                          {
                            itemId: wItem.id,
                            itemVersion: wItem.version || 1,
                            role: newMemberRole.trim() || 'Supporting specimen',
                          },
                        ]);
                        setNewMemberId('');
                      }}
                      className="px-3 py-1.5 rounded-lg border border-nous-border bg-nous-surface hover:border-[#0D7A53] font-mono text-[10px] uppercase tracking-wider cursor-pointer"
                    >
                      + Link Item
                    </button>
                  </div>
                </div>

                {/* Relational Intelligence List & Composer */}
                <div className="pt-3 border-t border-nous-border/70 space-y-2.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                    Curatorial Relationships ({curatorialRelationships.filter((r) => r.approvalState === 'approved').length} approved / {curatorialRelationships.length} total)
                  </span>

                  {curatorialRelationships.length > 0 && (
                    <div className="space-y-1.5">
                      {curatorialRelationships.map((rel) => {
                        const src = canonicalWardrobeItems.find((w) => w.id === rel.sourceItemId);
                        const tgt = canonicalWardrobeItems.find((w) => w.id === rel.targetItemId);
                        return (
                          <div
                            key={rel.id}
                            className="p-2.5 rounded-lg bg-nous-surface border border-nous-border flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                                {src?.title || rel.sourceItemId} ↔ {tgt?.title || rel.targetItemId} ·{' '}
                                {EDIT_RELATIONSHIP_TYPE_LABELS[rel.relationshipType]}
                              </div>
                              <p className="text-nous-text text-xs">{rel.rationale}</p>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setCuratorialRelationships((prev) =>
                                    prev.map((r) =>
                                      r.id === rel.id
                                        ? {
                                            ...r,
                                            approvalState:
                                              r.approvalState === 'approved' ? 'proposed' : 'approved',
                                          }
                                        : r
                                    )
                                  )
                                }
                                className={`px-2.5 py-1 rounded font-mono text-[10px] uppercase cursor-pointer ${
                                  rel.approvalState === 'approved'
                                    ? 'bg-[#0D7A53] text-white'
                                    : 'border border-nous-border text-nous-subtle'
                                }`}
                              >
                                {rel.approvalState === 'approved' ? 'Approved' : 'Proposed'}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setCuratorialRelationships((prev) =>
                                    prev.filter((r) => r.id !== rel.id)
                                  )
                                }
                                aria-label="Remove relationship"
                                className="text-nous-subtle hover:text-red-600 cursor-pointer"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {curatorialMembers.length >= 2 && (
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <select
                        value={relSourceId}
                        onChange={(e) => setRelSourceId(e.target.value)}
                        aria-label="Relationship source item"
                        className="sm:col-span-3 px-2 py-1.5 rounded-lg bg-nous-surface border border-nous-border font-mono text-[10px]"
                      >
                        <option value="">Item A…</option>
                        {curatorialMembers.map((m) => {
                          const w = canonicalWardrobeItems.find((x) => x.id === m.itemId);
                          return (
                            <option key={m.itemId} value={m.itemId}>
                              {w?.title || m.itemId}
                            </option>
                          );
                        })}
                      </select>
                      <select
                        value={relTargetId}
                        onChange={(e) => setRelTargetId(e.target.value)}
                        aria-label="Relationship target item"
                        className="sm:col-span-3 px-2 py-1.5 rounded-lg bg-nous-surface border border-nous-border font-mono text-[10px]"
                      >
                        <option value="">Item B…</option>
                        {curatorialMembers.map((m) => {
                          const w = canonicalWardrobeItems.find((x) => x.id === m.itemId);
                          return (
                            <option key={m.itemId} value={m.itemId}>
                              {w?.title || m.itemId}
                            </option>
                          );
                        })}
                      </select>
                      <select
                        value={relType}
                        onChange={(e) =>
                          setRelType(e.target.value as EditCuratorialRelationshipType)
                        }
                        aria-label="Relationship type"
                        className="sm:col-span-2 px-2 py-1.5 rounded-lg bg-nous-surface border border-nous-border font-mono text-[10px]"
                      >
                        {(
                          Object.keys(
                            EDIT_RELATIONSHIP_TYPE_LABELS
                          ) as EditCuratorialRelationshipType[]
                        ).map((k) => (
                          <option key={k} value={k}>
                            {EDIT_RELATIONSHIP_TYPE_LABELS[k]}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={relRationale}
                        onChange={(e) => setRelRationale(e.target.value)}
                        placeholder="Curatorial rationale…"
                        className="sm:col-span-3 px-2.5 py-1.5 rounded-lg bg-nous-surface border border-nous-border text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!relSourceId || !relTargetId || relSourceId === relTargetId || !relRationale.trim()) {
                            return;
                          }
                          setCuratorialRelationships((prev) => [
                            ...prev,
                            {
                              id: `rel_${Date.now().toString(36)}`,
                              sourceItemId: relSourceId,
                              targetItemId: relTargetId,
                              relationshipType: relType,
                              rationale: relRationale.trim(),
                              approvalState: 'approved',
                            },
                          ]);
                          setRelRationale('');
                        }}
                        className="sm:col-span-1 px-2 py-1.5 rounded-lg bg-nous-text text-nous-base font-mono text-[10px] uppercase cursor-pointer"
                      >
                        Add
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Tensions */}
              <div className="p-4 rounded-xl bg-nous-base/50 border border-nous-border space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase text-nous-subtle">
                    Dialectical Tensions
                  </span>
                </div>
                <div className="space-y-2">
                  <div className="p-2 rounded-lg bg-nous-surface border border-nous-border text-xs font-serif italic text-nous-text">
                    {activeObjects[0] && activeObjects[1]
                      ? `${activeObjects[0].title} vs ${activeObjects[1].title}`
                      : 'Architectural Rigor vs Lived Patina'}
                  </div>
                  <div className="p-2 rounded-lg bg-nous-surface border border-nous-border text-xs font-serif italic text-nous-text">
                    Documented Wear Economics vs Ephemeral Seasonal Novelty
                  </div>
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTensionInput}
                    onChange={(e) => setNewTensionInput(e.target.value)}
                    placeholder="Add custom dialectical tension..."
                    className="flex-1 px-2.5 py-1 rounded bg-nous-surface border border-nous-border text-xs text-nous-text"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newTensionInput.trim()) return;
                      showToast(`Added tension: "${newTensionInput.trim()}"`);
                      setNewTensionInput('');
                    }}
                    className="px-3 py-1 rounded bg-nous-text text-nous-base font-mono text-[10px] uppercase font-semibold cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* 04 // Editorial Narrative & Output Format Configuration */}
          <div className="p-6 rounded-3xl bg-nous-surface paper-card border border-nous-border/80 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-nous-border">
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-nous-subtle block">
                  04 // Output Format & Curatorial Narrative
                </span>
                <p className="text-xs text-nous-subtle">
                  Configure output presentation format and author the editorial thesis.
                </p>
              </div>

              {/* Output Format Selector */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-nous-base border border-nous-border font-mono text-[10px]">
                {EDIT_OUTPUT_FORMATS.map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setCompilation({ ...compilation, outputFormat: fmt.id })}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                      compilation.outputFormat === fmt.id
                        ? 'bg-[#0D7A53] text-white font-semibold'
                        : 'text-nous-subtle hover:text-nous-text'
                    }`}
                  >
                    {fmt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-mono uppercase text-nous-subtle block mb-1">
                  Compilation Monograph Title
                </label>
                <input
                  type="text"
                  value={compilation.title}
                  onChange={(e) => setCompilation({ ...compilation, title: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-nous-base border border-nous-border font-serif italic text-xl text-nous-text focus:outline-none focus:ring-1 focus:ring-[#109E6C]"
                />
              </div>

              <div>
                <label className="text-xs font-mono uppercase text-nous-subtle block mb-1">
                  Subtitle / Curatorial Premise
                </label>
                <input
                  type="text"
                  value={compilation.subtitle}
                  onChange={(e) => setCompilation({ ...compilation, subtitle: e.target.value })}
                  className="w-full p-2.5 rounded-lg bg-nous-base border border-nous-border text-sm text-nous-text focus:outline-none focus:ring-1 focus:ring-[#109E6C]"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-mono uppercase text-nous-subtle block mb-1">
                Curatorial Thesis & Intelligence Synthesis
              </label>
              <textarea
                rows={4}
                value={compilation.thesis}
                onChange={(e) => setCompilation({ ...compilation, thesis: e.target.value })}
                className="w-full p-3 rounded-lg bg-nous-base border border-nous-border font-serif italic text-sm text-nous-text leading-relaxed focus:outline-none focus:ring-1 focus:ring-[#109E6C]"
              />
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          STAGE 03: CIRCULATION
          Publish curated edits, generate shoppable modules, track attribution,
          and distribute intelligence across Mimi.
      ========================================================================= */}
      {activeTab === 'circulation' && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Subheader */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-nous-border">
            <div>
              <span className="font-mono text-xs uppercase tracking-wider text-[#109E6C] font-semibold block">
                03 / CIRCULATION STAGE
              </span>
              <p className="text-xs text-nous-subtle mt-0.5">
                Publish curated edits, generate shoppable modules, track attribution, and distribute intelligence across Mimi.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSaveCompilation}
                className="px-3.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-nous-text font-mono text-[11px] flex items-center gap-1.5 hover:bg-nous-base transition-colors cursor-pointer"
              >
                <Bookmark size={13} className="text-[#109E6C]" />
                <span>Save Compilation</span>
              </button>
              <button
                type="button"
                onClick={() => setIsEmbedModalOpen(true)}
                className="px-3.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-nous-text font-mono text-[11px] flex items-center gap-1.5 hover:bg-nous-base transition-colors cursor-pointer"
              >
                <Code size={13} className="text-[#109E6C]" />
                <span>Get Embed Code</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadMarkdown}
                className="px-3.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-nous-text font-mono text-[11px] flex items-center gap-1.5 hover:bg-nous-base transition-colors cursor-pointer"
              >
                <Download size={13} />
                <span>Export Markdown</span>
              </button>
            </div>
          </div>

          {/* Pre-Flight Evidence & Commerce Verification Gate */}
          <div className="p-6 rounded-3xl bg-nous-surface paper-card border border-nous-border/80 shadow-xs space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="uppercase text-[#109E6C] font-bold">
                    PRE-FLIGHT PUBLISHING GATE
                  </span>
                  <span className="text-nous-subtle">·</span>
                  <span className="uppercase text-nous-subtle">
                    {compilation.outputFormat.replace('_', ' ')}
                  </span>
                </div>
                <h2 className="font-serif italic text-2xl text-nous-text mt-1">
                  Verifiable Editorial Marketplace Check
                </h2>
                <p className="text-xs text-nous-subtle mt-1 max-w-2xl">
                  Mimi’s differentiated value is discovery, interpretation, and curation. Outbound merchant links ensure creators are credited without transactional checkout overhead.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsTasteApprovalModalOpen(true)}
                  className="px-4 py-2.5 rounded-xl bg-[#109E6C] text-white text-xs font-medium flex items-center gap-1.5 hover:bg-[#0D7A53] transition-colors cursor-pointer shadow-sm"
                >
                  <Sparkles size={14} />
                  <span>Write Back to Taste Graph ({tasteObservations.length})</span>
                </button>
              </div>
            </div>

            {/* Audit warning if unverified items exist */}
            {auditFlags.some((f) => f.type === 'missing_commerce_link') && (
              <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <AlertTriangle size={16} className="shrink-0" />
                  <span>
                    Some products lack verified outbound merchant links. Outbound links can be added via the Object Dossier Drawer before circulating to external readers.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('accession')}
                  className="font-mono text-[11px] underline shrink-0 cursor-pointer"
                >
                  Review in Accession →
                </button>
              </div>
            )}
          </div>

          {/* Curated Marketplace Presentation */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-nous-subtle block">
                  Shoppable Editorial Collection ({compilation.outputFormat.replace('_', ' ')})
                </span>
                <p className="text-xs text-nous-subtle">
                  Curated objects with verified outbound merchant links and affiliate disclosures.
                </p>
              </div>
            </div>

            {/* If Output format is Comparison Matrix */}
            {compilation.outputFormat === 'comparison_matrix' ? (
              <div className="p-6 rounded-3xl bg-nous-surface paper-card border border-nous-border/80 shadow-xs overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="border-b border-nous-border text-[10px] font-mono uppercase text-nous-subtle">
                      <th className="pb-3 pr-4">Object & Maker</th>
                      <th className="pb-3 px-4">Materials & Weight</th>
                      <th className="pb-3 px-4">Verification</th>
                      <th className="pb-3 px-4">Wear Economics</th>
                      <th className="pb-3 pl-4 text-right">Outbound Sourcing</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-nous-border">
                    {activeObjects.map((obj) => (
                      <tr key={obj.id} className="hover:bg-nous-base/40 transition-colors">
                        <td className="py-3 pr-4">
                          <div className="font-serif italic text-sm text-nous-text font-medium">
                            {obj.title}
                          </div>
                          <div className="font-mono text-[10px] text-nous-subtle">
                            {obj.brandOrMaker} · {obj.category}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-nous-subtle">
                          {obj.materials || 'Inferred spec'}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono uppercase ${
                              obj.verificationStatus === 'verified'
                                ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                                : 'bg-amber-500/15 text-amber-700 dark:text-amber-400'
                            }`}
                          >
                            {obj.verificationStatus.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono text-nous-subtle">
                          {obj.attributes.wearCount !== undefined
                            ? `${obj.attributes.wearCount} wears`
                            : obj.ownershipStatus}
                        </td>
                        <td className="py-3 pl-4 text-right">
                          {obj.commerceOffers.length > 0 ? (
                            <a
                              href={obj.commerceOffers[0].merchantUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-[#109E6C]/10 text-[#0D7A53] dark:text-[#109E6C] font-mono text-[10.5px] hover:bg-[#109E6C]/20 transition-colors"
                            >
                              <span>Shop at {obj.commerceOffers[0].merchantName}</span>
                              <ExternalLink size={10} />
                            </a>
                          ) : (
                            <span className="text-[10px] font-mono text-nous-subtle">
                              Link needed
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              /* Lookbook / Field Review / Curated Marketplace View */
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {activeObjects.map((obj) => (
                  <div
                    key={obj.id}
                    className="p-5 rounded-2xl bg-nous-surface border border-nous-border flex flex-col justify-between space-y-4 hover:border-nous-subtle transition-all shadow-xs"
                  >
                    <div>
                      {obj.mediaUrl && (
                        <div className="relative mb-3.5 overflow-hidden rounded-xl border border-nous-border bg-nous-base aspect-4/3">
                          <img
                            src={obj.mediaUrl}
                            alt={obj.title}
                            className="w-full h-full object-cover"
                          />
                          <span
                            className={`absolute top-2.5 right-2.5 px-2 py-0.5 rounded text-[9.5px] font-mono uppercase font-bold tracking-wider backdrop-blur-md shadow-xs ${
                              obj.verificationStatus === 'verified'
                                ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40'
                                : 'bg-zinc-950/80 text-zinc-300 border border-zinc-500/40'
                            }`}
                          >
                            {obj.verificationStatus.replace('_', ' ')}
                          </span>
                        </div>
                      )}

                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-xs font-mono text-nous-subtle">
                          <span>{obj.brandOrMaker}</span>
                          <span>{obj.category}</span>
                        </div>
                        <h3 className="font-serif italic text-xl text-nous-text font-medium">
                          {obj.title}
                        </h3>
                        <p className="text-xs text-nous-subtle leading-relaxed mt-1">
                          {obj.materials || obj.notes}
                        </p>
                      </div>

                      {/* Evidence Claims Bulleted */}
                      {obj.evidenceRecords.length > 0 && (
                        <div className="mt-3 p-3 rounded-xl bg-nous-base/50 border border-nous-border space-y-1 text-xs">
                          <span className="text-[10px] font-mono text-nous-subtle uppercase block">
                            Documented Evidence
                          </span>
                          {obj.evidenceRecords.slice(0, 2).map((ev) => (
                            <p key={ev.id} className="text-nous-text leading-tight">
                              · {ev.claim}
                            </p>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Outbound Merchant Link */}
                    <div className="pt-3 border-t border-nous-border">
                      {obj.commerceOffers.length > 0 ? (
                        <div className="space-y-1.5">
                          <a
                            href={obj.commerceOffers[0].merchantUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full py-2.5 px-4 rounded-xl bg-nous-text text-nous-base font-medium text-xs flex items-center justify-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
                          >
                            <span>
                              Shop at {obj.commerceOffers[0].merchantName}{' '}
                              {obj.commerceOffers[0].price
                                ? `· $${obj.commerceOffers[0].price}`
                                : ''}
                            </span>
                            <ExternalLink size={13} />
                          </a>
                          <p className="text-[10px] text-nous-subtle text-center truncate">
                            {obj.commerceOffers[0].affiliateDisclosure ||
                              'Direct outbound merchant link.'}
                          </p>
                        </div>
                      ) : (
                        <div className="text-center py-2 text-xs font-mono text-amber-600 dark:text-amber-400">
                          Outbound merchant link needed
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Secondary Ecosystem Distribution Channels */}
          <div className="p-6 rounded-3xl bg-nous-surface paper-card border border-nous-border/80 shadow-xs space-y-4">
            <span className="font-mono text-xs uppercase tracking-wider text-nous-subtle block">
              Mimi Ecosystem Circulation Channels
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <button
                type="button"
                onClick={handleSendToStudioZine}
                className="p-4 rounded-xl bg-nous-base/60 border border-nous-border hover:border-[#109E6C] text-left transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center gap-1.5 font-serif italic text-base text-nous-text font-medium">
                  <FileText size={16} className="text-[#109E6C]" />
                  <span>Seed Studio Zine</span>
                </div>
                <p className="text-nous-subtle text-[11px] leading-relaxed">
                  Bridge this compilation’s thesis and accessioned objects directly into Studio Zine generator.
                </p>
              </button>

              <button
                type="button"
                onClick={handleCirculateToClique}
                className="p-4 rounded-xl bg-nous-base/60 border border-nous-border hover:border-[#109E6C] text-left transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center gap-1.5 font-serif italic text-base text-nous-text font-medium">
                  <Users size={16} className="text-[#109E6C]" />
                  <span>Circulate to The Clique</span>
                </div>
                <p className="text-nous-subtle text-[11px] leading-relaxed">
                  Publish a verified curatorial monograph to The Clique / Proscenium community stream.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setIsEmbedModalOpen(true)}
                className="p-4 rounded-xl bg-nous-base/60 border border-nous-border hover:border-[#109E6C] text-left transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center gap-1.5 font-serif italic text-base text-nous-text font-medium">
                  <Code size={16} className="text-[#109E6C]" />
                  <span>Embed Code Generator</span>
                </div>
                <p className="text-nous-subtle text-[11px] leading-relaxed">
                  Generate responsive iframe embeds for Substack, Shopify, or personal portfolio sites.
                </p>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODALS & DRAWERS
      ========================================================================= */}

      {/* 1. Object Dossier Drawer / Inspector */}
      <ObjectDossierDrawer
        isOpen={isDossierDrawerOpen}
        onClose={() => setIsDossierDrawerOpen(false)}
        object={selectedDossier}
        onUpdateObject={handleUpdateDossier}
      />

      {/* 2. Multi-Collection Source Registry Modal ("Select Sources") */}
      <SourceRegistryModal
        isOpen={isSourcePickerOpen}
        onClose={() => setIsSourcePickerOpen(false)}
        availableObjects={allEditObjects}
        selectedObjectIds={compilation.objectIds}
        onToggleSelectObject={handleToggleSelectObject}
        onBulkSelectObjects={handleBulkSelectObjects}
        onAddCustomExternalObject={handleAddCustomObject}
      />

      {/* 3. Legacy / Complementary Evidence Drawer */}
      <EvidenceDrawer
        isOpen={isEvidenceDrawerOpen}
        onClose={() => setIsEvidenceDrawerOpen(false)}
        items={evidenceDrawerItems}
        highlightedId={highlightedEvidenceId}
      />

      {/* 4. Embed Preview Modal */}
      <EmbedPreviewModal
        isOpen={isEmbedModalOpen}
        onClose={() => setIsEmbedModalOpen(false)}
        report={activeReport}
      />

      {/* 5. Taste Graph Enrichment Approval Modal */}
      {isTasteApprovalModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          onClick={() => setIsTasteApprovalModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-nous-surface paper-card border border-nous-border/80 rounded-3xl shadow-xl p-6 space-y-5"
            role="dialog"
            aria-label="Approve Taste Graph Enrichment"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between pb-3 border-b border-nous-border">
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-[#109E6C] font-semibold block">
                  SOVEREIGN TASTE GRAPH ENRICHMENT
                </span>
                <h3 className="font-serif italic text-2xl text-nous-text mt-1">
                  Approve Aesthetic Observations
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsTasteApprovalModalOpen(false)}
                className="p-1 text-nous-subtle hover:text-nous-text rounded-lg"
              >
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-nous-subtle leading-relaxed">
              Mimi never silently alters your Taste Profile. The {tasteObservations.length} aesthetic observation(s) below were synthesized from this Edit. Approving will enrich personalized recommendations without overriding manual preferences.
            </p>

            <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
              {tasteObservations.map((obs) => (
                <div
                  key={obs.id}
                  className="p-3 rounded-xl bg-nous-base/50 border border-nous-border text-xs space-y-1"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[#109E6C] font-semibold">
                      {obs.semioticTag}
                    </span>
                    <span className="text-[10px] font-mono text-nous-subtle">
                      Confidence: {Math.round(obs.confidence * 100)}%
                    </span>
                  </div>
                  <p className="text-nous-text text-[11px] leading-tight">
                    {obs.observationNote}
                  </p>
                </div>
              ))}
            </div>

            <div className="pt-3 border-t border-nous-border flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsTasteApprovalModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-subtle hover:text-nous-text cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApproveTasteGraphEnrichment}
                className="px-4 py-2 rounded-xl bg-[#109E6C] text-white text-xs font-medium hover:bg-[#0D7A53] cursor-pointer shadow-sm"
              >
                Approve & Enrich Taste Graph
              </button>
            </div>
          </div>
        </div>
      )}
      </fieldset>
    </div>
  );
};

