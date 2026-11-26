export type AttachmentCategoryKey = 'image' | 'video' | 'audio' | 'document' | 'link' | 'library';

export interface AttachmentCategoryOption {
  key: AttachmentCategoryKey;
  label: string;
  description: string;
  isPrimary: boolean;
  acceptTypes?: string;
}

export type ChamberContext = 'journal' | 'darkroom' | 'atelier' | 'studio';

export function getChamberAttachmentCategories(chamber: ChamberContext): AttachmentCategoryOption[] {
  const allCategories: Record<AttachmentCategoryKey, Omit<AttachmentCategoryOption, 'isPrimary'>> = {
    image: {
      key: 'image',
      label: 'Image',
      description: 'Add a photograph, screenshot, or visual reference.',
      acceptTypes: 'image/*',
    },
    video: {
      key: 'video',
      label: 'Video',
      description: 'Add a motion plate, screen capture, or film specimen.',
      acceptTypes: 'video/*',
    },
    audio: {
      key: 'audio',
      label: 'Audio',
      description: 'Add a sound recording, voice note, or ambient track.',
      acceptTypes: 'audio/*',
    },
    document: {
      key: 'document',
      label: 'Document',
      description: 'Attach a text manuscript, PDF, or research excerpt.',
      acceptTypes: '.pdf,.txt,.md,.doc,.docx',
    },
    link: {
      key: 'link',
      label: 'Link',
      description: 'Ingest web page URL, Pinterest pin, or OpenGraph link.',
    },
    library: {
      key: 'library',
      label: 'Library',
      description: 'Browse saved Specimens, References, and Pocket items.',
    },
  };

  switch (chamber) {
    case 'journal':
      return [
        { ...allCategories.image, isPrimary: true },
        { ...allCategories.audio, isPrimary: true },
        { ...allCategories.document, isPrimary: true },
        { ...allCategories.link, isPrimary: true },
        { ...allCategories.library, isPrimary: true },
        { ...allCategories.video, isPrimary: false },
      ];
    case 'darkroom':
    case 'atelier':
      return [
        { ...allCategories.image, isPrimary: true },
        { ...allCategories.library, isPrimary: true },
        { ...allCategories.video, isPrimary: false },
        { ...allCategories.link, isPrimary: false },
        { ...allCategories.audio, isPrimary: false },
        { ...allCategories.document, isPrimary: false },
      ];
    case 'studio':
    default:
      return [
        { ...allCategories.image, isPrimary: true },
        { ...allCategories.video, isPrimary: true },
        { ...allCategories.audio, isPrimary: true },
        { ...allCategories.document, isPrimary: true },
        { ...allCategories.link, isPrimary: true },
        { ...allCategories.library, isPrimary: true },
      ];
  }
}

export type MicState = 'idle' | 'dictating' | 'recording';

export function getMicStatusDisplay(state: MicState): {
  label: string;
  isRecordingOrDictating: boolean;
  showStopControl: boolean;
  statusClass: string;
} {
  switch (state) {
    case 'dictating':
      return {
        label: 'Dictating speech to text...',
        isRecordingOrDictating: true,
        showStopControl: true,
        statusClass: 'text-amber-500 animate-pulse',
      };
    case 'recording':
      return {
        label: 'Recording voice note attachment...',
        isRecordingOrDictating: true,
        showStopControl: true,
        statusClass: 'text-red-500 animate-pulse',
      };
    case 'idle':
    default:
      return {
        label: 'Tap to dictate · Hold for audio note',
        isRecordingOrDictating: false,
        showStopControl: false,
        statusClass: 'text-nous-subtle',
      };
  }
}

export function sanitizeToneSelection(tone: string, availableTones: string[]): string {
  if (availableTones.includes(tone)) return tone;
  return availableTones[0] || 'CHIC';
}

export type ApertureNormalizedCategory =
  | 'image'
  | 'svg'
  | 'pdf'
  | 'document'
  | 'audio'
  | 'video';

export interface ApertureNormalizedFile {
  apertureCategory: ApertureNormalizedCategory;
  /** Compatibility media bucket for existing StudioMediaItem & MediaFile pipelines. */
  mediaType: 'image' | 'video' | 'audio';
  resolvedMimeType: string;
  extension: string;
  isValid: boolean;
  validationError?: string;
}

