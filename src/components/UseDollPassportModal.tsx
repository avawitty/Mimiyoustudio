import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  Loader2,
  RotateCcw,
  Share2,
  SlidersHorizontal,
  Sparkles,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type { AspectRatio, DollRecord, ZineMetadata } from '../types';
import { DollPassportEditorModal } from './DollPassportEditorModal';
import { fetchCompleteDolls, saveCompleteDoll } from '../services/workspaceRecords';
import { DOLL_CABINET_UPDATED_EVENT } from '../services/localArchive';
import { useUser } from '../contexts/UserContext';
import { useByokStatus } from '../utils/byokVault';
import {
  buildPassportSaveMembershipContext,
  canSaveAndRepublishPassportPlate,
  openContextualMembershipReview,
} from '../utils/membershipGating';
import {
  attachUploadedImageToDollPassport,
  registerDollManifestationAndStamp,
} from '../utils/dollPassport';
import {
  dataUrlToBlob,
  renderDollPassportShareCardDataUrl,
} from '../utils/dollPassportShareCard';
import { normalizeUploadedImageFile } from '../utils/imageNormalization';
import {
  imageUrlToBase64,
  translateVisualAssetWithProvider,
} from '../services/geminiService';

const PRIVATE_CAST_STORAGE_PREFIX = 'mimi_private_passport_casts_v1_';

export function loadPrivatePassportCastOverrides(uid: string): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${PRIVATE_CAST_STORAGE_PREFIX}${uid || 'guest'}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function savePrivatePassportCastOverride(
  uid: string,
  plateKey: string,
  imageUrl: string
): Record<string, string> {
  const current = loadPrivatePassportCastOverrides(uid);
  const next = { ...current, [plateKey]: imageUrl };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        `${PRIVATE_CAST_STORAGE_PREFIX}${uid || 'guest'}`,
        JSON.stringify(next)
      );
    } catch {
      // ignore storage quota limits cleanly
    }
  }
  return next;
}

export function removePrivatePassportCastOverride(
  uid: string,
  plateKey: string
): Record<string, string> {
  const current = loadPrivatePassportCastOverrides(uid);
  const next = { ...current };
  delete next[plateKey];
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(
        `${PRIVATE_CAST_STORAGE_PREFIX}${uid || 'guest'}`,
        JSON.stringify(next)
      );
    } catch {
      // ignore storage errors
    }
  }
  return next;
}

export interface DollPassportPlateTarget {
  /** Unique identifier for this plate (e.g. plateCode, plate id, or ref id). */
  plateKey: string;
  /** Target slot inside the issue metadata when saving the plate permanently. */
  plateKind?: 'cover' | 'screenwrite' | 'carousel' | 'plate';
  /** Optional zero-based plate index inside PublishedZineReader. */
  plateIndex?: number;
  plateCode?: string;
  headline: string;
  subhead?: string;
  imagePrompt?: string;
  /** Base Omni Loop plate image used as the ghostly BJD scene reference. */
  baseImageUrl: string;
  aspectRatio?: AspectRatio;
  editionSlug?: string;
  editionTitle?: string;
}

const OMNI_LOOP_SLUGS = new Set([
  'omni-loop-001-origin-fragment',
  'omni-loop-002-supermodel-cult',
  'omni-loop-003-the-interior',
]);

/**
 * Returns true for any monograph belonging to the Omni Loop trilogy/house series
 * (Biofragment Merge, Supermodel Cult, The Interior, or future omni-loop-* editions).
 */
export function isOmniLoopZine(zine?: {
  slug?: string | null;
  id?: string | null;
  title?: string | null;
  tags?: string[] | null;
  content?: {
    collectionSlug?: string | null;
    suiteSlug?: string | null;
    enclosure?: { collectionSlug?: string | null; urn?: string | null } | null;
    dollCastingPlate?: {
      castingRepertoireKey?: string | null;
      recommendedRecipeId?: string | null;
    } | null;
  } | null;
} | null): boolean {
  if (!zine) return false;
  const slug = String(zine.slug || '').trim().toLowerCase();
  if (OMNI_LOOP_SLUGS.has(slug) || slug.startsWith('omni-loop-')) return true;

  const id = String(zine.id || '').trim().toLowerCase();
  if (id.startsWith('omni-loop-') || id.startsWith('edition-omni-loop-') || id.startsWith('edition_omni_loop_')) {
    return true;
  }

  const colSlug = String(
    zine.content?.collectionSlug ||
      zine.content?.suiteSlug ||
      zine.content?.enclosure?.collectionSlug ||
      ''
  )
    .trim()
    .toLowerCase();
  if (colSlug === 'omni-loop-cult' || colSlug.includes('omni-loop')) return true;

  const urn = String(zine.content?.enclosure?.urn || '').toLowerCase();
  if (urn.includes('omni-loop')) return true;

  const title = String(zine.title || '');
  if (/biofragment\s*merge/i.test(title)) return true;

  if (zine.content?.dollCastingPlate?.castingRepertoireKey === 'biofragment_merge') {
    return true;
  }
  const recipeId = String(zine.content?.dollCastingPlate?.recommendedRecipeId || '').toLowerCase();
  if (
    recipeId === 'omni_biopraxis_origin' ||
    recipeId === 'omni_haute_simulation' ||
    recipeId === 'omni_biofragment_merge'
  ) {
    return true;
  }

  return false;
}

