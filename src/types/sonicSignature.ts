export type SonicColophonMode = 'inherited' | 'overridden' | 'omitted';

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
  generationSettings: {
    model: string;
    durationMode: 'clip' | 'full';
    bpm?: number;
    keySignature?: string;
  };
  audioAssetUrl?: string | null;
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
