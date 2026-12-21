import { ChamberInterior, ChamberInstruments, ChamberContinuityTray } from './ChamberInterior';
import { useUser } from '../contexts/UserContext';
import { useRecordCollection } from '../hooks/useRecordCollection';
import { useRecordDraft } from '../hooks/useRecordDraft';
import { fetchWardrobeSnapshot, fetchAuthoredCollection, importLegacyCollection, legacyAvailable, saveCollectionChanges, saveEditCompilation } from '../services/collectionPersistence';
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
  Link2,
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
  ZineMetadata,
} from '../types';
import { PublicEmbedCard } from './PublicEmbedCard';
import { EvidenceDrawer, EvidenceItem } from './EvidenceDrawer';
import { EmbedPreviewModal } from './EmbedPreviewModal';
import { ObjectDossierDrawer } from './ObjectDossierDrawer';
import { SourceRegistryModal } from './SourceRegistryModal';
import { LinkEditToZineModal } from './LinkEditToZineModal';
import { fetchCompleteSemioticSlips } from '../services/semioticSlips';
import {
  buildEditObjectFromSemioticSlip,
  buildEditObjectFromZineTouchpoint,
} from '../utils/editZineBridge';
import { DestinationControls } from './DestinationControls';
import {
  EditObject,
  EditCompilation,
  EditCompilationIntent,
  EditOutputFormat,
  EditEmbedArchetype,
  EDIT_COMPILATION_INTENTS,
  EDIT_OUTPUT_FORMATS,
  EDIT_EMBED_ITEM_SPECTRUM,
  buildCanonicalEditObjects,
  buildDefaultCompilation,
  auditEditCompilation,
  extractTasteGraphObservations,
  inferEditEmbedArchetype,
  migrateLegacyEditObjects,
  migrateLegacyEditCompilation,
  IntelligenceAuditFlag,
  TasteGraphObservation,
} from '../utils/editIntelligenceDesk';
import { buildDefaultAccessions } from '../utils/editorialIntelligence';
import {
  getLocalSpecimens,
  getLocalWardrobeItems,
  getLocalZines,
  saveLocalAnchor,
  saveLocalSpecimen,
} from '../services/localArchive';
import { buildSpecimenFromEditObject } from '../utils/specimenCabinetSync';
import { SemanticMarkerMintModal } from './SemanticMarkerMintModal';
import type { SpecimenRecord } from '../types';
import {
  buildEditAlias,
  sendSavedEditToStudio,
  EDIT_RELATIONSHIP_TYPE_LABELS,
  normalizeAliasHandle,
} from '../utils/materialReferenceResolver';
import { describeEditObjectFacets } from '../utils/interiorContinuity';

interface TheEditChamberProps {
  onSendEditToStudio?: (ref: MaterialReference, promptSeed?: string) => void;
}