async function resolveImageForProvider(url: string): Promise<string> {
  const trimmed = String(url || '').trim();
  if (!trimmed) throw new Error('Image reference is missing.');
  if (trimmed.startsWith('data:')) return trimmed;
  if (trimmed.startsWith('/assets/')) {
    // Strip query string so the server resolves the local asset directly without a redundant base64 upload.
    return trimmed.split('?')[0];
  }
  try {
    return await imageUrlToBase64(trimmed);
  } catch {
    if (typeof Image !== 'undefined' && typeof document !== 'undefined') {
      return await new Promise<string>((resolve, reject) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const maxEdge = 1280;
            const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
            const canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round((img.naturalWidth || 1) * scale));
            canvas.height = Math.max(1, Math.round((img.naturalHeight || 1) * scale));
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              reject(new Error('Canvas unavailable for image conversion.'));
              return;
            }
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            resolve(canvas.toDataURL('image/jpeg', 0.9));
          } catch (canvasErr) {
            reject(canvasErr);
          }
        };
        img.onerror = () =>
          reject(new Error('Could not load saved portrait image. Please re-upload it below.'));
        img.src = trimmed;
      });
    }
    throw new Error('Could not load saved portrait image. Please re-upload it below.');
  }
}

/**
 * Resolves the best portrait photo to map the user's face onto the BJD.
 * Used strictly inside the explicit user-initiated local Doll Passport modal.
 */
function resolvePrivateFaceReferenceUrl(doll?: DollRecord | null): string | undefined {
  if (!doll) return undefined;
  return (
    doll.characterMeta?.userPhotoUrl ||
    doll.canonicalPortraitUrl ||
    doll.characterMeta?.profileImageUrl ||
    doll.baseDollUrl ||
    doll.manifestations?.find((m) => m.approvalState === 'approved')?.derivativeAssetUrl
  );
}

function buildConceptRedepictionPrompt(params: {
  target: DollPassportPlateTarget;
  doll?: DollRecord | null;
  customDirection?: string;
}): string {
  const { target, doll, customDirection } = params;
  const subjectName = doll?.name?.trim() || 'the character';
  const sceneContext = [target.headline, target.subhead].filter(Boolean).join(' — ');
  const promptDetail = (target.imagePrompt || '').trim();
  const extra = (customDirection || '').trim();

  const likenessDesc = doll?.characterMeta?.likenessDescription?.trim() || '';
  const traits = Array.isArray(doll?.appearanceTraits)
    ? doll!.appearanceTraits.map((t) => String(t).trim()).filter(Boolean)
    : [];
  const finish = doll?.characterMeta?.style?.finish;
  const clothingTone = doll?.characterMeta?.style?.clothingTone;
  const intensity = doll?.characterMeta?.style?.simulationIntensity;
  const strength =
    typeof doll?.identityConsistencyStrength === 'number'
      ? Math.max(40, Math.min(100, Math.round(doll.identityConsistencyStrength)))
      : 92;
  const fidelityLine =
    strength >= 85
      ? `Identity fidelity target: ${strength}% (high anchor — preserve exact facial geometry, eyes, nose, lips, skin tone, and hair silhouette from the character reference).`
      : strength >= 65
        ? `Identity fidelity target: ${strength}% (balanced — faithfully echo facial features and hair while allowing cohesive editorial interpretation).`
        : `Identity fidelity target: ${strength}% (interpretive — preserve core recognizable cues while adapting freely to the scene mood).`;
  const styleLine = [
    finish ? `${finish} sculpt finish` : '',
    clothingTone ? `${clothingTone.replace(/_/g, ' ')} wardrobe tone` : '',
    intensity ? `${intensity} stylization intensity` : '',
  ]
    .filter(Boolean)
    .join(', ');
  const presenceNotes = doll?.personalityAndVoiceNotes?.trim() || '';
  const avoidList = Array.isArray(doll?.negativeConstraints)
    ? doll!.negativeConstraints.map((n) => String(n).trim()).filter(Boolean)
    : [];

  return [
    `ORIGINAL EDITORIAL REDEPICTION — STARRING ${subjectName.toUpperCase()} AS THE PRIMARY CHARACTER.`,
    `Do NOT paste, cut, overlay, swap, or composite a face onto an existing figure or body. Instead, re-illustrate and re-photograph the entire scene from the ground up as a cohesive, newly composed fine-art fashion photograph.`,
    `Concept & Aesthetic Reference (scene mood, world, lighting, color palette, environment, wardrobe language, and sculptural ball-jointed doll / porcelain editorial sensibility): "${sceneContext || target.plateCode || 'Omni Loop Plate'}".`,
    `Primary Character Reference: depict the person in the character reference naturally and holistically — their authentic facial structure, eye shape, brows, nose, lips, skin tone, hair silhouette and texture, neck, shoulders, posture, head angle, gaze, and body proportions seamlessly rendered inside this scene.`,
    fidelityLine,
    likenessDesc ? `Defined likeness characteristics: ${likenessDesc}` : '',
    traits.length > 0 ? `Key visual traits to honor: ${traits.join(', ')}.` : '',
    styleLine ? `Material & styling language: ${styleLine}.` : '',
    presenceNotes ? `Presence & expression nuance: ${presenceNotes}` : '',
    `Integrate sculptural couture / delicate porcelain-bisque editorial art direction organically into the character's styling, wardrobe, lighting highlights, and environment so the figure feels fully alive, anatomically cohesive, and native to the frame.`,
    promptDetail ? `Concept & art direction notes: ${promptDetail}` : '',
    extra ? `Additional direction: ${extra}` : '',
    `Shoot on medium-format editorial optics with unified directional lighting, realistic shadows, harmonious skin-to-environment color bounce, and museum-grade composition.`,
    `No pasted heads, mismatched lighting, double faces, text overlays, watermarks, split frames, or collage borders${
      avoidList.length > 0 ? `. Also avoid: ${avoidList.join(', ')}` : ''
    }.`,
  ]
    .filter(Boolean)
    .join(' ');
}

