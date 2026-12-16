export type SonicColophonMode = 'query_curated' | 'inherited' | 'overridden' | 'omitted';

export interface SonicColophonPreset {
  id: string;
  code: string;
  title: string;
  stylePrompt: string;
  bpm: number;
  keySignature: string;
  creditLine: string;
}

export interface SonicColophonSpec {
  presetId?: string | null;
  title: string;
  stylePrompt: string;
  /** Optional upfront creator notes/directives to steer Lyria before zine soundtrack formulation. */
  preCompositionNotes?: string;
  generationSettings: {
    model: string;
    durationMode: 'clip' | 'full';
    bpm?: number;
    keySignature?: string;
  };
  audioAssetUrl?: string | null;
  audioTrackTitle?: string;
  audioSourceType?: 'lyria' | 'uploaded_mp3';
  registrationCode: string;
  creditLine: string;
  sourceMode: SonicColophonMode;
  updatedAt: number;
}

export interface SonicSignatureConfig {
  userId: string;
  defaultPresetId?: string;
  defaultStylePrompt: string;
  tasteDerivedSuggestions: string[];
  perZineOverrides?: Record<string, string>;
  perZineModes?: Record<string, SonicColophonMode>;
  perZineNotes?: Record<string, string>;
  perZineSpecs?: Record<string, SonicColophonSpec>;
  generationParameters: {
    durationMode: 'clip' | 'full';
    model: string;
    temperature?: number;
    bpm?: number;
    keySignature?: string;
  };
  audioAssetReferences?: Record<string, string>; // zineId -> audioDataUrl
  sharingPermissions: {
    allowRefraction: boolean;
    preserveCreatorAudio: boolean;
  };
  updatedAt: number;
}