export const TheEditChamber: React.FC<TheEditChamberProps> = ({ onSendEditToStudio }) => {
  // Navigation: 3-Stage workflow
  const [activeTab, setActiveTab] = useState<'accession' | 'direction' | 'circulation'>('accession');

  const { user, profile } = useUser();
  const uid = user?.uid || profile?.uid || 'ghost_user';
  const objectPersistence = useRecordCollection<EditObject>(
    uid,
    'editObjects',
    buildCanonicalEditObjects,
    {
      migrate: async (accountUid, initial, observed) => {
        const migrated = migrateLegacyEditObjects(initial);
        if (migrated.changed) {
          await saveCollectionChanges(accountUid, 'editObjects', initial, migrated.items, observed);
        }
        return migrated;
      },
    }
  );
  const { items: allEditObjects, setItems: setAllEditObjects } = objectPersistence;
  const [compilation, setCompilation] = useState<EditCompilation>(() => buildDefaultCompilation(buildCanonicalEditObjects()));
  const [activeArchetypeFilter, setActiveArchetypeFilter] = useState<'all' | EditEmbedArchetype>('all');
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
  const [isMobileChecklistOpen, setIsMobileChecklistOpen] = useState(false);
  const [linkZineModalObjectIds, setLinkZineModalObjectIds] = useState<string[] | null>(null);

  // Live Ecosystem Data
  const [liveWardrobeItems, setLiveWardrobeItems] = useState<WardrobeItem[]>([]);
  const [liveSavedLooks, setLiveSavedLooks] = useState<WardrobeLook[]>([]);
  const [liveSpecimens, setLiveSpecimens] = useState<EvidenceItem[]>([]);
  const [liveZines, setLiveZines] = useState<EvidenceItem[]>([]);
  const [completeZines, setCompleteZines] = useState<ZineMetadata[]>([]);

  // Curatorial Set Intelligence (Canonical Wardrobe links + Approved Relationships)
  const canonicalWardrobeItems = useMemo(
    () => (liveWardrobeItems.length > 0 ? liveWardrobeItems : getLocalWardrobeItems(uid)),
    [liveWardrobeItems, uid]
  );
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
  const [shelvedEditSpecimenIds, setShelvedEditSpecimenIds] = useState<Set<string>>(() =>
    new Set(getLocalSpecimens(uid).map((s) => s.id))
  );
  const [mintModalSpecimen, setMintModalSpecimen] = useState<SpecimenRecord | null>(null);

  useEffect(() => {
    const refreshShelved = () => {
      setShelvedEditSpecimenIds(new Set(getLocalSpecimens(uid).map((s) => s.id)));
    };
    refreshShelved();
    window.addEventListener('mimi:specimens-updated', refreshShelved);
    return () => window.removeEventListener('mimi:specimens-updated', refreshShelved);
  }, [uid]);

  const toEditSpecimen = (obj: EditObject): SpecimenRecord => {
    const primaryOffer = obj.commerceOffers?.[0];
    return buildSpecimenFromEditObject(
      uid,
      {
        id: obj.id,
        title: obj.title,
        brand: obj.brandOrMaker,
        category: obj.category,
        color: obj.color,
        starTag: obj.starTag,
        imageUrl: obj.mediaUrl,
        materialNotes: obj.materials || obj.embedHighlights?.map((h) => `${h.label}: ${h.value}`).join(' · '),
        conceptualBrief: obj.notes || obj.provenance?.whySaved,
        productUrl: primaryOffer?.merchantUrl || obj.provenance?.originalUrl,
        affiliateUrl: primaryOffer?.affiliateDisclosure ? primaryOffer?.merchantUrl : undefined,
        merchant: primaryOffer?.merchantName || obj.brandOrMaker,
        price: primaryOffer?.price,
        tags: [obj.category, obj.brandOrMaker, obj.kind, ...(obj.semioticTags || [])].filter(Boolean) as string[],
      },
      { id: compilation.id, title: compilation.title }
    );
  };

  const handleShelveEditObject = (obj: EditObject) => {
    const spec = toEditSpecimen(obj);
    saveLocalSpecimen(uid, spec);
    setShelvedEditSpecimenIds((prev) => new Set([...prev, spec.id]));
    setToastMessage(`Shelved "${obj.title}" in Specimen Cabinet (${spec.starTag}).`);
    window.setTimeout(() => setToastMessage(null), 4000);
  };

  const handleOpenMintForEditObject = (obj: EditObject) => {
    setMintModalSpecimen(toEditSpecimen(obj));
  };

  // Motifs and Tensions editor inputs
  const [newTensionInput, setNewTensionInput] = useState('');
  const [customTensions, setCustomTensions] = useState<string[]>([]);
  const [thesisOrigin, setThesisOrigin] = useState<'drafted' | 'authored'>('drafted');
  const [editorialMode, setEditorialMode] = useState<
    'independent_critique' | 'commissioned_editorial' | 'opt_in_research'
  >('independent_critique');
  const compilationPersistence = useRecordDraft(uid, 'editCompilations', { id: 'current_edit', compilation, editorialMode, pendingTension: newTensionInput }, saved => {
    setCompilation(migrateLegacyEditCompilation(saved.compilation, allEditObjects));
    setEditorialMode(saved.editorialMode || 'independent_critique');
    setNewTensionInput(saved.pendingTension || '');
  }, objectPersistence.ready, snapshot => objectPersistence.flush(undefined, snapshot.compilation.objectIds));

  // Ensure any cached compilation referencing deprecated Unsplash seed IDs upgrades cleanly once objects load
  useEffect(() => {
    if (!objectPersistence.ready || !compilationPersistence.ready || allEditObjects.length === 0) return;
    setCompilation((prev) => migrateLegacyEditCompilation(prev, allEditObjects));
  }, [objectPersistence.ready, compilationPersistence.ready, allEditObjects]);

  useEffect(() => {
    if (!isTasteApprovalModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setIsTasteApprovalModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isTasteApprovalModalOpen]);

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
      const [zines, savedSlips] = await Promise.all([
        fetchCompleteIssues(uid),
        fetchCompleteSemioticSlips(uid).catch(() => []),
      ]);
      if (active) setCompleteZines(zines);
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

      // Hydrate saved Semiotic Touchpoint Slips & Zine Touchpoint Objects into Source Registry
      const touchpointDossiers = [
        ...savedSlips
          .filter((s) => s.status !== 'archived')
          .map((slip) => buildEditObjectFromSemioticSlip(slip)),
        ...zines
          .slice(0, 24)
          .map((z) => buildEditObjectFromZineTouchpoint(z))
          .filter((d): d is EditObject => Boolean(d)),
      ];
      if (active && touchpointDossiers.length > 0) {
        setAllEditObjects((prev) => {
          const existingIds = new Set(prev.map((o) => o.id));
          const additions = touchpointDossiers.filter((d) => !existingIds.has(d.id));
          return additions.length > 0 ? [...prev, ...additions] : prev;
        });
      }

      const available = await fetchAuthoredCollection<EditCompilation>(uid, 'editCompilations', { emitEvent: false });
      await fetchAuthoredCollection<EditReport>(uid, 'editReports', { emitEvent: false });
      if (active) {
        setSavedCompilations(available.filter(value => value.id !== 'current_edit'));
        setCanImportBrowserEdit(['editObjects', 'editCompilations', 'editReports', 'editObservations'].some(family => legacyAvailable(uid, family as any)));
      }
    } catch (error) { if (active) setSaveError(error instanceof Error ? error.message : 'Could not load saved sources.'); }
    };
    let refreshTimer: ReturnType<typeof setTimeout>;
    let loadInFlight = false;
    const runLoad = () => {
      if (loadInFlight) return;
      loadInFlight = true;
      void load()
        .catch(error => { if (active) setSaveError(error.message); })
        .finally(() => { loadInFlight = false; });
    };
    const refresh = (event: Event) => {
      const status = (event as CustomEvent).detail;
      if (status?.uid === uid && status.id && status.id !== 'collection' && ['wardrobe', 'capsules'].includes(status.family) && ['local', 'synced'].includes(status.state)) {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(runLoad, 500);
      }
    };
    runLoad();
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
      const objFacets = describeEditObjectFacets(obj);

      return {
        productId: obj.id,
        productTitle: obj.title,
        brandOrMaker: obj.brandOrMaker,
        category: obj.category,
        embedArchetype: inferEditEmbedArchetype(obj),
        ownershipLabel: objFacets.ownershipLabel,
        embedHighlights: obj.embedHighlights,
        observedFacts: facts,
        curatorialOpinion: opinion,
        affiliateDisclosure:
          offer?.affiliateDisclosure ||
          (obj.kind === 'material'
            ? 'Non-commercial studio material swatch · Archival reference.'
            : obj.ownershipStatus === 'owned'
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
      // Preparation is not publication; approval to inform taste is not a sharing grant.
      visibility: 'private',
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
  const handleSaveCompilation = async (): Promise<boolean> => {
    setSaveError('');
    const updated = { ...compilation, updatedAt: new Date().toISOString() };
    try {
      await compilationPersistence.saveNow({ id: 'current_edit', compilation: updated, editorialMode, pendingTension: newTensionInput });
      await saveEditCompilation(uid, updated, allEditObjects, { ...activeReport, updatedAt: updated.updatedAt }, true);
      setSavedCompilations(await fetchAuthoredCollection<EditCompilation>(uid, 'editCompilations'));
      showToast('Compilation and full report saved on this device.');
      return true;
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Compilation could not be saved.');
      return false;
    }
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

  // One canonical handoff, shared by Direction and Circulation. No orphaned seed keys.
  const handleSendToStudioZine = async () => {
    if (!onSendEditToStudio) return;
    await sendSavedEditToStudio(activeReport, handleSaveCompilation, onSendEditToStudio);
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

  const isWorkspaceReady = objectPersistence.ready && compilationPersistence.ready;
  const activePersistenceError =
    saveError || objectPersistence.error || compilationPersistence.error;
  const namedCompilations = savedCompilations.filter((value) => value.id !== 'current_edit');

  return (
    <ChamberInterior chamber="the_edit" className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 pb-24 text-nous-text">
      {/* Truthful Persistence & Compilation Bar */}
      <div
        aria-label="The Edit saving"
        data-testid="edit-persistence-bar"
        className="mb-5 rounded-2xl bg-nous-surface/90 paper-card border border-nous-border px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
      >
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-block w-2 h-2 rounded-full bg-[#109E6C] shrink-0" aria-hidden="true" />
          {activePersistenceError ? (
            <p role="alert" className="font-mono text-[11px] text-amber-700 dark:text-amber-300">
              {activePersistenceError}
            </p>
          ) : !isWorkspaceReady ? (
            <p role="status" className="font-mono text-[11px] text-nous-subtle">
              Restoring your Edit workspace…
            </p>
          ) : (
            <span className="font-mono text-[11px] text-nous-subtle">
              Saved on this device · Private working compilation (saving does not publish)
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {canImportBrowserEdit && (
            <button
              type="button"
              onClick={handleImportBrowserEdit}
              className="min-h-[44px] px-3 py-1.5 rounded-xl bg-nous-base border border-[#109E6C]/40 text-[11px] font-mono text-[#0D7A53] dark:text-[#109E6C] hover:bg-[#109E6C]/10 transition-colors cursor-pointer"
            >
              Import this browser’s existing Edit work into this account
            </button>
          )}
          {objectPersistence.error && (
            <button
              type="button"
              onClick={() => objectPersistence.flush().catch(() => {})}
              className="min-h-[44px] px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] font-mono text-amber-800 dark:text-amber-200 hover:bg-amber-500/20 transition-colors cursor-pointer"
            >
              Retry saving dossiers
            </button>
          )}
          {namedCompilations.length > 0 && (
            <label className="inline-flex items-center gap-2 font-mono text-[11px] text-nous-subtle">
              <span>Saved compilations</span>
              <select
                value={compilation.id}
                onChange={(event) => {
                  const saved = savedCompilations.find(
                    (value) => value.id === event.target.value
                  );
                  if (saved) setCompilation(saved);
                }}
                className="min-h-[44px] px-2.5 py-1.5 rounded-xl bg-nous-base border border-nous-border text-xs text-nous-text"
              >
                {namedCompilations.map((value) => (
                  <option key={value.id} value={value.id}>
                    {value.title}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      </div>

      {/* Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 right-6 z-50 px-4 py-2.5 rounded-xl bg-nous-text text-nous-base text-xs font-medium shadow-xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-150"
        >
          <Check size={14} className="text-[#109E6C]" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Chamber Header: Folio Typology */}
      <div className="mb-8 pb-6 border-b border-nous-border flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[#109E6C] mb-1">
            <span>NO. 010</span>
            <span aria-hidden="true">·</span>
            <span>FOLIO</span>
            <span aria-hidden="true">·</span>
            <span>CURATORIAL COMPILATION & PROVENANCE DESK</span>
          </div>
          <h1 className="font-serif italic text-3xl sm:text-4xl text-nous-text tracking-tight">
            The Edit
          </h1>
          <p className="text-sm font-serif italic text-[#109E6C] mt-0.5">
            An editorial intelligence and provenance folio.
          </p>
          <p className="text-xs sm:text-sm text-nous-subtle mt-1.5 max-w-3xl leading-relaxed">
            Accession structured object dossiers, author curatorial direction, and stage evidence-backed compilations for Studio editions or local archival export.
          </p>
        </div>

        {/* 3-Stage Folio Navigation */}
        <div
          role="tablist"
          aria-label="The Edit folio stages"
          data-testid="edit-stage-tablist"
          className="flex items-center p-1 bg-nous-base rounded-2xl border border-nous-border self-start md:self-auto text-xs font-mono shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'accession'}
            onClick={() => setActiveTab('accession')}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'accession'
                ? 'bg-nous-surface text-nous-text shadow-xs font-semibold'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            01 · Accession
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'direction'}
            onClick={() => setActiveTab('direction')}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'direction'
                ? 'bg-nous-surface text-nous-text shadow-xs font-semibold'
                : 'text-nous-subtle hover:text-nous-text'
            }`}
          >
            02 · Direction
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'circulation'}
            onClick={() => setActiveTab('circulation')}
            className={`min-h-[44px] px-3.5 py-2 rounded-xl transition-colors cursor-pointer ${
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
                Inspect selected source dossiers with separate identity, origin, ownership, commercial, and verification facets.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsSourcePickerOpen(true)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-medium flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer shadow-sm"
              >
                <Layers size={14} />
                <span>Select Sources ({compilation.objectIds.length} Selected)</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('direction')}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text font-medium flex items-center gap-1.5 hover:bg-nous-base transition-colors cursor-pointer"
              >
                <span>Proceed to Direction</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          {/* Dominant Surface: Active Accessioned Dossiers Grid (First, above registry summary & audit instruments) */}
          <div data-testid="edit-active-dossiers" className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-nous-subtle block">
                  Active Accessioned Dossiers ({activeObjects.length} presented in this Edit)
                </span>
                <p className="text-xs text-nous-subtle mt-0.5">
                  Showcasing the full spectrum of items you can build an embed around—from tailoring and leather goods to metalwork, scent, and non-commercial material plates.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  data-testid="edit-accession-link-to-zine-btn"
                  onClick={() => setLinkZineModalObjectIds([])}
                  disabled={activeObjects.length === 0}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-nous-text text-nous-base hover:opacity-90 disabled:opacity-50 font-sans text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Link2 size={13} />
                  <span>Link Cards to Zine</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsEmbedModalOpen(true)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-nous-surface border border-nous-border font-mono text-xs text-[#0D7A53] dark:text-[#109E6C] hover:border-[#109E6C] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Code size={13} />
                  <span>Preview Embed Range</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsSourcePickerOpen(true)}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl bg-nous-surface border border-nous-border font-mono text-xs text-nous-text hover:border-[#109E6C] cursor-pointer whitespace-nowrap"
                >
                  + Add / Remove Sources
                </button>
              </div>
            </div>

            {/* Interactive Embeddable Presented Item Range Filter Bar */}
            {(() => {
              const activeArchetypeMeta =
                activeArchetypeFilter === 'all'
                  ? null
                  : EDIT_EMBED_ITEM_SPECTRUM.find((a) => a.id === activeArchetypeFilter) || null;
              const filteredActiveObjects =
                activeArchetypeFilter === 'all'
                  ? activeObjects
                  : activeObjects.filter((o) => inferEditEmbedArchetype(o) === activeArchetypeFilter);

              return (
                <>
                  <div
                    data-testid="edit-embed-archetype-spectrum"
                    className="rounded-2xl bg-nous-surface/90 border border-nous-border p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                      <button
                        type="button"
                        onClick={() => setActiveArchetypeFilter('all')}
                        className={`min-h-[36px] px-3 py-1.5 rounded-lg font-mono text-[11px] whitespace-nowrap transition-colors cursor-pointer shrink-0 border ${
                          activeArchetypeFilter === 'all'
                            ? 'bg-nous-text text-nous-base border-nous-text font-semibold'
                            : 'bg-nous-base text-nous-subtle border-nous-border hover:text-nous-text'
                        }`}
                      >
                        All Presented ({activeObjects.length})
                      </button>
                      {EDIT_EMBED_ITEM_SPECTRUM.map((archetype) => {
                        const count = activeObjects.filter(
                          (o) => inferEditEmbedArchetype(o) === archetype.id
                        ).length;
                        const isSelected = activeArchetypeFilter === archetype.id;
                        return (
                          <button
                            key={archetype.id}
                            type="button"
                            onClick={() => setActiveArchetypeFilter(archetype.id)}
                            className={`min-h-[36px] px-3 py-1.5 rounded-lg font-mono text-[11px] whitespace-nowrap transition-colors cursor-pointer shrink-0 border ${
                              isSelected
                                ? 'bg-[#0D7A53] text-white border-[#0D7A53] font-semibold'
                                : 'bg-nous-base text-nous-subtle border-nous-border hover:text-nous-text'
                            }`}
                          >
                            {archetype.shortLabel} ({count})
                          </button>
                        );
                      })}
                    </div>

                    <div className="pt-2 border-t border-nous-border/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                      {activeArchetypeMeta ? (
                        <div className="min-w-0">
                          <span className="font-mono text-[10px] uppercase tracking-wider text-[#0D7A53] dark:text-[#109E6C] font-semibold">
                            {activeArchetypeMeta.label}
                          </span>
                          <span className="text-nous-subtle mx-2">·</span>
                          <span className="text-nous-text">{activeArchetypeMeta.presentedScope}</span>
                          <p className="font-mono text-[10.5px] text-nous-subtle mt-0.5">
                            Embeds surface: {activeArchetypeMeta.embedFields}
                          </p>
                        </div>
                      ) : (
                        <p className="font-mono text-[10.5px] text-nous-subtle leading-relaxed">
                          <strong className="text-nous-text uppercase">Embeddable Item Range:</strong>{' '}
                          Garments · Leather Goods &amp; Footwear · Fine Jewellery · Fragrance &amp; Beauty Vessels · Materials &amp; Swatches · Runway &amp; Print References. Select any type to inspect its embed fields.
                        </p>
                      )}
                    </div>
                  </div>

                  {activeObjects.length === 0 ? (
                    <div className="p-8 rounded-3xl bg-nous-base/50 border border-dashed border-nous-border text-center space-y-3">
                      <FolderPlus size={32} className="mx-auto text-nous-subtle" />
                      <p className="font-serif italic text-lg text-nous-text">No objects accessioned yet.</p>
                      <p className="text-xs text-nous-subtle max-w-md mx-auto">
                        Open the Source Registry to select wardrobe garments, pocket references, or cover materials to begin compilation.
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsSourcePickerOpen(true)}
                        className="min-h-[44px] px-4 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-medium cursor-pointer"
                      >
                        Open Source Registry Picker
                      </button>
                    </div>
                  ) : filteredActiveObjects.length === 0 && activeArchetypeMeta ? (
                    <div className="p-7 rounded-2xl bg-nous-base/40 border border-dashed border-nous-border text-center space-y-2.5">
                      <p className="font-serif italic text-lg text-nous-text">
                        No {activeArchetypeMeta.label} staged in this Edit yet.
                      </p>
                      <p className="text-xs text-nous-subtle max-w-lg mx-auto">
                        {activeArchetypeMeta.presentedScope}. When embedded, this item type surfaces{' '}
                        <span className="font-mono text-nous-text">{activeArchetypeMeta.embedFields}</span>.
                      </p>
                      <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => setIsSourcePickerOpen(true)}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-nous-text text-nous-base text-xs font-medium cursor-pointer"
                        >
                          Accession from Source Registry
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveArchetypeFilter('all')}
                          className="min-h-[44px] px-4 py-2 rounded-xl bg-nous-surface border border-nous-border text-xs text-nous-text cursor-pointer"
                        >
                          Show All Presented ({activeObjects.length})
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                      {filteredActiveObjects.map((obj) => {
                        const facets = describeEditObjectFacets(obj);
                        const isNonCommercial = obj.kind === 'material' || obj.kind === 'reference';
                        const archetypeMeta = EDIT_EMBED_ITEM_SPECTRUM.find(
                          (a) => a.id === inferEditEmbedArchetype(obj)
                        );
                        return (
                          <article
                            key={obj.id}
                            data-testid={`edit-dossier-card-${obj.id}`}
                            className="rounded-2xl bg-nous-surface paper-card border border-nous-border overflow-hidden flex flex-col justify-between hover:border-nous-subtle transition-all shadow-xs"
                          >
                            <div>
                              {/* Editorial 4:3 Gallery Plate */}
                              <div className="group relative aspect-4/3 bg-nous-base border-b border-nous-border overflow-hidden">
                                {obj.mediaUrl ? (
                                  <img
                                    src={obj.mediaUrl}
                                    alt={facets.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-500"
                                  />
                                ) : (
                                  <div className="w-full h-full flex flex-col items-center justify-center text-nous-subtle px-4 text-center">
                                    <ImageIcon size={22} />
                                    <span className="font-mono text-[9px] uppercase tracking-widest mt-1">
                                      No plate media
                                    </span>
                                  </div>
                                )}
                                <DestinationControls
                                  canonicalObjectId={obj.id}
                                  sourceType="edit"
                                  sourceChamber="the_edit"
                                  title={obj.title}
                                  subtitle={[obj.brandOrMaker, obj.category].filter(Boolean).join(' · ')}
                                  summary={obj.materials || obj.notes || ''}
                                  imageUrl={obj.mediaUrl}
                                  tags={[obj.category, obj.brandOrMaker, obj.verificationStatus].filter(Boolean) as string[]}
                                  visibility="private"
                                  publicationAuthorized={false}
                                  variant="overlay"
                                  position="top-right"
                                  size="sm"
                                  uid={uid}
                                />
                              </div>

                              <div className="p-4 space-y-3">
                                {/* Identity */}
                                <div>
                                  <div className="flex items-center justify-between gap-2 font-mono text-[9.5px] uppercase tracking-[0.15em] text-nous-subtle">
                                    <span className="truncate">{facets.maker}</span>
                                    {archetypeMeta && (
                                      <span className="text-[#0D7A53] dark:text-[#109E6C] shrink-0">
                                        {archetypeMeta.shortLabel}
                                      </span>
                                    )}
                                  </div>
                                  <h3 className="font-serif italic text-lg text-nous-text font-medium leading-snug mt-0.5">
                                    {facets.title}
                                  </h3>
                                  <p className="font-mono text-[10.5px] text-nous-subtle truncate mt-0.5">
                                    {facets.category}
                                  </p>
                                </div>

                                {/* Domain-Specific Embed Highlights */}
                                {obj.embedHighlights && obj.embedHighlights.length > 0 && (
                                  <dl className="pt-2.5 border-t border-nous-border/70 space-y-1 text-[11px]">
                                    {obj.embedHighlights.slice(0, 3).map((hl, hIdx) => (
                                      <div key={hIdx} className="flex items-baseline justify-between gap-2">
                                        <dt className="text-nous-subtle font-mono text-[9.5px] uppercase tracking-wider shrink-0">
                                          {hl.label}
                                        </dt>
                                        <dd className="text-nous-text font-mono text-[10.5px] truncate text-right">
                                          {hl.value}
                                        </dd>
                                      </div>
                                    ))}
                                  </dl>
                                )}

                                {/* Five Distinct Dossier Facets (Never Collapsed) */}
                                <dl className="pt-2.5 border-t border-nous-border/70 text-xs space-y-1">
                                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                                    <dt className="text-nous-subtle font-mono">Origin</dt>
                                    <dd className="text-nous-text truncate text-right">{facets.originLabel}</dd>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                                    <dt className="text-nous-subtle font-mono">Ownership</dt>
                                    <dd className="text-nous-text font-mono truncate text-right">
                                      {facets.ownershipLabel}
                                    </dd>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                                    <dt className="text-nous-subtle font-mono">Commercial</dt>
                                    <dd className="font-mono truncate text-right">
                                      {facets.hasCommercialOffer ? (
                                        <span className="text-[#0D7A53] dark:text-[#109E6C]">
                                          {facets.commercialLabel}
                                        </span>
                                      ) : isNonCommercial ? (
                                        <span className="text-nous-subtle">
                                          Non-commercial reference
                                        </span>
                                      ) : (
                                        <span className="text-amber-700 dark:text-amber-300">
                                          {facets.commercialLabel}
                                        </span>
                                      )}
                                    </dd>
                                  </div>
                                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                                    <dt className="text-nous-subtle font-mono">Verification</dt>
                                    <dd
                                      className={`font-mono font-semibold text-right ${
                                        obj.verificationStatus === 'verified'
                                          ? 'text-emerald-700 dark:text-emerald-400'
                                          : obj.verificationStatus === 'partially_verified'
                                          ? 'text-amber-700 dark:text-amber-300'
                                          : 'text-nous-subtle'
                                      }`}
                                    >
                                      {facets.verificationLabel} · {facets.evidenceSummary}
                                    </dd>
                                  </div>
                                </dl>
                              </div>
                            </div>

                            {/* Actions */}
                            <div className="px-4 py-2.5 border-t border-nous-border bg-nous-base/30 space-y-2">
                              <div className="flex items-center gap-1.5">
                                {(() => {
                                  const expectedSpecId = `spec_edit_${obj.id.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 72)}`;
                                  const isShelved = shelvedEditSpecimenIds.has(expectedSpecId);
                                  return (
                                    <button
                                      type="button"
                                      data-testid={`edit-shelve-cabinet-${obj.id}`}
                                      onClick={() => handleShelveEditObject(obj)}
                                      className={`flex-1 min-h-[30px] px-2.5 py-1 rounded-md border font-mono text-[9.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer truncate ${
                                        isShelved
                                          ? 'border-[#3D5A47]/45 bg-[#3D5A47]/10 text-[#2E4837] dark:text-emerald-300'
                                          : 'border-nous-border bg-nous-surface text-nous-text hover:border-nous-text'
                                      }`}
                                      title="Shelve full Edit object dossier (thumbnail, material notes, conceptual brief, product URL) into Specimen Cabinet"
                                    >
                                      {isShelved ? 'Shelved in Cabinet ✓' : 'Shelve in Specimen Cabinet'}
                                    </button>
                                  );
                                })()}
                                <button
                                  type="button"
                                  data-testid={`edit-mint-marker-${obj.id}`}
                                  onClick={() => handleOpenMintForEditObject(obj)}
                                  className="min-h-[30px] px-2.5 py-1 rounded-md border border-nous-border bg-nous-surface text-nous-subtle hover:border-nous-text hover:text-nous-text font-mono text-[9.5px] uppercase tracking-[0.12em] transition-colors cursor-pointer shrink-0"
                                  title="Mint whole-item *star-tag and suggested material attribute Semantic Markers"
                                >
                                  *Mint Marker
                                </button>
                              </div>
                              <div className="flex items-center justify-between gap-2 pt-1 border-t border-nous-border/50">
                                <button
                                  type="button"
                                  onClick={() => handleOpenDossier(obj)}
                                  className="min-h-[32px] px-1 text-xs font-mono text-[#0D7A53] dark:text-[#109E6C] hover:underline flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                >
                                  <span>Inspect</span>
                                  <ArrowRight size={12} />
                                </button>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    data-testid={`edit-link-card-to-zine-${obj.id}`}
                                    onClick={() => setLinkZineModalObjectIds([obj.id])}
                                    className="min-h-[32px] px-2 text-xs font-mono text-nous-text hover:text-[#0D7A53] dark:hover:text-[#109E6C] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                                    title="Link this touchpoint or commerce card directly into a Zine"
                                  >
                                    <Link2 size={11} />
                                    <span>Link to Zine</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleToggleSelectObject(obj.id)}
                                    className="min-h-[32px] px-1.5 text-xs font-mono text-nous-subtle hover:text-red-500 cursor-pointer whitespace-nowrap"
                                    title="Remove from active compilation"
                                  >
                                    Remove
                                  </button>
                                </div>
                              </div>
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  )}
                </>
              );
            })()}
          </div>

          {/* Secondary Instrument: Source Registry Ecosystem Overview (Collapsible below dossiers) */}
          <ChamberInstruments label={`Source registry overview · ${allEditObjects.length} indexed records across 6 collections`}>
            <div className="flex items-center justify-between mb-3 text-xs font-mono">
              <span className="uppercase tracking-wider text-nous-subtle">
                Mimi Source Registry (6 First-Class Collections)
              </span>
              <button
                type="button"
                onClick={() => setIsSourcePickerOpen(true)}
                className="text-[#0D7A53] dark:text-[#109E6C] hover:underline cursor-pointer"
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
                  note: 'Saved editions',
                },
                {
                  id: 'external',
                  title: 'External Links',
                  count: allEditObjects.filter((o) => o.provenance.sourceEcosystemKind === 'external')
                    .length,
                  note: 'Web provenance',
                },
              ].map((c) => (
                <button
                  type="button"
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
                </button>
              ))}
            </div>
          </ChamberInstruments>

          {/* Secondary Instrument: Persistent Evidence & Provenance Audit Ledger */}
          <ChamberInstruments label="Accession evidence & provenance ledger">
            <div className="flex flex-wrap items-center justify-between gap-2">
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
                className="text-xs font-mono text-[#0D7A53] dark:text-[#109E6C] hover:underline flex items-center gap-1 cursor-pointer"
              >
                <span>Open Evidence Ledger</span>
                <ArrowRight size={12} />
              </button>
            </div>

            {auditFlags.length > 0 && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
                {auditFlags.map((flag) => {
                  const targetObj = allEditObjects.find((o) => o.id === flag.objectId);
                  return (
                    <div
                      key={flag.id}
                      className="p-3 rounded-xl bg-nous-surface border border-nous-border text-xs space-y-1.5 flex flex-col justify-between"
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
                          className="self-end text-[11px] font-mono text-[#0D7A53] dark:text-[#109E6C] hover:underline cursor-pointer pt-1"
                        >
                          Resolve in Dossier →
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </ChamberInstruments>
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
                  onClick={handleSendToStudioZine}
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

          {/* 01 // Compilation Intent */}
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
              <span className="font-mono text-[11px] text-[#0D7A53] dark:text-[#109E6C] uppercase font-semibold">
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

          {/* 02 // Editorial Thesis & Output Format (Promoted to lead Folio direction) */}
          <div className="p-6 rounded-3xl bg-nous-surface paper-card border border-nous-border/80 shadow-xs space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-nous-border">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs uppercase tracking-wider text-nous-subtle">
                    02 // Output Format & Curatorial Thesis
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-nous-base border border-nous-border font-mono text-[10px] text-[#0D7A53] dark:text-[#109E6C]">
                    {thesisOrigin === 'authored' ? 'Authored curatorial thesis' : 'Drafted synthesis'}
                  </span>
                </div>
                <p className="text-xs text-nous-subtle mt-0.5">
                  Configure output format and author the monograph argument carried into Studio or export.
                </p>
              </div>

              {/* Output Format Selector */}
              <div className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-nous-base border border-nous-border font-mono text-[10px]">
                {EDIT_OUTPUT_FORMATS.map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setCompilation({ ...compilation, outputFormat: fmt.id })}
                    className={`min-h-[36px] px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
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
                  onChange={(e) => {
                    setThesisOrigin('authored');
                    setCompilation({ ...compilation, title: e.target.value });
                  }}
                  className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border font-serif italic text-xl text-nous-text focus:outline-none focus:ring-1 focus:ring-[#109E6C]"
                />
              </div>

              <div>
                <label className="text-xs font-mono uppercase text-nous-subtle block mb-1">
                  Subtitle / Curatorial Premise
                </label>
                <input
                  type="text"
                  value={compilation.subtitle}
                  onChange={(e) => {
                    setThesisOrigin('authored');
                    setCompilation({ ...compilation, subtitle: e.target.value });
                  }}
                  className="w-full p-2.5 rounded-xl bg-nous-base border border-nous-border text-sm text-nous-text focus:outline-none focus:ring-1 focus:ring-[#109E6C]"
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
                onChange={(e) => {
                  setThesisOrigin('authored');
                  setCompilation({ ...compilation, thesis: e.target.value });
                }}
                className="w-full p-3 rounded-xl bg-nous-base border border-nous-border font-serif italic text-sm text-nous-text leading-relaxed focus:outline-none focus:ring-1 focus:ring-[#109E6C]"
              />
            </div>
          </div>

          {/* 02 // Active Object Dossiers in Compilation */}
          <div className="p-6 rounded-3xl bg-nous-surface paper-card border border-nous-border/80 shadow-xs space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-nous-border">
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-nous-subtle block">
                  03 // Active Object Dossiers ({activeObjects.length})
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
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded-lg object-cover object-top border border-nous-border shrink-0"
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
                      <span className="text-[9.5px] font-mono text-[#0D7A53] dark:text-[#109E6C] block truncate">
                        {obj.commerceOffers.length > 0
                          ? `Source (${obj.commerceOffers[0].merchantName})`
                          : obj.kind === 'material' || obj.kind === 'reference'
                          ? 'Archival / Material Reference'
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
              04 // Aesthetic Relationships, Canonical Wardrobe Links & Dialectical Tensions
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
                  <span className="text-[10px] font-mono text-nous-subtle">
                    {2 + customTensions.length} active
                  </span>
                </div>
                <div className="space-y-2">
                  <div className="p-2.5 rounded-lg bg-nous-surface border border-nous-border text-xs font-serif italic text-nous-text">
                    {activeObjects[0] && activeObjects[1]
                      ? `${activeObjects[0].title} vs ${activeObjects[1].title}`
                      : 'Architectural Rigor vs Lived Patina'}
                  </div>
                  <div className="p-2.5 rounded-lg bg-nous-surface border border-nous-border text-xs font-serif italic text-nous-text">
                    Documented Wear Economics vs Ephemeral Seasonal Novelty
                  </div>
                  {customTensions.map((tension, idx) => (
                    <div
                      key={`${tension}-${idx}`}
                      className="p-2.5 rounded-lg bg-nous-surface border border-[#109E6C]/35 text-xs font-serif italic text-nous-text flex items-center justify-between gap-2"
                    >
                      <span>{tension}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCustomTensions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove tension ${tension}`}
                        className="text-nous-subtle hover:text-red-500 cursor-pointer shrink-0"
                      >
                        <X size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newTensionInput}
                    onChange={(e) => setNewTensionInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newTensionInput.trim()) {
                        e.preventDefault();
                        const next = newTensionInput.trim();
                        setCustomTensions((prev) => [...prev, next]);
                        showToast(`Added tension: "${next}"`);
                        setNewTensionInput('');
                      }
                    }}
                    placeholder="Add custom dialectical tension..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-nous-surface border border-nous-border text-xs text-nous-text"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = newTensionInput.trim();
                      if (!next) return;
                      setCustomTensions((prev) => [...prev, next]);
                      showToast(`Added tension: "${next}"`);
                      setNewTensionInput('');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-nous-text text-nous-base font-mono text-[10px] uppercase font-semibold cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          STAGE 03: CIRCULATION
          Publish curated edits, generate shoppable modules, track attribution,
          and distribute intelligence across Mimi.
      ========================================================================= */}
      {activeTab === 'circulation' && (() => {
        const hasSequence = activeObjects.length > 0 && Boolean(compilation.title?.trim());
        const hasSourceCredits =
          activeObjects.length > 0 &&
          !auditFlags.some((f) => f.type === 'missing_commerce_link');
        const hasIntegrity = activeObjects.length > 0;
        const leadObject = activeObjects.find((o) => o.mediaUrl) || activeObjects[0] || null;
        const checklistRows = [
          {
            id: 'sequence',
            label: 'Content & sequence',
            complete: hasSequence,
            detail: hasSequence
              ? `${activeObjects.length} ${activeObjects.length === 1 ? 'dossier' : 'dossiers'} sequenced`
              : 'Add title and dossiers in Accession',
          },
          {
            id: 'credits',
            label: 'Source credits',
            complete: hasSourceCredits,
            detail: hasSourceCredits
              ? 'Outbound merchant links verified'
              : 'Some dossiers need merchant links',
          },
          {
            id: 'integrity',
            label: 'Edition integrity',
            complete: hasIntegrity,
            detail: hasIntegrity
              ? `${compilation.outputFormat.replace('_', ' ')} layout ready`
              : 'Stage at least one dossier',
          },
          {
            id: 'visibility',
            label: 'Visibility',
            complete: false,
            detail: 'Private draft on this device',
          },
          {
            id: 'destination',
            label: 'Destination',
            complete: false,
            detail: 'Stage in Studio to configure audience',
          },
        ];

        return (
          <div className="space-y-6 animate-in fade-in duration-200">
            {/* Top Strip: THE EDIT / EDITION PROOF */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-nous-border">
              <div>
                <span className="font-mono text-xs uppercase tracking-[0.2em] text-[#0D7A53] dark:text-[#109E6C] font-semibold block">
                  THE EDIT / EDITION PROOF · 03 CIRCULATION STAGE
                </span>
                <p className="text-xs text-nous-subtle mt-0.5">
                  Review your two-page editorial proof and release checklist. Local previews and exports never publish this compilation automatically.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEmbedModalOpen(true)}
                  className="px-3.5 py-2 rounded-xl bg-nous-surface border border-nous-border text-nous-text font-mono text-[11px] flex items-center gap-1.5 hover:bg-nous-base transition-colors cursor-pointer"
                >
                  <Code size={13} className="text-[#109E6C]" />
                  <span>Inspect Embed Preview</span>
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

            {/* Desktop 8/4 Edition Proof + Release Checklist Split */}
            <div
              data-testid="edit-edition-proof-layout"
              className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
            >
              {/* Left Dominant Proof Spread & Curated Collection (8 cols) */}
              <div className="lg:col-span-8 space-y-6">
                {/* Framed Two-Page Editorial Proof Spread */}
                <div
                  data-testid="edit-proof-spread"
                  className="rounded-3xl bg-nous-surface paper-card border border-nous-border/80 p-5 sm:p-6 shadow-xs space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-nous-subtle">
                      EDITION PROOF SPREAD · {compilation.outputFormat.replace('_', ' ').toUpperCase()}
                    </span>
                    <span className="font-mono text-[10px] text-[#0D7A53] dark:text-emerald-400">
                      <span className="md:hidden">Swipe spread · </span>Private local proof
                    </span>
                  </div>

                  <div
                    data-testid="edit-swipeable-spread-track"
                    className="flex md:grid md:grid-cols-2 overflow-x-auto md:overflow-visible snap-x snap-mandatory no-scrollbar gap-4 rounded-2xl bg-nous-panel/70 border border-nous-border p-3.5 sm:p-5"
                  >
                    {/* Spread Left: Cover Plate */}
                    <div className="min-w-[88%] md:min-w-0 snap-center rounded-2xl bg-nous-base border border-nous-border p-4 sm:p-5 flex flex-col justify-between gap-4 min-h-[250px] sm:min-h-[260px]">
                      <div className="flex items-center justify-between">
                        <span className="font-mono text-[11px] uppercase tracking-[0.22em] text-nous-text font-semibold">
                          MIMI::YOU
                        </span>
                        <span className="font-mono text-[10px] text-nous-subtle">
                          THE EDIT · 01
                        </span>
                      </div>

                      <div className="rounded-xl overflow-hidden border border-nous-border bg-nous-panel aspect-4/3 flex items-center justify-center">
                        {leadObject?.mediaUrl ? (
                          <img
                            src={leadObject.mediaUrl}
                            alt={leadObject.title}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <div className="p-5 text-center space-y-1.5">
                            <BookOpen size={22} className="mx-auto text-nous-subtle" aria-hidden="true" />
                            <span className="block font-mono text-[10px] uppercase tracking-widest text-nous-subtle">
                              {activeObjects.length} Curated {activeObjects.length === 1 ? 'Object' : 'Objects'}
                            </span>
                          </div>
                        )}
                      </div>

                      <div>
                        <h2 className="font-serif italic text-xl sm:text-2xl text-nous-text leading-snug">
                          {compilation.title || 'Untitled Working Compilation'}
                        </h2>
                        <p className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle mt-1">
                          {activeObjects.length} dossiers · Private working proof
                        </p>
                      </div>
                    </div>

                    {/* Spread Right: Editorial Thesis & Sequence Ledger */}
                    <div className="min-w-[88%] md:min-w-0 snap-center rounded-2xl bg-nous-base border border-nous-border p-4 sm:p-5 flex flex-col justify-between gap-4 min-h-[250px] sm:min-h-[260px]">
                      <div className="space-y-3">
                        <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#0D7A53] dark:text-emerald-400 block">
                          EDITORIAL THESIS · 02
                        </span>
                        <p className="font-serif italic text-base text-nous-text leading-relaxed line-clamp-4">
                          {compilation.thesis ||
                            'No curatorial thesis drafted yet. Frame your organizing perspective in Stage 02.'}
                        </p>
                      </div>

                      <div className="space-y-2 border-t border-nous-border pt-3">
                        <span className="font-mono text-[10px] uppercase tracking-wider text-nous-subtle block">
                          SEQUENCED OBJECTS ({activeObjects.length})
                        </span>
                        {activeObjects.slice(0, 3).map((obj, idx) => (
                          <div
                            key={obj.id}
                            className="flex items-center justify-between gap-2 text-xs"
                          >
                            <span className="font-serif italic text-nous-text truncate">
                              0{idx + 1}. {obj.title}
                            </span>
                            <span className="font-mono text-[10px] text-nous-subtle shrink-0">
                              {obj.brandOrMaker}
                            </span>
                          </div>
                        ))}
                        {activeObjects.length > 3 && (
                          <p className="font-mono text-[10px] text-nous-subtle">
                            + {activeObjects.length - 3} more in collection below
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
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
                            <th className="pb-3 pr-4">Object &amp; Maker</th>
                            <th className="pb-3 px-4">Materials &amp; Weight</th>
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
                                ) : obj.kind === 'material' || obj.kind === 'reference' ? (
                                  <span className="text-[10px] font-mono text-nous-subtle">
                                    Archival Reference · Non-commercial
                                  </span>
                                ) : (
                                  <span className="text-[10px] font-mono text-amber-700 dark:text-amber-300">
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
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      {activeObjects.map((obj) => (
                        <div
                          key={obj.id}
                          className="p-5 rounded-2xl bg-nous-surface border border-nous-border flex flex-col justify-between space-y-4 hover:border-nous-subtle transition-all shadow-xs"
                        >
                          <div>
                            {obj.mediaUrl && (
                              <div className="group relative mb-3.5 overflow-hidden rounded-xl border border-nous-border bg-nous-base aspect-4/3">
                                <img
                                  src={obj.mediaUrl}
                                  alt={obj.title}
                                  referrerPolicy="no-referrer"
                                  className="w-full h-full object-cover object-top"
                                />
                                <span
                                  className={`absolute top-2.5 left-2.5 px-2 py-0.5 rounded text-[9.5px] font-mono uppercase font-bold tracking-wider backdrop-blur-md shadow-xs ${
                                    obj.verificationStatus === 'verified'
                                      ? 'bg-emerald-950/80 text-emerald-300 border border-emerald-500/40'
                                      : 'bg-zinc-950/80 text-zinc-300 border border-zinc-500/40'
                                  }`}
                                >
                                  {obj.verificationStatus.replace('_', ' ')}
                                </span>
                                <DestinationControls
                                  canonicalObjectId={obj.id}
                                  sourceType="edit"
                                  sourceChamber="the_edit"
                                  title={obj.title}
                                  subtitle={[obj.brandOrMaker, obj.category].filter(Boolean).join(' · ')}
                                  summary={obj.materials || obj.notes || ''}
                                  imageUrl={obj.mediaUrl}
                                  tags={[obj.category, obj.brandOrMaker, obj.verificationStatus].filter(Boolean) as string[]}
                                  visibility="private"
                                  publicationAuthorized={false}
                                  variant="overlay"
                                  position="top-right"
                                  size="sm"
                                  uid={uid}
                                />
                              </div>
                            )}

                            <div className="space-y-1">
                              <div className="flex items-center justify-between gap-2 text-xs font-mono text-nous-subtle">
                                <span>{obj.brandOrMaker}</span>
                                <div className="flex items-center gap-2">
                                  <span>{obj.category}</span>
                                  {!obj.mediaUrl && (
                                    <DestinationControls
                                      canonicalObjectId={obj.id}
                                      sourceType="edit"
                                      sourceChamber="the_edit"
                                      title={obj.title}
                                      subtitle={[obj.brandOrMaker, obj.category].filter(Boolean).join(' · ')}
                                      summary={obj.materials || obj.notes || ''}
                                      tags={[obj.category, obj.brandOrMaker].filter(Boolean) as string[]}
                                      visibility="private"
                                      publicationAuthorized={false}
                                      variant="inline"
                                      size="sm"
                                      uid={uid}
                                    />
                                  )}
                                </div>
                              </div>
                              <h3 className="font-serif italic text-xl text-nous-text font-medium">
                                {obj.title}
                              </h3>
                              <p className="text-xs text-nous-subtle leading-relaxed mt-1">
                                {obj.materials || obj.notes}
                              </p>
                            </div>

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
                            ) : obj.kind === 'material' || obj.kind === 'reference' ? (
                              <div className="text-center py-2 text-xs font-mono text-nous-subtle">
                                Archival / Material Reference · Non-commercial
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
              </div>

              {/* Right Sticky Release Checklist & Honest Circulation Gate Rail (Collapsible summary on mobile, always open on lg+) */}
              <aside
                data-testid="edit-release-checklist"
                aria-label="Edition release checklist"
                className="lg:col-span-4 lg:sticky lg:top-20 space-y-4"
              >
                <div
                  data-testid="edit-circulation-gate"
                  className="p-4 sm:p-5 rounded-3xl bg-nous-surface paper-card border border-nous-border/80 shadow-xs space-y-4"
                >
                  <div className="flex items-start justify-between gap-3 border-b border-nous-border pb-3">
                    <div className="space-y-1">
                      <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-nous-text font-semibold block">
                        RELEASE CHECKLIST ({checklistRows.filter((r) => r.complete).length}/{checklistRows.length})
                      </span>
                      <p className="font-sans text-xs text-nous-subtle leading-relaxed">
                        Private Working Compilation · Local Preview &amp; Studio Handoff
                      </p>
                    </div>
                    <button
                      type="button"
                      data-testid="edit-mobile-checklist-toggle"
                      aria-expanded={isMobileChecklistOpen}
                      onClick={() => setIsMobileChecklistOpen((prev) => !prev)}
                      className="lg:hidden min-h-[36px] px-3 py-1 rounded-full border border-nous-border bg-nous-panel font-mono text-[10px] uppercase tracking-wider text-nous-text shrink-0 cursor-pointer"
                    >
                      {isMobileChecklistOpen ? 'Hide' : 'Details'}
                    </button>
                  </div>

                  {/* Checklist Items & Gate Body (Always visible on desktop, expandable on mobile) */}
                  <div className={`${isMobileChecklistOpen ? 'block' : 'hidden'} lg:block space-y-4`}>
                    <ul className="space-y-2.5">
                      {checklistRows.map((row) => (
                        <li key={row.id} className="flex items-start gap-2.5">
                          <span
                            aria-hidden="true"
                            className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                              row.complete
                                ? 'bg-[#109E6C]/15 border-[#109E6C] text-[#0D7A53] dark:text-emerald-300'
                                : 'bg-nous-panel border-nous-border text-transparent'
                            }`}
                          >
                            <Check size={12} />
                          </span>
                          <div className="min-w-0">
                            <div className="font-sans text-sm font-medium text-nous-text leading-tight">
                              {row.label}
                            </div>
                            <div className="font-sans text-[11px] text-nous-subtle leading-snug">
                              {row.detail}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>

                    {/* Audit Warning if Unverified Links */}
                    {auditFlags.some((f) => f.type === 'missing_commerce_link') && (
                      <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 space-y-1.5">
                        <div className="flex items-start gap-2">
                          <AlertTriangle size={14} className="shrink-0 mt-0.5" />
                          <span>
                            Some dossiers lack outbound merchant links. Add links before staging in Studio.
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setActiveTab('accession')}
                          className="font-mono text-[11px] underline cursor-pointer"
                        >
                          Review in Accession →
                        </button>
                      </div>
                    )}

                    {/* Honest Circulation Boundary Note */}
                    <div className="p-3 rounded-xl bg-nous-base/60 border border-nous-border space-y-1.5 text-[11px]">
                      <span className="font-mono uppercase text-[10px] text-[#0D7A53] dark:text-[#109E6C] font-semibold block">
                        Circulation requires an edition
                      </span>
                      <p className="text-nous-subtle leading-relaxed">
                        Saving this Edit keeps it private on this device. Direct Edit hosted publication and account-generated iframe/Shopify embeds remain unavailable pending backend implementation.
                      </p>
                    </div>
                  </div>

                  {/* Honest Visibility Status (Always visible even when collapsed on mobile) */}
                  <div className="pt-2 border-t border-nous-border flex items-center justify-between gap-2 text-xs">
                    <span className="font-sans text-nous-subtle">Visibility:</span>
                    <span className="font-mono text-[11px] font-semibold text-nous-text">
                      Private draft
                    </span>
                  </div>
                </div>
              </aside>
            </div>

            {/* Full-Width Bottom Action Continuity Bar */}
            <ChamberContinuityTray
              data-testid="edit-bottom-action-bar"
              label="EDITION PROOF ACTIONS"
              stickyMobile
              actions={
                <>
                  <button
                    type="button"
                    data-testid="edit-save-draft-btn"
                    onClick={handleSaveCompilation}
                    className="min-h-[42px] px-4 py-2 rounded-full border border-nous-border bg-nous-panel text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer flex items-center gap-1.5"
                  >
                    <Bookmark size={13} className="text-[#109E6C]" />
                    <span>Save draft</span>
                  </button>
                  <button
                    type="button"
                    data-testid="edit-export-proof-btn"
                    onClick={() => setIsEmbedModalOpen(true)}
                    className="min-h-[42px] px-4 py-2 rounded-full border border-nous-border bg-nous-panel text-nous-text font-sans text-xs font-medium hover:border-[#109E6C] transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Code size={13} className="text-[#109E6C]" />
                    <span>Export proof</span>
                  </button>
                  <button
                    type="button"
                    data-testid="edit-circulation-link-to-zine-btn"
                    onClick={() => setLinkZineModalObjectIds([])}
                    disabled={activeObjects.length === 0}
                    className="min-h-[42px] px-4 py-2 rounded-full border border-[#0D7A53]/60 bg-[#0D7A53]/10 text-[#0D7A53] dark:text-emerald-300 font-sans text-xs font-semibold hover:bg-[#0D7A53]/15 disabled:opacity-50 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <Link2 size={13} />
                    <span>Link Cards to Zine</span>
                  </button>
                  <button
                    type="button"
                    data-testid="edit-stage-in-studio-btn"
                    onClick={handleSendToStudioZine}
                    className="min-h-[42px] px-5 py-2 rounded-full bg-nous-text text-nous-base font-sans text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-xs flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <FileText size={13} />
                    <span>Stage in Studio to Publish</span>
                  </button>
                </>
              }
            >
              <span className="font-sans text-xs text-nous-subtle">
                Visibility: <strong className="font-medium text-nous-text">Private draft</strong> · Local Markdown &amp; Press Card PNG supported.
              </span>
            </ChamberContinuityTray>
          </div>
        );
      })()}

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
        sourceItems={evidenceDrawerItems}
        onChangeTemplate={(template) =>
          setCompilation((prev) => ({
            ...prev,
            outputFormat: template as EditOutputFormat,
            updatedAt: new Date().toISOString(),
          }))
        }
      />

      {/* 5. Semantic Marker Minting Modal (Whole-Item + Suggested Material Attributes) */}
      <SemanticMarkerMintModal
        isOpen={Boolean(mintModalSpecimen)}
        ownerId={uid}
        specimen={mintModalSpecimen}
        onClose={() => setMintModalSpecimen(null)}
        onMintComplete={({ specimen, mintedMarkers, insertInStudio }) => {
          saveLocalSpecimen(uid, specimen);
          setShelvedEditSpecimenIds((prev) => new Set([...prev, specimen.id]));
          for (const marker of mintedMarkers) {
            saveLocalAnchor(uid, marker);
          }
          const tagsStr = mintedMarkers.map((m) => m.starTag).filter(Boolean).join(', ');
          setToastMessage(
            `Minted ${mintedMarkers.length} Semantic Marker${mintedMarkers.length === 1 ? '' : 's'} (${tagsStr}) into Chamber 07.`
          );
          window.setTimeout(() => setToastMessage(null), 4500);

          if (insertInStudio && mintedMarkers[0]?.starTag) {
            try {
              localStorage.setItem('mimi_pending_star_tag', mintedMarkers[0].starTag);
              window.dispatchEvent(
                new CustomEvent('mimi:insert-star-tag', {
                  detail: { starTag: mintedMarkers[0].starTag, openInspector: true },
                })
              );
              window.dispatchEvent(
                new CustomEvent('mimi:navigate-chamber', { detail: { chamber: 'studio' } })
              );
            } catch {}
          }
        }}
      />

      {/* 6. Link Compiled Touchpoint & Commerce Cards to Zines */}
      <LinkEditToZineModal
        isOpen={linkZineModalObjectIds !== null}
        onClose={() => setLinkZineModalObjectIds(null)}
        editId={compilation.id}
        editTitle={compilation.title || 'Untitled Working Compilation'}
        objects={activeObjects}
        initialSelectedObjectIds={
          linkZineModalObjectIds && linkZineModalObjectIds.length > 0
            ? linkZineModalObjectIds
            : undefined
        }
        zines={completeZines}
        onLinkedSuccess={({ linkedZineCount, linkedCardCount, updatedZines }) => {
          setCompleteZines((prev) => {
            const updatedMap = new Map(updatedZines.map((z) => [z.id, z]));
            return prev.map((z) => updatedMap.get(z.id) || z);
          });
          showToast(
            `Linked ${linkedCardCount} ${
              linkedCardCount === 1 ? 'card' : 'cards'
            } to ${linkedZineCount} ${linkedZineCount === 1 ? 'Zine' : 'Zines'}.`
          );
        }}
      />
    </ChamberInterior>
  );
};

