import type { UniversalReference, ConcordanceManifestEntry } from "../types";
import type { LoomReview } from "./loom";

export type IntelligenceKind =
  | "identity"
  | "audience"
  | "platform"
  | "account"
  | "strategy"
  | "aesthetic"
  | "operational"
  | "grammar";
export type IntelligenceScope = "persistent" | "contextual";
export type CompositionGrammar =
  "architectural" | "interwoven" | "generative" | "associative";
export interface CompositionConstraint {
  id: string;
  kind:
    | "preserve_text"
    | "palette"
    | "aspect_ratio"
    | "max_elements"
    | "required_role"
    | "no_ai_images";
  value: string;
  elementId?: string;
  originRef?: string;
}
export interface FoundationalIntelligence {
  id: string;
  ownerId: string;
  revision: number;
  scope: "persistent";
  kind: IntelligenceKind;
  name: string;
  status: LoomReview;
  directives: string[];
  constraints: CompositionConstraint[];
  variables: Record<string, string>;
  grammar?: CompositionGrammar;
  framework?: "standup" | "report";
  sourceRef?: string;
  updatedAt: number;
}
export interface IntelligenceBinding {
  id: string;
  ref: string;
  kind: IntelligenceKind | "dossier" | "specification";
  scope: IntelligenceScope;
  targetIds: string[];
}
export interface ResolvedIntelligence {
  ref: string;
  kind: IntelligenceBinding["kind"];
  scope: IntelligenceScope;
  name: string;
  status: LoomReview;
  directives: string[];
  constraints: CompositionConstraint[];
  variables: Record<string, string>;
  grammar?: CompositionGrammar;
  framework?: "standup" | "report";
}
export interface CompositionSource {
  id: string;
  kind: "note" | "dataset" | "reference" | "generated_image";
  name: string;
  text: string;
  reference?: UniversalReference;
  imageUrl?: string;
  origin: "user_declared" | "concordance" | "model_generated";
  revision: number;
}
export interface SemanticElement {
  id: string;
  role: "title" | "body" | "image" | "caption" | "metric";
  content: string;
  sourceIds: string[];
  locked: boolean;
  revision: number;
}
export interface CompositionTarget {
  id: string;
  name: string;
  width: number;
  height: number;
  revision: number;
}
export interface CompositionLayer {
  elementId: string;
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
  content: string;
  role: SemanticElement["role"];
  imageUrl?: string;
}
export interface CompositionEdition {
  id: string;
  revision: number;
  targetId: string;
  targetRevision: number;
  createdAt: number;
  operation: "render" | "layout" | "aesthetic";
  status: "proposed" | "approved";
  parentEditionId?: string;
  compositionRevision: number;
  semanticSnapshot: SemanticElement[];
  sourceSnapshot: CompositionSource[];
  fieldSnapshot: LoomComposition["compositionField"];
  bindingRefs: string[];
  elementRevisions: Record<string, number>;
  intentSnapshot: string;
  sourceRevisions: Record<string, number>;
  fieldRevision: number;
  width: number;
  height: number;
  background: string;
  foreground: string;
  accent: string;
  typography: "serif" | "sans-serif";
  layers: CompositionLayer[];
  pages: number;
  resolvedIntelligence: ResolvedIntelligence[];
  concordanceManifest: ConcordanceManifestEntry[];
  approvedAt?: number;
}
export interface LoomComposition {
  id: string;
  ownerId: string;
  revision: number;
  name: string;
  createdAt: number;
  updatedAt: number;
  origin: {
    kind:
      | "productionSpecification"
      | "independent"
      | "operationalFramework"
      | "existingEdition";
    ref?: string;
    campaignId?: string;
    assetId?: string;
  };
  intent: {
    purpose: string;
    brief: string;
    artifactType:
      "visual_asset" | "report" | "standup" | "proposal" | "concept_board";
    audience: string;
  };
  sourceBoard: CompositionSource[];
  bindings: IntelligenceBinding[];
  constraints: CompositionConstraint[];
  elements: SemanticElement[];
  targets: CompositionTarget[];
  compositionField: {
    grammarRef: string;
    freedom: "strict" | "adaptive" | "exploratory";
    relationships: Array<{
      from: string;
      to: string;
      kind: "sequence" | "adjacent" | "emphasis";
    }>;
    invariants: string[];
    variables: Record<string, string>;
    revision: number;
  };
  editions: CompositionEdition[];
  provenance: Array<{
    at: number;
    action: string;
    refs: string[];
    revision: number;
  }>;
}
export interface CompositionContext {
  ownerId: string;
  intelligence: ResolvedIntelligence[];
  library: import("../utils/universalReferenceCompiler").ConcordanceLibrarySnapshot;
}
export interface CompiledCompositionBindings {
  resolved: ResolvedIntelligence[];
  constraints: CompositionConstraint[];
  variables: Record<string, string>;
  grammar: CompositionGrammar;
  blockers: string[];
  warnings: string[];
  manifest: ConcordanceManifestEntry[];
}
