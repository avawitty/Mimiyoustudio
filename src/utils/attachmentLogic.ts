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
