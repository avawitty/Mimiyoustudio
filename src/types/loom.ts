import type { ConcordanceManifestEntry, UniversalReference } from "../types";

export type LoomPlatform = "instagram" | "x" | "tiktok" | "pinterest";
export type LoomReview = "proposed" | "approved" | "rejected";
export type ProductionAction =
  "Acquire" | "Create" | "Adapt" | "Capture" | "Write" | "Configure";
export interface BrandDoctrine {
  id: string;
  ownerId: string;
  revision: number;
  name: string;
  thesis: string;
  proposition: string;
  visualPromise: string;
  contentPhilosophy: string;
  editorialPhilosophy: string;
  communityPhilosophy: string;
  differentiation: string;
  boundaries: string;
  typography: string;
  palette: string;
  sourceRef?: string;
  updatedAt: number;
}
export interface LoomAudience {
  id: string;
  name: string;
  attractionVector: string;
  friction: string;
  entryPoint: string;
  motivationalLanguage: string;
  awareness: "unfamiliar" | "problem-aware" | "product-aware" | "returning";
  objection: string;
  proofRequirement: string;
  activationEvent: string;
  platformAffinity: string;
  selected: boolean;
}
export interface CreativeApproach {
  id: string;
  name: string;
  angle: string;
  hook: string;
  status: LoomReview;
}
export interface AssetSpecification {
  subject: string;
  composition: string;
  hierarchy: string;
  dimensions: string;
  duration: string;
  typography: string;
  palette: string;
  motion: string;
  sonicDirection: string;
  accessibility: string;
}
export interface LoomAsset {
  id: string;
  campaignId: string;
  doctrineRef: string;
  dossierIds: string[];
  approachIds: string[];
  audienceIds: string[];
  foundationRevision: number;
  dossierRevision?: number;
  key: string;
  name: string;
  action: ProductionAction;
  chamber: "Pocket" | "Studio" | "Darkroom" | "Scribe";
  masterAssetId?: string;
  dependencies: string[];
  platforms: LoomPlatform[];
  specification: AssetSpecification;
  sourceReferences: UniversalReference[];
  status: "todo" | "in_progress" | "complete";
  outputRef: string;
}
export interface PlatformDossier {
  id: string;
  campaignId: string;
  platform: LoomPlatform;
  revision: number;
  foundationRevision: number;
  doctrineRef: string;
  approachIds: string[];
  audienceIds: string[];
  status: LoomReview;
  origin: "local_template" | "model_generated";
  profileVersion: number;
  audienceHypothesis: string;
  rationale: string;
  hook: string;
  narrative: string;
  copy: string;
  formats: string;
  distribution: string;
  evaluation: string;
  experiment: string;
  assetKeys: string[];
}
export interface LoomCampaign {
  id: string;
  ownerId: string;
  name: string;
  revision: number;
  foundationRevision: number;
  status: "draft" | "approved";
  createdAt: number;
  updatedAt: number;
  doctrine: BrandDoctrine;
  personalTailor?: { sourceRef: string; direction: string };
  source: {
    originMode: "ideate" | "comprehend" | "translate";
    intent: string;
    objective: string;
    entryPoint: string;
    distributionMode: "organic";
    links: string;
    thesis: string;
    thesisOrigin: "user_declared" | "local_template" | "model_generated";
    references: UniversalReference[];
    concordanceManifest: ConcordanceManifestEntry[];
  };
  audiences: LoomAudience[];
  approaches: CreativeApproach[];
  platforms: LoomPlatform[];
  dossiers: PlatformDossier[];
  assets: LoomAsset[];
  assetArchive?: LoomAsset[];
  history: Array<{ revision: number; at: number; action: string }>;
}
export interface LoomPlatformProfile {
  id: LoomPlatform;
  name: string;
  title: string;
  version: number;
  verificationDate: string | null;
  sources: Array<{ title: string; url: string }>;
  requirements: string[];
  recommendations: string[];
  formats: string;
  mechanics: string;
  dimensions: string;
  duration: string;
  evaluation: string;
}