export const STUDIO_APERTURE_ACCEPT_TYPES =
  'image/*,.svg,application/pdf,.pdf,.txt,.md,.doc,.docx,.csv,.json,audio/*,video/*';

const MAX_STUDIO_FILE_BYTES = 35 * 1024 * 1024; // 35MB safety ceiling

/**
 * Unified Common Aperture ingestion & normalization service.
 * Automatically classifies images, SVGs, PDFs, text/documents, audio, and video
 * regardless of whether the file arrived via native OS picker, drag-drop, camera,
 * voice recorder, or the optional advanced Aperture intake modal.
 */
export function classifyAndNormalizeApertureFile(file: {
  name: string;
  type?: string;
  size?: number;
}): ApertureNormalizedFile {
  const cleanName = String(file.name || 'attachment').trim();
  const extMatch = cleanName.toLowerCase().match(/\.([a-z0-9]+)$/);
  const extension = extMatch ? extMatch[1] : '';
  const rawMime = String(file.type || '').trim().toLowerCase();

  if (typeof file.size === 'number' && file.size > MAX_STUDIO_FILE_BYTES) {
    return {
      apertureCategory: 'document',
      mediaType: 'image',
      resolvedMimeType: rawMime || 'application/octet-stream',
      extension,
      isValid: false,
      validationError: `"${cleanName}" exceeds the 35 MB Studio intake limit.`,
    };
  }

  if (rawMime === 'image/svg+xml' || extension === 'svg') {
    return {
      apertureCategory: 'svg',
      mediaType: 'image',
      resolvedMimeType: 'image/svg+xml',
      extension: extension || 'svg',
      isValid: true,
    };
  }

  if (rawMime.startsWith('image/') || ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'heic'].includes(extension)) {
    const mime =
      rawMime && rawMime.startsWith('image/')
        ? rawMime
        : extension === 'jpg' || extension === 'jpeg'
        ? 'image/jpeg'
        : extension === 'webp'
        ? 'image/webp'
        : 'image/png';
    return {
      apertureCategory: 'image',
      mediaType: 'image',
      resolvedMimeType: mime,
      extension: extension || 'png',
      isValid: true,
    };
  }

  if (rawMime === 'application/pdf' || extension === 'pdf') {
    return {
      apertureCategory: 'pdf',
      mediaType: 'image',
      resolvedMimeType: 'application/pdf',
      extension: 'pdf',
      isValid: true,
    };
  }

  if (rawMime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg', 'webm', 'aac', 'flac'].includes(extension)) {
    return {
      apertureCategory: 'audio',
      mediaType: 'audio',
      resolvedMimeType: rawMime && rawMime.startsWith('audio/') ? rawMime : 'audio/mpeg',
      extension: extension || 'mp3',
      isValid: true,
    };
  }

  if (rawMime.startsWith('video/') || ['mp4', 'mov', 'm4v', 'avi', 'mkv'].includes(extension)) {
    return {
      apertureCategory: 'video',
      mediaType: 'video',
      resolvedMimeType: rawMime && rawMime.startsWith('video/') ? rawMime : 'video/mp4',
      extension: extension || 'mp4',
      isValid: true,
    };
  }

  if (
    rawMime.startsWith('text/') ||
    rawMime.includes('word') ||
    rawMime.includes('json') ||
    ['txt', 'md', 'markdown', 'doc', 'docx', 'rtf', 'csv', 'json'].includes(extension)
  ) {
    const mime =
      rawMime ||
      (extension === 'md' || extension === 'markdown'
        ? 'text/markdown'
        : extension === 'json'
        ? 'application/json'
        : extension === 'csv'
        ? 'text/csv'
        : 'text/plain');
    return {
      apertureCategory: 'document',
      mediaType: 'image',
      resolvedMimeType: mime,
      extension: extension || 'txt',
      isValid: true,
    };
  }

  return {
    apertureCategory: 'document',
    mediaType: 'image',
    resolvedMimeType: rawMime || 'application/octet-stream',
    extension,
    isValid: true,
  };
}