interface UseDollPassportTagProps {
  onClick: (e: React.MouseEvent<HTMLButtonElement>) => void;
  hasOverride?: boolean;
  className?: string;
  label?: string;
}

/**
 * Compact emerald badge placed directly on Omni Loop image plates.
 */
export const UseDollPassportTag: React.FC<UseDollPassportTagProps> = ({
  onClick,
  hasOverride = false,
  className = '',
  label,
}) => {
  return (
    <button
      type="button"
      data-testid="use-doll-passport-tag"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        onClick(e);
      }}
      className={`inline-flex items-center gap-1.5 rounded-full bg-[#0D7A53]/95 hover:bg-[#0A6242] text-white px-2.5 py-1 border border-white/25 shadow-sm backdrop-blur-xs font-mono text-[9.5px] font-semibold uppercase tracking-[0.12em] leading-none transition-colors cursor-pointer whitespace-nowrap ${className}`}
      title="Redepict this Omni Loop concept with your Doll Passport as a collectible"
    >
      <UserCheck size={11} className="shrink-0" />
      <span>{label || (hasOverride ? 'Passport Applied' : 'Use Doll Passport')}</span>
    </button>
  );
};

interface UseDollPassportModalProps {
  isOpen: boolean;
  target: DollPassportPlateTarget | null;
  uid: string;
  creatorHandle?: string;
  currentOverrideUrl?: string;
  isOwnedIssue?: boolean;
  onClose: () => void;
  onApplyToPlate?: (imageUrl: string) => void;
  onResetPlate?: () => void;
  onOpenDollPassport?: () => void;
  onSavePlateToIssue?: (
    imageUrl: string,
    doll?: DollRecord | null
  ) => Promise<{ issue: ZineMetadata; createdFork: boolean; message: string }>;
  onOpenSavedIssue?: (issue: ZineMetadata) => void;
}

