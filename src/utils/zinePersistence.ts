import type {
  ContinuumBridgeLineage,
  ToneTag,
  ZineContent,
  ZineLifecycleState,
  ZineMetadata,
} from '../types';
import { MAX_HANDLE_LENGTH, MAX_TITLE_LENGTH, generateNeutralSubjectHandle, sanitizeId, truncateText } from './zineLogic';

export interface ZineSaveOptions {
  existingId?: string;
  existing?: ZineMetadata;
  lifecycleState?: ZineLifecycleState;
  revisionId?: string;
  revisionNumber?: number;
  parentZineId?: string | null;
  branchLabel?: string;
  edition?: ZineMetadata['edition'];
  continuumBridge?: ContinuumBridgeLineage;
  validatedInquiryId?: string;
}

export function prepareZineSave(
  uid: string, handle: string, avatar: string | undefined, content: ZineContent,
  tone: ToneTag, coverUrl?: string, deep?: boolean, options: ZineSaveOptions = {},
): ZineMetadata {
  const previous = options.existing;
  if (previous && previous.userId !== uid) throw new Error('Only the author can edit this issue.');
  const validatedInquiryId = options.validatedInquiryId || previous?.validatedInquiryId;
  const editorialPresentation = content.editorialPresentation || previous?.editorialPresentation;
  const continuumBridge =
    options.continuumBridge || content.continuumBridge || previous?.continuumBridge;
  const resolvedParentZineId =
    options.parentZineId ?? continuumBridge?.parentZineId ?? previous?.parentZineId ?? null;
  const resolvedBranchLabel =
    options.branchLabel ||
    (continuumBridge ? `Bridged from ${continuumBridge.parentTitle}` : undefined) ||
    previous?.branchLabel;
  const resolvedEdition =
    options.edition || (continuumBridge ? 'continuum' : undefined) || previous?.edition;
  const externalLinks =
    (Array.isArray(content.externalLinks) && content.externalLinks.length > 0
      ? content.externalLinks
      : previous?.externalLinks) || undefined;
  const shareSourceNotes =
    typeof content.shareSourceNotes === 'boolean'
      ? content.shareSourceNotes
      : typeof previous?.shareSourceNotes === 'boolean'
      ? previous.shareSourceNotes
      : undefined;
  return {
    ...previous,
    id: sanitizeId(options.existingId || previous?.id || `${uid.startsWith('ghost_') ? 'local' : `zine_${sanitizeId(uid)}`}_${Date.now()}`),
    userId: uid,
    userHandle: truncateText(handle || generateNeutralSubjectHandle(uid), MAX_HANDLE_LENGTH),
    userAvatar: avatar || undefined,
    title: truncateText(content.title || 'Untitled Issue', MAX_TITLE_LENGTH),
    tone,
    coverImageUrl:
      coverUrl ||
      content.coverMediaUrl ||
      content.coverComposite?.coverMediaUrl ||
      content.pages?.[0]?.originalMediaUrl ||
      previous?.coverImageUrl ||
      null,
    timestamp: previous?.timestamp ?? Date.now(),
    likes: previous?.likes ?? 0,
    content: continuumBridge && !content.continuumBridge ? { ...content, continuumBridge } : content,
    isDeepThinking: previous?.isDeepThinking ?? Boolean(deep),
    isPublic: previous?.isPublic ?? false,
    lifecycleState: options.lifecycleState || previous?.lifecycleState || 'composing',
    revisionId: options.revisionId || previous?.revisionId || `rev_${Date.now()}`,
    revisionNumber: options.revisionNumber || previous?.revisionNumber || 1,
    parentZineId: resolvedParentZineId,
    branchLabel: resolvedBranchLabel,
    ...(resolvedEdition ? { edition: resolvedEdition } : {}),
    ...(continuumBridge ? { continuumBridge } : {}),
    ...(editorialPresentation ? { editorialPresentation } : {}),
    ...(externalLinks && externalLinks.length > 0 ? { externalLinks } : {}),
    ...(typeof shareSourceNotes === 'boolean' ? { shareSourceNotes } : {}),
    ...(validatedInquiryId ? { validatedInquiryId } : {}),
  };
}