export const UseDollPassportModal: React.FC<UseDollPassportModalProps> = ({
  isOpen,
  target,
  uid,
  creatorHandle,
  currentOverrideUrl,
  isOwnedIssue = false,
  onClose,
  onApplyToPlate,
  onResetPlate,
  onOpenDollPassport,
  onSavePlateToIssue,
  onOpenSavedIssue,
}) => {
  const { activeTier, isAdminCurator, isPrivilegedCurator } = useUser();
  const byok = useByokStatus();
  const canSaveIssue = canSaveAndRepublishPassportPlate({
    activeTier,
    isAdminCurator,
    isPrivilegedCurator,
    byokActive: Boolean(byok.active),
  });
  const [dolls, setDolls] = useState<DollRecord[]>([]);
  const [isLoadingDolls, setIsLoadingDolls] = useState(false);
  const [selectedDollId, setSelectedDollId] = useState<string>('');
  const [localUploadUrl, setLocalUploadUrl] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);

  const [customDirection, setCustomDirection] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedUrl, setGeneratedUrl] = useState<string | null>(null);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [isSavingManifestation, setIsSavingManifestation] = useState(false);
  const [savedToPassport, setSavedToPassport] = useState(false);
  const [appliedToPlate, setAppliedToPlate] = useState(false);
  const [isSavingToIssue, setIsSavingToIssue] = useState(false);
  const [savedIssueResult, setSavedIssueResult] = useState<{
    issue: ZineMetadata;
    createdFork: boolean;
    message: string;
  } | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  const [shareCardUrl, setShareCardUrl] = useState<string | null>(null);
  const [isBuildingShareCard, setIsBuildingShareCard] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setGeneratedUrl(currentOverrideUrl || null);
    setGenerationError(null);
    setUploadNotice(null);
    setSavedToPassport(false);
    setAppliedToPlate(Boolean(currentOverrideUrl));
    setSavedIssueResult(null);
    setShowOriginal(false);
    setCustomDirection('');
    setLocalUploadUrl(null);
    setShareCardUrl(null);
  }, [isOpen, target?.plateKey, currentOverrideUrl]);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    const load = (showSpinner: boolean) => {
      if (showSpinner) setIsLoadingDolls(true);
      fetchCompleteDolls(uid)
        .then((list) => {
          if (cancelled) return;
          setDolls(list);
          setSelectedDollId((prev) => {
            if (prev && list.some((d) => d.id === prev)) return prev;
            const firstWithPhoto =
              list.find((d) => Boolean(resolvePrivateFaceReferenceUrl(d))) || list[0];
            return firstWithPhoto?.id || '';
          });
        })
        .catch(() => {
          if (!cancelled && showSpinner) setDolls([]);
        })
        .finally(() => {
          if (!cancelled && showSpinner) setIsLoadingDolls(false);
        });
    };
    load(true);
    const onUpdated = () => load(false);
    window.addEventListener(DOLL_CABINET_UPDATED_EVENT, onUpdated);
    return () => {
      cancelled = true;
      window.removeEventListener(DOLL_CABINET_UPDATED_EVENT, onUpdated);
    };
  }, [isOpen, uid]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const selectedDoll = useMemo(
    () => dolls.find((d) => d.id === selectedDollId) || null,
    [dolls, selectedDollId]
  );

  const activeFaceUrl = localUploadUrl || resolvePrivateFaceReferenceUrl(selectedDoll) || '';

  if (!isOpen || !target) return null;

  const displayedPreviewUrl =
    !showOriginal && generatedUrl ? generatedUrl : target.baseImageUrl;

  const handleUploadPortrait = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || isUploading) return;

    setIsUploading(true);
    setUploadNotice(null);
    setGenerationError(null);

    let dataUrl = '';
    let normalizedFileName = file.name;
    try {
      const normalized = await normalizeUploadedImageFile(file, {
        maxEdge: 1280,
        quality: 0.88,
        maxBytes: 420_000,
      });
      dataUrl = normalized.dataUrl;
      normalizedFileName = normalized.fileName || file.name;
      setLocalUploadUrl(dataUrl);
    } catch {
      setGenerationError('Could not read that image. Try a clear JPG, PNG, or WebP portrait.');
      setIsUploading(false);
      return;
    }

    try {
      if (uid) {
        const attached = attachUploadedImageToDollPassport({
          dataUrl,
          fileName: normalizedFileName,
          uid,
          targetDoll: selectedDoll || dolls[0] || null,
          slotLabel: target.headline || target.plateCode || 'Omni Loop Base Portrait',
          editionSlug: target.editionSlug,
          editionTitle: target.editionTitle || target.headline,
        });
        const dollWithPrivatePhoto: DollRecord = {
          ...attached.doll,
          canonicalPortraitUrl: attached.doll.canonicalPortraitUrl || dataUrl,
          characterMeta: attached.doll.characterMeta
            ? {
                ...attached.doll.characterMeta,
                // Always point userPhotoUrl at the newly uploaded portrait so replacing a photo works.
                userPhotoUrl: dataUrl,
              }
            : {
                id: attached.doll.id,
                userId: uid,
                handle: (attached.doll.starTag || attached.doll.name || 'doll')
                  .replace(/^[*@#]+/, '')
                  .toLowerCase()
                  .replace(/[^a-z0-9_]+/g, '_'),
                displayName: attached.doll.name || 'Doll Passport',
                profileImageUrl: attached.doll.canonicalPortraitUrl || dataUrl,
                baseImageUrl: attached.doll.canonicalPortraitUrl || dataUrl,
                codeImageUrl: attached.doll.canonicalPortraitUrl || dataUrl,
                userPhotoUrl: dataUrl,
                style: {
                  finish: 'porcelain',
                  clothingTone: 'ivory',
                  simulationIntensity: 'balanced',
                },
                tier: 'swan',
                characterVersion: 1,
                promptVersion: 'doll_passport_upload_v1',
                createdAt: new Date().toISOString(),
              },
          visibility: 'private',
        };
        const updated = await saveCompleteDoll(uid, dollWithPrivatePhoto);
        setDolls(updated);
        setSelectedDollId(dollWithPrivatePhoto.id);
        setUploadNotice(
          attached.createdNewDoll
            ? `Saved privately as "${dollWithPrivatePhoto.name}" in your Doll Passport.`
            : `Updated base portrait on "${dollWithPrivatePhoto.name}" (private).`
        );
      } else {
        setUploadNotice('Portrait ready for this preview. Sign in to save it to your Doll Passport.');
      }
    } catch (saveErr) {
      const msg =
        saveErr instanceof Error && saveErr.message
          ? saveErr.message
          : 'Portrait loaded for this cast, but saving to your Doll Passport failed.';
      setUploadNotice(msg);
    } finally {
      setIsUploading(false);
    }
  };

  const collectGeneratedPlateInPassport = async (imageUrl: string): Promise<boolean> => {
    if (!uid) return false;
    setIsSavingManifestation(true);
    try {
      let baseDoll = selectedDoll || dolls[0] || null;
      if (!baseDoll) {
        const attached = attachUploadedImageToDollPassport({
          dataUrl: activeFaceUrl || imageUrl,
          fileName: `${target.plateCode || 'omni-loop'}-passport.jpg`,
          uid,
          targetDoll: null,
          slotLabel: target.headline,
          editionSlug: target.editionSlug,
          editionTitle: target.editionTitle,
        });
        baseDoll = attached.doll;
      }

      const registered = registerDollManifestationAndStamp(baseDoll, {
        label: `${target.editionTitle || 'Omni Loop'} · ${target.headline}`,
        role: target.editionSlug?.includes('supermodel') ? 'haute_editorial' : 'treated_derivative',
        derivativeAssetUrl: imageUrl,
        sourceAssetRef: target.baseImageUrl,
        recipeId: 'doll_passport_collectible',
        recipeName: `Omni Loop Collectible · ${target.plateCode || target.headline}`,
        editionSlug: target.editionSlug,
        mode: 'cloud_ai',
        model: 'gemini-image',
        customArtDirection: customDirection || undefined,
        allowPublication: false,
        setAsActive: false,
      });

      const updated = await saveCompleteDoll(uid, registered.doll);
      setDolls(updated);
      setSelectedDollId(registered.doll.id);
      setSavedToPassport(true);
      setUploadNotice(
        `Collected privately in "${registered.doll.name}" Doll Passport (visible in Dossier & Profile).`
      );
      return true;
    } catch (saveErr) {
      setGenerationError(
        saveErr instanceof Error && saveErr.message
          ? saveErr.message
          : 'Generated preview is ready, but saving the collectible to your Doll Passport failed.'
      );
      return false;
    } finally {
      setIsSavingManifestation(false);
    }
  };

  const handleRegenerate = async () => {
    if (isGenerating || !activeFaceUrl) return;
    setIsGenerating(true);
    setGenerationError(null);
    setSavedToPassport(false);
    setAppliedToPlate(false);
    setSavedIssueResult(null);
    setShowOriginal(false);

    try {
      const faceRefDataUrl = await resolveImageForProvider(activeFaceUrl);
      let conceptRefDataUrl: string | null = null;
      if (target.baseImageUrl) {
        try {
          conceptRefDataUrl = await resolveImageForProvider(target.baseImageUrl);
        } catch {
          conceptRefDataUrl = null;
        }
      }

      const compiledPrompt = buildConceptRedepictionPrompt({
        target,
        doll: selectedDoll,
        customDirection,
      });

      const referenceImages = [
        ...(conceptRefDataUrl
          ? [
              {
                objectId: target.plateKey,
                handle: target.plateCode || 'omni-loop-concept',
                title: target.headline,
                role: 'composition' as const,
                imageInput: conceptRefDataUrl,
                allowGeneration: true,
                preserveDirectives: [
                  'Draw inspiration only from the overall concept, mood, lighting palette, environment, and sculptural fashion sensibility.',
                ],
                excludeDirectives: [
                  'Do not paste, overlay, or face-swap onto the original figure head or body; re-render a brand-new cohesive portrait.',
                ],
              },
            ]
          : []),
        {
          objectId: selectedDoll?.id || 'doll-passport-character',
          handle: selectedDoll?.starTag || '*UserPassport',
          title: `${selectedDoll?.name || 'User'} Doll Passport Character Reference`,
          role: 'character' as const,
          imageInput: faceRefDataUrl,
          allowGeneration: true,
          preserveDirectives: [
            'Use as primary character reference for natural facial likeness, hair, neck, shoulders, proportions, and organic pose inside the redepicted scene.',
          ],
        },
      ];

      const result = await translateVisualAssetWithProvider({
        prompt: compiledPrompt,
        aspectRatio: target.aspectRatio || '3:4',
        size: '1K',
        translationMode: 'translation',
        allowFallbackToInterpretation: true,
        referenceImages,
      });

      setGeneratedUrl(result.imageUrl);
      if (onApplyToPlate) {
        onApplyToPlate(result.imageUrl);
        setAppliedToPlate(true);
      }

      // Automatically record Omni Loop redepictions as private collectibles on the user's Doll Passport.
      if (uid) {
        await collectGeneratedPlateInPassport(result.imageUrl);
      }
    } catch (err) {
      const message =
        err instanceof Error && err.message
          ? err.message
          : 'Could not redepict this concept with your Doll Passport right now.';
      setGenerationError(message);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveToPassport = async () => {
    if (!generatedUrl || isSavingManifestation || !uid) return;
    setGenerationError(null);
    await collectGeneratedPlateInPassport(generatedUrl);
  };

  const handleSavePlateToIssue = async () => {
    if (!generatedUrl || !onSavePlateToIssue || isSavingToIssue) return;
    if (!canSaveIssue) {
      openContextualMembershipReview(
        buildPassportSaveMembershipContext({
          action: 'save_plate_to_issue',
          plateTitle: target.headline,
          handle: creatorHandle,
          previewImageUrl: generatedUrl,
        })
      );
      return;
    }
    setIsSavingToIssue(true);
    setGenerationError(null);
    try {
      const result = await onSavePlateToIssue(generatedUrl, selectedDoll);
      setSavedIssueResult(result);
    } catch (err) {
      setGenerationError(
        err instanceof Error && err.message
          ? err.message
          : 'Could not save this plate to your issue right now. Please retry.'
      );
    } finally {
      setIsSavingToIssue(false);
    }
  };

  const handleDownload = () => {
    if (!generatedUrl) return;
    const link = document.createElement('a');
    link.href = generatedUrl;
    const safeName = (target.plateCode || target.headline || 'omni-loop-passport')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 48);
    link.download = `${safeName}-doll-passport.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleBuildShareCard = async () => {
    if (!generatedUrl || isBuildingShareCard) return;
    setIsBuildingShareCard(true);
    setGenerationError(null);
    try {
      const cardDataUrl = await renderDollPassportShareCardDataUrl({
        imageUrl: generatedUrl,
        headline: target.headline,
        editionTitle: target.editionTitle,
        plateCode: target.plateCode,
        creatorHandle,
        dollName: selectedDoll?.name,
        dollTag: selectedDoll?.starTag,
      });
      setShareCardUrl(cardDataUrl);
    } catch {
      setGenerationError('Could not render the share card right now. Try downloading the image directly.');
    } finally {
      setIsBuildingShareCard(false);
    }
  };

  const handleDownloadShareCard = () => {
    if (!shareCardUrl) return;
    const link = document.createElement('a');
    link.href = shareCardUrl;
    const safeName = (target.plateCode || target.headline || 'mimi-passport')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 48);
    link.download = `${safeName}-mimi-share-card.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleNativeShareCard = async () => {
    if (!shareCardUrl) return;
    try {
      const blob = dataUrlToBlob(shareCardUrl);
      const file = new File([blob], 'mimi-doll-passport-card.png', { type: 'image/png' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: `${target.headline} · Mimi Doll Passport`,
          text: creatorHandle
            ? `Cast inside the Omni Loop on Mimi (@${creatorHandle.replace(/^@+/, '')})`
            : 'Cast inside the Omni Loop on Mimi',
        });
        return;
      }
    } catch {
      // fall through to clean download
    }
    handleDownloadShareCard();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Use Doll Passport on ${target.headline}`}
      data-testid="use-doll-passport-modal"
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] rounded-[18px] bg-white text-[#141413] border border-[#D8D3CA] shadow-2xl flex flex-col overflow-hidden my-auto">
        {/* Header */}
        <header className="px-5 sm:px-7 py-4 border-b border-[#E5E0D8] flex items-center justify-between gap-4 bg-[#FAF8F5]">
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#0D7A53] text-white px-2 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-[0.14em]">
                <UserCheck size={10} />
                Use Doll Passport
              </span>
              {target.plateCode && (
                <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#6E6A63]">
                  {target.plateCode}
                </span>
              )}
            </div>
            <h3 className="font-serif italic text-xl sm:text-2xl text-[#141413] leading-snug truncate">
              {target.headline}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Doll Passport casting modal"
            className="w-9 h-9 rounded-full border border-[#D8D3CA] bg-white hover:border-[#141413] flex items-center justify-center text-[#141413] transition-colors cursor-pointer shrink-0"
          >
            <X size={16} />
          </button>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
          {/* Left: Plate Stage Preview */}
          <div className="md:col-span-5 space-y-3">
            <div className="relative rounded-[14px] overflow-hidden border border-[#D8D3CA] bg-[#121214] aspect-[3/4]">
              {displayedPreviewUrl && (
                <img
                  src={displayedPreviewUrl}
                  alt={target.headline}
                  className="w-full h-full object-cover object-top"
                />
              )}
              {isGenerating && (
                <div className="absolute inset-0 bg-black/55 backdrop-blur-[2px] flex flex-col items-center justify-center gap-2.5 text-white p-4 text-center">
                  <Loader2 size={24} className="animate-spin text-emerald-400" />
                  <span className="font-mono text-[10px] uppercase tracking-[0.18em]">
                    Redepicting Concept With Your Doll…
                  </span>
                </div>
              )}
              {generatedUrl && !isGenerating && (
                <button
                  type="button"
                  onClick={() => setShowOriginal((prev) => !prev)}
                  className="absolute bottom-3 left-3 rounded-full bg-black/70 hover:bg-black/85 text-white px-3 py-1 font-mono text-[9.5px] uppercase tracking-[0.14em] border border-white/20 cursor-pointer transition-colors"
                >
                  {showOriginal ? 'Show Your Collectible' : 'View Base Plate'}
                </button>
              )}
            </div>

            {generatedUrl && (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="flex-1 min-h-[36px] px-3 rounded-full border border-[#D8D3CA] bg-white hover:border-[#141413] text-[#141413] font-mono text-[9.5px] uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download size={12} />
                    <span>Download</span>
                  </button>
                  <button
                    type="button"
                    disabled={isSavingManifestation || savedToPassport || !uid}
                    onClick={() => void handleSaveToPassport()}
                    className="flex-1 min-h-[36px] px-3 rounded-full border border-[#0D7A53] bg-[#0D7A53]/10 hover:bg-[#0D7A53] hover:text-white text-[#0D7A53] font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                  >
                    {isSavingManifestation ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Check size={12} />
                    )}
                    <span>{savedToPassport ? 'Collected in Passport' : 'Collect in Passport'}</span>
                  </button>
                </div>

                {onSavePlateToIssue && (
                  <div className="space-y-1.5">
                    <button
                      type="button"
                      data-testid="save-passport-plate-to-issue-btn"
                      disabled={isSavingToIssue}
                      onClick={() => void handleSavePlateToIssue()}
                      className="w-full min-h-[40px] px-4 rounded-full bg-[#141413] hover:bg-[#0D7A53] text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.15em] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                    >
                      {isSavingToIssue ? (
                        <Loader2 size={12} className="animate-spin" />
                      ) : savedIssueResult ? (
                        <Check size={12} />
                      ) : (
                        <Sparkles size={12} />
                      )}
                      <span>
                        {isSavingToIssue
                          ? 'Saving Plate to Issue…'
                          : savedIssueResult
                            ? isOwnedIssue
                              ? 'Saved to Issue'
                              : 'Saved to Your Issue'
                            : isOwnedIssue
                              ? 'Save Plate to Issue'
                              : 'Save Plate to My Issue'}
                      </span>
                    </button>

                    {!savedIssueResult && !isOwnedIssue && (
                      <p className="font-sans text-[11px] text-[#6E6A63] leading-snug text-center px-1">
                        {canSaveIssue
                          ? 'Creates or updates your personal editable copy with attribution so you can edit and republish under your own likeness.'
                          : 'Private collectible is free. Saving to an editable issue & republishing under your handle unlocks with The Corps ($5/mo).'}
                      </p>
                    )}

                    {savedIssueResult && (
                      <div className="rounded-[12px] border border-[#0D7A53]/30 bg-[#0D7A53]/8 p-2.5 space-y-2">
                        <p className="font-sans text-[11.5px] text-[#0D7A53] leading-snug">
                          {savedIssueResult.message}
                        </p>
                        {onOpenSavedIssue && (
                          <button
                            type="button"
                            data-testid="edit-republish-passport-issue-btn"
                            onClick={() => {
                              if (!canSaveIssue) {
                                openContextualMembershipReview(
                                  buildPassportSaveMembershipContext({
                                    action: 'edit_republish_plate',
                                    plateTitle: target.headline,
                                    handle: creatorHandle,
                                    previewImageUrl: generatedUrl || target.baseImageUrl,
                                  })
                                );
                                return;
                              }
                              onClose();
                              onOpenSavedIssue(savedIssueResult.issue);
                            }}
                            className="w-full min-h-[34px] px-3 rounded-full bg-[#0D7A53] hover:bg-[#0A6242] text-white font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <span>Edit &amp; Republish</span>
                            <ExternalLink size={11} />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <button
                  type="button"
                  data-testid="create-passport-share-card-btn"
                  disabled={isBuildingShareCard}
                  onClick={() => void handleBuildShareCard()}
                  className="w-full min-h-[38px] px-3.5 rounded-full border border-[#E5E0D8] bg-[#FAF8F5] hover:border-[#0D7A53] text-[#141413] font-mono text-[9.5px] font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
                >
                  {isBuildingShareCard ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Share2 size={12} className="text-[#0D7A53]" />
                  )}
                  <span>{shareCardUrl ? 'Refresh Share Card' : 'Create Optional Share Card (4:5)'}</span>
                </button>

                {shareCardUrl && (
                  <div className="rounded-[14px] border border-[#E5E0D8] bg-[#FAF8F5] p-3 space-y-2.5">
                    <div className="flex items-center justify-between font-mono text-[9px] uppercase tracking-[0.14em] text-[#6E6A63]">
                      <span>Share Card Preview</span>
                      <span>Private until you share</span>
                    </div>
                    <img
                      src={shareCardUrl}
                      alt="Doll Passport Share Card preview"
                      className="w-full rounded-[10px] border border-[#E5E0D8] shadow-xs"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleDownloadShareCard}
                        className="flex-1 min-h-[34px] px-3 rounded-full bg-[#141413] text-white font-mono text-[9px] font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Download size={11} />
                        <span>Download Card</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleNativeShareCard()}
                        className="flex-1 min-h-[34px] px-3 rounded-full bg-[#0D7A53] text-white font-mono text-[9px] font-semibold uppercase tracking-[0.14em] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Share2 size={11} />
                        <span>Share</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {currentOverrideUrl && onResetPlate && (
              <button
                type="button"
                onClick={() => {
                  onResetPlate();
                  setGeneratedUrl(null);
                  setAppliedToPlate(false);
                }}
                className="w-full py-1.5 font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#6E6A63] hover:text-[#141413] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={11} />
                <span>Restore Base Omni Loop Plate</span>
              </button>
            )}
          </div>

          {/* Right: Doll Passport Setup & Face-onto-BJD Controls */}
          <div className="md:col-span-7 space-y-5">
            <div className="space-y-1.5">
              <h4 className="font-serif text-xl text-[#141413] leading-snug">
                Redepict this concept with your Doll
              </h4>
              <p className="font-sans text-xs sm:text-sm text-[#524E48] leading-relaxed">
                Your Doll Passport portrait guides a ground-up editorial redepiction of this plate's concept, mood, and styling—never a pasted face swap. Each generation is collected privately in your Doll Passport and shown in your Dossier and Profile.
              </p>
            </div>

            {/* Doll Passport Selector / Upload Prompt */}
            <div className="rounded-[14px] border border-[#E5E0D8] bg-[#FAF8F5] p-4 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#524E48] font-semibold">
                  1. Your Doll Passport Base Photo
                </span>
                <div className="flex items-center gap-3">
                  {selectedDoll && (
                    <button
                      type="button"
                      data-testid="open-doll-passport-editor-btn"
                      onClick={() => setIsEditorOpen(true)}
                      className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#141413] hover:text-[#0D7A53] inline-flex items-center gap-1 cursor-pointer transition-colors"
                    >
                      <SlidersHorizontal size={10} />
                      <span>Edit Likeness</span>
                    </button>
                  )}
                  {onOpenDollPassport && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenDollPassport();
                      }}
                      className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0D7A53] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>Open Passport</span>
                      <ExternalLink size={10} />
                    </button>
                  )}
                </div>
              </div>

              {isLoadingDolls ? (
                <div className="py-3 flex items-center gap-2 text-xs text-[#6E6A63]">
                  <Loader2 size={14} className="animate-spin" />
                  <span>Loading your Doll Passport…</span>
                </div>
              ) : dolls.length > 0 ? (
                <div className="flex items-center gap-2 overflow-x-auto pb-1">
                  {dolls.map((doll) => {
                    const thumb = resolvePrivateFaceReferenceUrl(doll);
                    const isSelected = doll.id === selectedDollId && !localUploadUrl;
                    return (
                      <button
                        key={doll.id}
                        type="button"
                        onClick={() => {
                          setSelectedDollId(doll.id);
                          setLocalUploadUrl(null);
                          setUploadNotice(null);
                        }}
                        className={`shrink-0 rounded-[12px] p-2 pr-3 border flex items-center gap-2.5 bg-white transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-[#0D7A53] ring-1 ring-[#0D7A53]'
                            : 'border-[#D8D3CA] hover:border-[#141413]'
                        }`}
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={doll.name}
                            className="w-10 h-10 rounded-full object-cover object-top border border-[#E5E0D8]"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full border border-dashed border-[#A19D95] flex items-center justify-center text-[#0D7A53]">
                            <UserCheck size={14} />
                          </div>
                        )}
                        <div className="text-left min-w-0 max-w-[110px]">
                          <div className="font-sans text-xs font-medium text-[#141413] truncate">
                            {doll.name}
                          </div>
                          <div className="font-mono text-[9px] text-[#6E6A63] truncate">
                            {thumb ? 'Ready' : 'Needs photo'}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-[10px] border border-dashed border-[#C9C3B8] bg-white p-3.5 text-xs text-[#524E48] leading-relaxed">
                  No Doll Passport photo set up yet. Upload a clear front-facing portrait below to create your private Doll Passport and cast yourself into this scene.
                </div>
              )}

              {/* Active Selected Portrait + Upload Trigger */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {activeFaceUrl && (
                  <div className="flex items-center gap-2.5 rounded-full bg-white border border-[#D8D3CA] pl-1 pr-3 py-1">
                    <img
                      src={activeFaceUrl}
                      alt="Selected Doll Passport face"
                      className="w-8 h-8 rounded-full object-cover object-top border border-[#0D7A53]"
                    />
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0D7A53] font-semibold">
                      Face Reference Ready
                    </span>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*,.heic,.heif"
                  onChange={handleUploadPortrait}
                  className="hidden"
                  aria-label="Upload base profile photo for Doll Passport"
                />
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="min-h-[38px] px-4 rounded-full border border-[#141413] bg-white hover:bg-[#141413] hover:text-white text-[#141413] font-mono text-[10px] font-semibold uppercase tracking-[0.14em] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isUploading ? (
                    <Loader2 size={12} className="animate-spin" />
                  ) : (
                    <Upload size={12} />
                  )}
                  <span>
                    {activeFaceUrl ? 'Upload Different Photo' : 'Upload Base Portrait'}
                  </span>
                </button>
              </div>

              {uploadNotice && (
                <p className="font-sans text-[11.5px] text-[#0D7A53]">{uploadNotice}</p>
              )}

              {selectedDoll && (
                <div className="pt-2 border-t border-[#E5E0D8] flex flex-wrap items-center justify-between gap-2">
                  <div className="font-sans text-[11px] text-[#524E48] leading-snug">
                    <span className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-[#0D7A53] font-semibold">
                      {selectedDoll.identityConsistencyStrength ?? 92}% Fidelity
                    </span>
                    {selectedDoll.characterMeta?.style?.finish && (
                      <span> · {selectedDoll.characterMeta.style.finish}</span>
                    )}
                    {selectedDoll.appearanceTraits?.length > 0 && (
                      <span>
                        {' '}
                        · {selectedDoll.appearanceTraits.slice(0, 3).join(', ')}
                        {selectedDoll.appearanceTraits.length > 3
                          ? ` +${selectedDoll.appearanceTraits.length - 3}`
                          : ''}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditorOpen(true)}
                    className="font-mono text-[9px] uppercase tracking-[0.12em] text-[#0D7A53] hover:underline cursor-pointer shrink-0"
                  >
                    Customize →
                  </button>
                </div>
              )}
            </div>

            {/* Optional Direction */}
            <label className="space-y-1.5 block">
              <span className="font-mono text-[9.5px] uppercase tracking-[0.18em] text-[#6E6A63] block">
                2. Optional Likeness or Mood Note
              </span>
              <input
                type="text"
                value={customDirection}
                onChange={(e) => setCustomDirection(e.target.value)}
                placeholder="e.g., soft rose blush, poised calm gaze, keep dark hair framing face…"
                className="w-full min-h-[42px] px-3.5 rounded-[12px] border border-[#D8D3CA] bg-[#FAF8F5] text-xs font-sans text-[#141413] focus:outline-none focus:border-[#0D7A53]"
              />
            </label>

            {generationError && (
              <div className="rounded-[12px] border border-[#8B1E24]/30 bg-[#8B1E24]/5 p-3 font-sans text-xs text-[#8B1E24] leading-relaxed">
                {generationError}
              </div>
            )}

            {/* Primary CTA */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                data-testid="regenerate-with-doll-passport-btn"
                disabled={isGenerating || !activeFaceUrl}
                onClick={() => void handleRegenerate()}
                className="min-h-[44px] px-5 rounded-full bg-[#0D7A53] hover:bg-[#0A6242] text-white font-mono text-[10px] font-semibold uppercase tracking-[0.16em] inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
              >
                {isGenerating ? (
                  <Loader2 size={13} className="animate-spin" />
                ) : (
                  <Sparkles size={13} />
                )}
                <span>
                  {isGenerating ? 'Redepicting Concept…' : 'Redepict With Doll Passport'}
                </span>
              </button>

              {appliedToPlate && (
                <span className="font-mono text-[10px] uppercase tracking-[0.12em] text-[#0D7A53] inline-flex items-center gap-1">
                  <Check size={12} />
                  {savedToPassport ? 'Applied & collected privately' : 'Applied to plate'}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <DollPassportEditorModal
        isOpen={isEditorOpen}
        uid={uid}
        doll={selectedDoll}
        onClose={() => setIsEditorOpen(false)}
        onSaved={(updatedDoll, updatedList) => {
          setDolls(updatedList);
          setSelectedDollId(updatedDoll.id);
          setLocalUploadUrl(null);
          setUploadNotice(
            `Updated likeness characteristics for "${updatedDoll.name}". Ready to redepict.`
          );
          setIsEditorOpen(false);
        }}
      />
    </div>
  );
};
