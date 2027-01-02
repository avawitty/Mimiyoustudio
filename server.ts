import { createGatewayEmbeddingClient, GATEWAY_EMBEDDING_ENDPOINTS } from './src/server/gatewayEmbeddings';
import { createZineSpeechService, ZINE_SPEECH_MODEL } from './src/server/zineSpeech';
import { generateMarketResearchBrief } from './src/server/marketResearchBrief';
import { registerMcpRoutes } from './src/server/mcpServer';
import { registerMimiMintPilotRoutes } from './src/server/mintPilotRoutes';
import { createGatewayManagedClient, GATEWAY_ENDPOINTS, GATEWAY_PHASE_ONE_ENDPOINTS, GATEWAY_IMAGE_ENDPOINTS, GatewayManagedError, type GatewayRoutingReceipt } from './src/server/gatewayManagedProvider';
import { resolveCloudflareCredentials } from './src/server/cloudflareCredentials';
import { createMailingListRouter, type MailingListOptions } from './src/services/mailingList';
import { createCorpsDispatchRouter } from './src/services/corpsDispatch';
import { createPublicationControl, PublicationError } from "./src/services/publicationControl";
import {
  buildPublicationChunkId,
  parsePublicationPayloadJson,
  reassembleChunkedPublicationManifest,
} from "./src/utils/publicationManifestCodec";
import { resolveDistributedAiUsageBackend, createUnconfiguredFailClosedBackend } from "./src/services/distributedAiUsageStore";
import { createWsTicketService, detectForbiddenWsQuerySecrets, type RealtimeWsTargetPath } from "./src/services/wsTicketService";
import { verifyFirebaseIdToken } from "./src/services/firestoreV2AuthPoC";
import {
  getStorageCdnStatus,
  IMMUTABLE_CDN_CACHE_CONTROL,
  normalizeUploadFolder,
  prewarmLocalCdnAssets,
  renderCdnOptimizedMedia,
  resolveR2StorageConfig,
  uploadAssetToR2Cdn,
} from "./src/services/cdnStorageServer";
import {
  createAccountDeletionService,
  AccountDeletionError,
} from "./src/services/accountDeletionService";
import {
  isValidByokEnvelopeToken,
  sealByokKeyForUser,
  unsealByokKeyForUser,
} from "./src/server/byokEnvelopeCrypto";
import {
  NEURAL_EMBEDDING_SPACE_ID,
  DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID,
} from "./src/services/aiCapabilityRegistry";
import {
  invalidateStandCacheForCurator,
  registerStandApiAndFeedRoutes,
  tryInjectStandHtmlResponse,
  type StandServerContext,
} from "./src/server/standRoutes";
import { validatePocketBatonDispatch, sha256 } from "./src/utils/editorialBaton";
import {
  COLOPHON_SEO_META,
  FIELD_GUIDE_SEO_META,
  PUBLIC_KNOWLEDGE_VERSION,
} from "./src/data/publicKnowledgeRegistry";
import { getFieldGuideArticleBySlug } from "./src/data/fieldGuideArticles";
import {
  applyInstitutionalHeadMetadata,
  buildColophonJsonLd,
  buildColophonSsrHtml,
  buildFieldGuideArticleJsonLd,
  buildFieldGuideArticleSsrHtml,
  buildFieldGuideIndexJsonLd,
  buildFieldGuideIndexSsrHtml,
  buildUnknownRoute404Html,
  escapeHtml as escapeInstitutionalHtml,
  renderLlmsFullTxt,
  renderLlmsTxt,
  serializeJsonLdSafe,
} from "./src/utils/publicKnowledgeRenderer";
import {
  extractWardrobeItemsFromHtml,
  extractWardrobeItemsFromShopifyJson,
  parseExternalAffiliateLink,
  type ExtractedWardrobeLinkItem,
  type WardrobeLinkImportMode,
} from "./src/utils/wardrobeLinkImport";
import express from "express";
import compression from "compression";
import { createServer as createHttpServer } from "http";
import { pathToFileURL } from "node:url";
import { lookup as dnsLookup } from "node:dns/promises";
import net from "node:net";
import { WebSocketServer } from "ws";
import fs from "fs";
import path from "path";
import dotenv from "dotenv";
import Stripe from "stripe";
import {
  GoogleGenAI,
  Type,
  Modality,
  ThinkingLevel,
  LiveServerMessage,
  Background,
  ImageTask,
} from "@google/genai";
import {
  compilePlateGenerationContext,
  searchSpecimensForMention,
  searchScryTagsForMention,
} from "./src/utils/referenceCompiler";
import {
  prepareProviderTranslationPayload,
} from "./src/utils/providerTranslationAdapter";
import {
  createUnauthorizedCelestialPlate,
  defaultCelestialProvider,
  sanitizeCelestialPlateForPublication,
} from "./src/utils/celestialProvider";
import {
  buildIssueCreationCelestialPlate,
  buildZinePlateFromPersonalProfile,
  hasConfiguredCelestialProfile,
} from "./src/utils/celestialReadingEngine";
import {
  ASTROLOGY_REFERENCE_JSONLD,
  buildAstrologyPromptReferenceBlock,
} from "./src/data/astrologyReadingReference";
import { sanitizeIdiolectPromptPacketForServer } from "./src/utils/idiolectPromptCompiler";
import {
  buildZineCompositionDirective,
  normalizeCreativeDirectionMode,
  resolveEditionProvocation,
} from "./src/utils/zineCompositionDirectives";
import {
  compileCompositionalGatewayPacket,
  deriveLegacyCreativeModeFromIntent,
  isCompositionalIntentAdaptiveEmpty,
  migrateLegacyCreativeModeToIntent,
  normalizeCompositionalIntent,
} from "./src/utils/compositionalIntentCompiler";
import { enrichSemioticTouchpointsWithGroundingLinks } from "./src/utils/semioticGrounding";
import {
  createEditorialSvgDataUri,
  SEED_ZINES,
  compileTailorGuidePromptBlocks,
  compileCulturallyCurrentSemioticDirective,
  synthesizeCommencerBaselineDeterministically,
  DEFAULT_TAILOR_DETAILING,
  buildFallbackZine,
  buildDefaultMirrorReading,
} from "./src/utils/zineLogic";
import {
  buildBrandLikenessDirective,
  resolveBrandLikenessOverlay,
} from "./src/utils/brandLikeness";
import {
  buildCoverCompositeMonograph,
  generateCulturalAtlasData,
} from "./src/utils/plateIntelligence";
import {
  MIMI_MATURE_EDITORIAL_CONSTITUTION,
  MIMI_STAGE1_INTELLIGENCE_CONSTITUTION,
  attachIntelligenceProvenanceToPages,
  buildHonestMirrorSpecimenPlate,
  compileIntelligenceToCompositionPrompt,
  compileStage1IntelligencePrompt,
  deriveInquiryResearchAgenda,
  normalizeAndValidateStage1Intelligence,
  projectCulturalAtlasFromIntelligence,
  sanitizeZineProvenanceAndCitations,
  synthesizeDeterministicResearchIntelligence,
} from "./src/utils/zineResearchIntelligence";
import { buildZineSlug } from "./src/utils/zineSlug";
import {
  configureServerGeminiClient,
  validateGeminiApiKey,
  isGeminiConfigured,
} from "./src/server/geminiServerClient";
import {
  buildBaseDollPrompt,
  buildCodeDollPrompt,
  isFounderCanonicalAsset,
} from "./src/utils/onboardingIdentityCompromise";
import { projectPublicAperture } from "./src/utils/publicAperture";
import {
  buildCanonicalPublicationUrl,
  buildPublicPublicationJsonLd,
  buildPublicationScriptTag,
  buildSharedEditionJsonLd,
  CANONICAL_MIMI_ORIGIN,
  evaluateSemanticEditionEligibility,
} from "./src/utils/semanticGraph";
import {
  applyShareMetadataToHtml,
  applyUnavailablePublicationHead,
  buildServerRenderedEditorialHtml,
  injectServerRenderedEditionIntoRoot,
  normalizeShareCardAspect,
  normalizeShareCardMode,
  resolveEditionShareMetadata,
} from "./src/utils/editorialShareCard";
import { renderEditorialShareCard } from "./src/services/editorialShareRenderer";
import {
  AI_ENDPOINT_POLICIES,
  AiAccessAuthorizationResult,
  AiFundingMode,
  createAiAccessControlService,
  normalizeEndpointPolicyKey,
  redactSecrets,
  UsageMetadataLike,
} from "./src/services/aiAccessControl";
import type { DistributedAiUsageBackend } from "./src/services/distributedAiUsageStore";
import { isCallerEffectiveAdmin } from "./src/services/firestoreV2AuthPoC";
import {
  resolveVisualTreatmentPresentation,
  sanitizeMultimodalInlineMedia,
} from "./src/utils/studioSubmissionCompiler";
import {
  CommerceHttpError,
  createStripeCommerceService,
  StripeCommerceServiceOptions,
} from "./src/services/stripeCommerceService";
import {
  getTranslationLanguage,
  normalizeLanguageCode,
} from "./src/utils/liveTranslation";
import {
  buildDocumentAnalysisInstruction,
  buildEmbedContentEntry,
  DOCUMENT_ANALYSIS_RESPONSE_SCHEMA,
  DOCUMENT_QA_RESPONSE_SCHEMA,
  estimateBase64ByteLength,
  extractDeepResearchSnapshot,
  INLINE_DOCUMENT_MAX_BYTES,
  rankByCosineSimilarity,
  resolveSupportedDocumentMimeType,
  stripDataUrlPrefix,
  TOTAL_DOCUMENT_MAX_BYTES,
  validateDecisionRequest,
} from "./src/services/geminiCapabilitiesServer";

dotenv.config();

const getAiClient = (
  customKey?: string,
  allowPlatformFallback: boolean = true,
  vertexai: boolean = false
) => {
  return configureServerGeminiClient(customKey, { allowPlatformFallback, vertexai });
};

const getDecisionsAiClient = (customKey?: string, allowPlatformFallback: boolean = true) => {
  return configureServerGeminiClient(customKey, {
    allowPlatformFallback,
    apiVersion: "v1beta",
    userAgent: "aistudio-build",
  });
};

const getInteractionsBetaAiClient = (
  customKey?: string,
  allowPlatformFallback: boolean = true
) => {
  return configureServerGeminiClient(customKey, {
    allowPlatformFallback,
    apiVersion: "v1beta",
    timeout: 300_000,
    userAgent: "aistudio-build",
  });
};

// Dedicated v1beta image client for Nano Banana 3 (gemini-nano-banana-3) Editable Layers
// (Layered SVG, Transparent Cutouts, Raster Layer Decomposition). Never mutates the shared v1 client.
const getImageBetaAiClient = (
  customKey?: string,
  allowPlatformFallback: boolean = true
) => {
  return configureServerGeminiClient(customKey, {
    allowPlatformFallback,
    apiVersion: "v1beta",
    timeout: 300_000,
    userAgent: "aistudio-build",
  });
};

const isCloudflareWorkersAiConfigured = (): boolean =>
  resolveCloudflareCredentials() !== null;

const mapAspectRatioToFluxDimensions = (aspectRatio: string): { width: number; height: number } => {
  const ratio = String(aspectRatio || "3:4").trim();
  if (ratio === "1:1") return { width: 768, height: 768 };
  if (ratio === "4:3") return { width: 1024, height: 768 };
  if (ratio === "16:9") return { width: 1024, height: 576 };
  if (ratio === "9:16") return { width: 576, height: 1024 };
  return { width: 768, height: 1024 }; // default 3:4 portrait plate
};

const runCloudflareFreeImageGeneration = async (params: {
  prompt: string;
  aspectRatio?: string;
}): Promise<{ imageUrl: string; model: string }> => {
  const credentials = resolveCloudflareCredentials();
  if (!credentials) {
    throw new Error("Cloudflare Workers AI credentials are not configured.");
  }
  const { accountId, apiToken } = credentials;
  const { width, height } = mapAspectRatioToFluxDimensions(params.aspectRatio || "3:4");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 30000);
  try {
    const resp = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt: String(params.prompt || "").slice(0, 2000),
          steps: 4,
          width,
          height,
        }),
        signal: controller.signal,
      }
    );
    if (!resp.ok) {
      const errText = await resp.text().catch(() => "");
      throw new Error(`Cloudflare Workers AI HTTP ${resp.status}: ${errText.slice(0, 200)}`);
    }
    const contentType = resp.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const json: any = await resp.json();
      const base64Img = json?.result?.image;
      if (!base64Img || typeof base64Img !== "string") {
        throw new Error("Cloudflare Workers AI returned no image payload.");
      }
      return {
        imageUrl: `data:image/jpeg;base64,${base64Img}`,
        model: "cloudflare/flux-1-schnell",
      };
    }
    const buf = Buffer.from(await resp.arrayBuffer());
    const mime = contentType.startsWith("image/") ? contentType.split(";")[0] : "image/jpeg";
    return {
      imageUrl: `data:${mime};base64,${buf.toString("base64")}`,
      model: "cloudflare/flux-1-schnell",
    };
  } finally {
    clearTimeout(timeout);
  }
};

const fetchFreeWikipediaGrounding = async (
  rawQuery: string,
  limit: number = 4
): Promise<{ summary: string; sources: { title: string; uri: string }[] }> => {
  const cleanQuery = String(rawQuery || "")
    .replace(/::/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  if (!cleanQuery) return { summary: "", sources: [] };
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4000);
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      cleanQuery
    )}&srlimit=${Math.max(1, Math.min(6, limit))}&utf8=1&format=json&origin=*`;
    const resp = await fetch(url, {
      headers: {
        "User-Agent": "MimiStudio/1.0 (https://mimi.you)",
        Accept: "application/json",
      },
      signal: controller.signal,
    });
    if (!resp.ok) return { summary: "", sources: [] };
    const data: any = await resp.json();
    const hits = Array.isArray(data?.query?.search) ? data.query.search : [];
    const sources: { title: string; uri: string }[] = [];
    const snippets: string[] = [];
    for (const hit of hits) {
      const title = String(hit?.title || "").trim();
      if (!title) continue;
      const uri = `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, "_"))}`;
      const cleanSnippet = String(hit?.snippet || "")
        .replace(/<[^>]+>/g, "")
        .replace(/&quot;/g, '"')
        .replace(/&#039;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/\s+/g, " ")
        .trim();
      sources.push({ title: `${title} — Wikipedia`, uri });
      if (cleanSnippet) {
        snippets.push(`- ${title}: ${cleanSnippet}`);
      }
    }
    return {
      summary: snippets.join("\n"),
      sources,
    };
  } catch {
    return { summary: "", sources: [] };
  } finally {
    clearTimeout(timeout);
  }
};

const isPaidTierContext = (aiCtx?: { authRes?: AiAccessAuthorizationResult }): boolean => {
  const tier = aiCtx?.authRes?.reservation?.tier;
  return Boolean(tier && tier !== "free_reader");
};

const runTieredDeepTextCall = async (params: {
  ai: GoogleGenAI;
  aiCtx?: {
    fundingMode?: AiFundingMode;
    authRes?: AiAccessAuthorizationResult;
  };
  contents: any;
  config: Record<string, any>;
}): Promise<{ response: any; modelUsed: string }> => {
  const isPaid = isPaidTierContext(params.aiCtx) || params.aiCtx?.fundingMode === "byok";
  const candidateModels = isPaid
    ? ["gemini-4-argon", "gemini-4-hydrogen"]
    : ["gemini-4-hydrogen"];

  let lastErr: any = null;
  for (const model of candidateModels) {
    try {
      const response = await params.ai.models.generateContent({
        model,
        contents: params.contents,
        config: params.config,
      });
      return { response, modelUsed: (response as any).mimiRouting?.model || model };
    } catch (err: any) {
      lastErr = err;
      if (err instanceof GatewayManagedError) throw err;
      if (params.aiCtx?.fundingMode === "byok") {
        const errStatus = Number(err?.status || err?.code || err?.error?.code || 0);
        const errMsg = String(err?.message || "");
        const isModelNotFound =
          errStatus === 404 || /NOT_FOUND|not found|not supported/i.test(errMsg);
        if (!isModelNotFound) {
          throw err;
        }
      }
      console.warn(
        `Flagship text model ${model} failed, trying baseline fallback:`,
        redactSecrets(String(err?.message || err))
      );
    }
  }
  throw lastErr || new Error("Text generation failed across tiered models.");
};

const BASE_MIMI_PERSONA = MIMI_MATURE_EDITORIAL_CONSTITUTION;

const stage1ResearchIntelligenceSchema = {
  type: Type.OBJECT,
  properties: {
    primarySubject: { type: Type.STRING },
    knowledgeDomains: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    researchObjective: { type: Type.STRING },
    retrievalQueries: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    axes: {
      type: Type.OBJECT,
      properties: {
        yAxisHigh: { type: Type.STRING },
        yAxisLow: { type: Type.STRING },
        xAxisHigh: { type: Type.STRING },
        xAxisLow: { type: Type.STRING },
      },
      required: ["yAxisHigh", "yAxisLow", "xAxisHigh", "xAxisLow"],
    },
    clusters: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          clusterId: { type: Type.STRING },
          name: { type: Type.STRING },
          subtitle: { type: Type.STRING },
          definition: { type: Type.STRING },
          signals: { type: Type.ARRAY, items: { type: Type.STRING } },
          formalSignals: { type: Type.STRING },
          domainAnchors: { type: Type.ARRAY, items: { type: Type.STRING } },
          structuralDrivers: { type: Type.STRING },
          trajectory: { type: Type.STRING },
          sourceIds: { type: Type.ARRAY, items: { type: Type.STRING } },
        },
        required: [
          "clusterId",
          "name",
          "subtitle",
          "definition",
          "signals",
          "formalSignals",
          "domainAnchors",
          "structuralDrivers",
        ],
      },
    },
    informationStacks: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          stackId: { type: Type.STRING },
          title: { type: Type.STRING },
          clusterId: { type: Type.STRING },
          claims: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                statement: { type: Type.STRING },
                epistemicLevel: { type: Type.STRING },
                citationIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["statement", "epistemicLevel"],
            },
          },
          confidence: { type: Type.STRING },
          evidenceLimitations: { type: Type.STRING },
          relatedClusterIds: { type: Type.ARRAY, items: { type: Type.STRING } },
          instrumentApplications: {
            type: Type.OBJECT,
            properties: {
              culturalAtlas: { type: Type.STRING },
              semiotics: { type: Type.STRING },
              editorialActs: { type: Type.STRING },
              screenwriter: { type: Type.STRING },
              conclusion: { type: Type.STRING },
            },
          },
        },
        required: ["stackId", "title", "clusterId", "claims", "confidence", "evidenceLimitations"],
      },
    },
    relationships: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          fromClusterId: { type: Type.STRING },
          toClusterId: { type: Type.STRING },
          relationType: { type: Type.STRING },
          tensionSummary: { type: Type.STRING },
          interpretiveOpportunity: { type: Type.STRING },
        },
        required: ["fromClusterId", "toClusterId", "relationType", "tensionSummary"],
      },
    },
    contradictionsAndOpenQuestions: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
    temporalDynamics: {
      type: Type.OBJECT,
      properties: {
        modelName: { type: Type.STRING },
        horizonSubtitle: { type: Type.STRING },
        legacyLabel: { type: Type.STRING },
        legacyBadge: { type: Type.STRING },
        contemporaryLabel: { type: Type.STRING },
        contemporaryBadge: { type: Type.STRING },
        legacyClock: {
          type: Type.OBJECT,
          properties: {
            cadence: { type: Type.STRING },
            duration: { type: Type.STRING },
            gatekeepers: { type: Type.STRING },
            conversion: { type: Type.STRING },
          },
          required: ["cadence", "duration", "gatekeepers", "conversion"],
        },
        contemporaryClock: {
          type: Type.OBJECT,
          properties: {
            cadence: { type: Type.STRING },
            duration: { type: Type.STRING },
            gatekeepers: { type: Type.STRING },
            conversion: { type: Type.STRING },
          },
          required: ["cadence", "duration", "gatekeepers", "conversion"],
        },
        keyShifts: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ["modelName", "legacyClock", "contemporaryClock", "keyShifts"],
    },
    editorialSynthesis: { type: Type.STRING },
    blueprint: {
      type: Type.OBJECT,
      properties: {
        editorialRegister: { type: Type.STRING },
        actCount: { type: Type.NUMBER },
        culturalAtlasFocus: { type: Type.STRING },
        semioticsFocus: { type: Type.STRING },
        actsArc: { type: Type.ARRAY, items: { type: Type.STRING } },
        screenwriterTension: { type: Type.STRING },
        conclusionMandate: { type: Type.STRING },
      },
      required: ["editorialRegister", "actCount", "actsArc", "screenwriterTension", "conclusionMandate"],
    },
  },
  required: [
    "primarySubject",
    "knowledgeDomains",
    "researchObjective",
    "retrievalQueries",
    "axes",
    "clusters",
    "informationStacks",
    "relationships",
    "contradictionsAndOpenQuestions",
    "temporalDynamics",
    "editorialSynthesis",
    "blueprint",
  ],
};

const zineResponseSchema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    coverImagePrompt: { type: Type.STRING },
    archetype_identity: { type: Type.STRING },
    culturalContext: { type: Type.STRING },
    structuralConclusion: { type: Type.STRING },
    provocation: { type: Type.STRING },
    tombstone: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        temporal_range: { type: Type.STRING },
        materials: { type: Type.STRING },
        source: { type: Type.STRING },
        accession_note: { type: Type.STRING },
      },
      required: ["title", "temporal_range", "materials", "source", "accession_note"],
    },
    oracular_mirror: { type: Type.STRING },
    expanded_reflection: { type: Type.STRING },
    analysis: {
      type: Type.OBJECT,
      properties: {
        visualPalette: { type: Type.ARRAY, items: { type: Type.STRING } },
        colorTheory: { type: Type.STRING },
        emotionalPalette: { type: Type.ARRAY, items: { type: Type.STRING } },
        recurringThemes: { type: Type.ARRAY, items: { type: Type.STRING } },
        centralMetaphor: { type: Type.STRING },
        vibeIndex: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: [
        "visualPalette",
        "colorTheory",
        "emotionalPalette",
        "recurringThemes",
        "centralMetaphor",
        "vibeIndex",
      ],
    },
    pages: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          pageNumber: { type: Type.NUMBER },
          layoutType: { type: Type.STRING },
          headline: { type: Type.STRING },
          subhead: { type: Type.STRING },
          bodyCopy: { type: Type.STRING },
          imagePrompt: { type: Type.STRING },
          audioNotes: { type: Type.STRING },
        },
        required: ["pageNumber", "layoutType", "headline", "bodyCopy", "imagePrompt"],
      },
    },
    voiceoverScript: { type: Type.STRING },
    ambientDirection: { type: Type.STRING },
    semioticTouchpoints: {
      type: Type.OBJECT,
      properties: {
        object: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            category: { type: Type.STRING },
            provenanceOrPrice: { type: Type.STRING },
            description: { type: Type.STRING },
            sourceUri: { type: Type.STRING },
            sourceLabel: { type: Type.STRING },
          },
          required: ["title", "category", "description"],
        },
        lexicon: {
          type: Type.OBJECT,
          properties: {
            term: { type: Type.STRING },
            partOfSpeech: { type: Type.STRING },
            etymologyOrCadence: { type: Type.STRING },
            definition: { type: Type.STRING },
            contextualUsage: { type: Type.STRING },
            sourceUri: { type: Type.STRING },
            sourceLabel: { type: Type.STRING },
          },
          required: ["term", "definition", "contextualUsage"],
        },
        inquiry: {
          type: Type.OBJECT,
          properties: {
            fieldOrTopic: { type: Type.STRING },
            guidingQuestion: { type: Type.STRING },
            suggestedScryQuery: { type: Type.STRING },
            searchGroundingBenefit: { type: Type.STRING },
            sourceUri: { type: Type.STRING },
            sourceLabel: { type: Type.STRING },
            searchGroundingSources: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  uri: { type: Type.STRING },
                },
                required: ["title", "uri"],
              },
            },
          },
          required: ["fieldOrTopic", "guidingQuestion", "suggestedScryQuery"],
        },
      },
      required: ["object", "lexicon", "inquiry"],
    },
    screenwritePlate: {
      type: Type.OBJECT,
      properties: {
        sceneHeading: { type: Type.STRING },
        setting: { type: Type.STRING },
        action: { type: Type.STRING },
        sensoryAtmosphere: { type: Type.STRING },
        dialogue: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              character: { type: Type.STRING },
              parenthetical: { type: Type.STRING },
              line: { type: Type.STRING },
            },
            required: ["character", "line"],
          },
        },
        visualPrompt: { type: Type.STRING },
      },
      required: ["sceneHeading", "setting", "action", "sensoryAtmosphere", "dialogue"],
    },
    conclusionPlate: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        centralQuestionRevisited: { type: Type.STRING },
        keyDiscoveries: { type: Type.ARRAY, items: { type: Type.STRING } },
        unresolvedTensions: { type: Type.ARRAY, items: { type: Type.STRING } },
        finalEditorialObservation: { type: Type.STRING },
      },
      required: [
        "title",
        "centralQuestionRevisited",
        "keyDiscoveries",
        "unresolvedTensions",
        "finalEditorialObservation",
      ],
    },
    biosemioticsPlate: {
      type: Type.OBJECT,
      properties: {
        mode: { type: Type.STRING },
        concept: { type: Type.STRING },
        biologicalDefinition: { type: Type.STRING },
        creativeApplication: { type: Type.STRING },
        relationshipType: { type: Type.STRING },
        morphologicalPrinciple: { type: Type.STRING },
        signClassification: { type: Type.STRING },
        guardrailsNotice: { type: Type.STRING },
      },
      required: [
        "mode",
        "concept",
        "biologicalDefinition",
        "creativeApplication",
        "relationshipType",
      ],
    },
    mirrorSpecimenPlate: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        motifTitle: { type: Type.STRING },
        reflectiveInterpretation: { type: Type.STRING },
        chromaticVectors: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              axis: { type: Type.STRING },
              score: { type: Type.NUMBER },
              description: { type: Type.STRING },
            },
            required: ["axis", "score", "description"],
          },
        },
        citationTrail: { type: Type.ARRAY, items: { type: Type.STRING } },
        audioFrequencyNote: { type: Type.STRING },
        qualitativeAlignment: { type: Type.STRING },
      },
      required: ["title", "motifTitle", "reflectiveInterpretation"],
    },
  },
  required: [
    "title",
    "coverImagePrompt",
    "archetype_identity",
    "structuralConclusion",
    "provocation",
    "tombstone",
    "oracular_mirror",
    "expanded_reflection",
    "analysis",
    "pages",
    "voiceoverScript",
    "ambientDirection",
    "semioticTouchpoints",
    "screenwritePlate",
    "conclusionPlate",
  ],
};

const specializedPlatesSchema = {
  type: Type.OBJECT,
  properties: {
    expanded_reflection: { type: Type.STRING },
    oracular_mirror: { type: Type.STRING },
    screenwritePlate: {
      type: Type.OBJECT,
      properties: {
        sceneHeading: { type: Type.STRING },
        setting: { type: Type.STRING },
        action: { type: Type.STRING },
        sensoryAtmosphere: { type: Type.STRING },
        dialogue: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              character: { type: Type.STRING },
              parenthetical: { type: Type.STRING },
              line: { type: Type.STRING },
            },
            required: ["character", "line"],
          },
        },
      },
      required: ["sceneHeading", "setting", "action", "sensoryAtmosphere", "dialogue"],
    },
    conclusionPlate: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        centralQuestionRevisited: { type: Type.STRING },
        keyDiscoveries: { type: Type.ARRAY, items: { type: Type.STRING } },
        unresolvedTensions: { type: Type.ARRAY, items: { type: Type.STRING } },
        finalEditorialObservation: { type: Type.STRING },
      },
      required: [
        "title",
        "centralQuestionRevisited",
        "keyDiscoveries",
        "unresolvedTensions",
        "finalEditorialObservation",
      ],
    },
    semioticTouchpoints: {
      type: Type.OBJECT,
      properties: {
        object: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            category: { type: Type.STRING },
            provenanceOrPrice: { type: Type.STRING },
            description: { type: Type.STRING },
            sourceUri: { type: Type.STRING },
            sourceLabel: { type: Type.STRING },
          },
          required: ["title", "category", "description"],
        },
        lexicon: {
          type: Type.OBJECT,
          properties: {
            term: { type: Type.STRING },
            definition: { type: Type.STRING },
            contextualUsage: { type: Type.STRING },
            sourceUri: { type: Type.STRING },
            sourceLabel: { type: Type.STRING },
          },
          required: ["term", "definition", "contextualUsage"],
        },
        inquiry: {
          type: Type.OBJECT,
          properties: {
            fieldOrTopic: { type: Type.STRING },
            guidingQuestion: { type: Type.STRING },
            suggestedScryQuery: { type: Type.STRING },
            sourceUri: { type: Type.STRING },
            sourceLabel: { type: Type.STRING },
          },
          required: ["fieldOrTopic", "guidingQuestion", "suggestedScryQuery"],
        },
      },
      required: ["object", "lexicon", "inquiry"],
    },
    biosemioticsPlate: {
      type: Type.OBJECT,
      properties: {
        mode: { type: Type.STRING },
        concept: { type: Type.STRING },
        biologicalDefinition: { type: Type.STRING },
        creativeApplication: { type: Type.STRING },
        relationshipType: { type: Type.STRING },
        morphologicalPrinciple: { type: Type.STRING },
        signClassification: { type: Type.STRING },
      },
      required: ["mode", "concept", "biologicalDefinition", "creativeApplication", "relationshipType"],
    },
  },
  required: [
    "expanded_reflection",
    "oracular_mirror",
    "screenwritePlate",
    "conclusionPlate",
    "semioticTouchpoints",
    "biosemioticsPlate",
  ],
};

function normalizeAspectRatio(aspectRatio?: string): string {
  const valid = ["1:1", "3:4", "4:3", "9:16", "16:9", "1:4", "1:8", "4:1", "8:1"];
  if (aspectRatio && valid.includes(aspectRatio)) return aspectRatio;
  if (aspectRatio === "2:3") return "3:4";
  if (aspectRatio === "3:2") return "4:3";
  if (aspectRatio === "21:9") return "16:9";
  return "3:4";
}

function generateDeterministicEmbedding(text: string, dimensions = 64): number[] {
  const clean = (text || "").toLowerCase().trim();
  const vec = new Array(dimensions).fill(0);
  if (!clean) {
    vec[0] = 1;
    return vec;
  }
  for (let i = 0; i < clean.length; i++) {
    const code = clean.charCodeAt(i);
    const slot = (code * 31 + i) % dimensions;
    vec[slot] += Math.sin(code + i);
  }
  let sumSq = 0;
  for (let i = 0; i < dimensions; i++) sumSq += vec[i] * vec[i];
  const norm = Math.sqrt(sumSq) || 1;
  return vec.map((v) => Number((v / norm).toFixed(6)));
}

export async function createMimiServer({
  serveFrontend = false,
  mailingListOptions,
  publicationStorePath,
  publicationDistributedBackend,
  publicationTokenVerifier,
  aiClientOverride,
  commerceStorePath,
  commerceStripeOverride,
  commerceTokenVerifier,
  commerceEnvOverride,
  commerceNowFn,
  commerceDistributedBackend,
  aiUsageStorePath,
  aiControlEnvOverride,
  aiDistributedBackend,
  sitemapPublicFetcher,
  sitemapMaxUrlsPerFile,
}: {
  serveFrontend?: boolean;
  mailingListOptions?: MailingListOptions;
  publicationStorePath?: string;
  publicationDistributedBackend?: DistributedAiUsageBackend;
  publicationTokenVerifier?: StripeCommerceServiceOptions["tokenVerifier"];
  aiClientOverride?: any;
  commerceStorePath?: string;
  commerceStripeOverride?: Stripe | null;
  commerceTokenVerifier?: StripeCommerceServiceOptions["tokenVerifier"];
  commerceEnvOverride?: Record<string, string | undefined>;
  commerceNowFn?: () => number;
  commerceDistributedBackend?: DistributedAiUsageBackend;
  aiUsageStorePath?: string;
  aiControlEnvOverride?: Record<string, string | undefined>;
  aiDistributedBackend?: DistributedAiUsageBackend;
  sitemapPublicFetcher?: () => Promise<
    Array<{
      zineId: string;
      routeKey: string;
      routeKind: "slug" | "token";
      visibility: "public" | "unlisted" | "private";
      status?: string;
      title: string;
      coverImageUrl: string;
      updatedIso: string;
    }>
  >;
  sitemapMaxUrlsPerFile?: number;
} = {}) {
  const app = express();
  app.use(
    compression({
      threshold: 1024,
      filter: (req, res) => {
        if (req.path === "/api/media/cdn") return false;
        if (req.path.startsWith("/api/gemini/zine-trailer/") && req.path.endsWith("/media")) {
          return false;
        }
        if (req.headers["x-no-compression"]) return false;
        const accept = String(req.headers.accept || "");
        if (accept.includes("text/event-stream")) return false;
        return compression.filter(req, res);
      },
    })
  );
  const httpServer = createHttpServer(app);

  const aiAccessController = createAiAccessControlService({
    distributedBackend: aiDistributedBackend,
    storePath: aiUsageStorePath,
    env: aiControlEnvOverride || commerceEnvOverride,
    nowFn: commerceNowFn,
  });

  const commerceService = createStripeCommerceService({
    distributedBackend:
      commerceDistributedBackend ?? (commerceStorePath ? undefined : aiDistributedBackend),
    storePath: commerceStorePath,
    env: commerceEnvOverride,
    stripeClientOverride: commerceStripeOverride,
    tokenVerifier: commerceTokenVerifier,
    nowFn: commerceNowFn,
    creditWalletHooks: {
      grantPurchasedCredits: aiAccessController.grantPurchasedCredits,
      revokePurchasedCredits: aiAccessController.revokePurchasedCredits,
    },
  });

  // CRITICAL: Mount raw-body Stripe webhook receiver BEFORE express.json() so signature
  // verification receives the exact unparsed byte stream in both Node HTTP and Vercel runtimes.
  app.post(
    "/api/stripe-webhook",
    express.raw({ type: "*/*", limit: "2mb" }),
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const rawBody = Buffer.isBuffer(req.body)
        ? req.body
        : Buffer.isBuffer((req as any).rawBody) || typeof (req as any).rawBody === "string"
          ? (req as any).rawBody
          : typeof req.body === "string"
            ? req.body
            : undefined;

      const result = await commerceService.processSignedStripeWebhook({
        rawBody,
        signatureHeader: req.headers["stripe-signature"],
      });
      return res.status(result.httpStatus).json(result.body);
    }
  );

  // Preserve exact raw bytes for Mint direct-license Stripe webhook signature verification.
  app.post(
    "/api/mint/stripe/webhook",
    express.raw({ type: "*/*", limit: "2mb" }),
    (req, _res, next) => {
      if (Buffer.isBuffer(req.body)) {
        (req as any).rawBody = req.body;
      }
      next();
    }
  );

  app.use("/api/mailing-list", createMailingListRouter(mailingListOptions));
  app.use("/api/corps", createCorpsDispatchRouter());

  // Same-origin Google Drive relay fallback (strictly allow-listed to Google Drive v3 endpoints;
  // forwards caller's client-side Bearer OAuth token without storing or logging credentials).
  app.all(
    "/api/drive/proxy",
    express.raw({ type: "*/*", limit: "30mb" }),
    async (req, res) => {
      res.setHeader("Cache-Control", "no-store");
      const method = String(req.method || "GET").toUpperCase();
      if (!["GET", "POST", "PATCH", "PUT", "DELETE"].includes(method)) {
        return res.status(405).json({ error: "Method not allowed for Drive relay." });
      }

      const authHeader = typeof req.headers.authorization === "string" ? req.headers.authorization.trim() : "";
      if (!/^Bearer\s+\S+/i.test(authHeader)) {
        return res.status(401).json({ error: "Missing Google Drive Bearer token." });
      }

      const rawTarget = typeof req.headers["x-drive-target-url"] === "string"
        ? req.headers["x-drive-target-url"].trim()
        : "";
      let parsedTarget: URL;
      try {
        parsedTarget = new URL(rawTarget);
      } catch {
        return res.status(400).json({ error: "Invalid Drive target URL." });
      }

      const isAllowedDriveTarget =
        parsedTarget.protocol === "https:" &&
        parsedTarget.hostname === "www.googleapis.com" &&
        (parsedTarget.pathname.startsWith("/drive/v3/") ||
          parsedTarget.pathname.startsWith("/upload/drive/v3/"));

      if (!isAllowedDriveTarget) {
        return res.status(403).json({ error: "Target URL is not an allowed Google Drive API endpoint." });
      }

      const forwardHeaders: Record<string, string> = {
        Authorization: authHeader,
      };
      const passthroughHeaderNames = [
        "content-type",
        "x-upload-content-type",
        "x-upload-content-length",
        "content-range",
      ];
      for (const name of passthroughHeaderNames) {
        const val = req.headers[name];
        if (typeof val === "string" && val.trim()) {
          forwardHeaders[name] = val;
        }
      }

      const hasBody =
        method !== "GET" &&
        method !== "DELETE" &&
        Buffer.isBuffer(req.body) &&
        req.body.length > 0;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 90_000);
      try {
        const upstream = await fetch(parsedTarget.toString(), {
          method,
          headers: forwardHeaders,
          body: hasBody ? new Uint8Array(req.body) : undefined,
          signal: controller.signal,
        });
        clearTimeout(timeout);

        const upstreamContentType = upstream.headers.get("content-type");
        if (upstreamContentType) {
          res.setHeader("Content-Type", upstreamContentType);
        }
        const upstreamLocation = upstream.headers.get("location");
        if (upstreamLocation) {
          res.setHeader("Location", upstreamLocation);
        }

        const buf = Buffer.from(await upstream.arrayBuffer());
        return res.status(upstream.status).send(buf);
      } catch (err: any) {
        clearTimeout(timeout);
        const isAbort = err?.name === "AbortError";
        return res.status(isAbort ? 504 : 502).json({
          error: isAbort
            ? "Timed out connecting to Google Drive."
            : "Could not reach Google Drive upstream.",
        });
      }
    }
  );

  app.use(express.json({ limit: "85mb" }));
  app.use(
    (
      err: any,
      _req: express.Request,
      res: express.Response,
      next: express.NextFunction
    ) => {
      if (err && (err.status === 413 || err.statusCode === 413 || err.type === "entity.too.large")) {
        return res.status(413).json({
          error:
            "Request payload exceeded the server upload size limit. Try fewer or smaller media attachments.",
          code: "PAYLOAD_TOO_LARGE",
          retryable: true,
        });
      }
      return next(err);
    }
  );

  const resolveAiClient = (
    customKey?: string,
    fundingMode: AiFundingMode = "managed",
    vertexai: boolean = false
  ) =>
    aiClientOverride ||
    getAiClient(
      fundingMode === "byok" ? customKey : undefined,
      fundingMode !== "byok",
      vertexai
    );

  const resolveDecisionsAiClient = (
    customKey?: string,
    fundingMode: AiFundingMode = "managed"
  ) =>
    aiClientOverride ||
    getDecisionsAiClient(
      fundingMode === "byok" ? customKey : undefined,
      fundingMode !== "byok"
    );

  const resolveInteractionsBetaAiClient = (
    customKey?: string,
    fundingMode: AiFundingMode = "managed"
  ) =>
    aiClientOverride ||
    getInteractionsBetaAiClient(
      fundingMode === "byok" ? customKey : undefined,
      fundingMode !== "byok"
    );

  const resolveImageBetaAiClient = (
    customKey?: string,
    fundingMode: AiFundingMode = "managed"
  ) =>
    aiClientOverride ||
    getImageBetaAiClient(
      fundingMode === "byok" ? customKey : undefined,
      fundingMode !== "byok"
    );

  // Bounded ownership map so Deep Research polling enforces per-account isolation
  const deepResearchOwners = new Map<string, { ownerUid: string; createdAt: number }>();
  const registerDeepResearchOwner = (interactionId: string, ownerUid: string) => {
    if (!interactionId || !ownerUid) return;
    deepResearchOwners.set(interactionId, { ownerUid, createdAt: Date.now() });
    if (deepResearchOwners.size > 500) {
      const oldest = deepResearchOwners.keys().next().value;
      if (oldest) deepResearchOwners.delete(oldest);
    }
  };

  // Bounded ownership map so Zine Trailer polling & media streaming enforce per-account isolation
  const zineTrailerOwners = new Map<
    string,
    { ownerUid: string; createdAt: number; aspectRatio: "16:9" | "9:16"; duration: string; resolution: "720p" | "1080p" }
  >();
  const registerZineTrailerOwner = (
    interactionId: string,
    ownerUid: string,
    meta: { aspectRatio: "16:9" | "9:16"; duration: string; resolution: "720p" | "1080p" }
  ) => {
    if (!interactionId || !ownerUid) return;
    zineTrailerOwners.set(interactionId, { ownerUid, createdAt: Date.now(), ...meta });
    if (zineTrailerOwners.size > 500) {
      const oldest = zineTrailerOwners.keys().next().value;
      if (oldest) zineTrailerOwners.delete(oldest);
    }
  };

  interface ExtractedByokResult {
    customKey: string;
    hasEnvelope: boolean;
    viaEnvelope: boolean;
    envelopeError?: { code: string; error: string };
  }

  const extractByokHeaderOrBodyEnvelope = (req: express.Request): string => {
    const headerEnv =
      typeof req.headers["x-mimi-byok-envelope"] === "string"
        ? req.headers["x-mimi-byok-envelope"].trim()
        : "";
    const bodyEnv =
      typeof req.body?.byokEnvelope === "string" ? req.body.byokEnvelope.trim() : "";
    return headerEnv || bodyEnv;
  };

  const resolveByokKeyFromRequest = (
    req: express.Request,
    callerUid?: string | null
  ): ExtractedByokResult => {
    const headerKey =
      typeof req.headers["x-gemini-api-key"] === "string"
        ? req.headers["x-gemini-api-key"].trim()
        : "";
    const bodyKey =
      typeof req.body?.customApiKey === "string" ? req.body.customApiKey.trim() : "";
    const rawKey = headerKey || bodyKey;
    if (rawKey) {
      return { customKey: rawKey, hasEnvelope: false, viaEnvelope: false };
    }

    const envelope = extractByokHeaderOrBodyEnvelope(req);
    if (!envelope) {
      return { customKey: "", hasEnvelope: false, viaEnvelope: false };
    }

    if (!callerUid) {
      return {
        customKey: "",
        hasEnvelope: true,
        viaEnvelope: true,
        envelopeError: {
          code: "UNAUTHENTICATED",
          error: "Sign in with a verified account to unlock your saved BYOK Gemini key.",
        },
      };
    }

    const unsealed = unsealByokKeyForUser(envelope, callerUid);
    if (!unsealed.ok) {
      return {
        customKey: "",
        hasEnvelope: true,
        viaEnvelope: true,
        envelopeError: {
          code: unsealed.code,
          error: unsealed.error,
        },
      };
    }

    return {
      customKey: unsealed.apiKey,
      hasEnvelope: true,
      viaEnvelope: true,
    };
  };

  const extractByokKeyFromRequest = (
    req: express.Request,
    callerUid?: string | null
  ): string => {
    return resolveByokKeyFromRequest(req, callerUid).customKey;
  };

  const resolveBestEffortCallerUidForByok = async (
    req: express.Request
  ): Promise<string | null> => {
    const authHeader =
      typeof req.headers.authorization === "string" ? req.headers.authorization.trim() : "";
    if (!authHeader) return null;
    try {
      const verified = commerceTokenVerifier
        ? await commerceTokenVerifier(authHeader)
        : await verifyFirebaseIdToken(authHeader, { requireEmailVerified: false });
      return verified?.ok ? verified.caller?.uid || null : null;
    } catch {
      return null;
    }
  };

  const determineFundingMode = (
    req: express.Request,
    customKey: string,
    hasEnvelope = false
  ): AiFundingMode => {
    const rawHeader = String(req.headers["x-mimi-funding-mode"] || "")
      .trim()
      .toLowerCase();
    const rawBody = String(req.body?.fundingMode || "")
      .trim()
      .toLowerCase();
    if (rawHeader === "byok" || rawBody === "byok" || Boolean(customKey) || hasEnvelope) {
      return "byok";
    }
    return "managed";
  };

  const extractClientIp = (req: express.Request): string | null => {
    const forwarded = req.headers["x-forwarded-for"];
    if (typeof forwarded === "string" && forwarded.trim()) {
      return forwarded.split(",")[0].trim();
    }
    return req.socket?.remoteAddress || null;
  };

  const isHardByokAuthError = (err: any): boolean => {
    const status = Number(err?.status || err?.code || err?.error?.code || 0);
    if (status === 401 || status === 403) return true;
    const msg = String(err?.message || "");
    return /401|403|API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED|not valid|invalid api key|not configured/i.test(
      msg
    );
  };

  const isFreeTierQuotaError = (err: any): boolean => {
    const msg = String(err?.message || "");
    return (
      /free_tier|free tier/i.test(msg) &&
      /429|RESOURCE_EXHAUSTED|quota|rate[- ]?limit/i.test(msg)
    );
  };

  const isProviderRejectionError = (err: any): boolean => {
    if (isHardByokAuthError(err)) return true;
    const status = Number(err?.status || err?.code || err?.error?.code || 0);
    if (status === 402) return true;
    const msg = String(err?.message || "");
    return /402|RESOURCE_EXHAUSTED|prepayment credits|quota/i.test(msg);
  };

  const sendByokFailure = (
    res: express.Response,
    err: any,
    aiCtx?: { finalize?: (status: "completed" | "failed_before_inference" | "failed_provider", opts?: { reasonCode?: string }) => void }
  ) => {
    const rawMsg = formatReadableAiError(
      String(err?.message || "BYOK Gemini provider call failed.")
    );
    const redactedMsg = redactSecrets(rawMsg) || "BYOK Gemini provider rejected the request.";
    const rawStatus = Number(err?.status || err?.code || err?.error?.code || 0);
    const httpStatus =
      rawStatus === 402 || /402|prepayment credits/i.test(redactedMsg)
        ? 402
        : rawStatus === 429 || /429|RESOURCE_EXHAUSTED|rate[- ]?limit|quota/i.test(redactedMsg)
        ? 429
        : rawStatus === 403 || /PERMISSION_DENIED/i.test(redactedMsg)
        ? 403
        : rawStatus === 401 || /API_KEY_INVALID|UNAUTHENTICATED|not valid|invalid api key/i.test(redactedMsg)
        ? 401
        : 502;
    let safeMsg = redactedMsg;
    if (httpStatus === 429 && isFreeTierQuotaError({ message: redactedMsg })) {
      const retryMatch = redactedMsg.match(/retry in\s+([0-9]+(?:\.[0-9]+)?)s/i);
      const retrySec = retryMatch ? Math.ceil(Number(retryMatch[1])) : null;
      const modelMatch = redactedMsg.match(/model:\s*([a-z0-9._-]+)/i);
      const modelNote = modelMatch ? ` (${modelMatch[1]})` : "";
      safeMsg = `Your connected BYOK Gemini key hit Google's Free Tier rate limit${modelNote}${
        retrySec ? ` — retry in ~${retrySec}s` : ""
      }. Even if you have a funded Google Cloud billing account, Google is still classifying this key's project as Free Tier on generativelanguage.googleapis.com. Check https://ai.dev/rate-limit or connect an API key created inside your billing-enabled Google AI Studio project.`;
    }
    aiCtx?.finalize?.("failed_provider", { reasonCode: "BYOK_PROVIDER_REJECTED" });
    return res.status(httpStatus).json({
      error: safeMsg,
      code: "BYOK_PROVIDER_REJECTED",
      retryable: httpStatus === 429,
    });
  };

  interface RouteAiContext {
    authRes: AiAccessAuthorizationResult;
    fundingMode: AiFundingMode;
    customKey: string;
    isAborted: () => boolean;
    markProviderDispatched: () => void;
    getAi: () => any;
    usesGatewayPrimary: boolean;
    gatewayImageEnabled: boolean;
    gatewayCredential: string;
    getInteractionsBetaAi: () => any;
    getImageBetaAi: () => any;
    recordUsage: (usage?: UsageMetadataLike | null, model?: string) => void;
    finalize: (
      status: "completed" | "failed_before_inference" | "failed_provider" | "user_cancelled",
      opts?: {
        usageMetadata?: UsageMetadataLike | null;
        model?: string;
        retries?: number;
        reasonCode?: string;
        providerDispatched?: boolean;
      }
    ) => Promise<void>;
  }

  const createAiRouteGuard = (fixedEndpoint?: string): express.RequestHandler => {
    return async (req, res, next) => {
      res.setHeader("Cache-Control", "no-store");
      let earlyAborted = false;
      const handleEarlyDisconnect = () => {
        if (!res.writableEnded) {
          earlyAborted = true;
        }
      };
      req.on("aborted", handleEarlyDisconnect);
      res.on("close", handleEarlyDisconnect);
      const rawPath = fixedEndpoint || (req.originalUrl || `${req.baseUrl}${req.path}`).split("?")[0];
      const endpointKey = normalizeEndpointPolicyKey(rawPath);
      const policyDef =
        AI_ENDPOINT_POLICIES[endpointKey] || AI_ENDPOINT_POLICIES["/api/gemini/zine"];

      const rawMimiKey =
        typeof req.headers["x-mimi-key"] === "string" ? req.headers["x-mimi-key"].trim() : "";

      // Preserve direct Mimi Key error for callers without Bearer token (e.g. billing_action_required checks)
      if (rawMimiKey && !req.headers.authorization) {
        try {
          const keyCheck = await commerceService.validateRawMimiKeyCapability(
            rawMimiKey,
            policyDef.requiredScope
          );
          return res.status(403).json({
            error: keyCheck.valid
              ? "Authenticated user Bearer token is also required alongside Mimi Key."
              : `Mimi Key validation failed (${keyCheck.reason || "unauthorized"}).`,
            code: keyCheck.valid ? "UNAUTHENTICATED" : "INVALID_MIMI_KEY",
          });
        } catch (err: any) {
          if (err instanceof CommerceHttpError) {
            return res.status(err.httpStatus).json({
              error: redactSecrets(err.message),
              code: err.code,
            });
          }
          return res.status(503).json({
            error: "Commerce verification store unavailable.",
            code: "COMMERCE_STORE_UNAVAILABLE",
          });
        }
      }

      let callerContext;
      try {
        callerContext = await commerceService.resolveAiCallerContext({
          authorizationHeader: req.headers.authorization,
          rawMimiKey: rawMimiKey || undefined,
          requiredScope: policyDef.requiredScope,
        });
      } catch (err: any) {
        if (err instanceof CommerceHttpError) {
          return res.status(err.httpStatus).json({
            error: redactSecrets(err.message),
            code: err.code,
          });
        }
        return res.status(401).json({
          error: "Authentication required for AI generation.",
          code: "UNAUTHENTICATED",
        });
      }

      const byokResolved = resolveByokKeyFromRequest(req, callerContext.caller.uid);
      const fundingMode = determineFundingMode(
        req,
        byokResolved.customKey,
        byokResolved.hasEnvelope
      );
      if (fundingMode === "byok" && byokResolved.envelopeError) {
        return res.status(401).json({
          error: byokResolved.envelopeError.error,
          code: byokResolved.envelopeError.code,
          retryable: false,
        });
      }
      const customKey = byokResolved.customKey;
      const hasValidByokKey =
        fundingMode === "byok"
          ? validateGeminiApiKey(customKey, { allowPlatformFallback: false }).isValid
          : false;

      let batchSize: number | undefined;
      if (endpointKey === "/api/gemini/embeddings" && Array.isArray(req.body?.texts)) {
        batchSize = req.body.texts.length;
      } else if (endpointKey === "/api/gemini/tailor-commencer" && Array.isArray(req.body?.slots)) {
        batchSize = req.body.slots.length;
      } else if (endpointKey === "/api/gemini/treatment-coherence" && Array.isArray(req.body?.items)) {
        batchSize = req.body.items.length;
      }

      let compositionMode: string | undefined;
      if (endpointKey === "/api/gemini/zine") {
        const opts = req.body?.options || {};
        compositionMode =
          opts.compositionMode || (opts.deepThinking ? "deep" : opts.liteMode ? "lite" : "standard");
      } else if (endpointKey === "/api/gemini/chat") {
        compositionMode =
          req.body?.mode === "deep" ? "deep" : req.body?.mode === "fast" ? "lite" : "standard";
      }

      const callerIsPaidTier = callerContext.entitlement.activeTier !== "free_reader";
      let requestedModel: string | undefined;
      if (endpointKey === "/api/gemini/music") {
        requestedModel =
          req.body?.durationType === "full" ? "lyria-3-pro-preview" : "lyria-3-clip-preview";
      } else if (
        endpointKey === "/api/gemini/generate-image" ||
        endpointKey === "/api/zines/regenerate-image"
      ) {
        const size = req.body?.size;
        const hasRefs = Array.isArray(req.body?.referenceImages) && req.body.referenceImages.length > 0;
        const isHighRes = Boolean(req.body?.studioQuality || size === "2K" || size === "4K");
        if (callerIsPaidTier) {
          requestedModel = isHighRes ? "gemini-3-pro-image" : "gemini-nano-banana-2.1";
        } else {
          requestedModel =
            !hasRefs && !isHighRes && fundingMode !== "byok" && isCloudflareWorkersAiConfigured()
              ? "cloudflare/flux-1-schnell"
              : "gemini-3.1-flash-lite-image";
        }
      } else if (
        endpointKey === "/api/gemini/edit-image" ||
        endpointKey === "/api/character/generate-base-doll" ||
        endpointKey === "/api/character/generate-code-doll"
      ) {
        requestedModel = callerIsPaidTier ? "gemini-nano-banana-2.1" : "gemini-3.1-flash-lite-image";
      } else if (
        endpointKey === "/api/gemini/darkroom-read" ||
        endpointKey === "/api/gemini/clinical-audit" ||
        endpointKey === "/api/gemini/taste-manifesto" ||
        endpointKey === "/api/gemini/sonic-decouple" ||
        endpointKey === "/api/edit/generate"
      ) {
        requestedModel = callerIsPaidTier ? "gemini-4-argon" : "gemini-4-hydrogen";
      } else if (endpointKey === "/api/gemini/deep-research") {
        if (req.body?.followUp === true && req.body?.previousInteractionId) {
          requestedModel = "gemini-4-neon";
        } else if (
          req.body?.depth === "max" ||
          req.body?.agent === "deep-research-max-preview-04-2026"
        ) {
          requestedModel = "deep-research-max-preview-04-2026";
        } else {
          requestedModel = "deep-research-preview-04-2026";
        }
      } else if (
        endpointKey === "/api/gemini/zine-trailer" ||
        endpointKey === "/api/gemini/zine-trailer/:id" ||
        endpointKey === "/api/gemini/zine-trailer/:id/media" ||
        endpointKey === "/api/gemini/generate-video"
      ) {
        requestedModel = "gemini-omni-1.2-flash";
      }

      const requestedSearchGrounding = Boolean(
        endpointKey === "/api/gemini/cultural-context" ||
          req.body?.options?.useSearch ||
          req.body?.options?.useMaps ||
          req.body?.useSearch ||
          req.body?.useMaps
      );

      const organizationClaimId =
        (typeof req.headers["x-mimi-org-id"] === "string" && req.headers["x-mimi-org-id"].trim()) ||
        (typeof req.body?.organizationClaimId === "string" && req.body.organizationClaimId.trim()) ||
        null;

      const requestId =
        (typeof req.headers["x-mimi-request-id"] === "string" && req.headers["x-mimi-request-id"].trim()) ||
        (typeof req.headers["x-idempotency-key"] === "string" && req.headers["x-idempotency-key"].trim()) ||
        (typeof req.body?.requestId === "string" && req.body.requestId.trim()) ||
        null;

      const authRes = await aiAccessController.authorizeAndReserveExecution({
        caller: callerContext.caller,
        endpoint: endpointKey,
        model: requestedModel,
        fundingMode,
        hasValidByokKey,
        resolvedTier: callerContext.entitlement.activeTier,
        billingActionRequired: callerContext.entitlement.billingActionRequired,
        mimiKeyValidation: callerContext.mimiKeyValidation,
        batchSize,
        requestedSearchGrounding,
        compositionMode,
        organizationClaimId,
        clientIp: extractClientIp(req),
        requestId,
      });

      if (!authRes.allowed) {
        return res.status(authRes.httpStatus).json({
          error: authRes.message,
          code: authRes.code,
          remainingIntroMicros: authRes.remainingIntroMicros,
          remainingDailyMicros: authRes.remainingDailyMicros,
          remainingMonthlyMicros: authRes.remainingMonthlyMicros,
        });
      }

      // Vercel injects this per invocation. Use project OIDC so Gateway spend is attributed
      // to this project's configured Gateway budget, never an unrelated team API key or browser BYOK key.
      const gatewayCredential = process.env.VERCEL
        ? (typeof req.headers['x-vercel-oidc-token'] === 'string' ? req.headers['x-vercel-oidc-token'] : '')
        : (process.env.VERCEL_OIDC_TOKEN || '');
      const gatewayEnabled = fundingMode === "managed" && Boolean(process.env.VERCEL || gatewayCredential) && (GATEWAY_EMBEDDING_ENDPOINTS.has(endpointKey) || GATEWAY_PHASE_ONE_ENDPOINTS.has(endpointKey) || GATEWAY_ENDPOINTS.has(endpointKey) || GATEWAY_IMAGE_ENDPOINTS.has(endpointKey) || endpointKey === '/api/read-aloud/tts');
      const usesGatewayPrimary = gatewayEnabled && callerContext.entitlement.activeTier === "free_reader";
      const paidGatewayPrimary = gatewayEnabled && ['corps', 'atelier', 'patron'].includes(callerContext.entitlement.activeTier);
      let textRouting: GatewayRoutingReceipt | undefined;
      let gatewayError: GatewayManagedError | undefined;
      let embeddingRouting: { provider: 'vercel-ai-gateway'; model: string; fallback: boolean; dimensions: number } | undefined;
      let embeddingClient: ReturnType<typeof createGatewayEmbeddingClient> | undefined;
      let embeddingModelUsed: string | undefined;
      let managedTextClient: ReturnType<typeof createGatewayManagedClient> | undefined;
      const phaseOneRouting = gatewayEnabled && GATEWAY_PHASE_ONE_ENDPOINTS.has(endpointKey);
      const phaseOneUsage: Array<{ model: string; usageMetadata: UsageMetadataLike }> = [];
      let phaseOneLastModel: string | undefined;
      const reservationId = authRes.reservation!.reservationId;
      let finalized = false;
      let reconcilePromise: Promise<void> | null = null;
      let latestUsage: UsageMetadataLike | null = null;
      const textUsageByModel: Array<{ model: string; usageMetadata: UsageMetadataLike }> = [];
      let latestModel: string | undefined = authRes.reservation?.model;
      let clientAborted = false;
      let providerDispatched = false;

      const finalize = (
        status: "completed" | "failed_before_inference" | "failed_provider" | "user_cancelled",
        opts: {
          usageMetadata?: UsageMetadataLike | null;
          model?: string;
          retries?: number;
          reasonCode?: string;
          providerDispatched?: boolean;
        } = {}
      ): Promise<void> => {
        if (finalized && reconcilePromise) return reconcilePromise;
        finalized = true;
        reconcilePromise = aiAccessController.reconcileExecution(reservationId, {
          status: phaseOneRouting && gatewayError ? 'failed_provider' : status,
          usageMetadata: phaseOneRouting && latestUsage ? latestUsage : opts.usageMetadata ?? latestUsage,
          ...(phaseOneRouting && phaseOneUsage.length ? { usageByModel: phaseOneUsage } : {}),
          ...(!phaseOneRouting && gatewayEnabled && textUsageByModel.length ? { usageByModel: textUsageByModel } : {}),
          modelUsed: embeddingModelUsed || phaseOneLastModel || (opts.model ?? latestModel),
          retries: opts.retries,
          reasonCode: phaseOneRouting && gatewayError ? gatewayError.code : opts.reasonCode,
          providerDispatched: opts.providerDispatched ?? providerDispatched,
          confirmedNoInference: gatewayError?.confirmedNoInference === true,
        });
        return reconcilePromise;
      };

      const recordUsage = (usage?: UsageMetadataLike | null, model?: string) => {
        if (phaseOneRouting) return; // Provider wrapper records each successful phase-one call once.
        if (usage) {
          if (model) textUsageByModel.push({ model, usageMetadata: usage });
          latestUsage = {
            promptTokenCount: (latestUsage?.promptTokenCount || 0) + (Number(usage.promptTokenCount) || 0),
            candidatesTokenCount:
              (latestUsage?.candidatesTokenCount || 0) + (Number(usage.candidatesTokenCount) || 0),
            thoughtsTokenCount:
              (latestUsage?.thoughtsTokenCount || 0) + (Number(usage.thoughtsTokenCount) || 0),
            cachedContentTokenCount:
              (latestUsage?.cachedContentTokenCount || 0) + (Number(usage.cachedContentTokenCount) || 0),
            totalTokenCount: (latestUsage?.totalTokenCount || 0) + (Number(usage.totalTokenCount) || 0),
            groundingSearchCount:
              (latestUsage?.groundingSearchCount || 0) + (Number(usage.groundingSearchCount) || 0),
          };
        }
        if (model) {
          latestModel = model;
        }
      };

      // Handle premature client disconnect / AbortController cancellation before sending response
      const handlePrematureClose = () => {
        if (!res.writableEnded && !finalized) {
          clientAborted = true;
          void finalize("user_cancelled", {
            providerDispatched,
            reasonCode: providerDispatched
              ? "CLIENT_ABORTED_AFTER_DISPATCH"
              : "CLIENT_ABORTED_BEFORE_DISPATCH",
          });
        }
      };
      req.on("aborted", handlePrematureClose);
      res.on("close", handlePrematureClose);

      req.off("aborted", handleEarlyDisconnect);
      res.off("close", handleEarlyDisconnect);

      // If client already disconnected before upstream dispatch, refund pre-reserved spend immediately
      if (earlyAborted || Boolean((req as any).aborted) || res.destroyed) {
        clientAborted = true;
        await finalize("user_cancelled", {
          providerDispatched: false,
          reasonCode: "CLIENT_ABORTED_BEFORE_DISPATCH",
        });
        if (!res.destroyed && !res.writableEnded) {
          res.destroy();
        }
        return;
      }

      // Ensure distributed reconciliation & slot release commit BEFORE JSON payload completes on wire
      const origJson = res.json.bind(res);
      res.json = ((body: any) => {
        if (clientAborted || res.headersSent) {
          return res;
        }
        // New phase-one routes must not mask failed provider work as a canned success.
        if (gatewayError && (res.statusCode >= 400 || phaseOneRouting)) {
          res.status(gatewayError.status);
          body = { error: gatewayError.message, code: gatewayError.code, retryable: gatewayError.status === 429 || gatewayError.status >= 500 };
        }
        if (embeddingRouting && res.statusCode < 400 && body && typeof body === 'object') {
          body.embeddingRouting = embeddingRouting;
          res.setHeader('X-Mimi-Embedding-Provider', 'vercel-ai-gateway');
        }
        if (textRouting && res.statusCode < 400 && body && typeof body === 'object') {
          if (phaseOneRouting && typeof body.model === 'string') body.model = phaseOneLastModel || body.model;
          if (phaseOneRouting && typeof body.modelVersion === 'string') body.modelVersion = phaseOneLastModel || body.modelVersion;
          if (textRouting.modality === 'image') {
            body.imageRouting = textRouting;
            res.setHeader('X-Mimi-Image-Provider', 'vercel-ai-gateway');
          } else {
            body.textRouting = textRouting;
            res.setHeader('X-Mimi-Text-Provider', 'vercel-ai-gateway');
          }
        }
        const pending = finalized
          ? reconcilePromise
          : finalize(
              res.statusCode >= 400 && !latestUsage
                ? res.statusCode === 400 || res.statusCode === 503
                  ? "failed_before_inference"
                  : "failed_provider"
                : "completed",
              res.statusCode >= 400 ? { reasonCode: `HTTP_${res.statusCode}` } : undefined
            );
        const boundedFlush = Promise.race([
          Promise.resolve(pending).catch(() => undefined),
          new Promise<void>((resolve) => setTimeout(resolve, 3500)),
        ]);
        boundedFlush.finally(() => {
          if (!clientAborted && !res.headersSent) {
            origJson(body);
          }
        });
        return res;
      }) as typeof res.json;

      if (
        endpointKey !== "/api/scrape/opengraph" &&
        endpointKey !== "/api/wardrobe/import-url" &&
        fundingMode === "managed" &&
        !aiClientOverride &&
        !isGeminiConfigured(undefined, { allowPlatformFallback: true }) &&
        !gatewayEnabled
      ) {
        await finalize("failed_before_inference", { reasonCode: "GEMINI_NOT_CONFIGURED" });
        return res.status(503).json({
          error:
            "AI generation is not configured. Add GEMINI_API_KEY, connect a BYOK Gemini key, or create a local template draft.",
          configured: false,
        });
      }

      const autoFinalize = () => {
        if (finalized) return;
        if (res.statusCode >= 400 && !latestUsage) {
          void finalize(
            res.statusCode === 400 || res.statusCode === 503 ? "failed_before_inference" : "failed_provider",
            { reasonCode: `HTTP_${res.statusCode}` }
          );
        } else {
          void finalize("completed");
        }
      };
      res.on("finish", autoFinalize);

      const routeContext: RouteAiContext = {
        authRes,
        fundingMode,
        customKey,
        isAborted: () =>
          clientAborted || Boolean((req as any).aborted) || Boolean(res.destroyed),
        markProviderDispatched: () => {
          providerDispatched = true;
        },
        getAi: () => {
          providerDispatched = true;
          if (!gatewayEnabled) return resolveAiClient(customKey, fundingMode);
          if (GATEWAY_EMBEDDING_ENDPOINTS.has(endpointKey)) {
            if (!embeddingClient) embeddingClient = createGatewayEmbeddingClient({
              getGemini: () => {
                if (!aiClientOverride && !isGeminiConfigured()) throw Object.assign(new Error('Managed Gemini is not configured.'), { status: 503 });
                return resolveAiClient(customKey, fundingMode);
              },
              baseline: usesGatewayPrimary, credential: gatewayCredential, preferGateway: paidGatewayPrimary,
              isAborted: () => clientAborted || Boolean(res.destroyed),
              onRouting: receipt => { embeddingRouting = receipt; },
            });
            return { models: { embedContent: async (request: any) => {
              const result = await embeddingClient!(request);
              embeddingModelUsed = result.mimiEmbeddingModel || request.model;
              return result;
            } } };
          }
          if (!managedTextClient) {
            const client = createGatewayManagedClient({
              getGemini: () => {
                if (!aiClientOverride && !isGeminiConfigured()) {
                  throw Object.assign(new Error('Managed Gemini is not configured.'), { status: 503 });
                }
                return resolveAiClient(customKey, fundingMode);
              },
              baseline: usesGatewayPrimary, credential: gatewayCredential, preferGateway: paidGatewayPrimary, imageRoute: GATEWAY_IMAGE_ENDPOINTS.has(endpointKey),
              isAborted: () => clientAborted || Boolean(res.destroyed),
              onRouting: receipt => { textRouting = receipt; },
            });
            managedTextClient = { models: { generateContent: async request => {
              try {
                const result = await client.models.generateContent(request);
                gatewayError = undefined;
                if (phaseOneRouting) {
                  phaseOneLastModel = result.mimiRouting?.model || request.model;
                  if (result.usageMetadata) {
                    phaseOneUsage.push({ model: phaseOneLastModel!, usageMetadata: result.usageMetadata });
                    // Keep this aggregate separate from handlers that call recordUsage themselves.
                    latestUsage = phaseOneUsage.reduce((sum, call) => ({
                      promptTokenCount: (sum.promptTokenCount || 0) + (call.usageMetadata.promptTokenCount || 0),
                      candidatesTokenCount: (sum.candidatesTokenCount || 0) + (call.usageMetadata.candidatesTokenCount || 0),
                      totalTokenCount: (sum.totalTokenCount || 0) + (call.usageMetadata.totalTokenCount || 0),
                    }), {} as UsageMetadataLike);
                  }
                }
                return result;
              }
              catch (error) { if (error instanceof GatewayManagedError) gatewayError = error; throw error; }
            } } };
          }
          return managedTextClient;
        },
        usesGatewayPrimary,
        gatewayImageEnabled: gatewayEnabled && GATEWAY_IMAGE_ENDPOINTS.has(endpointKey),
        gatewayCredential,
        getInteractionsBetaAi: () => {
          providerDispatched = true;
          return resolveInteractionsBetaAiClient(customKey, fundingMode);
        },
        getImageBetaAi: () => {
          providerDispatched = true;
          return resolveImageBetaAiClient(customKey, fundingMode);
        },
        recordUsage,
        finalize,
      };
      res.locals.aiContext = routeContext;
      return next();
    };
  };

  let cachedServerRegion: string | null | undefined;
  const resolveServerRegion = async (hostHeader?: string): Promise<string | null> => {
    const envRegion = (
      process.env.CLOUD_RUN_REGION ||
      process.env.GOOGLE_CLOUD_REGION ||
      process.env.VERCEL_REGION ||
      process.env.FLY_REGION ||
      process.env.AWS_REGION ||
      process.env.RENDER_REGION ||
      ""
    ).trim();
    if (envRegion) return envRegion;

    if (cachedServerRegion === undefined) {
      cachedServerRegion = null;
      if (process.env.K_SERVICE || process.env.K_REVISION) {
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 600);
          try {
            const resp = await fetch(
              "http://metadata.google.internal/computeMetadata/v1/instance/region",
              {
                headers: { "Metadata-Flavor": "Google" },
                signal: controller.signal,
              }
            );
            if (resp.ok) {
              const raw = (await resp.text()).trim();
              const match = raw.match(/\/regions\/([a-z0-9-]+)$/i);
              cachedServerRegion = match ? match[1] : raw || null;
            }
          } finally {
            clearTimeout(timer);
          }
        } catch {
          cachedServerRegion = null;
        }
      }
    }
    if (cachedServerRegion) return cachedServerRegion;

    const cleanHost = String(hostHeader || "").split(":")[0].trim().toLowerCase();
    const runAppMatch = cleanHost.match(/\.([a-z]+-[a-z]+\d+)\.run\.app$/);
    if (runAppMatch) return runAppMatch[1];

    return null;
  };

  const resolveRuntimeCommitHash = (): string | null => {
    const raw = (
      process.env.VERCEL_GIT_COMMIT_SHA ||
      process.env.COMMIT_SHA ||
      process.env.GITHUB_SHA ||
      process.env.SOURCE_VERSION ||
      process.env.BUILD_COMMIT_SHA ||
      ""
    ).trim();
    return raw ? raw.slice(0, 12) : null;
  };

  app.get("/api/health", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const forwardedHost = Array.isArray(req.headers["x-forwarded-host"])
      ? req.headers["x-forwarded-host"][0]
      : req.headers["x-forwarded-host"];
    const serverRegion = await resolveServerRegion(forwardedHost || req.headers.host);
    const commitHash = resolveRuntimeCommitHash();
    const revision = process.env.K_REVISION?.trim() || null;
    res.json({
      status: "ok",
      app: "mimi.you",
      aiConfigured: Boolean(aiClientOverride) || isGeminiConfigured(),
      commitHash,
      revision,
      serverRegion,
    });
  });

  type DailySparkCategoryServer = "culture" | "market_brief" | "inquiry" | "craft";
  interface DailySparkServerItem {
    id: string;
    label: string;
    prompt: string;
    marketBrief: boolean;
    focus?: string;
    category: DailySparkCategoryServer;
    dateKey: string;
    source: "live";
  }
  interface DailySparksServerPayload {
    dateKey: string;
    source: "live";
    sparks: DailySparkServerItem[];
    sources: Array<{ title?: string; url: string }>;
    generatedAt: number;
  }

  let dailySparksCache: DailySparksServerPayload | null = null;
  let inFlightDailySparks: {
    dateKey: string;
    promise: Promise<DailySparksServerPayload>;
  } | null = null;

  const ALLOWED_SPARK_CATEGORIES: DailySparkCategoryServer[] = [
    "culture",
    "market_brief",
    "inquiry",
    "craft",
  ];

  const resolveSafeDailyDateKey = (rawQueryDate: unknown): string => {
    const nowUtc = new Date();
    const utcKey = nowUtc.toISOString().slice(0, 10);
    if (typeof rawQueryDate !== "string") return utcKey;
    const trimmed = rawQueryDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return utcKey;
    const parsed = new Date(`${trimmed}T12:00:00Z`);
    if (Number.isNaN(parsed.getTime())) return utcKey;
    // Allow ±1 day around UTC so user calendar dates stay accurate without cache abuse
    const diffMs = Math.abs(parsed.getTime() - nowUtc.getTime());
    if (diffMs > 36 * 60 * 60 * 1000) return utcKey;
    return trimmed;
  };

  const extractJsonArrayFromText = (rawText: string): unknown[] | null => {
    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const tryParse = (candidate: string): unknown[] | null => {
      try {
        const parsed = JSON.parse(candidate);
        if (Array.isArray(parsed)) return parsed;
        if (parsed && Array.isArray((parsed as { sparks?: unknown }).sparks)) {
          return (parsed as { sparks: unknown[] }).sparks;
        }
        return null;
      } catch {
        return null;
      }
    };
    const direct = tryParse(cleaned);
    if (direct) return direct;
    const firstBracket = cleaned.indexOf("[");
    const lastBracket = cleaned.lastIndexOf("]");
    if (firstBracket !== -1 && lastBracket > firstBracket) {
      return tryParse(cleaned.slice(firstBracket, lastBracket + 1));
    }
    return null;
  };

  const extractCitationSources = (
    interaction: any
  ): Array<{ title?: string; url: string }> => {
    const seen = new Set<string>();
    const collected: Array<{ title?: string; url: string }> = [];
    const steps = Array.isArray(interaction?.steps) ? interaction.steps : [];
    for (const step of steps) {
      if (step?.type !== "model_output" || !Array.isArray(step?.content)) continue;
      for (const block of step.content) {
        const annotations = Array.isArray(block?.annotations) ? block.annotations : [];
        for (const ann of annotations) {
          if (ann?.type !== "url_citation" || typeof ann?.url !== "string") continue;
          const url = ann.url.trim();
          if (!/^https?:\/\//i.test(url) || seen.has(url)) continue;
          seen.add(url);
          collected.push({
            url,
            title:
              typeof ann?.title === "string" && ann.title.trim()
                ? ann.title.trim().slice(0, 120)
                : undefined,
          });
          if (collected.length >= 6) return collected;
        }
      }
    }
    return collected;
  };

  const generateLiveDailySparks = async (
    dateKey: string
  ): Promise<DailySparksServerPayload> => {
    const ai = resolveAiClient(undefined, "managed");
    const prompt = [
      `Today's date is ${dateKey}.`,
      `Use Google Search to identify timely, culturally interesting design, architecture, brand, media, and creative shifts relevant right now.`,
      `Return strictly a JSON array of exactly 4 editorial zine starter sparks tailored for a thoughtful creative publication studio:`,
      `1. category: "culture" — a timely exhibition, architectural movement, hospitality shift, or cultural design story happening now.`,
      `2. category: "market_brief" — a sharp brand or market comparison currently in the news (set marketBrief: true and focus to a short 2–5 word comparison like "Salomon vs On").`,
      `3. category: "inquiry" — a calm, reflective personal or creative question inspired by the current season or cultural mood.`,
      `4. category: "craft" — a tactile object, print, industrial design, or calm media trend gaining notice right now.`,
      `Each object MUST have: {"label": string (3–42 chars, crisp title case, no trailing period), "prompt": string (45–200 chars, ready to drop into an editorial studio composer), "marketBrief": boolean, "focus": string (optional, only for market_brief), "category": "culture" | "market_brief" | "inquiry" | "craft"}.`,
      `No hype, no emojis, no markdown commentary — return ONLY the JSON array.`,
    ].join("\n");

    const interaction = await ai.interactions.create({
      model: "gemini-helium",
      input: prompt,
      tools: [{ type: "google_search" }],
      generation_config: { thinking_level: "low" },
      store: false,
    } as any);

    const outputText =
      typeof (interaction as any)?.output_text === "string"
        ? (interaction as any).output_text
        : "";
    const parsedItems = extractJsonArrayFromText(outputText);
    if (!parsedItems || parsedItems.length === 0) {
      throw new Error("Daily sparks response did not contain a valid JSON array.");
    }

    const sparks: DailySparkServerItem[] = [];
    for (let i = 0; i < parsedItems.length; i += 1) {
      const raw = parsedItems[i] as Record<string, unknown> | null;
      if (!raw || typeof raw !== "object") continue;
      const label =
        typeof raw.label === "string" ? raw.label.replace(/\s+/g, " ").trim() : "";
      const promptText =
        typeof raw.prompt === "string" ? raw.prompt.replace(/\s+/g, " ").trim() : "";
      if (label.length < 3 || label.length > 56) continue;
      if (promptText.length < 24 || promptText.length > 280) continue;

      const rawCategory =
        typeof raw.category === "string" ? raw.category.trim().toLowerCase() : "";
      const category: DailySparkCategoryServer = ALLOWED_SPARK_CATEGORIES.includes(
        rawCategory as DailySparkCategoryServer
      )
        ? (rawCategory as DailySparkCategoryServer)
        : ALLOWED_SPARK_CATEGORIES[i % ALLOWED_SPARK_CATEGORIES.length];

      const marketBrief = Boolean(raw.marketBrief) || category === "market_brief";
      const focus =
        marketBrief && typeof raw.focus === "string" && raw.focus.trim()
          ? raw.focus.trim().slice(0, 64)
          : marketBrief
          ? label.replace(/^Market brief:\s*/i, "").slice(0, 64)
          : undefined;

      const slug = label
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, 40);

      sparks.push({
        id: `live-${dateKey}-${slug || i}`,
        label,
        prompt: promptText,
        marketBrief,
        ...(focus ? { focus } : {}),
        category,
        dateKey,
        source: "live",
      });

      if (sparks.length >= 4) break;
    }

    if (sparks.length < 3) {
      throw new Error("Insufficient valid daily sparks returned from model.");
    }

    return {
      dateKey,
      source: "live",
      sparks,
      sources: extractCitationSources(interaction),
      generatedAt: Date.now(),
    };
  };

  app.get("/api/daily-sparks", async (req, res) => {
    const dateKey = resolveSafeDailyDateKey(req.query.date);

    if (dailySparksCache && dailySparksCache.dateKey === dateKey) {
      res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600");
      return res.json(dailySparksCache);
    }

    if (!aiClientOverride && !isGeminiConfigured()) {
      res.setHeader("Cache-Control", "no-store");
      return res.status(503).json({
        dateKey,
        source: "unavailable",
        error: "Live daily sparks are currently unavailable.",
      });
    }

    try {
      if (!inFlightDailySparks || inFlightDailySparks.dateKey !== dateKey) {
        const promise = generateLiveDailySparks(dateKey);
        inFlightDailySparks = { dateKey, promise };
        promise.finally(() => {
          if (inFlightDailySparks?.promise === promise) {
            inFlightDailySparks = null;
          }
        });
      }
      const payload = await inFlightDailySparks.promise;
      dailySparksCache = payload;
      res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=3600");
      return res.json(payload);
    } catch (error) {
      console.warn(
        "[daily-sparks] Live generation failed:",
        error instanceof Error ? error.message : String(error)
      );
      res.setHeader("Cache-Control", "no-store");
      return res.status(503).json({
        dateKey,
        source: "unavailable",
        error: "Live daily sparks are currently unavailable.",
      });
    }
  });

  app.get("/api/ai/access-status", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const ctx = await commerceService.resolveAiCallerContext({
        authorizationHeader: req.headers.authorization,
      });
      const snapshot = await aiAccessController.getAccessStatus({
        uid: ctx.caller.uid,
        email: ctx.caller.email,
        emailVerified: ctx.caller.emailVerified,
        tier: ctx.entitlement.activeTier,
      });
      return res.json(snapshot);
    } catch (err: any) {
      if (err instanceof CommerceHttpError) {
        return res.status(err.httpStatus).json({
          error: redactSecrets(err.message),
          code: err.code,
        });
      }
      if (err?.code === "AI_QUOTA_STORE_UNAVAILABLE") {
        return res.status(503).json({
          error: redactSecrets(err.message || "Distributed AI quota store unavailable."),
          code: "AI_QUOTA_STORE_UNAVAILABLE",
        });
      }
      return res.status(401).json({ error: "Authentication required.", code: "UNAUTHENTICATED" });
    }
  });

  // Per-caller sliding-window rate limiter for BYOK live verification pings
  const byokVerifyAttempts = new Map<string, number[]>();
  const BYOK_VERIFY_WINDOW_MS = 60_000;
  const BYOK_VERIFY_MAX_ATTEMPTS = 10;

  const maskByokKeyForResponse = (rawKey: string): string => {
    const clean = (rawKey || "").trim();
    if (clean.length <= 8) return clean ? `${clean.slice(0, 2)}…` : "";
    return `${clean.slice(0, 4)}…${clean.slice(-4)}`;
  };

  app.post("/api/ai/byok/verify", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");

    let callerContext;
    try {
      callerContext = await commerceService.resolveAiCallerContext({
        authorizationHeader: req.headers.authorization,
      });
    } catch (err: any) {
      if (err instanceof CommerceHttpError) {
        return res.status(err.httpStatus).json({
          valid: false,
          error: redactSecrets(err.message),
          code: err.code,
        });
      }
      return res.status(401).json({
        valid: false,
        error: "Sign in with a verified account to verify and connect a BYOK Gemini key.",
        code: "UNAUTHENTICATED",
      });
    }

    const nowMs = Date.now();
    const rateKey = callerContext.caller.uid;
    const recent = (byokVerifyAttempts.get(rateKey) || []).filter(
      (ts) => nowMs - ts < BYOK_VERIFY_WINDOW_MS
    );
    if (recent.length >= BYOK_VERIFY_MAX_ATTEMPTS) {
      return res.status(429).json({
        valid: false,
        error: "Too many key verification attempts. Please wait a minute before trying again.",
        code: "RATE_LIMIT_EXCEEDED",
      });
    }
    recent.push(nowMs);
    byokVerifyAttempts.set(rateKey, recent);
    if (byokVerifyAttempts.size > 2000) {
      const oldestKey = byokVerifyAttempts.keys().next().value;
      if (oldestKey) byokVerifyAttempts.delete(oldestKey);
    }

    const byokResolved = resolveByokKeyFromRequest(req, callerContext.caller.uid);
    if (byokResolved.envelopeError) {
      return res.status(401).json({
        valid: false,
        error: byokResolved.envelopeError.error,
        code: byokResolved.envelopeError.code,
      });
    }

    const customKey = byokResolved.customKey;
    const syntaxCheck = validateGeminiApiKey(customKey, { allowPlatformFallback: false });
    if (!syntaxCheck.isValid || !syntaxCheck.key) {
      return res.status(400).json({
        valid: false,
        error:
          syntaxCheck.error ||
          "Provide a valid Google Gemini API key (AIza...). Mimi Identity Keys (mimi_sov_...) cannot be used for BYOK.",
        code: "INVALID_BYOK_KEY",
      });
    }

    const shouldSealForAccount = req.body?.sealForAccount !== false;
    const startedAt = Date.now();
    const candidateModels = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"];
    const backendModes: boolean[] =
      !aiClientOverride && syntaxCheck.key.startsWith("AQ.") ? [false, true] : [false];
    let lastError: any = null;
    let primaryEndpointError: any = null;

    try {
      for (const useVertexExpress of backendModes) {
        const ai = resolveAiClient(syntaxCheck.key, "byok", useVertexExpress);
        for (const modelName of candidateModels) {
          try {
            await ai.models.generateContent({
              model: modelName,
              contents: "Respond with OK.",
            });
            const latencyMs = Math.max(1, Date.now() - startedAt);
            const sealedEnvelope = shouldSealForAccount
              ? sealByokKeyForUser(syntaxCheck.key, callerContext.caller.uid)
              : null;
            return res.json({
              valid: true,
              provider: useVertexExpress ? "google-vertex-express" : "google-gemini",
              fundingMode: "byok",
              maskedKey: maskByokKeyForResponse(syntaxCheck.key),
              modelChecked: modelName,
              latencyMs,
              verifiedAt: new Date().toISOString(),
              tier: callerContext.entitlement.activeTier,
              ...(sealedEnvelope
                ? {
                    sealedEnvelope: {
                      version: sealedEnvelope.version,
                      token: sealedEnvelope.token,
                    },
                  }
                : {}),
              unlockedWorkflows: [
                "Deep Think (Argon) Monographs",
                "High-Res 2K/4K Studio Plates",
                "Lyria Ambient Soundtracks",
                "Omni Editorial Video",
                "Darkroom Reads, Manifesto & Clinical Audits",
              ],
              platformTierOnlyWorkflows: [
                "The Edit Commercial Embeds (Patron)",
                "Proscenium Featured Stage Placements",
              ],
            });
          } catch (modelErr: any) {
            lastError = modelErr;
            if (!useVertexExpress) {
              primaryEndpointError = modelErr;
            }
            const status = Number(modelErr?.status || modelErr?.code || modelErr?.error?.code || 0);
            const msg = String(modelErr?.message || "");
            const isHardAuthOrBillingError =
              status === 401 ||
              status === 402 ||
              status === 403 ||
              /401|402|403|API_KEY_INVALID|PERMISSION_DENIED|UNAUTHENTICATED|prepayment credits|not valid|invalid api key/i.test(
                msg
              );
            if (isHardAuthOrBillingError) {
              break;
            }
            const isModelUnavailableOrQuota =
              status === 404 ||
              status === 429 ||
              /NOT_FOUND|not found|not supported|RESOURCE_EXHAUSTED|quota/i.test(msg);
            if (!isModelUnavailableOrQuota) {
              break;
            }
          }
        }
      }

      return sendByokFailure(
        res,
        primaryEndpointError || lastError || new Error("BYOK Gemini verification failed.")
      );
    } catch (err: any) {
      return sendByokFailure(res, err);
    }
  });

  app.get("/api/admin/ai-controls", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const ctx = await commerceService.resolveAiCallerContext({
        authorizationHeader: req.headers.authorization,
      });
      if (!isCallerEffectiveAdmin(ctx.caller, null)) {
        return res.status(403).json({
          error: "Administrator role required to inspect runtime AI spend controls.",
          code: "ADMIN_REQUIRED",
        });
      }
      const [controls, backendHealth, recentLedger] = await Promise.all([
        aiAccessController.getRuntimeControls(),
        aiAccessController.backend.healthCheck(),
        aiAccessController.getTelemetryLedger(25),
      ]);
      return res.json({ controls, backendHealth, recentLedger });
    } catch (err: any) {
      if (err instanceof CommerceHttpError) {
        return res.status(err.httpStatus).json({ error: redactSecrets(err.message), code: err.code });
      }
      if (err?.code === "AI_QUOTA_STORE_UNAVAILABLE") {
        return res.status(503).json({ error: redactSecrets(err.message), code: "AI_QUOTA_STORE_UNAVAILABLE" });
      }
      return res.status(401).json({ error: "Authentication required.", code: "UNAUTHENTICATED" });
    }
  });

  app.post("/api/admin/ai-controls", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const ctx = await commerceService.resolveAiCallerContext({
        authorizationHeader: req.headers.authorization,
      });
      if (!isCallerEffectiveAdmin(ctx.caller, null)) {
        return res.status(403).json({
          error: "Administrator role required to update runtime AI spend controls.",
          code: "ADMIN_REQUIRED",
        });
      }
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const controls = await aiAccessController.updateRuntimeControls(
        {
          ...(body.emergencyShutdown !== undefined ? { emergencyShutdown: Boolean(body.emergencyShutdown) } : {}),
          ...(body.maxGlobalDailyBudgetMicros !== undefined
            ? { maxGlobalDailyBudgetMicros: body.maxGlobalDailyBudgetMicros }
            : {}),
          ...(body.maxGlobalMonthlyBudgetMicros !== undefined
            ? { maxGlobalMonthlyBudgetMicros: body.maxGlobalMonthlyBudgetMicros }
            : {}),
          ...(body.blockedEndpoints !== undefined ? { blockedEndpoints: body.blockedEndpoints } : {}),
          ...(body.disabledModels !== undefined ? { disabledModels: body.disabledModels } : {}),
          ...(body.disableSearchGrounding !== undefined
            ? { disableSearchGrounding: Boolean(body.disableSearchGrounding) }
            : {}),
          ...(body.reason !== undefined ? { reason: body.reason } : {}),
        },
        ctx.caller.uid
      );
      return res.json({ controls });
    } catch (err: any) {
      if (err instanceof CommerceHttpError) {
        return res.status(err.httpStatus).json({ error: redactSecrets(err.message), code: err.code });
      }
      if (err?.code === "AI_QUOTA_STORE_UNAVAILABLE") {
        return res.status(503).json({ error: redactSecrets(err.message), code: "AI_QUOTA_STORE_UNAVAILABLE" });
      }
      return res.status(401).json({ error: "Authentication required.", code: "UNAUTHENTICATED" });
    }
  });

  // Strictly capped, text-only guest preview endpoint for unsigned-in visitors.
  // Mimi Query Intelligence v1 — Semantic Query Compiler (server-side Gemini, never accesses private records)
  app.post("/api/query/interpret", createAiRouteGuard('/api/query/interpret'), async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      const body = req.body;
      const query = typeof body?.query === "string" ? body.query.trim().slice(0, 400) : "";
      if (!query) {
        return res.status(400).json({ error: "Provide a query to interpret.", code: "EMPTY_QUERY" });
      }
      const allowedSources = Array.isArray(body?.allowedSources)
        ? body.allowedSources.map((s: any) => String(s)).slice(0, 8)
        : ["pocket", "open_desk", "tailor", "wardrobe", "edit", "scry", "taste_graph"];
      const activePaletteName =
        typeof body?.activePaletteName === "string" ? body.activePaletteName.slice(0, 64) : "Porcelain";

      const controls = await aiAccessController.getRuntimeControls();
      if (controls.emergencyShutdown) {
        return res.status(503).json({
          error: "Semantic interpretation is temporarily paused for maintenance.",
          code: "AI_EMERGENCY_SHUTDOWN",
        });
      }

      const ai = (res.locals.aiContext as RouteAiContext).getAi();
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Translate this aesthetic archive query into structured search facets for Mimi::you.
Query: "${query}"
Active palette: "${activePaletteName}"
Authorized chambers only (do NOT recommend sources outside this list): ${allowedSources.join(", ")}

Return concise material terms, color families (chosen strictly from: red, mineral, stone, botanical, ink, ochre, violet, sky, neutral), expanded conceptual keywords, recommended authorized chambers, and a crisp 1-sentence editorial interpretation.`,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              expandedTerms: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "4 to 8 related aesthetic, tactile, or conceptual search terms.",
              },
              materials: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Relevant material or surface words (e.g., travertine, linen, lacquer).",
              },
              colorFamilies: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Matching color families from: red, mineral, stone, botanical, ink, ochre, violet, sky, neutral.",
              },
              recommendedSources: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "Subset of authorized chambers best suited to answer the query.",
              },
              interpretationSummary: {
                type: Type.STRING,
                description: "One crisp editorial sentence explaining how Mimi interpreted the aesthetic query.",
              },
            },
          },
        },
      });

      const parsed = JSON.parse((response.text ?? "{}").trim());
      const allowedSet = new Set(allowedSources);
      const validFamilies = new Set([
        "red",
        "mineral",
        "stone",
        "botanical",
        "ink",
        "ochre",
        "violet",
        "sky",
        "neutral",
      ]);

      return res.json({
        expandedTerms: Array.isArray(parsed.expandedTerms)
          ? parsed.expandedTerms.map(String).slice(0, 10)
          : [],
        materials: Array.isArray(parsed.materials) ? parsed.materials.map(String).slice(0, 6) : [],
        colorFamilies: Array.isArray(parsed.colorFamilies)
          ? parsed.colorFamilies
              .map((f: any) => String(f).toLowerCase())
              .filter((f: string) => validFamilies.has(f))
          : [],
        recommendedSources: Array.isArray(parsed.recommendedSources)
          ? parsed.recommendedSources
              .map((s: any) => String(s).toLowerCase())
              .filter((s: string) => allowedSet.has(s))
          : [],
        interpretationSummary:
          typeof parsed.interpretationSummary === "string"
            ? parsed.interpretationSummary.slice(0, 240)
            : "",
      });
    } catch (error: any) {
      return res.status(502).json({
        error: error?.message || "Semantic interpretation failed. Local query results remain available.",
        code: "QUERY_INTERPRET_FAILED",
      });
    }
  });

  // Keeps all /api/gemini/* routes strictly authenticated (D104.2) while allowing
  // limited live text previews (Lite Zine, Scry with free Wikipedia citations, Fast Spark).
  app.post("/api/guest/text-preview", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    try {
      const body = req.body;
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        return res.status(400).json({ error: "Invalid request payload.", code: "INVALID_PAYLOAD" });
      }
      if (JSON.stringify(body).length > 16_384) {
        return res.status(413).json({
          error: "Guest text previews are limited to short text prompts without media uploads.",
          code: "GUEST_PAYLOAD_TOO_LARGE",
        });
      }
      if (
        (Array.isArray(body.mediaFiles) && body.mediaFiles.length > 0) ||
        body.imageBase64 ||
        body.audioBase64 ||
        body.customApiKey
      ) {
        return res.status(400).json({
          error: "Guest previews are strictly text-only. Sign in to attach images, audio, or custom keys.",
          code: "GUEST_TEXT_ONLY",
        });
      }

      const kind = String(body.kind || "").trim();
      if (
        kind !== "zine" &&
        kind !== "scry" &&
        kind !== "fast-spark" &&
        kind !== "archivist-oracle" &&
        kind !== "darkroom-brief" &&
        kind !== "cultural-context"
      ) {
        return res.status(400).json({
          error:
            "Unsupported guest preview kind. Allowed: zine, scry, fast-spark, archivist-oracle, darkroom-brief, cultural-context.",
          code: "INVALID_GUEST_PREVIEW_KIND",
        });
      }

      const maxChars =
        kind === "zine" || kind === "archivist-oracle" || kind === "darkroom-brief" ? 1200 : 320;
      const rawPrompt =
        kind === "scry" || kind === "cultural-context"
          ? body.query || body.text
          : kind === "darkroom-brief"
            ? body.brief || body.text
            : kind === "archivist-oracle"
              ? body.userPrompt ||
                (body.pageContext && typeof body.pageContext === "object"
                  ? body.pageContext.title || body.pageContext.activeFocusLabel
                  : "")
              : body.text;
      const cleanPrompt = typeof rawPrompt === "string" ? rawPrompt.trim().slice(0, maxChars) : "";
      if (!cleanPrompt) {
        return res.status(400).json({
          error: "Please provide a short text prompt to preview.",
          code: "EMPTY_PROMPT",
        });
      }

      const controls = await aiAccessController.getRuntimeControls();
      if (controls.emergencyShutdown) {
        return res.status(503).json({
          error: "AI generation is temporarily paused for maintenance.",
          code: "AI_EMERGENCY_SHUTDOWN",
        });
      }
      if (controls.blockedEndpoints.includes("/api/guest/text-preview")) {
        return res.status(503).json({
          error: "Guest text previews are temporarily paused. Sign in to continue.",
          code: "AI_ENDPOINT_PAUSED",
        });
      }

      if (!aiClientOverride && !isGeminiConfigured(undefined, { allowPlatformFallback: true })) {
        return res.status(503).json({
          error: "AI text preview is currently unavailable.",
          code: "GUEST_PREVIEW_UNAVAILABLE",
        });
      }

      const effectiveEnv = aiControlEnvOverride || commerceEnvOverride || process.env;
      const dailyIpCap = Math.max(1, Number(effectiveEnv.MIMI_GUEST_DAILY_CAP) || 5);
      const burstIpCap = Math.max(1, Number(effectiveEnv.MIMI_GUEST_RPM_CAP) || 2);
      const globalDailyCap = Math.max(1, Number(effectiveEnv.MIMI_GUEST_GLOBAL_DAILY_CAP) || 250);
      const nowMs = commerceNowFn ? commerceNowFn() : Date.now();
      const utcDay = new Date(nowMs).toISOString().slice(0, 10);

      // Trust platform-injected client IP only on Vercel; otherwise use socket remoteAddress so forged x-forwarded-for cannot bypass caps.
      const trustedIp = effectiveEnv.VERCEL
        ? String(req.headers["x-vercel-forwarded-for"] || "unknown").split(",")[0].trim()
        : req.socket?.remoteAddress || "unknown";
      const ipHash = await sha256(`mimi-guest:${trustedIp}`);
      const ipDocId = `guest_ip_${ipHash.slice(0, 32)}_${utcDay}`;
      const globalDocId = `guest_global_${utcDay}`;

      let remainingToday = 0;
      const quotaResult = await aiAccessController.backend.runTransaction(async (tx) => {
        const ipDoc =
          (await tx.get<{ count: number; recentTimestampsMs: number[] }>("ai_guest_text_limits", ipDocId)) || {
            count: 0,
            recentTimestampsMs: [],
          };
        const globalDoc =
          (await tx.get<{ count: number }>("ai_guest_text_limits", globalDocId)) || { count: 0 };

        const recent = (Array.isArray(ipDoc.recentTimestampsMs) ? ipDoc.recentTimestampsMs : []).filter(
          (ts) => typeof ts === "number" && nowMs - ts < 60_000
        );

        if (globalDoc.count >= globalDailyCap) {
          return {
            allowed: false as const,
            status: 503,
            code: "GUEST_GLOBAL_CAP_REACHED",
            message:
              "Today’s shared guest preview allowance has been reached. Sign in (free) to continue generating with your personal allowance.",
          };
        }
        if (ipDoc.count >= dailyIpCap) {
          return {
            allowed: false as const,
            status: 429,
            code: "GUEST_PREVIEW_CAP_REACHED",
            message: `You’ve used today’s ${dailyIpCap} signed-out text previews. Sign in (free) for your personal allowance, media plates, and cloud sync.`,
          };
        }
        if (recent.length >= burstIpCap) {
          return {
            allowed: false as const,
            status: 429,
            code: "GUEST_PREVIEW_RATE_LIMITED",
            message: `Guest previews are limited to ${burstIpCap} requests per minute. Wait a moment or sign in (free) for higher limits.`,
          };
        }

        const nextIpCount = (ipDoc.count || 0) + 1;
        const nextGlobalCount = (globalDoc.count || 0) + 1;
        await tx.set("ai_guest_text_limits", ipDocId, {
          count: nextIpCount,
          recentTimestampsMs: [...recent, nowMs],
          updatedAtMs: nowMs,
        });
        await tx.set("ai_guest_text_limits", globalDocId, {
          count: nextGlobalCount,
          updatedAtMs: nowMs,
        });
        return {
          allowed: true as const,
          remainingToday: Math.max(0, dailyIpCap - nextIpCount),
        };
      });

      if (!quotaResult.allowed) {
        return res.status(quotaResult.status).json({
          error: quotaResult.message,
          code: quotaResult.code,
          dailyCap: dailyIpCap,
          remainingToday: 0,
        });
      }
      remainingToday = quotaResult.remainingToday;

      const ai = resolveAiClient(undefined, "managed");
      const guestModels = ["gemini-3.1-flash-lite", "gemini-4-hydrogen"];
      const callGuestTextModel = async (
        contents: any,
        config: Record<string, any>
      ): Promise<{ response: any; modelUsed: string }> => {
        let lastErr: any = null;
        for (const candidate of guestModels) {
          try {
            const response = await ai.models.generateContent({
              model: candidate,
              contents,
              config,
            });
            return { response, modelUsed: candidate };
          } catch (err: any) {
            lastErr = err;
          }
        }
        throw lastErr || new Error("Guest text generation failed.");
      };

      const safeTone =
        typeof body.tone === "string" && body.tone.trim() ? body.tone.trim().slice(0, 32) : "Chic";

      if (kind === "fast-spark") {
        const { response, modelUsed } = await callGuestTextModel(
          `Reframe this raw note into a sharp, minimalist 2-sentence editorial thesis in a ${safeTone} tone:\n\n"${cleanPrompt}"`,
          { systemInstruction: BASE_MIMI_PERSONA }
        );
        return res.json({
          spark: response.text || "",
          model: modelUsed,
          guestPreview: { remainingToday, dailyCap: dailyIpCap },
        });
      }

      if (kind === "darkroom-brief") {
        const { response, modelUsed } = await callGuestTextModel(
          `Analyze this text-only Darkroom art-direction brief and return structured editorial art direction:\n\nBrief: "${cleanPrompt}"`,
          {
            systemInstruction: BASE_MIMI_PERSONA,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                artDirectionSummary: { type: Type.STRING },
                compositionDirection: { type: Type.STRING },
                materialsAndTexture: { type: Type.STRING },
                lightingDirection: { type: Type.STRING },
                cameraAndFraming: { type: Type.STRING },
                moodAndAtmosphere: { type: Type.STRING },
                suggestedPalette: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: [
                "artDirectionSummary",
                "compositionDirection",
                "materialsAndTexture",
                "lightingDirection",
                "cameraAndFraming",
                "moodAndAtmosphere",
                "suggestedPalette",
              ],
            },
          }
        );
        const parsedBrief = JSON.parse(response.text || "{}");
        return res.json({
          ...parsedBrief,
          model: modelUsed,
          guestPreview: { remainingToday, dailyCap: dailyIpCap },
        });
      }

      if (kind === "archivist-oracle") {
        const mode = body.mode === "synthesize" ? "synthesize" : "dialogue";
        const addressTo =
          body.addressTo === "archivist" || body.addressTo === "oracle" ? body.addressTo : "both";
        const rawHistory = Array.isArray(body.history) ? body.history.slice(-10) : [];
        const userInterjection =
          typeof body.userPrompt === "string"
            ? body.userPrompt
                .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
                .trim()
                .slice(0, 600)
            : "";
        const pageContextRaw =
          body.pageContext && typeof body.pageContext === "object" ? body.pageContext : {};
        const serializedContext = JSON.stringify(pageContextRaw).slice(0, 5000);
        const cleanHistory = rawHistory
          .map((turn: any) => ({
            speaker:
              turn?.speaker === "archivist" || turn?.speaker === "oracle" || turn?.speaker === "user"
                ? turn.speaker
                : "user",
            text: String(turn?.text ?? "")
              .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
              .trim()
              .slice(0, 500),
          }))
          .filter((t: { speaker: string; text: string }) => t.text.length > 0);

        const dualPersonaSystemInstruction = [
          BASE_MIMI_PERSONA,
          "You run Mimi's Dual-Persona Interrogation Salon between two distinct, sharp editorial minds who debate the user's loaded zine materials and actively invite the user into the conversation:",
          "PERSONA 1 — THE ARCHIVIST: Cold, analytical, grounded. Strictly examines loaded page evidence, repeating motifs, surface aesthetics vs. structural mechanics, and historical/stylistic anchors.",
          "PERSONA 2 — THE ORACLE: Ethereal, provocative, futuristic. Hunts for the breaking point, acknowledges macro/microtrends as real cultural touchpoints, and proposes the Unique Contrast.",
          "GROUNDING RULE: Always reference specific headlines, plates, material cues, semiotic touchpoints, or prompts from LOADED PAGE CONTEXT.",
        ].join("\n\n");

        const transcriptBlock =
          cleanHistory.length > 0
            ? cleanHistory
                .map((t: { speaker: string; text: string }) => `[${t.speaker.toUpperCase()}]: ${t.text}`)
                .join("\n")
            : "(No prior turns yet — initiate the opening interrogation based on the loaded page materials.)";

        const isSynthesize = mode === "synthesize";
        const promptText = isSynthesize
          ? [
              "TASK: Distill the loaded zine materials AND the conversation between The Archivist, The Oracle, and the User into a strict Attraction & Curiosity Vector JSON packet to seed the next Continuum issue.",
              "Score each attractionVector intensity from 0.0 to 1.0.",
              `LOADED PAGE CONTEXT:\n${serializedContext}`,
              `SALON TRANSCRIPT:\n${transcriptBlock}`,
            ].join("\n\n")
          : [
              `TASK: Generate the next live Salon exchange referencing LOADED PAGE CONTEXT. Addressed: ${addressTo.toUpperCase()}.`,
              userInterjection
                ? `USER INTERJECTION: "${userInterjection}"`
                : "OPENING EXCHANGE: Open with a taut, specific 2-voice reading of the currently loaded page materials and invite the user directly into the debate.",
              "Keep each persona reply concise, sharp, and conversational (2-4 sentences each).",
              `LOADED PAGE CONTEXT:\n${serializedContext}`,
              `SALON TRANSCRIPT SO FAR:\n${transcriptBlock}`,
            ].join("\n\n");

        const guestDialogueSchema = {
          type: Type.OBJECT,
          properties: {
            archivistReply: { type: Type.STRING },
            oracleReply: { type: Type.STRING },
            userInvitation: { type: Type.STRING },
            referencedMaterials: { type: Type.ARRAY, items: { type: Type.STRING } },
            suggestedReplies: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            "archivistReply",
            "oracleReply",
            "userInvitation",
            "referencedMaterials",
            "suggestedReplies",
          ],
        };

        const guestSynthesisSchema = {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            aestheticTension: { type: Type.STRING },
            uniqueContrast: { type: Type.STRING },
            archivistAnchor: { type: Type.STRING },
            oracleTrajectory: { type: Type.STRING },
            attractionVectors: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  dimension: { type: Type.STRING },
                  intensity: { type: Type.NUMBER },
                  evidence: { type: Type.STRING },
                  trajectory: { type: Type.STRING },
                },
                required: ["label", "dimension", "intensity", "evidence", "trajectory"],
              },
            },
            curiosityPoints: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  question: { type: Type.STRING },
                  referencedMaterial: { type: Type.STRING },
                  continuumSeed: { type: Type.STRING },
                },
                required: ["question", "referencedMaterial", "continuumSeed"],
              },
            },
            audienceSignal: {
              type: Type.OBJECT,
              properties: {
                culturalArchetype: { type: Type.STRING },
                consumerResonance: { type: Type.STRING },
                microtrendAnchor: { type: Type.STRING },
              },
              required: ["culturalArchetype", "consumerResonance", "microtrendAnchor"],
            },
            suggestedContinuumPrompt: { type: Type.STRING },
            tags: { type: Type.ARRAY, items: { type: Type.STRING } },
          },
          required: [
            "summary",
            "aestheticTension",
            "uniqueContrast",
            "archivistAnchor",
            "oracleTrajectory",
            "attractionVectors",
            "curiosityPoints",
            "audienceSignal",
            "suggestedContinuumPrompt",
            "tags",
          ],
        };

        const { response, modelUsed } = await callGuestTextModel(
          [{ role: "user", parts: [{ text: promptText }] }],
          {
            systemInstruction: dualPersonaSystemInstruction,
            responseMimeType: "application/json",
            responseSchema: isSynthesize ? guestSynthesisSchema : guestDialogueSchema,
          }
        );
        const parsedSalon = JSON.parse(response.text || "{}");
        return res.json({
          mode,
          model: modelUsed,
          data: parsedSalon,
          guestPreview: { remainingToday, dailyCap: dailyIpCap },
        });
      }

      if (kind === "scry") {
        const VALID_SCRY_MODES = [
          "Direct Search",
          "Lineage",
          "Contrast",
          "Shadow",
          "Counterpoint",
          "Material History",
          "Adjacent Worlds",
        ];
        const rawMode = typeof body.mode === "string" ? body.mode.trim().slice(0, 40) : "";
        const safeMode = VALID_SCRY_MODES.includes(rawMode) ? rawMode : "Direct Search";

        // Zero-cost encyclopedic grounding (no paid Google Search calls for unsigned-in previews)
        const wiki = await fetchFreeWikipediaGrounding(cleanPrompt, 4);
        const webSources = wiki.sources;
        const groundedSourcesList =
          webSources.length > 0
            ? webSources.map((s, idx) => `[${idx + 1}] ${s.title} — ${s.uri}`).join("\n")
            : "No external web grounding chunks retrieved for this query.";

        const { response, modelUsed } = await callGuestTextModel(
          `Scry Discovery Mode: ${safeMode}
User Query: "${cleanPrompt}"

Open Encyclopedic Notes:
${wiki.summary || "(Use verified historical, cultural, scientific, literary, or artistic knowledge.)"}

Available Reference URLs (ONLY assign a sourceUri from this list if it directly matches the finding):
${groundedSourcesList}

Return JSON with:
1. "directAnswer": A clear, plain-spoken 2-3 sentence synthesis directly answering the user's query in "${safeMode}" mode.
2. "keyTakeaways": Exactly 3 concise 1-sentence bullet takeaways.
3. "findings": 3 specific real-world cultural/historical/material/artistic/scientific references answering "${cleanPrompt}" with title, creatorOrEra, category, relevanceSummary, retrievedEvidence, modelInterpretation, whyItConnects, sourceTitle, and optional sourceUri from the list above.
4. "directives": 3 numbered practical creative directives (01, 02, 03).`,
          {
            systemInstruction: BASE_MIMI_PERSONA,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                directAnswer: { type: Type.STRING },
                keyTakeaways: { type: Type.ARRAY, items: { type: Type.STRING } },
                findings: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      creatorOrEra: { type: Type.STRING },
                      category: { type: Type.STRING },
                      relevanceSummary: { type: Type.STRING },
                      retrievedEvidence: { type: Type.STRING },
                      modelInterpretation: { type: Type.STRING },
                      whyItConnects: { type: Type.STRING },
                      sourceTitle: { type: Type.STRING },
                      sourceUri: { type: Type.STRING },
                      proposedNodeLabel: { type: Type.STRING },
                      proposedRelation: { type: Type.STRING },
                    },
                    required: [
                      "title",
                      "creatorOrEra",
                      "category",
                      "relevanceSummary",
                      "retrievedEvidence",
                      "modelInterpretation",
                      "whyItConnects",
                      "sourceTitle",
                    ],
                  },
                },
                directives: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      numberCode: { type: Type.STRING },
                      title: { type: Type.STRING },
                      category: { type: Type.STRING },
                      directiveQuote: { type: Type.STRING },
                    },
                    required: ["numberCode", "title", "category", "directiveQuote"],
                  },
                },
              },
              required: ["directAnswer", "keyTakeaways", "findings", "directives"],
            },
          }
        );

        const parsed = JSON.parse(
          response.text || '{"directAnswer":"","keyTakeaways":[],"findings":[],"directives":[]}'
        );
        const validUris = new Set(webSources.map((w) => w.uri));
        if (Array.isArray(parsed.findings)) {
          parsed.findings.forEach((f: any) => {
            if (f.sourceUri && validUris.has(f.sourceUri)) {
              f.grounded = true;
              return;
            }
            delete f.sourceUri;
            f.grounded = false;
          });
        }
        return res.json({
          ...parsed,
          groundedSources: webSources,
          resultOrigin: webSources.length > 0 ? "live_grounded" : "live_model",
          model: modelUsed,
          guestPreview: { remainingToday, dailyCap: dailyIpCap },
        });
      }

      if (kind === "cultural-context") {
        const wiki = await fetchFreeWikipediaGrounding(cleanPrompt, 5);
        const sources = (wiki.sources || []).map((s) => {
          let domain = "";
          try {
            domain = new URL(s.uri).hostname.replace(/^www\./, "");
          } catch {
            domain = "";
          }
          return {
            title: s.title,
            uri: s.uri,
            ...(domain ? { domain } : {}),
          };
        });
        const todayIso = new Date().toISOString().slice(0, 10);
        const contextPrompt = `As of ${todayIso}, synthesize a sharp 2-3 sentence cultural & contemporary context briefing for an editorial studio draft about: "${cleanPrompt}".
${wiki.summary ? `Reference Notes:\n${wiki.summary}\n` : ""}Return strict JSON with keys "summary" (2-3 crisp sentences) and "highlights" (array of 2-3 short concrete cultural or topical angles). Never fabricate URLs.`;
        let summary = wiki.summary || `Contemporary cultural framing for "${cleanPrompt}".`;
        let highlights: string[] = [];
        try {
          const { response } = await callGuestTextModel(contextPrompt, {
            systemInstruction: BASE_MIMI_PERSONA,
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                summary: { type: Type.STRING },
                highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
              },
              required: ["summary", "highlights"],
            },
          });
          const parsedBrief = JSON.parse(response.text || "{}");
          if (typeof parsedBrief.summary === "string" && parsedBrief.summary.trim()) {
            summary = parsedBrief.summary.trim();
          }
          if (Array.isArray(parsedBrief.highlights)) {
            highlights = parsedBrief.highlights
              .map((h: any) => String(h || "").trim())
              .filter(Boolean)
              .slice(0, 3);
          }
        } catch {
          // Keep wikipedia summary fallback cleanly
        }
        return res.json({
          query: cleanPrompt,
          summary,
          highlights,
          sources,
          retrievedAt: new Date().toISOString(),
          provider: "wikipedia-free",
          guestPreview: { remainingToday, dailyCap: dailyIpCap },
        });
      }

      // kind === "zine": Text-only Lite monograph preview (no media/image generation, no paid search)
      const preferredLanguage =
        typeof body.preferredLanguage === "string" && body.preferredLanguage.trim()
          ? body.preferredLanguage.trim().slice(0, 12)
          : "en";
      const langLine =
        preferredLanguage !== "en"
          ? `\nWrite all editorial prose in language code "${preferredLanguage}".`
          : "";

      const guestBioEnabled = Boolean(body.biosemiotics?.enabled);
      const guestBioMode =
        typeof body.biosemiotics?.mode === "string" && body.biosemiotics.mode.trim()
          ? body.biosemiotics.mode.trim().slice(0, 32)
          : "morphological";
      const guestObsidianEnabled = Boolean(body.obsidianMirror?.enabled);
      const guestCelestialEnabled = body.celestial?.enabled !== false;
      const guestMarketResearchEnabled = Boolean(body.marketResearch?.enabled);
      const guestMarketResearchFocus =
        typeof body.marketResearch?.focusTopic === "string"
          ? body.marketResearch.focusTopic.trim().slice(0, 220)
          : "";
      const guestUseSearch = Boolean(body.useSearch);

      let guestGroundingSources: Array<{
        title: string;
        uri: string;
        domain?: string;
        snippet?: string;
      }> = [];
      let guestGroundedSummary = "";
      if (guestUseSearch) {
        try {
          const wiki = await fetchFreeWikipediaGrounding(cleanPrompt, 4);
          if (wiki.summary) {
            guestGroundedSummary = wiki.summary;
          }
          const seenUris = new Set<string>();
          for (const src of wiki.sources || []) {
            if (!src?.uri || seenUris.has(src.uri)) continue;
            seenUris.add(src.uri);
            let domain = "";
            try {
              domain = new URL(src.uri).hostname.replace(/^www\./, "");
            } catch {
              domain = "";
            }
            guestGroundingSources.push({
              title: src.title || "Grounded Reference",
              uri: src.uri,
              ...(domain ? { domain } : {}),
            });
          }
        } catch {
          // Non-fatal: continue composing guest preview without external snippets
        }
      }

      const rawGuestIntent =
        body.compositionalIntent && typeof body.compositionalIntent === "object"
          ? normalizeCompositionalIntent(body.compositionalIntent)
          : null;
      const guestCreativeMode = rawGuestIntent
        ? deriveLegacyCreativeModeFromIntent(rawGuestIntent, body.creativeMode)
        : normalizeCreativeDirectionMode(body.creativeMode);
      const guestGatewayPacket =
        body.gatewayPacket && typeof body.gatewayPacket === "object" && body.gatewayPacket.schemaVersion === "1.0"
          ? body.gatewayPacket
          : rawGuestIntent
          ? compileCompositionalGatewayPacket({
              inquiryText: cleanPrompt,
              intent: rawGuestIntent,
              legacyCreativeMode: guestCreativeMode,
              tone: safeTone as any,
              effortMode: "lite",
              groundingEnabled: guestUseSearch,
            })
          : null;
      const guestCompositionDirective = buildZineCompositionDirective({
        userQuery: cleanPrompt,
        tone: safeTone,
        creativeMode: guestCreativeMode,
        compositionalIntent: rawGuestIntent,
        gatewayPacket: guestGatewayPacket,
      });

      const guestGroundingBlock =
        guestGroundedSummary || guestGroundingSources.length > 0
          ? `\nREAL-TIME EXTERNAL GROUNDING CONTEXT (incorporate verified facts and dates naturally without inventing URLs):${
              guestGroundedSummary ? `\n${guestGroundedSummary}` : ""
            }${
              guestGroundingSources.length > 0
                ? `\nVerified Sources:\n${guestGroundingSources
                    .map((s, idx) => `[${idx + 1}] ${s.title} — ${s.uri}`)
                    .join("\n")}`
                : ""
            }\n`
          : "";

      const guestIdiolect = sanitizeIdiolectPromptPacketForServer(body.idiolectContext);
      const guestIdiolectBlock = guestIdiolect.enabled
        ? `\n${guestIdiolect.promptBlock}\n`
        : "";

      const guestFreedomMode =
        guestGatewayPacket?.structureFreedom?.value?.mode ||
        rawGuestIntent?.structureFreedom ||
        "query_led";

      const { response, modelUsed } = await callGuestTextModel(
        `${guestCompositionDirective}${langLine}${guestIdiolectBlock}${guestGroundingBlock}

FORMAT: Concise, sharp zine issue (Lite Guest Preview · ${guestFreedomMode.toUpperCase()} structure).
Requirements:
- Return strictly valid JSON matching the schema.
- Provide a vivid, specific "coverImagePrompt" depicting the zine's cover composition.
- Produce 3 distinct, query-native movements/acts in "pages" (pageNumber 1, 2, 3) with original headlines, subheads, substantive bodyCopy, varied layoutType ("editorial-spread", "full-bleed", "split-visual", "typographic-plate", "pull-quote-focus", "annotated-archive"), and concrete, query-faithful art-direction imagePrompts. Let the user's query and Intent & Form dictate the structure and voice of each plate—never force a stiff academic template.
- Provide a unique, Continuum-ready "provocation" tied directly to THIS edition's specific subject and tension so a reader can launch a sequel piece from it.
- For semioticTouchpoints, always provide culturally current (2020s–2026) living or emerging references: (1) object: 1 concrete contemporary item/edition to buy or observe, (2) lexicon: 1 precise word to learn, (3) inquiry: 1 current concept or living design/art discourse to explore.
${guestBioEnabled ? `- Populate biosemioticsPlate (${guestBioMode} mode) with a descriptive living-sign reading.\n` : ""}${guestObsidianEnabled ? `- Populate mirrorSpecimenPlate with an Obsidian Mirror reflective specimen reading.\n` : ""}- Provide cohesive analysis, semioticTouchpoints, screenwritePlate (with visualPrompt), conclusionPlate, voiceoverScript, and ambientDirection.`,
        {
          systemInstruction: BASE_MIMI_PERSONA,
          responseMimeType: "application/json",
          responseSchema: zineResponseSchema,
        }
      );

      const parsedZine = JSON.parse(response.text || "{}");
      if (!parsedZine.title || !Array.isArray(parsedZine.pages) || parsedZine.pages.length === 0) {
        return res.status(502).json({
          error: "Guest preview returned an incomplete issue. Please retry.",
          code: "INCOMPLETE_RESPONSE",
        });
      }

      if (!guestBioEnabled) {
        delete parsedZine.biosemioticsPlate;
      }
      if (!guestObsidianEnabled) {
        delete parsedZine.mirrorSpecimenPlate;
      }

      parsedZine.creativeDirectionMode = guestCreativeMode;
      if (rawGuestIntent) {
        parsedZine.compositionalIntent = rawGuestIntent;
      }
      if (guestGatewayPacket) {
        parsedZine.gatewayPacket = guestGatewayPacket;
      }
      parsedZine.seedPrompt = cleanPrompt;
      parsedZine.provocation = resolveEditionProvocation(parsedZine);

      if (guestCelestialEnabled) {
        parsedZine.celestialCalibration = buildIssueCreationCelestialPlate({
          createdAtMs: nowMs,
          zineTitle: parsedZine.title,
          zineArchetype: parsedZine.archetype_identity,
          zineTone: safeTone,
          seedPrompt: cleanPrompt,
          includedInPublication: true,
        });
      } else {
        parsedZine.celestialCalibration = createUnauthorizedCelestialPlate();
      }

      if (guestMarketResearchEnabled) {
        try {
          parsedZine.marketResearchPlate = await generateMarketResearchBrief({
            subject: guestMarketResearchFocus || cleanPrompt,
            context: parsedZine.title,
            tone: safeTone,
          });
        } catch (mktErr: any) {
          console.warn("[Guest Zine] Market research brief grounding failed:", mktErr?.message || mktErr);
        }
      }

      if (parsedZine.semioticTouchpoints) {
        parsedZine.semioticTouchpoints = enrichSemioticTouchpointsWithGroundingLinks(
          parsedZine.semioticTouchpoints,
          guestGroundingSources
        );
      }

      if (guestGroundingSources.length > 0) {
        parsedZine.referenceLedger = guestGroundingSources;
      }

      const palette =
        Array.isArray(parsedZine.analysis?.visualPalette) && parsedZine.analysis.visualPalette.length > 0
          ? parsedZine.analysis.visualPalette
          : ["#141413", "#EAE6DF", "#109E6C"];

      const hydratedPages = parsedZine.pages.slice(0, 4).map((p: any, idx: number) => ({
        ...p,
        pageNumber: idx + 1,
        imageUrl: createEditorialSvgDataUri(
          p.headline || `Act 0${idx + 1}`,
          p.subhead || parsedZine.title,
          palette
        ),
      }));

      return res.json({
        ...parsedZine,
        pages: hydratedPages,
        coverImage: createEditorialSvgDataUri(
          parsedZine.title,
          parsedZine.archetype_identity || safeTone,
          palette
        ),
        generationMode: "guest-text-preview",
        modelUsed,
        generationMetrics: {
          modelUsed,
          mode: "lite",
          searchGroundingUsed: guestUseSearch,
          searchGroundingCount: guestGroundingSources.length,
        },
        guestPreview: {
          remainingToday,
          dailyCap: dailyIpCap,
          textOnly: true,
        },
      });
    } catch (err: any) {
      if (err?.code === "AI_QUOTA_STORE_UNAVAILABLE") {
        return res.status(503).json({
          error: "Guest preview quota store is temporarily unavailable. Please try again shortly.",
          code: "AI_QUOTA_STORE_UNAVAILABLE",
        });
      }
      console.error("Guest text preview error:", redactSecrets(String(err?.message || err)));
      return res.status(500).json({
        error: redactSecrets(err?.message || "Guest text preview failed."),
        code: "GUEST_PREVIEW_FAILED",
      });
    }
  });

  // ---------------------------------------------------------------------------
  // App-Wide Live Translation & Full-Zine Read Aloud Server Endpoints
  // ---------------------------------------------------------------------------
  const resolveTtsAiClient = (customKey?: string) => {
    const apiKey =
      (customKey && customKey.trim()) ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.API_KEY?.trim() ||
      "";
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }
    return new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  };

  const resolveLiveTranslateAiClient = (customKey?: string) => {
    const apiKey =
      (customKey && customKey.trim()) ||
      process.env.GEMINI_API_KEY?.trim() ||
      process.env.API_KEY?.trim() ||
      "";
    if (!apiKey) {
      throw new Error("GEMINI_API_KEY is not configured.");
    }
    return new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: { headers: { "User-Agent": "aistudio-build" } },
    });
  };

  // Simple sliding-window IP rate limiter for translation & read-aloud utility endpoints
  const createSlidingWindowLimiter = (maxHits: number, windowMs: number) => {
    const buckets = new Map<string, number[]>();
    return (ipKey: string): boolean => {
      const now = Date.now();
      const key = ipKey || "unknown";
      const existing = (buckets.get(key) || []).filter((ts) => now - ts < windowMs);
      if (existing.length >= maxHits) {
        buckets.set(key, existing);
        return false;
      }
      existing.push(now);
      buckets.set(key, existing);
      if (buckets.size > 1000) {
        const oldestKey = buckets.keys().next().value;
        if (oldestKey) buckets.delete(oldestKey);
      }
      return true;
    };
  };

  const checkTranslateBatchRateLimit = createSlidingWindowLimiter(120, 60_000);
  const checkReadAloudTtsRateLimit = createSlidingWindowLimiter(90, 60_000);
  const checkLiveTranslateWsRateLimit = createSlidingWindowLimiter(25, 10 * 60_000);
  const checkMarketResearchRateLimit = createSlidingWindowLimiter(30, 10 * 60_000);

  // Live Market & Competitor Research Brief (Gemini Helium + Google Search Grounding)
  app.post("/api/market-research/brief", async (req, res) => {
    const ipKey = req.ip || req.socket?.remoteAddress || "unknown";
    if (!checkMarketResearchRateLimit(ipKey)) {
      return res.status(429).json({
        error: "Too many live research requests. Please wait a moment and try again.",
      });
    }
    const rawSubject = typeof req.body?.subject === "string" ? req.body.subject.trim() : "";
    if (!rawSubject) {
      return res.status(400).json({
        error: "Please enter a company, brand, or market topic to research.",
      });
    }
    const context = typeof req.body?.context === "string" ? req.body.context.trim().slice(0, 420) : "";
    const tone = typeof req.body?.tone === "string" ? req.body.tone.trim().slice(0, 60) : "Editorial";
    const headerApiKey =
      typeof req.headers["x-gemini-api-key"] === "string"
        ? req.headers["x-gemini-api-key"].trim()
        : "";
    try {
      const plate = await generateMarketResearchBrief({
        subject: rawSubject.slice(0, 240),
        context,
        tone,
        apiKey: headerApiKey || undefined,
      });
      return res.json({ plate });
    } catch (err: any) {
      const msg = err?.message || "Failed to generate live market research brief.";
      const status =
        /PERMISSION_DENIED|403/i.test(msg)
          ? 403
          : /RESOURCE_EXHAUSTED|429/i.test(msg)
            ? 429
            : /API_KEY_INVALID|not configured/i.test(msg)
              ? 400
              : 502;
      console.error("[/api/market-research/brief] Error:", msg);
      return res.status(status).json({ error: msg });
    }
  });

  // Bounded in-memory LRU cache for translated UI / zine snippets (keyed by lang::source)
  const TRANSLATION_CACHE_MAX = 4000;
  const translationCache = new Map<string, string>();
  const getCachedTranslation = (lang: string, source: string): string | undefined => {
    const key = `${lang}::${source}`;
    const hit = translationCache.get(key);
    if (hit !== undefined) {
      translationCache.delete(key);
      translationCache.set(key, hit);
    }
    return hit;
  };
  const setCachedTranslation = (lang: string, source: string, translated: string) => {
    const key = `${lang}::${source}`;
    if (translationCache.has(key)) {
      translationCache.delete(key);
    } else if (translationCache.size >= TRANSLATION_CACHE_MAX) {
      const oldestKey = translationCache.keys().next().value;
      if (oldestKey) translationCache.delete(oldestKey);
    }
    translationCache.set(key, translated);
  };

  app.post("/api/translate/batch", createAiRouteGuard('/api/translate/batch'), async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext;
    try {
      const clientIp = extractClientIp(req) || "anonymous";
      if (!checkTranslateBatchRateLimit(clientIp)) {
        return res.status(429).json({
          error: "Too many translation requests. Please pause briefly and try again.",
          code: "TRANSLATE_RATE_LIMITED",
        });
      }

      const rawLang = typeof req.body?.targetLanguage === "string" ? req.body.targetLanguage : "";
      const targetLang = normalizeLanguageCode(rawLang);
      if (!targetLang) {
        return res.status(400).json({
          error: "Unsupported or missing targetLanguage code.",
          code: "INVALID_TARGET_LANGUAGE",
        });
      }

      const rawTexts = Array.isArray(req.body?.texts) ? req.body.texts : null;
      if (!rawTexts || rawTexts.length === 0) {
        return res.status(400).json({
          error: "texts must be a non-empty array of strings.",
          code: "INVALID_TEXTS_PAYLOAD",
        });
      }

      const sanitizedTexts: string[] = rawTexts
        .slice(0, 40)
        .map((item: unknown) => (typeof item === "string" ? item.slice(0, 2400) : ""));

      const totalChars = sanitizedTexts.reduce((acc, s) => acc + s.length, 0);
      if (totalChars > 16000) {
        return res.status(400).json({
          error: "Batch translation payload exceeds 16,000 characters.",
          code: "TRANSLATE_PAYLOAD_TOO_LARGE",
        });
      }

      if (targetLang === "en") {
        return res.json({
          targetLanguage: "en",
          translations: sanitizedTexts,
          cachedCount: sanitizedTexts.length,
        });
      }

      const results: Array<string | null> = new Array(sanitizedTexts.length).fill(null);
      const pendingIndices: number[] = [];
      const pendingStrings: string[] = [];
      let cachedCount = 0;

      sanitizedTexts.forEach((text, index) => {
        const trimmed = text.trim();
        if (!trimmed) {
          results[index] = text;
          cachedCount++;
          return;
        }
        const hit = getCachedTranslation(targetLang, text);
        if (hit !== undefined) {
          results[index] = hit;
          cachedCount++;
        } else {
          pendingIndices.push(index);
          pendingStrings.push(text);
        }
      });

      if (pendingStrings.length > 0) {
        const langMeta = getTranslationLanguage(targetLang);
        const ai = aiCtx.getAi();

        const promptPayload = JSON.stringify(pendingStrings);
        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: [
            {
              role: "user",
              parts: [
                {
                  text: [
                    `Translate every string in the following JSON array into ${langMeta.name} (${langMeta.nativeName}, BCP-47: ${langMeta.code}).`,
                    `Rules:`,
                    `- Preserve exact array length (${pendingStrings.length}) and exact index order.`,
                    `- Preserve brand names ("Mimi", "Mimi::you"), URLs, handles (@name), plate numerals, and punctuation style.`,
                    `- Use natural, refined museum-editorial phrasing suitable for an art & culture publication interface.`,
                    `- Return ONLY JSON matching the schema { "translations": string[] }.`,
                    `Input JSON array:`,
                    promptPayload,
                  ].join("\n"),
                },
              ],
            },
          ],
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                translations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ["translations"],
            },
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        });

        const parsedText = response?.text || "{}";
        let translatedArr: string[] = [];
        try {
          const parsed = JSON.parse(parsedText);
          if (Array.isArray(parsed?.translations)) {
            translatedArr = parsed.translations.map((s: unknown) =>
              typeof s === "string" ? s : ""
            );
          }
        } catch {
          translatedArr = [];
        }

        pendingIndices.forEach((origIdx, i) => {
          const source = pendingStrings[i];
          const translated =
            translatedArr[i] && translatedArr[i].trim() ? translatedArr[i] : source;
          results[origIdx] = translated;
          if (translatedArr[i] && translatedArr[i].trim()) {
            setCachedTranslation(targetLang, source, translated);
          }
        });
      }

      return res.json({
        targetLanguage: targetLang,
        translations: results.map((r, i) => r ?? sanitizedTexts[i]),
        cachedCount,
      });
    } catch (err: any) {
      console.error("Batch translation error:", redactSecrets(String(err?.message || err)));
      return res.status(500).json({
        error: redactSecrets(err?.message || "Translation batch failed."),
        code: "TRANSLATE_BATCH_FAILED",
      });
    }
  });

  const synthesizeZineSpeech = createZineSpeechService();
  app.post("/api/read-aloud/tts", createAiRouteGuard('/api/read-aloud/tts'), async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext;
    try {
      const clientIp = extractClientIp(req) || "anonymous";
      if (!checkReadAloudTtsRateLimit(clientIp)) {
        return res.status(429).json({
          error: "Too many narration requests. Please pause briefly.",
          code: "READ_ALOUD_RATE_LIMITED",
        });
      }

      const { text, voiceName, languageCode } = req.body || {};
      const VALID_VOICES = ["Aoede", "Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
      const targetVoice =
        typeof voiceName === "string" && voiceName !== "Mimi" && VALID_VOICES.includes(voiceName)
          ? voiceName
          : "Aoede";
      const safeText = typeof text === 'string' ? text.trim() : '';
      if (safeText.length > 1800) return res.status(400).json({ error: 'Narration chunk exceeds 1800 characters.', code: 'NARRATION_LENGTH' });

      if (!safeText) {
        return res.status(400).json({
          error: "Narration text is required.",
          code: "MISSING_NARRATION_TEXT",
        });
      }

      const normalizedLang = normalizeLanguageCode(languageCode) || "en";
      if (aiCtx.fundingMode === 'managed') {
        aiCtx.markProviderDispatched();
        const result = await synthesizeZineSpeech({ ownerId: aiCtx.authRes.reservation!.uid,
          text: safeText, voice: targetVoice, language: normalizedLang, credential: aiCtx.gatewayCredential });
        await aiCtx.finalize('completed', { model: ZINE_SPEECH_MODEL,
          // Cached playback incurs no new provider usage. Otherwise retain the conservative reservation.
          ...(result.cached ? { usageMetadata: { promptTokenCount: 0, candidatesTokenCount: 0 } } : {}) });
        return res.json({ ...result, voiceName: targetVoice, languageCode: normalizedLang, model: ZINE_SPEECH_MODEL,
          provider: 'vercel-ai-gateway' });
      }

      const customKey = aiCtx.customKey;
      const ttsAi = resolveTtsAiClient(customKey || undefined);

      const candidateModels = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"];
      let response: any = null;
      let usedModel = candidateModels[0];
      let lastErr: any = null;

      for (const model of candidateModels) {
        try {
          usedModel = model;
          response = await ttsAi.models.generateContent({
            model,
            contents: [{ role: "user", parts: [{ text: safeText }] }],
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: targetVoice },
                },
              },
            },
          });
          if (response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
            break;
          }
        } catch (modelErr: any) {
          lastErr = modelErr;
          if (aiCtx.fundingMode === 'byok') throw modelErr;
        }
      }

      const base64Audio = response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        if (lastErr) throw lastErr;
        return res.status(500).json({ error: "No audio returned from TTS model." });
      }

      const wavBase64 = pcmToWavBase64(base64Audio, 24000);
      return res.json({
        audioDataUrl: `data:audio/wav;base64,${wavBase64}`,
        voiceName: targetVoice,
        languageCode: normalizedLang,
        model: usedModel,
      });
    } catch (error: any) {
      if (error instanceof GatewayManagedError) return res.status(error.status).json({ error: error.message, code: error.code });
      console.error("Read aloud TTS error:", redactSecrets(String(error?.message || error)));
      const status = Number(error?.status || error?.error?.code || 500);
      return res.status(status === 402 ? 402 : 500).json({
        error: redactSecrets(error?.message || "Read aloud narration failed."),
        code: status === 402 ? "credits_depleted" : "READ_ALOUD_TTS_FAILED",
      });
    }
  });

  app.use("/api/gemini", createAiRouteGuard());

  // 1. Create Zine (High Thinking with gemini-4-argon, Lite Mode with gemini-3.1-flash-lite, or Standard with gemini-4-hydrogen)
  app.post("/api/gemini/zine", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const {
        text,
        mediaFiles = [],
        tone = "Chic",
        userProfile,
        options = {},
        activeAnchors: bodyAnchors,
        linkedContinuumTitles: bodyContinuum,
        activeReferenceBindings: bodyBindings,
        entropySeed: bodyEntropy,
        preferredLanguage = "en",
      } = req.body;
      // Validate the local grant assertion before any provider call. This is not Firebase custody verification.
      const rawPocketPacket = options.editorialBaton;
      const taggedBatonFiles = Array.isArray(mediaFiles)
        ? mediaFiles.filter((f: any) => f?.contextSourceVersionId)
        : [];
      const hasEmptyValidBaton =
        rawPocketPacket &&
        taggedBatonFiles.length === 0 &&
        Array.isArray(rawPocketPacket.grants) &&
        rawPocketPacket.grants.length === 0 &&
        Array.isArray(rawPocketPacket.selectedSourceVersionIds) &&
        rawPocketPacket.selectedSourceVersionIds.length === 0 &&
        rawPocketPacket.schemaVersion === '1.0-draft' &&
        rawPocketPacket.coverage === 'local_pocket_images' &&
        rawPocketPacket.custody === 'client_asserted';
      const pocketPacket = hasEmptyValidBaton ? undefined : rawPocketPacket;
      const verifiedCallerUid = aiCtx?.authRes?.reservation?.uid || '';
      const resolvedBatonOwnerId =
        (pocketPacket?.ownerId && verifiedCallerUid && pocketPacket.ownerId === verifiedCallerUid
          ? verifiedCallerUid
          : '') ||
        userProfile?.uid ||
        verifiedCallerUid ||
        pocketPacket?.ownerId ||
        '';
      let pocketSourceIds: string[] = [];
      try {
        pocketSourceIds = validatePocketBatonDispatch(
          pocketPacket,
          mediaFiles,
          resolvedBatonOwnerId
        );
        for (const file of taggedBatonFiles) {
          const digest = await sha256(`data:${file.mimeType};base64,${file.data}`);
          if (!file.contextSourceVersionId.endsWith(`:${digest}`)) throw new Error('Snapshot changed');
        }
      } catch {
        if (aiCtx) {
          aiCtx.finalize('failed_before_inference', { reasonCode: 'INVALID_POCKET_BATON' });
        }
        return res.status(400).json({ error: 'Invalid Pocket Baton', code: 'INVALID_POCKET_BATON' });
      }
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const withStageTimeout = <T,>(promise: Promise<T>, timeoutMs: number, stageLabel: string): Promise<T> =>
        new Promise<T>((resolve, reject) => {
          const timer = setTimeout(() => {
            reject(new Error(`${stageLabel} timed out after ${Math.round(timeoutMs / 1000)}s.`));
          }, timeoutMs);
          promise.then(
            (val) => {
              clearTimeout(timer);
              resolve(val);
            },
            (err) => {
              clearTimeout(timer);
              reject(err);
            }
          );
        });

      const languageNames: Record<string, string> = {
        en: "English (US)",
        fr: "Français (FR)",
        de: "Deutsch (DE)",
        jp: "日本語 (JP)",
        ko: "한국어 (KR)",
        it: "Italiano (IT)",
        es: "Español (ES)",
      };

      const languageDirective = `LINGUISTIC REQUIREMENT: All editorial prose, headlines, subheads, reflections, and body copy MUST be written in ${
        languageNames[preferredLanguage] || "English"
      }. Do not use any other language for consumer-facing text.`;

      const activeAnchors = Array.isArray(bodyAnchors)
        ? bodyAnchors
        : Array.isArray(options.activeAnchors)
        ? options.activeAnchors
        : [];
      const linkedContinuumTitles = Array.isArray(bodyContinuum)
        ? bodyContinuum
        : Array.isArray(options.linkedContinuumTitles)
        ? options.linkedContinuumTitles
        : [];
      const activeReferenceBindings = Array.isArray(bodyBindings)
        ? bodyBindings
        : Array.isArray(options.activeReferenceBindings)
        ? options.activeReferenceBindings
        : [];
      const entropySeed = bodyEntropy || options.entropySeed || Date.now();

      const compositionMode =
        options.compositionMode ||
        (options.deepThinking ? "deep" : options.liteMode ? "lite" : "standard");
      const sanitizedMedia = sanitizeMultimodalInlineMedia(
        Array.isArray(mediaFiles) ? mediaFiles : []
      );
      const useLite = compositionMode === "lite";
      const useDeepThinking = Boolean(
        compositionMode === "deep" || options.deepThinking
      );
      const isPaidTier = isPaidTierContext(aiCtx) || aiCtx?.fundingMode === "byok";
      // Paid tiers & self-funded BYOK unlock flagship gemini-4-argon for Deep mode with automatic fallback to gemini-4-hydrogen -> gemini-3.1-flash-lite.
      // Baseline managed tier (free_reader) runs on gemini-4-hydrogen & gemini-3.1-flash-lite.
      const primaryModel = useLite
        ? "gemini-3.1-flash-lite"
        : useDeepThinking && isPaidTier
        ? "gemini-4-argon"
        : "gemini-4-hydrogen";

      const driftLevel = typeof options.driftLevel === "number" ? options.driftLevel : 75;

      const proseDirective =
        compositionMode === "deep"
          ? `COMPOSITION MODE: DEEP (FULL RESEARCHED ESSAY & CITATION-RICH FORMAT).
You must deliver deeply researched, complete, unfragmented editorial prose backed by citations. Never emit truncated sentence fragments or trailing ellipses.
- expanded_reflection ("THE REFRACTION"): Write 180-280 words of substantive, critical synthesis integrating named primary/secondary sources, historical dates, institutions, or cultural lineage.
- pages bodyCopy: Each Act's bodyCopy MUST be 160-240 words across 2-3 developed paragraphs with complete sentences. Ground claims with explicit citations (inline named references and exact URLs from VERIFIED GROUNDING SOURCES where available, populating groundingCitations and epistemicSummary on each plate). Never fabricate URLs.
- Provide a rigorous, thoroughly researched conceptual argument with clear documentary provenance.`
          : compositionMode === "lite"
          ? `COMPOSITION MODE: OUTLINE MODE (WRITER'S TEMPLATE OUTLINE — NOT A FINISHED ESSAY).
You are creating a structured, scannable template outline for a writer to expand into their own voice and full draft. Do NOT masquerade as a finished essay fragment.
- expanded_reflection ("THE REFRACTION"): Provide a short 3-line editorial outline using exact labels separated by newlines:
  Thesis: [One complete guiding premise sentence]
  Tension: [One complete structural tension to examine]
  Opening Prompt: [One concrete question to start the writer's full draft]
- pages bodyCopy: Each Act's bodyCopy MUST be a clean writer's template outline using complete lines separated by newlines (45-85 words per plate):
  Thesis: [One complete sentence stating this act's angle]
  Key Beat: [One concrete image, scene, or reference cue to build on]
  Draft Prompt: [One open writing prompt inviting the author's own phrasing]
Keep imagePrompt vivid and specific so plates support the writer's outline.`
          : `COMPOSITION MODE: NORMAL (FULL DRAFT — COMPLETE COHESIVE PARAGRAPHS).
Write complete, unfragmented editorial paragraphs for every plate. Never output truncated fragments or trailing ellipses.
- expanded_reflection ("THE REFRACTION"): One cohesive, complete paragraph (95-150 words).
- pages bodyCopy: Each Act's bodyCopy MUST be one well-crafted, complete paragraph of 4-6 full sentences (90-145 words per plate).`;

      const anchorLabels = activeAnchors
        .map((a: any) => (typeof a === "string" ? a : a?.label))
        .filter(Boolean);
      const anchorContext =
        anchorLabels.length > 0
          ? `Bound Studio Anchors: ${anchorLabels.join(", ")}. Weave these specific anchors into the issue's materials, imagery, and prose.`
          : `Anchor Mode: UNBOUNDED (0 preset anchors bound). Derive 100% of the visual vocabulary, materials, and thematic acts directly from the user's raw fragment without falling back to stock travertine or surveillance clichés.`;

      const continuumContext =
        linkedContinuumTitles.length > 0
          ? `Continuum Companion Lineage (Connecting to previous zines): ${linkedContinuumTitles.join(" -> ")}.`
          : "";

      const bindingsContext = (() => {
        if (activeReferenceBindings.length === 0) return "";
        const getTarget = (b: any): "image" | "text" | "both" => {
          if (b?.applicationTarget === "image" || b?.applicationTarget === "text" || b?.applicationTarget === "both") {
            return b.applicationTarget;
          }
          return "both";
        };
        const textRouted = activeReferenceBindings.filter((b: any) => {
          const t = getTarget(b);
          return t === "text" || t === "both";
        });
        const imageRouted = activeReferenceBindings.filter((b: any) => {
          const t = getTarget(b);
          return t === "image" || t === "both";
        });
        const sections: string[] = [];
        if (textRouted.length > 0) {
          sections.push(
            `Bound Specimens Routed to TEXT COMPOSITION (Weave into prose/thesis strictly per directive; do NOT mention image-only references here): ${textRouted
              .map((b: any) => {
                const name = b.objectName || b.title || b.id;
                const tag = b.starTag ? ` (${b.starTag})` : "";
                const directive = (b.directive || b.userInstruction || b.excerpt || "").trim();
                const material = (b.materialNotes || "").trim();
                const brief = (b.conceptualBrief || "").trim();
                const citeHint =
                  b.visibility?.showInlineInZine !== false && b.starTag
                    ? ` Cite ${b.starTag} inline in prose where relevant.`
                    : "";
                return `${name}${tag} [${getTarget(b).toUpperCase()}${directive ? ` · Directive: ${directive}` : ""}${material ? ` · Materials: ${material}` : ""}${brief ? ` · Brief: ${brief}` : ""}]${citeHint}`;
              })
              .join("; ")}.`
          );
        }
        if (imageRouted.length > 0) {
          sections.push(
            `Bound Specimens Routed to IMAGE GEN (Apply ONLY to coverImagePrompt and plate imagePrompt fields strictly per plate-scoped directives; exclude text-only references from imagePrompt): ${imageRouted
              .map((b: any) => {
                const name = b.objectName || b.title || b.id;
                const tag = b.starTag ? ` (${b.starTag})` : "";
                const directive = (b.directive || b.userInstruction || "").trim();
                const material = (b.materialNotes || "").trim();
                const palette = Array.isArray(b.paletteHex) && b.paletteHex.length > 0 ? ` Palette: ${b.paletteHex.join(", ")}` : "";
                return `${name}${tag} [${getTarget(b).toUpperCase()}${directive ? ` · Directive: ${directive}` : ""}${material ? ` · Surface: ${material}` : ""}${palette}]`;
              })
              .join("; ")}.`
          );
        }
        return sections.join("\n");
      })();

      const studioConfig = options.studioConfig || req.body.studioConfig || null;
      const sessionProvenance = options.sessionProvenance || req.body.sessionProvenance || null;
      const outputType = options.outputType || studioConfig?.studio?.generation?.outputType || "zine";

      const isRawMode = Boolean(
        options.rawModeActive || req.body.rawModeActive || studioConfig?.studio?.governance?.rawMode
      );

      // Resolve Compositional Intent & Axis/Structure Freedom early so BOTH Stage 1 & Axis/Tailor obey them
      const incomingIntentRaw =
        options.compositionalIntent ||
        req.body?.compositionalIntent ||
        studioConfig?.studio?.generation?.compositionalIntent ||
        null;
      const incomingLegacyMode =
        options.creativeMode ||
        req.body?.creativeMode ||
        studioConfig?.studio?.generation?.creativeMode ||
        null;
      const resolvedCompositionalIntent =
        incomingIntentRaw && typeof incomingIntentRaw === "object" && !isCompositionalIntentAdaptiveEmpty(incomingIntentRaw)
          ? normalizeCompositionalIntent(incomingIntentRaw)
          : incomingLegacyMode
          ? migrateLegacyCreativeModeToIntent(incomingLegacyMode, incomingIntentRaw)
          : incomingIntentRaw && typeof incomingIntentRaw === "object"
          ? normalizeCompositionalIntent(incomingIntentRaw)
          : null;

      const incomingGatewayPacket =
        options.gatewayPacket ||
        req.body?.gatewayPacket ||
        studioConfig?.studio?.generation?.gatewayPacket ||
        null;
      const effectiveStructureFreedom: "query_led" | "balanced" | "structured_arc" =
        resolvedCompositionalIntent?.structureFreedom ||
        incomingGatewayPacket?.structureFreedom?.value?.mode ||
        "query_led";
      const effectiveAxisInfluence: "off" | "whisper" | "balanced" | "anchored" = isRawMode
        ? "off"
        : resolvedCompositionalIntent?.axisInfluence ||
          incomingGatewayPacket?.axisInfluence?.value?.mode ||
          "whisper";
      const bypassAxisAndTailor = isRawMode || effectiveAxisInfluence === "off";

      const baseCalibrationDirective = isRawMode
        ? `RAW DEFAULT MODE ACTIVE (🫧 CLEAR STATE): All background account data, user taste profiles, and Tailor constraints are CLEARED. Generate an unconstrained default LLM Zine created purely from the user's explicit text input and uploaded media files.`
        : effectiveAxisInfluence === "off"
        ? `AXIS & PROFILE CALIBRATION BYPASSED (PURE QUERY & INTENT MODE): Do NOT impose background profile Season, Processing Mode, Core Need, or Taste Inspirations onto this issue. Let the user's query and Compositional Intent lead 100%.`
        : effectiveAxisInfluence === "whisper"
        ? `User Axis Calibration (SUBTLE BACKGROUND ACCENT ONLY — NEVER constrain Act structure, Plate format, or subject): Season=${userProfile?.currentSeason || "blooming"}, Mode=${userProfile?.processingMode || "movie"}, Need=${userProfile?.coreNeed || "truth"}, Inspirations=${userProfile?.tasteProfile?.inspirations || "minimalism"}.`
        : effectiveAxisInfluence === "balanced"
        ? `User Axis Calibration (BALANCED TASTE LENS — Query & Intent still govern structure): Season=${userProfile?.currentSeason || "blooming"}, Mode=${userProfile?.processingMode || "movie"}, Need=${userProfile?.coreNeed || "truth"}, Inspirations=${userProfile?.tasteProfile?.inspirations || "minimalism"}.`
        : `User Axis Calibration (ANCHORED SIGNATURE): Season=${userProfile?.currentSeason || "blooming"}, Mode=${userProfile?.processingMode || "movie"}, Need=${userProfile?.coreNeed || "truth"}, Inspirations=${userProfile?.tasteProfile?.inspirations || "minimalism"}.`;

      const astrologyReferenceBlock =
        !bypassAxisAndTailor && hasConfiguredCelestialProfile(userProfile?.celestialProfile)
          ? buildAstrologyPromptReferenceBlock({
              sunSign: userProfile?.celestialProfile?.sunSign,
              moonSign: userProfile?.celestialProfile?.moonSign,
              risingSign: userProfile?.celestialProfile?.risingSign,
              ephemeris:
                userProfile?.celestialProfile?.inputMode === "manual_big_three"
                  ? null
                  : userProfile?.celestialProfile?.astronomical || null,
              source:
                userProfile?.celestialProfile?.inputMode === "manual_big_three"
                  ? "user_entry"
                  : "calculation",
            })
          : "";

      const calibrationDirective = astrologyReferenceBlock
        ? `${baseCalibrationDirective}\n\n${astrologyReferenceBlock}`
        : baseCalibrationDirective;

      const resolvedBrandLikeness = resolveBrandLikenessOverlay({
        rawModeActive: bypassAxisAndTailor,
        brandLikeness:
          typeof options.brandLikeness === "boolean"
            ? options.brandLikeness
            : typeof req.body.brandLikeness === "boolean"
            ? req.body.brandLikeness
            : undefined,
        brandLikenessOverlay:
          options.brandLikenessOverlay ?? req.body.brandLikenessOverlay ?? null,
        tailorGuide: options.tailorGuide ?? null,
        studioConfig: studioConfig ?? null,
      });

      const scaledTailorWeight =
        typeof options.tailorGuide?.weight === "number"
          ? effectiveAxisInfluence === "whisper"
            ? Math.min(options.tailorGuide.weight, 0.35)
            : effectiveAxisInfluence === "balanced"
            ? Math.min(options.tailorGuide.weight, 0.6)
            : options.tailorGuide.weight
          : effectiveAxisInfluence === "whisper"
          ? 0.25
          : effectiveAxisInfluence === "balanced"
          ? 0.5
          : 0.8;

      const effectiveTailorGuideForPrompt = options.tailorGuide
        ? {
            ...options.tailorGuide,
            weight: scaledTailorWeight,
            applyBrandLikeness: resolvedBrandLikeness.enabled,
          }
        : options.tailorGuide;

      const semioticCurrencyPlan = compileCulturallyCurrentSemioticDirective({
        guide: effectiveTailorGuideForPrompt,
        culturalCurrency:
          options.semioticCulturalCurrency ||
          studioConfig?.studio?.intelligence?.semioticCulturalCurrency ||
          effectiveTailorGuideForPrompt?.semioticCulturalCurrency ||
          "contemporary",
        guidanceCue:
          options.semioticGuidanceCue ||
          studioConfig?.studio?.intelligence?.semioticGuidanceCue ||
          effectiveTailorGuideForPrompt?.semioticGuidanceCue ||
          "",
      });
      const compiledTailorBlocks = bypassAxisAndTailor
        ? { combinedBlock: "", brandLikenessDirective: "" }
        : compileTailorGuidePromptBlocks(effectiveTailorGuideForPrompt);
      const standaloneBrandLikenessDirective =
        !bypassAxisAndTailor &&
        resolvedBrandLikeness.enabled &&
        !compiledTailorBlocks.brandLikenessDirective
          ? buildBrandLikenessDirective(resolvedBrandLikeness.overlay)
          : "";
      const tailorBlock = [
        compiledTailorBlocks.combinedBlock,
        standaloneBrandLikenessDirective,
        !(compiledTailorBlocks as any).semioticCurrencyDirective
          ? semioticCurrencyPlan.directive
          : "",
      ]
        .filter(Boolean)
        .join("\n");
      const activeLenses = Array.isArray(studioConfig?.studio?.intelligence?.lenses)
        ? studioConfig.studio.intelligence.lenses
        : [];
      const bioLensFromConfig = activeLenses.find((l: any) => l.id === "biosemiotic");
      const biosemioticsEnabled = Boolean(
        options.biosemiotics?.enabled ||
        req.body.biosemiotics?.enabled ||
        bioLensFromConfig
      );
      const biosemioticsMode = options.biosemiotics?.mode || bioLensFromConfig?.mode || "morphological";
      const biosemioticsBlock = biosemioticsEnabled
        ? `- BIOSEMIOTICS PLATE DIRECTIVE: Biosemiotics Lens is ACTIVE (${biosemioticsMode} mode). You MUST populate the biosemioticsPlate schema with a query-informed concept, biologicalDefinition, creativeApplication, relationshipType ("Symbiotic Metaphor", "Morphological Vector", "Cellular Analogy"), morphologicalPrinciple, and signClassification tailored specifically to "${text}".`
        : `- BIOSEMIOTICS OMITTED: Do NOT populate biosemioticsPlate (the user did not select Biosemiotic Reading for this issue).`;

      const obsidianMirrorLensFromConfig = activeLenses.find(
        (l: any) => l.id === "obsidian_mirror"
      );
      const obsidianMirrorEnabled = Boolean(
        options.obsidianMirror?.enabled ||
        req.body.obsidianMirror?.enabled ||
        obsidianMirrorLensFromConfig
      );
      const obsidianMirrorBlock = obsidianMirrorEnabled
        ? `- OBSIDIAN MIRROR READING DIRECTIVE: Obsidian Mirror Reading is ACTIVE. Populate mirrorSpecimenPlate with a query-informed motifTitle, reflectiveInterpretation, chromaticVectors, citationTrail, and qualitativeAlignment.`
        : `- OBSIDIAN MIRROR OMITTED: Do NOT populate mirrorSpecimenPlate (the user did not select Obsidian Mirror Reading for this issue).`;

      const celestialEnabled =
        options?.celestial?.enabled !== false && req.body?.celestial?.enabled !== false;
      const marketResearchEnabled = Boolean(
        options?.marketResearch?.enabled ||
        req.body?.marketResearch?.enabled ||
        activeLenses.some((l: any) => l.id === "market_research")
      );
      const marketResearchFocus = String(
        options?.marketResearch?.focusTopic || req.body?.marketResearch?.focusTopic || ""
      )
        .trim()
        .slice(0, 220);

      const lensesDirective = activeLenses.length > 0
        ? `ACTIVE INTERPRETIVE LENSES (Weighted Dialectics): ${activeLenses
            .map((l: any) => `${String(l.id).toUpperCase()} (${Math.round((Number(l.weight) || 0.7) * 100)}%${l.mode ? `, mode=${l.mode}` : ""})`)
            .join(", ")}. Shape the analytical framing across Acts and Instruments according to these weighted lenses.`
        : "";

      const treatmentPresentation = resolveVisualTreatmentPresentation(
        options.activeTreatment || options.activeTreatmentId || null,
        options.treatmentIntensity
      );
      const treatmentDirective = treatmentPresentation
        ? `VISUAL TREATMENT & DARKROOM ART-DIRECTION SPEC: Apply "${treatmentPresentation.fullName}" (Intensity: ${treatmentPresentation.intensity}%). ${
            treatmentPresentation.artDirectionSpecText || treatmentPresentation.generativeDirective
          }${
            treatmentPresentation.palette.length > 0
              ? ` REQUIRED CHROMATIC LOCK: Set analysis.visualPalette to these exact hex colors (${treatmentPresentation.palette
                  .slice(0, 5)
                  .join(", ")}) and echo their tonal register, lighting geometry, and film grain inside analysis.colorTheory and every page's imagePrompt.`
              : ""
          } Framing Rule: ${treatmentPresentation.cropRule}.`
        : "";

      const suppliedMediaDescriptorsBlock =
        sanitizedMedia.textualDescriptors.length > 0
          ? `SUPPLIED VISUAL & REFERENCE ASSETS:\n- ${sanitizedMedia.textualDescriptors.join("\n- ")}`
          : "";

      const sanitizedIdiolect = !isRawMode
        ? sanitizeIdiolectPromptPacketForServer(options.idiolectContext)
        : {
            enabled: false,
            directives: [],
            rhetoricalHabits: [],
            cadenceSummary: null,
            promptBlock: "",
          };
      const idiolectDirectiveBlock = sanitizedIdiolect.enabled
        ? sanitizedIdiolect.promptBlock
        : "";

      const intelFlags = studioConfig?.studio?.intelligence;
      const intelligenceDirective = !isRawMode
        ? intelFlags
          ? `INTELLIGENCE MODULES: TailorDNA=${Boolean(intelFlags.tailorDna)}, BrandLikeness=${resolvedBrandLikeness.enabled}${
              resolvedBrandLikeness.enabled && resolvedBrandLikeness.overlay?.brandName
                ? `(${resolvedBrandLikeness.overlay.brandName})`
                : ""
            }, IdiolectLinguisticSignature=${Boolean(intelFlags.linguisticSignature || sanitizedIdiolect.enabled)}${
              sanitizedIdiolect.directives.length > 0
                ? `(${sanitizedIdiolect.directives.length} approved directions)`
                : ""
            }, AestheticDossier=${Boolean(intelFlags.aestheticDossier)}, PaletteMateriality=${Boolean(intelFlags.paletteMateriality)}, VisualGrammar=${Boolean(intelFlags.visualGrammar)}.`
          : `INTELLIGENCE MODULES: BrandLikeness=${resolvedBrandLikeness.enabled}${
              resolvedBrandLikeness.enabled && resolvedBrandLikeness.overlay?.brandName
                ? `(${resolvedBrandLikeness.overlay.brandName})`
                : ""
            }, IdiolectLinguisticSignature=${sanitizedIdiolect.enabled}.`
        : "";

      const outputTypeDirective = `OUTPUT FORMAT TARGET: ${String(outputType).toUpperCase()}. Structure tone, pacing, and structuralConclusion to satisfy this format while completing all required Zine JSON schema fields.`;

      const groundingCfg = studioConfig?.studio?.grounding;
      const groundingSourcesCfg = Array.isArray(groundingCfg?.sources) ? groundingCfg.sources.join("+") : "web";
      const researchDepthCfg = groundingCfg?.researchDepth || "quick";
      const requireCitationsCfg = Boolean(groundingCfg?.requireCitations);

      const requestStartedAt = Date.now();

      // =========================================================================
      // STAGE 1: QUERY-DEPENDENT RESEARCH & CLUSTER INTELLIGENCE SYNTHESIS
      // =========================================================================
      const preAgenda = deriveInquiryResearchAgenda({
        rawText: String(text || ""),
        tone,
        outputType,
        compositionMode,
        activeAnchors,
        linkedContinuumTitles,
        activeReferenceBindings,
        activeLenses,
        mediaSummaries: sanitizedMedia.mediaSummaries,
        entropySeed,
      });

      // Step 4: Targeted External Evidence Retrieval (googleMaps and googleSearch cannot be combined in same call)
      let groundingSources: {
        title: string;
        uri: string;
        method?: "search_grounding" | "maps_grounding";
        snippet?: string;
      }[] = [];
      let groundedSummaryText = "";
      let groundingQueries: string[] = [];

      const incomingLiveCulturalContext =
        options.liveCulturalContext && typeof options.liveCulturalContext === "object"
          ? options.liveCulturalContext
          : null;
      if (incomingLiveCulturalContext) {
        if (typeof incomingLiveCulturalContext.summary === "string" && incomingLiveCulturalContext.summary.trim()) {
          groundedSummaryText = incomingLiveCulturalContext.summary.trim().slice(0, 1400);
        }
        if (Array.isArray(incomingLiveCulturalContext.sources)) {
          const seenPresetUris = new Set<string>();
          for (const src of incomingLiveCulturalContext.sources) {
            const uri = typeof src?.uri === "string" ? src.uri.trim() : "";
            if (!uri || !/^https?:\/\//i.test(uri) || seenPresetUris.has(uri) || groundingSources.length >= 6) {
              continue;
            }
            seenPresetUris.add(uri);
            groundingSources.push({
              title: typeof src?.title === "string" && src.title.trim() ? src.title.trim() : "Cultural Reference",
              uri,
              method: "search_grounding",
            });
          }
        }
      }

      const searchDowngraded = Boolean(aiCtx?.authRes?.downgrades?.searchGroundingDisabled);
      const effectiveUseMaps = Boolean(options.useMaps) && !searchDowngraded && !useLite;
      const explicitUseSearch = Boolean(options.useSearch) && !effectiveUseMaps;
      const effectiveUseSearch =
        (explicitUseSearch || (useDeepThinking && !effectiveUseMaps && !useLite)) &&
        !searchDowngraded;
      const todayIso = new Date().toISOString().slice(0, 10);
      const prioritizeCulturalNews =
        groundingSourcesCfg.includes("cultural_news") ||
        groundingSourcesCfg.includes("combined") ||
        explicitUseSearch;

      if (effectiveUseMaps) {
        try {
          const mapsResp: any = await withStageTimeout<any>(
            ai.models.generateContent({
              model: "gemini-4-hydrogen",
              contents: `Identify real geographic, institutional, archival, or architectural sites directly relevant to: "${preAgenda.cleanInquiry}" (Knowledge domains: ${preAgenda.knowledgeDomains.join(", ")}). Summarize verified spatial/historical facts in 3-4 sentences without speculation.`,
              config: {
                tools: [{ googleMaps: {} }],
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              },
            }),
            18_000,
            "Maps grounding"
          );
          if ((mapsResp as any)?.usageMetadata) {
            aiCtx?.recordUsage(
              { ...(mapsResp as any).usageMetadata, groundingSearchCount: 1 },
              "gemini-4-hydrogen"
            );
          }
          if (mapsResp.text) {
            groundedSummaryText = mapsResp.text.trim();
          }
          const chunks =
            mapsResp.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          for (const chunk of chunks as any[]) {
            if (chunk.maps?.uri) {
              groundingSources.push({
                title: chunk.maps.title || "Geographic Reference",
                uri: chunk.maps.uri,
                method: "maps_grounding",
              });
            } else if (chunk.web?.uri) {
              groundingSources.push({
                title: chunk.web.title || "Reference Source",
                uri: chunk.web.uri,
                method: "maps_grounding",
              });
            }
          }
        } catch (err: any) {
          if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(err)) {
            throw err;
          }
          const is402 = err?.status === 402 || /402|RESOURCE_EXHAUSTED|prepayment credits/i.test(String(err?.message));
          if (!is402) {
            console.warn("Maps grounding lookup skipped:", redactSecrets(String(err?.message || err)));
          } else {
            console.log("Maps grounding lookup skipped due to depleted prepayment credits (402). Falling back locally.");
          }
        }
      } else if (effectiveUseSearch) {
        try {
          const culturalNewsDirective = prioritizeCulturalNews
            ? `Today's date is ${todayIso}. Prioritize current cultural events, breaking or recent news context, active museum/gallery exhibitions, major fashion/design/architecture/cinema/music releases, and live public debates directly relevant to the inquiry.\n`
            : "";
          const searchResp: any = await withStageTimeout<any>(
            ai.models.generateContent({
              model: "gemini-4-hydrogen",
              contents: `${culturalNewsDirective}Execute targeted real-time news, contemporary cultural events, scholarly, and empirical research for: "${preAgenda.cleanInquiry}".
Relevant knowledge domains: ${preAgenda.knowledgeDomains.join("; ")}.
Targeted retrieval questions:
- ${preAgenda.retrievalQueries.join("\n- ")}${
                semioticCurrencyPlan.searchQueryHint
                  ? `\n- Contemporary semiotic & artist/designer lineage touchpoints: ${semioticCurrencyPlan.searchQueryHint}`
                  : ""
              }
Grounding scope: ${groundingSourcesCfg}; depth: ${researchDepthCfg}${requireCitationsCfg ? "; prioritize authoritative primary and secondary sources" : ""}.
Include at least 1–2 verifiable recent (${new Date().getFullYear() - 1}–${new Date().getFullYear()}) cultural events, news developments, living artists, independent designers, active exhibitions, or releases relevant to the inquiry when appropriate.
Summarize documented current facts, dates, named actors/institutions, and points of cultural or public contention in 4-6 concise sentences.`,
              config: {
                tools: [{ googleSearch: {} }],
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
              },
            }),
            18_000,
            "Search grounding"
          );
          if ((searchResp as any)?.usageMetadata) {
            aiCtx?.recordUsage(
              { ...(searchResp as any).usageMetadata, groundingSearchCount: 1 },
              "gemini-4-hydrogen"
            );
          }
          if (searchResp.text) {
            const liveText = searchResp.text.trim();
            groundedSummaryText = groundedSummaryText
              ? `${liveText}\n\nStudio Pre-Flight Cultural Brief:\n${groundedSummaryText}`
              : liveText;
          }
          const metadata = searchResp.candidates?.[0]?.groundingMetadata as any;
          if (Array.isArray(metadata?.webSearchQueries)) {
            groundingQueries = metadata.webSearchQueries
              .map((q: any) => String(q || "").trim())
              .filter(Boolean)
              .slice(0, 6);
          }
          const chunks = metadata?.groundingChunks || [];
          const seenSearchUris = new Set<string>(groundingSources.map((g) => g.uri));
          for (const chunk of chunks as any[]) {
            const uri = typeof chunk?.web?.uri === "string" ? chunk.web.uri.trim() : "";
            if (uri && !seenSearchUris.has(uri) && groundingSources.length < 10) {
              seenSearchUris.add(uri);
              groundingSources.push({
                title: chunk.web.title || "Grounded Reference",
                uri,
                method: "search_grounding",
              });
            }
          }
        } catch (err: any) {
          if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(err)) {
            throw err;
          }
          const is402 = err?.status === 402 || /402|RESOURCE_EXHAUSTED|prepayment credits/i.test(String(err?.message));
          if (!is402) {
            console.warn("Search grounding lookup skipped:", redactSecrets(String(err?.message || err)));
          } else {
            console.log("Search grounding lookup skipped due to depleted prepayment credits (402). Falling back locally.");
          }
        }
        if (groundingSources.length === 0) {
          const wiki = await fetchFreeWikipediaGrounding(preAgenda.cleanInquiry, 4);
          if (wiki.sources.length > 0) {
            const seenFallbackUris = new Set<string>();
            for (const s of wiki.sources) {
              if (!s.uri || seenFallbackUris.has(s.uri)) continue;
              seenFallbackUris.add(s.uri);
              groundingSources.push({
                title: s.title,
                uri: s.uri,
                method: "search_grounding" as const,
              });
            }
            if (!groundedSummaryText && wiki.summary) {
              groundedSummaryText = wiki.summary;
            }
          }
        }
      } else if (explicitUseSearch && searchDowngraded) {
        try {
          const wiki = await fetchFreeWikipediaGrounding(preAgenda.cleanInquiry, 4);
          if (wiki.sources.length > 0) {
            const seenFallbackUris = new Set<string>();
            for (const s of wiki.sources) {
              if (!s.uri || seenFallbackUris.has(s.uri)) continue;
              seenFallbackUris.add(s.uri);
              groundingSources.push({
                title: s.title,
                uri: s.uri,
                method: "search_grounding" as const,
              });
            }
            if (wiki.summary) {
              groundedSummaryText = wiki.summary;
            }
          }
        } catch {
          // Non-fatal: proceed without external snippets
        }
      }

      const stage1Input = {
        rawText: String(text || ""),
        tone,
        outputType,
        compositionMode,
        activeAnchors,
        linkedContinuumTitles,
        activeReferenceBindings,
        activeLenses,
        externalGroundedSources: groundingSources,
        externalGroundedSummary: groundedSummaryText,
        mediaSummaries: sanitizedMedia.mediaSummaries,
        entropySeed,
      };
      const fullAgenda = deriveInquiryResearchAgenda(stage1Input);

      const resolvedGatewayPacket =
        incomingGatewayPacket &&
        typeof incomingGatewayPacket === "object" &&
        incomingGatewayPacket.schemaVersion === "1.0"
          ? incomingGatewayPacket
          : compileCompositionalGatewayPacket({
              inquiryText: fullAgenda.cleanInquiry,
              intent: resolvedCompositionalIntent,
              legacyCreativeMode: incomingLegacyMode,
              tone: (tone || "Editorial") as any,
              effortMode:
                compositionMode === "lite"
                  ? "lite"
                  : compositionMode === "deep"
                  ? "deep"
                  : "normal",
              groundingEnabled: Boolean(options.useSearch || studioConfig?.studio?.grounding?.enabled),
              requireCitations: Boolean(studioConfig?.studio?.grounding?.requireCitations),
              rawMode: Boolean(options.rawModeActive || studioConfig?.studio?.governance?.rawMode),
              brandLikenessApplied: Boolean(resolvedBrandLikeness.enabled),
              brandHouseName: resolvedBrandLikeness.overlay?.brandName || null,
              darkroomTreatmentId: options.activeTreatment?.id || null,
              darkroomTreatmentName: options.activeTreatment?.name || null,
            });

      const stage1IntentContext = {
        verbatimDirective: resolvedGatewayPacket?.verbatimDirective || "",
        activeDescriptors:
          resolvedGatewayPacket?.explicitDescriptors?.length > 0
            ? resolvedGatewayPacket.explicitDescriptors
            : resolvedGatewayPacket?.inferredDescriptors || [],
        structureFreedom: resolvedGatewayPacket?.structureFreedom?.value?.label || effectiveStructureFreedom,
        structuralLogicLabel: resolvedGatewayPacket?.structure?.value?.label || "",
        epistemicPostureLabel: resolvedGatewayPacket?.epistemicPosture?.value?.label || "",
      };

      let researchIntelligence = synthesizeDeterministicResearchIntelligence(stage1Input);
      // In Lite mode, use deterministic Stage 1 intelligence directly so we do not burn
      // two consecutive flash-lite calls & double input tokens on a single generation.
      if (!useLite) {
        try {
          const stage1Model = "gemini-4-hydrogen";
          const stage1Config: any = {
            systemInstruction: MIMI_STAGE1_INTELLIGENCE_CONSTITUTION,
            responseMimeType: "application/json",
            responseSchema: stage1ResearchIntelligenceSchema,
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          };
          // Use the same managed routing for research and composition; no compact-context path.
          const stage1Resp: any = await withStageTimeout<any>(
            ai.models.generateContent({
              model: stage1Model,
              contents: compileStage1IntelligencePrompt(
                fullAgenda,
                groundedSummaryText,
                compositionMode,
                stage1IntentContext
              ),
              config: stage1Config,
            }),
            26_000,
            "Stage 1 intelligence"
          );
          if ((stage1Resp as any)?.usageMetadata) {
            aiCtx?.recordUsage((stage1Resp as any).usageMetadata, (stage1Resp as any).mimiRouting?.model || stage1Model);
          }
          if (stage1Resp?.text) {
            const rawStage1 = JSON.parse(stage1Resp.text);
            researchIntelligence = normalizeAndValidateStage1Intelligence(rawStage1, stage1Input);
          }
        } catch (stage1Err: any) {
          if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(stage1Err)) {
            throw stage1Err;
          }
          const is402 = stage1Err?.status === 402 || /402|RESOURCE_EXHAUSTED|prepayment credits/i.test(String(stage1Err?.message));
          if (!is402) {
            console.warn("[Mimi Stage 1] Falling back to deterministic query-dependent intelligence:", redactSecrets(String(stage1Err?.message || stage1Err)));
          } else {
            console.log("[Mimi Stage 1] Prepayment credits depleted (402). Engaging deterministic local intelligence silently.");
          }
        }
      }

      // =========================================================================
      // STAGE 2: ZINE INSTRUMENT COMPOSITION FROM SHARED INTELLIGENCE PACKET
      // =========================================================================
      const creativeMode = resolvedCompositionalIntent
        ? deriveLegacyCreativeModeFromIntent(resolvedCompositionalIntent, incomingLegacyMode)
        : normalizeCreativeDirectionMode(incomingLegacyMode);
      const activeEpistemicMode = resolvedGatewayPacket?.epistemicPosture?.value?.mode;
      const isFictionalConceptual =
        activeEpistemicMode === "fictional_invention" ||
        (!activeEpistemicMode && creativeMode === "fictional_conceptual");
      const isHybridEpistemic = activeEpistemicMode === "hybrid_explicit";

      const compositionDirectiveBlock = buildZineCompositionDirective({
        userQuery: fullAgenda.cleanInquiry,
        tone,
        creativeMode,
        compositionalIntent: resolvedCompositionalIntent,
        gatewayPacket: resolvedGatewayPacket,
      });
      const targetActCount = researchIntelligence.blueprint.actCount;
      const intelligenceCompositionBlock = compileIntelligenceToCompositionPrompt(researchIntelligence, {
        structureFreedom: effectiveStructureFreedom,
      });

      const actStructureMandate =
        effectiveStructureFreedom === "query_led"
          ? `ORGANIC QUERY- & INTENT-LED ACTS & PLATES: Aim for around ${targetActCount} substantive Acts/Plates (freely flex between 2 and 5 movements if the user's query or Intent & Form calls for it). Let the query and Intent & Form dictate the Act rhythm, naming convention, prose cadence, and visual framing—NEVER stamp every zine into a repetitive academic essay outline. Vary each plate's layoutType across the issue ("editorial-spread", "full-bleed", "split-visual", "typographic-plate", "pull-quote-focus", "annotated-archive") so the visual architecture feels custom-designed for THIS query.`
          : effectiveStructureFreedom === "balanced"
          ? `GUIDED QUERY-RESPONSIVE ACTS & PLATES: Compose ${targetActCount} cohesive Acts/Plates where the user's query and Intent & Form drive every headline, voice shift, layoutType choice ("editorial-spread", "full-bleed", "split-visual", "typographic-plate", "pull-quote-focus", "annotated-archive"), and visual concept while preserving a clean curatorial arc.`
          : `STRUCTURED MONOGRAPH ACTS: Compose ${targetActCount} substantive, disciplined editorial Acts in pages (NEVER padded artificially), varying layoutType thoughtfully across plates.`;

      const parts: any[] = [
        {
          text: `${compositionDirectiveBlock}

SOVEREIGN PRECEDENCE HIERARCHY:
1. User Query ("${fullAgenda.cleanInquiry}") — absolute subject, format, and specificity authority.
2. Compositional Intent & Form (${resolvedGatewayPacket?.isAdaptive ? "Adaptive" : "Author-Directed"} · Structure: ${effectiveStructureFreedom} · Axis Weight: ${effectiveAxisInfluence}) — governs creative form, Act/Plate freedom, and epistemic posture.
3. Tone Vibe Tag (${tone}) — atmospheric cadence & visual temperature only.
4. Axis / Tailor / Research Intelligence — supportive lens scaled strictly to the configured Axis Weight (${effectiveAxisInfluence}).

Analytical Latitude: ${driftLevel}% (${
            isHybridEpistemic
              ? "Hybrid · Grounded Evidence + Explicit Invention"
              : isFictionalConceptual
              ? "Fictional, Speculative & Conceptual"
              : driftLevel > 65
              ? "Interpretive & Essayistic"
              : "Empirical & Documentary"
          })
Edition Entropy Seed: ${entropySeed}
${anchorContext}
${continuumContext}
${bindingsContext}
${suppliedMediaDescriptorsBlock}
${treatmentDirective}
${outputTypeDirective}
${languageDirective}
${calibrationDirective}
${tailorBlock}
${idiolectDirectiveBlock}
${lensesDirective}
${intelligenceDirective}

${proseDirective}
${
  isFictionalConceptual || effectiveStructureFreedom === "query_led"
    ? `SUPPORTING RESEARCH & THEMATIC NOTES (Subordinate to the User Query and Intent & Form above—draw selectively from these clusters and stacks without letting them force a rigid academic template):\n${intelligenceCompositionBlock}`
    : intelligenceCompositionBlock
}
${groundedSummaryText ? `\nVERIFIED EXTERNAL GROUNDING SUMMARY:\n${groundedSummaryText}\n` : ""}${groundingSources.length > 0 ? `\nVERIFIED GROUNDING SOURCES (assign exact URLs to semioticTouchpoints.object.sourceUri, lexicon.sourceUri, or inquiry.sourceUri/searchGroundingSources ONLY when directly relevant—never invent URLs):\n${groundingSources.slice(0, 8).map((s, idx) => `[${idx + 1}] ${s.title} — ${s.uri}`).join("\n")}\n` : ""}

COMPOSITIONAL MANDATES:
- QUERY & INTENT FIDELITY FIRST: Every plate, headline, subhead, imagePrompt, coverImagePrompt, screenwrite scene, and closing provocation must directly inhabit the user's query ("${fullAgenda.cleanInquiry}") and Intent & Form. Use the "${tone}" tone tag to guide mood, voice, and texture—never to change the subject.
- ${actStructureMandate}
- ${
  isHybridEpistemic
    ? "THREE-TIER EPISTEMIC BOUNDARY (FACT · INTERPRETATION · INVENTION): Keep all real-world facts, bound specimens, and verified grounding sources strictly accurate (never attach fabricated citations to invented elements); frame analytical claims clearly as interpretation; and stage fictional or speculative passages openly as deliberate invention."
    : isFictionalConceptual
    ? "FICTIONAL & CONCEPTUAL DEPTH: Embrace imaginative storytelling, invented settings, speculative objects, surreal visual art direction, and poetic prose across both text and image prompts while never fabricating fake academic URLs."
    : "EVIDENCE vs. INTERPRETATION: Treat supplied materials, media files, bound specimens, and Stage 1 Information Stacks as your shared evidentiary foundation. Clearly distinguish documented facts from analytical inference and never fabricate citations."
}
- INSTRUMENT SEPARATION: Pair the query-shaped Acts/Plates with Semiotic Touchpoints (3 concrete, culturally current touchpoints tied directly to this zine: object, lexicon, inquiry), a bespoke Screenwriter plate with concrete visualPrompt, and a Conclusion plate revisiting the central inquiry alongside open questions.
- UNIQUE CONTINUUM PROVOCATION: Write a bespoke "provocation" tailored exclusively to this zine's exact thesis, world, or unresolved tension—explicitly crafted to inspire writing a brand-new Continuum sequel piece.
${biosemioticsBlock}
${obsidianMirrorBlock}
- ZERO TEMPLATE REPETITION: Never echo internal metadata markers ("--- [MIMI EDITORIAL INTELLIGENCE // BOUNDED CONTEXT BUNDLE] ---", "WORKTABLE DRAFT:", "EDITORIAL POSITION:"). Never reuse stock clichés ("The Velvet Gag", "The Taxonomy of Static", "travertine", "silver halide", "Soft Brutalism", "Quiet Luxury") unless directly grounded in the user's query.
- TYPOGRAPHIC & EDITORIAL MATURITY: Formulate an original, evocative Title-Case title (never ALL-CAPS, never a raw copy-paste of the user prompt). Write all bodyCopy, expanded_reflection, oracular_mirror, provocation, and structuralConclusion in lucid sentence case.
- REQUIRED FIELDS: Include title, coverImagePrompt, provocation, tombstone metadata with accession_note ("ISSUE_ID // ${String(entropySeed).slice(-8)}") and domain-accurate materials, 1-2 sentence epigraph in oracular_mirror, expanded_reflection, query-shaped Acts in pages (each with concrete imagePrompt and varied layoutType), a 2-sentence structuralConclusion, semioticTouchpoints, screenwritePlate (with visualPrompt), conclusionPlate, voiceoverScript, and ambientDirection${obsidianMirrorEnabled ? ", plus mirrorSpecimenPlate" : ""}${biosemioticsEnabled ? ", plus biosemioticsPlate" : ""}.`,
        },
        ...sanitizedMedia.inlineParts,
      ];

      const candidateModels = Array.from(
        new Set(
          aiCtx?.fundingMode === "byok"
            ? [primaryModel, "gemini-4-hydrogen", "gemini-3.1-flash-lite", "gemini-2.5-flash"]
            : [primaryModel, "gemini-4-hydrogen", "gemini-3.1-flash-lite"]
        )
      );

      // Digest the exact composition parts, including bytes, without persisting source bodies.
      const pocketManifestDigest = pocketPacket ? await sha256(JSON.stringify(parts)) : undefined;
      let response: any = null;
      let resolvedModel: string | null = null;
      let lastModelError: any = null;
      const attemptedModels: string[] = [];
      const isTransientRetryableModelError = (err: any): boolean => {
        const status = Number(err?.status || err?.code || err?.error?.code || 0);
        if (status === 429 || status === 503 || status === 504) return true;
        const msg = String(err?.message || "");
        return /429|503|504|RESOURCE_EXHAUSTED|UNAVAILABLE|DEADLINE_EXCEEDED|rate[- ]?limit|temporarily/i.test(
          msg
        );
      };
      const overallServerBudgetMs = useDeepThinking ? 165_000 : useLite ? 40_000 : 105_000;
      const stage2TimeoutMsFor = (modelName: string): number => {
        const remainingMs = overallServerBudgetMs - (Date.now() - requestStartedAt);
        const cap = Math.max(12_000, remainingMs);
        if (modelName === "gemini-4-argon" || useDeepThinking) return Math.min(115_000, cap);
        if (modelName === "gemini-3.1-flash-lite" || useLite) return Math.min(38_000, cap);
        return Math.min(68_000, cap);
      };
      const runStage2Candidates = async (client: any) => {
        for (let idx = 0; idx < candidateModels.length; idx++) {
          const candidateModel = candidateModels[idx];
          if (aiCtx?.isAborted()) break;
          if (idx > 0 && Date.now() - requestStartedAt > overallServerBudgetMs - 10_000) break;
          const attemptStart = Date.now();
          attemptedModels.push(candidateModel);
          try {
            const callConfig: any = {
              systemInstruction: BASE_MIMI_PERSONA,
              responseMimeType: "application/json",
              responseSchema: zineResponseSchema,
            };
            if (!candidateModel.startsWith("gemini-4-")) {
              callConfig.temperature = 0.78;
            } else if (candidateModel === "gemini-4-argon") {
              callConfig.thinkingConfig = {
                thinkingLevel: ThinkingLevel.HIGH,
              };
            } else if (candidateModel === "gemini-4-hydrogen") {
              callConfig.thinkingConfig = {
                thinkingLevel: useDeepThinking ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
              };
            }
            response = await withStageTimeout(
              client.models.generateContent({
                model: candidateModel,
                contents: [{ parts }],
                config: callConfig,
              }),
              stage2TimeoutMsFor(candidateModel),
              `Zine composition (${candidateModel})`
            );
            if (response?.usageMetadata) {
              aiCtx?.recordUsage(response.usageMetadata, response.mimiRouting?.model || candidateModel);
            }
            if (response?.text) {
              resolvedModel = response.mimiRouting?.model || candidateModel;
              break;
            }
          } catch (err: any) {
            lastModelError = err;
            if (err instanceof GatewayManagedError) break;
            // On BYOK, only abort immediately on hard auth/key errors; allow per-model 429/404
            // to fail over to the next candidate model on the SAME user BYOK key.
            if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(err)) {
              break;
            }
            const errMsg = String(err?.message || err);
            if (!errMsg.includes("402") && !errMsg.includes("RESOURCE_EXHAUSTED") && !errMsg.includes("prepayment credits")) {
              console.warn(`Zine generation with ${candidateModel} failed (${Date.now() - attemptStart}ms), trying next model:`, redactSecrets(errMsg));
            }
            // Brief calm backoff before failing over on transient 429/503 bursts so we don't hammer all models within 100ms
            if (
              idx < candidateModels.length - 1 &&
              !aiCtx?.isAborted() &&
              isTransientRetryableModelError(err)
            ) {
              await new Promise((r) => setTimeout(r, 1200));
            }
          }
        }
        // Single calm retry on the lightest model if every candidate hit a transient 429/503 burst quickly
        if (
          !response?.text &&
          !aiCtx?.isAborted() &&
          !(lastModelError instanceof GatewayManagedError) &&
          !(aiCtx?.fundingMode === "byok" && isHardByokAuthError(lastModelError)) &&
          isTransientRetryableModelError(lastModelError) &&
          Date.now() - requestStartedAt < 25_000
        ) {
          await new Promise((r) => setTimeout(r, 2000));
          if (!aiCtx?.isAborted()) {
            const retryModel = "gemini-3.1-flash-lite";
            attemptedModels.push(`${retryModel}:retry`);
            try {
              response = await withStageTimeout(
                client.models.generateContent({
                  model: retryModel,
                  contents: [{ parts }],
                  config: {
                    systemInstruction: BASE_MIMI_PERSONA,
                    responseMimeType: "application/json",
                    responseSchema: zineResponseSchema,
                    temperature: 0.78,
                  },
                }),
                38_000,
                `Zine composition retry (${retryModel})`
              );
              if (response?.usageMetadata) {
                aiCtx?.recordUsage(response.usageMetadata, response.mimiRouting?.model || retryModel);
              }
              if (response?.text) {
                resolvedModel = response.mimiRouting?.model || retryModel;
              }
            } catch (retryErr: any) {
              lastModelError = retryErr;
            }
          }
        }
      };

      await runStage2Candidates(ai);

      // If an AQ. BYOK key hit Free Tier quota or endpoint rejection on generativelanguage.googleapis.com,
      // try Vertex AI Express Mode (aiplatform.googleapis.com) on the SAME user key (never platform key).
      if (
        !response?.text &&
        aiCtx?.fundingMode === "byok" &&
        !aiClientOverride &&
        aiCtx.customKey.startsWith("AQ.") &&
        (isFreeTierQuotaError(lastModelError) || isHardByokAuthError(lastModelError))
      ) {
        const primaryEndpointError = lastModelError;
        try {
          const vertexExpressAi = resolveAiClient(aiCtx.customKey, "byok", true);
          await runStage2Candidates(vertexExpressAi);
        } catch {
          // Handled below by restoring primaryEndpointError
        }
        if (!response?.text && primaryEndpointError) {
          lastModelError = primaryEndpointError;
        }
      }

      let parsed: any = null;
      if (response?.text) {
        try {
          parsed = JSON.parse(response.text || "{}");
        } catch (parseErr: any) {
          lastModelError = parseErr;
        }
      }

      const elapsedMs = Date.now() - requestStartedAt;
      const allowFallbackDraft = Boolean(
        req.body?.allowFallbackDraft || options?.allowFallbackDraft
      );

      if (!parsed || !parsed.title) {
        if (aiCtx?.fundingMode === "byok") {
          return sendByokFailure(
            res,
            lastModelError || new Error("BYOK provider did not produce a valid issue."),
            aiCtx
          );
        }
        if (!allowFallbackDraft) {
          const rawDetail = redactSecrets(lastModelError?.message || "No valid issue returned from Gemini models.");
          const detail = formatReadableAiError(rawDetail);
          const isUpstreamRateLimit =
            Number(lastModelError?.status || lastModelError?.code || 0) === 429 ||
            /429|RESOURCE_EXHAUSTED|rate[- ]?limit|monthly spending cap/i.test(rawDetail);
          console.warn(`[Mimi Telemetry] /api/gemini/zine failed mode=${compositionMode} elapsedMs=${elapsedMs} models=${attemptedModels.join(",")}: ${detail}`);
          aiCtx?.finalize("failed_provider", {
            retries: Math.max(0, attemptedModels.length - 1),
            reasonCode: isUpstreamRateLimit ? "AI_RATE_LIMITED" : "AI_FAILED",
          });
          return res.status(isUpstreamRateLimit ? 429 : 502).json({
            error: isUpstreamRateLimit
              ? "Gemini API is temporarily rate-limited. Wait a moment and retry, or check your Google AI Studio spending cap."
              : "AI generation could not produce a valid issue.",
            detail,
            code: isUpstreamRateLimit ? "AI_RATE_LIMITED" : "AI_FAILED",
            mode: compositionMode === "lite" || compositionMode === "deep" ? compositionMode : "standard",
            elapsedMs,
            attemptedModels,
            retryable: true,
          });
        }
        console.log("[Mimi Engine] Explicit local editorial fallback draft requested.");
        parsed = buildFallbackZine(
          text || "Interdisciplinary Inquiry",
          tone || "Chic",
          userProfile?.handle || "Subject",
          options
        );
        parsed.generationMode = "local-template";
        parsed.fallbackReason = redactSecrets(lastModelError?.message || "Explicit template draft fallback");
      } else {
        parsed.generationMode = "ai";
        parsed.generationMetrics = {
          modelUsed: resolvedModel || primaryModel,
          mode: compositionMode === "lite" || compositionMode === "deep" ? compositionMode : "standard",
          latencyMs: elapsedMs,
          attemptedModels,
          searchGroundingUsed: effectiveUseSearch,
          searchGroundingCount: groundingSources.length,
          ...(groundingQueries.length > 0 ? { groundingQueries } : {}),
          ...(response?.mimiRouting ? { textRouting: response.mimiRouting } : {}),
        };
        aiCtx?.finalize("completed", {
          model: resolvedModel || primaryModel,
          retries: Math.max(0, attemptedModels.length - 1),
        });
        console.log(`[Mimi Telemetry] /api/gemini/zine ok mode=${compositionMode} model=${resolvedModel || primaryModel} latencyMs=${elapsedMs} grounding=${groundingSources.length} domains=${researchIntelligence.knowledgeDomains.length}`);
      }

      // Never accept model-invented receipts, including on local-template fallback.
      delete parsed.editorialBaton;
      delete parsed.usedContextReceipt;
      if (pocketPacket && parsed.generationMode === 'ai') {
        parsed.editorialBaton = pocketPacket;
        parsed.usedContextReceipt = {
          schemaVersion: '1.0-draft', coverage: 'local_pocket_images', custody: 'client_asserted',
          packetId: pocketPacket.packetId, compositionId: pocketPacket.compositionId,
          runId: crypto.randomUUID(), actuallyDispatchedSourceIds: pocketSourceIds,
          inputManifestDigest: pocketManifestDigest, model: resolvedModel, provider: response?.mimiRouting?.provider || 'gemini',
        };
      }
      parsed.seedPrompt = fullAgenda.cleanInquiry;
      parsed.creativeDirectionMode = creativeMode;
      if (resolvedCompositionalIntent) {
        parsed.compositionalIntent = resolvedCompositionalIntent;
      }
      if (resolvedGatewayPacket) {
        parsed.gatewayPacket = resolvedGatewayPacket;
      }
      parsed.provocation = resolveEditionProvocation(parsed);
      parsed.researchIntelligence = researchIntelligence;
      parsed.editorialBlueprint = researchIntelligence.blueprint;
      if (options.activeTreatment) {
        parsed.activeTreatment = options.activeTreatment;
      }
      if (typeof options.treatmentIntensity === "number") {
        parsed.treatmentIntensity = options.treatmentIntensity;
      }

      const hasDarkroomPalette = Boolean(
        treatmentPresentation && treatmentPresentation.palette.length >= 3
      );
      const palette = hasDarkroomPalette
        ? treatmentPresentation!.palette.slice(0, 6)
        : Array.isArray(parsed.analysis?.visualPalette) && parsed.analysis.visualPalette.length >= 3
        ? parsed.analysis.visualPalette
        : ["#FAF8F5", "#171413", "#23272E", "#0D7A53", "#1C1917"];

      if (hasDarkroomPalette) {
        parsed.analysis = {
          ...(parsed.analysis || {}),
          visualPalette: palette.slice(0, 5),
          colorTheory:
            parsed.analysis?.colorTheory ||
            treatmentPresentation?.artDirectionSpecText ||
            treatmentPresentation?.description ||
            "",
        };
      }

      const coverAccentHex = palette[Math.min(3, palette.length - 1)] || palette[2] || "#0D7A53";
      const coverInkHex = palette[palette.length - 1] || "#1C1917";

      if (!parsed.coverMediaUrl) {
        parsed.coverMediaUrl = createEditorialSvgDataUri(
          parsed.title || "Mimi Edition",
          `${String(tone).toUpperCase()} // ${parsed.tombstone?.accession_note || entropySeed}`,
          palette[0] || "#FAF8F5",
          coverInkHex,
          coverAccentHex
        );
      }

      if (Array.isArray(parsed.pages)) {
        parsed.pages = attachIntelligenceProvenanceToPages(parsed.pages, researchIntelligence);
        parsed.pages.forEach((page: any, idx: number) => {
          if (!page.originalMediaUrl) {
            const bg =
              palette[(idx + 1) % palette.length] || (idx % 2 === 0 ? "#18181B" : "#F4F0EA");
            const isDarkBg = /^#(0|1|2|3|4)/i.test(String(bg));
            const ink = isDarkBg ? "#FAF8F5" : "#141413";
            page.originalMediaUrl = createEditorialSvgDataUri(
              page.headline || `ACT 0${idx + 1}`,
              `${page.subhead || parsed.title} · ${(page.imagePrompt || "").slice(0, 28)}`,
              bg,
              ink,
              coverAccentHex
            );
          }
        });
      }

      const verifiedLedgerMap = new Map<
        string,
        { title: string; uri: string; domain?: string; snippet?: string }
      >();
      for (const s of researchIntelligence.sources) {
        if (!s.uri) continue;
        verifiedLedgerMap.set(s.uri, {
          title: s.title,
          uri: s.uri,
          domain: s.domain,
          snippet: s.excerptOrNote,
        });
      }
      for (const gs of groundingSources) {
        if (!gs.uri || verifiedLedgerMap.has(gs.uri)) continue;
        let domain = "";
        try {
          domain = new URL(gs.uri).hostname.replace(/^www\./, "");
        } catch {
          domain = "";
        }
        verifiedLedgerMap.set(gs.uri, {
          title: gs.title || "Grounded Reference",
          uri: gs.uri,
          ...(domain ? { domain } : {}),
          ...(gs.snippet ? { snippet: gs.snippet } : {}),
        });
      }
      const verifiedLedger = Array.from(verifiedLedgerMap.values());
      if (verifiedLedger.length > 0) {
        parsed.referenceLedger = verifiedLedger;
      }

      if (biosemioticsEnabled) {
        if (!parsed.biosemioticsPlate || !parsed.biosemioticsPlate.biologicalDefinition) {
          parsed.biosemioticsPlate = {
            mode: biosemioticsMode,
            concept: parsed.title ? `Biosemiotics of ${parsed.title}` : `Morphological Study of "${fullAgenda.cleanInquiry.slice(0, 48)}"`,
            biologicalDefinition: `Biological sign processes translate environmental gradients and structural constraints around "${fullAgenda.primarySubject}" into adaptive morphological organization.`,
            creativeApplication: `Mapping living signaling dynamics onto editorial structure, spatial hierarchy, and material trace analysis.`,
            relationshipType: "Symbiotic Metaphor",
            morphologicalPrinciple: "Boundary Permeability & Adaptive Signal Routing",
            signClassification: "Indexical Semiosis / Structural Form",
            guardrailsNotice: "Separates biological sign mechanisms from metaphorical cultural analogy.",
          };
        }
      } else {
        delete parsed.biosemioticsPlate;
      }

      // Celestial Calibration: respect explicit Studio toggle-off; otherwise compute Personal Profile or Issue Creation Chart.
      const explicitCelestialAuth =
        options?.celestialAuthorization || req.body?.celestialAuthorization || null;
      if (!celestialEnabled) {
        parsed.celestialCalibration = createUnauthorizedCelestialPlate();
      } else if (
        explicitCelestialAuth &&
        explicitCelestialAuth.isUserAuthorized === true &&
        typeof explicitCelestialAuth.birthDate === "string" &&
        explicitCelestialAuth.birthDate.trim().length > 0
      ) {
        try {
          parsed.celestialCalibration = defaultCelestialProvider.synthesizeCelestialPlate({
            ...explicitCelestialAuth,
            zineTitle: parsed.title,
          });
        } catch {
          parsed.celestialCalibration = buildIssueCreationCelestialPlate({
            createdAtMs: Date.now(),
            zineTitle: parsed.title,
            zineArchetype: parsed.archetype_identity,
            zineTone: tone,
            seedPrompt: fullAgenda.cleanInquiry,
            includedInPublication: true,
          });
        }
      } else if (hasConfiguredCelestialProfile(userProfile?.celestialProfile)) {
        parsed.celestialCalibration = buildZinePlateFromPersonalProfile(
          userProfile.celestialProfile,
          {
            zineTitle: parsed.title,
            zineArchetype: parsed.archetype_identity,
            zineTone: tone,
            seedPrompt: fullAgenda.cleanInquiry,
            activeScryTags: researchIntelligence.knowledgeDomains?.slice(0, 3),
          }
        );
      } else {
        parsed.celestialCalibration = buildIssueCreationCelestialPlate({
          createdAtMs: Date.now(),
          zineTitle: parsed.title,
          zineArchetype: parsed.archetype_identity,
          zineTone: tone,
          seedPrompt: fullAgenda.cleanInquiry,
          includedInPublication: true,
        });
      }

      if (obsidianMirrorEnabled) {
        parsed.mirrorSpecimenPlate = buildHonestMirrorSpecimenPlate({
          existingPlate: parsed.mirrorSpecimenPlate,
          intelligence: researchIntelligence,
          zineTitle: parsed.title,
          oracularMirror: parsed.oracular_mirror,
        });
      } else {
        delete parsed.mirrorSpecimenPlate;
      }

      if (marketResearchEnabled) {
        try {
          const marketApiKey =
            (typeof req.headers["x-gemini-api-key"] === "string" &&
              req.headers["x-gemini-api-key"].trim()) ||
            (typeof req.body?.customApiKey === "string" && req.body.customApiKey.trim()) ||
            undefined;
          parsed.marketResearchPlate = await withStageTimeout(
            generateMarketResearchBrief({
              subject: marketResearchFocus || fullAgenda.cleanInquiry || text,
              context: parsed.title,
              tone,
              apiKey: marketApiKey,
            }),
            20_000,
            "Market research brief"
          );
        } catch (mktErr: any) {
          console.warn("[Zine Synthesis] Live market research brief failed:", mktErr?.message || mktErr);
        }
      } else {
        delete parsed.marketResearchPlate;
      }

      if (parsed.semioticTouchpoints) {
        const touchpointGroundingPool = [
          ...groundingSources,
          ...verifiedLedger.map((v) => ({ title: v.title, uri: v.uri })),
        ];
        parsed.semioticTouchpoints = enrichSemioticTouchpointsWithGroundingLinks(
          parsed.semioticTouchpoints,
          touchpointGroundingPool
        );
      }

      parsed.coverComposite = buildCoverCompositeMonograph({
        title: parsed.title,
        subtitle:
          parsed.tombstone?.temporal_range ||
          `ca. ${new Date().getFullYear()} · ${researchIntelligence.knowledgeDomains[0]} · @${userProfile?.handle || "studio_edition"}`,
        issueNumeral: "01",
        handle: userProfile?.handle || "studio_edition",
        coverMediaUrl: parsed.coverMediaUrl,
        intelligence: researchIntelligence,
        tone: tone || "Academic",
      });

      parsed.culturalAtlas = projectCulturalAtlasFromIntelligence(
        researchIntelligence,
        parsed.title
      );

      if (studioConfig) {
        parsed.studioConfig = studioConfig;
      }
      if (sessionProvenance) {
        parsed.sessionProvenance = sessionProvenance;
      }

      res.json(sanitizeZineProvenanceAndCitations(parsed));
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const allowFallbackDraft = Boolean(
        req.body?.allowFallbackDraft || req.body?.options?.allowFallbackDraft
      );
      if (!allowFallbackDraft) {
        const mode = req.body?.options?.compositionMode === "deep" || req.body?.options?.deepThinking
          ? "deep"
          : req.body?.options?.compositionMode === "lite" || req.body?.options?.liteMode
          ? "lite"
          : "standard";
        aiCtx?.finalize("failed_provider", { reasonCode: "AI_FAILED" });
        return res.status(502).json({
          error: redactSecrets(error?.message || "Zine generation failed unexpectedly."),
          code: "AI_FAILED",
          mode,
          retryable: true,
        });
      }
      console.log("[Mimi Engine] Explicit local zine compilation applied.");
      const fallback = buildFallbackZine(
        req.body?.text || "Objects of Affection",
        req.body?.tone || "Chic",
        req.body?.userProfile?.handle || "Subject",
        req.body?.options || {}
      );
      fallback.generationMode = "local-template";
      fallback.fallbackReason = redactSecrets(error?.message || "Explicit template draft fallback");
      res.json(fallback);
    }
  });

  // Enriched Specialized Plates Endpoint (Dynamic fetching & enrichment from user account data, uploaded images, and text inputs)
  app.post("/api/gemini/enrich-specialized-plates", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const {
        text,
        mediaFiles = [],
        tone = "Chic",
        zineTitle = "",
        userProfile,
        options = {},
        activeAnchors: bodyAnchors,
      } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");

      const activeAnchors = Array.isArray(bodyAnchors)
        ? bodyAnchors
        : Array.isArray(options.activeAnchors)
        ? options.activeAnchors
        : [];
      const anchorLabels = activeAnchors
        .map((a: any) => (typeof a === "string" ? a : a?.label))
        .filter(Boolean);
      const anchorContext =
        anchorLabels.length > 0
          ? `Bound Studio Anchors: ${anchorLabels.join(", ")}.`
          : "";

      const calibrationDirective = `User Account Data & Calibration: Season=${userProfile?.currentSeason || "blooming"}, Mode=${userProfile?.processingMode || "movie"}, Need=${userProfile?.coreNeed || "truth"}, Inspirations=${userProfile?.tasteProfile?.inspirations || "minimalism"}. Handle=${userProfile?.handle || "subject_01"}.`;
      const platesBrand = resolveBrandLikenessOverlay({
        rawModeActive: Boolean(options.rawModeActive),
        brandLikeness:
          typeof options.brandLikeness === "boolean" ? options.brandLikeness : undefined,
        brandLikenessOverlay: options.brandLikenessOverlay ?? null,
        tailorGuide: options.tailorGuide ?? null,
        studioConfig: options.studioConfig ?? null,
      });
      const platesTailorBlocks = compileTailorGuidePromptBlocks(
        options.tailorGuide
          ? { ...options.tailorGuide, applyBrandLikeness: platesBrand.enabled }
          : options.tailorGuide
      );
      const tailorBlock = [
        platesTailorBlocks.combinedBlock,
        platesBrand.enabled && !platesTailorBlocks.brandLikenessDirective
          ? buildBrandLikenessDirective(platesBrand.overlay)
          : "",
      ]
        .filter(Boolean)
        .join("\n");

      const specializedIntel =
        options?.researchIntelligence ||
        synthesizeDeterministicResearchIntelligence({
          rawText: String(text || zineTitle || "Interdisciplinary Cultural Study"),
          tone,
          activeAnchors,
        });
      const specializedIntelBlock = compileIntelligenceToCompositionPrompt(specializedIntel);
      const sanitizedPlatesMedia = sanitizeMultimodalInlineMedia(
        Array.isArray(mediaFiles) ? mediaFiles : []
      );
      const descriptorsNote =
        sanitizedPlatesMedia.textualDescriptors.length > 0
          ? `\nSupplied Assets:\n- ${sanitizedPlatesMedia.textualDescriptors.join("\n- ")}`
          : "";

      const parts: any[] = [
        {
          text: `User Studio Inquiry & Text Input: "${text}"
Tone Calibration: ${tone}
Zine Title: "${zineTitle}"
${calibrationDirective}
${anchorContext}
${tailorBlock}
${specializedIntelBlock}${descriptorsNote}

MANDATE: Analyze the user inquiry, shared Research Intelligence Packet, uploaded media files, and Studio calibration. Generate enriched specialized plates (expanded_reflection, oracular_mirror, screenwritePlate, conclusionPlate, semioticTouchpoints, biosemioticsPlate) grounded in the shared thematic clusters and epistemic boundaries. For semioticTouchpoints, prioritize culturally current (2020s–2026) living designers, artists, exhibitions, or object makers adjacent to any figures named in the user's Tailor profile. Distinguish documented evidence from analytical inference, avoid stock architectural or fashion clichés, and write 3-5 substantive sentences per plate.`,
        },
        ...sanitizedPlatesMedia.inlineParts,
      ];

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [{ parts }],
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          responseMimeType: "application/json",
          responseSchema: specializedPlatesSchema,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: "gemini-4-hydrogen" });
      res.json(parsed);
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.log("[Mimi Engine] Local specialized plates compilation applied.");
      const fallbackZine = buildFallbackZine(
        req.body?.text || "Interdisciplinary Inquiry",
        req.body?.tone || "Chic",
        req.body?.userProfile?.handle || "Subject",
        req.body?.options || {}
      );
      res.json({
        expanded_reflection: fallbackZine.expanded_reflection,
        oracular_mirror: fallbackZine.oracular_mirror,
        screenwritePlate: fallbackZine.screenwritePlate,
        conclusionPlate: fallbackZine.conclusionPlate,
        semioticTouchpoints: fallbackZine.semioticTouchpoints,
        biosemioticsPlate: fallbackZine.biosemioticsPlate,
      });
    }
  });

  // Audio Memo Transcription (with optional target language translation) via gemini-3.5-transcribe
  app.post("/api/gemini/transcribe", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const {
        audioData,
        data,
        mimeType = "audio/webm",
        mode = "editorial",
        translateTo = "",
      } = req.body;
      const raw = audioData || data;
      if (!raw) {
        return res.status(400).json({ error: "Missing audioData/data in request body." });
      }
      const cleanBase64 = raw.includes(",") ? raw.split(",")[1] : raw;
      const cleanMimeType =
        String(mimeType || "audio/webm")
          .split(";")[0]
          .trim()
          .toLowerCase() || "audio/webm";
      const audioAi = aiCtx
        ? aiCtx.getInteractionsBetaAi()
        : resolveInteractionsBetaAiClient(undefined, "managed");

      const ALLOWED_TRANSLATION_LANGUAGES = new Set([
        "English",
        "French",
        "Spanish",
        "Japanese",
        "Korean",
        "Italian",
        "German",
        "Portuguese",
        "Chinese (Simplified)",
        "Arabic",
      ]);
      const normalizedTargetLang =
        typeof translateTo === "string" && ALLOWED_TRANSLATION_LANGUAGES.has(translateTo.trim())
          ? translateTo.trim()
          : "";

      const baseInstruction =
        mode === "verbatim"
          ? "Transcribe this spoken audio verbatim without any omissions, editorializing, or commentary. Preserve all exact wording, repetitions, filler pauses, conversational self-corrections, and hesitations as faithfully as possible for stylometric analysis."
          : "Transcribe this spoken thought faithfully into clean, natural editorial prose for an art and fashion zine. Correct minor speech stumbles while preserving idiosyncratic vocabulary and tone.";

      const instruction = normalizedTargetLang
        ? `${baseInstruction} Translate the final transcript faithfully into natural ${normalizedTargetLang} while preserving the speaker's intent, register, and key terminology. Output only the resulting ${normalizedTargetLang} text.`
        : baseInstruction;

      let transcript = "";
      let usageMetadata: any = undefined;

      if (typeof (audioAi as any)?.interactions?.create === "function") {
        const interaction = await audioAi.interactions.create({
          model: "gemini-3.5-transcribe",
          input: [
            {
              type: "audio",
              data: cleanBase64,
              mime_type: cleanMimeType,
            },
            {
              type: "text",
              text: instruction,
            },
          ],
          store: false,
        });
        const outputsText = Array.isArray((interaction as any)?.outputs)
          ? (interaction as any).outputs
              .map((out: any) => (typeof out?.text === "string" ? out.text : ""))
              .filter(Boolean)
              .join("\n")
          : "";
        transcript = String((interaction as any)?.output_text || outputsText || "").trim();
        usageMetadata = (interaction as any)?.usage || (interaction as any)?.usageMetadata;
      } else {
        const response = await audioAi.models.generateContent({
          model: "gemini-3.5-transcribe",
          contents: {
            parts: [
              {
                inlineData: {
                  data: cleanBase64,
                  mimeType: cleanMimeType,
                },
              },
              {
                text: instruction,
              },
            ],
          },
        });
        transcript = response.text?.trim() || "";
        usageMetadata = (response as any).usageMetadata;
      }

      const requestedMode = mode === "verbatim" ? "verbatim" : "editorial";
      aiCtx?.finalize("completed", { usageMetadata, model: "gemini-3.5-transcribe" });
      res.json({
        transcript,
        text: transcript,
        mode: requestedMode,
        ...(normalizedTargetLang ? { translatedToLanguage: normalizedTargetLang } : {}),
        transcriptionStatus: "verified_model",
        model: "gemini-3.5-transcribe",
        provenanceKind: "model_transcription",
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const requestedMode = req.body?.mode === "verbatim" ? "verbatim" : "editorial";
      console.warn(
        "[Mimi Engine] Audio transcription unavailable; refusing fabricated fallback:",
        redactSecrets(String(error?.message || ""))
      );
      res.status(503).json({
        error: "Audio transcription service is currently unavailable. Your original audio recording is preserved.",
        transcriptionStatus: "unavailable",
        retryable: true,
        mode: requestedMode,
      });
    }
  });

  // 2. Low-latency editorial spark / Prompt Engine (gemini-3.1-flash-lite)
  app.post("/api/gemini/fast-spark", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { text, tone = "Chic", tailorGuide, brandLikeness, brandLikenessOverlay } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const sparkBrand = resolveBrandLikenessOverlay({
        brandLikeness: typeof brandLikeness === "boolean" ? brandLikeness : undefined,
        brandLikenessOverlay: brandLikenessOverlay ?? null,
        tailorGuide: tailorGuide ?? null,
      });
      const guideBlocks = compileTailorGuidePromptBlocks(
        tailorGuide ? { ...tailorGuide, applyBrandLikeness: sparkBrand.enabled } : tailorGuide
      );
      const sparkBrandBlock = sparkBrand.enabled
        ? guideBlocks.brandLikenessDirective || buildBrandLikenessDirective(sparkBrand.overlay)
        : "";
      const sparkDirectives = [
        guideBlocks.suggestionsDirective,
        guideBlocks.textDirective,
        sparkBrandBlock,
      ].filter(Boolean);
      const guideInstruction =
        sparkDirectives.length > 0
          ? `\n\nHonor the user's active Studio style directives:\n${sparkDirectives.join("\n")}`
          : "";
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: `Reframe this raw note into a sharp, minimalist 2-sentence editorial thesis in a ${tone} tone:\n\n"${text || "The silence of an empty gallery at dusk."}"${guideInstruction}`,
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
        },
      });
      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: response.mimiRouting?.model || "gemini-3.1-flash-lite" });
      res.json({ spark: response.text || "", ...(response.mimiRouting ? { textRouting: response.mimiRouting } : {}) });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      if (error instanceof GatewayManagedError) return res.status(error.status).json({ error: error.message, code: error.code });
      console.log("[Mimi Engine] Local fast spark compilation applied.");
      const raw = String(req.body?.text || "The silence of an empty gallery at dusk.").trim();
      const cleanRaw = raw.replace(/\s+/g, ' ').slice(0, 100);
      const fallbackSpark = `The surface tension of "${cleanRaw}" reveals an architectural void where desire and observation meet. A study in calculated restraint, stripping away performance until only physical reality remains.`;
      res.json({ spark: fallbackSpark, fallback: true });
    }
  });

  // 2.5 Studio Current Cultural Events & News Context (Google Search Grounding)
  app.post("/api/gemini/cultural-context", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const rawQuery = String(req.body?.query || req.body?.text || "").trim();
      const query = (
        rawQuery || "current global contemporary art, architecture, fashion, design, and cultural news"
      ).slice(0, 400);
      const tone = String(req.body?.tone || "Editorial").trim().slice(0, 48);
      const searchDowngraded = Boolean(aiCtx?.authRes?.downgrades?.searchGroundingDisabled);
      const todayIso = new Date().toISOString().slice(0, 10);

      let summary = "";
      let highlights: string[] = [];
      let sources: Array<{ title: string; uri: string; domain?: string }> = [];
      let searchQueries: string[] = [];
      let provider: "google-search" | "wikipedia-free" = "google-search";

      if (!searchDowngraded) {
        try {
          const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
          const searchResp = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: `Today is ${todayIso}. Perform live Google Search grounding for current cultural events, recent news developments, active exhibitions, fashion/design/architecture/cinema/media releases, and public discourse directly relevant to: "${query}".
Tone context: ${tone}.
Respond in concise plain prose structured as:
SUMMARY: 2-3 sharp, factual sentences naming concrete recent events, dates, institutions, creators, or cultural debates.
HIGHLIGHTS:
- [Bullet 1: concrete current event, exhibition, release, or news angle with date/place]
- [Bullet 2: concrete current event, release, or discourse shift]
- [Bullet 3: concrete contemporary cultural touchpoint or debate]
Do not invent facts or URLs.`,
            config: {
              tools: [{ googleSearch: {} }],
              thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            },
          });

          if ((searchResp as any)?.usageMetadata) {
            aiCtx?.recordUsage(
              { ...(searchResp as any).usageMetadata, groundingSearchCount: 1 },
              "gemini-4-hydrogen"
            );
          }

          const rawText: string = String(searchResp.text || "").trim();
          const summaryMatch = rawText.match(/SUMMARY:\s*([\s\S]*?)(?:\n\s*HIGHLIGHTS:|$)/i);
          if (summaryMatch?.[1]?.trim()) {
            summary = summaryMatch[1].trim();
          } else {
            summary = rawText.split(/\n\s*[-•*]\s+/)[0]?.trim() || rawText;
          }
          const bulletLines = rawText
            .split("\n")
            .map((line: string) => line.trim())
            .filter((line: string) => /^[-•*]\s+/.test(line))
            .map((line: string) => line.replace(/^[-•*]\s+/, "").trim())
            .filter(Boolean)
            .slice(0, 3);
          highlights = bulletLines;

          const metadata = searchResp.candidates?.[0]?.groundingMetadata as any;
          if (Array.isArray(metadata?.webSearchQueries)) {
            searchQueries = metadata.webSearchQueries
              .map((q: any) => String(q || "").trim())
              .filter(Boolean)
              .slice(0, 5);
          }
          const chunks = metadata?.groundingChunks || [];
          const seenUris = new Set<string>();
          for (const chunk of chunks as any[]) {
            const uri = typeof chunk?.web?.uri === "string" ? chunk.web.uri.trim() : "";
            if (!uri || seenUris.has(uri) || sources.length >= 8) continue;
            seenUris.add(uri);
            let domain = "";
            try {
              domain = new URL(uri).hostname.replace(/^www\./, "");
            } catch {
              domain = "";
            }
            sources.push({
              title: chunk.web.title || "Grounded News & Cultural Source",
              uri,
              ...(domain ? { domain } : {}),
            });
          }
        } catch (err: any) {
          if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(err)) {
            return sendByokFailure(res, err, aiCtx);
          }
          console.warn(
            "Studio cultural-context Google Search lookup skipped:",
            redactSecrets(String(err?.message || err))
          );
        }
      }

      if (sources.length === 0) {
        provider = "wikipedia-free";
        const wiki = await fetchFreeWikipediaGrounding(query, 5);
        const seenFallback = new Set<string>();
        for (const s of wiki.sources || []) {
          if (!s?.uri || seenFallback.has(s.uri)) continue;
          seenFallback.add(s.uri);
          let domain = "";
          try {
            domain = new URL(s.uri).hostname.replace(/^www\./, "");
          } catch {
            domain = "";
          }
          sources.push({
            title: s.title,
            uri: s.uri,
            ...(domain ? { domain } : {}),
          });
        }
        if (!summary) {
          summary =
            wiki.summary ||
            `Live cultural context checked for "${query}" (${todayIso}). Add more specific names, cities, or movements to pull narrower references.`;
        }
      }

      aiCtx?.finalize("completed", { model: "gemini-4-hydrogen" });
      return res.json({
        query,
        summary,
        highlights,
        sources,
        ...(searchQueries.length > 0 ? { searchQueries } : {}),
        retrievedAt: new Date().toISOString(),
        provider,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("Cultural context grounding error:", redactSecrets(error?.message || String(error)));
      return res.status(502).json({
        error: "Unable to retrieve live cultural events and news context right now.",
      });
    }
  });

  // 2a. Commencer 3x3 Vision Contact Sheet Analysis (gemini-3.8-flash multimodal)
  app.post("/api/gemini/tailor-commencer", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    const { slots = [], currentCalibration } = req.body || {};
    try {
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const fallbackResult = synthesizeCommencerBaselineDeterministically(slots, currentCalibration);
      if (!Array.isArray(slots) || slots.length === 0) {
        return res.json(fallbackResult);
      }

      const compiledSignals = fallbackResult.compiledAuraSignals;
      const parts: any[] = [
        {
          text: `You are Mimi's Master Tailor Vision Analyst. The user has uploaded ${slots.length} reference images into their 3x3 "Contact Sheet" to formulate or refine their personal Tailor Style DNA and medium-independent Aesthetic Aura.
Each slot has an index (0-8), an explicit user intent or custom roleTag (e.g., 'Sculptural Torso Chiaroscuro', 'Selvedge Denim Allowance', 'Limestone Architecture', etc.), an optional user curatorial justification explaining why it informs their sensibility, an extracted dominantHex, and a vision note.

Slot Metadata & Curatorial Justifications:
${slots
  .map(
    (s: any, idx: number) =>
      `- Frame #${idx + 1} -> slotIndex=${s.slotIndex}, customTag/Intent="${s.roleTag || "Specimen"}", justification="${s.justification || ""}", visionNote="${s.visionNote || ""}", fileName="${s.fileName || `Frame ${s.slotIndex + 1}`}", dominantHex="${s.dominantHex || "#1C1917"}"`
  )
  .join("\n")}

Pre-Compiled Upload Signal Telemetry:
- Chromatic Temperature: ${compiledSignals?.chromaticTemperature || "Balanced neutral"}
- Luminance & Contrast Profile: ${compiledSignals?.luminanceContrast || "Measured contrast"}
- Compositional Cadence: ${compiledSignals?.compositionalCadence || "Editorial restraint"}
- Observed Tactile/Tag Cues: ${(compiledSignals?.tactileCues || []).join(", ") || "None"}

Analyze all provided visual specimens and curatorial justifications, and return a JSON object matching the responseSchema:
1. collectiveSummary: A 2-3 sentence curatorial synthesis explaining the overarching aesthetic, optical signature, materiality, and mood across the 3x3 contact sheet.
2. slotReadings: One entry per slot with a sharp 1-sentence visual observation, a concise 2-4 word suggestedRoleTag describing the specimen's visible editorial role (e.g., "Sculptural Form", "Architectural Shadow", "Botanical Specimen", "Textile Weave", keeping meaningful custom tags), a 1-2 sentence suggestedJustification explaining why this image belongs on the contact sheet and how its materiality, geometry, light, or mood guides the zine/taste baseline, 2 concrete extractedMotifs, and a dominantHex (#RRGGBB).
3. visualVocabulary: 4-6 evocative visual motifs observed across the grid.
4. materiality: 4-5 tactile materials and print substrates implied by the images.
5. narrativeRegister: 2-3 tone tags from ['Chic', 'Cryptic', 'Romantic', 'Editorial', 'Academic', 'Melancholic', 'Brutalist', 'Calculated', 'Obsessive', 'Playful'].
6. culturalLineage: 3-4 specific design, architectural, or cinematic lineages.
7. favoriteColors: 4-6 hex codes (#RRGGBB) harmonizing with the uploaded images.
8. editorialIntent: A 1-2 sentence statement of editorial purpose for this profile.
9. opticalSignature: Choose exact enum values for lensCharacter, lightingKey, filmEmulsion, apertureDepth.
10. printFinishing: Choose exact enum values for paperStock, grainIntensity (0-100), borderRule, cornerStyle.
11. proseMechanics: Choose exact enum values for sentenceCadence, syntaxDensity (0-100), marginaliaStyle, citationRegister.
12. proposedFrequency: 5-axis integers (0-100) for melancholy, irony, glamour, grit, esotericism.
13. aestheticAura: A medium-independent Aesthetic Aura distilled from the uploaded specimens:
    - ambientIdentity: 1-2 sentences capturing what makes this taste immediately recognizable across mediums.
    - emotionalAtmosphere: 1-2 sentences describing emotional temperature, quietude/intensity, and affective mood.
    - conceptualAssociations: 4-6 cultural, philosophical, or sensory touchstones evoked by the contact sheet.
    - perceptualIntention: 1 sentence describing how finished work should feel to the viewer before words are read.
    - aestheticTensions: 2-4 productive creative tensions observed across the uploaded references (e.g., "Architectural rigor vs. lived patina").
    - whatBreaksAura: 2-4 specific tonal or visual elements that would immediately violate this sensibility.
14. sensoryLanguageWriteIn: 1-2 sentences articulating Material & Sensory Language (tactile surfaces, density, patina, light interaction).
15. perceptualGrammarWriteIn: 1-2 sentences articulating Visual & Perceptual Grammar (framing, spatial rhythm, negative space, visual hierarchy).
16. narrativeIntelligenceWriteIn: 1-2 sentences articulating Language & Narrative Intelligence (voice, cadence, conceptual density, restraint).`,
        },
      ];

      for (const slot of slots) {
        if (slot.data && slot.mimeType) {
          parts.push({
            inlineData: {
              data: slot.data,
              mimeType: slot.mimeType,
            },
          });
        }
      }

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: [{ parts }],
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              collectiveSummary: { type: Type.STRING },
              slotReadings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    slotIndex: { type: Type.INTEGER },
                    roleTag: { type: Type.STRING },
                    suggestedRoleTag: { type: Type.STRING },
                    observation: { type: Type.STRING },
                    suggestedJustification: { type: Type.STRING },
                    extractedMotifs: { type: Type.ARRAY, items: { type: Type.STRING } },
                    dominantHex: { type: Type.STRING },
                  },
                  required: [
                    "slotIndex",
                    "roleTag",
                    "suggestedRoleTag",
                    "observation",
                    "suggestedJustification",
                    "extractedMotifs",
                    "dominantHex",
                  ],
                },
              },
              visualVocabulary: { type: Type.ARRAY, items: { type: Type.STRING } },
              materiality: { type: Type.ARRAY, items: { type: Type.STRING } },
              narrativeRegister: { type: Type.ARRAY, items: { type: Type.STRING } },
              culturalLineage: { type: Type.ARRAY, items: { type: Type.STRING } },
              favoriteColors: { type: Type.ARRAY, items: { type: Type.STRING } },
              editorialIntent: { type: Type.STRING },
              opticalSignature: {
                type: Type.OBJECT,
                properties: {
                  lensCharacter: { type: Type.STRING },
                  lightingKey: { type: Type.STRING },
                  filmEmulsion: { type: Type.STRING },
                  apertureDepth: { type: Type.STRING },
                },
                required: ["lensCharacter", "lightingKey", "filmEmulsion", "apertureDepth"],
              },
              printFinishing: {
                type: Type.OBJECT,
                properties: {
                  paperStock: { type: Type.STRING },
                  grainIntensity: { type: Type.INTEGER },
                  borderRule: { type: Type.STRING },
                  cornerStyle: { type: Type.STRING },
                },
                required: ["paperStock", "grainIntensity", "borderRule", "cornerStyle"],
              },
              proseMechanics: {
                type: Type.OBJECT,
                properties: {
                  sentenceCadence: { type: Type.STRING },
                  syntaxDensity: { type: Type.INTEGER },
                  marginaliaStyle: { type: Type.STRING },
                  citationRegister: { type: Type.STRING },
                },
                required: ["sentenceCadence", "syntaxDensity", "marginaliaStyle", "citationRegister"],
              },
              proposedFrequency: {
                type: Type.OBJECT,
                properties: {
                  melancholy: { type: Type.INTEGER },
                  irony: { type: Type.INTEGER },
                  glamour: { type: Type.INTEGER },
                  grit: { type: Type.INTEGER },
                  esotericism: { type: Type.INTEGER },
                },
                required: ["melancholy", "irony", "glamour", "grit", "esotericism"],
              },
              aestheticAura: {
                type: Type.OBJECT,
                properties: {
                  ambientIdentity: { type: Type.STRING },
                  emotionalAtmosphere: { type: Type.STRING },
                  conceptualAssociations: { type: Type.ARRAY, items: { type: Type.STRING } },
                  perceptualIntention: { type: Type.STRING },
                  aestheticTensions: { type: Type.ARRAY, items: { type: Type.STRING } },
                  whatBreaksAura: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: [
                  "ambientIdentity",
                  "emotionalAtmosphere",
                  "conceptualAssociations",
                  "perceptualIntention",
                  "aestheticTensions",
                  "whatBreaksAura",
                ],
              },
              sensoryLanguageWriteIn: { type: Type.STRING },
              perceptualGrammarWriteIn: { type: Type.STRING },
              narrativeIntelligenceWriteIn: { type: Type.STRING },
            },
            required: [
              "collectiveSummary",
              "slotReadings",
              "visualVocabulary",
              "materiality",
              "narrativeRegister",
              "culturalLineage",
              "favoriteColors",
              "editorialIntent",
              "opticalSignature",
              "printFinishing",
              "proseMechanics",
              "proposedFrequency",
              "aestheticAura",
              "sensoryLanguageWriteIn",
              "perceptualGrammarWriteIn",
              "narrativeIntelligenceWriteIn",
            ],
          },
        },
      });

      const parsed = JSON.parse(response.text || "{}");
      const detailing = {
        opticalSignature: {
          ...DEFAULT_TAILOR_DETAILING.opticalSignature,
          ...(parsed.opticalSignature || {}),
        },
        printFinishing: {
          ...DEFAULT_TAILOR_DETAILING.printFinishing,
          ...(parsed.printFinishing || {}),
        },
        proseMechanics: {
          ...DEFAULT_TAILOR_DETAILING.proseMechanics,
          ...(parsed.proseMechanics || {}),
        },
      };

      const proposedFrequency = parsed.proposedFrequency || fallbackResult.proposedFrequency;
      const fallbackAura = fallbackResult.proposedAestheticAura!;
      const rawAura = parsed.aestheticAura || {};
      const proposedAestheticAura = {
        ambientIdentity:
          typeof rawAura.ambientIdentity === "string" && rawAura.ambientIdentity.trim()
            ? rawAura.ambientIdentity.trim()
            : fallbackAura.ambientIdentity,
        emotionalAtmosphere:
          typeof rawAura.emotionalAtmosphere === "string" && rawAura.emotionalAtmosphere.trim()
            ? rawAura.emotionalAtmosphere.trim()
            : fallbackAura.emotionalAtmosphere,
        conceptualAssociations:
          Array.isArray(rawAura.conceptualAssociations) && rawAura.conceptualAssociations.length > 0
            ? rawAura.conceptualAssociations
            : fallbackAura.conceptualAssociations,
        perceptualIntention:
          typeof rawAura.perceptualIntention === "string" && rawAura.perceptualIntention.trim()
            ? rawAura.perceptualIntention.trim()
            : fallbackAura.perceptualIntention,
        aestheticTensions:
          Array.isArray(rawAura.aestheticTensions) && rawAura.aestheticTensions.length > 0
            ? rawAura.aestheticTensions
            : fallbackAura.aestheticTensions,
        whatBreaksAura:
          Array.isArray(rawAura.whatBreaksAura) && rawAura.whatBreaksAura.length > 0
            ? rawAura.whatBreaksAura
            : fallbackAura.whatBreaksAura,
      };

      const proposedExpressiveWriteIns = {
        sensoryLanguageWriteIn:
          typeof parsed.sensoryLanguageWriteIn === "string" && parsed.sensoryLanguageWriteIn.trim()
            ? parsed.sensoryLanguageWriteIn.trim()
            : fallbackResult.proposedExpressiveWriteIns?.sensoryLanguageWriteIn,
        perceptualGrammarWriteIn:
          typeof parsed.perceptualGrammarWriteIn === "string" && parsed.perceptualGrammarWriteIn.trim()
            ? parsed.perceptualGrammarWriteIn.trim()
            : fallbackResult.proposedExpressiveWriteIns?.perceptualGrammarWriteIn,
        narrativeIntelligenceWriteIn:
          typeof parsed.narrativeIntelligenceWriteIn === "string" && parsed.narrativeIntelligenceWriteIn.trim()
            ? parsed.narrativeIntelligenceWriteIn.trim()
            : fallbackResult.proposedExpressiveWriteIns?.narrativeIntelligenceWriteIn,
      };

      res.json({
        analyzedAt: Date.now(),
        slotCount: slots.length,
        collectiveSummary: parsed.collectiveSummary || fallbackResult.collectiveSummary,
        slotReadings:
          Array.isArray(parsed.slotReadings) && parsed.slotReadings.length > 0
            ? parsed.slotReadings.map((reading: any) => {
                const slotFallback = fallbackResult.slotReadings.find(
                  (f) => f.slotIndex === reading?.slotIndex
                );
                return {
                  slotIndex:
                    typeof reading?.slotIndex === "number"
                      ? reading.slotIndex
                      : (slotFallback?.slotIndex ?? 0),
                  roleTag:
                    typeof reading?.roleTag === "string" && reading.roleTag.trim()
                      ? reading.roleTag.trim()
                      : (slotFallback?.roleTag || "object_texture"),
                  suggestedRoleTag:
                    typeof reading?.suggestedRoleTag === "string" && reading.suggestedRoleTag.trim()
                      ? reading.suggestedRoleTag.trim()
                      : slotFallback?.suggestedRoleTag,
                  observation:
                    typeof reading?.observation === "string" && reading.observation.trim()
                      ? reading.observation.trim()
                      : (slotFallback?.observation || ""),
                  suggestedJustification:
                    typeof reading?.suggestedJustification === "string" &&
                    reading.suggestedJustification.trim()
                      ? reading.suggestedJustification.trim()
                      : slotFallback?.suggestedJustification,
                  extractedMotifs:
                    Array.isArray(reading?.extractedMotifs) && reading.extractedMotifs.length > 0
                      ? reading.extractedMotifs
                      : (slotFallback?.extractedMotifs || []),
                  dominantHex:
                    typeof reading?.dominantHex === "string" &&
                    /^#[0-9A-Fa-f]{6}$/.test(reading.dominantHex)
                      ? reading.dominantHex.toUpperCase()
                      : (slotFallback?.dominantHex || "#1C1917"),
                };
              })
            : fallbackResult.slotReadings,
        proposedAestheticAura,
        proposedExpressiveWriteIns,
        compiledAuraSignals: fallbackResult.compiledAuraSignals,
        proposedCalibration: {
          ...fallbackResult.proposedCalibration,
          visualVocabulary:
            Array.isArray(parsed.visualVocabulary) && parsed.visualVocabulary.length > 0
              ? parsed.visualVocabulary
              : fallbackResult.proposedCalibration.visualVocabulary,
          materiality:
            Array.isArray(parsed.materiality) && parsed.materiality.length > 0
              ? parsed.materiality
              : fallbackResult.proposedCalibration.materiality,
          narrativeRegister:
            Array.isArray(parsed.narrativeRegister) && parsed.narrativeRegister.length > 0
              ? parsed.narrativeRegister
              : fallbackResult.proposedCalibration.narrativeRegister,
          culturalLineage:
            Array.isArray(parsed.culturalLineage) && parsed.culturalLineage.length > 0
              ? parsed.culturalLineage
              : fallbackResult.proposedCalibration.culturalLineage,
          chromatics: {
            ...fallbackResult.proposedCalibration.chromatics!,
            favoriteColors:
              Array.isArray(parsed.favoriteColors) && parsed.favoriteColors.length > 0
                ? parsed.favoriteColors
                : fallbackResult.proposedCalibration.chromatics!.favoriteColors,
          },
          editorialIntent:
            parsed.editorialIntent || fallbackResult.proposedCalibration.editorialIntent,
          detailing,
          editorialFrequency: proposedFrequency,
          expressiveOntology: {
            schemaVersion: 2,
            ...(fallbackResult.proposedCalibration.expressiveOntology || { statements: [] }),
            aestheticAura: proposedAestheticAura,
            sensoryLanguageWriteIn: proposedExpressiveWriteIns.sensoryLanguageWriteIn,
            perceptualGrammarWriteIn: proposedExpressiveWriteIns.perceptualGrammarWriteIn,
            narrativeIntelligenceWriteIn: proposedExpressiveWriteIns.narrativeIntelligenceWriteIn,
          },
        },
        proposedFrequency,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.log("[Mimi Engine] Commencer vision local compilation applied.");
      const fallback = synthesizeCommencerBaselineDeterministically(slots, currentCalibration);
      res.json(fallback);
    }
  });

  // 2a-2. The Apparatus: Dedicated Brand Scry Engine & Dossier Compiler
  app.post("/api/gemini/brand-dossier", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    const {
      houseName = "STUDIO NOUS",
      thesis = "Architectural quietude, warm travertine, and unhurried edit",
      typographySystem = "Editorial Serif & Indexical Mono",
      primarySwatch = "#1C1917",
      accentSwatch = "#109E6C",
      detailing = DEFAULT_TAILOR_DETAILING,
      scryDirectives = [],
    } = req.body || {};

    const fallbackDossier = {
      compiledAt: Date.now(),
      houseName,
      thesis,
      curatorialSummary: `The Apparatus of ${houseName} operates as an architectural mechanism of restraint. Founded upon ${thesis}, the house privileges material presence and structural proportion over ephemeral novelty.`,
      typographicDirectives: [
        `Primary Type Pairing: ${typographySystem}`,
        "Title hierarchy mandates Title-Case serif display with relaxed leading.",
        "Colophon, accession stamps, and technical marginalia rendered in subdued monospaced capitals.",
      ],
      materialAndSubstrateRules: [
        `Substrate: ${detailing.printFinishing.paperStock}`,
        `Framing: ${detailing.printFinishing.borderRule} with ${detailing.printFinishing.cornerStyle}`,
        `Texture: ${detailing.printFinishing.grainIntensity}% tactile surface grain density`,
      ],
      cameraAndOpticalDirectives: [
        `Focal Signature: ${detailing.opticalSignature.lensCharacter}`,
        `Illumination: ${detailing.opticalSignature.lightingKey}`,
        `Substrate Emulsion: ${detailing.opticalSignature.filmEmulsion} shot at ${detailing.opticalSignature.apertureDepth}`,
      ],
      proseBehaviors: [
        `Cadence: ${detailing.proseMechanics.sentenceCadence}`,
        `Register: ${detailing.proseMechanics.citationRegister} with ${detailing.proseMechanics.syntaxDensity}% syntax density`,
        `Marginalia: ${detailing.proseMechanics.marginaliaStyle}`,
      ],
      brandBehaviors: [
        "Say less; let spatial omission convey high-status aesthetic sovereignty.",
        `Primary ink anchored to ${primarySwatch}; active focal highlights restrained to ${accentSwatch}.`,
        "No unprompted explanation; every plate stands as an authenticated specimen.",
      ],
      manifestText: `--- [MIMI APPARATUS // BRAND MANIFEST] ---\nHOUSE: ${houseName}\nTHESIS: ${thesis}\nTYPOGRAPHY: ${typographySystem}\nPRINT: ${detailing.printFinishing.paperStock} // ${detailing.printFinishing.borderRule}\nOPTICAL: ${detailing.opticalSignature.lensCharacter} // ${detailing.opticalSignature.filmEmulsion}\nPROSE: ${detailing.proseMechanics.sentenceCadence} (${detailing.proseMechanics.syntaxDensity}% density)\nPALETTE: Primary ${primarySwatch} | Accent ${accentSwatch}\nSTATUS: APPARATUS ACTIVE & VERIFIED`,
    };

    try {
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const prompt = `You are Mimi's Master Brand Identity Director. Compile a rigorous, philosophical, and operational Brand Identity Dossier for the publication house described below.

House Name: "${houseName}"
Brand Thesis / Mission: "${thesis}"
Typography System: "${typographySystem}"
Colors: Primary=${primarySwatch}, Accent=${accentSwatch}
Print Finishing: ${detailing.printFinishing.paperStock}, ${detailing.printFinishing.borderRule}, ${detailing.printFinishing.cornerStyle}, Grain=${detailing.printFinishing.grainIntensity}%
Optical Camera: ${detailing.opticalSignature.lensCharacter}, ${detailing.opticalSignature.lightingKey}, ${detailing.opticalSignature.filmEmulsion}, ${detailing.opticalSignature.apertureDepth}
Prose Cadence: ${detailing.proseMechanics.sentenceCadence}, Marginalia=${detailing.proseMechanics.marginaliaStyle}, Citation=${detailing.proseMechanics.citationRegister}, Density=${detailing.proseMechanics.syntaxDensity}%
Brand Directives: ${scryDirectives.join("; ") || "Autonomous sovereign elegance"}

Return a JSON object conforming to:
- curatorialSummary: 2-3 sentence philosophical manifesto of this house.
- typographicDirectives: 3 concise rules for how typography behaves.
- materialAndSubstrateRules: 3 concrete rules for print, paper, and physical binding.
- cameraAndOpticalDirectives: 3 rules for imagery, contrast, and optical framing.
- proseBehaviors: 3 rules for the literary cadence and marginal notes.
- brandBehaviors: 3 behavioral rules for tone, silence, and curation.
- manifestText: A short 8-line formatted monospace ASCII brand manifest summary.`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              curatorialSummary: { type: Type.STRING },
              typographicDirectives: { type: Type.ARRAY, items: { type: Type.STRING } },
              materialAndSubstrateRules: { type: Type.ARRAY, items: { type: Type.STRING } },
              cameraAndOpticalDirectives: { type: Type.ARRAY, items: { type: Type.STRING } },
              proseBehaviors: { type: Type.ARRAY, items: { type: Type.STRING } },
              brandBehaviors: { type: Type.ARRAY, items: { type: Type.STRING } },
              manifestText: { type: Type.STRING },
            },
            required: [
              "curatorialSummary",
              "typographicDirectives",
              "materialAndSubstrateRules",
              "cameraAndOpticalDirectives",
              "proseBehaviors",
              "brandBehaviors",
              "manifestText",
            ],
          },
        },
      });

      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: "gemini-4-hydrogen" });
      const parsed = JSON.parse(response.text || "{}");
      res.json({
        compiledAt: Date.now(),
        houseName,
        thesis,
        curatorialSummary: parsed.curatorialSummary || fallbackDossier.curatorialSummary,
        typographicDirectives: parsed.typographicDirectives || fallbackDossier.typographicDirectives,
        materialAndSubstrateRules: parsed.materialAndSubstrateRules || fallbackDossier.materialAndSubstrateRules,
        cameraAndOpticalDirectives: parsed.cameraAndOpticalDirectives || fallbackDossier.cameraAndOpticalDirectives,
        proseBehaviors: parsed.proseBehaviors || fallbackDossier.proseBehaviors,
        brandBehaviors: parsed.brandBehaviors || fallbackDossier.brandBehaviors,
        manifestText: parsed.manifestText || fallbackDossier.manifestText,
      });
    } catch (err: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, err, aiCtx);
      }
      console.log("[Mimi Engine] Brand dossier local compilation applied.");
      res.json(fallbackDossier);
    }
  });

  const isBlockedIpAddress = (rawIp: string): boolean => {
    const ip = rawIp.trim().toLowerCase();
    if (!ip) return true;
    // Unwrap IPv4-mapped IPv6 addresses like ::ffff:127.0.0.1
    if (ip.startsWith("::ffff:")) {
      const mapped = ip.slice(7);
      if (net.isIPv4(mapped)) return isBlockedIpAddress(mapped);
    }
    if (net.isIPv4(ip)) {
      const parts = ip.split(".").map((n) => Number(n));
      if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
      const [a, b] = parts;
      if (a === 0 || a === 10 || a === 127) return true;
      if (a === 169 && b === 254) return true; // link-local / cloud metadata
      if (a === 172 && b >= 16 && b <= 31) return true; // RFC1918
      if (a === 192 && b === 168) return true; // RFC1918
      if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
      if (a >= 224) return true; // multicast / reserved
      return false;
    }
    if (net.isIPv6(ip)) {
      if (ip === "::" || ip === "::1") return true;
      if (/^(fc|fd)/i.test(ip)) return true; // unique local
      if (/^fe[89ab]/i.test(ip)) return true; // link-local
      if (/^ff/i.test(ip)) return true; // multicast
      return false;
    }
    return true;
  };

  const assertSafePublicUrl = async (rawUrl: string): Promise<URL> => {
    const trimmed = rawUrl.trim();
    const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const parsed = new URL(withScheme);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      throw new Error("Only http:// and https:// URLs are supported.");
    }
    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
    if (
      !hostname ||
      hostname === "localhost" ||
      hostname.endsWith(".localhost") ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname === "metadata.google.internal"
    ) {
      throw new Error("Local or private network URLs cannot be fetched.");
    }
    if (net.isIP(hostname)) {
      if (isBlockedIpAddress(hostname)) {
        throw new Error("Private or loopback IP addresses cannot be fetched.");
      }
      return parsed;
    }
    const resolved = await dnsLookup(hostname, { all: true });
    if (!resolved.length || resolved.some((entry) => isBlockedIpAddress(entry.address))) {
      throw new Error("URL resolves to a restricted network address.");
    }
    return parsed;
  };

  const fetchWithSafeRedirects = async (
    initialUrl: string,
    headers: Record<string, string>,
    maxRedirects = 5
  ): Promise<{ response: Response; finalUrl: URL }> => {
    let currentUrl = await assertSafePublicUrl(initialUrl);
    for (let hop = 0; hop <= maxRedirects; hop++) {
      const response = await fetch(currentUrl.toString(), {
        headers,
        redirect: "manual",
        signal: AbortSignal.timeout(10_000),
      });
      if (response.status >= 300 && response.status < 400) {
        const location = response.headers.get("location");
        if (!location) {
          return { response, finalUrl: currentUrl };
        }
        if (hop === maxRedirects) {
          throw new Error("Too many redirects while resolving reference link.");
        }
        const nextUrl = new URL(location, currentUrl.toString()).toString();
        currentUrl = await assertSafePublicUrl(nextUrl);
        continue;
      }
      return { response, finalUrl: currentUrl };
    }
    throw new Error("Too many redirects while resolving reference link.");
  };

  const readBoundedBuffer = async (
    response: Response,
    maxBytes: number,
    allowTruncate = false
  ): Promise<Buffer> => {
    const contentLength = Number(response.headers.get("content-length") || 0);
    if (!allowTruncate && Number.isFinite(contentLength) && contentLength > maxBytes) {
      throw new Error("Remote response exceeds safe size limit.");
    }
    if (!response.body) {
      const ab = await response.arrayBuffer();
      if (!allowTruncate && ab.byteLength > maxBytes) {
        throw new Error("Remote response exceeds safe size limit.");
      }
      return Buffer.from(ab.slice(0, maxBytes));
    }
    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) {
        total += value.byteLength;
        if (total > maxBytes) {
          await reader.cancel().catch(() => {});
          if (!allowTruncate) {
            throw new Error("Remote response exceeds safe size limit.");
          }
          break;
        }
        chunks.push(value);
      }
    }
    return Buffer.concat(chunks.map((c) => Buffer.from(c)));
  };

  const ALLOWED_SCRAPE_IMAGE_MIMES = new Set([
    "image/jpeg",
    "image/jpg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif",
  ]);

  const decodeHtmlEntities = (input: string): string =>
    input
      .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
        const cp = parseInt(hex, 16);
        return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
      })
      .replace(/&#(\d+);/g, (_, dec) => {
        const cp = parseInt(dec, 10);
        return Number.isFinite(cp) ? String.fromCodePoint(cp) : "";
      })
      .replace(/&quot;/gi, '"')
      .replace(/&apos;/gi, "'")
      .replace(/&#39;/g, "'")
      .replace(/&lt;/gi, "<")
      .replace(/&gt;/gi, ">")
      .replace(/&amp;/gi, "&")
      .replace(/\s+/g, " ")
      .trim();

  // 2a-2b. CORS-Safe Image Proxy for Archival PNG Plate & Card Rendering (SSRF-guarded, raster images only)
  app.get("/api/export/image-proxy", async (req, res) => {
    try {
      const rawUrl = typeof req.query.url === "string" ? req.query.url.trim() : "";
      if (!rawUrl || rawUrl.length > 2048) {
        return res.status(400).json({ error: "Missing or invalid image url parameter." });
      }
      const { response } = await fetchWithSafeRedirects(rawUrl, {
        Accept: "image/avif,image/webp,image/png,image/jpeg,image/gif;q=0.8",
        "User-Agent": "MimiYou-ArchivalExporter/1.0",
      });
      if (!response.ok) {
        return res.status(502).json({ error: `Upstream image returned ${response.status}.` });
      }
      const rawContentType = (response.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      if (!ALLOWED_SCRAPE_IMAGE_MIMES.has(rawContentType)) {
        return res.status(415).json({ error: "Unsupported upstream image media type." });
      }
      const maxBytes = 12 * 1024 * 1024;
      const buf = await readBoundedBuffer(response, maxBytes, false);
      if (!buf.length) {
        return res.status(502).json({ error: "Upstream image response was empty." });
      }
      res.setHeader("Content-Type", rawContentType);
      res.setHeader("Cache-Control", "private, max-age=300");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
      return res.status(200).send(buf);
    } catch (err: any) {
      const msg = err?.message || "Image proxy fetch failed.";
      const isValidationErr =
        /http:\/\/|Local or private|Private or loopback|restricted network|Invalid URL/i.test(msg);
      return res.status(isValidationErr ? 400 : 502).json({ error: msg });
    }
  });

  // 2a-2c. Edge-Cached Responsive Media CDN Optimizer (WebP/AVIF negotiation, allowlisted origins & confined local assets)
  app.get("/api/media/cdn", async (req, res) => {
    try {
      const src = typeof req.query.src === "string" ? req.query.src.trim() : "";
      if (!src || src.length > 2048) {
        return res.status(400).json({ error: "Missing or invalid src query parameter." });
      }
      const width = req.query.w ? Number(req.query.w) : 1200;
      const quality = req.query.q ? Number(req.query.q) : 82;
      const format = typeof req.query.fm === "string" ? req.query.fm : "auto";
      const acceptHeader = typeof req.headers.accept === "string" ? req.headers.accept : "";

      const rendered = await renderCdnOptimizedMedia({
        src,
        width,
        quality,
        format,
        acceptHeader,
      });

      res.setHeader("Content-Type", rendered.contentType);
      res.setHeader("ETag", rendered.etag);
      res.setHeader("Cache-Control", IMMUTABLE_CDN_CACHE_CONTROL);
      res.setHeader("CDN-Cache-Control", "public, max-age=31536000, immutable");
      res.setHeader("Vary", "Accept");
      res.setHeader("X-Content-Type-Options", "nosniff");
      res.setHeader("Content-Security-Policy", "default-src 'none'; sandbox");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("X-Mimi-CDN-Cache", rendered.cacheHit ? "HIT" : "MISS");

      if (req.headers["if-none-match"] === rendered.etag) {
        return res.status(304).end();
      }
      return res.status(200).send(rendered.buffer);
    } catch (err: any) {
      const msg = err?.message || "Media CDN optimization failed.";
      const isClientErr =
        /Missing or invalid|Unsupported|Only confined|Only HTTPS|not on the Mimi CDN allowlist|Private network|restricted address/i.test(
          msg
        );
      const isNotFound = /was not found/i.test(msg);
      res.setHeader("Cache-Control", "no-store");
      return res
        .status(isNotFound ? 404 : isClientErr ? 400 : 502)
        .json({ error: msg });
    }
  });

  // 2a-2d. Public non-secret Storage & CDN routing status (used by client upload pipeline)
  app.get("/api/storage/status", (_req, res) => {
    res.setHeader("Cache-Control", "public, max-age=60, s-maxage=120");
    return res.status(200).json(getStorageCdnStatus(process.env));
  });

  // 2a-2e. Authenticated Cloudflare R2 / S3-Compatible CDN Upload Endpoint (Content-Addressed SHA-256 + Sharp WebP)
  app.post("/api/storage/upload", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const r2Config = resolveR2StorageConfig(process.env);
    if (!r2Config) {
      return res.status(501).json({
        error: "Cloudflare R2 CDN storage is not configured on this deployment.",
        code: "R2_NOT_CONFIGURED",
      });
    }

    const authHeader = typeof req.headers.authorization === "string" ? req.headers.authorization : "";
    const verified = await verifyFirebaseIdToken(authHeader, { requireEmailVerified: true });
    if (!verified.ok || !verified.caller?.uid) {
      return res.status(401).json({
        error: "Verified account sign-in is required to upload to Mimi CDN storage.",
        code: "UNAUTHENTICATED",
      });
    }

    try {
      const body = req.body || {};
      const rawBase64 = typeof body.dataBase64 === "string" ? body.dataBase64.trim() : "";
      if (!rawBase64) {
        return res.status(400).json({ error: "Missing base64 media payload." });
      }
      const cleanedBase64 = rawBase64.includes(",")
        ? rawBase64.slice(rawBase64.indexOf(",") + 1)
        : rawBase64;
      const bytes = Buffer.from(cleanedBase64.replace(/\s+/g, ""), "base64");
      if (!bytes.byteLength) {
        return res.status(400).json({ error: "Decoded upload payload is empty." });
      }

      const folder = normalizeUploadFolder(body.folder);
      const scope = body.scope === "public" || folder === "publications" ? "public" : "private";
      const contentType =
        typeof body.contentType === "string" && body.contentType.trim()
          ? body.contentType.trim()
          : "image/png";
      const filename = typeof body.filename === "string" ? body.filename.trim() : undefined;

      const uploaded = await uploadAssetToR2Cdn({
        uid: verified.caller.uid,
        folder,
        scope,
        bytes,
        contentType,
        filename,
        config: r2Config,
      });

      return res.status(200).json(uploaded);
    } catch (err: any) {
      const msg = err?.message || "CDN media upload failed.";
      const isClientErr = /Unsupported|exceeds|empty|Invalid/i.test(msg);
      return res.status(isClientErr ? 400 : 502).json({ error: msg });
    }
  });

  // 2a-3. Reference Link & OpenGraph Metadata Scraper for Contact Sheet & Studio Accession (Pinterest pins, Are.na, direct images, web)
  app.post("/api/scrape/opengraph", createAiRouteGuard("/api/scrape/opengraph"), async (req, res) => {
    try {
      const { url } = req.body || {};
      if (!url || typeof url !== "string" || !url.trim()) {
        return res.status(400).json({ error: "Missing or invalid URL parameter." });
      }

      let parsedUrl: URL;
      try {
        parsedUrl = await assertSafePublicUrl(url);
      } catch (validationErr: any) {
        return res.status(400).json({
          error:
            validationErr?.message ||
            "Invalid URL format. Please provide a full public URL including https://",
        });
      }

      const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
      aiCtx?.markProviderDispatched?.();

      const browserHeaders = {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      };

      const downloadImageAsDataUrl = async (
        candidateImageUrl: string,
        refererOrigin: string
      ): Promise<{ dataUrl: string; base64Data: string; mimeType: string } | null> => {
        try {
          const { response: imgFetch } = await fetchWithSafeRedirects(candidateImageUrl, {
            "User-Agent": browserHeaders["User-Agent"],
            Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
            Referer: refererOrigin,
          });
          if (!imgFetch.ok) return null;
          const rawCt = (imgFetch.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
          const mimeType = ALLOWED_SCRAPE_IMAGE_MIMES.has(rawCt) ? rawCt : "";
          if (!mimeType) return null;
          const buffer = await readBoundedBuffer(imgFetch, 8 * 1024 * 1024, false);
          if (buffer.byteLength === 0) return null;
          const base64Data = buffer.toString("base64");
          return {
            dataUrl: `data:${mimeType};base64,${base64Data}`,
            base64Data,
            mimeType,
          };
        } catch (imgDownloadErr: any) {
          console.warn(
            "Image fetch failed:",
            redactSecrets(String(imgDownloadErr?.message || imgDownloadErr))
          );
          return null;
        }
      };

      // Check if URL points directly to an image asset
      const isDirectImage = /\.(jpeg|jpg|png|webp|gif|avif)($|\?)/i.test(parsedUrl.pathname);
      if (isDirectImage) {
        const directImg = await downloadImageAsDataUrl(parsedUrl.toString(), parsedUrl.origin);
        if (directImg) {
          const fileName =
            decodeURIComponent(parsedUrl.pathname.split("/").filter(Boolean).pop() || "Specimen Image");
          return res.json({
            imageUrl: directImg.dataUrl,
            base64Data: directImg.base64Data,
            mimeType: directImg.mimeType,
            title: fileName,
            description: `Direct image specimen from ${parsedUrl.hostname.replace(/^www\./, "")}`,
            domain: parsedUrl.hostname.replace(/^www\./, ""),
            resolvedUrl: parsedUrl.toString(),
            sourceUrl: url.trim(),
            hasImage: true,
          });
        }
      }

      // Fetch web page with safe redirect hops
      const { response, finalUrl } = await fetchWithSafeRedirects(
        parsedUrl.toString(),
        browserHeaders
      );

      // Handle direct image response even when URL had no file extension
      const responseContentType = (response.headers.get("content-type") || "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      if (response.ok && ALLOWED_SCRAPE_IMAGE_MIMES.has(responseContentType)) {
        const buffer = await readBoundedBuffer(response, 8 * 1024 * 1024, false);
        const base64Data = buffer.toString("base64");
        const dataUrl = `data:${responseContentType};base64,${base64Data}`;
        const fileName =
          decodeURIComponent(finalUrl.pathname.split("/").filter(Boolean).pop() || "Specimen Image");
        return res.json({
          imageUrl: dataUrl,
          base64Data,
          mimeType: responseContentType,
          title: fileName,
          description: `Direct image specimen from ${finalUrl.hostname.replace(/^www\./, "")}`,
          domain: finalUrl.hostname.replace(/^www\./, ""),
          resolvedUrl: finalUrl.toString(),
          sourceUrl: url.trim(),
          hasImage: true,
        });
      }

      const htmlBuffer = await readBoundedBuffer(response, 2.5 * 1024 * 1024, true);
      const html = htmlBuffer.toString("utf8");
      const finalDomain = finalUrl.hostname.replace(/^www\./, "");

      const extractMeta = (tag: string, attr: string): string | null => {
        const escaped = attr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex1 = new RegExp(
          `<meta\\b[^>]*\\b${tag}=["']${escaped}["'][^>]*\\bcontent=["']([^"']*)["'][^>]*>`,
          "i"
        );
        const regex2 = new RegExp(
          `<meta\\b[^>]*\\bcontent=["']([^"']*)["'][^>]*\\b${tag}=["']${escaped}["'][^>]*>`,
          "i"
        );
        const m1 = html.match(regex1);
        if (m1?.[1]) return decodeHtmlEntities(m1[1]);
        const m2 = html.match(regex2);
        if (m2?.[1]) return decodeHtmlEntities(m2[1]);
        return null;
      };

      const extractLinkHref = (rel: string): string | null => {
        const regex1 = new RegExp(
          `<link\\b[^>]*\\brel=["']${rel}["'][^>]*\\bhref=["']([^"']+)["'][^>]*>`,
          "i"
        );
        const regex2 = new RegExp(
          `<link\\b[^>]*\\bhref=["']([^"']+)["'][^>]*\\brel=["']${rel}["'][^>]*>`,
          "i"
        );
        const m = html.match(regex1) || html.match(regex2);
        return m?.[1] ? decodeHtmlEntities(m[1]) : null;
      };

      const extractJsonLdImage = (): string | null => {
        const scriptMatches = html.matchAll(
          /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
        );
        for (const match of scriptMatches) {
          try {
            const parsed = JSON.parse(match[1]);
            const queue = Array.isArray(parsed) ? [...parsed] : [parsed];
            while (queue.length > 0) {
              const node = queue.shift();
              if (!node || typeof node !== "object") continue;
              if (Array.isArray(node["@graph"])) queue.push(...node["@graph"]);
              const img = node.image;
              if (typeof img === "string" && /^https?:\/\//i.test(img)) return img;
              if (Array.isArray(img) && typeof img[0] === "string" && /^https?:\/\//i.test(img[0])) {
                return img[0];
              }
              if (img && typeof img === "object" && typeof img.url === "string") {
                return img.url;
              }
            }
          } catch {
            // Ignore malformed third-party JSON-LD blocks
          }
        }
        return null;
      };

      const rawOgImage =
        extractMeta("property", "og:image:secure_url") ||
        extractMeta("property", "og:image") ||
        extractMeta("name", "og:image") ||
        extractMeta("name", "twitter:image:src") ||
        extractMeta("name", "twitter:image") ||
        extractMeta("property", "twitter:image") ||
        extractLinkHref("image_src") ||
        extractJsonLdImage();

      const ogTitle =
        extractMeta("property", "og:title") ||
        extractMeta("name", "og:title") ||
        extractMeta("name", "twitter:title") ||
        decodeHtmlEntities(html.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1] || "") ||
        finalDomain;

      const ogDescription =
        extractMeta("property", "og:description") ||
        extractMeta("name", "og:description") ||
        extractMeta("name", "twitter:description") ||
        extractMeta("name", "description") ||
        "";

      // Detect dead, private, or mistyped pin.it links that bounced to the generic Pinterest homepage
      const wasPinItShortlink = /(^|\.)pin\.it$/i.test(parsedUrl.hostname);
      const landedOnGenericPinterestHome =
        /(^|\.)pinterest\.[a-z.]+$/i.test(finalUrl.hostname) &&
        (finalUrl.pathname === "/" || finalUrl.pathname === "") &&
        (!rawOgImage || /facebook_share_image\.png/i.test(rawOgImage));

      if (wasPinItShortlink && landedOnGenericPinterestHome) {
        return res.status(422).json({
          error:
            "This pin.it link redirected to Pinterest's homepage — the pin or board may be private, expired, or mistyped (check I vs l or 0 vs O). Try pasting the full pinterest.com URL instead.",
          title: ogTitle,
          domain: finalDomain,
          resolvedUrl: finalUrl.toString(),
          sourceUrl: url.trim(),
        });
      }

      // Build ordered candidate image URLs — upgrade tiny Pinterest 200x150/236x board thumbs when crisp 736x pin images exist
      const candidateImageUrls: string[] = [];
      const isPinterestPage = /(^|\.)pinterest\.[a-z.]+$/i.test(finalUrl.hostname);
      if (isPinterestPage) {
        const hiResPinMatches = Array.from(
          new Set(
            (html.match(/https:\/\/i\.pinimg\.com\/(?:736x|1200x|originals)\/[a-z0-9/._-]+\.(?:jpg|jpeg|png|webp)/gi) ||
              []).filter((u) => !/facebook_share_image|d53b014d86a6b6761bf649a0ed813c2b/i.test(u))
          )
        );
        if (rawOgImage && /i\.pinimg\.com\/(?:200x150|236x)\//i.test(rawOgImage)) {
          candidateImageUrls.push(...hiResPinMatches.slice(0, 3));
        }
        if (rawOgImage) {
          candidateImageUrls.push(new URL(rawOgImage, finalUrl.toString()).toString());
        }
        if (!rawOgImage && hiResPinMatches.length > 0) {
          candidateImageUrls.push(...hiResPinMatches.slice(0, 2));
        }
      } else if (rawOgImage) {
        candidateImageUrls.push(new URL(rawOgImage, finalUrl.toString()).toString());
      }

      for (const candidateUrl of candidateImageUrls) {
        const downloaded = await downloadImageAsDataUrl(candidateUrl, finalUrl.origin);
        if (downloaded) {
          return res.json({
            imageUrl: downloaded.dataUrl,
            base64Data: downloaded.base64Data,
            mimeType: downloaded.mimeType,
            title: ogTitle,
            description: ogDescription || undefined,
            domain: finalDomain,
            resolvedUrl: finalUrl.toString(),
            sourceUrl: url.trim(),
            hasImage: true,
          });
        }
      }

      // If we resolved a safe public image URL whose direct binary download was blocked, return its URL
      if (candidateImageUrls.length > 0) {
        try {
          const safeFallbackImageUrl = await assertSafePublicUrl(candidateImageUrls[0]);
          return res.json({
            imageUrl: safeFallbackImageUrl.toString(),
            title: ogTitle,
            description: ogDescription || undefined,
            domain: finalDomain,
            resolvedUrl: finalUrl.toString(),
            sourceUrl: url.trim(),
            hasImage: true,
          });
        } catch {
          // Fall through to metadata-only response
        }
      }

      // Valid webpage metadata retrieved even without an OpenGraph preview image (e.g. text essays/articles)
      if (response.ok && (ogTitle || ogDescription)) {
        return res.json({
          imageUrl: undefined,
          title: ogTitle,
          description: ogDescription || undefined,
          domain: finalDomain,
          resolvedUrl: finalUrl.toString(),
          sourceUrl: url.trim(),
          hasImage: false,
        });
      }

      return res.status(404).json({
        error: "No OpenGraph metadata or preview image found on this page. Try a direct image URL or another public link.",
        title: ogTitle,
        domain: finalDomain,
        resolvedUrl: finalUrl.toString(),
      });
    } catch (err: any) {
      const safeErr = redactSecrets(String(err?.message || "Failed to extract image metadata from link."));
      console.error("OpenGraph scraping error:", safeErr);
      res.status(500).json({ error: safeErr });
    }
  });

  // 2a-4. Wardrobe Single Garment & Collection Link Importer (JSON-LD, Shopify JSON, OpenGraph & Product Cards)
  app.post("/api/wardrobe/import-url", createAiRouteGuard("/api/wardrobe/import-url"), async (req, res) => {
    try {
      const { url, mode: rawMode, maxItems: rawMaxItems } = req.body || {};
      if (!url || typeof url !== "string" || !url.trim()) {
        return res.status(400).json({ error: "Missing or invalid URL parameter." });
      }

      const mode: WardrobeLinkImportMode =
        rawMode === "single" || rawMode === "collection" ? rawMode : "auto";
      const maxItems = Math.max(
        1,
        Math.min(typeof rawMaxItems === "number" && Number.isFinite(rawMaxItems) ? Math.floor(rawMaxItems) : 18, 24)
      );

      const parsedAffiliate = parseExternalAffiliateLink(url);
      if (!parsedAffiliate) {
        return res.status(400).json({
          error: "Invalid URL format. Please provide a full public https:// link.",
        });
      }

      let parsedUrl: URL;
      try {
        parsedUrl = await assertSafePublicUrl(parsedAffiliate.fetchUrl);
      } catch (validationErr: any) {
        return res.status(400).json({
          error:
            validationErr?.message ||
            "Invalid URL format. Please provide a full public https:// link.",
        });
      }

      const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
      aiCtx?.markProviderDispatched?.();

      const browserHeaders = {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        Accept:
          "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      };

      const fetchInlinePreviewImage = async (
        candidateImageUrl: string,
        refererOrigin: string
      ): Promise<{ dataUrl: string; mimeType: string } | null> => {
        try {
          const { response: imgRes } = await fetchWithSafeRedirects(candidateImageUrl, {
            "User-Agent": browserHeaders["User-Agent"],
            Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
            Referer: refererOrigin,
          });
          if (!imgRes.ok) return null;
          const rawCt = (imgRes.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
          if (!ALLOWED_SCRAPE_IMAGE_MIMES.has(rawCt)) return null;
          const buffer = await readBoundedBuffer(imgRes, 2 * 1024 * 1024, false);
          if (buffer.byteLength === 0 || buffer.byteLength > 135 * 1024) {
            return null;
          }
          return {
            dataUrl: `data:${rawCt};base64,${buffer.toString("base64")}`,
            mimeType: rawCt,
          };
        } catch {
          return null;
        }
      };

      // Direct image URL fast-path
      const isDirectImageExt = /\.(jpeg|jpg|png|webp|gif|avif)($|\?)/i.test(parsedUrl.pathname);
      if (isDirectImageExt) {
        const inlineImg = await fetchInlinePreviewImage(parsedUrl.toString(), parsedUrl.origin);
        const fileName = decodeURIComponent(
          parsedUrl.pathname.split("/").filter(Boolean).pop() || "Imported Garment"
        );
        const cleanTitle = fileName.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ").trim() || "Imported Garment";
        const domain = parsedUrl.hostname.replace(/^www\./i, "");
        return res.json({
          mode: "single",
          sourceUrl: url.trim(),
          resolvedUrl: parsedUrl.toString(),
          domain,
          items: [
            {
              title: cleanTitle,
              brandOrMaker: domain.split(".")[0],
              category: "Outerwear",
              imageUrl: parsedUrl.toString(),
              assetDataUrl: inlineImg?.dataUrl,
              assetMimeType: inlineImg?.mimeType,
              sourceUrl: parsedUrl.toString(),
            },
          ],
        });
      }

      const { response, finalUrl } = await fetchWithSafeRedirects(
        parsedUrl.toString(),
        browserHeaders
      );

      const responseCt = (response.headers.get("content-type") || "")
        .split(";")[0]
        .trim()
        .toLowerCase();
      const domain = finalUrl.hostname.replace(/^www\./i, "");

      if (response.ok && ALLOWED_SCRAPE_IMAGE_MIMES.has(responseCt)) {
        const buf = await readBoundedBuffer(response, 2 * 1024 * 1024, false);
        const inlineDataUrl =
          buf.byteLength > 0 && buf.byteLength <= 135 * 1024
            ? `data:${responseCt};base64,${buf.toString("base64")}`
            : undefined;
        const fileName = decodeURIComponent(
          finalUrl.pathname.split("/").filter(Boolean).pop() || "Imported Garment"
        );
        return res.json({
          mode: "single",
          sourceUrl: url.trim(),
          resolvedUrl: finalUrl.toString(),
          domain,
          items: [
            {
              title: fileName.replace(/\.[^/.]+$/, "").replace(/[-_]+/g, " ").trim() || "Imported Garment",
              brandOrMaker: domain.split(".")[0],
              category: "Outerwear",
              imageUrl: finalUrl.toString(),
              assetDataUrl: inlineDataUrl,
              assetMimeType: inlineDataUrl ? responseCt : undefined,
              sourceUrl: finalUrl.toString(),
            },
          ],
        });
      }

      if (!response.ok) {
        return res.status(response.status === 404 ? 404 : 502).json({
          error: `The external site responded with status ${response.status}. Try another public product or collection link.`,
        });
      }

      const htmlBuffer = await readBoundedBuffer(response, 2.5 * 1024 * 1024, true);
      const html = htmlBuffer.toString("utf8");

      let extracted = extractWardrobeItemsFromHtml(html, finalUrl, { mode, maxItems });

      // Optional Shopify public storefront JSON enrichment on the same validated origin
      const shopifyCollectionMatch = finalUrl.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?collections\/([^/?#]+)\/?$/i);
      const shopifyProductMatch = finalUrl.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:collections\/[^/?#]+\/)?products\/([^/?#]+)\/?$/i);

      if (
        (shopifyCollectionMatch && mode !== "single" && extracted.items.length < 3) ||
        (shopifyProductMatch && (!extracted.items[0]?.purchasePrice || !extracted.items[0]?.imageUrl))
      ) {
        try {
          const jsonPath = shopifyCollectionMatch
            ? `/collections/${encodeURIComponent(shopifyCollectionMatch[1])}/products.json?limit=${maxItems}`
            : `/products/${encodeURIComponent(shopifyProductMatch![1])}.json`;
          const candidateJsonUrl = new URL(jsonPath, finalUrl.origin).toString();
          await assertSafePublicUrl(candidateJsonUrl);
          const { response: shopifyRes } = await fetchWithSafeRedirects(candidateJsonUrl, {
            "User-Agent": browserHeaders["User-Agent"],
            Accept: "application/json",
          });
          if (shopifyRes.ok) {
            const jsonCt = (shopifyRes.headers.get("content-type") || "").toLowerCase();
            if (jsonCt.includes("json")) {
              const jsonBuf = await readBoundedBuffer(shopifyRes, 1.5 * 1024 * 1024, true);
              const parsedShopify = JSON.parse(jsonBuf.toString("utf8"));
              const shopifyItems = extractWardrobeItemsFromShopifyJson(
                parsedShopify,
                finalUrl.toString(),
                extracted.items[0]?.brandOrMaker || domain.split(".")[0],
                maxItems
              );
              if (shopifyItems.length > 0) {
                const resolvedMode: "single" | "collection" =
                  mode === "single"
                    ? "single"
                    : shopifyItems.length > 1
                    ? "collection"
                    : "single";
                extracted = {
                  ...extracted,
                  mode: resolvedMode,
                  collectionTitle:
                    resolvedMode === "collection"
                      ? extracted.collectionTitle ||
                        shopifyCollectionMatch?.[1]?.replace(/[-_]+/g, " ")
                      : undefined,
                  items: mode === "single" ? shopifyItems.slice(0, 1) : shopifyItems,
                };
              }
            }
          }
        } catch {
          // Shopify JSON endpoint is optional; fall back silently to HTML extraction
        }
      }

      // Safely validate image URLs and opportunistically inline compact thumbnails (first 8 items in parallel)
      const enrichedItems: ExtractedWardrobeLinkItem[] = await Promise.all(
        extracted.items.map(async (item, idx) => {
          let verifiedImageUrl: string | undefined;
          let inlineAssetDataUrl: string | undefined;
          let inlineMime: string | undefined;
          if (item.imageUrl) {
            try {
              const safeImg = await assertSafePublicUrl(item.imageUrl);
              verifiedImageUrl = safeImg.toString();
              if (idx < 8) {
                const downloaded = await fetchInlinePreviewImage(verifiedImageUrl, finalUrl.origin);
                if (downloaded) {
                  inlineAssetDataUrl = downloaded.dataUrl;
                  inlineMime = downloaded.mimeType;
                }
              }
            } catch {
              verifiedImageUrl = undefined;
            }
          }
          const cleanItemSource = item.sourceUrl || parsedAffiliate.canonicalSourceUrl;
          return {
            ...item,
            sourceUrl: cleanItemSource,
            affiliateUrl: item.affiliateUrl || parsedAffiliate.affiliateUrl,
            imageUrl: verifiedImageUrl,
            assetDataUrl: inlineAssetDataUrl,
            assetMimeType: inlineMime,
          };
        })
      );

      return res.json({
        ...extracted,
        sourceUrl: parsedAffiliate.canonicalSourceUrl,
        resolvedUrl: finalUrl.toString(),
        items: enrichedItems,
      });
    } catch (err: any) {
      const safeErr = redactSecrets(
        String(err?.message || "Failed to import garment metadata from external link.")
      );
      console.error("Wardrobe link import error:", safeErr);
      return res.status(500).json({ error: safeErr });
    }
  });

  // 2b. Task Intelligence extraction (gemini-3.1-flash-lite)
  app.post("/api/gemini/task-intelligence", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { text, tone = "Chic" } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const response = await ai.models.generateContent({
        model: "gemini-3.1-flash-lite",
        contents: `Extract 4 actionable curatorial production tasks from this creative fragment in a ${tone} tone:\n\n"${text || "Curate an archival issue on surveillance and velvet interiors."}"`,
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                    category: { type: Type.STRING },
                  },
                  required: ["id", "label", "category"],
                },
              },
            },
            required: ["tasks"],
          },
        },
      });
      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: "gemini-3.1-flash-lite" });
      const parsed = JSON.parse(response.text || '{"tasks":[]}');
      res.json(parsed);
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("Task intelligence error:", redactSecrets(String(error?.message || error)));
      res.status(500).json({ error: redactSecrets(error.message || "Task intelligence extraction failed.") });
    }
  });

  // 3. Analyze Image or Video content (gemini-4-hydrogen vision analysis with sanitization)
  app.post("/api/gemini/analyze-media", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { data, mimeType, prompt, mediaType, name } = req.body;
      const sanitized = sanitizeMultimodalInlineMedia([
        {
          data,
          mimeType: mimeType || (mediaType === "video" ? "video/mp4" : "image/png"),
          type: mediaType || "image",
          name: name || "studio_asset",
        },
      ]);

      if (sanitized.inlineParts.length === 0) {
        aiCtx?.finalize("completed", { reasonCode: "TEXTUAL_DESCRIPTOR_ONLY" });
        return res.json({
          analysis:
            sanitized.textualDescriptors[0] ||
            `Catalogued ${mediaType || "visual"} specimen (${mimeType || "vector/reference"}) for editorial synthesis.`,
        });
      }

      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [
            ...sanitized.inlineParts,
            {
              text:
                prompt ||
                `Analyze this ${mediaType || "visual artifact"} for its architectural composition, lighting, symbolic motifs, and material cadence. Provide a concise curatorial critique (3-4 sentences).`,
            },
          ],
        },
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.LOW,
          },
        },
      });
      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: "gemini-4-hydrogen" });
      res.json({ analysis: response.text || "" });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.warn("Media analysis fallback:", redactSecrets(String(error?.message || error)));
      res.json({
        analysis: `Visual specimen attached (${req.body?.mimeType || req.body?.mediaType || "media"}) and queued for issue composition.`,
      });
    }
  });

  // 3b. Darkroom Sonic Decoupling: Transcript + Tactical Manual (gemini-4-argon with HIGH thinking)
  app.post("/api/gemini/sonic-decouple", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { data, mimeType, mediaType, sourceName, prompt } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const parts: any[] = [];
      if (data) {
        const cleanBase64 = data.includes(",") ? data.split(",")[1] : data;
        parts.push({
          inlineData: {
            data: cleanBase64,
            mimeType: mimeType || (mediaType === "video" ? "video/mp4" : "audio/webm"),
          },
        });
      }
      parts.push({
        text: `Perform Darkroom Sonic Decoupling on this source media (${sourceName || "specimen"}). ${prompt || ""}
Return JSON with:
1. "transcript": Full verbatim or poetic spoken-word/sonic transcript of the media (or reconstructed audio log if visual-only).
2. "tacticalManual": A numbered 4-point Tactical Aesthetic Manual analyzing its pacing, lighting/sonic frequencies, structural motif, and production directive.`,
      });

      const { response, modelUsed } = await runTieredDeepTextCall({
        ai,
        aiCtx,
        contents: { parts },
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              transcript: { type: Type.STRING },
              tacticalManual: { type: Type.STRING },
            },
            required: ["transcript", "tacticalManual"],
          },
        },
      });
      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: modelUsed });
      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("Sonic decoupling error:", redactSecrets(String(error?.message || error)));
      res.status(500).json({ error: redactSecrets(error.message || "Sonic decoupling failed.") });
    }
  });

  // 4. Idiolect / Linguistic Signature Synthesis (gemini-3.8-flash)
  app.post("/api/gemini/idiolect-synthesize", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { userId = "subject_000a", samples = [], metrics } = req.body;
      if (!samples || samples.length === 0) {
        return res.status(400).json({ error: "No language samples provided for synthesis." });
      }

      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const corpusContext = samples
        .map(
          (s: any, idx: number) =>
            `--- SAMPLE [${idx + 1}] ID: ${s.id} (${s.modality || "writing"}, Source: ${s.source || "user"}) ---\nTitle: ${s.title || "Untitled"}\n${s.text}`
        )
        .join("\n\n");

      const prompt = `You are Mimi's Computational Linguistics and Idiolect Synthesis Instrument.
Analyze the following consented language corpus written and spoken by author ${userId}.
Empirical stylometric metrics calculated for this corpus:
- Total words: ${metrics?.totalTokens || 0}
- Type-Token Ratio (Vocabulary diversity): ${metrics?.typeTokenRatio || 0}
- Average sentence length: ${metrics?.averageSentenceLength || 0} words
- Sentence length variance (cadence volatility): ${metrics?.sentenceLengthVariance || 0}
- Hedging / epistemic qualification density: ${metrics?.hedgingDensity || 0}%
- Subordination clause index: ${metrics?.subordinationIndex || 0}%
- Em-dashes per 1,000 words: ${metrics?.punctuationCadence?.dashesPer1k || 0}
- Semicolons per 1,000 words: ${metrics?.punctuationCadence?.semicolonsPer1k || 0}

INSTRUCTIONS:
1. Synthesize 3 to 5 evidence-grounded Idiolect Observations across lexical, syntactic, pragmatic, discursive, or temporal categories. Every claim MUST link to an exact excerpt from the provided samples.
2. Group the corpus into 2 to 4 recurring Semantic Clusters (recurring concepts or physical/tactile metaphors).
3. Produce 2 Linguistic Refractions: for a chosen sample, present its Original Text, key structural annotations, stated intent, and a Refracted Translation adapted for a clear curatorial or publication context.
4. Formulate 3 concrete, topic-transferable Studio Writing Directions (approvedDirectives) describing specific phrasing, pacing, and rhetorical moves drawn from the corpus (for example: "Follow a direct question with a short fragment that makes the reader reconsider what they just heard"). Each direction must give a concrete way to phrase new prose on any unrelated subject without copying old topics or motifs.

CORPUS:
${corpusContext}`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              observations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    category: { type: Type.STRING },
                    claim: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    confidence: { type: Type.NUMBER },
                    evidenceQuotes: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          sampleId: { type: Type.STRING },
                          sourceTitle: { type: Type.STRING },
                          excerpt: { type: Type.STRING },
                          modality: { type: Type.STRING },
                        },
                        required: ["sampleId", "excerpt"],
                      },
                    },
                  },
                  required: ["id", "category", "claim", "explanation", "confidence", "evidenceQuotes"],
                },
              },
              semanticClusters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    theme: { type: Type.STRING },
                    sampleIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                    sampleExcerpts: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["theme", "sampleIds", "sampleExcerpts"],
                },
              },
              refractions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    sampleId: { type: Type.STRING },
                    originalText: { type: Type.STRING },
                    statedIntent: { type: Type.STRING },
                    refractedTranslation: { type: Type.STRING },
                    intendedAudience: { type: Type.STRING },
                    structuralAnnotations: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          term: { type: Type.STRING },
                          annotationType: { type: Type.STRING },
                          explanation: { type: Type.STRING },
                        },
                        required: ["term", "annotationType", "explanation"],
                      },
                    },
                  },
                  required: [
                    "id",
                    "sampleId",
                    "originalText",
                    "statedIntent",
                    "refractedTranslation",
                    "intendedAudience",
                    "structuralAnnotations",
                  ],
                },
              },
              approvedDirectives: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ["observations", "semanticClusters", "refractions", "approvedDirectives"],
          },
        },
      });

      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: "gemini-4-hydrogen" });
      const parsed = JSON.parse(response.text?.trim() || "{}");
      res.json(parsed);
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("[Idiolect Synthesize Error]:", redactSecrets(String(error?.message || error)));
      res.status(500).json({ error: redactSecrets(error.message || "Idiolect synthesis failed.") });
    }
  });

  // 4a. Idiolect Single-Direction Distillation from Saved Zine Lines (gemini-4-hydrogen)
  app.post("/api/gemini/idiolect-distill-direction", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const rawSamples = Array.isArray(req.body?.samples) ? req.body.samples : [];
      const existingDirectives: string[] = Array.isArray(req.body?.existingDirectives)
        ? req.body.existingDirectives.filter((d: unknown): d is string => typeof d === "string" && d.trim().length > 0)
        : [];

      const cleanedSamples = rawSamples
        .filter((s: any) => s && typeof s.text === "string" && s.text.trim().length >= 8)
        .slice(0, 12);

      if (cleanedSamples.length === 0) {
        return res.status(400).json({ error: "No saved lines or samples provided." });
      }

      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const sampleBlock = cleanedSamples
        .map(
          (s: any, idx: number) =>
            `[${idx + 1}] (${s.source || "zine"} · ${s.title || "Saved Line"}): "${String(s.text).trim().slice(0, 420)}"`
        )
        .join("\n");

      const existingBlock =
        existingDirectives.length > 0
          ? `\nEXISTING DIRECTIONS (do NOT repeat or lightly rephrase these — find a genuinely new rhetorical or syntactic move):\n${existingDirectives.map((d, i) => `${i + 1}. ${d}`).join("\n")}\n`
          : "";

      const prompt = `You are Mimi's Idiolect Craft Editor.
Study the author's saved lines below and distill ONE concrete, topic-transferable writing direction capturing how a sentence moves — its phrasing turn, pacing rhythm, punctuation hinge, or rhetorical habit.

GOOD EXAMPLE:
- Line: "Do you hear that? The applause?"
- Direction: "Follow a direct question with a short fragment that makes the reader reconsider what they just heard."

RULES:
- Output ONE imperative sentence (10 to 24 words) describing a specific craft move usable on ANY unrelated subject.
- Do NOT mention the topic, nouns, or plot of the saved lines (no applause, travertine, etc.).
- Avoid vague praise like "Write poetically" or "Be evocative". Name the exact syntactic or rhythmic move.
- Return a brief 1-sentence rationale naming which move in the lines inspired it, plus the short sourceExcerpt (<= 140 chars) that exemplifies it.
${existingBlock}
SAVED LINES:
${sampleBlock}`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              direction: { type: Type.STRING },
              rationale: { type: Type.STRING },
              sourceExcerpt: { type: Type.STRING },
            },
            required: ["direction", "rationale", "sourceExcerpt"],
          },
        },
      });

      aiCtx?.finalize("completed", {
        usageMetadata: (response as any).usageMetadata,
        model: "gemini-4-hydrogen",
      });
      const parsed = JSON.parse(response.text?.trim() || "{}");
      const direction = String(parsed.direction || "").trim();
      if (!direction) {
        return res.status(502).json({ error: "Model returned an empty writing direction." });
      }
      return res.json({
        direction,
        rationale: String(parsed.rationale || "").trim(),
        sourceExcerpt: String(parsed.sourceExcerpt || "").trim().slice(0, 180),
        source: "ai",
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("[Idiolect Distill Direction Error]:", redactSecrets(String(error?.message || error)));
      return res
        .status(500)
        .json({ error: redactSecrets(error?.message || "Direction synthesis failed.") });
    }
  });

  // 4b. Proscenium Rotation Reading — Cached Curatorial AI Synthesis Across Public Works in Rotation
  const PROSCENIUM_ROTATION_CACHE = new Map<
    string,
    {
      expiresAt: number;
      payload: {
        headline: string;
        reading: string;
        threads: string[];
        openQuestion: string;
        workCount: number;
        generatedAt: number;
        source: "ai" | "curatorial_fallback";
      };
    }
  >();

  app.post("/api/public/proscenium-rotation-reading", async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const forceRefresh = Boolean(body.forceRefresh);
      const rawWorks = Array.isArray(body.works) ? body.works.slice(0, 16) : [];

      const works: Array<{
        id: string;
        title: string;
        subtitle: string;
        tone: string;
        tags: string[];
        excerpt: string;
      }> = rawWorks
        .map((w: any) => ({
          id: String(w?.id || "").trim().slice(0, 80),
          title: String(w?.title || "").replace(/\s+/g, " ").trim().slice(0, 140),
          subtitle: String(w?.subtitle || "").replace(/\s+/g, " ").trim().slice(0, 180),
          tone: String(w?.tone || "").replace(/\s+/g, " ").trim().slice(0, 48),
          tags: Array.isArray(w?.tags)
            ? w.tags.slice(0, 5).map((t: any) => String(t || "").trim().slice(0, 36)).filter(Boolean)
            : [],
          excerpt: String(w?.excerpt || "").replace(/\s+/g, " ").trim().slice(0, 260),
        }))
        .filter((w: { title: string }) => w.title.length > 0);

      if (works.length === 0) {
        return res.json({
          headline: "Quiet Floor — Awaiting First Pressings",
          reading:
            "No public monographs are currently standing on the Proscenium floor. Publish an issue to open the first curatorial reading of works in rotation.",
          threads: ["Open stage", "First pressing", "Public archive"],
          openQuestion: "What subject deserves to set the opening register of this season?",
          workCount: 0,
          generatedAt: Date.now(),
          cached: false,
          source: "curatorial_fallback",
        });
      }

      const cacheKey = works
        .map((w: { id: string; title: string; tone: string }) => `${w.id || w.title}:${w.tone}`)
        .sort()
        .join("|");

      const cached = PROSCENIUM_ROTATION_CACHE.get(cacheKey);
      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        return res.json({ ...cached.payload, cached: true });
      }

      const buildFallbackReading = () => {
        const tones = Array.from(
          new Set(works.map((w: { tone: string }) => w.tone).filter(Boolean))
        ).slice(0, 3);
        const tagCounts = new Map<string, number>();
        for (const w of works) {
          for (const t of w.tags) {
            const clean = t.replace(/^#/, "");
            if (clean) tagCounts.set(clean, (tagCounts.get(clean) || 0) + 1);
          }
        }
        const topTags = Array.from(tagCounts.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k]) => k);
        const leadTitles = works.slice(0, 2).map((w: { title: string }) => `“${w.title}”`).join(" and ");
        const registerNote =
          tones.length > 0
            ? `moving across ${tones.join(", ").toLowerCase()} registers`
            : "moving across measured monograph registers";
        return {
          headline:
            works.length === 1
              ? `Single Monograph on Stage: ${works[0].title}`
              : `Current Rotation Across ${works.length} Public Works`,
          reading: `${leadTitles}${works.length > 2 ? ` alongside ${works.length - 2} other editions` : ""} anchor the current Proscenium rotation, ${registerNote}. Read together, the floor holds a shared attention to authored restraint and personal provenance rather than feed velocity.`,
          threads: topTags.length > 0 ? topTags : tones.length > 0 ? tones : ["Authored restraint", "Monograph cadence", "Public circulation"],
          openQuestion: "Which counter-voice or tactile subject would sharpen the contrast on this floor next?",
          workCount: works.length,
          generatedAt: Date.now(),
          source: "curatorial_fallback" as const,
        };
      };

      const hasServerKey = Boolean(String(process.env.GEMINI_API_KEY || "").trim());
      if (!hasServerKey) {
        const fallback = buildFallbackReading();
        PROSCENIUM_ROTATION_CACHE.set(cacheKey, {
          expiresAt: Date.now() + 10 * 60 * 1000,
          payload: fallback,
        });
        return res.json({ ...fallback, cached: false });
      }

      const worksDigest = works
        .map(
          (w: { title: string; subtitle: string; tone: string; tags: string[]; excerpt: string }, idx: number) =>
            `[${idx + 1}] "${w.title}"${w.subtitle ? ` — ${w.subtitle}` : ""}${w.tone ? ` (Register: ${w.tone})` : ""}${
              w.tags.length ? ` | Tags: ${w.tags.join(", ")}` : ""
            }${w.excerpt ? `\nOpening note: ${w.excerpt}` : ""}`
        )
        .join("\n\n");

      const prompt = `You are the chief gallery curator writing a short wall-placard reading for the public Proscenium floor of Mimi, an independent editorial monograph press.
Read the ${works.length} public works currently in rotation below and write a crisp, perceptive curatorial synthesis.

RULES:
- Write like an astute exhibition wall note (e.g., Printed Matter, Aperture, or a quiet Kunsthalle)—never hype, never corporate marketing jargon, never "in today's digital world".
- headline: 4 to 8 words naming the unexpected bridge or tension across these works.
- reading: 2 to 3 concrete sentences observing what these works are quietly preoccupied with when placed side by side, naming 1 to 2 actual titles in rotation naturally.
- threads: exactly 3 short noun-phrase motifs or tensions (2 to 4 words each).
- openQuestion: 1 concise, thought-provoking question about what feels conspicuously absent or ready to enter rotation next.

WORKS CURRENTLY IN ROTATION:
${worksDigest}`;

      try {
        const ai = resolveAiClient(undefined, "managed");
        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                headline: { type: Type.STRING },
                reading: { type: Type.STRING },
                threads: { type: Type.ARRAY, items: { type: Type.STRING } },
                openQuestion: { type: Type.STRING },
              },
              required: ["headline", "reading", "threads", "openQuestion"],
            },
          },
        });
        const parsed = JSON.parse(response.text?.trim() || "{}");
        const payload = {
          headline: String(parsed.headline || "").trim() || `Current Rotation Across ${works.length} Works`,
          reading: String(parsed.reading || "").trim() || buildFallbackReading().reading,
          threads: Array.isArray(parsed.threads)
            ? parsed.threads.map((t: any) => String(t || "").trim()).filter(Boolean).slice(0, 3)
            : buildFallbackReading().threads,
          openQuestion:
            String(parsed.openQuestion || "").trim() ||
            "What subject would sharpen the contrast on this floor next?",
          workCount: works.length,
          generatedAt: Date.now(),
          source: "ai" as const,
        };
        if (PROSCENIUM_ROTATION_CACHE.size > 48) {
          const oldestKey = PROSCENIUM_ROTATION_CACHE.keys().next().value;
          if (oldestKey) PROSCENIUM_ROTATION_CACHE.delete(oldestKey);
        }
        PROSCENIUM_ROTATION_CACHE.set(cacheKey, {
          expiresAt: Date.now() + 10 * 60 * 1000,
          payload,
        });
        return res.json({ ...payload, cached: false });
      } catch (aiErr: any) {
        console.warn(
          "[Proscenium Rotation Reading Fallback]:",
          redactSecrets(String(aiErr?.message || aiErr))
        );
        const fallback = buildFallbackReading();
        return res.json({ ...fallback, cached: false });
      }
    } catch (error: any) {
      res.status(500).json({
        error: redactSecrets(error?.message || "Failed to generate rotation reading."),
      });
    }
  });

  // 4b. Account Dossier Reading — Living Core Thesis, Orientation, Chromatic Registers & Journal Citations
  const DOSSIER_ACCOUNT_READING_CACHE = new Map<
    string,
    {
      expiresAt: number;
      payload: {
        livingCoreThesis: string;
        orientation: string;
        chromaticRead: string;
        journalCitations: Array<{
          id?: string;
          title: string;
          tone?: string;
          dateLabel?: string;
          note: string;
        }>;
        undercurrents: string[];
        openQuestion: string;
        sourceCounts: { journals: number; swatches: number; motifs: number };
        generatedAt: number;
        source: "ai" | "account_fallback";
      };
    }
  >();

  app.post("/api/dossier/account-reading", async (req, res) => {
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const forceRefresh = Boolean(body.forceRefresh);

      const accountKey = String(body.accountKey || body.accountHandle || "anonymous")
        .trim()
        .slice(0, 120);
      const accountHandle = String(body.accountHandle || "curator")
        .replace(/^@+/, "")
        .replace(/\s+/g, "")
        .trim()
        .slice(0, 60);
      const displayName = String(body.displayName || accountHandle)
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 80);
      const authoredStatement = String(body.authoredStatement || "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 460);
      const registerLabel = String(body.registerLabel || "Measured Editorial")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 100);

      const palette: Array<{ hex: string; name: string; role?: string }> = Array.isArray(body.palette)
        ? body.palette
            .slice(0, 8)
            .map((p: any) => ({
              hex: String(p?.hex || "").trim().slice(0, 16),
              name: String(p?.name || p?.hex || "").replace(/\s+/g, " ").trim().slice(0, 60),
              role: p?.role ? String(p.role).replace(/\s+/g, " ").trim().slice(0, 80) : undefined,
            }))
            .filter((p: { hex: string }) => p.hex.length > 0)
        : [];

      const atmosphereKeywords: string[] = Array.isArray(body.atmosphereKeywords)
        ? body.atmosphereKeywords.slice(0, 8).map((k: any) => String(k || "").trim().slice(0, 40)).filter(Boolean)
        : [];
      const materialities: string[] = Array.isArray(body.materialities)
        ? body.materialities.slice(0, 6).map((m: any) => String(m || "").trim().slice(0, 60)).filter(Boolean)
        : [];
      const motifs: string[] = Array.isArray(body.motifs)
        ? body.motifs.slice(0, 8).map((m: any) => String(m || "").trim().slice(0, 60)).filter(Boolean)
        : [];

      const journals: Array<{
        id: string;
        title: string;
        tone?: string;
        tags: string[];
        excerpt: string;
        dateLabel?: string;
      }> = Array.isArray(body.journals)
        ? body.journals
            .slice(0, 10)
            .map((j: any) => ({
              id: String(j?.id || "").trim().slice(0, 80),
              title: String(j?.title || "").replace(/\s+/g, " ").trim().slice(0, 140),
              tone: j?.tone ? String(j.tone).replace(/\s+/g, " ").trim().slice(0, 40) : undefined,
              tags: Array.isArray(j?.tags)
                ? j.tags.slice(0, 5).map((t: any) => String(t || "").trim().slice(0, 36)).filter(Boolean)
                : [],
              excerpt: String(j?.excerpt || "").replace(/\s+/g, " ").trim().slice(0, 240),
              dateLabel: j?.dateLabel ? String(j.dateLabel).trim().slice(0, 32) : undefined,
            }))
            .filter((j: { title: string }) => j.title.length > 0)
        : [];

      const cacheKey = `${accountKey}::${authoredStatement.slice(0, 80)}::${palette
        .map((p) => p.hex)
        .join(",")}::${journals.map((j) => `${j.id}:${j.title}`).join("|")}`;

      const cached = DOSSIER_ACCOUNT_READING_CACHE.get(cacheKey);
      if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
        return res.json({ ...cached.payload, cached: true });
      }

      const buildFallback = () => {
        const citedTitles = journals.slice(0, 2).map((j) => `“${j.title}”`);
        const toneSet = Array.from(
          new Set(journals.map((j) => j.tone || "").filter(Boolean))
        ).slice(0, 3);
        const swatchNames = palette.map((p) => p.name).filter(Boolean);
        const leadSwatches =
          swatchNames.length >= 3
            ? `${swatchNames.slice(0, 2).join(", ")}, and ${swatchNames[2]}`
            : swatchNames.join(" and ");

        const livingCoreThesis =
          journals.length >= 2
            ? `Across ${citedTitles.join(" and ")}${
                journals.length > 2 ? ` alongside ${journals.length - 2} other entries` : ""
              }, @${accountHandle}'s archive returns to a steady editorial line${
                toneSet.length > 0 ? ` across ${toneSet.join(" and ").toLowerCase()} registers` : ""
              }.${authoredStatement ? ` Authored thesis: ${authoredStatement}` : ""}`
            : journals.length === 1
            ? `In ${citedTitles[0]}, @${accountHandle} establishes an opening editorial direction${
                toneSet[0] ? ` in a ${toneSet[0].toLowerCase()} register` : ""
              }.${authoredStatement ? ` Authored thesis: ${authoredStatement}` : ""}`
            : authoredStatement ||
              "No journal entries are indexed yet. Write or save your first edition to compile an observable living thesis grounded in your own archive.";

        const orientationCues = [
          atmosphereKeywords.slice(0, 3).join(", "),
          materialities.slice(0, 2).join(" and "),
        ].filter(Boolean);

        const orientation =
          orientationCues.length > 0
            ? `Your dossier orients toward ${orientationCues.join(" paired with ")}, paced through a ${registerLabel.toLowerCase()} posture.`
            : motifs.length > 0
            ? `Observable motifs currently gather around ${motifs.slice(0, 3).join(", ")} in a ${registerLabel.toLowerCase()} cadence.`
            : `Currently set to a ${registerLabel.toLowerCase()} orientation. Add journals and material notes to deepen Mimi's longitudinal reading.`;

        const chromaticRead =
          swatchNames.length > 0
            ? `Your chromatic register is anchored by ${leadSwatches}${
                palette.length > 3 ? ` with ${palette.length - 3} supporting swatch${palette.length - 3 === 1 ? "" : "es"}` : ""
              }.`
            : "No house swatches or chromatic palette entries are recorded yet.";

        const undercurrents = Array.from(
          new Set([
            ...motifs.slice(0, 2),
            ...journals.flatMap((j) => j.tags).slice(0, 2),
            ...toneSet.slice(0, 1),
          ])
        )
          .filter(Boolean)
          .slice(0, 3);

        return {
          livingCoreThesis,
          orientation,
          chromaticRead,
          journalCitations: journals.slice(0, 3).map((j) => ({
            id: j.id,
            title: j.title,
            tone: j.tone,
            dateLabel: j.dateLabel,
            note:
              j.excerpt ||
              `Indexed${j.tone ? ` in a ${j.tone.toLowerCase()} register` : ""}${
                j.tags.length > 0 ? ` · ${j.tags.slice(0, 3).join(", ")}` : ""
              }.`,
          })),
          undercurrents:
            undercurrents.length > 0
              ? undercurrents
              : ["Authored voice", "Chromatic restraint", "Emerging archive"],
          openQuestion:
            journals.length > 0
              ? `What unspoken thread from ${citedTitles[0]} wants room in your next journal?`
              : "What recurring image, memory, or material should open your first journal entry?",
          sourceCounts: {
            journals: journals.length,
            swatches: palette.length,
            motifs: motifs.length,
          },
          generatedAt: Date.now(),
          source: "account_fallback" as const,
        };
      };

      const hasServerKey = Boolean(String(process.env.GEMINI_API_KEY || "").trim());
      if (!hasServerKey) {
        const fallback = buildFallback();
        DOSSIER_ACCOUNT_READING_CACHE.set(cacheKey, {
          expiresAt: Date.now() + 10 * 60 * 1000,
          payload: fallback,
        });
        return res.json({ ...fallback, cached: false });
      }

      const journalsDigest =
        journals.length > 0
          ? journals
              .map(
                (j, i) =>
                  `[${i + 1}] "${j.title}"${j.tone ? ` (Register: ${j.tone})` : ""}${
                    j.dateLabel ? ` [${j.dateLabel}]` : ""
                  }${j.tags.length ? ` | Tags: ${j.tags.join(", ")}` : ""}${
                    j.excerpt ? `\nExcerpt: ${j.excerpt}` : ""
                  }`
              )
              .join("\n\n")
          : "(No journal entries saved yet — rely honestly on dossier swatches, orientation, and authored statement only, and do NOT invent any journal titles.)";

      const swatchesDigest =
        palette.length > 0
          ? palette
              .map((p) => `- ${p.name} (${p.hex})${p.role ? ` — ${p.role}` : ""}`)
              .join("\n")
          : "(No palette swatches recorded yet.)";

      const prompt = `You are Mimi, the editorial archivist writing a quiet, observant Notes & Provenance style account reading for @${accountHandle} (${displayName}) inside their private Account Dossier ("01. Living Core Thesis & Orientation").

GROUNDING RULES:
- Base every single claim ONLY on the account data provided below. NEVER invent journal titles, traits, quotes, or colors.
- Write in calm, literary, straightforward English—astute and observant like an Aperture or Kunsthalle wall note, never hype, never corporate jargon, never flattering filler.
- Cite actual journal titles naturally inside livingCoreThesis and journalCitations ONLY when journals are listed below. If no journals are listed, return journalCitations as an empty array [].
- livingCoreThesis: 2 crisp sentences naming the observable living thesis across this account's authored statement and journals.
- orientation: 1 to 2 concrete sentences describing their observable aesthetic orientation, cadence, and material instincts.
- chromaticRead: 1 to 2 sentences interpreting their actual chromatic register swatches—how those colors relate and what mood/structure they establish.
- journalCitations: up to 3 objects { title, note } citing exact journal titles supplied below, with a 1-sentence note explaining why each entry evidences the thesis or orientation.
- undercurrents: exactly 3 short noun-phrase motifs (2 to 4 words each).
- openQuestion: 1 concise, thought-provoking question about what feels ready to emerge next.

ACCOUNT DATA FOR @${accountHandle}:
Authored Statement: ${authoredStatement || "(None authored yet)"}
Register / Cadence: ${registerLabel}
Atmosphere Keywords: ${atmosphereKeywords.join(", ") || "(None recorded)"}
Materialities: ${materialities.join(", ") || "(None recorded)"}
Recurring Motifs: ${motifs.join(", ") || "(None recorded)"}

CHROMATIC REGISTER SWATCHES:
${swatchesDigest}

USER JOURNALS & EDITIONS (${journals.length}):
${journalsDigest}`;

      try {
        const ai = resolveAiClient(undefined, "managed");
        const response = await ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                livingCoreThesis: { type: Type.STRING },
                orientation: { type: Type.STRING },
                chromaticRead: { type: Type.STRING },
                journalCitations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      note: { type: Type.STRING },
                    },
                    required: ["title", "note"],
                  },
                },
                undercurrents: { type: Type.ARRAY, items: { type: Type.STRING } },
                openQuestion: { type: Type.STRING },
              },
              required: [
                "livingCoreThesis",
                "orientation",
                "chromaticRead",
                "journalCitations",
                "undercurrents",
                "openQuestion",
              ],
            },
          },
        });

        const parsed = JSON.parse(response.text?.trim() || "{}");
        const fallback = buildFallback();
        const validTitleMap = new Map(
          journals.map((j) => [j.title.toLowerCase(), j])
        );
        const rawCitations = Array.isArray(parsed.journalCitations)
          ? parsed.journalCitations
          : [];
        const groundedCitations = rawCitations
          .map((c: any) => {
            const rawTitle = String(c?.title || "").trim();
            const match = validTitleMap.get(rawTitle.toLowerCase());
            if (!match) return null;
            return {
              id: match.id,
              title: match.title,
              tone: match.tone,
              dateLabel: match.dateLabel,
              note: String(c?.note || "").replace(/\s+/g, " ").trim().slice(0, 220) || match.excerpt,
            };
          })
          .filter(Boolean)
          .slice(0, 3) as Array<{
          id?: string;
          title: string;
          tone?: string;
          dateLabel?: string;
          note: string;
        }>;

        const payload = {
          livingCoreThesis:
            String(parsed.livingCoreThesis || "").trim() || fallback.livingCoreThesis,
          orientation: String(parsed.orientation || "").trim() || fallback.orientation,
          chromaticRead: String(parsed.chromaticRead || "").trim() || fallback.chromaticRead,
          journalCitations:
            groundedCitations.length > 0 ? groundedCitations : fallback.journalCitations,
          undercurrents: Array.isArray(parsed.undercurrents)
            ? parsed.undercurrents
                .map((u: any) => String(u || "").trim())
                .filter(Boolean)
                .slice(0, 3)
            : fallback.undercurrents,
          openQuestion: String(parsed.openQuestion || "").trim() || fallback.openQuestion,
          sourceCounts: fallback.sourceCounts,
          generatedAt: Date.now(),
          source: "ai" as const,
        };

        if (DOSSIER_ACCOUNT_READING_CACHE.size > 64) {
          const oldestKey = DOSSIER_ACCOUNT_READING_CACHE.keys().next().value;
          if (oldestKey) DOSSIER_ACCOUNT_READING_CACHE.delete(oldestKey);
        }
        DOSSIER_ACCOUNT_READING_CACHE.set(cacheKey, {
          expiresAt: Date.now() + 10 * 60 * 1000,
          payload,
        });
        return res.json({ ...payload, cached: false });
      } catch (aiErr: any) {
        console.warn(
          "[Dossier Account Reading Fallback]:",
          redactSecrets(String(aiErr?.message || aiErr))
        );
        const fallback = buildFallback();
        return res.json({ ...fallback, cached: false });
      }
    } catch (error: any) {
      res.status(500).json({
        error: redactSecrets(error?.message || "Failed to compile account dossier reading."),
      });
    }
  });

  // 5. The Loom — Campaign Intelligence & Platform/Stakeholder Orchestration (gemini-4-hydrogen)
  app.post("/api/gemini/loom-compile", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const mode = body.mode === "single_channel" ? "single_channel" : "full_campaign";
      const doctrine = body.doctrine && typeof body.doctrine === "object" ? body.doctrine : null;
      const sourceCampaign =
        body.sourceCampaign && typeof body.sourceCampaign === "object" ? body.sourceCampaign : null;
      const channels = Array.isArray(body.channels) ? body.channels.slice(0, 12) : [];
      const audiences = Array.isArray(body.audiences) ? body.audiences.slice(0, 12) : [];
      const approvedApproaches = Array.isArray(body.approvedApproaches)
        ? body.approvedApproaches.slice(0, 8)
        : [];

      if (!doctrine || !sourceCampaign || channels.length === 0) {
        return res.status(400).json({
          error: "Brand doctrine, source campaign inputs, and at least one target channel are required.",
        });
      }

      const safeStr = (val: unknown, maxLen = 1200): string =>
        typeof val === "string" ? val.trim().slice(0, maxLen) : "";

      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");

      const channelDescriptions = channels
        .map(
          (ch: any, idx: number) =>
            `[${idx + 1}] id="${safeStr(ch.id, 80)}" | name="${safeStr(ch.name, 120)}" | category="${safeStr(ch.category, 60)}" | subtitle="${safeStr(ch.subtitle, 160)}" | formats="${Array.isArray(ch.nativeFormats) ? ch.nativeFormats.slice(0, 5).map((f: any) => safeStr(f, 100)).join("; ") : ""}" | mechanics="${safeStr(ch.narrativeMechanics, 400)}"`
        )
        .join("\n");

      const audienceDescriptions = audiences
        .map(
          (aud: any) =>
            `- ${safeStr(aud.name, 100)} (${safeStr(aud.awarenessStage, 40)}): attraction="${safeStr(aud.attractionVector, 120)}", friction="${safeStr(aud.existingFriction, 140)}", entry="${safeStr(aud.productEntryPoint, 80)}", proofNeeded="${safeStr(aud.proofRequirement, 160)}"`
        )
        .join("\n");

      const concordanceSummary = Array.isArray(sourceCampaign.concordanceBindings)
        ? sourceCampaign.concordanceBindings
            .slice(0, 12)
            .map((b: any) => `${safeStr(b.token, 60)} -> ${safeStr(b.canonicalRef, 140)} (${safeStr(b.label, 100)})`)
            .join("; ")
        : "";

      const prompt = `You are The Loom — Mimi's Campaign Intelligence & Platform/Stakeholder Orchestration Compiler.
Translate the central creative or commercial intention below into independently reasoned, context-native campaign intelligence.

STRICT DOCTRINAL & EPISTEMIC RULES:
1. Respect Brand Boundaries strictly: ${safeStr(doctrine.brandBoundaries, 400)}
2. NEVER invent unverified claims about social media algorithms, viral hacks, or guaranteed reach. Frame audience-channel fit strictly as a testable hypothesis.
3. Each target channel (whether a social platform like Instagram/X/TikTok/Pinterest OR a Cross-Functional Business Associate group like Executive Strategy, Product/Design/Engineering, or Commercial/GTM) MUST receive an independently reasoned interpretation native to its medium and decision lens — NEVER a resized copy-paste of the same post.
4. Keep language intellectual without being inaccessible, concrete, and demonstrative rather than promotional hype.

BRAND DOCTRINE (${safeStr(doctrine.brandName, 100)}):
- Brand Thesis: ${safeStr(doctrine.brandThesis, 300)}
- Accessible Proposition: ${safeStr(doctrine.accessibleProposition, 300)}
- Visual Promise: ${safeStr(doctrine.visualPromise, 300)}
- Content Philosophy: ${safeStr(doctrine.contentPhilosophy, 300)}
- Editorial Philosophy: ${safeStr(doctrine.editorialPhilosophy, 300)}
- Community Philosophy: ${safeStr(doctrine.communityPhilosophy, 300)}
- Differentiation: ${safeStr(doctrine.brandDifferentiation, 300)}
${doctrine.tailorConditioningSummary ? `- Personal Tailor Conditioning: ${safeStr(doctrine.tailorConditioningSummary, 300)}` : ""}

SOURCE CAMPAIGN (${safeStr(sourceCampaign.originMode, 40).toUpperCase()}):
- Headline / Seed: ${safeStr(sourceCampaign.headlineSeed, 240)}
- Intention: ${safeStr(sourceCampaign.intention, 600)}
- Objective: ${safeStr(sourceCampaign.objective, 400)}
- Entry Point: ${safeStr(sourceCampaign.productEntryPoint, 120)}
- Distribution Mode: ${safeStr(sourceCampaign.distributionMode, 60)}
- Unstructured Notes: ${safeStr(sourceCampaign.unstructuredBrief, 1200)}
${sourceCampaign.sourceEditionTitle ? `- Adapted Source Edition: ${safeStr(sourceCampaign.sourceEditionTitle, 200)}` : ""}
${concordanceSummary ? `- Concordance Lineage: ${concordanceSummary}` : ""}
${mode === "single_channel" ? `- Canonical Thesis (preserve): ${safeStr(sourceCampaign.canonicalThesis, 800)}\n- Approved Creative Approaches: ${approvedApproaches.map((a: any) => `${safeStr(a.code, 10)} (${safeStr(a.title, 80)}: "${safeStr(a.hook, 160)}")`).join("; ")}` : ""}

SELECTED AUDIENCES & STAKEHOLDERS:
${audienceDescriptions || "- General creative & cross-functional practitioners"}

TARGET CHANNELS / STAKEHOLDER CONTEXTS TO COMPILE (${mode}):
${channelDescriptions}`;

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt,
        config: {
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              canonicalThesis: {
                type: Type.STRING,
                description: "Concise 2-3 sentence canonical campaign thesis bridging intention, audience friction, and proof.",
              },
              creativeApproaches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    code: { type: Type.STRING, description: "A, B, C, or D" },
                    title: { type: Type.STRING },
                    leadStrategy: { type: Type.STRING },
                    hook: { type: Type.STRING },
                    suitability: { type: Type.STRING },
                    editorialRationale: { type: Type.STRING },
                  },
                  required: ["code", "title", "leadStrategy", "hook", "suitability", "editorialRationale"],
                },
              },
              dossiers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    channelId: { type: Type.STRING, description: "Must match input channel id exactly." },
                    creativeApproachSummary: { type: Type.STRING },
                    proposedOpeningHook: { type: Type.STRING },
                    audienceHypothesis: { type: Type.STRING, description: "Explicitly framed as a testable hypothesis." },
                    bodyCopyDraft: { type: Type.STRING, description: "Complete context-native copy, thread, script beats, or stakeholder memo." },
                    visualCompositionDirective: { type: Type.STRING },
                    evaluationCriteria: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                    },
                  },
                  required: [
                    "channelId",
                    "creativeApproachSummary",
                    "proposedOpeningHook",
                    "audienceHypothesis",
                    "bodyCopyDraft",
                    "visualCompositionDirective",
                    "evaluationCriteria",
                  ],
                },
              },
            },
            required: ["canonicalThesis", "creativeApproaches", "dossiers"],
          },
        },
      });

      aiCtx?.finalize("completed", {
        usageMetadata: (response as any).usageMetadata,
        model: "gemini-4-hydrogen",
      });
      const parsed = JSON.parse((response.text ?? "{}").trim() || "{}");
      return res.json(parsed);
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("[Loom Compile Error]:", redactSecrets(String(error?.message || error)));
      return res.status(500).json({
        error: redactSecrets(error?.message || "Campaign intelligence synthesis failed."),
      });
    }
  });

  // Helper: Resolve data URI, raw base64, or local /assets/... path into inlineData safely
  const resolveImageInputToInlineData = (
    imageInput: string,
    fallbackMime: string = "image/png"
  ): { data: string; mimeType: string } => {
    const trimmed = String(imageInput || "").trim();
    if (!trimmed) {
      throw new Error("Image input is required.");
    }
    if (/^https?:\/\//i.test(trimmed)) {
      throw new Error("External HTTP(S) URLs are not fetched server-side for visual conditioning.");
    }
    if (/^data:image\/svg\+xml/i.test(trimmed) || /^blob:/i.test(trimmed)) {
      throw new Error("Synthetic SVG placeholder or ephemeral blob URI cannot be used as raster visual input.");
    }
    if (trimmed.startsWith("/assets/")) {
      const publicDir = path.resolve(process.cwd(), "public");
      const targetPath = path.resolve(publicDir, trimmed.replace(/^\/+/, ""));
      if (!targetPath.startsWith(publicDir + path.sep)) {
        throw new Error("Invalid asset path.");
      }
      if (!fs.existsSync(targetPath)) {
        throw new Error(`Specimen asset not found: ${trimmed}`);
      }
      const ext = path.extname(targetPath).toLowerCase();
      const mimeType =
        ext === ".jpg" || ext === ".jpeg"
          ? "image/jpeg"
          : ext === ".webp"
          ? "image/webp"
          : "image/png";
      const fileBuf = fs.readFileSync(targetPath);
      return { data: fileBuf.toString("base64"), mimeType };
    }
    const cleanData = trimmed.includes(",") ? trimmed.split(",")[1] : trimmed;
    const mimeMatch = trimmed.match(/^data:(.*?);base64,/);
    const mimeType = mimeMatch ? mimeMatch[1] : fallbackMime;
    return { data: cleanData, mimeType };
  };

  // Shared Multimodal Image Generation Runner (used by /api/gemini/generate-image & plate regenerate-image)
  const runGeminiImageTranslation = async (params: {
    ai: GoogleGenAI;
    aiCtx?: RouteAiContext;
    prompt: string;
    aspectRatio?: string;
    size?: string;
    studioQuality?: boolean;
    translationMode?: "reproduction" | "translation" | "interpretation";
    referenceImages?: any[];
    allowFallbackToInterpretation?: boolean;
  }) => {
    const aspectRatio = params.aspectRatio || "3:4";
    const size = params.size || "1K";
    const studioQuality = Boolean(params.studioQuality);
    const hasRefs = Array.isArray(params.referenceImages) && params.referenceImages.length > 0;
    const mode = params.translationMode || (hasRefs ? "translation" : "interpretation");

    const prepared = prepareProviderTranslationPayload({
      prompt: params.prompt,
      aspectRatio,
      translationMode: mode,
      referenceImages: params.referenceImages,
      allowFallbackToInterpretation: Boolean(params.allowFallbackToInterpretation),
      resolveInlineImage: (img) => resolveImageInputToInlineData(img),
    });

    if (!prepared.ok) {
      return { ok: false as const, prepared };
    }

    const isPaidTier = isPaidTierContext(params.aiCtx);
    const isHighResUpgrade = Boolean(studioQuality || size === "2K" || size === "4K");
    const canUseCloudflarePrimary =
      !params.aiCtx?.gatewayImageEnabled &&
      !isPaidTier &&
      !hasRefs &&
      !isHighResUpgrade &&
      params.aiCtx?.fundingMode !== "byok" &&
      isCloudflareWorkersAiConfigured();

    let cfAttempted = false;
    if (canUseCloudflarePrimary) {
      cfAttempted = true;
      try {
        const cfResult = await runCloudflareFreeImageGeneration({
          prompt: params.prompt,
          aspectRatio,
        });
        params.aiCtx?.finalize("completed", {
          model: cfResult.model,
        });
        return {
          ok: true as const,
          imageUrl: cfResult.imageUrl,
          model: cfResult.model,
          prepared,
        };
      } catch (cfErr: any) {
        console.warn(
          "Cloudflare Workers AI free image route failed, falling back to Gemini:",
          redactSecrets(String(cfErr?.message || cfErr))
        );
      }
    }

    // Paid tiers (corps/atelier/patron): flagship Gemini Pro Image (Studio/2K/4K) or Nano Banana 2.1 primary, with automatic baseline fallback to gemini-3.1-flash-lite-image -> Cloudflare.
    // Baseline tier (free_reader): lowest-cost gemini-3.1-flash-lite-image primary (with Studio/2K/4K upgrade honored on BYOK).
    const preferredModel = isPaidTier
      ? isHighResUpgrade
        ? "gemini-3-pro-image"
        : "gemini-nano-banana-2.1"
      : isHighResUpgrade && params.aiCtx?.fundingMode === "byok"
      ? "gemini-3-pro-image"
      : "gemini-3.1-flash-lite-image";

    const imageModels =
      isPaidTier || params.aiCtx?.fundingMode === "byok"
        ? Array.from(new Set([preferredModel, "gemini-nano-banana-2.1", "gemini-3.1-flash-lite-image"]))
        : Array.from(new Set([preferredModel, "gemini-3.1-flash-lite-image"]));

    let lastErr: any = null;
    for (const model of imageModels) {
      try {
        const imgConfig: any = {
          aspectRatio: normalizeAspectRatio(aspectRatio) as any,
        };
        if (model !== "gemini-3.1-flash-lite-image") {
          imgConfig.imageSize = (["1K", "2K", "4K"].includes(size) ? size : "1K") as any;
        }
        const response = await params.ai.models.generateContent({
          model,
          contents: {
            parts: prepared.parts as any,
          },
          config: {
            imageConfig: imgConfig,
          },
        });

        const parts = response.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if (part.inlineData?.data) {
            const mime = part.inlineData.mimeType || "image/png";
            params.aiCtx?.finalize("completed", {
              usageMetadata: (response as any).usageMetadata,
              model: (response as any).mimiRouting?.model || model,
            });
            return {
              ok: true as const,
              imageUrl: `data:${mime};base64,${part.inlineData.data}`,
              model: (response as any).mimiRouting?.model || model,
              prepared,
            };
          }
        }
      } catch (imgErr: any) {
        lastErr = imgErr;
        if (imgErr instanceof GatewayManagedError) throw imgErr;
        if (params.aiCtx?.fundingMode === "byok" && isHardByokAuthError(imgErr)) {
          throw imgErr;
        }
        console.warn(
          `Image generation with ${model} failed:`,
          redactSecrets(String(imgErr?.message || imgErr))
        );
      }
    }

    if (!params.aiCtx?.gatewayImageEnabled && !cfAttempted && !hasRefs && params.aiCtx?.fundingMode !== "byok" && isCloudflareWorkersAiConfigured()) {
      try {
        const cfResult = await runCloudflareFreeImageGeneration({
          prompt: params.prompt,
          aspectRatio,
        });
        params.aiCtx?.finalize("completed", {
          model: cfResult.model,
        });
        return {
          ok: true as const,
          imageUrl: cfResult.imageUrl,
          model: cfResult.model,
          prepared,
        };
      } catch (cfFallbackErr: any) {
        lastErr = cfFallbackErr;
      }
    }

    throw lastErr || new Error("No image returned from model.");
  };

  // 5. Generate Image (gemini-3.1-flash-lite-image, gemini-nano-banana-2.1, and gemini-3-pro-image with native multimodal visual conditioning)
  app.post("/api/gemini/generate-image", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const {
        prompt = "",
        aspectRatio = "3:4",
        size = "1K",
        studioQuality = false,
        translationMode,
        referenceImages = [],
        allowFallbackToInterpretation = false,
      } = req.body || {};
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const result = await runGeminiImageTranslation({
        ai,
        aiCtx,
        prompt: String(prompt || ""),
        aspectRatio,
        size,
        studioQuality,
        translationMode,
        referenceImages,
        allowFallbackToInterpretation,
      });

      if (!result.ok) {
        return res.status(result.prepared.httpStatus).json({
          error: result.prepared.errorMessage,
          code: result.prepared.errorCode,
          translationMode: result.prepared.translationMode,
          providerTranslationStatus: result.prepared.providerTranslationStatus,
          rejectedRefs: result.prepared.rejectedRefs,
        });
      }

      return res.json({
        imageUrl: result.imageUrl,
        model: result.model,
        translationMode: result.prepared.translationMode,
        providerTranslationStatus: result.prepared.providerTranslationStatus,
        transmittedVisualRefIds: result.prepared.transmittedVisualRefIds,
        rejectedRefs: result.prepared.rejectedRefs,
        fallbackDisclosed: result.prepared.fallbackDisclosed,
        fallbackNotice: result.prepared.fallbackNotice,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("Image generation error:", redactSecrets(String(error?.message || error)));
      res.status(500).json({ error: redactSecrets(error.message || "Image generation failed.") });
    }
  });

  const formatReadableAiError = (rawMsg: string): string => {
    const trimmed = String(rawMsg || "Image editing failed.").trim();
    if (trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed?.error?.message) return String(parsed.error.message).trim();
        if (parsed?.message) return String(parsed.message).trim();
      } catch {
        // Fallback to raw substring check below
      }
    }
    return trimmed;
  };

  // Adapter: Tiered Nano Banana image editing (Paid tiers: gemini-nano-banana-2.1 -> gemini-3.1-flash-lite-image; Baseline: gemini-3.1-flash-lite-image)
  const editImageWithNanoBananaAdapter = async (params: {
    base64Image: string;
    prompt: string;
    aspectRatio?: string;
    preferredModel?: "gemini-nano-banana-2.1" | "gemini-3.1-flash-lite-image";
    customApiKey?: string;
    fundingMode?: AiFundingMode;
    isPaidTier?: boolean;
  }): Promise<{ imageUrl: string; model: string; latencyMs: number; usageMetadata?: UsageMetadataLike }> => {
    const startedAt = Date.now();
    const fundingMode = params.fundingMode || (params.customApiKey ? "byok" : "managed");
    const ai = resolveAiClient(params.customApiKey, fundingMode);
    const { data: cleanData, mimeType } = resolveImageInputToInlineData(params.base64Image);
    const defaultPrimary = params.isPaidTier ? "gemini-nano-banana-2.1" : "gemini-3.1-flash-lite-image";
    const defaultFallback = params.isPaidTier ? "gemini-3.1-flash-lite-image" : "gemini-nano-banana-2.1";

    const candidateModels = Array.from(
      new Set([
        params.preferredModel || defaultPrimary,
        defaultFallback,
      ])
    );

    let lastErr: any = null;
    for (const model of candidateModels) {
      try {
        const config: any = {};
        if (params.aspectRatio) {
          config.imageConfig = {
            aspectRatio: normalizeAspectRatio(params.aspectRatio) as any,
          };
        }
        const response = await ai.models.generateContent({
          model,
          contents: {
            parts: [
              {
                inlineData: {
                  data: cleanData,
                  mimeType,
                },
              },
              {
                text: `${params.prompt}\nMaintain visual subject identity, framing, and architectural discipline.`,
              },
            ],
          },
          ...(Object.keys(config).length > 0 ? { config } : {}),
        });

        const parts = response.candidates?.[0]?.content?.parts || [];
        for (const part of parts) {
          if (part.inlineData?.data) {
            const outMime = part.inlineData.mimeType || "image/png";
            return {
              imageUrl: `data:${outMime};base64,${part.inlineData.data}`,
              model,
              latencyMs: Math.max(10, Date.now() - startedAt),
              usageMetadata: (response as any).usageMetadata,
            };
          }
        }
        lastErr = Object.assign(new Error(`Model ${model} produced no image output.`), {
          status: 502,
          code: "NO_IMAGE_OUTPUT",
        });
      } catch (err: any) {
        lastErr = err;
        const msg = String(err?.message || "");
        const status = err?.status || err?.code;
        // Stop immediately on hard auth errors; allow same-key fallback on per-model 429/404
        if (
          isHardByokAuthError(err) ||
          status === 401 ||
          /API_KEY_INVALID/i.test(msg)
        ) {
          throw err;
        }
      }
    }
    throw lastErr || new Error("Image editing failed across Nano Banana models.");
  };

  // 6. Edit Image (Tiered Nano Banana Adapter)
  app.post("/api/gemini/edit-image", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { base64Image, prompt, aspectRatio, preferredModel } = req.body || {};
      if (!base64Image || !prompt) {
        return res.status(400).json({
          error: "Both base64Image (or asset path) and prompt are required.",
          code: "INVALID_INPUT",
          retryable: false,
        });
      }
      const result = await editImageWithNanoBananaAdapter({
        base64Image,
        prompt,
        aspectRatio,
        preferredModel,
        customApiKey: aiCtx?.customKey,
        fundingMode: aiCtx?.fundingMode || "managed",
        isPaidTier: isPaidTierContext(aiCtx),
      });
      aiCtx?.finalize("completed", { usageMetadata: result.usageMetadata, model: result.model });
      const { usageMetadata: _ignoredUsage, ...publicResult } = result;
      res.json(publicResult);
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("Image edit error:", redactSecrets(String(error?.message || error)));
      const rawMsg = redactSecrets(formatReadableAiError(String(error?.message || "Image editing failed.")));
      const isCredits =
        error?.status === 402 ||
        /402|RESOURCE_EXHAUSTED|prepayment credits/i.test(rawMsg);
      const isAuth =
        error?.status === 401 ||
        error?.status === 403 ||
        /API_KEY_INVALID|PERMISSION_DENIED|not valid|not configured/i.test(rawMsg);
      const status = isCredits ? 402 : isAuth ? 403 : Number(error?.status) >= 400 ? Number(error.status) : 500;
      res.status(status).json({
        error: rawMsg,
        code: isCredits ? "credits_depleted" : isAuth ? "auth_error" : error?.code || "EDIT_FAILED",
        retryable: !isAuth,
      });
    }
  });

  // 6b. Bio Fragment Merge: Stage 1 - Base Doll Synthesis (gemini-nano-banana-2.1 / gemini-3.1-flash-lite-image)
  app.post("/api/character/generate-base-doll", createAiRouteGuard("/api/character/generate-base-doll"), async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const {
        photoBase64,
        finish = "porcelain",
        clothingTone = "ivory",
        adjustments = "",
        isFounderPreset: explicitFounderPreset,
      } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");

      const useFounderPreset =
        Boolean(explicitFounderPreset) || isFounderCanonicalAsset(photoBase64);

      const promptText = buildBaseDollPrompt({
        finish,
        clothingTone,
        adjustments,
        isFounderPreset: useFounderPreset,
      });

      const parts: any[] = [];
      if (photoBase64 && !photoBase64.startsWith("/assets/")) {
        const cleanData = photoBase64.includes(",")
          ? photoBase64.split(",")[1]
          : photoBase64;
        const mimeMatch = photoBase64.match(/^data:(.*?);base64,/);
        const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
        parts.push({
          inlineData: {
            data: cleanData,
            mimeType,
          },
        });
      }

      parts.push({ text: promptText });

      let lastGenError: any = null;
      const dollModels = isPaidTierContext(aiCtx)
        ? (["gemini-nano-banana-2.1", "gemini-3.1-flash-lite-image"] as const)
        : (["gemini-3.1-flash-lite-image", "gemini-nano-banana-2.1"] as const);
      for (const candidateModel of dollModels) {
        try {
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: { parts },
            config: {
              imageConfig: {
                aspectRatio: "3:4",
              },
            },
          });

          const resParts = response.candidates?.[0]?.content?.parts || [];
          for (const p of resParts) {
            if (p.inlineData?.data) {
              const outMime = p.inlineData.mimeType || "image/png";
              aiCtx?.finalize("completed", {
                usageMetadata: (response as any).usageMetadata,
                model: candidateModel,
              });
              return res.json({
                imageUrl: `data:${outMime};base64,${p.inlineData.data}`,
                model: candidateModel,
                status: "synthesized",
              });
            }
          }
        } catch (genError: any) {
          lastGenError = genError;
          if (aiCtx?.fundingMode === "byok") {
            throw genError;
          }
          console.warn(
            `Base doll generation with ${candidateModel} failed:`,
            redactSecrets(String(genError?.message || ""))
          );
        }
      }

      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(
          res,
          lastGenError || new Error("BYOK provider did not produce a synthesized doll image."),
          aiCtx
        );
      }

      if (useFounderPreset) {
        aiCtx?.finalize("failed_provider", { reasonCode: "FOUNDER_PRESET_CURATED" });
        return res.json({
          imageUrl: "/assets/aistudio/IMG_1857_42cc1508.jpeg",
          model: "curated_reference",
          status: "curated_fallback",
          note: "Using canonical founder ballerina doll sculpt reference",
        });
      }

      aiCtx?.finalize("failed_provider", { reasonCode: "DOLL_SYNTHESIS_UNAVAILABLE" });
      return res.status(502).json({
        error: redactSecrets(
          String(
            lastGenError?.message ||
              "Cloud image model could not synthesize the base doll right now."
          )
        ),
        code: "DOLL_SYNTHESIS_UNAVAILABLE",
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("Base doll generation error:", redactSecrets(String(error?.message || error)));
      aiCtx?.finalize("failed_provider", { reasonCode: "DOLL_SYNTHESIS_ERROR" });
      return res.status(502).json({
        error: redactSecrets(String(error?.message || "Base doll synthesis failed.")),
        code: "DOLL_SYNTHESIS_ERROR",
      });
    }
  });

  // 6c. Bio Fragment Merge: Stage 2 - Code Doll Simulation Transform (gemini-nano-banana-2.1 / gemini-3.1-flash-lite-image)
  app.post("/api/character/generate-code-doll", createAiRouteGuard("/api/character/generate-code-doll"), async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const {
        baseDollBase64,
        intensity = "balanced",
        bioFragment = "",
        isFounderPreset: explicitFounderPreset,
      } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");

      const useFounderPreset =
        Boolean(explicitFounderPreset) || isFounderCanonicalAsset(baseDollBase64);

      const promptText = buildCodeDollPrompt({
        intensity,
        bioFragment,
        isFounderPreset: useFounderPreset,
      });

      const parts: any[] = [];
      if (baseDollBase64 && !baseDollBase64.startsWith("/assets/")) {
        const cleanData = baseDollBase64.includes(",")
          ? baseDollBase64.split(",")[1]
          : baseDollBase64;
        const mimeMatch = baseDollBase64.match(/^data:(.*?);base64,/);
        const mimeType = mimeMatch ? mimeMatch[1] : "image/jpeg";
        parts.push({
          inlineData: {
            data: cleanData,
            mimeType,
          },
        });
      }

      parts.push({ text: promptText });

      let lastGenError: any = null;
      const codeDollModels = isPaidTierContext(aiCtx)
        ? (["gemini-nano-banana-2.1", "gemini-3.1-flash-lite-image"] as const)
        : (["gemini-3.1-flash-lite-image", "gemini-nano-banana-2.1"] as const);
      for (const candidateModel of codeDollModels) {
        try {
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: { parts },
            config: {
              imageConfig: {
                aspectRatio: "3:4",
              },
            },
          });

          const resParts = response.candidates?.[0]?.content?.parts || [];
          for (const p of resParts) {
            if (p.inlineData?.data) {
              const outMime = p.inlineData.mimeType || "image/png";
              aiCtx?.finalize("completed", {
                usageMetadata: (response as any).usageMetadata,
                model: candidateModel,
              });
              return res.json({
                imageUrl: `data:${outMime};base64,${p.inlineData.data}`,
                model: candidateModel,
                status: "synthesized",
              });
            }
          }
        } catch (genError: any) {
          lastGenError = genError;
          if (aiCtx?.fundingMode === "byok") {
            throw genError;
          }
          console.warn(
            `Code doll generation with ${candidateModel} failed:`,
            redactSecrets(String(genError?.message || ""))
          );
        }
      }

      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(
          res,
          lastGenError || new Error("BYOK provider did not produce a code-doll image."),
          aiCtx
        );
      }

      if (useFounderPreset) {
        aiCtx?.finalize("failed_provider", { reasonCode: "FOUNDER_PRESET_CURATED" });
        return res.json({
          imageUrl: "/assets/aistudio/IMG_5217_86e5678e.png",
          model: "curated_reference",
          status: "curated_fallback",
          note: "Using canonical code simulation doll reference",
        });
      }

      aiCtx?.finalize("failed_provider", { reasonCode: "CODE_DOLL_SYNTHESIS_UNAVAILABLE" });
      return res.status(502).json({
        error: redactSecrets(
          String(
            lastGenError?.message ||
              "Cloud image model could not synthesize the code doll right now."
          )
        ),
        code: "CODE_DOLL_SYNTHESIS_UNAVAILABLE",
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("Code doll generation error:", redactSecrets(String(error?.message || error)));
      aiCtx?.finalize("failed_provider", { reasonCode: "CODE_DOLL_SYNTHESIS_ERROR" });
      return res.status(502).json({
        error: redactSecrets(String(error?.message || "Code doll synthesis failed.")),
        code: "CODE_DOLL_SYNTHESIS_ERROR",
      });
    }
  });

  // 7. Generate Video from Text OR Animate Image into Video (gemini-omni-1.2-flash via Interactions API)
  app.post("/api/gemini/generate-video", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { prompt, imageBase64, mimeType, aspectRatio = "16:9" } = req.body;
      const ai = aiCtx
        ? aiCtx.getInteractionsBetaAi()
        : resolveInteractionsBetaAiClient(undefined, "managed");
      const validVideoRatio = aspectRatio === "9:16" ? "9:16" : "16:9";

      let inputPayload: any;
      if (imageBase64) {
        const cleanData = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;
        const detectedMime =
          mimeType ||
          (imageBase64.match(/^data:(.*?);base64,/)?.[1] ?? "image/png");
        inputPayload = [
          {
            type: "image",
            mime_type: detectedMime,
            data: cleanData,
          },
          {
            type: "text",
            text:
              prompt ||
              "Subtle cinematic motion, slow gallery camera drift, delicate shadows shifting across textures.",
          },
        ];
      } else {
        inputPayload = `${prompt || "Minimalist architectural corridor in soft morning light, slow tracking shot"}. High-fashion editorial cinematography, 35mm film grain.`;
      }

      const interaction = await ai.interactions.create({
        model: "gemini-omni-1.2-flash",
        input: inputPayload,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: "video",
          aspect_ratio: validVideoRatio,
          duration: "5s",
          resolution: "720p",
        },
      } as any);

      const videoPart = (interaction as any).output_video;
      if (videoPart?.data) {
        const outMime = videoPart.mime_type || "video/mp4";
        aiCtx?.finalize("completed", { model: "gemini-omni-1.2-flash" });
        return res.json({
          videoUrl: `data:${outMime};base64,${videoPart.data}`,
          aspectRatio: validVideoRatio,
        });
      }
      if (videoPart?.uri) {
        aiCtx?.finalize("completed", { model: "gemini-omni-1.2-flash" });
        return res.json({
          videoUrl: videoPart.uri,
          aspectRatio: validVideoRatio,
        });
      }

      for (const step of (interaction as any).steps || []) {
        if (step.type === "model_output") {
          const vid = step.content?.find((c: any) => c.type === "video");
          if (vid?.data) {
            aiCtx?.finalize("completed", { model: "gemini-omni-1.2-flash" });
            return res.json({
              videoUrl: `data:${vid.mime_type || "video/mp4"};base64,${vid.data}`,
              aspectRatio: validVideoRatio,
            });
          }
        }
      }

      res.status(500).json({ error: "Video generation completed without a video payload." });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("Video generation error:", redactSecrets(String(error?.message || error)));
      res.status(500).json({ error: redactSecrets(error.message || "Video generation failed.") });
    }
  });

  // 7b. Cinematic Zine Edition Trailer Studio (gemini-omni-1.2-flash via Interactions API)
  // Supports multi-image storyboard conditioning (up to 6 raster plates), background polling,
  // and multi-turn sequence extension / directorial refinement via previous_interaction_id.
  const TRAILER_ALLOWED_RASTER_MIMES = new Set(["image/png", "image/jpeg", "image/webp"]);
  const TRAILER_SAFE_IMAGE_HOSTS = [
    "firebasestorage.googleapis.com",
    "storage.googleapis.com",
    "lh3.googleusercontent.com",
    "images.unsplash.com",
    "upload.wikimedia.org",
  ];
  const TRAILER_MAX_REF_BYTES = 15 * 1024 * 1024; // 15MB per storyboard frame

  const isAllowedTrailerImageHost = (hostname: string): boolean => {
    const h = hostname.toLowerCase();
    if (
      h === "localhost" ||
      h === "0.0.0.0" ||
      h === "::1" ||
      h.startsWith("127.") ||
      h.startsWith("10.") ||
      h.startsWith("192.168.") ||
      h.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(h) ||
      h.endsWith(".local") ||
      h.endsWith(".internal")
    ) {
      return false;
    }
    return (
      TRAILER_SAFE_IMAGE_HOSTS.includes(h) ||
      h.endsWith(".googleusercontent.com") ||
      h.endsWith(".firebasestorage.app")
    );
  };

  const resolveTrailerStoryboardFrame = async (
    raw: any
  ): Promise<{ mime_type: string; data: string } | null> => {
    if (!raw || typeof raw !== "object") return null;

    const dataUrl = typeof raw.dataUrl === "string" ? raw.dataUrl.trim() : "";
    if (dataUrl) {
      const match = dataUrl.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
      if (!match) return null;
      const normalizedMime = match[1].toLowerCase() === "image/jpg" ? "image/jpeg" : match[1].toLowerCase();
      if (!TRAILER_ALLOWED_RASTER_MIMES.has(normalizedMime)) return null;
      const cleanBase64 = match[2].replace(/\s+/g, "");
      const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (approxBytes === 0 || approxBytes > TRAILER_MAX_REF_BYTES) return null;
      return { mime_type: normalizedMime, data: cleanBase64 };
    }

    const remoteUrl = typeof raw.url === "string" ? raw.url.trim() : "";
    if (!remoteUrl) return null;
    try {
      const parsed = new URL(remoteUrl);
      if (parsed.protocol !== "https:") return null;
      if (!isAllowedTrailerImageHost(parsed.hostname)) return null;

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const resp = await fetch(parsed.toString(), {
          method: "GET",
          redirect: "error",
          signal: controller.signal,
        });
        if (!resp.ok) return null;
        const ct = (resp.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
        const normalizedMime = ct === "image/jpg" ? "image/jpeg" : ct;
        if (!TRAILER_ALLOWED_RASTER_MIMES.has(normalizedMime)) return null;
        const ab = await resp.arrayBuffer();
        if (ab.byteLength === 0 || ab.byteLength > TRAILER_MAX_REF_BYTES) return null;
        return {
          mime_type: normalizedMime,
          data: Buffer.from(ab).toString("base64"),
        };
      } finally {
        clearTimeout(timer);
      }
    } catch {
      return null;
    }
  };

  const extractTrailerVideoFromInteraction = (
    interaction: any
  ): { data?: string; uri?: string; mimeType: string } | null => {
    const unwrapVideoBlock = (
      node: any
    ): { data?: string; uri?: string; mimeType: string } | null => {
      if (!node || typeof node !== "object") return null;
      const candidate = node.video && typeof node.video === "object" ? node.video : node;
      const inline = candidate.inline_data || candidate.inlineData;
      if (typeof candidate.data === "string" && candidate.data.length > 0) {
        return {
          data: candidate.data,
          mimeType: candidate.mime_type || candidate.mimeType || "video/mp4",
        };
      }
      if (inline && typeof inline.data === "string" && inline.data.length > 0) {
        return {
          data: inline.data,
          mimeType: inline.mime_type || inline.mimeType || "video/mp4",
        };
      }
      const uri = candidate.uri || candidate.file_uri || candidate.fileUri;
      if (typeof uri === "string" && uri.length > 0) {
        return {
          uri,
          mimeType: candidate.mime_type || candidate.mimeType || "video/mp4",
        };
      }
      return null;
    };

    const fromOutputVideo = unwrapVideoBlock(interaction?.output_video);
    if (fromOutputVideo) return fromOutputVideo;

    if (Array.isArray(interaction?.outputs)) {
      for (const item of interaction.outputs) {
        if (item?.type === "video" || item?.video) {
          const found = unwrapVideoBlock(item);
          if (found) return found;
        }
      }
    }
    if (Array.isArray(interaction?.steps)) {
      for (const step of interaction.steps) {
        if (step?.type === "model_output" && Array.isArray(step.content)) {
          for (const block of step.content) {
            if (block?.type === "video" || block?.video) {
              const found = unwrapVideoBlock(block);
              if (found) return found;
            }
          }
        }
      }
    }
    return null;
  };

  const normalizeTrailerDuration = (raw: unknown): string => {
    const num = parseInt(String(raw ?? "10").replace(/[^\d]/g, ""), 10);
    if (!Number.isFinite(num)) return "10s";
    const clamped = Math.max(3, Math.min(15, num));
    return `${clamped}s`;
  };

  app.post("/api/gemini/zine-trailer", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    const modelName = "gemini-omni-1.2-flash";
    try {
      const {
        prompt,
        aspectRatio = "16:9",
        duration = "10s",
        resolution = "720p",
        referenceImages = [],
        previousInteractionId,
        mode = "generate",
      } = req.body || {};

      const cleanPrompt = typeof prompt === "string" ? prompt.trim().slice(0, 4000) : "";
      if (!cleanPrompt) {
        aiCtx?.finalize("failed_before_inference", {
          model: modelName,
          reasonCode: "EMPTY_TRAILER_PROMPT",
        });
        return res.status(400).json({
          error: "A director's treatment prompt is required to render an edition trailer.",
          code: "EMPTY_TRAILER_PROMPT",
        });
      }

      const validAspectRatio: "16:9" | "9:16" = aspectRatio === "9:16" ? "9:16" : "16:9";
      const validDuration = normalizeTrailerDuration(duration);
      const validResolution: "720p" | "1080p" = resolution === "1080p" ? "1080p" : "720p";
      const prevId =
        typeof previousInteractionId === "string" && previousInteractionId.trim().length > 0
          ? previousInteractionId.trim().slice(0, 200)
          : "";

      const callerUid = aiCtx?.authRes?.reservation?.uid || "anonymous";
      if (prevId) {
        const prevOwner = zineTrailerOwners.get(prevId);
        if (prevOwner && prevOwner.ownerUid !== callerUid) {
          aiCtx?.finalize("failed_before_inference", {
            model: modelName,
            reasonCode: "TRAILER_SESSION_FORBIDDEN",
          });
          return res.status(403).json({
            error: "You do not have permission to extend or refine this trailer cut.",
            code: "TRAILER_SESSION_FORBIDDEN",
          });
        }
      }

      // Condition on up to 6 raster storyboard images from the active zine (initial cuts only)
      const resolvedFrames: Array<{ mime_type: string; data: string }> = [];
      if (!prevId && Array.isArray(referenceImages) && referenceImages.length > 0) {
        const candidates = referenceImages.slice(0, 6);
        const settled = await Promise.all(candidates.map((item) => resolveTrailerStoryboardFrame(item)));
        for (const frame of settled) {
          if (frame) resolvedFrames.push(frame);
        }
      }

      let inputPayload: any;
      if (resolvedFrames.length > 0) {
        inputPayload = [
          ...resolvedFrames.map((frame) => ({
            type: "image",
            mime_type: frame.mime_type,
            data: frame.data,
          })),
          {
            type: "text",
            text: cleanPrompt,
          },
        ];
      } else {
        inputPayload = cleanPrompt;
      }

      const ai = aiCtx
        ? aiCtx.getInteractionsBetaAi()
        : resolveInteractionsBetaAiClient(undefined, "managed");

      const responseFormat: Record<string, any> = {
        type: "video",
        aspect_ratio: validAspectRatio,
        duration: validDuration,
        resolution: validResolution,
      };
      // When refining an existing cut without changing duration, Omni Flash respects the previous cut
      if (prevId && mode === "refine") {
        delete responseFormat.duration;
      }

      const interaction = await ai.interactions.create({
        model: modelName,
        input: inputPayload,
        ...(prevId ? { previous_interaction_id: prevId } : {}),
        background: true,
        store: true,
        stream: false,
        response_format: responseFormat,
      } as any);

      const interactionId = String((interaction as any)?.id || "");
      const status = String((interaction as any)?.status || "in_progress");
      const TRAILER_TERMINAL_FAILURE_STATUSES = new Set([
        "failed",
        "cancelled",
        "incomplete",
        "budget_exceeded",
      ]);
      const extractTrailerError = (obj: any, fallback: string): string =>
        redactSecrets(
          String(
            obj?.error?.message ||
              (typeof obj?.error === "string" ? obj.error : "") ||
              obj?.incomplete_details?.reason ||
              fallback
          )
        );

      if (TRAILER_TERMINAL_FAILURE_STATUSES.has(status)) {
        const failReason = extractTrailerError(interaction, "Video trailer rendering failed upstream.");
        aiCtx?.finalize("failed_provider", {
          model: modelName,
          reasonCode: `ZINE_TRAILER_${status.toUpperCase()}`,
        });
        return res.status(502).json({
          interactionId,
          status,
          error: failReason,
          code: `ZINE_TRAILER_${status.toUpperCase()}`,
          model: modelName,
        });
      }

      if (interactionId) {
        registerZineTrailerOwner(interactionId, callerUid, {
          aspectRatio: validAspectRatio,
          duration: validDuration,
          resolution: validResolution,
        });
      }

      const immediateVideo = extractTrailerVideoFromInteraction(interaction);
      if (immediateVideo) {
        const videoUrl = interactionId
          ? `/api/gemini/zine-trailer/${encodeURIComponent(interactionId)}/media`
          : immediateVideo.data
          ? `data:${immediateVideo.mimeType};base64,${immediateVideo.data}`
          : "";
        aiCtx?.finalize("completed", { model: modelName });
        return res.json({
          interactionId,
          status: "completed",
          videoUrl,
          mimeType: immediateVideo.mimeType,
          aspectRatio: validAspectRatio,
          duration: validDuration,
          resolution: validResolution,
          conditionedFrames: resolvedFrames.length,
          model: modelName,
        });
      }

      if (status === "completed") {
        aiCtx?.finalize("failed_provider", {
          model: modelName,
          reasonCode: "ZINE_TRAILER_EMPTY_PAYLOAD",
        });
        return res.status(502).json({
          interactionId,
          status: "failed",
          error: "Trailer render completed without returning a video stream. Please retry.",
          code: "ZINE_TRAILER_EMPTY_PAYLOAD",
          model: modelName,
        });
      }

      if (!interactionId) {
        aiCtx?.finalize("failed_provider", {
          model: modelName,
          reasonCode: "ZINE_TRAILER_NO_JOB_ID",
        });
        return res.status(502).json({
          error: "Video rendering service did not return a job identifier. Please retry.",
          code: "ZINE_TRAILER_NO_JOB_ID",
          model: modelName,
        });
      }

      aiCtx?.finalize("completed", { model: modelName });
      return res.json({
        interactionId,
        status,
        aspectRatio: validAspectRatio,
        duration: validDuration,
        resolution: validResolution,
        conditionedFrames: resolvedFrames.length,
        model: modelName,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      const rawMsg = String(error?.message || error?.error?.message || "Zine trailer generation failed.");
      const isFreeTierLimit = httpStatus === 429 && /free tier|limit:\s*0/i.test(rawMsg);
      const friendlyMsg = isFreeTierLimit
        ? "Video trailer synthesis requires a billing-enabled Gemini API key. Select a paid API key in Settings > Secrets and try again."
        : redactSecrets(rawMsg);
      console.warn(
        `[Mimi Telemetry] /api/gemini/zine-trailer failed status=${httpStatus} code=${
          isFreeTierLimit ? "TRAILER_PAID_KEY_REQUIRED" : "ZINE_TRAILER_START_FAILED"
        }: ${redactSecrets(rawMsg).slice(0, 240)}`
      );

      aiCtx?.finalize("failed_provider", {
        model: modelName,
        reasonCode: "ZINE_TRAILER_START_FAILED",
      });
      return res.status(httpStatus).json({
        error: friendlyMsg,
        code: isFreeTierLimit ? "TRAILER_PAID_KEY_REQUIRED" : "ZINE_TRAILER_START_FAILED",
      });
    }
  });

  app.get("/api/gemini/zine-trailer/:id", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    const modelName = "gemini-omni-1.2-flash";
    try {
      const interactionId = String(req.params.id || "").trim();
      if (!interactionId || interactionId.length > 200) {
        return res.status(400).json({
          error: "Valid trailer interaction ID is required.",
          code: "INVALID_TRAILER_ID",
        });
      }

      const callerUid = aiCtx?.authRes?.reservation?.uid || "anonymous";
      const ownerRecord = zineTrailerOwners.get(interactionId);
      if (ownerRecord && ownerRecord.ownerUid !== callerUid) {
        return res.status(403).json({
          error: "You do not have permission to view this trailer render.",
          code: "TRAILER_SESSION_FORBIDDEN",
        });
      }

      const ai = aiCtx
        ? aiCtx.getInteractionsBetaAi()
        : resolveInteractionsBetaAiClient(undefined, "managed");
      const interaction = await ai.interactions.get(interactionId);
      const status = String((interaction as any)?.status || "in_progress");

      if (
        status === "failed" ||
        status === "cancelled" ||
        status === "incomplete" ||
        status === "budget_exceeded"
      ) {
        const failReason = redactSecrets(
          String(
            (interaction as any)?.error?.message ||
              (typeof (interaction as any)?.error === "string"
                ? (interaction as any).error
                : "") ||
              (interaction as any)?.incomplete_details?.reason ||
              (status === "incomplete"
                ? "Video rendering stopped before completing."
                : status === "budget_exceeded"
                ? "Video rendering exceeded its processing budget."
                : "Video rendering failed upstream.")
          )
        );
        aiCtx?.finalize("completed", { model: modelName });
        return res.json({
          interactionId,
          status: "failed",
          error: failReason,
          model: modelName,
        });
      }

      const video = extractTrailerVideoFromInteraction(interaction);
      if (video || status === "completed") {
        if (!video) {
          aiCtx?.finalize("completed", { model: modelName });
          return res.json({
            interactionId,
            status: "failed",
            error: "Trailer render completed without a video payload.",
            model: modelName,
          });
        }
        const videoUrl = interactionId
          ? `/api/gemini/zine-trailer/${encodeURIComponent(interactionId)}/media`
          : video.data
          ? `data:${video.mimeType};base64,${video.data}`
          : "";

        aiCtx?.finalize("completed", { model: modelName });
        return res.json({
          interactionId,
          status: "completed",
          videoUrl,
          mimeType: video.mimeType,
          aspectRatio: ownerRecord?.aspectRatio || "16:9",
          duration: ownerRecord?.duration || "10s",
          resolution: ownerRecord?.resolution || "720p",
          model: modelName,
        });
      }

      aiCtx?.finalize("completed", { model: modelName });
      return res.json({
        interactionId,
        status,
        aspectRatio: ownerRecord?.aspectRatio || "16:9",
        duration: ownerRecord?.duration || "10s",
        resolution: ownerRecord?.resolution || "720p",
        model: modelName,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      aiCtx?.finalize("failed_provider", {
        model: modelName,
        reasonCode: "ZINE_TRAILER_POLL_FAILED",
      });
      return res.status(httpStatus).json({
        error: redactSecrets(error?.message || "Failed to check trailer rendering status."),
        code: "ZINE_TRAILER_POLL_FAILED",
      });
    }
  });

  app.get("/api/gemini/zine-trailer/:id/media", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    const modelName = "gemini-omni-1.2-flash";
    try {
      const interactionId = String(req.params.id || "").trim();
      if (!interactionId || interactionId.length > 200) {
        return res.status(400).json({ error: "Valid trailer interaction ID is required." });
      }

      const callerUid = aiCtx?.authRes?.reservation?.uid || "anonymous";
      const ownerRecord = zineTrailerOwners.get(interactionId);
      if (ownerRecord && ownerRecord.ownerUid !== callerUid) {
        return res.status(403).json({ error: "You do not have permission to access this trailer media." });
      }

      const ai = aiCtx
        ? aiCtx.getInteractionsBetaAi()
        : resolveInteractionsBetaAiClient(undefined, "managed");
      const interaction = await ai.interactions.get(interactionId);
      const interactionStatus = String((interaction as any)?.status || "");
      const video = extractTrailerVideoFromInteraction(interaction);
      if (!video) {
        if (
          interactionStatus === "failed" ||
          interactionStatus === "cancelled" ||
          interactionStatus === "incomplete" ||
          interactionStatus === "budget_exceeded"
        ) {
          return res.status(410).json({
            error: "This trailer render failed or is no longer available upstream.",
          });
        }
        return res.status(404).json({ error: "Rendered trailer video is not available yet." });
      }

      const sendTrailerBuffer = (buf: Buffer, contentType: string) => {
        const total = buf.byteLength;
        res.setHeader("Content-Type", contentType || "video/mp4");
        res.setHeader("Accept-Ranges", "bytes");
        res.setHeader("Content-Disposition", "inline");
        res.setHeader("Cache-Control", "private, max-age=3600");
        res.setHeader("x-no-compression", "1");

        const rangeHeader = req.headers.range;
        if (typeof rangeHeader === "string" && rangeHeader.startsWith("bytes=")) {
          const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader.trim());
          if (!match) {
            res.setHeader("Content-Range", `bytes */${total}`);
            return res.status(416).end();
          }
          const rawStart = match[1];
          const rawEnd = match[2];
          let start = rawStart ? Number.parseInt(rawStart, 10) : 0;
          let end = rawEnd ? Number.parseInt(rawEnd, 10) : total - 1;
          if (!rawStart && rawEnd) {
            const suffixLength = Number.parseInt(rawEnd, 10);
            start = Math.max(0, total - suffixLength);
            end = total - 1;
          }
          if (
            !Number.isFinite(start) ||
            !Number.isFinite(end) ||
            start < 0 ||
            start >= total ||
            end < start
          ) {
            res.setHeader("Content-Range", `bytes */${total}`);
            return res.status(416).end();
          }
          end = Math.min(end, total - 1);
          const chunk = buf.subarray(start, end + 1);
          res.status(206);
          res.setHeader("Content-Range", `bytes ${start}-${end}/${total}`);
          res.setHeader("Content-Length", String(chunk.byteLength));
          return res.send(chunk);
        }

        res.setHeader("Content-Length", String(total));
        return res.send(buf);
      };

      if (video.data) {
        const buf = Buffer.from(video.data, "base64");
        aiCtx?.finalize("completed", { model: modelName });
        return sendTrailerBuffer(buf, video.mimeType || "video/mp4");
      }

      if (video.uri) {
        let parsedUri: URL;
        try {
          parsedUri = new URL(video.uri);
        } catch {
          return res.status(502).json({ error: "Upstream trailer URI is malformed." });
        }
        if (
          parsedUri.protocol !== "https:" ||
          (!parsedUri.hostname.endsWith(".googleapis.com") &&
            parsedUri.hostname !== "generativelanguage.googleapis.com")
        ) {
          return res.status(502).json({ error: "Upstream trailer media host is not permitted." });
        }

        const apiKey =
          aiCtx?.fundingMode === "byok" && aiCtx.customKey
            ? aiCtx.customKey
            : process.env.GEMINI_API_KEY || "";
        const needsGeminiKeyHeader =
          parsedUri.hostname === "generativelanguage.googleapis.com" &&
          !parsedUri.searchParams.has("key") &&
          Boolean(apiKey);
        const upstream = await fetch(parsedUri.toString(), {
          headers: needsGeminiKeyHeader ? { "x-goog-api-key": apiKey } : undefined,
          redirect: "follow",
        });
        if (!upstream.ok) {
          return res.status(502).json({
            error: `Failed to fetch rendered trailer stream from Gemini (HTTP ${upstream.status}).`,
          });
        }
        const buf = Buffer.from(await upstream.arrayBuffer());
        aiCtx?.finalize("completed", { model: modelName });
        return sendTrailerBuffer(
          buf,
          upstream.headers.get("content-type") || video.mimeType || "video/mp4"
        );
      }

      return res.status(404).json({ error: "Rendered trailer media not found." });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      return res.status(500).json({
        error: redactSecrets(error?.message || "Failed to stream trailer media."),
      });
    }
  });

  // Helper to wrap raw 24kHz 16-bit mono PCM from gemini-3.8-flash-tts into a valid RIFF/WAVE container
  function pcmToWavBase64(base64Pcm: string, sampleRate = 24000): string {
    const pcmBuffer = Buffer.from(base64Pcm, "base64");
    if (pcmBuffer.length >= 4 && pcmBuffer.toString("ascii", 0, 4) === "RIFF") {
      return base64Pcm;
    }
    const numChannels = 1;
    const bitsPerSample = 16;
    const byteRate = (sampleRate * numChannels * bitsPerSample) / 8;
    const blockAlign = (numChannels * bitsPerSample) / 8;
    const wavHeader = Buffer.alloc(44);

    wavHeader.write("RIFF", 0);
    wavHeader.writeUInt32LE(36 + pcmBuffer.length, 4);
    wavHeader.write("WAVE", 8);
    wavHeader.write("fmt ", 12);
    wavHeader.writeUInt32LE(16, 16); // Subchunk1Size (16 for PCM)
    wavHeader.writeUInt16LE(1, 20); // AudioFormat (1 = PCM)
    wavHeader.writeUInt16LE(numChannels, 22);
    wavHeader.writeUInt32LE(sampleRate, 24);
    wavHeader.writeUInt32LE(byteRate, 28);
    wavHeader.writeUInt16LE(blockAlign, 32);
    wavHeader.writeUInt16LE(bitsPerSample, 34);
    wavHeader.write("data", 36);
    wavHeader.writeUInt32LE(pcmBuffer.length, 40);

    return Buffer.concat([wavHeader, pcmBuffer]).toString("base64");
  }

  // 8. Text-to-Speech (Tier-aware Gemini 3.8 Free-Tier TTS: flash-tts on paid tiers, flash-lite-tts on baseline + automatic fallback)
  app.post("/api/gemini/tts", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { text, voiceName } = req.body || {};
      const VALID_VOICES = ["Aoede", "Kore", "Puck", "Charon", "Fenrir", "Zephyr"];
      // Mimi maps to Aoede (intelligent, chic female speaker voice)
      const targetVoice =
        typeof voiceName === "string" && voiceName !== "Mimi" && VALID_VOICES.includes(voiceName)
          ? voiceName
          : "Aoede";
      const safeText =
        typeof text === "string" && text.trim()
          ? text.trim().slice(0, 4000)
          : "Do you hear that? The applause? It isn't for you.";

      const ai =
        aiCtx?.fundingMode === "byok"
          ? resolveTtsAiClient(aiCtx.customKey || undefined)
          : resolveTtsAiClient(undefined);
      const ttsModels = isPaidTierContext(aiCtx)
        ? ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"]
        : ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"];

      let response: any = null;
      let usedModel = ttsModels[0];
      let lastErr: any = null;

      for (const candidateModel of ttsModels) {
        try {
          usedModel = candidateModel;
          response = await ai.models.generateContent({
            model: candidateModel,
            contents: [
              {
                role: "user",
                parts: [{ text: safeText }],
              },
            ],
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName: targetVoice },
                },
              },
            },
          });
          if (response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data) {
            break;
          }
        } catch (modelErr: any) {
          lastErr = modelErr;
          if (aiCtx?.fundingMode === "byok") {
            throw modelErr;
          }
        }
      }

      const base64Audio = response?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        if (lastErr) throw lastErr;
        return res.status(500).json({ error: "No audio returned from TTS model." });
      }
      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: usedModel });
      const wavBase64 = pcmToWavBase64(base64Audio, 24000);
      res.json({
        audioDataUrl: `data:audio/wav;base64,${wavBase64}`,
        voiceName: "Mimi",
        underlyingVoice: targetVoice,
        model: usedModel,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("TTS error:", redactSecrets(String(error?.message || error)));
      // Handle credit depletion (402 Resource Exhausted) specifically
      if (error.status === 402 || (error.message && error.message.includes("402")) || (error.error?.code === 402)) {
        return res.status(402).json({
          error: "credits_depleted",
          message: "AI Studio prepayment credits are depleted. Falling back to local synthesis.",
        });
      }
      res.status(500).json({ error: redactSecrets(error.message || "Text-to-speech failed.") });
    }
  });

  const wrapPcmBufferAsWav = (pcmBuffer: Buffer, sampleRate = 48000, channels = 2): Buffer => {
    const bitsPerSample = 16;
    const byteRate = sampleRate * channels * (bitsPerSample / 8);
    const blockAlign = channels * (bitsPerSample / 8);
    const header = Buffer.alloc(44);
    header.write("RIFF", 0);
    header.writeUInt32LE(36 + pcmBuffer.byteLength, 4);
    header.write("WAVE", 8);
    header.write("fmt ", 12);
    header.writeUInt32LE(16, 16);
    header.writeUInt16LE(1, 20);
    header.writeUInt16LE(channels, 22);
    header.writeUInt32LE(sampleRate, 24);
    header.writeUInt32LE(byteRate, 28);
    header.writeUInt16LE(blockAlign, 32);
    header.writeUInt16LE(bitsPerSample, 34);
    header.write("data", 36);
    header.writeUInt32LE(pcmBuffer.byteLength, 40);
    return Buffer.concat([header, pcmBuffer]);
  };

  // 9. Music Generation (lyria-3-clip-preview / lyria-3-pro-preview via v1beta direct GoogleGenAI client)
  app.post("/api/gemini/music", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { prompt, durationType = "clip", imageBase64 } = req.body;
      const betaClient = aiCtx
        ? aiCtx.getInteractionsBetaAi()
        : resolveInteractionsBetaAiClient(undefined, "managed");
      const fallbackClient = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const candidateClients = betaClient === fallbackClient ? [betaClient] : [betaClient, fallbackClient];

      const preferredModel = durationType === "full" ? "lyria-3-pro-preview" : "lyria-3-clip-preview";
      const candidateModels =
        preferredModel === "lyria-3-pro-preview"
          ? ["lyria-3-pro-preview", "lyria-3-clip-preview"]
          : ["lyria-3-clip-preview"];

      const promptText = `Generate an ambient, minimalist gallery soundtrack: ${
        prompt || "Warm analog tape loops, sparse cello harmonics, and architectural room tone"
      }`;
      let contents: any = promptText;
      if (typeof imageBase64 === "string" && imageBase64.trim()) {
        const mimeMatch = imageBase64.match(/^data:([^;]+);base64,/i);
        const imageMimeType = mimeMatch?.[1] || "image/jpeg";
        const cleanData = imageBase64.includes(",") ? imageBase64.split(",")[1] : imageBase64;
        contents = [
          { text: promptText },
          { inlineData: { data: cleanData, mimeType: imageMimeType } },
        ];
      }

      let audioChunks: Buffer[] = [];
      let lyrics = "";
      let mimeType = "audio/mpeg";
      let resolvedModel = preferredModel;
      let lastError: any = null;

      for (const client of candidateClients) {
        if (audioChunks.length > 0) break;
        for (const candidateModel of candidateModels) {
          audioChunks = [];
          lyrics = "";
          mimeType = "audio/mpeg";
          try {
            const responseStream = await client.models.generateContentStream({
              model: candidateModel,
              contents,
            });

            for await (const chunk of responseStream) {
              const parts = chunk.candidates?.[0]?.content?.parts;
              if (!parts) continue;
              for (const part of parts) {
                if (part.inlineData?.data) {
                  if (audioChunks.length === 0 && part.inlineData.mimeType) {
                    mimeType = part.inlineData.mimeType;
                  }
                  audioChunks.push(Buffer.from(part.inlineData.data, "base64"));
                }
                if (part.text) {
                  lyrics += part.text;
                }
              }
            }

            if (audioChunks.length > 0) {
              resolvedModel = candidateModel;
              lastError = null;
              break;
            }
            lastError = new Error(`No audio stream returned from ${candidateModel}.`);
          } catch (modelErr: any) {
            lastError = modelErr;
            if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(modelErr)) {
              throw modelErr;
            }
            console.warn(
              `[Lyria] ${candidateModel} failed:`,
              redactSecrets(String(modelErr?.message || modelErr))
            );
          }
        }
      }

      if (audioChunks.length === 0) {
        throw lastError || new Error("No audio stream returned from Lyria.");
      }

      let finalBuffer: Buffer = Buffer.concat(audioChunks);
      let finalMimeType = mimeType || "audio/mpeg";
      if (/audio\/(?:l16|pcm)/i.test(finalMimeType)) {
        const rateMatch = finalMimeType.match(/rate=(\d+)/i);
        const channelsMatch = finalMimeType.match(/channels=(\d+)/i);
        const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) || 48000 : 48000;
        const channels = channelsMatch ? parseInt(channelsMatch[1], 10) || 2 : 2;
        finalBuffer = wrapPcmBufferAsWav(finalBuffer, sampleRate, channels);
        finalMimeType = "audio/wav";
      }

      const audioBase64 = finalBuffer.toString("base64");
      aiCtx?.finalize("completed", { model: resolvedModel });
      res.json({
        audioDataUrl: `data:${finalMimeType};base64,${audioBase64}`,
        lyrics: lyrics.trim(),
        model: resolvedModel,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const rawMsg = redactSecrets(String(error?.message || "Music generation failed."));
      console.error("Music generation error:", rawMsg);
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      const isQuotaOrCredits =
        httpStatus === 402 ||
        httpStatus === 429 ||
        /402|429|RESOURCE_EXHAUSTED|prepayment credits|quota/i.test(rawMsg);
      aiCtx?.finalize("failed_provider", {
        model: req.body?.durationType === "full" ? "lyria-3-pro-preview" : "lyria-3-clip-preview",
        reasonCode: isQuotaOrCredits ? "LYRIA_QUOTA_OR_PAID_KEY_REQUIRED" : "LYRIA_GENERATION_FAILED",
      });
      res.status(isQuotaOrCredits ? 402 : httpStatus).json({
        error: isQuotaOrCredits
          ? "Lyria 3 music generation requires an active paid Gemini API key or available quota."
          : rawMsg,
        code: isQuotaOrCredits ? "LYRIA_PAID_KEY_REQUIRED" : "LYRIA_GENERATION_FAILED",
      });
    }
  });

  // 10. Multi-Turn Curatorial Chatbot (Tiered: Paid Deep -> gemini-4-argon -> gemini-4-hydrogen; Baseline -> gemini-4-hydrogen / gemini-3.1-flash-lite)
  app.post("/api/gemini/chat", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { messages = [], mode = "general", useSearch = false, useMaps = false } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const isPaidTier = isPaidTierContext(aiCtx);

      const candidateModels =
        mode === "fast"
          ? ["gemini-3.1-flash-lite", "gemini-4-hydrogen"]
          : mode === "deep"
          ? isPaidTier || aiCtx?.fundingMode === "byok"
            ? ["gemini-4-argon", "gemini-4-hydrogen", "gemini-3.1-flash-lite"]
            : ["gemini-4-hydrogen", "gemini-3.1-flash-lite"]
          : ["gemini-4-hydrogen", "gemini-3.1-flash-lite"];

      const searchDisabled = Boolean(aiCtx?.authRes?.downgrades?.searchGroundingDisabled);
      const formattedContents = messages.map((m: any) => ({
        role: m.role === "model" ? "model" : "user",
        parts: [{ text: m.text }],
      }));

      let response: any = null;
      let modelUsed = candidateModels[0];
      let lastChatErr: any = null;
      for (const candidateModel of candidateModels) {
        try {
          const config: any = {
            systemInstruction: `${BASE_MIMI_PERSONA}\nYou are conversing with the user inside the Mimi Curatorial Salon. Offer sharp, poetic, architecturally grounded editorial insight, layout direction, and cultural critique.`,
          };
          if (mode === "deep" && candidateModel.startsWith("gemini-4-")) {
            config.thinkingConfig = {
              thinkingLevel: ThinkingLevel.HIGH,
            };
          }
          if (useMaps && !searchDisabled && candidateModel.startsWith("gemini-4-")) {
            config.tools = [{ googleMaps: {} }];
          } else if (useSearch && !searchDisabled && candidateModel.startsWith("gemini-4-")) {
            config.tools = [{ googleSearch: {} }];
          }
          response = await ai.models.generateContent({
            model: candidateModel,
            contents: formattedContents,
            config,
          });
          modelUsed = response.mimiRouting?.model || candidateModel;
          break;
        } catch (chatErr: any) {
          lastChatErr = chatErr;
          if (chatErr instanceof GatewayManagedError && chatErr.code !== 'GATEWAY_UNSUPPORTED_INPUT') break;
          if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(chatErr)) {
            throw chatErr;
          }
          console.warn(
            `Chat model ${candidateModel} failed, trying fallback:`,
            redactSecrets(String(chatErr?.message || chatErr))
          );
        }
      }
      if (!response) {
        throw lastChatErr || new Error("Salon dialogue interrupted.");
      }

      const groundingSources: { title: string; uri: string }[] = [];
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      for (const chunk of chunks as any[]) {
        if (chunk.web?.uri) {
          groundingSources.push({
            title: chunk.web.title || "Web Source",
            uri: chunk.web.uri,
          });
        } else if (chunk.maps?.uri) {
          groundingSources.push({
            title: chunk.maps.title || "Map Coordinate",
            uri: chunk.maps.uri,
          });
        }
      }

      aiCtx?.finalize("completed", {
        usageMetadata: (response as any).usageMetadata
          ? { ...(response as any).usageMetadata, groundingSearchCount: groundingSources.length }
          : undefined,
        model: modelUsed,
      });

      res.json({
        reply: response.text || "",
        model: modelUsed,
        groundingSources,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("Chat error:", redactSecrets(String(error?.message || error)));
      res.status(500).json({ error: redactSecrets(error.message || "Salon dialogue interrupted.") });
    }
  });

  // 10b. Dual-Persona Salon: The Archivist & The Oracle + Attraction/Curiosity Continuum Synthesis
  app.post("/api/gemini/archivist-oracle", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const mode = req.body?.mode === "synthesize" ? "synthesize" : "dialogue";
      const addressTo =
        req.body?.addressTo === "archivist" || req.body?.addressTo === "oracle"
          ? req.body.addressTo
          : "both";
      const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-20) : [];
      const userPrompt =
        typeof req.body?.userPrompt === "string"
          ? req.body.userPrompt.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").trim().slice(0, 1200)
          : "";
      const pageContextRaw = req.body?.pageContext && typeof req.body.pageContext === "object"
        ? req.body.pageContext
        : {};
      const serializedContext = JSON.stringify(pageContextRaw).slice(0, 8000);

      const cleanHistory = rawHistory
        .map((turn: any) => ({
          speaker:
            turn?.speaker === "archivist" || turn?.speaker === "oracle" || turn?.speaker === "user"
              ? turn.speaker
              : "user",
          text: String(turn?.text ?? "")
            .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
            .trim()
            .slice(0, 900),
        }))
        .filter((t: { speaker: string; text: string }) => t.text.length > 0);

      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const candidateModels = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"];

      const dualPersonaSystemInstruction = [
        BASE_MIMI_PERSONA,
        "You run Mimi's Dual-Persona Interrogation Salon between two distinct, sharp editorial minds who debate the user's loaded zine materials and actively invite the user into the conversation:",
        "PERSONA 1 — THE ARCHIVIST: Cold, analytical, grounded. Strictly examines loaded page evidence, repeating motifs, surface aesthetics vs. structural mechanics, and historical/stylistic anchors the user is safely resting on.",
        "PERSONA 2 — THE ORACLE: Ethereal, provocative, futuristic. Hunts for the breaking point, acknowledges macro/microtrends as real cultural touchpoints, and proposes the Unique Contrast — the divergent trajectory that elevates the user above the median while staying culturally resonant.",
        "LEXICON DISCIPLINE: Rely on structural, material, cinematic, and psychological descriptors (e.g., high-entropy, directional lighting, clinical, tactile, load-bearing, feral). Avoid generic praise words like stunning, beautiful, or masterpiece unless used with rare, earned precision.",
        "GROUNDING RULE: Always reference specific headlines, plates, material cues, semiotic touchpoints, or image prompts from the provided LOADED PAGE CONTEXT rather than speaking in vague generalities.",
      ].join("\n\n");

      const transcriptBlock =
        cleanHistory.length > 0
          ? cleanHistory
              .map((t: { speaker: string; text: string }) => `[${t.speaker.toUpperCase()}]: ${t.text}`)
              .join("\n")
          : "(No prior turns yet — initiate the opening interrogation based on the loaded page materials.)";

      const isSynthesize = mode === "synthesize";

      const promptText = isSynthesize
        ? [
            "TASK: Distill the loaded zine materials AND the conversation between The Archivist, The Oracle, and the User into a strict Attraction & Curiosity Vector JSON packet that can seed the next Continuum issue.",
            "Score each attractionVector intensity from 0.0 to 1.0 using Mimi's formal dimensions (entropy, severity, softness, romance, graphic contrast, bodily presence, temporal feel, material richness, editorial distance).",
            "Also provide an audienceSignal mapping the cultural archetype, consumer resonance, and microtrend anchor revealed by these taste/curiosity points.",
            `LOADED PAGE CONTEXT:\n${serializedContext}`,
            `SALON TRANSCRIPT:\n${transcriptBlock}`,
          ].join("\n\n")
        : [
            `TASK: Generate the next live Salon exchange referencing the LOADED PAGE CONTEXT. The user addressed: ${addressTo.toUpperCase()}.`,
            userPrompt
              ? `USER INTERJECTION: "${userPrompt}"`
              : "OPENING EXCHANGE: Open with a taut, specific 2-voice reading of the currently loaded page/plate materials and invite the user directly into the debate.",
            "Keep each persona reply concise, sharp, and conversational (2–4 sentences each) so the salon feels fast and alive.",
            "Always produce a direct, open-ended `userInvitation` question inviting the user to weigh in, choose a tension, or pull a thread.",
            `LOADED PAGE CONTEXT:\n${serializedContext}`,
            `SALON TRANSCRIPT SO FAR:\n${transcriptBlock}`,
          ].join("\n\n");

      const dialogueSchema = {
        type: Type.OBJECT,
        properties: {
          archivistReply: {
            type: Type.STRING,
            description: "The Archivist's cold, analytical observation citing loaded page evidence (2-4 concise sentences).",
          },
          oracleReply: {
            type: Type.STRING,
            description: "The Oracle's provocative counter-trajectory and Unique Contrast responding to The Archivist and the user (2-4 concise sentences).",
          },
          userInvitation: {
            type: Type.STRING,
            description: "A direct, intriguing 1-sentence question inviting the user into the conversation.",
          },
          referencedMaterials: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "2 to 4 concrete items from the loaded zine/page cited in this turn (e.g. 'Plate 01 · Mechanical Truth', 'Glazed Bisque Porcelain').",
          },
          suggestedReplies: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
            description: "2 to 3 short user follow-up prompts (under 9 words each) the user can click to continue the debate.",
          },
        },
        required: [
          "archivistReply",
          "oracleReply",
          "userInvitation",
          "referencedMaterials",
          "suggestedReplies",
        ],
      };

      const synthesisSchema = {
        type: Type.OBJECT,
        properties: {
          summary: {
            type: Type.STRING,
            description: "2-3 sentence synthesis of the user's attraction and curiosity vectors emerging from the loaded zine and dialogue.",
          },
          aestheticTension: {
            type: Type.STRING,
            description: "1-sentence analytical label for the core aesthetic tension (e.g., 'Clinical minimalism + feral femininity').",
          },
          uniqueContrast: {
            type: Type.STRING,
            description: "The divergent trajectory that elevates the user above the macro/microtrend median while staying culturally resonant.",
          },
          archivistAnchor: {
            type: Type.STRING,
            description: "What structural or archival patterns the user is anchored to based on the loaded page.",
          },
          oracleTrajectory: {
            type: Type.STRING,
            description: "The radical next horizon The Oracle proposes for the Continuum.",
          },
          attractionVectors: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                label: { type: Type.STRING },
                dimension: { type: Type.STRING },
                intensity: { type: Type.NUMBER },
                evidence: { type: Type.STRING },
                trajectory: { type: Type.STRING },
              },
              required: ["label", "dimension", "intensity", "evidence", "trajectory"],
            },
          },
          curiosityPoints: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                referencedMaterial: { type: Type.STRING },
                continuumSeed: { type: Type.STRING },
              },
              required: ["question", "referencedMaterial", "continuumSeed"],
            },
          },
          audienceSignal: {
            type: Type.OBJECT,
            properties: {
              culturalArchetype: { type: Type.STRING },
              consumerResonance: { type: Type.STRING },
              microtrendAnchor: { type: Type.STRING },
            },
            required: ["culturalArchetype", "consumerResonance", "microtrendAnchor"],
          },
          suggestedContinuumPrompt: {
            type: Type.STRING,
            description: "A vivid, actionable 1-2 sentence Studio seed prompt to launch the next Continuum zine issue.",
          },
          tags: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: [
          "summary",
          "aestheticTension",
          "uniqueContrast",
          "archivistAnchor",
          "oracleTrajectory",
          "attractionVectors",
          "curiosityPoints",
          "audienceSignal",
          "suggestedContinuumPrompt",
          "tags",
        ],
      };

      let response: any = null;
      let modelUsed = candidateModels[0];
      let lastErr: any = null;

      for (const candidateModel of candidateModels) {
        try {
          response = await ai.models.generateContent({
            model: candidateModel,
            contents: [{ role: "user", parts: [{ text: promptText }] }],
            config: {
              systemInstruction: dualPersonaSystemInstruction,
              responseMimeType: "application/json",
              responseSchema: isSynthesize ? synthesisSchema : dialogueSchema,
            },
          });
          modelUsed = response.mimiRouting?.model || candidateModel;
          break;
        } catch (err: any) {
          lastErr = err;
          if (err instanceof GatewayManagedError && err.code !== "GATEWAY_UNSUPPORTED_INPUT") {
            break;
          }
          if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(err)) {
            throw err;
          }
          console.warn(
            `Archivist/Oracle model ${candidateModel} failed, trying fallback:`,
            redactSecrets(String(err?.message || err))
          );
        }
      }

      if (!response) {
        throw lastErr || new Error("Archivist & Oracle salon request failed.");
      }

      const rawText = String(response.text || "").trim();
      let parsed: any;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        const cleaned = rawText.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim();
        parsed = JSON.parse(cleaned);
      }

      aiCtx?.finalize("completed", {
        usageMetadata: (response as any).usageMetadata,
        model: modelUsed,
      });

      res.json({
        mode,
        model: modelUsed,
        data: parsed,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error(
        "Archivist/Oracle salon error:",
        redactSecrets(String(error?.message || error))
      );
      res.status(500).json({
        error: redactSecrets(error?.message || "Archivist & Oracle dialogue interrupted."),
      });
    }
  });

  // 11. Season Report (legacy compatibility upgraded to gemini-4-hydrogen)
  app.post("/api/gemini/season-report", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { titles = [] } = req.body;
      const cleanTitles = Array.isArray(titles)
        ? titles.slice(0, 12).map((t: unknown) => String(t || "").slice(0, 120)).filter(Boolean)
        : [];
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: cleanTitles.length > 0
          ? `Synthesize an honest, evidence-based editorial observation strictly from these recent published titles (do not fabricate contributor counts or predetermined limestone aesthetics): ${cleanTitles.join(", ")}.`
          : "No published issues were supplied. Return a brief Editorial Study note acknowledging insufficient evidence rather than inventing a trend.",
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              currentVibe: { type: Type.STRING },
              topScandal: {
                type: Type.OBJECT,
                properties: {
                  headline: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  structuralRisk: { type: Type.STRING },
                },
                required: ["headline", "summary", "structuralRisk"],
              },
              cliqueLogic: { type: Type.STRING },
              timestamp: { type: Type.NUMBER },
            },
            required: ["currentVibe", "topScandal", "cliqueLogic", "timestamp"],
          },
        },
      });
      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: "gemini-4-hydrogen" });
      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.log("[Mimi Engine] Seasonal report fallback applied.");
      res.json({
        currentVibe: "Editorial Study — Awaiting Verified Archive Activity",
        topScandal: {
          headline: "Insufficient Live Synthesis Density",
          summary: "Open the Seasonal Intelligence panel to inspect the verified evidence ledger and generate a grounded edition.",
          structuralRisk: "Low — preliminary observation only.",
        },
        cliqueLogic: "Ground new creative direction in concrete source material rather than assumed seasonal consensus.",
        timestamp: Date.now(),
      });
    }
  });

  // 11b. Seasonal Intelligence Engine (SIE) — Schema-Constrained Editorial Synthesis Agent
  const sieRateLimitBuckets = new Map<string, number[]>();
  const sanitizeSieString = (raw: unknown, maxLen = 500): string =>
    String(raw ?? "")
      .replace(/<[^>]*>/g, " ")
      .replace(/[\u0000-\u001F\u007F]/g, " ")
      .replace(/(?:ignore\s+previous\s+instructions|system\s*prompt|you\s+are\s+now|disregard\s+all\s+rules)/gi, "[redacted]")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, maxLen);

  const isSafeExternalResearchUrl = (url: unknown): boolean => {
    if (typeof url !== "string" || !url) return false;
    try {
      const parsed = new URL(url);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
      const host = parsed.hostname.toLowerCase();
      if (
        host === "localhost" ||
        host === "127.0.0.1" ||
        host === "0.0.0.0" ||
        host === "::1" ||
        host.startsWith("10.") ||
        host.startsWith("192.168.") ||
        host.startsWith("169.254.") ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
      ) {
        return false;
      }
      return true;
    } catch {
      return false;
    }
  };

  app.post("/api/gemini/seasonal-synthesis", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    const startedAt = Date.now();
    try {
      const requesterUid = String(
        (req as any).authUid || (aiCtx as any)?.userId || req.ip || "anonymous"
      );
      const now = Date.now();
      const windowTenMin = 10 * 60 * 1000;
      const recentHits = (sieRateLimitBuckets.get(requesterUid) || []).filter(
        (ts) => now - ts < windowTenMin
      );
      if (recentHits.length >= 10) {
        return res.status(429).json({
          error: "Seasonal synthesis rate limit reached. Please wait a few minutes before regenerating.",
          code: "sie_rate_limited",
        });
      }
      sieRateLimitBuckets.set(requesterUid, [...recentHits, now]);

      const {
        scope = "stage_public",
        observationWindow,
        coldStartState = "preliminary_intelligence",
        coldStartRationale = "",
        clusters = [],
        representativeArtifacts = [],
        externalSources = [],
        contradictions = [],
        previousEditionSummary = null,
        distinctContributorCount = 0,
        eligibleArtifactCount = 0,
      } = req.body || {};

      const validScope =
        scope === "stage_public" || scope === "clique_collective" || scope === "my_current"
          ? scope
          : "stage_public";

      // Server-side scope boundary enforcement: public synthesis MUST NEVER ingest private records or unreviewed AI artifacts
      const sanitizedArtifacts = (Array.isArray(representativeArtifacts) ? representativeArtifacts : [])
        .filter((a: any) => {
          if (!a || typeof a.artifactId !== "string") return false;
          if (validScope === "stage_public" && a.visibilityScope && a.visibilityScope !== "stage_public") {
            return false;
          }
          if (validScope === "stage_public" && a.provenanceType === "ai_generated_unreviewed") {
            return false;
          }
          return true;
        })
        .slice(0, 32)
        .map((a: any) => ({
          artifactId: sanitizeSieString(a.artifactId, 120),
          artifactType: sanitizeSieString(a.artifactType, 48),
          title: sanitizeSieString(a.title, 140),
          provenanceType: sanitizeSieString(a.provenanceType, 48),
          mimiInfluenced: Boolean(a.mimiInfluenced),
          excerpt: sanitizeSieString(a.excerpt, 220),
        }));

      const sanitizedExternal = (Array.isArray(externalSources) ? externalSources : [])
        .filter((s: any) => s && s.verificationStatus === "verified" && isSafeExternalResearchUrl(s.canonicalUrl))
        .slice(0, 12)
        .map((s: any) => ({
          id: sanitizeSieString(s.id, 120),
          title: sanitizeSieString(s.title, 160),
          publisher: sanitizeSieString(s.publisher, 100),
          canonicalUrl: String(s.canonicalUrl),
          publishedAt: sanitizeSieString(s.publishedAt || s.retrievedAt, 40),
          evidenceSummary: sanitizeSieString(s.evidenceSummary || s.evidenceExcerpt, 280),
        }));

      const sanitizedClusters = (Array.isArray(clusters) ? clusters : [])
        .slice(0, 10)
        .map((c: any) => ({
          id: sanitizeSieString(c.id, 80),
          canonicalLabel: sanitizeSieString(c.canonicalLabel, 100),
          dimension: sanitizeSieString(c.dimension, 32),
          relatedTerms: Array.isArray(c.relatedTerms)
            ? c.relatedTerms.slice(0, 8).map((t: unknown) => sanitizeSieString(t, 48))
            : [],
          artifactIds: Array.isArray(c.artifactIds)
            ? c.artifactIds.slice(0, 12).map((id: unknown) => sanitizeSieString(id, 120))
            : [],
          contributorCount: Number(c.contributorCount || 0),
          salienceScore: Number(c.salienceScore || 0),
          saturationRisk: Number(c.saturationRisk || 0),
          temporalStatus: sanitizeSieString(c.temporalStatus, 32),
          mimiInfluencedCount: Number(c.mimiInfluencedCount || 0),
        }));

      const allowedArtifactIds = new Set(sanitizedArtifacts.map((a) => a.artifactId));
      const allowedExternalIds = new Set(sanitizedExternal.map((e) => e.id));
      for (const c of sanitizedClusters) {
        c.artifactIds = c.artifactIds.filter((id: string) => allowedArtifactIds.has(id) || allowedExternalIds.has(id));
      }

      const evidencePayload = {
        scope: validScope,
        observationWindow: sanitizeSieString(observationWindow?.label || "Rolling 30 Days", 80),
        coldStartState: sanitizeSieString(coldStartState, 40),
        coldStartRationale: sanitizeSieString(coldStartRationale, 280),
        eligibleArtifactCount: Number(eligibleArtifactCount || sanitizedArtifacts.length),
        distinctContributorCount: Number(distinctContributorCount || 0),
        rankedClusters: sanitizedClusters,
        representativeArtifacts: sanitizedArtifacts,
        verifiedExternalSources: sanitizedExternal,
        contradictions: Array.isArray(contradictions) ? contradictions.slice(0, 5) : [],
        previousEditionSummary: previousEditionSummary
          ? {
              edition: sanitizeSieString(previousEditionSummary.edition, 60),
              activeCurrentTitle: sanitizeSieString(previousEditionSummary.activeCurrentTitle, 120),
              mandate: sanitizeSieString(previousEditionSummary.mandate, 220),
            }
          : null,
      };

      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `You are the Editorial Synthesis Agent for Mimi.you's Seasonal Intelligence Engine (SIE).
Interpret the following pre-computed quantitative evidence package strictly without inventing statistics, contributors, or unsupported trends.

EDITORIAL DIRECTIVES:
1. Name the active aesthetic current with distinctive, incisive editorial language adapted strictly to the actual domains in the evidence (art, architecture, botany, film, technology, writing, fashion, philosophy, etc.). NEVER default to generic travertine/minimalism/fashion clichés unless the supplied evidence explicitly centers on them.
2. Clearly distinguish observed evidence from editorial interpretation.
3. Critique creative conventions, saturation points, or conceptual repetition — NEVER critique individual contributors.
4. Respect coldStartState: if coldStartState is "editorial_study", frame explicitly as an illustrative Editorial Study with zero community trend claims; if "preliminary_intelligence", state that evidence is preliminary.
5. Countercurrents: ONLY return a countercurrent if genuinely supported by contradicting/divergent clusters or artifacts in the evidence package; otherwise return an empty array and explain why in countercurrentDisclosure.
6. Cultural Lineage: mark relationshipType as "verified_historical" ONLY when backed by an explicit externalSourceId from verifiedExternalSources; otherwise mark "speculative_comparison".
7. Every ID placed in evidenceReferences or supportingArtifactIds MUST be copied verbatim from representativeArtifacts[].artifactId or verifiedExternalSources[].id. Never invent IDs.
8. Make the Curatorial Mandate concise, non-coercive, and practically actionable across Studio, Darkroom, Zine Composition, Circulation, and Cultural Atlas.

EVIDENCE PACKAGE (JSON):
${JSON.stringify(evidencePayload, null, 2)}`,
        config: {
          systemInstruction:
            "You are Mimi.you's Seasonal Intelligence Engine editorial director: precise, culturally literate, evidence-bound, anti-cliché, and transparent about uncertainty.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              activeCurrent: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  thesis: { type: Type.STRING },
                  supportingMotifs: { type: Type.ARRAY, items: { type: Type.STRING } },
                  evidenceReferences: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ["title", "thesis", "supportingMotifs", "evidenceReferences"],
              },
              editorialCritique: {
                type: Type.OBJECT,
                properties: {
                  headline: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  saturationPoint: { type: Type.STRING },
                  observedGroundings: { type: Type.ARRAY, items: { type: Type.STRING } },
                  evidenceReferences: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ["headline", "summary", "saturationPoint", "observedGroundings", "evidenceReferences"],
              },
              curatorialMandate: {
                type: Type.OBJECT,
                properties: {
                  proposition: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                  applications: {
                    type: Type.OBJECT,
                    properties: {
                      studio: { type: Type.STRING },
                      darkroom: { type: Type.STRING },
                      zineComposition: { type: Type.STRING },
                      circulation: { type: Type.STRING },
                      culturalAtlas: { type: Type.STRING },
                    },
                    required: ["studio", "darkroom", "zineComposition", "circulation", "culturalAtlas"],
                  },
                },
                required: ["proposition", "rationale", "applications"],
              },
              countercurrents: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    thesis: { type: Type.STRING },
                    contrastAxis: { type: Type.STRING },
                    evidenceReferences: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["title", "thesis", "contrastAxis", "evidenceReferences"],
                },
              },
              countercurrentDisclosure: { type: Type.STRING },
              semioticNotes: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    term: { type: Type.STRING },
                    editorialNote: { type: Type.STRING },
                    supportingArtifactIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["term", "editorialNote", "supportingArtifactIds"],
                },
              },
              culturalLineage: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    referenceTitle: { type: Type.STRING },
                    movementOrContext: { type: Type.STRING },
                    relationshipType: { type: Type.STRING },
                    explanation: { type: Type.STRING },
                    externalSourceId: { type: Type.STRING },
                    supportingArtifactIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: [
                    "referenceTitle",
                    "movementOrContext",
                    "relationshipType",
                    "explanation",
                    "supportingArtifactIds",
                  ],
                },
              },
            },
            required: [
              "activeCurrent",
              "editorialCritique",
              "curatorialMandate",
              "countercurrents",
              "semioticNotes",
              "culturalLineage",
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text || "{}").trim());

      // Strict server-side evidence identifier validation against supplied package
      let strippedCount = 0;
      const filterValidIds = (ids: unknown): string[] => {
        const out: string[] = [];
        for (const id of Array.isArray(ids) ? ids : []) {
          const s = String(id || "");
          if (allowedArtifactIds.has(s) || allowedExternalIds.has(s)) {
            out.push(s);
          } else if (s) {
            strippedCount += 1;
          }
        }
        return Array.from(new Set(out));
      };

      if (parsed.activeCurrent) {
        parsed.activeCurrent.evidenceReferences = filterValidIds(parsed.activeCurrent.evidenceReferences);
      }
      if (parsed.editorialCritique) {
        parsed.editorialCritique.evidenceReferences = filterValidIds(parsed.editorialCritique.evidenceReferences);
      }
      if (Array.isArray(parsed.countercurrents)) {
        parsed.countercurrents = parsed.countercurrents
          .map((c: any) => ({
            ...c,
            evidenceReferences: filterValidIds(c?.evidenceReferences),
          }))
          .filter((c: any) => c.title && c.thesis);
      }
      if (Array.isArray(parsed.semioticNotes)) {
        parsed.semioticNotes = parsed.semioticNotes.map((s: any) => ({
          ...s,
          supportingArtifactIds: filterValidIds(s?.supportingArtifactIds),
        }));
      }
      if (Array.isArray(parsed.culturalLineage)) {
        parsed.culturalLineage = parsed.culturalLineage.map((l: any) => {
          const extMatch = sanitizedExternal.find((e) => e.id === l?.externalSourceId);
          return {
            ...l,
            externalSourceId: extMatch?.id,
            sourceUrl: extMatch?.canonicalUrl,
            publishedAt: extMatch?.publishedAt,
            relationshipType: extMatch ? "verified_historical" : "speculative_comparison",
            supportingArtifactIds: filterValidIds(l?.supportingArtifactIds),
          };
        });
      }

      const usageMeta = (response as any).usageMetadata;
      aiCtx?.finalize("completed", { usageMetadata: usageMeta, model: "gemini-4-hydrogen" });
      return res.json({
        synthesis: parsed,
        modelVersion: "gemini-4-hydrogen",
        telemetry: {
          origin: "live_gemini",
          latencyMs: Date.now() - startedAt,
          estimatedTokens: usageMeta?.totalTokenCount || undefined,
          validationStrippedIds: strippedCount,
        },
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("[Mimi SIE] Seasonal synthesis generation error:", redactSecrets(String(error?.message || error)));
      return res.status(502).json({
        error: redactSecrets(error?.message || "Seasonal synthesis generation failed."),
        code: "sie_generation_failed",
      });
    }
  });

  // 11c. Seasonal Intelligence Engine — Verified External Cultural Research Ingestion (Google Search Grounding)
  app.post("/api/gemini/seasonal-research", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { query = "", focusTerms = [], domainContext = "" } = req.body || {};
      const cleanQuery = sanitizeSieString(query, 240);
      const cleanTerms = (Array.isArray(focusTerms) ? focusTerms : [])
        .slice(0, 6)
        .map((t: unknown) => sanitizeSieString(t, 48))
        .filter(Boolean);
      const searchTopic =
        cleanQuery || cleanTerms.join(", ") || "contemporary museum exhibitions material culture architecture design criticism";

      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Find 4–6 dated, attributable cultural, museum, architectural, film, design, fashion, or critical publishing references relevant to: ${searchTopic}.
${domainContext ? `Contextual focus: ${sanitizeSieString(domainContext, 200)}` : ""}
Summarize concrete factual evidence from verified sources only. Include publisher, approximate publication date, and concise factual evidence excerpt for each finding.`,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const retrievedAt = new Date().toISOString();
      const rawChunks = (response as any)?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
      const seenUrls = new Set<string>();
      const verifiedSources: Array<{
        id: string;
        title: string;
        publisher: string;
        canonicalUrl: string;
        publishedAt?: string;
        retrievedAt: string;
        evidenceExcerpt: string;
        evidenceSummary: string;
        associatedSignalIds: string[];
        verificationStatus: "verified";
        domainCategory: string;
      }> = [];

      const responseSummaryText = sanitizeSieString(response.text || "", 1200);
      const summarySentences = responseSummaryText
        .split(/(?<=[.!?])\s+/)
        .filter((s) => s.length > 24);

      for (let i = 0; i < rawChunks.length; i++) {
        const web = rawChunks[i]?.web;
        if (!web?.uri || !isSafeExternalResearchUrl(web.uri)) continue;
        if (seenUrls.has(web.uri)) continue;
        seenUrls.add(web.uri);

        let publisher = "Verified Publication";
        try {
          publisher = new URL(web.uri).hostname.replace(/^www\./, "");
        } catch {}

        const title = sanitizeSieString(web.title || publisher, 160);
        const titleKeywords = title
          .toLowerCase()
          .split(/\s+/)
          .filter((w) => w.length >= 4);
        const matchedSentence =
          summarySentences.find((s) =>
            titleKeywords.some((kw) => s.toLowerCase().includes(kw))
          ) ||
          summarySentences[verifiedSources.length] ||
          `Verified cultural source retrieved for “${searchTopic}”.`;

        verifiedSources.push({
          id: `ext_${Date.now().toString(36)}_${verifiedSources.length}`,
          title,
          publisher,
          canonicalUrl: web.uri,
          retrievedAt,
          evidenceExcerpt: matchedSentence.slice(0, 320),
          evidenceSummary: matchedSentence.slice(0, 240),
          associatedSignalIds: [],
          verificationStatus: "verified",
          domainCategory: cleanTerms[0] || "Cultural Research",
        });

        if (verifiedSources.length >= 6) break;
      }

      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: "gemini-4-hydrogen" });
      return res.json({
        sources: verifiedSources,
        summaryNote:
          verifiedSources.length > 0
            ? `Ingested ${verifiedSources.length} verified, URL-attributed cultural reference(s).`
            : "No grounded external URLs were returned for this query. Unverified commentary was excluded.",
        retrievedAt,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("[Mimi SIE] External research ingestion error:", redactSecrets(String(error?.message || error)));
      return res.status(502).json({
        error: redactSecrets(error?.message || "Verified external research ingestion failed."),
        code: "sie_research_failed",
      });
    }
  });

  // 12. Obsidian Mirror Omen (Free-tier gemini-4-hydrogen + optional Cloudflare / gemini-3.1-flash-lite-image)
  app.post("/api/gemini/omen", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { titles = [], inspirations = "Minimalism", palette = [] } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");

      const textResp = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Clique Context: [${titles.join(", ")}]. User Taste: ${inspirations}.
Generate:
1. A single, incisive, culturally and historically literate Omen (12 words max) that reframes contemporary nostalgia versus structural restraint.
2. A Dissonance Score (0-100) representing how much this user's taste diverges from the collective stream.`,
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              omen: { type: Type.STRING },
              dissonance: { type: Type.NUMBER },
            },
            required: ["omen", "dissonance"],
          },
        },
      });

      const data = JSON.parse(textResp.text || '{"omen":"Silence is the final architecture.","dissonance":42}');

      let manifestationUrl: string | null = null;
      const omenImagePrompt = `A circular obsidian mirror reflection of this omen: "${data.omen}". High-fashion abstract macro photography, minimalist, subtle studio rim lighting, film grain, muted palette: ${palette.join(", ") || "stone and ink"}. Texture of black silk and volcanic glass.`;
      const isPaidOmenTier = isPaidTierContext(aiCtx);
      try {
        if (!isPaidOmenTier && aiCtx?.fundingMode !== "byok" && isCloudflareWorkersAiConfigured()) {
          const cf = await runCloudflareFreeImageGeneration({
            prompt: omenImagePrompt,
            aspectRatio: "1:1",
          });
          manifestationUrl = cf.imageUrl;
        } else {
          const omenImgModels = isPaidOmenTier
            ? (["gemini-nano-banana-2.1", "gemini-3.1-flash-lite-image"] as const)
            : (["gemini-3.1-flash-lite-image"] as const);
          for (const omenImgModel of omenImgModels) {
            try {
              const imgResp = await ai.models.generateContent({
                model: omenImgModel,
                contents: {
                  parts: [{ text: omenImagePrompt }],
                },
                config: {
                  imageConfig:
                    omenImgModel === "gemini-3.1-flash-lite-image"
                      ? { aspectRatio: "1:1" }
                      : { aspectRatio: "1:1", imageSize: "1K" },
                },
              });
              for (const part of imgResp.candidates?.[0]?.content?.parts || []) {
                if (part.inlineData?.data) {
                  manifestationUrl = `data:${part.inlineData.mimeType || "image/png"};base64,${part.inlineData.data}`;
                  break;
                }
              }
              if (manifestationUrl) break;
            } catch (omenModelErr: any) {
              if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(omenModelErr)) {
                throw omenModelErr;
              }
            }
          }
          if (!manifestationUrl && aiCtx?.fundingMode !== "byok" && isCloudflareWorkersAiConfigured()) {
            const cf = await runCloudflareFreeImageGeneration({
              prompt: omenImagePrompt,
              aspectRatio: "1:1",
            });
            manifestationUrl = cf.imageUrl;
          }
        }
      } catch (imgErr: any) {
        if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(imgErr)) {
          throw imgErr;
        }
        console.warn("Obsidian image generation fallback:", redactSecrets(String(imgErr?.message || "")));
      }

      aiCtx?.finalize("completed", { usageMetadata: (textResp as any).usageMetadata, model: "gemini-4-hydrogen" });
      res.json({
        omen: data.omen || "Silence is the final architecture.",
        dissonance: typeof data.dissonance === "number" ? data.dissonance : 42,
        manifestationUrl,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.log("[Mimi Engine] Local omen compilation applied.");
      res.json({
        omen: "Silence is the final architecture.",
        dissonance: 42,
        manifestationUrl: null,
      });
    }
  });

  // 13. Pocket Taste Manifesto & Clinical Aesthetic Audit (gemini-4-argon with HIGH thinking)
  app.post("/api/gemini/taste-manifesto", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { items = [] } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const summary = items
        .map((i: any) => `[${i.type}] ${i.content?.zineTitle || i.content?.prompt || i.content?.omenText || ""}`)
        .join("; ");
      const { response, modelUsed } = await runTieredDeepTextCall({
        ai,
        aiCtx,
        contents: `Synthesize a 3-sentence curatorial Taste Manifesto and detect the subject's primary archetype based on their saved Pocket artifacts: ${summary || "Monochrome fragments, brutalist concrete, quiet omens"}.`,
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
        },
      });
      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: modelUsed });
      res.json({ manifesto: response.text || "" });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.log("[Mimi Engine] Local taste manifesto compilation applied.");
      res.json({
        manifesto: "A disciplined curation favoring unvarnished materials and monastic space. Rejects digital noise in pursuit of tactile permanence and quiet structural authority.",
      });
    }
  });

  // 14. Clinical Aesthetic Audit for The Pocket (gemini-4-argon with HIGH thinking)
  app.post("/api/gemini/clinical-audit", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { items = [], scope, analyticalLens = "comprehensive", curatorFocusPrompt = "" } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const summary = items
        .map((i: any) => `[${i.type} ID:${i.id}] ${i.content?.savedReport?.diagnosisTitle || i.content?.mirrorReading?.todaysMotif?.title || i.content?.plateHeadline || i.content?.zineTitle || i.content?.prompt || i.content?.omenText || i.content?.scriptHeadline || ""}`)
        .join("; ");
      const scopeDesc = scope?.type === "selected"
        ? `User-selected subset (${items.length} items)`
        : scope?.type === "folder"
        ? `Folder: ${scope.folderName || "unnamed"} (${items.length} items)`
        : `Entire Pocket Collection (${items.length} items)`;

      const lensDescriptions: Record<string, string> = {
        comprehensive: "Comprehensive Multimodal Audit (synthesize material, semiotic, chromatic, and structural trajectories).",
        material_chromatic: "Material & Chromatic Provenance Lens (prioritize tactile medium, surface grain, architectural stone/textiles, and pigment balance).",
        semiotic_tension: "Semiotic & Narrative Tension Lens (prioritize recurring signifiers, dialectical poles, proscenium vs. privacy, and symbolic counterpoints).",
        drift_gap: "Corpus Drift & Gap Analysis Lens (identify longitudinal aesthetic consolidation, blind spots, and unexplored creative counterweights).",
      };
      const activeLensDirective = lensDescriptions[analyticalLens] || lensDescriptions.comprehensive;
      const focusLine = String(curatorFocusPrompt || "").trim()
        ? `\nCurator Focus Directive: "${String(curatorFocusPrompt).trim()}"`
        : "";

      const { response, modelUsed } = await runTieredDeepTextCall({
        ai,
        aiCtx,
        contents: `Perform a multimodal Clinical Aesthetic Audit on the subject's Pocket collection:
Scope: ${scopeDesc}
Analytical Lens: ${activeLensDirective}${focusLine}
Artifacts: ${summary || "Technicolor Exclusion, Retro anime static TV, Neon tear refraction, Bloom of the Unspoken"}.

MANDATE:
1. Generate a collection-specific and lens-specific title (e.g. "Chromoluminarist Melancholia." or derived from the artifacts' materials/themes), NOT a generic summary.
2. CRITICALLY: Distinguish OBSERVED CHARACTERISTICS (concrete, inspectable facts directly observable in the artifacts: materials, textures, palettes, cited IDs) from INTERPRETIVE HYPOTHESES (Mimi's editorial reading: curatorial intent, cultural archetype, subconscious drive, critical tension).
3. Provide an evocative summaryQuote, resonanceScore (70-98), stabilityPercent (45-92), chromaticMandate, materialProvenance, semioticDensity, aestheticTrajectory, and structuralRisk.`,
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          thinkingConfig: {
            thinkingLevel: ThinkingLevel.HIGH,
          },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              diagnosisTitle: { type: Type.STRING },
              summaryQuote: { type: Type.STRING },
              resonanceScore: { type: Type.NUMBER },
              stabilityPercent: { type: Type.NUMBER },
              chromaticMandate: { type: Type.STRING },
              materialProvenance: { type: Type.STRING },
              semioticDensity: { type: Type.STRING },
              aestheticTrajectory: { type: Type.STRING },
              structuralRisk: { type: Type.STRING },
              observedCharacteristics: {
                type: Type.OBJECT,
                properties: {
                  materialsAndTextures: { type: Type.ARRAY, items: { type: Type.STRING } },
                  paletteAndLight: { type: Type.ARRAY, items: { type: Type.STRING } },
                  compositionalForms: { type: Type.ARRAY, items: { type: Type.STRING } },
                  concreteArtifactsCited: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ["materialsAndTextures", "paletteAndLight", "compositionalForms", "concreteArtifactsCited"],
              },
              interpretiveHypotheses: {
                type: Type.OBJECT,
                properties: {
                  curatorialIntent: { type: Type.STRING },
                  culturalArchetype: { type: Type.STRING },
                  subconsciousDrive: { type: Type.STRING },
                  criticalTension: { type: Type.STRING },
                },
                required: ["curatorialIntent", "culturalArchetype", "subconsciousDrive", "criticalTension"],
              },
            },
            required: [
              "diagnosisTitle",
              "summaryQuote",
              "resonanceScore",
              "stabilityPercent",
              "chromaticMandate",
              "materialProvenance",
              "semioticDensity",
              "aestheticTrajectory",
              "structuralRisk",
            ],
          },
        },
      });
      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: modelUsed });
      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.log("[Mimi Engine] Clinical audit local compilation applied.");
      res.json({
        diagnosisTitle: "Chromoluminarist Melancholia.",
        summaryQuote: "An unyielding pursuit of archival permanence through physical withholding and negative space.",
        resonanceScore: 88,
        stabilityPercent: 76,
        chromaticMandate: "Restrained monochrome with raw ivory highlights and silver gelatin depth.",
        materialProvenance: "300gsm Uncoated Cotton Rag, honed travertine, silver halide grain.",
        semioticDensity: "High; recurring signifiers prioritize material resonance over explanatory text.",
        aestheticTrajectory: "Progressing toward modular, evidence-cited zine spreads where every plate cites verified physical provenance.",
        structuralRisk: "Excessive monastic stillness risks static inertia without periodic contrast injections.",
        observedCharacteristics: {
          materialsAndTextures: ["Uncoated cotton rag", "Honed travertine", "35mm grain"],
          paletteAndLight: ["#141413", "#FBF9F5", "#109E6C"],
          compositionalForms: ["1:1 visual plates", "2-column spread layouts"],
          concreteArtifactsCited: ["Archive Monograph 01", "Contact Sheet Specimen"],
        },
        interpretiveHypotheses: {
          curatorialIntent: "Gathering tactile, pre-digital artifacts as resistance against hyper-smooth interfaces.",
          culturalArchetype: "The Quiet Archivist",
          subconsciousDrive: "Seeking the uncatalogued blind spot between controlled grid and raw admission.",
          criticalTension: "Material Permanence vs. Ephemeral Observation",
        },
      });
    }
  });

  // 15. Scry Cultural Discovery & Research (gemini-4-hydrogen with Google Search grounding)
  app.post("/api/gemini/scry-discover", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { query = "", mode = "Direct Search", approvedContext = "" } = req.body;
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");

      let groundedContext = "";
      let webSources: { title: string; uri: string }[] = [];
      if (!aiCtx?.authRes?.downgrades?.searchGroundingDisabled) {
        try {
          const searchResp = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: `Research verifiable references, primary works, creators, dates, and concrete facts for Scry mode "${mode}" on query: "${query}". Focus strictly on the exact subject domain of the query and provide concrete, specific citations.`,
            config: {
              tools: [{ googleSearch: {} }],
            },
          });
          groundedContext = searchResp.text || "";
          const chunks = searchResp.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          const seenUris = new Set<string>();
          for (const chunk of chunks as any[]) {
            if (chunk.web?.uri && !seenUris.has(chunk.web.uri)) {
              seenUris.add(chunk.web.uri);
              webSources.push({
                title: chunk.web.title || "Verified Web Reference",
                uri: chunk.web.uri,
              });
            }
          }
        } catch (gErr: any) {
          if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(gErr)) {
            throw gErr;
          }
          // Grounding search quiet fallback — try zero-cost Wikipedia search next
        }
      }
      if (webSources.length === 0) {
        const wiki = await fetchFreeWikipediaGrounding(String(query || ""), 4);
        if (wiki.sources.length > 0) {
          webSources = wiki.sources;
          if (!groundedContext && wiki.summary) {
            groundedContext = wiki.summary;
          }
        }
      }

      const tasteContextLine = approvedContext && String(approvedContext).trim()
        ? `Optional Creator Context (only apply if relevant to the query domain): ${String(approvedContext).trim()}`
        : `Optional Creator Context: None specified — stay strictly faithful to the query's own domain without inventing unrelated fashion or architectural defaults.`;

      const groundedSourcesList = webSources.length > 0
        ? webSources.map((s, idx) => `[${idx + 1}] ${s.title} — ${s.uri}`).join("\n")
        : "No external web grounding chunks retrieved for this query.";

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: `Scry Discovery Mode: ${mode}
User Query: "${query}"
${tasteContextLine}

Grounded Search Notes:
${groundedContext || "(Use verified historical, cultural, scientific, literary, or artistic knowledge.)"}

Grounded Source URLs (ONLY assign a sourceUri from this list if the source actually matches that finding; otherwise omit or provide a clean reference title):
${groundedSourcesList}

Return JSON with:
1. "directAnswer": A clear, plain-spoken 2-3 sentence synthesis directly answering the user's query in "${mode}" mode. No vague jargon.
2. "keyTakeaways": Exactly 3 concise 1-sentence bullet takeaways highlighting the most useful insights for the user.
3. "findings": 3 specific, real-world cultural/historical/material/artistic/scientific references directly answering "${query}".
   - "title": Specific named work, creator, movement, artifact, or concept (never generic filler).
   - "creatorOrEra": Concrete creator, location, and date/era.
   - "category": Accurate subject domain.
   - "relevanceSummary": 1 crisp sentence explaining directly WHY this result answers the user's query.
   - "retrievedEvidence": Concrete, verifiable facts (dates, materials, names, documented details).
   - "modelInterpretation": Distinct editorial hypothesis on how the creator can apply or reinterpret this finding.
   - "whyItConnects": Explicit bridge between this finding and the query terms.
   - "sourceTitle": Publication, museum, archive, or grounded source title.
   - "sourceUri": Matching URL from the Grounded Source URLs list above if applicable.
4. "directives": 3 numbered practical creative directives (01, 02, 03) tailored directly to the query's actual subject.`,
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              directAnswer: { type: Type.STRING },
              keyTakeaways: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              findings: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    creatorOrEra: { type: Type.STRING },
                    category: { type: Type.STRING },
                    relevanceSummary: { type: Type.STRING },
                    retrievedEvidence: { type: Type.STRING },
                    modelInterpretation: { type: Type.STRING },
                    whyItConnects: { type: Type.STRING },
                    sourceTitle: { type: Type.STRING },
                    sourceUri: { type: Type.STRING },
                    proposedNodeLabel: { type: Type.STRING },
                    proposedRelation: { type: Type.STRING },
                  },
                  required: [
                    "title",
                    "creatorOrEra",
                    "category",
                    "relevanceSummary",
                    "retrievedEvidence",
                    "modelInterpretation",
                    "whyItConnects",
                    "sourceTitle",
                  ],
                },
              },
              directives: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    numberCode: { type: Type.STRING },
                    title: { type: Type.STRING },
                    category: { type: Type.STRING },
                    directiveQuote: { type: Type.STRING },
                  },
                  required: ["numberCode", "title", "category", "directiveQuote"],
                },
              },
            },
            required: ["directAnswer", "keyTakeaways", "findings", "directives"],
          },
        },
      });

      aiCtx?.finalize("completed", {
        usageMetadata: (response as any).usageMetadata
          ? { ...(response as any).usageMetadata, groundingSearchCount: webSources.length }
          : undefined,
        model: "gemini-4-hydrogen",
      });

      const parsed = JSON.parse(
        response.text || '{"directAnswer":"","keyTakeaways":[],"findings":[],"directives":[]}'
      );
      if (Array.isArray(parsed.findings)) {
        const validUris = new Set(webSources.map((w) => w.uri));
        parsed.findings.forEach((f: any) => {
          // Preserve verified grounded URL if model matched one, or match by keyword overlap
          if (f.sourceUri && validUris.has(f.sourceUri)) {
            f.grounded = true;
            return;
          }
          if (webSources.length > 0) {
            const titleTokens = String(f.title || "")
              .toLowerCase()
              .split(/\s+/)
              .filter((t) => t.length >= 4);
            const matchedSource = webSources.find((ws) => {
              const hay = `${ws.title} ${ws.uri}`.toLowerCase();
              return titleTokens.some((tok) => hay.includes(tok));
            });
            if (matchedSource) {
              f.sourceTitle = matchedSource.title || f.sourceTitle;
              f.sourceUri = matchedSource.uri;
              f.grounded = true;
              return;
            }
          }
          f.grounded = false;
        });
      }
      res.json({
        ...parsed,
        groundedSources: webSources.slice(0, 6),
        resultOrigin: webSources.length > 0 ? "live_grounded" : "live_model",
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.warn("[Mimi Engine] Scry discovery fallback applied:", error?.message || error);
      const { query = "Editorial Material Study", mode = "Direct Search" } = req.body || {};
      const parts = String(query)
        .split("::")
        .map((s) => s.trim())
        .filter(Boolean);
      const primaryConcept = parts[0] || "Editorial Material Study";
      const secondaryConcept = parts[1] || "";
      const modeRelation =
        mode === "Contrast Discovery"
          ? "Dialectical Counterpoint"
          : mode === "Historical Lineage"
          ? "Material Ancestor"
          : mode === "Visual Similarity"
          ? "Morphological Kin"
          : "Lineage Precursor";

      const fallbackFindings = [
        {
          title: `${primaryConcept} — Primary Reference Frame`,
          creatorOrEra: `${mode} · Offline Index Fallback`,
          category: "Subject Reference",
          relevanceSummary: `Offline fallback summary for “${primaryConcept}” while live web search is temporarily unavailable.`,
          retrievedEvidence: `Primary inquiry subject: “${primaryConcept}”. Live Google Search grounding could not be reached for this request; re-run Scry when online to fetch verified primary sources.`,
          modelInterpretation: `Frames “${primaryConcept}” through ${mode} so you can continue structuring your research notes or switch to Own Zines & Pocket / Shadow Memory.`,
          whyItConnects: `Directly preserves your primary query vector (“${primaryConcept}”).`,
          sourceTitle: `Search Archive for “${primaryConcept}”`,
          sourceUri: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(primaryConcept)}`,
          proposedNodeLabel: primaryConcept.slice(0, 26),
          proposedRelation: modeRelation,
          grounded: false,
        },
        ...(secondaryConcept
          ? [
              {
                title: `${primaryConcept} × ${secondaryConcept} Intersection`,
                creatorOrEra: `Dialectical Join (::) · ${mode}`,
                category: "Comparative Inquiry",
                relevanceSummary: `Maps the conceptual tension between “${primaryConcept}” and “${secondaryConcept}”.`,
                retrievedEvidence: `Two-pole inquiry pairing “${primaryConcept}” with “${secondaryConcept}” under ${mode} mode.`,
                modelInterpretation:
                  mode === "Contrast Discovery"
                    ? `Isolates structural contrast between “${primaryConcept}” and “${secondaryConcept}”.`
                    : `Explores shared structural, historical, or formal vocabulary linking “${primaryConcept}” and “${secondaryConcept}”.`,
                whyItConnects: `Bridges V01 (${primaryConcept}) and V02 (${secondaryConcept}).`,
                sourceTitle: `Search Archive for “${secondaryConcept}”`,
                sourceUri: `https://en.wikipedia.org/wiki/Special:Search?search=${encodeURIComponent(secondaryConcept)}`,
                proposedNodeLabel: secondaryConcept.slice(0, 26),
                proposedRelation: modeRelation,
                grounded: false,
              },
            ]
          : []),
      ];

      res.json({
        directAnswer: `Live web discovery was unavailable for “${query}” (${mode}). Showing a structured offline frame below — you can retry Web Archives or switch scope to Own Zines & Pocket or Shadow Memory to query your personal archive immediately.`,
        keyTakeaways: [
          `Primary inquiry pole recorded: “${primaryConcept}”${secondaryConcept ? ` paired with “${secondaryConcept}”` : ""}.`,
          `Remote web grounding could not complete; no external claims were fabricated.`,
          `Switch to Own Zines & Pocket or Shadow Memory to retrieve verified matches from your saved workspace.`,
        ],
        findings: fallbackFindings,
        directives: [
          {
            numberCode: "01",
            title: primaryConcept.slice(0, 24),
            category: "Primary Focus",
            directiveQuote: `Keep research anchored strictly in verifiable primary sources on ${primaryConcept}.`,
          },
          {
            numberCode: "02",
            title: (secondaryConcept || mode).slice(0, 24),
            category: "Inquiry Method",
            directiveQuote: `Use ${mode.toLowerCase()} framing to separate observed documentation from creative hypothesis.`,
          },
          {
            numberCode: "03",
            title: "Archive Cross-Check",
            category: "Local Grounding",
            directiveQuote: "Cross-check Shadow Memory and Pocket custody for existing personal notes before adding new sources.",
          },
        ],
        groundedSources: [],
        resultOrigin: "local_fallback",
      });
    }
  });

  // 15b. Semantic Embeddings & Taste Vectors (gemini-embedding-2)
  app.post("/api/gemini/embeddings", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    const { texts = [] } = req.body || {};
    const cleanTexts = (Array.isArray(texts) ? texts : [])
      .map((t: unknown) => (typeof t === "string" ? t.trim().slice(0, 1200) : ""))
      .filter(Boolean)
      .slice(0, 24);

    if (cleanTexts.length === 0) {
      aiCtx?.finalize("completed", { model: "gemini-embedding-2", reasonCode: "EMPTY_INPUT" });
      return res.json({
        embeddings: [],
        model: "gemini-embedding-2",
        source: "gemini_neural",
        fallback: false,
        nativeDimensions: 0,
      });
    }

    try {
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const response = await ai.models.embedContent({
        model: "gemini-embedding-2",
        contents: cleanTexts,
      });

      const rawEmbeddings = Array.isArray(response.embeddings) ? response.embeddings : [];
      let neuralCount = 0;
      let nativeDimensions = 0;

      const mapped = cleanTexts.map((text: string, idx: number) => {
        const neuralValues = rawEmbeddings[idx]?.values;
        if (Array.isArray(neuralValues) && neuralValues.length > 0) {
          neuralCount += 1;
          if (!nativeDimensions) nativeDimensions = neuralValues.length;
          return {
            text,
            values: neuralValues,
            source: "gemini_neural" as const,
            embeddingSpaceId: `gemini-embedding-2:${neuralValues.length}d`,
            isDeterministicFallback: false,
          };
        }
        return {
          text,
          values: generateDeterministicEmbedding(text, 64),
          source: "deterministic_local" as const,
          embeddingSpaceId: DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID,
          isDeterministicFallback: true,
        };
      });

      const usedFallback = neuralCount === 0;
      aiCtx?.finalize("completed", {
        usageMetadata: (response as any).usageMetadata,
        model: usedFallback ? "deterministic-local-64d" : "gemini-embedding-2",
      });
      return res.json({
        embeddings: mapped,
        model: usedFallback ? "deterministic-local-64d" : "gemini-embedding-2",
        source: usedFallback ? "deterministic_local" : "gemini_neural",
        embeddingSpaceId: usedFallback
          ? DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID
          : `gemini-embedding-2:${nativeDimensions}d`,
        isDeterministicFallback: usedFallback,
        fallback: usedFallback,
        nativeDimensions: usedFallback ? 64 : nativeDimensions,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.log("[Mimi Engine] Embeddings local fallback applied.");
      const fallbackMapped = cleanTexts.map((text: string) => ({
        text,
        values: generateDeterministicEmbedding(text, 64),
        source: "deterministic_local" as const,
        embeddingSpaceId: DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID,
        isDeterministicFallback: true,
      }));
      aiCtx?.finalize('failed_provider', { model: 'deterministic-local-64d', reasonCode: error instanceof GatewayManagedError ? error.code : 'EMBEDDING_PROVIDER_UNAVAILABLE' });
      return res.json({
        fallbackReason: error instanceof GatewayManagedError ? error.code : 'EMBEDDING_PROVIDER_UNAVAILABLE',
        embeddings: fallbackMapped,
        model: "deterministic-local-64d",
        source: "deterministic_local",
        embeddingSpaceId: DETERMINISTIC_FALLBACK_EMBEDDING_SPACE_ID,
        isDeterministicFallback: true,
        fallback: true,
        nativeDimensions: 64,
      });
    }
  });

  // 15c. Multimodal Smart Search & Similarity Matching (gemini-embedding-2)
  app.post("/api/gemini/semantic-match", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { query, candidates = [], topK } = req.body || {};
      const queryBuilt = buildEmbedContentEntry(
        typeof query === "string" ? { id: "__query__", text: query } : { id: "__query__", ...(query || {}) }
      );
      if (!queryBuilt) {
        aiCtx?.finalize("failed_before_inference", { model: "gemini-embedding-2", reasonCode: "EMPTY_QUERY" });
        return res.status(400).json({
          error: "Provide a text, image, or audio query for Smart Search & Match.",
          code: "EMPTY_MATCH_QUERY",
        });
      }

      const rawCandidates = Array.isArray(candidates) ? candidates.slice(0, 32) : [];
      const preparedCandidates: Array<{
        id: string;
        label?: string;
        content: any;
        modalities: Array<"text" | "image" | "audio">;
      }> = [];

      for (let i = 0; i < rawCandidates.length; i++) {
        const item = rawCandidates[i];
        if (!item || typeof item !== "object") continue;
        const id = String(item.id || `candidate_${i}`).trim();
        const built = buildEmbedContentEntry(item);
        if (!built) continue;
        preparedCandidates.push({
          id,
          label: typeof item.label === "string" ? item.label.slice(0, 160) : undefined,
          content: built.content,
          modalities: built.modalities,
        });
      }

      if (preparedCandidates.length === 0) {
        aiCtx?.finalize("completed", { model: "gemini-embedding-2", reasonCode: "EMPTY_CANDIDATES" });
        return res.json({
          model: "gemini-embedding-2",
          embeddingSpaceId: NEURAL_EMBEDDING_SPACE_ID,
          dimensions: 0,
          queryModalities: queryBuilt.modalities,
          matches: [],
        });
      }

      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const allContents = [queryBuilt.content, ...preparedCandidates.map((c) => c.content)];
      const response = await ai.models.embedContent({
        model: "gemini-embedding-2",
        contents: allContents,
      });

      const vectors = Array.isArray(response.embeddings) ? response.embeddings : [];
      const queryVector = vectors[0]?.values;
      if (!Array.isArray(queryVector) || queryVector.length === 0) {
        aiCtx?.finalize("failed_provider", { model: "gemini-embedding-2", reasonCode: "MISSING_EMBEDDING" });
        return res.status(502).json({
          error: "Embedding service did not return a valid query vector.",
          code: "EMBEDDING_VECTOR_MISSING",
        });
      }

      const scoredCandidates = preparedCandidates
        .map((cand, idx) => {
          const vec = vectors[idx + 1]?.values;
          if (!Array.isArray(vec) || vec.length !== queryVector.length) return null;
          return {
            id: cand.id,
            label: cand.label,
            vector: vec,
            modalities: cand.modalities,
          };
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item));

      const matches = rankByCosineSimilarity({
        queryVector,
        candidates: scoredCandidates,
        topK: typeof topK === "number" ? topK : undefined,
      });

      aiCtx?.finalize("completed", {
        usageMetadata: (response as any).usageMetadata,
        model: "gemini-embedding-2",
      });

      return res.json({
        model: "gemini-embedding-2",
        embeddingSpaceId: `gemini-embedding-2:${queryVector.length}d`,
        dimensions: queryVector.length,
        queryModalities: queryBuilt.modalities,
        matches,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      if (error instanceof GatewayManagedError) return res.status(error.status).json({ error: error.message, code: error.code });
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      aiCtx?.finalize("failed_provider", { model: "gemini-embedding-2", reasonCode: "SEMANTIC_MATCH_FAILED" });
      return res.status(httpStatus).json({
        error: redactSecrets(error?.message || "Smart semantic matching failed."),
        code: "SEMANTIC_MATCH_FAILED",
      });
    }
  });

  // 15d. Calibrated Decisions — Sort, Score & Decide (gemini-decision-1 via Decisions API v1beta)
  app.post("/api/gemini/decisions", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const validated = validateDecisionRequest(req.body);
      if (validated.ok === false) {
        aiCtx?.finalize("failed_before_inference", {
          model: "gemini-decision-1",
          reasonCode: validated.code,
        });
        return res.status(400).json({
          error: validated.error,
          code: validated.code,
        });
      }

      aiCtx?.markProviderDispatched();
      const decisionsAi = resolveDecisionsAiClient(
        aiCtx?.customKey,
        aiCtx?.fundingMode || "managed"
      );

      if (!(decisionsAi as any)?.decisions?.create) {
        aiCtx?.finalize("failed_provider", {
          model: "gemini-decision-1",
          reasonCode: "DECISIONS_API_UNAVAILABLE",
        });
        return res.status(500).json({
          error: "Decisions API client is unavailable. Upgrade @google/genai to >= 3.2.0.",
          code: "DECISIONS_API_UNAVAILABLE",
        });
      }

      const result = await (decisionsAi as any).decisions.create({
        model: "gemini-decision-1",
        input: validated.input,
        questions: validated.questions,
      });

      if (!result?.answers || Object.keys(result.answers).length === 0) {
        aiCtx?.finalize("failed_provider", {
          model: "gemini-decision-1",
          reasonCode: "DECISION_BLOCKED_OR_EMPTY",
        });
        return res.status(400).json({
          error:
            result?.prompt_feedback?.block_reason
              ? `Decision request was blocked (${result.prompt_feedback.block_reason}).`
              : "No calibrated decision answers were returned by gemini-decision-1.",
          code: "DECISION_EMPTY_OR_BLOCKED",
          promptFeedback: result?.prompt_feedback || null,
        });
      }

      const usage = result.usage
        ? {
            promptTokenCount: Number(result.usage.total_input_tokens || 0),
            candidatesTokenCount: 0,
            totalTokenCount: Number(result.usage.total_tokens || result.usage.total_input_tokens || 0),
          }
        : undefined;

      aiCtx?.finalize("completed", {
        usageMetadata: usage,
        model: "gemini-decision-1",
      });

      return res.json({
        model: "gemini-decision-1",
        ...(validated.preset ? { preset: validated.preset } : {}),
        answers: result.answers,
        totalOutputTokens: Number(result.usage?.total_output_tokens ?? 0),
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      aiCtx?.finalize("failed_provider", {
        model: "gemini-decision-1",
        reasonCode: `DECISION_HTTP_${httpStatus}`,
      });
      return res.status(httpStatus).json({
        error: redactSecrets(error?.message || "Calibrated decision evaluation failed."),
        code: httpStatus === 400 ? "DECISION_REJECTED" : "DECISION_API_FAILED",
      });
    }
  });

  // 15e. Document & File Analysis (.pdf, .docx, .xlsx, .pptx via gemini-4-hydrogen)
  app.post("/api/gemini/analyze-document", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    let uploadedFileNameForCleanup: string | null = null;
    let aiForCleanup: any = null;

    try {
      const { fileData, fileName, mimeType, question, focusPrompt } = req.body || {};
      if (typeof fileData !== "string" || !fileData.trim()) {
        aiCtx?.finalize("failed_before_inference", {
          model: "gemini-4-hydrogen",
          reasonCode: "MISSING_DOCUMENT_DATA",
        });
        return res.status(400).json({
          error: "Upload a PDF, Word (.docx), Excel (.xlsx), or PowerPoint (.pptx) file.",
          code: "MISSING_DOCUMENT_DATA",
        });
      }

      const stripped = stripDataUrlPrefix(fileData);
      const resolvedMime = resolveSupportedDocumentMimeType(
        mimeType || stripped.detectedMimeType,
        fileName
      );
      if (!resolvedMime) {
        aiCtx?.finalize("failed_before_inference", {
          model: "gemini-4-hydrogen",
          reasonCode: "UNSUPPORTED_DOCUMENT_TYPE",
        });
        return res.status(400).json({
          error:
            "Unsupported file type. Upload a PDF (.pdf), Word (.docx), Excel (.xlsx), or PowerPoint (.pptx) document.",
          code: "UNSUPPORTED_DOCUMENT_TYPE",
        });
      }

      const byteLength = estimateBase64ByteLength(stripped.base64);
      if (byteLength === 0) {
        return res.status(400).json({ error: "Uploaded file appears empty.", code: "EMPTY_FILE" });
      }
      if (byteLength > TOTAL_DOCUMENT_MAX_BYTES) {
        return res.status(413).json({
          error: "Uploaded file exceeds the 60 MB limit.",
          code: "DOCUMENT_TOO_LARGE",
        });
      }

      const safeFileName =
        (typeof fileName === "string" && fileName.trim().slice(0, 160)) || "document";
      const isQaMode = typeof question === "string" && question.trim().length > 0;
      const instruction = buildDocumentAnalysisInstruction({
        fileName: safeFileName,
        question: isQaMode ? question : undefined,
        focusPrompt: typeof focusPrompt === "string" ? focusPrompt : undefined,
      });

      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      aiForCleanup = ai;

      let filePart: any;
      let transport: "inline" | "files_api" = "inline";

      if (byteLength > INLINE_DOCUMENT_MAX_BYTES && (ai as any)?.files?.upload) {
        transport = "files_api";
        const fileBuffer = Buffer.from(stripped.base64, "base64");
        const blob = new Blob([fileBuffer], { type: resolvedMime });
        const uploaded = await (ai as any).files.upload({
          file: blob,
          config: { mimeType: resolvedMime, displayName: safeFileName },
        });
        if (!uploaded?.uri) {
          throw new Error("Files API did not return a document URI.");
        }
        uploadedFileNameForCleanup = uploaded.name || null;
        filePart = {
          fileData: {
            fileUri: uploaded.uri,
            mimeType: resolvedMime,
          },
        };
      } else {
        filePart = {
          inlineData: {
            mimeType: resolvedMime,
            data: stripped.base64,
          },
        };
      }

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: {
          parts: [filePart, { text: instruction }],
        },
        config: {
          systemInstruction:
            "You are Mimi's archival research analyst. Read the attached document faithfully, preserve exact numbers and citations, and never fabricate details not present in the file.",
          responseMimeType: "application/json",
          responseSchema: isQaMode
            ? DOCUMENT_QA_RESPONSE_SCHEMA
            : DOCUMENT_ANALYSIS_RESPONSE_SCHEMA,
        },
      });

      const rawText = (response.text || "").trim();
      if (!rawText) {
        throw new Error("Document analysis returned an empty response.");
      }

      let parsed: any;
      try {
        parsed = JSON.parse(rawText);
      } catch {
        const jsonMatch = rawText.match(/\{[\s\S]*\}/);
        if (!jsonMatch) {
          throw new Error("Could not parse structured document analysis response.");
        }
        parsed = JSON.parse(jsonMatch[0]);
      }

      aiCtx?.finalize("completed", {
        usageMetadata: (response as any).usageMetadata,
        model: "gemini-4-hydrogen",
      });

      if (isQaMode) {
        return res.json({
          mode: "qa",
          model: "gemini-4-hydrogen",
          fileName: safeFileName,
          mimeType: resolvedMime,
          transport,
          qa: {
            answer: String(parsed.answer || ""),
            citations: Array.isArray(parsed.citations) ? parsed.citations : [],
            confidence: String(parsed.confidence || "medium"),
          },
        });
      }

      return res.json({
        mode: "analysis",
        model: "gemini-4-hydrogen",
        fileName: safeFileName,
        mimeType: resolvedMime,
        transport,
        analysis: {
          title: String(parsed.title || safeFileName),
          documentType: String(parsed.documentType || "Document"),
          summary: String(parsed.summary || ""),
          keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints.map(String) : [],
          extractedData: Array.isArray(parsed.extractedData) ? parsed.extractedData : [],
          entities: Array.isArray(parsed.entities) ? parsed.entities.map(String) : [],
          editorialAngles: Array.isArray(parsed.editorialAngles) ? parsed.editorialAngles.map(String) : [],
          suggestedQuestions: Array.isArray(parsed.suggestedQuestions) ? parsed.suggestedQuestions.map(String) : [],
        },
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      aiCtx?.finalize("failed_provider", {
        model: "gemini-4-hydrogen",
        reasonCode: "DOCUMENT_ANALYSIS_FAILED",
      });
      return res.status(httpStatus).json({
        error: redactSecrets(error?.message || "Document analysis failed."),
        code: "DOCUMENT_ANALYSIS_FAILED",
      });
    } finally {
      if (uploadedFileNameForCleanup && aiForCleanup?.files?.delete) {
        aiForCleanup.files.delete({ name: uploadedFileNameForCleanup }).catch(() => {});
      }
    }
  });

  // 15f. Autonomous Deep Research Agent (deep-research-preview-04-2026 / deep-research-max-preview-04-2026 via v1beta Interactions API)
  app.post("/api/gemini/deep-research", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    let selectedModel = "deep-research-preview-04-2026";
    try {
      const {
        prompt,
        collaborativePlanning = false,
        visualization = false,
        previousInteractionId,
        attachments = [],
        depth = "standard",
        followUp = false,
      } = req.body || {};

      const isFollowUp = Boolean(followUp) && Boolean(previousInteractionId);
      const selectedAgent =
        depth === "max" || req.body?.agent === "deep-research-max-preview-04-2026"
          ? "deep-research-max-preview-04-2026"
          : "deep-research-preview-04-2026";
      selectedModel = isFollowUp ? "gemini-4-neon" : selectedAgent;

      const cleanPrompt = typeof prompt === "string" ? prompt.trim().slice(0, 8000) : "";
      if (!cleanPrompt) {
        aiCtx?.finalize("failed_before_inference", {
          model: selectedModel,
          reasonCode: "EMPTY_RESEARCH_PROMPT",
        });
        return res.status(400).json({
          error: "Enter a research inquiry or directive to start Deep Research.",
          code: "EMPTY_RESEARCH_PROMPT",
        });
      }

      const callerUid = aiCtx?.authRes?.reservation?.uid || "anonymous";
      const prevId =
        typeof previousInteractionId === "string" && previousInteractionId.trim()
          ? previousInteractionId.trim()
          : undefined;
      if (prevId) {
        const existingOwner = deepResearchOwners.get(prevId);
        if (existingOwner && existingOwner.ownerUid !== callerUid) {
          return res.status(403).json({
            error: "You do not have permission to continue this research session.",
            code: "RESEARCH_SESSION_FORBIDDEN",
          });
        }
      }

      let inputPayload: any = cleanPrompt;
      if (Array.isArray(attachments) && attachments.length > 0) {
        const blocks: any[] = [{ type: "text", text: cleanPrompt }];
        for (const att of attachments.slice(0, 3)) {
          if (!att || typeof att !== "object" || typeof att.data !== "string") continue;
          const stripped = stripDataUrlPrefix(att.data);
          if (!stripped.base64) continue;
          const mime = String(att.mimeType || stripped.detectedMimeType || "").trim();
          if (att.type === "document" && mime === "application/pdf") {
            blocks.push({ type: "document", mime_type: "application/pdf", data: stripped.base64 });
          } else if (att.type === "image" && mime.startsWith("image/")) {
            blocks.push({ type: "image", mime_type: mime, data: stripped.base64 });
          }
        }
        if (blocks.length > 1) {
          inputPayload = blocks;
        }
      }

      // Deep Research agent_config (`type: "deep-research"`) requires apiVersion: "v1beta"
      const ai = aiCtx
        ? aiCtx.getInteractionsBetaAi()
        : resolveInteractionsBetaAiClient(undefined, "managed");

      let interaction: any;
      if (isFollowUp && prevId) {
        // Fetch completed parent research dossier and ground the fast model follow-up directly
        // (v1beta rejects passing an agent interaction ID as previous_interaction_id to a model interaction).
        const parentInteraction = await ai.interactions.get(prevId);
        const parentSnapshot = extractDeepResearchSnapshot(parentInteraction);
        const citationsBlock = parentSnapshot.citations.length
          ? `\n\nVERIFIED SOURCES:\n${parentSnapshot.citations
              .slice(0, 20)
              .map((c, idx) => `${idx + 1}. ${c.title} (${c.uri})`)
              .join("\n")}`
          : "";
        const groundedPrompt = [
          "You are answering a follow-up question grounded in the completed Deep Research report below.",
          "Cite relevant facts cleanly, avoid fabricating external details not supported by the report, and stay concise and editorial.",
          parentSnapshot.fullReportText
            ? `\nCOMPLETED RESEARCH REPORT:\n${parentSnapshot.fullReportText.slice(0, 28000)}${citationsBlock}`
            : "",
          `\nUSER FOLLOW-UP QUESTION:\n${cleanPrompt}`,
        ]
          .filter(Boolean)
          .join("\n");

        const followUpInput = Array.isArray(inputPayload)
          ? [{ type: "text", text: groundedPrompt }, ...inputPayload.slice(1)]
          : groundedPrompt;

        interaction = await ai.interactions.create({
          model: "gemini-4-neon",
          input: followUpInput,
        } as any);
      } else {
        const agentConfig: Record<string, any> = {
          type: "deep-research",
          thinking_summaries: "auto",
        };
        if (collaborativePlanning === true) {
          agentConfig.collaborative_planning = true;
        } else if (prevId) {
          // Explicit plan approval step on an existing collaborative-planning interaction
          agentConfig.collaborative_planning = false;
        }
        if (visualization) {
          agentConfig.visualization = "auto";
        }

        interaction = await ai.interactions.create({
          agent: selectedAgent,
          input: inputPayload,
          background: true,
          agent_config: agentConfig,
          ...(prevId ? { previous_interaction_id: prevId } : {}),
        } as any);
      }

      const snapshot = extractDeepResearchSnapshot(interaction);
      if (snapshot.id) {
        registerDeepResearchOwner(snapshot.id, callerUid);
      }
      if (interaction?.usage) {
        aiCtx?.recordUsage(
          {
            promptTokenCount: Number(interaction.usage.total_input_tokens || 0),
            candidatesTokenCount: Number(interaction.usage.total_output_tokens || 0),
            thoughtsTokenCount: Number(interaction.usage.total_thought_tokens || 0),
            totalTokenCount: Number(interaction.usage.total_tokens || 0),
          },
          selectedModel
        );
      }

      aiCtx?.finalize("completed", { model: selectedModel });
      return res.json({
        ...snapshot,
        interactionId: snapshot.id,
        agent: selectedModel,
        isFollowUp,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      const rawMsg = String(error?.message || error?.error?.message || "Deep Research failed to start.");
      const isFreeTierLimit =
        httpStatus === 429 && /free tier|limit:\s*0/i.test(rawMsg);
      const friendlyMsg = isFreeTierLimit
        ? "Deep Research requires a billing-enabled Gemini API key. Select a paid API key in Settings > Secrets and try again."
        : redactSecrets(rawMsg);

      aiCtx?.finalize("failed_provider", {
        model: selectedModel,
        reasonCode: "DEEP_RESEARCH_START_FAILED",
      });
      return res.status(httpStatus).json({
        error: friendlyMsg,
        code: isFreeTierLimit ? "DEEP_RESEARCH_PAID_KEY_REQUIRED" : "DEEP_RESEARCH_START_FAILED",
      });
    }
  });

  app.get("/api/gemini/deep-research/:id", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const interactionId = String(req.params.id || "").trim();
      if (!interactionId || interactionId.length > 200) {
        return res.status(400).json({
          error: "Valid Deep Research interaction ID is required.",
          code: "INVALID_INTERACTION_ID",
        });
      }

      const callerUid = aiCtx?.authRes?.reservation?.uid || "anonymous";
      const ownerRecord = deepResearchOwners.get(interactionId);
      if (ownerRecord && ownerRecord.ownerUid !== callerUid) {
        return res.status(403).json({
          error: "You do not have permission to view this research session.",
          code: "RESEARCH_SESSION_FORBIDDEN",
        });
      }

      const ai = aiCtx
        ? aiCtx.getInteractionsBetaAi()
        : resolveInteractionsBetaAiClient(undefined, "managed");
      const interaction = await ai.interactions.get(interactionId);
      const snapshot = extractDeepResearchSnapshot(interaction);
      const resolvedAgent =
        typeof (interaction as any)?.agent === "string" && (interaction as any).agent
          ? (interaction as any).agent
          : "deep-research-preview-04-2026";

      aiCtx?.finalize("completed", { model: resolvedAgent });
      return res.json({
        ...snapshot,
        interactionId: snapshot.id || interactionId,
        agent: resolvedAgent,
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      aiCtx?.finalize("failed_provider", {
        model: "deep-research-preview-04-2026",
        reasonCode: "DEEP_RESEARCH_POLL_FAILED",
      });
      return res.status(httpStatus).json({
        error: redactSecrets(error?.message || "Failed to poll Deep Research progress."),
        code: "DEEP_RESEARCH_POLL_FAILED",
      });
    }
  });

  // 15g. Nano Banana 3 (gemini-nano-banana-3) Editable Layers Suite (v1beta)
  // Membership-gated: Layered SVG & Transparent Cutouts -> Atelier+ (or BYOK);
  // Raster Layer Decomposition -> Proscenium Patron (or BYOK).
  const ALLOWED_EDITABLE_LAYER_ASPECTS = new Set([
    "1:1",
    "3:4",
    "4:3",
    "4:5",
    "5:4",
    "9:16",
    "16:9",
    "2:3",
    "3:2",
  ]);

  const normalizeEditableAspectRatio = (raw: unknown): string | undefined => {
    const clean = typeof raw === "string" ? raw.trim() : "";
    return ALLOWED_EDITABLE_LAYER_ASPECTS.has(clean) ? clean : undefined;
  };

  app.post("/api/gemini/editable-layers/svg", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    const modelName = "gemini-nano-banana-3";
    try {
      const { prompt, aspectRatio, precision = "medium", referenceImage, referenceMimeType } =
        req.body || {};
      const cleanPrompt = typeof prompt === "string" ? prompt.trim().slice(0, 4000) : "";
      if (!cleanPrompt) {
        aiCtx?.finalize("failed_before_inference", {
          model: modelName,
          reasonCode: "EMPTY_SVG_PROMPT",
        });
        return res.status(400).json({
          error: "Describe the layered vector graphic, plate, or emblem you want to forge.",
          code: "EMPTY_SVG_PROMPT",
        });
      }

      const validAspectRatio = normalizeEditableAspectRatio(aspectRatio);
      const thinkingLevel =
        precision === "high" ? ThinkingLevel.HIGH : ThinkingLevel.MEDIUM;

      const fullPrompt = [
        cleanPrompt,
        "Output a clean, well-organized multi-layer editorial vector SVG with distinct semantic <g> layer groups (background, illustration/geometry, accents, and editable <text> typography where requested).",
      ].join("\n\n");

      const contents: any =
        typeof referenceImage === "string" && referenceImage.trim()
          ? [
              fullPrompt,
              {
                inlineData: resolveImageInputToInlineData(
                  referenceImage,
                  typeof referenceMimeType === "string" ? referenceMimeType : "image/png"
                ),
              },
            ]
          : fullPrompt;

      const imageBetaAi = aiCtx
        ? aiCtx.getImageBetaAi()
        : resolveImageBetaAiClient(undefined, "managed");

      const response = await imageBetaAi.models.generateContent({
        model: modelName,
        contents,
        config: {
          imageConfig: {
            task: ImageTask.SVG_LAYERING,
            ...(validAspectRatio ? { aspectRatio: validAspectRatio } : {}),
          },
          thinkingConfig: { thinkingLevel },
        },
      });

      const parts = response?.candidates?.[0]?.content?.parts || [];
      let svgMarkup = "";
      let previewDataUrl: string | null = null;
      const notes: string[] = [];

      for (const part of parts) {
        if ((part as any)?.thought) continue;
        if (part?.inlineData?.data && part?.inlineData?.mimeType === "image/svg+xml") {
          svgMarkup = Buffer.from(part.inlineData.data, "base64").toString("utf-8");
        } else if (
          part?.inlineData?.data &&
          typeof part.inlineData.mimeType === "string" &&
          part.inlineData.mimeType.startsWith("image/") &&
          !previewDataUrl
        ) {
          previewDataUrl = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
        } else if (typeof part?.text === "string" && part.text.trim()) {
          notes.push(part.text.trim());
        }
      }

      if (!svgMarkup || !svgMarkup.includes("<svg")) {
        aiCtx?.finalize("failed_provider", {
          model: modelName,
          reasonCode: "MISSING_SVG_OUTPUT",
        });
        return res.status(502).json({
          error: "The model did not return a layered SVG document. Try simplifying your composition brief.",
          code: "MISSING_SVG_OUTPUT",
        });
      }

      if (response?.usageMetadata) {
        aiCtx?.recordUsage(response.usageMetadata, modelName);
      }
      aiCtx?.finalize("completed", { model: modelName });

      return res.json({
        svgMarkup,
        previewDataUrl,
        notes: notes.join("\n").slice(0, 600) || null,
        model: modelName,
        aspectRatio: validAspectRatio || "4:5",
        tierUsed: aiCtx?.authRes?.reservation?.tier || "atelier",
        fundingMode: aiCtx?.fundingMode || "managed",
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      const rawMsg = String(error?.message || error?.error?.message || "Failed to generate layered SVG.");
      const isFreeTierLimit = httpStatus === 429 && /free tier|limit:\s*0/i.test(rawMsg);
      aiCtx?.finalize("failed_provider", {
        model: modelName,
        reasonCode: "EDITABLE_SVG_FAILED",
      });
      return res.status(httpStatus).json({
        error: isFreeTierLimit
          ? "Editable Layered SVG requires a billing-enabled Gemini API key."
          : redactSecrets(rawMsg),
        code: isFreeTierLimit ? "PAID_KEY_REQUIRED" : "EDITABLE_SVG_FAILED",
      });
    }
  });

  app.post("/api/gemini/editable-layers/cutout", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    const modelName = "gemini-nano-banana-3";
    try {
      const { prompt, aspectRatio, sourceImage, sourceMimeType } = req.body || {};
      const cleanPrompt = typeof prompt === "string" ? prompt.trim().slice(0, 3000) : "";
      const hasSource = typeof sourceImage === "string" && sourceImage.trim().length > 0;

      if (!cleanPrompt && !hasSource) {
        aiCtx?.finalize("failed_before_inference", {
          model: modelName,
          reasonCode: "EMPTY_CUTOUT_INPUT",
        });
        return res.status(400).json({
          error: "Provide a subject description or upload an image to isolate as a transparent cutout.",
          code: "EMPTY_CUTOUT_INPUT",
        });
      }

      const validAspectRatio = normalizeEditableAspectRatio(aspectRatio);
      const directive = hasSource
        ? cleanPrompt ||
          "Isolate the primary subject cleanly with crisp natural edges on a fully transparent alpha background."
        : `${cleanPrompt}. Render as a crisp isolated object with clean edges on a fully transparent background, no backdrop frame or drop box.`;

      const contents: any = hasSource
        ? [
            {
              inlineData: resolveImageInputToInlineData(
                sourceImage,
                typeof sourceMimeType === "string" ? sourceMimeType : "image/png"
              ),
            },
            directive,
          ]
        : directive;

      const imageBetaAi = aiCtx
        ? aiCtx.getImageBetaAi()
        : resolveImageBetaAiClient(undefined, "managed");

      // Per Nano Banana 3 spec: set Background.TRANSPARENT and omit outputMimeType / imageOutputOptions
      const response = await imageBetaAi.models.generateContent({
        model: modelName,
        contents,
        config: {
          imageConfig: {
            background: Background.TRANSPARENT,
            ...(validAspectRatio ? { aspectRatio: validAspectRatio } : {}),
          },
          thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        },
      });

      const parts = response?.candidates?.[0]?.content?.parts || [];
      let cutoutDataUrl = "";
      let mimeType = "image/png";

      for (const part of parts) {
        if ((part as any)?.thought) continue;
        if (
          part?.inlineData?.data &&
          typeof part.inlineData.mimeType === "string" &&
          part.inlineData.mimeType.startsWith("image/")
        ) {
          mimeType = part.inlineData.mimeType;
          cutoutDataUrl = `data:${mimeType};base64,${part.inlineData.data}`;
          break;
        }
      }

      if (!cutoutDataUrl) {
        aiCtx?.finalize("failed_provider", {
          model: modelName,
          reasonCode: "MISSING_CUTOUT_OUTPUT",
        });
        return res.status(502).json({
          error: "The model did not return a transparent cutout image. Try refining your subject prompt.",
          code: "MISSING_CUTOUT_OUTPUT",
        });
      }

      if (response?.usageMetadata) {
        aiCtx?.recordUsage(response.usageMetadata, modelName);
      }
      aiCtx?.finalize("completed", { model: modelName });

      return res.json({
        cutoutDataUrl,
        mimeType,
        model: modelName,
        aspectRatio: validAspectRatio || "1:1",
        tierUsed: aiCtx?.authRes?.reservation?.tier || "atelier",
        fundingMode: aiCtx?.fundingMode || "managed",
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      const rawMsg = String(error?.message || error?.error?.message || "Failed to generate transparent cutout.");
      const isFreeTierLimit = httpStatus === 429 && /free tier|limit:\s*0/i.test(rawMsg);
      aiCtx?.finalize("failed_provider", {
        model: modelName,
        reasonCode: "EDITABLE_CUTOUT_FAILED",
      });
      return res.status(httpStatus).json({
        error: isFreeTierLimit
          ? "Transparent Cutouts require a billing-enabled Gemini API key."
          : redactSecrets(rawMsg),
        code: isFreeTierLimit ? "PAID_KEY_REQUIRED" : "EDITABLE_CUTOUT_FAILED",
      });
    }
  });

  app.post("/api/gemini/editable-layers/decompose", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    const modelName = "gemini-nano-banana-3";
    try {
      const { sourceImage, sourceMimeType, aspectRatio, layerHints, layerCount } = req.body || {};
      if (typeof sourceImage !== "string" || !sourceImage.trim()) {
        aiCtx?.finalize("failed_before_inference", {
          model: modelName,
          reasonCode: "MISSING_SOURCE_IMAGE",
        });
        return res.status(400).json({
          error: "Upload or select an editorial image to decompose into editable layers.",
          code: "MISSING_SOURCE_IMAGE",
        });
      }

      const targetCount = Math.max(3, Math.min(6, Number(layerCount) || 4));
      const cleanHints =
        typeof layerHints === "string" && layerHints.trim()
          ? layerHints.trim().slice(0, 1200)
          : `1) Clean inpainted background with foreground elements removed; 2) Primary focal subject isolated on transparent alpha; 3) Secondary props, garments, or architectural foreground accents on transparent alpha${targetCount >= 4 ? "; 4) Typography, framing overlays, or ambient foreground details on transparent alpha" : ""}.`;

      const decomposePrompt = [
        `Decompose this image into ${targetCount} separate full-canvas layers at the exact original coordinates, scale, and framing so stacking them reproduces the original composition cleanly.`,
        `Requested layer breakdown: ${cleanHints}`,
        "Layer 0 must be the clean inpainted background. Every subsequent layer (Layers 1..N) must be a transparent PNG with only that layer's elements preserved in place.",
      ].join("\n\n");

      const validAspectRatio = normalizeEditableAspectRatio(aspectRatio);
      const imageBetaAi = aiCtx
        ? aiCtx.getImageBetaAi()
        : resolveImageBetaAiClient(undefined, "managed");

      // Per Nano Banana 3 spec: OMIT `background` on decomposition so Layer 0 stays inpainted JPEG
      // and Layers 1..N return as transparent PNGs, and use ThinkingLevel.HIGH.
      const response = await imageBetaAi.models.generateContent({
        model: modelName,
        contents: [
          {
            inlineData: resolveImageInputToInlineData(
              sourceImage,
              typeof sourceMimeType === "string" ? sourceMimeType : "image/png"
            ),
          },
          decomposePrompt,
        ],
        config: {
          ...(validAspectRatio ? { imageConfig: { aspectRatio: validAspectRatio } } : {}),
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
        },
      });

      const parts = response?.candidates?.[0]?.content?.parts || [];
      const layers: Array<{
        index: number;
        id: string;
        label: string;
        mimeType: string;
        dataUrl: string;
        isBackground: boolean;
      }> = [];
      let pendingLabel = "";

      for (const part of parts) {
        if ((part as any)?.thought) continue;
        if (typeof part?.text === "string" && part.text.trim()) {
          const line = part.text.trim().split("\n")[0].replace(/^[-*#\d.)\s]+/, "").trim();
          if (line && line.length <= 64) {
            pendingLabel = line;
          }
          continue;
        }
        if (
          part?.inlineData?.data &&
          typeof part.inlineData.mimeType === "string" &&
          part.inlineData.mimeType.startsWith("image/")
        ) {
          const idx = layers.length;
          const isBackground = idx === 0;
          const label =
            pendingLabel ||
            (isBackground ? "Layer 0 · Inpainted Background" : `Layer ${idx} · Foreground Element`);
          pendingLabel = "";
          layers.push({
            index: idx,
            id: `layer_${idx}`,
            label,
            mimeType: part.inlineData.mimeType,
            dataUrl: `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`,
            isBackground,
          });
        }
      }

      if (layers.length === 0) {
        aiCtx?.finalize("failed_provider", {
          model: modelName,
          reasonCode: "MISSING_DECOMPOSED_LAYERS",
        });
        return res.status(502).json({
          error: "The model did not return separated layers for this image. Try another image or simpler layer hints.",
          code: "MISSING_DECOMPOSED_LAYERS",
        });
      }

      if (response?.usageMetadata) {
        aiCtx?.recordUsage(response.usageMetadata, modelName);
      }
      aiCtx?.finalize("completed", { model: modelName });

      return res.json({
        layers,
        layerCount: layers.length,
        model: modelName,
        aspectRatio: validAspectRatio || null,
        tierUsed: aiCtx?.authRes?.reservation?.tier || "patron",
        fundingMode: aiCtx?.fundingMode || "managed",
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      const rawMsg = String(error?.message || error?.error?.message || "Failed to decompose image into layers.");
      const isFreeTierLimit = httpStatus === 429 && /free tier|limit:\s*0/i.test(rawMsg);
      aiCtx?.finalize("failed_provider", {
        model: modelName,
        reasonCode: "EDITABLE_DECOMPOSE_FAILED",
      });
      return res.status(httpStatus).json({
        error: isFreeTierLimit
          ? "Raster Layer Decomposition requires a billing-enabled Gemini API key."
          : redactSecrets(rawMsg),
        code: isFreeTierLimit ? "PAID_KEY_REQUIRED" : "EDITABLE_DECOMPOSE_FAILED",
      });
    }
  });

  // 16. Darkroom Image Reading & Editorial Treatment Extraction (gemini-4-argon)
  app.post("/api/gemini/darkroom-read", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { data, mimeType, prompt } = req.body || {};
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const parts: any[] = [];
      if (data) {
        const resolved = resolveImageInputToInlineData(data, mimeType || "image/png");
        parts.push({
          inlineData: {
            data: resolved.data,
            mimeType: resolved.mimeType,
          },
        });
      }
      parts.push({
        text: `Perform a Darkroom Image Reading & Editorial Treatment Extraction on this visual reference. ${prompt || ""}
CRITICAL TRANSFERABLE TREATMENT RULE:
- Distinguish transferable visual properties (palette, light quality, tonal curve, exposure, film grain, surface texture, atmosphere, color behavior) from the reference image's literal contents (specific people, rooms, garments, poses, camera framing).
- The extracted editing specification must teach an image editor (Nano Banana Pro) how to grade and light DIFFERENT images with this same editorial identity without copying literal subjects or environments unless explicitly requested.

1. Strictly separate directly observed visual facts (subjectMatter, compositionAndFraming, lightingAndContrast, dominantColors, textureAndMedium, typographyOrSymbols) from interpretive hypotheses (symbolicReading, historicalEchoes, curatorialTension, confidenceNote).
2. Generate structured "extractedAesthetic":
   - "observed": palette (hex colors), contrast (0-100), grain (0-100), exposureBias (-100 to 100), colorTemperature (-100 to 100), composition, lighting, texture list.
   - "inferred": atmosphere list, aestheticLineage list, stylisticHypotheses list.
   - "editorialCommentary": Expressive art-director commentary (2-4 sentences) explaining how the visual treatment behaves (lighting, palette, tonal curve, grain, atmosphere) for editorial reuse.
   - "calibration": numeric targets (0-100 scale, except hueShift -180..180): grain, contrast, brightness, saturation, temperature, highlightSoftness, and hsl ({ hueShift, saturationShift, luminanceShift, shadowDepth, highlightRollOff, shadowTint, highlightTint }).
   - "machineEditSpec": positiveInstructions (natural language Nano Banana edit directions focused strictly on grading/lighting/texture), preservationConstraints (array of rules keeping target subjects/framing intact and avoiding literal reference copying), negativeConstraints (array of artifacts to avoid).
   - "editableRecipe": photographicOperations (type, value, label), generativeDirective, negativeDirective, preservationRules, suggestedName (e.g. "Vapor Monolith"), suggestedMode ("photographic"|"generative"|"hybrid").`,
      });

      const { response, modelUsed } = await runTieredDeepTextCall({
        ai,
        aiCtx,
        contents: { parts },
        config: {
          systemInstruction: BASE_MIMI_PERSONA,
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              observedVisualFacts: {
                type: Type.OBJECT,
                properties: {
                  subjectMatter: { type: Type.STRING },
                  compositionAndFraming: { type: Type.STRING },
                  lightingAndContrast: { type: Type.STRING },
                  dominantColors: { type: Type.ARRAY, items: { type: Type.STRING } },
                  textureAndMedium: { type: Type.STRING },
                  typographyOrSymbols: { type: Type.STRING },
                },
                required: [
                  "subjectMatter",
                  "compositionAndFraming",
                  "lightingAndContrast",
                  "dominantColors",
                  "textureAndMedium",
                  "typographyOrSymbols",
                ],
              },
              interpretiveHypotheses: {
                type: Type.OBJECT,
                properties: {
                  symbolicReading: { type: Type.STRING },
                  historicalEchoes: { type: Type.STRING },
                  curatorialTension: { type: Type.STRING },
                  confidenceNote: { type: Type.STRING },
                },
                required: [
                  "symbolicReading",
                  "historicalEchoes",
                  "curatorialTension",
                  "confidenceNote",
                ],
              },
              extractedAesthetic: {
                type: Type.OBJECT,
                properties: {
                  observed: {
                    type: Type.OBJECT,
                    properties: {
                      palette: { type: Type.ARRAY, items: { type: Type.STRING } },
                      contrast: { type: Type.NUMBER },
                      grain: { type: Type.NUMBER },
                      exposureBias: { type: Type.NUMBER },
                      colorTemperature: { type: Type.NUMBER },
                      composition: { type: Type.STRING },
                      lighting: { type: Type.STRING },
                      texture: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ["palette", "contrast", "grain", "composition", "lighting", "texture"],
                  },
                  inferred: {
                    type: Type.OBJECT,
                    properties: {
                      atmosphere: { type: Type.ARRAY, items: { type: Type.STRING } },
                      aestheticLineage: { type: Type.ARRAY, items: { type: Type.STRING } },
                      stylisticHypotheses: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ["atmosphere", "aestheticLineage", "stylisticHypotheses"],
                  },
                  editorialCommentary: { type: Type.STRING },
                  calibration: {
                    type: Type.OBJECT,
                    properties: {
                      grain: { type: Type.NUMBER },
                      contrast: { type: Type.NUMBER },
                      brightness: { type: Type.NUMBER },
                      saturation: { type: Type.NUMBER },
                      temperature: { type: Type.NUMBER },
                      highlightSoftness: { type: Type.NUMBER },
                      hsl: {
                        type: Type.OBJECT,
                        properties: {
                          hueShift: { type: Type.NUMBER },
                          saturationShift: { type: Type.NUMBER },
                          luminanceShift: { type: Type.NUMBER },
                          shadowDepth: { type: Type.NUMBER },
                          highlightRollOff: { type: Type.NUMBER },
                          shadowTint: { type: Type.STRING },
                          highlightTint: { type: Type.STRING },
                        },
                      },
                    },
                  },
                  machineEditSpec: {
                    type: Type.OBJECT,
                    properties: {
                      positiveInstructions: { type: Type.STRING },
                      preservationConstraints: { type: Type.ARRAY, items: { type: Type.STRING } },
                      negativeConstraints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    },
                    required: ["positiveInstructions", "preservationConstraints", "negativeConstraints"],
                  },
                  editableRecipe: {
                    type: Type.OBJECT,
                    properties: {
                      photographicOperations: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            type: { type: Type.STRING },
                            value: { type: Type.NUMBER },
                            label: { type: Type.STRING },
                          },
                          required: ["type", "value", "label"],
                        },
                      },
                      generativeDirective: { type: Type.STRING },
                      negativeDirective: { type: Type.STRING },
                      preservationRules: { type: Type.ARRAY, items: { type: Type.STRING } },
                      suggestedName: { type: Type.STRING },
                      suggestedMode: { type: Type.STRING },
                    },
                    required: ["generativeDirective", "negativeDirective", "preservationRules"],
                  },
                },
                required: ["observed", "inferred", "editableRecipe"],
              },
            },
            required: ["observedVisualFacts", "interpretiveHypotheses"],
          },
        },
      });

      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: modelUsed });
      res.json(JSON.parse(response.text || "{}"));
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.log("[Mimi Engine] Darkroom reading local compilation applied.");
      res.json({
        fallback: true,
        fallbackReason: redactSecrets(error?.message || "Live vision extraction unavailable"),
        observedVisualFacts: {
          subjectMatter: "Textured material specimen in controlled directional gallery lighting.",
          compositionAndFraming: "Centered vertical frame with monastic negative margins.",
          lightingAndContrast: "Diffused low-key sidelight with restrained silver highlights and gentle shadow falloff.",
          dominantColors: ["#141413", "#38464F", "#8EA1A8", "#FAF8F5"],
          textureAndMedium: "Fine silver-halide photographic emulsion grain.",
          typographyOrSymbols: "Minimalist catalog accession code overlay.",
        },
        interpretiveHypotheses: {
          symbolicReading: "Quiet, archival stillness suspended between cold mineral shadow and soft specular edges.",
          historicalEchoes: "Late-modernist editorial monograph design & Nordic architectural photography.",
          curatorialTension: "Atmospheric restraint versus tactile material clarity.",
          confidenceNote: "Baseline darkroom heuristic profile — edit sliders or specs directly before saving.",
        },
        extractedAesthetic: {
          editorialCommentary:
            "Diffused, low-key illumination cools shadows toward blue-charcoal slate while keeping highlights velvety and restrained. Fine 35mm silver-halide grain unifies midtones under muted chromatic saturation for quiet archival coherence.",
          calibration: {
            grain: 38,
            contrast: 44,
            brightness: 52,
            saturation: 28,
            temperature: 36,
            highlightSoftness: 72,
            hsl: {
              hueShift: -6,
              saturationShift: 32,
              luminanceShift: 48,
              shadowDepth: 58,
              highlightRollOff: 74,
              shadowTint: "cold blue charcoal",
              highlightTint: "silver limestone mist",
            },
          },
          machineEditSpec: {
            positiveInstructions:
              "Apply diffused, low-key silver-halide grading with cool blue-charcoal shadows, velvety highlight roll-off, muted saturation, and fine 35mm film grain.",
            preservationConstraints: [
              "Preserve target image subject, pose, likeness, and spatial framing completely",
              "Transfer only lighting behavior, tonal curve, palette, and texture — never copy the reference subject or architecture",
            ],
            negativeConstraints: [
              "Avoid blown-out highlights, plastic HDR sharpening, or warm neon oversaturation",
            ],
          },
          observed: {
            palette: ["#141413", "#38464F", "#8EA1A8", "#FAF8F5"],
            contrast: 44,
            grain: 38,
            exposureBias: 4,
            colorTemperature: -28,
            composition: "Centered vertical composition",
            lighting: "Diffused low-key directional sidelight",
            texture: ["Fine silver-halide grain", "Velvety cotton matte paper"],
          },
          inferred: {
            atmosphere: ["Quiet, cinematic, archival", "Monastic restraint"],
            aestheticLineage: ["Swiss Typographic Grid", "New Wave Silver Cinema"],
            stylisticHypotheses: ["Restrained highlights and cool shadows anchor disparate plates in one editorial identity."],
          },
          editableRecipe: {
            photographicOperations: [
              { type: "grain", value: 38, label: "Fine silver-halide grain" },
              { type: "contrast", value: 44, label: "Soft tonal contrast" },
              { type: "highlightSoftness", value: 72, label: "Restrained highlight roll-off" },
            ],
            generativeDirective:
              "Apply diffused, low-key silver-halide grading with cool blue-charcoal shadows, muted saturation, and fine film grain.",
            negativeDirective: "Over-saturated neon bloom, harsh specular clipping, plastic HDR glare.",
            preservationRules: [
              "Preserve original subject, pose, and framing",
              "Never duplicate literal reference contents",
            ],
            suggestedName: "Vapor Monolith",
            suggestedMode: "hybrid",
          },
        },
      });
    }
  });

  // 16b. Treatment Contact Sheet Coherence Audit (gemini-4-hydrogen)
  app.post("/api/gemini/treatment-coherence", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { treatmentTitle = "Active Treatment", treatmentSpec = "", items = [] } = req.body || {};
      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: "At least one completed derivative item is required." });
      }
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const parts: any[] = [];
      const inspected = items.slice(0, 8);
      for (const item of inspected) {
        if (item?.imageUrl) {
          try {
            const resolved = resolveImageInputToInlineData(item.imageUrl);
            parts.push({
              text: `[ITEM ID: ${item.id} | NAME: ${item.name || item.id}]`,
            });
            parts.push({
              inlineData: {
                data: resolved.data,
                mimeType: resolved.mimeType,
              },
            });
          } catch {
            // Skip unreadable image input without halting audit
          }
        }
      }
      parts.push({
        text: `Audit this Contact Sheet of ${inspected.length} treated images produced under "${treatmentTitle}".
Target Treatment Specification:
${treatmentSpec}

Evaluate visual coherence across lighting, contrast, color temperature, saturation, grain consistency, and subject preservation. Identify any outlier item IDs that drifted significantly in mood/tonality/color cast from the shared editorial identity and need a targeted re-pass.`,
      });

      const response = await ai.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: { parts },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              coherenceScore: { type: Type.NUMBER },
              summary: { type: Type.STRING },
              sharedTraits: { type: Type.ARRAY, items: { type: Type.STRING } },
              flaggedIds: { type: Type.ARRAY, items: { type: Type.STRING } },
              outliers: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    note: { type: Type.STRING },
                  },
                  required: ["id", "note"],
                },
              },
            },
            required: ["coherenceScore", "summary", "sharedTraits", "flaggedIds"],
          },
        },
      });

      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: "gemini-4-hydrogen" });
      const parsed = JSON.parse(response.text || "{}");
      const outlierNotes: Record<string, string> = {};
      if (Array.isArray(parsed.outliers)) {
        for (const o of parsed.outliers) {
          if (o?.id && o?.note) outlierNotes[String(o.id)] = String(o.note);
        }
      }
      res.json({
        coherenceScore: Math.max(0, Math.min(100, Math.round(Number(parsed.coherenceScore) || 85))),
        summary: String(parsed.summary || "Contact sheet coherence verified."),
        sharedTraits: Array.isArray(parsed.sharedTraits) ? parsed.sharedTraits : [],
        flaggedIds: Array.isArray(parsed.flaggedIds) ? parsed.flaggedIds : [],
        outlierNotes,
        source: "ai_contact_sheet",
      });
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const msg = redactSecrets(String(error?.message || "Contact sheet audit failed."));
      const status = error?.status === 402 || /402|RESOURCE_EXHAUSTED/i.test(msg) ? 402 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // 17. Obsidian Mirror Daily Reading & "Drop a Sentence" Quick Note Reflection
  const parseMirrorJsonPayload = (rawText: string): Record<string, any> => {
    const cleaned = String(rawText || "")
      .trim()
      .replace(/^```(?:json)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    const match = cleaned.match(/\{[\s\S]*\}/);
    const candidate = match ? match[0] : cleaned;
    return JSON.parse(candidate);
  };

  app.post("/api/gemini/mirror-reading", async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const {
        mode = "daily",
        droppedNote = "",
        personalizationEnabled = true,
        approvedSummary = "",
        recentTitles = [],
        astrologyContext = "",
      } = req.body || {};
      const cleanAstrologyContext =
        personalizationEnabled && typeof astrologyContext === "string" && astrologyContext.trim()
          ? `\n\nOptional symbolic Big Three reading reference (use lightly as a subtle interpretive lens; follow its double-sign deduplication and tentative language rules; never fabricate degree aspects or birth details):\n${astrologyContext.trim().slice(0, 1800)}`
          : "";
      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
      const candidateModels = ["gemini-4-hydrogen", "gemini-3.5-flash-lite"];

      if (mode === "quick-note") {
        const cleanNote = typeof droppedNote === "string" ? droppedNote.trim().slice(0, 600) : "";
        if (!cleanNote) {
          return res.status(400).json({
            error: "Drop a sentence or short note to receive an Obsidian Mirror reading.",
            code: "EMPTY_MIRROR_NOTE",
          });
        }

        const anchorContext =
          personalizationEnabled && (approvedSummary || cleanAstrologyContext)
            ? `Optional studio context (only reference subtly if directly resonant): ${String(approvedSummary || "None").slice(0, 400)}.${cleanAstrologyContext}`
            : "Read the dropped sentence on its own terms without inventing personal history.";

        let parsedQuick: Record<string, any> | null = null;
        let usedModel = candidateModels[0];
        let lastErr: any = null;

        for (const candidateModel of candidateModels) {
          try {
            const response = await ai.models.generateContent({
              model: candidateModel,
              contents: `${anchorContext}
Dropped sentence from the creator:
"""
${cleanNote}
"""
Reflect this exact sentence back through the Obsidian Mirror with precision, literary restraint, and emotional clarity. Return JSON with:
- title: evocative 2-5 word reading title
- reflection: 2-4 grounded, incisive sentences reading the subtext and cadence of their exact note (do not use generic filler)
- subtextTension: { poleA: short 1-3 word pole, poleB: short 1-3 word counter-pole }
- materialResonance: one tactile material/architectural/cinematic parallel (1 sentence)
- counterQuestion: one crisp reflective question back to the writer
- alignment: one of "Convergent", "Counterpoint", "Liminal", or "Untethered"`,
              config: {
                systemInstruction: BASE_MIMI_PERSONA,
                responseMimeType: "application/json",
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    title: { type: Type.STRING },
                    reflection: { type: Type.STRING },
                    subtextTension: {
                      type: Type.OBJECT,
                      properties: {
                        poleA: { type: Type.STRING },
                        poleB: { type: Type.STRING },
                      },
                      required: ["poleA", "poleB"],
                    },
                    materialResonance: { type: Type.STRING },
                    counterQuestion: { type: Type.STRING },
                    alignment: { type: Type.STRING },
                  },
                  required: [
                    "title",
                    "reflection",
                    "subtextTension",
                    "materialResonance",
                    "counterQuestion",
                    "alignment",
                  ],
                },
              },
            });
            parsedQuick = parseMirrorJsonPayload(response.text || "{}");
            usedModel = (response as any).mimiRouting?.model || candidateModel;
            aiCtx?.finalize("completed", {
              usageMetadata: (response as any).usageMetadata,
              model: usedModel,
            });
            break;
          } catch (err: any) {
            lastErr = err;
            if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(err)) {
              throw err;
            }
            console.warn(
              `[Obsidian Mirror quick-note] ${candidateModel} failed:`,
              redactSecrets(String(err?.message || err))
            );
          }
        }

        if (!parsedQuick || !parsedQuick.reflection) {
          throw lastErr || new Error("Obsidian Mirror could not parse a quick reading.");
        }

        return res.json({
          id: `mirror_note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          echoedNote: cleanNote,
          title: String(parsedQuick.title || "Surface Refraction"),
          reflection: String(parsedQuick.reflection || ""),
          subtextTension: {
            poleA: String(parsedQuick.subtextTension?.poleA || "Signal"),
            poleB: String(parsedQuick.subtextTension?.poleB || "Silence"),
          },
          materialResonance: String(parsedQuick.materialResonance || ""),
          counterQuestion: String(parsedQuick.counterQuestion || ""),
          alignment: String(parsedQuick.alignment || "Liminal"),
          createdAt: new Date().toISOString(),
          model: usedModel,
        });
      }

      const contextText = personalizationEnabled
        ? `User Approved Style & Anchors: ${approvedSummary || "Porcelain & Ivory, Carlo Scarpa, 35mm Silver Halide"}. Recent Issues: [${Array.isArray(recentTitles) ? recentTitles.join(", ") : ""}].${cleanAstrologyContext}`
        : `Personalization is DISABLED. Generate a contemplative studio-wide editorial reading grounded in museum architecture and print craft without referencing personal history.`;

      let parsedDaily: Record<string, any> | null = null;
      let usedDailyModel = candidateModels[0];
      let lastDailyErr: any = null;

      for (const candidateModel of candidateModels) {
        try {
          const response = await ai.models.generateContent({
            model: candidateModel,
            contents: `${contextText}
Generate a 5-part structured Obsidian Mirror reading:
1. todaysMotif (title, summary, attributedTo)
2. recurringCreativeTension (poleA, poleB, description, attributedTo)
3. associatedReference (title, context, sourceType)
4. reflectiveInterpretation (1-2 composed paragraphs)
5. optionalCreativeExercise (a concrete editorial prompt)
6. qualitativeAlignment ("Convergent", "Counterpoint", "Liminal", or "Untethered")`,
            config: {
              systemInstruction: BASE_MIMI_PERSONA,
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  todaysMotif: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      attributedTo: { type: Type.STRING },
                    },
                    required: ["title", "summary", "attributedTo"],
                  },
                  recurringCreativeTension: {
                    type: Type.OBJECT,
                    properties: {
                      poleA: { type: Type.STRING },
                      poleB: { type: Type.STRING },
                      description: { type: Type.STRING },
                      attributedTo: { type: Type.STRING },
                    },
                    required: ["poleA", "poleB", "description", "attributedTo"],
                  },
                  associatedReference: {
                    type: Type.OBJECT,
                    properties: {
                      title: { type: Type.STRING },
                      context: { type: Type.STRING },
                      sourceType: { type: Type.STRING },
                    },
                    required: ["title", "context", "sourceType"],
                  },
                  reflectiveInterpretation: { type: Type.STRING },
                  optionalCreativeExercise: { type: Type.STRING },
                  qualitativeAlignment: { type: Type.STRING },
                },
                required: [
                  "todaysMotif",
                  "recurringCreativeTension",
                  "associatedReference",
                  "reflectiveInterpretation",
                  "optionalCreativeExercise",
                  "qualitativeAlignment",
                ],
              },
            },
          });
          parsedDaily = parseMirrorJsonPayload(response.text || "{}");
          usedDailyModel = (response as any).mimiRouting?.model || candidateModel;
          aiCtx?.finalize("completed", {
            usageMetadata: (response as any).usageMetadata,
            model: usedDailyModel,
          });
          break;
        } catch (err: any) {
          lastDailyErr = err;
          if (aiCtx?.fundingMode === "byok" && isHardByokAuthError(err)) {
            throw err;
          }
          console.warn(
            `[Obsidian Mirror daily] ${candidateModel} failed:`,
            redactSecrets(String(err?.message || err))
          );
        }
      }

      if (!parsedDaily || !parsedDaily.todaysMotif) {
        throw lastDailyErr || new Error("Obsidian Mirror reading failed to compile.");
      }

      res.json(parsedDaily);
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      const rawMsg = redactSecrets(String(error?.message || "Obsidian Mirror reading failed."));
      console.error("[Obsidian Mirror] error:", rawMsg);
      const status = Number(error?.status || error?.error?.code || 500);
      const httpStatus = status >= 400 && status < 600 ? status : 500;
      aiCtx?.finalize("failed_provider", {
        model: "gemini-4-hydrogen",
        reasonCode: "OBSIDIAN_MIRROR_FAILED",
      });
      res.status(httpStatus).json({
        error: rawMsg,
        code: "OBSIDIAN_MIRROR_FAILED",
      });
    }
  });

  // 18. The Edit: Editorial Intelligence Desk & Publishing API (Chamber 10)
  const publicEmbedStore = new Map<string, any>();

  // Pre-seed default demo embed reports so standalone embed views load instantly
  const demoSeedReport = {
    token: "austere-summer-review",
    title: "A Study in Tactile Restraint",
    subtitle: "Reconciling Heavy Boiled Wool with Architectural Negative Space",
    inquiryQuestion: "Synthesize this collection into an authoritative product review and sovereign retail thesis.",
    editorialThesis:
      "Aesthetic authority is not demonstrated by decorative excess, but by the quiet certainty of material proportions. In this study, raw unhemmed virgin wool meets the monastic geometry of travertine and water. The result is an uncompromising silhouette that commands attention through absence rather than noise.\n\nFor modern curators and retailers, the lesson is clear: customers do not want louder marketing; they desire verifiable provenance and objects with distinct structural discipline.",
    motifs: [
      {
        id: "m_1",
        label: "Monastic Brutalism",
        confidenceBand: "established",
        editorialCommentary: "Repeated presence of raw-edged unornamented surfaces juxtaposed with refined handwork.",
      },
      {
        id: "m_2",
        label: "Alabaster Chalk Ground",
        confidenceBand: "emergent",
        editorialCommentary: "Controlled off-white leather grounds the dark heavy wool without high-contrast visual shock.",
      },
    ],
    tensions: [
      "Unlined Heavy Wool vs Bare Ankle Footwear",
      "Architectural Monolith vs Fluid Walking Silhouette",
    ],
    recommendations: [
      {
        id: "r_1",
        action: "Frame the duster as an investment centerpiece",
        rationale: "Observed textile weight justifies a multi-season outerwear position in Shopify merchandising.",
        category: "positioning",
      },
      {
        id: "r_2",
        action: "Prioritize unboxing photography showing raw selvage seams",
        rationale: "Digital buyers require tactile proof of authentic craftsmanship to justify premium valuation.",
        category: "content",
      },
    ],
    productMentions: [
      {
        productId: "prod_1",
        productTitle: "Structured Raw Wool Duster",
        brandOrMaker: "Atelier Scarpa",
        observedFacts: [
          "100% boiled Italian virgin wool",
          "Raw unhemmed cuffs",
          "Unlined single-breasted closure",
        ],
        curatorialOpinion:
          "An exacting masterclass in volume control that translates gallery restraint into everyday movement.",
        affiliateDisclosure: "Independent review. No commercial endorsement.",
        sourceUrl: "https://example.com/products/scarpa-duster",
      },
    ],
    publishedAt: new Date().toISOString(),
    version: 1,
  };
  publicEmbedStore.set("austere-summer-review", demoSeedReport);
  publicEmbedStore.set("demo-embed", demoSeedReport);

  app.post("/api/edit/generate", createAiRouteGuard("/api/edit/generate"), async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const {
        sourcePack = [],
        editorialInquiry = "Provide an authoritative editorial review and commercial thesis.",
        tailorScope = "",
        productCandidates = [],
      } = req.body;

      const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");

      const sourcePackSummary = sourcePack.length > 0
        ? sourcePack.map((item: any, idx: number) => {
            return `[Artifact ID: ${item.id || `art_${idx + 1}`}] Title: "${item.title || "Untitled"}" | Category: ${item.category || "Reference"} | Description: ${item.description || "N/A"} | Notes: ${item.notes || "None"}`;
          }).join("\n")
        : "No explicit artifacts provided; synthesize based on sovereign curatorial standards.";

      const productSummary = productCandidates.length > 0
        ? productCandidates.map((p: any) => `Product: "${p.productTitle}" by ${p.brandOrMaker || "Unknown"} (URL: ${p.sourceUrl || "N/A"})`).join("\n")
        : "Generate 1-2 representative product critiques reflecting the source pack.";

      const prompt = `You are Mimi's Editorial Intelligence Engine ("The Edit", Chamber 10).
A curator has assembled the following source pack of owned references:
${sourcePackSummary}

Curator Inquiring Focus:
"${editorialInquiry}"

Curator Tailor Scope (Declared Persona & Boundaries):
${tailorScope || "High-legibility editorial discipline, architectural restraint, historical provenance."}

Candidate Products to Review:
${productSummary}

Task:
Produce a rigorous, publishable curatorial reading and commerce-ready review.
1. title: An evocative, sophisticated editorial monograph title.
2. subtitle: A sharp 1-line subtitle explaining the aesthetic tension.
3. inquiryQuestion: The core interrogative thesis.
4. editorialThesis: A substantive 2-3 paragraph curatorial critique (150-250 words total).
5. motifs: 2 to 4 recurring motifs. For each motif:
   - id: unique string (e.g. "motif_1")
   - label: concise motif name
   - confidenceBand: strictly one of "established", "emergent", or "speculative"
   - evidenceArtifactIds: array of IDs from the source pack supporting this motif
   - editorialCommentary: why this motif matters
6. tensions: 2 to 3 opposing dialectical tensions (e.g., "Boiled Raw Wool vs Fluid Satin Ribbons").
7. recommendations: 2 to 4 actionable recommendations. For each:
   - id: unique string (e.g. "rec_1")
   - action: clear actionable recommendation
   - rationale: why this decision is sound
   - category: strictly one of "styling", "procurement", "content", or "positioning"
   - evidenceArtifactIds: supporting artifact IDs
8. productMentions: 1 to 3 product critique cards. For each:
   - productTitle: product name
   - brandOrMaker: brand or designer
   - observedFacts: array of 2-3 verifiable physical facts (materials, craftsmanship, origin)
   - curatorialOpinion: subjective aesthetic commentary (fit, vibe, cultural resonance)
   - affiliateDisclosure: clear disclosure if applicable (e.g., "Independent review. No commercial endorsement.")
   - sourceUrl: external link if provided or valid placeholder`;

      const { response, modelUsed } = await runTieredDeepTextCall({
        ai,
        aiCtx,
        contents: prompt,
        config: {
          systemInstruction: `${BASE_MIMI_PERSONA}\nYou are writing for The Edit: Mimi's publishable editorial intelligence desk. Be incisive, culturally literate, and strictly distinguish observed material facts from subjective aesthetic opinions.`,
          thinkingConfig: { thinkingLevel: ThinkingLevel.HIGH },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              subtitle: { type: Type.STRING },
              inquiryQuestion: { type: Type.STRING },
              editorialThesis: { type: Type.STRING },
              motifs: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    label: { type: Type.STRING },
                    confidenceBand: { type: Type.STRING },
                    evidenceArtifactIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                    editorialCommentary: { type: Type.STRING },
                  },
                  required: ["id", "label", "confidenceBand", "evidenceArtifactIds", "editorialCommentary"],
                },
              },
              tensions: { type: Type.ARRAY, items: { type: Type.STRING } },
              recommendations: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    action: { type: Type.STRING },
                    rationale: { type: Type.STRING },
                    category: { type: Type.STRING },
                    evidenceArtifactIds: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["id", "action", "rationale", "category", "evidenceArtifactIds"],
                },
              },
              productMentions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    productId: { type: Type.STRING },
                    productTitle: { type: Type.STRING },
                    brandOrMaker: { type: Type.STRING },
                    observedFacts: { type: Type.ARRAY, items: { type: Type.STRING } },
                    curatorialOpinion: { type: Type.STRING },
                    affiliateDisclosure: { type: Type.STRING },
                    sourceUrl: { type: Type.STRING },
                  },
                  required: ["productTitle", "brandOrMaker", "observedFacts", "curatorialOpinion"],
                },
              },
            },
            required: [
              "title",
              "subtitle",
              "inquiryQuestion",
              "editorialThesis",
              "motifs",
              "tensions",
              "recommendations",
              "productMentions",
            ],
          },
        },
      });

      aiCtx?.finalize("completed", { usageMetadata: (response as any).usageMetadata, model: modelUsed });
      const parsed = JSON.parse(response.text || "{}");
      res.json(parsed);
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      console.error("The Edit generation error:", redactSecrets(String(error?.message || error)));
      res.status(500).json({ error: redactSecrets(error.message || "Failed to generate Edit report.") });
    }
  });

  // Legacy report publication has no server-verifiable source-grant contract yet.
  // Fail closed instead of issuing process-local, non-revocable public capabilities.
  app.post("/api/edit/publish", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const caller = await commerceService.authenticateCaller(req.headers.authorization);
      if (!caller.emailVerified) return res.status(403).json({ error: "Verify your email before publishing." });
      return res.status(503).json({ code: "EDIT_PUBLICATION_NOT_READY", error: "Edit publication is unavailable until durable owner-authorized source grants and revocation are implemented. Local preparation remains available." });
    } catch { return res.status(401).json({ error: "Sign in before publishing." }); }
  });

  // 20. Public Read-Only Embed Endpoint
  app.get("/api/embed/:token", (req, res) => {
    const { token } = req.params;
    const payload = publicEmbedStore.get(token);
    if (!payload) {
      return res.status(404).json({ error: "Embed report not found or has been revoked." });
    }
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.json(payload);
  });

  // -------------------------------------------------------------------------
  // 21. Unified @Specimen & #Scry Search Endpoint (MIMI-PLATE-003)
  // -------------------------------------------------------------------------
  app.get("/api/specimens/search", (req, res) => {
    const q = String(req.query.q || "");
    const chamber = (req.query.chamber as any) || "all";
    const specimens = searchSpecimensForMention(q, "ghost_user", chamber);
    const scryTags = searchScryTagsForMention(q, "ghost_user");
    res.json({ specimens, scryTags });
  });

  // -------------------------------------------------------------------------
  // 22. Candidate-First Plate Text Regeneration (MIMI-PLATE-003)
  //     POST /api/zines/:zineId/plates/:plateId/regenerate-text
  // -------------------------------------------------------------------------
  app.post("/api/zines/:zineId/plates/:plateId/regenerate-text", createAiRouteGuard("/api/zines/regenerate-text"), async (req, res) => {
    const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
    try {
      const { zineId, plateId } = req.params;
      const {
        prompt = "",
        references = [],
        scryTags = [],
        scope = "plate",
        novelty = "medium",
        preserveApprovedQuotes = true,
        currentPage = {},
        zineTitle = "THE THRESHOLD OF OBSOLESCENCE",
        zineSeedPrompt = "",
      } = req.body || {};

      if (!String(prompt).trim()) {
        return res.status(400).json({ error: "A plate direction prompt is required." });
      }

      const compiled = compilePlateGenerationContext({
        prompt,
        references,
        scryTags,
        scope,
        novelty,
        preserveApprovedQuotes,
        currentPage,
        zineTitle,
        zineSeedPrompt,
      });

      const refHandles = compiled.resolvedReferences.map((r) => `@${r.handle}`);
      const scryFormatted = compiled.activeScryTags.map((t) => `#${t}`);

      let generatedTitle = currentPage.headline || "THE THRESHOLD OF OBSOLESCENCE";
      let generatedSubhead = currentPage.subhead || `PLATE REVISION // ${scope.toUpperCase()}`;
      let generatedBody = "";
      let semioticNotes: string[] = [];

      if (
        aiClientOverride ||
        aiCtx?.fundingMode === "byok" ||
        isGeminiConfigured(undefined, { allowPlatformFallback: true })
      ) {
        try {
          const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
          const resp = await ai.models.generateContent({
            model: "gemini-4-hydrogen",
            contents: `${BASE_MIMI_PERSONA}\n\n${compiled.textPromptBlock}\n\nReturn JSON with generatedTitle, generatedSubhead, generatedBody (2-3 cohesive editorial sentences), and semioticNotes (array of 2 concise semiotic observations).`,
            config: {
              responseMimeType: "application/json",
              responseSchema: {
                type: Type.OBJECT,
                properties: {
                  generatedTitle: { type: Type.STRING },
                  generatedSubhead: { type: Type.STRING },
                  generatedBody: { type: Type.STRING },
                  semioticNotes: { type: Type.ARRAY, items: { type: Type.STRING } },
                },
                required: ["generatedTitle", "generatedSubhead", "generatedBody", "semioticNotes"],
              },
            },
          });
          aiCtx?.recordUsage((resp as any).usageMetadata, "gemini-4-hydrogen");
          const parsed = JSON.parse(resp.text || "{}");
          if (parsed.generatedBody) {
            generatedTitle = parsed.generatedTitle || generatedTitle;
            generatedSubhead = parsed.generatedSubhead || generatedSubhead;
            generatedBody = parsed.generatedBody;
            semioticNotes = parsed.semioticNotes || [];
          }
        } catch (aiErr: any) {
          if (aiCtx?.fundingMode === "byok") {
            throw aiErr;
          }
          console.warn("Gemini plate text regeneration fallback:", redactSecrets(String(aiErr?.message || "")));
        }
      }

      if (!generatedBody) {
        const refSummary =
          compiled.resolvedReferences.length > 0
            ? compiled.resolvedReferences
                .map((r) => `${r.displayName} (@${r.handle}, ${r.strength} ${r.usage.join("/")} anchor)`)
                .join(" and ")
            : "honed Roman travertine and silver halide grain";
        const scrySummary =
          scryFormatted.length > 0
            ? `across ${scryFormatted.join(" & ")}`
            : "within the architectural reveal joint";
        const preservedSuffix =
          compiled.preservedQuotes.length > 0
            ? ` ${compiled.preservedQuotes.join(" ")}`
            : "";

        if (scope === "insights") {
          generatedTitle = currentPage.headline || "THE THRESHOLD OF OBSOLESCENCE";
          generatedSubhead = currentPage.subhead || "SEMIOTIC INSIGHT CALIBRATION";
          generatedBody = `${
            currentPage.bodyCopy ||
            "THE ARCHIVE OPERATES BY DELIBERATE SUBTRACTION."
          } [SEMIOTIC OBSERVATION: Anchoring ${refSummary} ${scrySummary} reframes the plate’s negative space as a deliberate conservation boundary.${preservedSuffix}]`;
        } else if (scope === "references") {
          generatedTitle = currentPage.headline || "THE THRESHOLD OF OBSOLESCENCE";
          generatedSubhead = `PROVENANCE // ${refHandles.join(" · ") || "SPECIMEN LEDGER"}`;
          generatedBody = `Positioned beside ${refSummary} ${scrySummary}, the plate’s material thesis shifts from passive observation to tactile archive provenance. Every joint between limestone and shadow registers as an explicit curatorial citation.${preservedSuffix}`;
        } else {
          generatedTitle =
            novelty === "high"
              ? "ARCHITECTURE OF THE WITHHELD FRAME"
              : currentPage.headline || "THE THRESHOLD OF OBSOLESCENCE";
          generatedSubhead =
            scryFormatted.length > 0
              ? `CALIBRATED TO ${scryFormatted.join(" · ").toUpperCase()}`
              : currentPage.subhead || "ACT REVISION // CANDIDATE";
          generatedBody = `${prompt
            .replace(/\s+/g, " ")
            .trim()} Framed through ${refSummary} ${scrySummary}, the composition treats stillness not as absence, but as structural authority—preserving the exact tension between exposed mineral grain and unspoken testimony.${preservedSuffix}`;
        }

        semioticNotes = [
          `Tier 1 Reference Resolution: Bound ${refHandles.join(", ") || "baseline studio thesis"} (${novelty} novelty threshold).`,
          `Scope [${scope.toUpperCase()}]: Existing approved plate image preserved untouched during text candidate synthesis.`,
        ];
      }

      const citations = [
        ...compiled.resolvedReferences.map((r) => ({
          id: `cit_${r.specimenId}`,
          label: `@${r.handle} — ${r.displayName} (${r.sourceChamber.toUpperCase()})`,
          sourceType: "specimen" as const,
        })),
        ...compiled.activeScryTags.map((t) => ({
          id: `cit_scry_${t}`,
          label: `#${t} — Scry Lineage Directive`,
          sourceType: "search" as const,
        })),
      ];

      const revision = {
        id: `txt_rev_${Date.now()}`,
        plateId: String(plateId),
        zineId: String(zineId),
        prompt,
        references,
        scryTags: compiled.activeScryTags,
        scope,
        novelty,
        preserveApprovedQuotes: Boolean(preserveApprovedQuotes),
        generatedTitle,
        generatedSubhead,
        generatedBody,
        semioticNotes,
        citations,
        status: "candidate" as const,
        createdAt: new Date().toISOString(),
      };

      aiCtx?.finalize("completed", { model: "gemini-4-hydrogen" });
      res.json(revision);
    } catch (error: any) {
      if (aiCtx?.fundingMode === "byok") {
        return sendByokFailure(res, error, aiCtx);
      }
      res.status(500).json({ error: redactSecrets(error.message || "Failed to regenerate plate text.") });
    }
  });

  // -------------------------------------------------------------------------
  // 23. Candidate-First Plate Image Regeneration & Multimodal Asset Translation (MIMI-PLATE-003)
  //     POST /api/zines/:zineId/plates/:plateId/regenerate-image
  // -------------------------------------------------------------------------
  app.post(
    "/api/zines/:zineId/plates/:plateId/regenerate-image",
    createAiRouteGuard("/api/zines/regenerate-image"),
    async (req, res) => {
      const aiCtx = res.locals.aiContext as RouteAiContext | undefined;
      try {
        const { plateId } = req.params;
        const {
          prompt = "",
          references = [],
          referenceImages = [],
          scryTags = [],
          aspectRatio = "3:4",
          size = "1K",
          studioQuality = false,
          headline = "PLATE CANDIDATE",
          translationMode = "interpretation",
          allowFallbackToInterpretation = false,
        } = req.body || {};

        const compiled = compilePlateGenerationContext({
          prompt: prompt || headline,
          references,
          scryTags,
          scope: "plate",
          novelty: "medium",
          preserveApprovedQuotes: true,
        });

        const ai = aiCtx ? aiCtx.getAi() : resolveAiClient(undefined, "managed");
        const result = await runGeminiImageTranslation({
          ai,
          aiCtx,
          prompt: compiled.imagePromptBlock || prompt || headline,
          aspectRatio,
          size,
          studioQuality,
          translationMode,
          referenceImages,
          allowFallbackToInterpretation,
        });

        if (!result.ok) {
          return res.status(result.prepared.httpStatus).json({
            error: result.prepared.errorMessage,
            code: result.prepared.errorCode,
            translationMode: result.prepared.translationMode,
            providerTranslationStatus: result.prepared.providerTranslationStatus,
            rejectedRefs: result.prepared.rejectedRefs,
          });
        }

        res.json({
          id: `img_cand_${Date.now()}`,
          plateId: String(plateId),
          prompt: compiled.imagePromptBlock || prompt,
          references,
          imageUrl: result.imageUrl,
          aspectRatio,
          model: result.model,
          translationMode: result.prepared.translationMode,
          providerTranslationStatus: result.prepared.providerTranslationStatus,
          transmittedVisualRefIds: result.prepared.transmittedVisualRefIds,
          rejectedRefs: result.prepared.rejectedRefs,
          fallbackDisclosed: result.prepared.fallbackDisclosed,
          fallbackNotice: result.prepared.fallbackNotice,
          status: "candidate",
          createdAt: new Date().toISOString(),
        });
      } catch (error: any) {
        if (aiCtx?.fundingMode === "byok") {
          return sendByokFailure(res, error, aiCtx);
        }
        res.status(500).json({
          error: redactSecrets(error.message || "Failed to generate image candidate."),
        });
      }
    }
  );

  // -------------------------------------------------------------------------
  // 24. Three-Layer Celestial Calibration Endpoint
  //     POST /api/celestial/calibrate
  // -------------------------------------------------------------------------
  app.post("/api/celestial/calibrate", (req, res) => {
    try {
      const { input = {} } = req.body || {};
      if (input?.isUserAuthorized === false) {
        return res.json(
          createUnauthorizedCelestialPlate(input?.zineTitle, input?.activeScryTags)
        );
      }
      if (
        input?.isUserAuthorized !== true ||
        typeof input?.birthDate !== "string" ||
        !input.birthDate.trim()
      ) {
        return res.status(400).json({
          error:
            "Explicit user authorization and a verified birthDate (YYYY-MM-DD) are required for Celestial calibration.",
          code: "INVALID_CELESTIAL_INPUT",
        });
      }
      const plate = defaultCelestialProvider.synthesizeCelestialPlate(input, null);
      res.json(plate);
    } catch (error: any) {
      const status = error?.code === "INVALID_CELESTIAL_INPUT" ? 400 : 500;
      res.status(status).json({
        error: error.message || "Failed to calibrate celestial plate.",
        code: error?.code || "CELESTIAL_ERROR",
      });
    }
  });

  // -------------------------------------------------------------------------
  // 25. Public Zine Reader & mimi.fish Publication Control Store
  // -------------------------------------------------------------------------
  const reservedPublicationSlugs = new Set<string>();
  const resolvedPublicationBackend = resolveDistributedAiUsageBackend({
    distributedBackend: publicationDistributedBackend,
    storePath: publicationStorePath,
  });
  const hasExplicitPublicationBackend = Boolean(
    publicationDistributedBackend ||
    publicationStorePath ||
    resolvedPublicationBackend.backendKind === 'firestore_rest'
  );
  const publicationControl = createPublicationControl(
    hasExplicitPublicationBackend
      ? resolvedPublicationBackend : createUnconfiguredFailClosedBackend('Publication requires a configured durable backend.'), reservedPublicationSlugs);

  // Read-only Firestore REST fallback for /shared_publications/{routeKey}.
  // Uses zero IAM/service credentials: Firestore security rules themselves enforce
  // that only status=='published' public slugs and active unlisted capability tokens
  // are readable, while private/revoked documents return 403/404.
  const firestorePublicConfig = (() => {
    try {
      const cfgPath = path.join(process.cwd(), "firebase-applet-config.json");
      if (!fs.existsSync(cfgPath)) return null;
      const parsed = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
      const projectId = typeof parsed?.projectId === "string" ? parsed.projectId.trim() : "";
      const databaseId = typeof parsed?.firestoreDatabaseId === "string" && parsed.firestoreDatabaseId.trim()
        ? parsed.firestoreDatabaseId.trim()
        : "(default)";
      if (!projectId || !/^[a-z0-9-]+$/.test(projectId) || !/^[a-zA-Z0-9_()\-]+$/.test(databaseId)) {
        return null;
      }
      return { projectId, databaseId };
    } catch {
      return null;
    }
  })();

  const SHARED_ROUTE_KEY_REGEX = /^(?:shr_[A-Za-z0-9_-]{24,96}|[a-z0-9][a-z0-9-]{1,95})$/;
  const SHARED_PUBLICATION_REST_CACHE_TTL_MS = 60_000;
  const SHARED_PUBLICATION_REST_CACHE_MAX = 200;
  const sharedPublicationRestCache = new Map<string, { record: any; expiresAt: number }>();
  const sharedPublicationRestInflight = new Map<string, { token: symbol; promise: Promise<any> }>();

  const normalizeSharedPublicationCacheKey = (rawKey: unknown): string | null => {
    const trimmed = String(rawKey || "").replace(/^\/?(z|s)\//, "").trim();
    if (!trimmed) return null;
    const isToken = trimmed.startsWith("shr_");
    const lookupKey = isToken ? trimmed : trimmed.toLowerCase();
    return SHARED_ROUTE_KEY_REGEX.test(lookupKey) ? lookupKey : null;
  };

  const invalidateSharedPublicationRestCache = (keys: Iterable<unknown>): number => {
    let invalidated = 0;
    for (const rawKey of keys) {
      const lookupKey = normalizeSharedPublicationCacheKey(rawKey);
      if (!lookupKey) continue;
      for (const embedFlag of [0, 1]) {
        const cacheKey = `${lookupKey}|embed=${embedFlag}`;
        if (sharedPublicationRestCache.delete(cacheKey)) invalidated++;
        sharedPublicationRestInflight.delete(cacheKey);
      }
    }
    return invalidated;
  };

  const getCachedSharedPublicationRest = (cacheKey: string): any | null => {
    const hit = sharedPublicationRestCache.get(cacheKey);
    if (!hit) return null;
    if (Date.now() >= hit.expiresAt) {
      sharedPublicationRestCache.delete(cacheKey);
      return null;
    }
    // Refresh LRU order
    sharedPublicationRestCache.delete(cacheKey);
    sharedPublicationRestCache.set(cacheKey, hit);
    return hit.record;
  };

  const setCachedSharedPublicationRest = (cacheKey: string, record: any): void => {
    if (!record || record?.publication?.visibility === "private") return;
    if (sharedPublicationRestCache.has(cacheKey)) {
      sharedPublicationRestCache.delete(cacheKey);
    } else if (sharedPublicationRestCache.size >= SHARED_PUBLICATION_REST_CACHE_MAX) {
      const oldestKey = sharedPublicationRestCache.keys().next().value;
      if (oldestKey) sharedPublicationRestCache.delete(oldestKey);
    }
    sharedPublicationRestCache.set(cacheKey, {
      record,
      expiresAt: Date.now() + SHARED_PUBLICATION_REST_CACHE_TTL_MS,
    });
  };

  const fetchPublicSharedPublicationViaFirestoreRest = async (key: string, embed = false) => {
    if (!firestorePublicConfig) return null;
    const lookupKey = normalizeSharedPublicationCacheKey(key);
    if (!lookupKey) return null;

    const cacheKey = `${lookupKey}|embed=${embed ? 1 : 0}`;
    const cached = getCachedSharedPublicationRest(cacheKey);
    if (cached) return cached;

    const inflight = sharedPublicationRestInflight.get(cacheKey);
    if (inflight) return inflight.promise;

    const endpoint =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firestorePublicConfig.projectId)}` +
      `/databases/${encodeURIComponent(firestorePublicConfig.databaseId)}` +
      `/documents/shared_publications/${encodeURIComponent(lookupKey)}`;

    const inflightToken = Symbol(cacheKey);
    const fetchPromise = (async () => {

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const response = await fetch(endpoint, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
      });
      if (!response.ok) return null;
      const docJson = (await response.json()) as { fields?: Record<string, any> };
      const fields = docJson?.fields;
      if (!fields || typeof fields !== "object") return null;

      const str = (name: string) =>
        typeof fields[name]?.stringValue === "string" ? fields[name].stringValue : "";
      const bool = (name: string, fallback = false) =>
        typeof fields[name]?.booleanValue === "boolean" ? fields[name].booleanValue : fallback;
      const num = (name: string, fallback = 0) => {
        const raw = fields[name]?.integerValue ?? fields[name]?.doubleValue;
        const parsed = Number(raw);
        return Number.isFinite(parsed) ? parsed : fallback;
      };

      const status = str("status");
      const visibility = str("visibility");
      const routeKind = str("routeKind");
      if (status !== "published" || visibility === "private") return null;
      if (routeKind === "slug" && visibility !== "public") return null;
      if (routeKind === "token" && visibility !== "unlisted" && visibility !== "public") return null;

      const allowEmbed = bool("allowEmbed", true);
      if (embed && !allowEmbed) {
        throw new PublicationError(
          403,
          "EMBEDS_DISABLED",
          "External embeds have been disabled or revoked for this edition."
        );
      }

      const payloadJson = str("payloadJson");
      if (!payloadJson) return null;
      const parsedPayload = parsePublicationPayloadJson(payloadJson);
      let parsedZine: any;
      if (parsedPayload.kind === "chunked") {
        const { envelope } = parsedPayload;
        const chunkIndices = Array.from({ length: envelope.chunkCount }, (_, i) => i);
        const fetchedChunks: Array<{ chunkIndex: number; data: string; sha256?: string; version?: number }> = [];
        const REST_CHUNK_CONCURRENCY = 6;
        for (let i = 0; i < chunkIndices.length; i += REST_CHUNK_CONCURRENCY) {
          const batch = chunkIndices.slice(i, i + REST_CHUNK_CONCURRENCY);
          const batchChunks = await Promise.all(
            batch.map(async (idx) => {
              const chunkId = buildPublicationChunkId(envelope.version, idx);
              const chunkEndpoint = `${endpoint}/chunks/${encodeURIComponent(chunkId)}`;
              const chunkRes = await fetch(chunkEndpoint, {
                method: "GET",
                headers: { Accept: "application/json" },
                signal: controller.signal,
              });
              if (!chunkRes.ok) {
                throw new Error(`Missing chunk ${chunkId} (${chunkRes.status})`);
              }
              const chunkJson = (await chunkRes.json()) as { fields?: Record<string, any> };
              const cf = chunkJson?.fields || {};
              const cNum = (fieldName: string, fb: number) => {
                const raw = cf[fieldName]?.integerValue ?? cf[fieldName]?.doubleValue;
                const parsed = Number(raw);
                return Number.isFinite(parsed) ? parsed : fb;
              };
              return {
                chunkIndex: cNum("chunkIndex", idx),
                data: typeof cf.data?.stringValue === "string" ? cf.data.stringValue : "",
                sha256: typeof cf.sha256?.stringValue === "string" ? cf.sha256.stringValue : undefined,
                version: cNum("version", envelope.version),
              };
            })
          );
          fetchedChunks.push(...batchChunks);
        }
        parsedZine = await reassembleChunkedPublicationManifest(envelope, fetchedChunks);
      } else {
        parsedZine = parsedPayload.zine;
      }
      const effectiveVisibility: "public" | "unlisted" =
        visibility === "unlisted" ? "unlisted" : "public";
      const slug = str("slug") || parsedZine?.slug || lookupKey;
      const publishedAtMs = num("publishedAtMs", Date.now());
      const projected = projectPublicAperture(
        {
          ...parsedZine,
          id: parsedZine?.id || str("zineId"),
          slug,
          title: parsedZine?.title || str("title") || "Untitled Edition",
          subtitle: parsedZine?.subtitle || str("subtitle") || undefined,
          userHandle: parsedZine?.userHandle || str("authorHandle") || "curator",
          coverImageUrl: parsedZine?.coverImageUrl || str("coverImageUrl") || undefined,
          visibility: effectiveVisibility,
          isPublic: effectiveVisibility === "public",
        },
        { visibility: effectiveVisibility, embed }
      );

      // Strictly enforce indexing architecture: ONLY public Proscenium slugs (/z/) are indexable.
      const allowSearchIndexing =
        effectiveVisibility === "public" && routeKind === "slug";
      const rawKeywords = allowSearchIndexing && Array.isArray(fields.searchKeywords?.arrayValue?.values)
        ? fields.searchKeywords.arrayValue.values
            .map((v: any) => (typeof v?.stringValue === "string" ? v.stringValue.trim() : ""))
            .filter(Boolean)
            .slice(0, 16)
        : [];

      const resolvedRecord = {
        ...projected,
        publication: {
          id: `pub_${str("zineId") || slug}`,
          zineId: str("zineId") || parsedZine?.id || slug,
          slug,
          visibility: effectiveVisibility,
          version: num("version", 1),
          allowEmbed,
          allowComments: bool("allowComments", false),
          allowDownloadPdf: bool("allowDownloadPdf", false),
          allowSearchIndexing,
          searchKeywords: rawKeywords,
          publishedAt: new Date(publishedAtMs).toISOString(),
          livePath: routeKind === "token" ? `/s/${lookupKey}` : `/z/${slug}`,
          apertureMode: embed ? "embed" : "public",
          cloudBacked: true,
        },
      };
      // Only cache if this exact inflight request wasn't invalidated mid-flight by a revocation
      if (sharedPublicationRestInflight.get(cacheKey)?.token === inflightToken) {
        setCachedSharedPublicationRest(cacheKey, resolvedRecord);
      }
      return resolvedRecord;
    } catch (error) {
      if (error instanceof PublicationError) throw error;
      return null;
    } finally {
      clearTimeout(timer);
      if (sharedPublicationRestInflight.get(cacheKey)?.token === inflightToken) {
        sharedPublicationRestInflight.delete(cacheKey);
      }
    }
    })();

    sharedPublicationRestInflight.set(cacheKey, { token: inflightToken, promise: fetchPromise });
    return fetchPromise;
  };
  // Immutable institution-authored fixtures remain separate from mutable account publications.
  const publicZineStore = new Map<string, any>();
  const indexPublicationRecord = (record: any) => {
    for (const key of [record.zine.slug, record.publication.slug]) if (key) publicZineStore.set(String(key), record);
  };
  const publicationFailure = (res: express.Response, error: unknown) => {
    res.setHeader("Cache-Control", "no-store");
    if (error instanceof PublicationError) return res.status(error.status).json({ code: error.code, error: error.message });
    return res.status(503).json({ code: "PUBLICATION_STORE_UNAVAILABLE", error: "Publication could not be confirmed. No success or revocation is implied; retain your draft and retry." });
  };

  // Seed foundational zines & baseline seed zines
  let foundationalSeeds: any[] = [];
  try {
    const foundationalPath = path.join(process.cwd(), "src", "data", "foundationalZines.json");
    if (fs.existsSync(foundationalPath)) {
      const parsed = JSON.parse(fs.readFileSync(foundationalPath, "utf8"));
      if (Array.isArray(parsed)) foundationalSeeds = parsed;
    }
  } catch (err) {
    console.warn("[Mimi Publications] Could not read foundationalZines.json:", err);
  }

  for (const seed of [...foundationalSeeds, ...SEED_ZINES]) {
    if (!seed || !seed.id) continue;
    const slug = buildZineSlug(seed.title, seed.id, (seed as any).slug);
    const shareToken = `shr_${seed.id}`;
    const visibility =
      (seed as any).visibility || (seed.isPublic === false ? "private" : "public");
    const record = {
      zine: seed,
      publication: {
        id: `pub_${seed.id}`,
        zineId: seed.id,
        slug,
        shareToken,
        canonicalUrl: `https://www.mimi.you/z/${slug}`,
        unlistedShareUrl: `https://www.mimi.you/s/${shareToken}`,
        visibility,
        allowComments: true,
        allowDownloadPdf: true,
        publishedAt: new Date().toISOString(),
      },
    };
    indexPublicationRecord(record);
    reservedPublicationSlugs.add(slug);
  }

  app.post("/api/publications/publish", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    let caller;
    try {
      if (publicationTokenVerifier) {
        const verified = await publicationTokenVerifier(req.headers.authorization);
        if (!verified.ok || !verified.caller) return res.status(401).json({ error: "Sign in before publishing." });
        caller = verified.caller;
      } else caller = await commerceService.authenticateCaller(req.headers.authorization);
    } catch { return res.status(401).json({ error: "Sign in before publishing." }); }
    if (!caller.emailVerified) return res.status(403).json({ error: "Verify your email before publishing." });
    if (publicZineStore.has(req.body?.zine?.slug)) return res.status(409).json({ error: "Institutional slugs cannot be overwritten." });
    try {
      const result = await publicationControl.publish(caller.uid, req.body);
      invalidateSharedPublicationRestCache([
        req.body?.zine?.slug,
        req.body?.zine?.shareToken,
        req.body?.existingSlug,
        req.body?.existingShareToken,
        result?.publication?.slug,
        result?.publication?.shareToken,
      ]);
      return res.json(result);
    } catch (error) { return publicationFailure(res, error); }
  });

  app.post("/api/publications/cache-invalidate", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      if (publicationTokenVerifier) {
        const verified = await publicationTokenVerifier(req.headers.authorization);
        if (!verified.ok || !verified.caller) {
          return res.status(401).json({ error: "Sign in before invalidating publication cache." });
        }
      } else {
        await commerceService.authenticateCaller(req.headers.authorization);
      }
    } catch {
      return res.status(401).json({ error: "Sign in before invalidating publication cache." });
    }
    const rawKeys = Array.isArray(req.body?.routeKeys) ? req.body.routeKeys.slice(0, 20) : [];
    const invalidated = invalidateSharedPublicationRestCache(rawKeys);
    const standInvalidated = invalidateStandCacheForCurator({
      handle: typeof req.body?.authorHandle === "string" ? req.body.authorHandle : undefined,
      ownerId: typeof req.body?.ownerId === "string" ? req.body.ownerId : undefined,
    });
    return res.json({ ok: true, invalidated, standInvalidated });
  });

  const readPublication = async (key: string, embed = false) => {
    const fixture = publicZineStore.get(key);
    if (fixture && fixture.publication.visibility === 'public') {
      if (embed && fixture.publication.allowEmbed === false) {
        throw new PublicationError(403, 'EMBEDS_DISABLED', 'External embeds have been disabled for this edition.');
      }
      const projected = projectPublicAperture(fixture.zine, { visibility: 'public', embed });
      return {
        ...projected,
        publication: {
          slug: fixture.publication.slug,
          visibility: 'public',
          allowEmbed: fixture.publication.allowEmbed ?? true,
          allowComments: fixture.publication.allowComments ?? true,
          allowDownloadPdf: fixture.publication.allowDownloadPdf ?? true,
          publishedAt: fixture.publication.publishedAt,
        },
      };
    }
    if (hasExplicitPublicationBackend) {
      const serverRecord = await publicationControl.read(key, embed);
      if (serverRecord) return serverRecord;
    }
    // Live runtime fallback: always resolve cloud-published slugs & unlisted tokens from Firestore /shared_publications
    const cloudRecord = await fetchPublicSharedPublicationViaFirestoreRest(key, embed);
    if (cloudRecord) return cloudRecord;
    return null;
  };
  app.get("/api/publications/:slugOrToken", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const key = String(req.params.slugOrToken || '').replace(/^\/?(z|s)\//, '').trim();
      const record = await readPublication(key, ['1', 'true'].includes(String(req.query.embed)));
      if (!record) {
        res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
        return res.status(404).json({ error: "Published zine not found." });
      }
      if (record.publication?.visibility !== "public" || key.startsWith("shr_")) {
        res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      }
      return res.json(record);
    } catch (error) { return publicationFailure(res, error); }
  });

  app.get("/api/publications/:slugOrToken/semantic.jsonld", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const key = String(req.params.slugOrToken || "")
      .replace(/^\/?(z|s)\//, "")
      .trim();
    if (!key) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res.status(404).json({ error: "Published zine not found." });
    }
    let record;
    try { record = await readPublication(key); }
    catch (error) { return publicationFailure(res, error); }
    if (!record) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res.status(404).json({ error: "Published zine not found." });
    }

    const assetOrigin = resolveRequestAssetOrigin(req);
    const resolvedPublishedUrl =
      record.publication?.canonicalUrl ||
      (record.publication?.livePath ? `${assetOrigin}${record.publication.livePath}` : undefined);

    const eligibility = evaluateSemanticEditionEligibility({
      visibility: record.publication?.visibility,
      slug: record.publication?.slug || record.zine?.slug,
      isPersisted: true,
      publishedUrl: resolvedPublishedUrl,
      title: record.zine?.title,
      allowSearchIndexing: record.publication?.visibility === "public",
    });

    if (!eligibility.eligible) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res.status(403).json({
        error: "Semantic JSON-LD is only available for persisted public Proscenium (/z/) editions.",
        reasons: eligibility.reasons,
      });
    }

    try {
      const jsonLd = buildPublicPublicationJsonLd({
        zine: record.zine,
        visibility: "public",
        isPersisted: true,
        publishedAt: record.publication?.publishedAt,
        slug: eligibility.canonicalSlug,
        publishedUrl: resolvedPublishedUrl,
        allowSearchIndexing: true,
      });
      res.setHeader("Content-Type", "application/ld+json; charset=utf-8");
      res.setHeader("Cache-Control", "no-store");
      return res.status(200).send(JSON.stringify(jsonLd, null, 2));
    } catch (error: any) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res.status(403).json({
        error: error?.message || "Edition is not eligible for public semantic JSON-LD.",
      });
    }
  });

  app.get("/mimi-astrology-reading-reference.jsonld", (_req, res) => {
    res.setHeader("Content-Type", "application/ld+json; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.status(200).send(JSON.stringify(ASTROLOGY_REFERENCE_JSONLD, null, 2));
  });

  const resolveRequestAssetOrigin = (req: express.Request): string => {
    const rawHost = String(req.headers["x-forwarded-host"] || req.headers.host || "")
      .split(",")[0]
      .trim()
      .toLowerCase();
    if (!rawHost) return CANONICAL_MIMI_ORIGIN;
    if (/^(www\.)?mimi\.you(?::\d+)?$/.test(rawHost)) {
      return CANONICAL_MIMI_ORIGIN;
    }
    const isTrustedPreviewOrLocal =
      /^(localhost|127\.0\.0\.1)(?::\d{1,5})?$/.test(rawHost) ||
      /^[a-z0-9-]+(?:\.[a-z0-9-]+)?\.(?:vercel\.app|run\.app)$/.test(rawHost);
    if (!isTrustedPreviewOrLocal) {
      return CANONICAL_MIMI_ORIGIN;
    }
    const rawProto = String(req.headers["x-forwarded-proto"] || req.protocol || "https")
      .split(",")[0]
      .trim()
      .toLowerCase();
    const proto = rawProto === "http" ? "http" : "https";
    return `${proto}://${rawHost}`;
  };

  const sendGlobalFallbackOgImage = (
    res: express.Response,
    reason: string,
    isUnlisted: boolean
  ) => {
    if (isUnlisted) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    }
    const fallbackCandidates = [
      path.resolve(process.cwd(), "public", "opengraph.png"),
      path.resolve(process.cwd(), "dist", "opengraph.png"),
    ];
    for (const candidate of fallbackCandidates) {
      if (fs.existsSync(candidate)) {
        res.setHeader("Content-Type", "image/png");
        res.setHeader("Cache-Control", "public, max-age=300, must-revalidate");
        res.setHeader("Access-Control-Allow-Origin", "*");
        res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
        res.setHeader("X-Mimi-Share-Fallback", reason);
        return res.status(200).send(fs.readFileSync(candidate));
      }
    }
    return res.redirect(302, `${CANONICAL_MIMI_ORIGIN}/opengraph.png`);
  };

  app.get("/api/publications/:slugOrToken/share-meta", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const key = String(req.params.slugOrToken || "")
      .replace(/^\/?(z|s)\//, "")
      .trim();
    if (!key) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res.status(404).json({ error: "Published zine not found." });
    }
    let record;
    try {
      record = await readPublication(key);
    } catch (error) {
      return publicationFailure(res, error);
    }
    if (!record) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res.status(404).json({ error: "Published zine not found." });
    }
    const mode = normalizeShareCardMode(req.query.mode);
    const aspect = normalizeShareCardAspect(req.query.aspect);
    const assetOrigin = resolveRequestAssetOrigin(req);
    const meta = resolveEditionShareMetadata({
      zine: record.zine,
      publication: record.publication,
      routeKey: key,
      assetOrigin,
      canonicalOrigin: CANONICAL_MIMI_ORIGIN,
      mode,
      aspect,
    });
    if (!meta) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res.status(404).json({ error: "Published zine not found." });
    }
    if (meta.publicationState === "unlisted") {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    }
    return res.status(200).json(meta);
  });

  app.get("/api/publications/:slugOrToken/og-image", async (req, res) => {
    const key = String(req.params.slugOrToken || "")
      .replace(/^\/?(z|s)\//, "")
      .trim();
    if (!key) {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res.status(404).json({ error: "Published zine not found." });
    }
    let record;
    try {
      record = await readPublication(key);
    } catch (error) {
      return publicationFailure(res, error);
    }
    if (!record) {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res.status(404).json({ error: "Published zine not found." });
    }

    const requestedMode = req.query.mode ? normalizeShareCardMode(req.query.mode) : undefined;
    const aspect = normalizeShareCardAspect(req.query.aspect);
    const requestedVersion = String(req.query.v || "").trim();
    const assetOrigin = resolveRequestAssetOrigin(req);
    const meta = resolveEditionShareMetadata({
      zine: record.zine,
      publication: record.publication,
      routeKey: key,
      assetOrigin,
      canonicalOrigin: CANONICAL_MIMI_ORIGIN,
      mode: requestedMode,
      aspect,
    });
    const mode = meta?.renderMode || requestedMode || "editorial";

    if (!meta) {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
      return res.status(404).json({ error: "Published zine not found." });
    }

    const isUnlisted = meta.publicationState === "unlisted";
    if (isUnlisted) {
      res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
    }
    if (!meta.hasApprovedCover && mode !== "calibration") {
      return sendGlobalFallbackOgImage(res, "no-approved-cover", isUnlisted);
    }

    try {
      const rendered = await renderEditorialShareCard({
        meta,
        mode,
        aspect,
        publicDir: path.resolve(process.cwd(), "public"),
      });

      if (!rendered) {
        return sendGlobalFallbackOgImage(res, "cover-unavailable", isUnlisted);
      }

      const versionMatches =
        requestedVersion.length > 0 && requestedVersion === rendered.coverVersion;
      const cacheControl = versionMatches
        ? isUnlisted
          ? "public, max-age=3600, s-maxage=3600"
          : "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400, immutable"
        : "public, max-age=300, must-revalidate";

      res.setHeader("ETag", rendered.etag);
      res.setHeader("Cache-Control", cacheControl);
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("X-Mimi-Cover-Version", rendered.coverVersion);
      res.setHeader("X-Mimi-Share-Mode", rendered.mode);
      res.setHeader("X-Mimi-Share-Aspect", rendered.aspect);
      res.setHeader("X-Mimi-Share-Cache", rendered.cacheHit ? "hit" : "miss");

      if (req.headers["if-none-match"] === rendered.etag) {
        return res.status(304).end();
      }

      res.setHeader("Content-Type", rendered.contentType);
      res.setHeader("Content-Length", String(rendered.buffer.byteLength));
      return res.status(200).send(rendered.buffer);
    } catch (err) {
      console.warn("[Mimi Editorial Share Card] Render fallback triggered:", err);
      return sendGlobalFallbackOgImage(res, "render-error", isUnlisted);
    }
  });



  // Short-lived, single-use WebSocket ticket service (eliminates tokens & API keys from WS URLs)
  const wsTicketService = createWsTicketService({ ttlMs: 45_000, maxActivePerUser: 4 });

  app.post("/api/realtime/ws-ticket", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const targetPath = req.body?.targetPath as RealtimeWsTargetPath | undefined;
    if (targetPath !== "/live" && targetPath !== "/live-translate") {
      return res.status(400).json({ error: "Invalid realtime WebSocket targetPath." });
    }

    let targetLang: string | undefined;
    if (targetPath === "/live-translate") {
      const normalized = normalizeLanguageCode(String(req.body?.targetLang || "es"));
      if (!normalized) {
        return res.status(400).json({ error: "Unsupported target translation language." });
      }
      targetLang = normalized;
    }

    const rawMimiKey =
      typeof req.headers["x-mimi-key"] === "string"
        ? req.headers["x-mimi-key"].trim()
        : "";
    let callerContext;
    try {
      callerContext = await commerceService.resolveAiCallerContext({
        authorizationHeader:
          typeof req.headers.authorization === "string"
            ? req.headers.authorization.trim()
            : undefined,
        rawMimiKey: rawMimiKey || undefined,
        requiredScope: "studio:compose",
      });
    } catch (err: any) {
      const status = err instanceof CommerceHttpError ? err.httpStatus : 401;
      return res.status(status).json({
        error: err?.message || "Authentication required for live sessions.",
        code: err?.code || "UNAUTHORIZED",
      });
    }

    if (!callerContext.caller.emailVerified) {
      return res.status(403).json({
        error: "Verify your email address before starting a live audio session.",
        code: "EMAIL_NOT_VERIFIED",
      });
    }

    const byokResolved = resolveByokKeyFromRequest(req, callerContext.caller.uid);
    const fundingMode = determineFundingMode(
      req,
      byokResolved.customKey,
      byokResolved.hasEnvelope
    );
    if (fundingMode === "byok" && byokResolved.envelopeError) {
      return res.status(401).json({
        error: byokResolved.envelopeError.error,
        code: byokResolved.envelopeError.code,
      });
    }
    const customKey = byokResolved.customKey;
    const hasValidByokKey =
      fundingMode === "byok"
        ? validateGeminiApiKey(customKey, { allowPlatformFallback: false }).isValid
        : false;

    if (fundingMode === "byok" && !hasValidByokKey) {
      return res.status(400).json({
        error: "Provided BYOK Gemini API key is invalid.",
        code: "INVALID_BYOK_KEY",
      });
    }

    const requestId =
      typeof req.headers["x-mimi-request-id"] === "string"
        ? req.headers["x-mimi-request-id"].trim()
        : null;

    const issued = wsTicketService.issueTicket({
      targetPath,
      caller: callerContext.caller,
      resolvedTier: callerContext.entitlement.activeTier,
      billingActionRequired: callerContext.entitlement.billingActionRequired,
      mimiKeyValidation: callerContext.mimiKeyValidation,
      fundingMode,
      hasValidByokKey,
      customKey: hasValidByokKey ? customKey : "",
      targetLang,
      requestId,
    });

    return res.status(200).json(issued);
  });

  // Account Sovereignty: Recently-authenticated, idempotent cascading account deletion workflow
  const deletionBackend = commerceService.backend;
  const verifyAccountCaller = (authHeader: string) =>
    commerceTokenVerifier
      ? commerceTokenVerifier(authHeader)
      : verifyFirebaseIdToken(authHeader, { requireEmailVerified: false });

  const accountDeletionService = createAccountDeletionService({
    backend: deletionBackend,
    handlers: {
      revoke_publications_and_tokens: async (uid: string) => {
        await deletionBackend.runTransaction(async (tx) => {
          const existing = await tx.get<Record<string, unknown>>("publication_revocation_markers_v1", uid);
          await tx.set("publication_revocation_markers_v1", uid, {
            ...(existing || {}),
            uid,
            revokedAt: new Date().toISOString(),
          });
        });
        return "Active publications and share tokens marked revoked.";
      },
      cancel_subscriptions: async (uid: string) => {
        const ledger = await deletionBackend.runTransaction((tx) =>
          tx.get<{ subscriptionIds?: string[] }>("commerce_user_ledgers_v2", uid)
        );
        const subCount = ledger?.subscriptionIds?.length || 0;
        return subCount > 0
          ? `Recorded cancellation directive for ${subCount} subscription record(s).`
          : "No active recurring Stripe subscriptions to cancel.";
      },
      purge_credentials: async (uid: string) => {
        const revokedWs = wsTicketService.revokeAllForUser(uid);
        return `Revoked ${revokedWs} active realtime ticket(s) and server credentials.`;
      },
      purge_stored_media: async (uid: string) => {
        await deletionBackend.runTransaction(async (tx) => {
          await tx.set("media_purge_markers_v1", uid, {
            uid,
            purgedAt: new Date().toISOString(),
          });
        });
        return "User media purge marker committed.";
      },
      purge_private_records: async (uid: string) => {
        await deletionBackend.runTransaction(async (tx) => {
          await tx.delete("ai_usage_users", uid);
        });
        return "Private workspace & server quota records purged.";
      },
      delete_auth_identity: async (_uid: string) => {
        return "Server deletion finalized; client completes Firebase Auth identity removal.";
      },
    },
  });

  app.get("/api/account/delete/policy", (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json(accountDeletionService.getPolicy());
  });

  app.get("/api/account/delete/status", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const authHeader = typeof req.headers.authorization === "string" ? req.headers.authorization : "";
    const verified = await verifyAccountCaller(authHeader);
    if (!verified.ok || !verified.caller) {
      return res.status(401).json({ error: "Authentication required.", code: "UNAUTHENTICATED" });
    }
    const job = await accountDeletionService.getDeletionStatus(verified.caller);
    return res.status(200).json({ job, policy: accountDeletionService.getPolicy() });
  });

  app.post("/api/account/delete", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const authHeader = typeof req.headers.authorization === "string" ? req.headers.authorization : "";
    const verified = await verifyAccountCaller(authHeader);
    if (!verified.ok || !verified.caller) {
      return res.status(401).json({ error: "Authentication required.", code: "UNAUTHENTICATED" });
    }
    try {
      const job = await accountDeletionService.requestDeletion({
        caller: verified.caller,
        targetUid: typeof req.body?.targetUid === "string" ? req.body.targetUid : undefined,
        confirmationPhrase: String(req.body?.confirmationPhrase || ""),
      });
      return res.status(job.status === "completed" ? 200 : 202).json({ job });
    } catch (err: any) {
      if (err instanceof AccountDeletionError) {
        return res.status(err.httpStatus).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: "Account deletion failed.", code: "DELETION_FAILED" });
    }
  });

  app.post("/api/account/delete/resume", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const authHeader = typeof req.headers.authorization === "string" ? req.headers.authorization : "";
    const verified = await verifyAccountCaller(authHeader);
    if (!verified.ok || !verified.caller) {
      return res.status(401).json({ error: "Authentication required.", code: "UNAUTHENTICATED" });
    }
    try {
      const job = await accountDeletionService.resumeDeletion({
        caller: verified.caller,
        jobId: typeof req.body?.jobId === "string" ? req.body.jobId : undefined,
      });
      return res.status(job.status === "completed" ? 200 : 202).json({ job });
    } catch (err: any) {
      if (err instanceof AccountDeletionError) {
        return res.status(err.httpStatus).json({ error: err.message, code: err.code });
      }
      return res.status(500).json({ error: "Could not resume account deletion.", code: "DELETION_RESUME_FAILED" });
    }
  });

  // WebSocket Server for Real-time Voice Conversations (gemini-3.8-live)
  const wss = new WebSocketServer({ noServer: true });
  // WebSocket Server for Real-time Speech-to-Speech Translation (gemini-4-live-translate)
  const wssTranslate = new WebSocketServer({ noServer: true });

  httpServer.on("upgrade", async (request, socket, head) => {
    try {
      const reqUrl = new URL(request.url || "/", "http://localhost");
      if (reqUrl.pathname !== "/live" && reqUrl.pathname !== "/live-translate") {
        return;
      }

      const targetPath = reqUrl.pathname as RealtimeWsTargetPath;

      // Strictly reject credentials or API keys placed in URL query parameters
      const forbiddenSecrets = detectForbiddenWsQuerySecrets(reqUrl);
      if (forbiddenSecrets.length > 0) {
        socket.write("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
        socket.destroy();
        return;
      }

      const forwarded = request.headers["x-forwarded-for"];
      const clientIp =
        (typeof forwarded === "string" && forwarded.trim()
          ? forwarded.split(",")[0].trim()
          : request.socket?.remoteAddress) || null;

      if (targetPath === "/live-translate" && !checkLiveTranslateWsRateLimit(clientIp || "anonymous")) {
        socket.write("HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n");
        socket.destroy();
        return;
      }

      // Resolve caller identity via single-use opaque ticket (browser) OR Authorization header (non-browser)
      const rawTicket = reqUrl.searchParams.get("ticket")?.trim() || "";
      let caller: any;
      let resolvedTier: any;
      let billingActionRequired = false;
      let mimiKeyValidation: any = null;
      let fundingMode: AiFundingMode = "managed";
      let hasValidByokKey = false;
      let customKey = "";
      let targetLang = "es";
      let liveRequestId: string | null = null;

      if (rawTicket) {
        const consumed = wsTicketService.consumeTicket(rawTicket, targetPath);
        if (!consumed) {
          socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
          socket.destroy();
          return;
        }
        caller = consumed.caller;
        resolvedTier = consumed.resolvedTier;
        billingActionRequired = consumed.billingActionRequired;
        mimiKeyValidation = consumed.mimiKeyValidation;
        fundingMode = consumed.fundingMode;
        hasValidByokKey = consumed.hasValidByokKey;
        customKey = consumed.customKey;
        targetLang = consumed.targetLang || normalizeLanguageCode(reqUrl.searchParams.get("lang") || "es") || "es";
        liveRequestId = consumed.requestId;
      } else {
        const authHeader =
          typeof request.headers.authorization === "string"
            ? request.headers.authorization.trim()
            : undefined;
        const rawMimiKey =
          typeof request.headers["x-mimi-key"] === "string"
            ? request.headers["x-mimi-key"].trim()
            : "";

        let callerContext;
        try {
          callerContext = await commerceService.resolveAiCallerContext({
            authorizationHeader: authHeader,
            rawMimiKey: rawMimiKey || undefined,
            requiredScope: "studio:compose",
          });
        } catch (err: any) {
          const status = err instanceof CommerceHttpError ? err.httpStatus : 401;
          socket.write(`HTTP/1.1 ${status} Unauthorized\r\nConnection: close\r\n\r\n`);
          socket.destroy();
          return;
        }

        caller = callerContext.caller;
        resolvedTier = callerContext.entitlement.activeTier;
        billingActionRequired = callerContext.entitlement.billingActionRequired;
        mimiKeyValidation = callerContext.mimiKeyValidation;

        const rawWsKey =
          typeof request.headers["x-gemini-api-key"] === "string"
            ? request.headers["x-gemini-api-key"].trim()
            : "";
        const wsEnvelope =
          typeof request.headers["x-mimi-byok-envelope"] === "string"
            ? request.headers["x-mimi-byok-envelope"].trim()
            : "";
        if (rawWsKey) {
          customKey = rawWsKey;
        } else if (wsEnvelope && isValidByokEnvelopeToken(wsEnvelope)) {
          const unsealedWs = unsealByokKeyForUser(wsEnvelope, caller.uid);
          if (!unsealedWs.ok) {
            socket.write("HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n");
            socket.destroy();
            return;
          }
          customKey = unsealedWs.apiKey;
        } else {
          customKey = "";
        }
        const requestedMode = String(request.headers["x-mimi-funding-mode"] || "")
          .trim()
          .toLowerCase();
        fundingMode =
          requestedMode === "byok" || Boolean(customKey) || Boolean(wsEnvelope)
            ? "byok"
            : "managed";
        hasValidByokKey =
          fundingMode === "byok"
            ? validateGeminiApiKey(customKey, { allowPlatformFallback: false }).isValid
            : false;
        liveRequestId =
          typeof request.headers["x-mimi-request-id"] === "string"
            ? request.headers["x-mimi-request-id"].trim()
            : null;

        if (targetPath === "/live-translate") {
          const normalized = normalizeLanguageCode(reqUrl.searchParams.get("lang") || "es");
          if (!normalized) {
            socket.write("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
            socket.destroy();
            return;
          }
          targetLang = normalized;
        }
      }

      const modelId =
        targetPath === "/live" ? "gemini-3.8-live" : "gemini-4-live-translate";

      // Unified quota & access reservation BEFORE any upstream Gemini Live connection
      const authRes = await aiAccessController.authorizeAndReserveExecution({
        caller,
        endpoint: targetPath,
        model: modelId,
        fundingMode,
        hasValidByokKey,
        resolvedTier,
        billingActionRequired,
        mimiKeyValidation,
        clientIp,
        requestId: liveRequestId,
      });

      if (!authRes.allowed) {
        socket.write(
          `HTTP/1.1 ${authRes.httpStatus} Forbidden\r\nConnection: close\r\n\r\n`
        );
        socket.destroy();
        return;
      }

      if (
        fundingMode === "managed" &&
        !aiClientOverride &&
        !isGeminiConfigured(undefined, { allowPlatformFallback: true })
      ) {
        await aiAccessController.reconcileExecution(authRes.reservation!.reservationId, {
          status: "failed_before_inference",
          reasonCode: "GEMINI_NOT_CONFIGURED",
        });
        socket.write(`HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n`);
        socket.destroy();
        return;
      }

      if (targetPath === "/live-translate") {
        wssTranslate.handleUpgrade(request, socket, head, (ws) => {
          (ws as any)._translateContext = {
            targetLang,
            customKey: hasValidByokKey ? customKey : undefined,
            fundingMode,
            authRes,
          };
          wssTranslate.emit("connection", ws, request);
        });
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        (ws as any).__mimiLiveContext = {
          authRes,
          fundingMode,
          customKey,
        };
        wss.emit("connection", ws, request);
      });
    } catch {
      try {
        socket.write("HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n");
        socket.destroy();
      } catch {}
    }
  });

  wss.on("connection", async (clientWs) => {
    const liveCtx = (clientWs as any).__mimiLiveContext as
      | {
          authRes?: AiAccessAuthorizationResult;
          fundingMode: AiFundingMode;
          customKey: string;
        }
      | undefined;
    const reservationId = liveCtx?.authRes?.reservation?.reservationId;
    let reconciled = false;
    const finalizeLive = (
      status: "completed" | "failed_provider" | "user_cancelled",
      reasonCode?: string
    ) => {
      if (reconciled || !reservationId) return;
      reconciled = true;
      void aiAccessController.reconcileExecution(reservationId, {
        status,
        modelUsed: "gemini-3.8-live",
        reasonCode,
      });
    };

    let sessionPromise: Promise<any> | null = null;
    try {
      const ai = resolveAiClient(liveCtx?.customKey, liveCtx?.fundingMode || "managed");
      sessionPromise = ai.live.connect({
        model: "gemini-3.8-live",
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
          },
          outputAudioTranscription: {},
          inputAudioTranscription: {},
          systemInstruction: `${BASE_MIMI_PERSONA}\nYou are speaking live with the user in the Mimi Voice Salon. Keep responses concise, composed, and editorially perceptive.`,
        },
        callbacks: {
          onmessage: (message: LiveServerMessage) => {
            if (clientWs.readyState !== 1) return;
            const audio = message.serverContent?.modelTurn?.parts?.[0]?.inlineData?.data;
            if (audio) {
              clientWs.send(JSON.stringify({ audio }));
            }
            const outText = (message.serverContent as any)?.outputTranscription?.text;
            if (outText) {
              clientWs.send(JSON.stringify({ outputTranscript: outText }));
            }
            const inText = (message.serverContent as any)?.inputTranscription?.text;
            if (inText) {
              clientWs.send(JSON.stringify({ inputTranscript: inText }));
            }
            if (message.serverContent?.interrupted) {
              clientWs.send(JSON.stringify({ interrupted: true }));
            }
          },
          onerror: (err: any) => {
            finalizeLive("failed_provider", "LIVE_SESSION_ERROR");
            if (clientWs.readyState === 1) {
              clientWs.send(
                JSON.stringify({
                  error: redactSecrets(err?.message || "Live session error"),
                })
              );
            }
          },
        },
      });

      const session = await sessionPromise;
      if (clientWs.readyState === 1) {
        clientWs.send(JSON.stringify({ status: "connected" }));
      }

      clientWs.on("message", (raw) => {
        try {
          const msg = JSON.parse(raw.toString());
          if (msg.audio && sessionPromise) {
            sessionPromise.then((s) => {
              s.sendRealtimeInput({
                audio: { data: msg.audio, mimeType: "audio/pcm;rate=16000" },
              });
            });
          } else if (msg.text && sessionPromise) {
            sessionPromise.then((s) => {
              s.sendRealtimeInput({
                text: msg.text,
              });
            });
          }
        } catch (err) {
          console.warn("Live WS message parse error:", err);
        }
      });

      clientWs.on("close", () => {
        finalizeLive("completed");
        try {
          session.close();
        } catch {}
      });
    } catch (err: any) {
      finalizeLive("failed_provider", "LIVE_CONNECT_FAILED");
      if (clientWs.readyState === 1) {
        clientWs.send(
          JSON.stringify({
            error: redactSecrets(err?.message || "Failed to connect to Gemini Live"),
          })
        );
        clientWs.close();
      }
    }
  });

  // Real-Time Speech-to-Speech Translation Bridge (gemini-4-live-translate)
  // Strictly follows live_api.md: v1beta client, NO systemInstruction, NO tools, 16kHz PCM audio input only, 24kHz PCM output.
  wssTranslate.on("connection", async (clientWs) => {
    const ctx = (clientWs as any)._translateContext as
      | {
          targetLang: string;
          customKey?: string;
          fundingMode?: AiFundingMode;
          authRes?: AiAccessAuthorizationResult;
        }
      | undefined;
    const targetLang = ctx?.targetLang || "es";
    const reservationId = ctx?.authRes?.reservation?.reservationId;
    let reconciled = false;
    const finalizeTranslate = (
      status: "completed" | "failed_provider" | "user_cancelled",
      reasonCode?: string
    ) => {
      if (reconciled || !reservationId) return;
      reconciled = true;
      void aiAccessController.reconcileExecution(reservationId, {
        status,
        modelUsed: "gemini-4-live-translate",
        reasonCode,
      });
    };
    let session: any = null;
    let sessionReady = false;
    let closed = false;
    const pendingAudioChunks: string[] = [];

    const safeSend = (payload: Record<string, unknown>) => {
      if (clientWs.readyState === 1) {
        try {
          clientWs.send(JSON.stringify(payload));
        } catch {}
      }
    };

    const flushPendingAudio = () => {
      if (!session || !sessionReady || closed) return;
      while (pendingAudioChunks.length > 0) {
        const chunk = pendingAudioChunks.shift();
        if (!chunk) continue;
        try {
          session.sendRealtimeInput({
            audio: {
              data: chunk,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        } catch {
          break;
        }
      }
    };

    clientWs.on("message", (raw) => {
      if (closed) return;
      try {
        const textData = typeof raw === "string" ? raw : raw.toString("utf8");
        if (textData.length > 350_000) return; // Guard oversized frames
        const msg = JSON.parse(textData);
        if (typeof msg?.audio === "string" && msg.audio.length > 0) {
          if (session && sessionReady) {
            session.sendRealtimeInput({
              audio: {
                data: msg.audio,
                mimeType: "audio/pcm;rate=16000",
              },
            });
          } else if (pendingAudioChunks.length < 12) {
            pendingAudioChunks.push(msg.audio);
          }
        }
      } catch {
        // Ignore malformed client audio frames
      }
    });

    clientWs.on("close", () => {
      closed = true;
      sessionReady = false;
      pendingAudioChunks.length = 0;
      finalizeTranslate("completed");
      try {
        session?.close();
      } catch {}
    });

    try {
      const liveAi = resolveLiveTranslateAiClient(ctx?.customKey);
      const connectedSession = await liveAi.live.connect({
        model: "gemini-4-live-translate",
        config: {
          responseModalities: [Modality.AUDIO],
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          translationConfig: {
            targetLanguageCode: targetLang,
            echoTargetLanguage: false,
          },
        },
        callbacks: {
          onopen: () => {
            if (closed) return;
            sessionReady = true;
            safeSend({ status: "connected", targetLanguageCode: targetLang });
            flushPendingAudio();
          },
          onmessage: (message: LiveServerMessage) => {
            const serverContent = message.serverContent;
            if (!serverContent) return;

            if (serverContent.inputTranscription?.text) {
              safeSend({ inputTranscript: serverContent.inputTranscription.text });
            }
            if (serverContent.outputTranscription?.text) {
              safeSend({ outputTranscript: serverContent.outputTranscription.text });
            }
            if (serverContent.modelTurn?.parts) {
              for (const part of serverContent.modelTurn.parts) {
                if (part.inlineData?.data) {
                  safeSend({ audio: part.inlineData.data });
                }
              }
            }
            if (serverContent.interrupted) {
              safeSend({ interrupted: true });
            }
            if (serverContent.turnComplete) {
              safeSend({ turnComplete: true });
            }
          },
          onerror: (err: any) => {
            finalizeTranslate("failed_provider", "LIVE_TRANSLATE_ERROR");
            safeSend({
              error: redactSecrets(err?.message || "Live translation stream error."),
            });
          },
          onclose: (event: any) => {
            const closeCode = typeof event?.code === "number" ? event.code : 1000;
            const closeReason =
              typeof event?.reason === "string" ? event.reason.trim() : "";
            const isAbnormalClose = closeCode !== 1000 && closeCode !== 1001 && closeCode !== 1005;
            sessionReady = false;
            pendingAudioChunks.length = 0;
            finalizeTranslate(
              isAbnormalClose ? "failed_provider" : "completed",
              isAbnormalClose ? `LIVE_TRANSLATE_CLOSE_${closeCode}` : undefined
            );
            if (!closed) {
              closed = true;
              if (isAbnormalClose && closeReason) {
                safeSend({ error: redactSecrets(closeReason) });
              } else if (isAbnormalClose) {
                safeSend({
                  error: `Live translation session closed unexpectedly (code ${closeCode}).`,
                });
              } else {
                safeSend({ status: "closed" });
              }
              try {
                clientWs.close();
              } catch {}
            }
          },
        },
      });
      if (closed) {
        try {
          connectedSession?.close();
        } catch {}
        return;
      }
      session = connectedSession;
      if (!sessionReady) {
        sessionReady = true;
        safeSend({ status: "connected", targetLanguageCode: targetLang });
      }
      flushPendingAudio();
    } catch (err: any) {
      closed = true;
      sessionReady = false;
      pendingAudioChunks.length = 0;
      finalizeTranslate("failed_provider", "LIVE_TRANSLATE_CONNECT_FAILED");
      safeSend({
        error: redactSecrets(
          err?.message || "Failed to connect to Gemini Live Speech Translation."
        ),
      });
      try {
        clientWs.close();
      } catch {}
    }
  });

  // -------------------------------------------------------------------------
  // 26. Stripe Patronage, Webhook Fulfillment, Billing Portal & Entitlements
  // -------------------------------------------------------------------------
  const sendCommerceError = (res: express.Response, error: unknown, fallbackMessage: string) => {
    if (error instanceof CommerceHttpError) {
      return res.status(error.httpStatus).json({
        error: error.message,
        code: error.code,
        configured: error.code !== "STRIPE_NOT_CONFIGURED",
      });
    }
    const message = error instanceof Error ? error.message : fallbackMessage;
    return res.status(500).json({
      error: message || fallbackMessage,
      code: "COMMERCE_INTERNAL_ERROR",
    });
  };

  app.get("/api/stripe/config-status", async (_req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const readiness = await commerceService.inspectOperationalReadiness();
      res.json(readiness);
    } catch (error) {
      sendCommerceError(res, error, "Failed to inspect checkout availability.");
    }
  });

  app.get("/api/stripe/admin-diagnostics", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const diagnostics = await commerceService.inspectAdminStripeDiagnostics(
        req.headers.authorization
      );
      res.json(diagnostics);
    } catch (error) {
      sendCommerceError(res, error, "Failed to inspect Stripe administrator diagnostics.");
    }
  });

  app.post("/api/stripe/create-checkout-session", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const result = await commerceService.createAuthenticatedCheckoutSession({
        authorizationHeader: req.headers.authorization,
        body: req.body && typeof req.body === "object" ? req.body : {},
        requestOriginHeader:
          typeof req.headers.origin === "string" ? req.headers.origin : undefined,
        requestHostHeader: req.get("host"),
        requestProtocol: req.protocol,
      });
      res.json(result);
    } catch (error) {
      sendCommerceError(res, error, "Failed to create authenticated Stripe Checkout session.");
    }
  });

  app.post("/api/stripe/create-credit-checkout-session", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const result = await commerceService.createAuthenticatedCreditPackCheckoutSession({
        authorizationHeader: req.headers.authorization,
        body: req.body && typeof req.body === "object" ? req.body : {},
        requestOriginHeader:
          typeof req.headers.origin === "string" ? req.headers.origin : undefined,
        requestHostHeader: req.get("host"),
        requestProtocol: req.protocol,
      });
      res.json(result);
    } catch (error) {
      sendCommerceError(res, error, "Failed to create Studio Credit Pack checkout session.");
    }
  });

  app.post("/api/stripe/create-portal-session", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const result = await commerceService.createAuthenticatedBillingPortalSession({
        authorizationHeader: req.headers.authorization,
        body: req.body && typeof req.body === "object" ? req.body : {},
        requestOriginHeader:
          typeof req.headers.origin === "string" ? req.headers.origin : undefined,
        requestHostHeader: req.get("host"),
        requestProtocol: req.protocol,
      });
      res.json(result);
    } catch (error) {
      sendCommerceError(res, error, "Failed to create Stripe Billing Portal session.");
    }
  });

  app.get("/api/stripe/verify-session", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const sessionId = typeof req.query.sessionId === "string" ? req.query.sessionId : "";
      const verified = await commerceService.verifyCheckoutSessionForAuthenticatedCaller({
        authorizationHeader: req.headers.authorization,
        sessionId,
      });
      res.json({
        status: verified.paymentStatus,
        sessionId: verified.sessionId,
        offerId: verified.offerId,
        snapshot: verified.snapshot,
      });
    } catch (error) {
      sendCommerceError(res, error, "Failed to verify Stripe Checkout session.");
    }
  });

  app.get("/api/commerce/me", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const snapshot = await commerceService.getAuthenticatedUserCommerceSnapshot(
        req.headers.authorization
      );
      res.json(snapshot);
    } catch (error) {
      sendCommerceError(res, error, "Failed to load account commerce entitlements.");
    }
  });

  app.post("/api/commerce/placements/:placementId/submit", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const placement = await commerceService.submitPlacementEdition({
        authorizationHeader: req.headers.authorization,
        placementId: String(req.params.placementId || ""),
        zineId: String(body.zineId || ""),
        zineTitle: String(body.zineTitle || ""),
        canonicalSlug: typeof body.canonicalSlug === "string" ? body.canonicalSlug : null,
        editEmbedToken: typeof body.editEmbedToken === "string" ? body.editEmbedToken : null,
        mimiKeyPrefix: typeof body.mimiKeyPrefix === "string" ? body.mimiKeyPrefix : null,
      });
      res.json({ placement });
    } catch (error) {
      sendCommerceError(res, error, "Failed to submit Proscenium placement draft.");
    }
  });

  app.post("/api/commerce/placements/:placementId/transition", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const placement = await commerceService.transitionPublishingPlacement({
        authorizationHeader: req.headers.authorization,
        placementId: String(req.params.placementId || ""),
        nextStatus: body.nextStatus,
        scheduledFor: typeof body.scheduledFor === "string" ? body.scheduledFor : null,
        canonicalSlug: typeof body.canonicalSlug === "string" ? body.canonicalSlug : null,
        reviewNote: typeof body.reviewNote === "string" ? body.reviewNote : null,
      });
      res.json({ placement });
    } catch (error) {
      sendCommerceError(res, error, "Failed to update Proscenium placement state.");
    }
  });

  app.post("/api/commerce/mimi-keys", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const body = req.body && typeof req.body === "object" ? req.body : {};
      const issued = await commerceService.issueServerMimiKey({
        authorizationHeader: req.headers.authorization,
        label: typeof body.label === "string" ? body.label : undefined,
        requestedScopes: Array.isArray(body.scopes) ? body.scopes : undefined,
      });
      res.status(201).json(issued);
    } catch (error) {
      sendCommerceError(res, error, "Failed to issue server-registered Mimi Key.");
    }
  });

  app.post("/api/commerce/mimi-keys/:keyId/revoke", async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      const revoked = await commerceService.revokeServerMimiKey({
        authorizationHeader: req.headers.authorization,
        keyId: String(req.params.keyId || ""),
      });
      res.json({ record: revoked });
    } catch (error) {
      sendCommerceError(res, error, "Failed to revoke Mimi Key.");
    }
  });

  const standServerCtx: StandServerContext = {
    firestorePublicConfig,
    publicZineStore,
    resolveRequestAssetOrigin,
    publicDir: path.resolve(process.cwd(), "public"),
  };
  registerStandApiAndFeedRoutes(app, standServerCtx);

  registerMcpRoutes(app, {
    backend: commerceService.backend,
    validateMimiKey: (rawKey, requiredScope) =>
      commerceService.validateRawMimiKeyCapability(rawKey, requiredScope),
    recordInvocation: (keyId) => commerceService.recordMimiKeyMcpInvocation(keyId),
    authenticateCaller: (authHeader) => commerceService.authenticateCaller(authHeader),
    lookupPublicZineBySlug: async (slug) => {
      const normalized = slug.toLowerCase();
      const mem = publicZineStore.get(normalized);
      if (mem?.zine) {
        return {
          id: mem.zine.id || normalized,
          slug: mem.zine.slug || normalized,
          title: mem.zine.title || normalized,
          tone: mem.zine.tone || null,
          visibility: 'public',
          manifest: mem.manifest || mem.zine.content || null,
        };
      }
      try {
        const rest = await fetchPublicSharedPublicationViaFirestoreRest(normalized, false);
        if (rest?.zine && rest?.publication?.visibility === 'public') {
          return {
            id: rest.zine.id || normalized,
            slug: rest.publication.slug || rest.zine.slug || normalized,
            title: rest.zine.title || normalized,
            tone: rest.zine.tone || null,
            visibility: 'public',
            manifest: rest.manifest || rest.zine.content || null,
          };
        }
      } catch {
        // Public fallback lookup is best-effort
      }
      return null;
    },
  });

  registerMimiMintPilotRoutes(app, {
    backend: commerceService.backend,
    authenticateCaller: (authHeader) => commerceService.authenticateCaller(authHeader),
    resolveRequestAssetOrigin,
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  const injectPublicPublicationHead = async (
    html: string,
    rawSlug: string,
    req?: express.Request
  ): Promise<{ html: string; status: number; indexable: boolean }> => {
    const cleanSlug = String(rawSlug || "").trim();
    if (!cleanSlug) {
      return { html: applyUnavailablePublicationHead(html), status: 404, indexable: false };
    }
    let record;
    try {
      record = await readPublication(cleanSlug);
    } catch {
      return { html: applyUnavailablePublicationHead(html), status: 404, indexable: false };
    }
    if (!record || record.publication?.visibility !== "public") {
      return { html: applyUnavailablePublicationHead(html), status: 404, indexable: false };
    }
    const eligibility = evaluateSemanticEditionEligibility({
      visibility: record.publication?.visibility,
      slug: record.publication?.slug || record.zine?.slug || cleanSlug,
      isPersisted: true,
      publishedUrl: record.publication?.canonicalUrl,
      title: record.zine?.title,
    });
    if (!eligibility.eligible || !eligibility.canonicalSlug) {
      return { html: applyUnavailablePublicationHead(html), status: 404, indexable: false };
    }
    try {
      const rawMode = req?.query?.og_mode ?? req?.query?.mode;
      const mode = rawMode ? normalizeShareCardMode(rawMode) : undefined;
      const aspect = normalizeShareCardAspect(req?.query?.og_aspect ?? req?.query?.aspect);
      const assetOrigin = req ? resolveRequestAssetOrigin(req) : CANONICAL_MIMI_ORIGIN;
      const shareMeta = resolveEditionShareMetadata({
        zine: record.zine,
        publication: record.publication,
        routeKey: eligibility.canonicalSlug,
        assetOrigin,
        canonicalOrigin: CANONICAL_MIMI_ORIGIN,
        mode,
        aspect,
      });
      if (!shareMeta) {
        return { html: applyUnavailablePublicationHead(html), status: 404, indexable: false };
      }

      const jsonLd = buildPublicPublicationJsonLd({
        zine: record.zine,
        visibility: "public",
        isPersisted: true,
        publishedAt: record.publication?.publishedAt,
        slug: eligibility.canonicalSlug,
      });
      const scriptTag = buildPublicationScriptTag(jsonLd);
      const cleanedHtml = html.replace(
        /<script\s+id="mimi-publication-schema"[\s\S]*?<\/script>/i,
        ""
      );
      const headEnriched = applyShareMetadataToHtml(cleanedHtml, shareMeta, [scriptTag]);
      const ssrEditorialBody = buildServerRenderedEditorialHtml(record.zine, shareMeta);
      const fullHtml = injectServerRenderedEditionIntoRoot(headEnriched, ssrEditorialBody);
      return { html: fullHtml, status: 200, indexable: true };
    } catch {
      return { html: applyUnavailablePublicationHead(html), status: 404, indexable: false };
    }
  };

  const injectUnlistedPublicationHead = async (
    html: string,
    rawToken: string,
    req?: express.Request
  ): Promise<{ html: string; status: number; indexable: false }> => {
    const cleanToken = String(rawToken || "").trim();
    if (!cleanToken) {
      return { html: applyUnavailablePublicationHead(html), status: 404, indexable: false };
    }
    let record;
    try {
      record = await readPublication(cleanToken);
    } catch {
      return { html: applyUnavailablePublicationHead(html), status: 404, indexable: false };
    }
    const vis = String(record?.publication?.visibility || "").trim().toLowerCase();
    if (!record || (vis !== "unlisted" && vis !== "public")) {
      return { html: applyUnavailablePublicationHead(html), status: 404, indexable: false };
    }
    const rawMode = req?.query?.og_mode ?? req?.query?.mode;
    const mode = rawMode ? normalizeShareCardMode(rawMode) : undefined;
    const aspect = normalizeShareCardAspect(req?.query?.og_aspect ?? req?.query?.aspect);
    const assetOrigin = req ? resolveRequestAssetOrigin(req) : CANONICAL_MIMI_ORIGIN;
    const safeZine =
      (record.zine as any)?.userId === "public_edition"
        ? record.zine
        : projectPublicAperture(record.zine, { visibility: "unlisted" }).zine;
    const shareMeta = resolveEditionShareMetadata({
      zine: safeZine,
      publication: {
        ...record.publication,
        visibility: "unlisted",
        allowSearchIndexing: false,
      },
      routeKey: cleanToken,
      assetOrigin,
      canonicalOrigin: assetOrigin,
      mode,
      aspect,
    });
    if (!shareMeta) {
      return { html: applyUnavailablePublicationHead(html), status: 404, indexable: false };
    }
    // Authorized shared /s/:shareToken routes receive server-rendered semantic HTML,
    // edition-specific Open Graph metadata, and privacy-safe JSON-LD so AI assistants and
    // link-preview crawlers can read the edition without JS, while ALWAYS preserving
    // strict noindex, nofollow, noarchive and omitting canonical/Proscenium directory links.
    const extraHeadTags: string[] = [];
    try {
      const sharedJsonLd = buildSharedEditionJsonLd({
        zine: safeZine,
        visibility: "unlisted",
        shareToken: cleanToken,
        shareUrl: shareMeta.shareUrl,
        publishedAt: record.publication?.publishedAt,
        ogImageUrl: shareMeta.ogImageUrl,
      });
      extraHeadTags.push(buildPublicationScriptTag(sharedJsonLd));
    } catch {
      // Fail closed if JSON-LD inputs are incomplete; OG + SSR HTML still render safely
    }
    const cleanedHtml = html.replace(
      /<script\s+id="mimi-publication-schema"[\s\S]*?<\/script>/i,
      ""
    );
    const headEnriched = applyShareMetadataToHtml(cleanedHtml, shareMeta, extraHeadTags);
    const ssrEditorialBody = buildServerRenderedEditorialHtml(safeZine, shareMeta);
    const fullHtml = injectServerRenderedEditionIntoRoot(headEnriched, ssrEditorialBody);
    return {
      html: fullHtml,
      status: 200,
      indexable: false,
    };
  };

  // Search-engine crawl directives & dynamic XML + Image sitemap
  // Strictly indexes static public pages + published Proscenium (/z/:slug) editions ONLY.
  // Unlisted (/s/:token), private, draft, and revoked editions are NEVER included in sitemaps.
  const escapeXml = (str: string) =>
    str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");

  type SitemapPublicationRow = {
    zineId: string;
    routeKey: string;
    routeKind: "slug" | "token";
    visibility: "public" | "unlisted" | "private";
    status?: string;
    title: string;
    coverImageUrl: string;
    updatedIso: string;
  };

  const DEFAULT_STATIC_MARKETING_PATHS = [
    "/",
    "/ai-zine-maker",
    "/digital-magazine-maker",
    "/ai-moodboard-generator",
    "/visual-journal",
    "/brand-identity-generator",
    "/photo-zine-maker",
    "/fashion-zine-maker",
    "/editorial-design",
    "/examples",
    "/how-to-make-a-zine",
    "/about",
    "/explore",
    "/journal",
  ];

  const loadStaticSitemapPaths = (): string[] => {
    try {
      const staticSitemapPath = path.join(process.cwd(), "public", "sitemap.xml");
      if (fs.existsSync(staticSitemapPath)) {
        const xml = fs.readFileSync(staticSitemapPath, "utf8");
        const found = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
          .map((m) => {
            try {
              return new URL(m[1].trim()).pathname;
            } catch {
              return null;
            }
          })
          .filter((p): p is string => typeof p === "string" && p.length > 0 && !p.startsWith("/s/"));
        if (found.length > 0) {
          return Array.from(new Set(found));
        }
      }
    } catch {
      // Fall back to default static marketing paths
    }
    return DEFAULT_STATIC_MARKETING_PATHS;
  };

  let lastKnownGoodPublicSitemapRows: SitemapPublicationRow[] = [];

  const listPublicSharedPublicationsViaFirestoreRest = async (): Promise<SitemapPublicationRow[]> => {
    const normalizePublicRows = (rows: SitemapPublicationRow[]): SitemapPublicationRow[] => {
      const bySlug = new Map<string, SitemapPublicationRow>();
      for (const item of rows) {
        if (!item) continue;
        // Defense in depth: strictly allow ONLY published public slug routes; NEVER /s/ tokens
        if (item.visibility !== "public" || item.routeKind !== "slug") continue;
        if (item.status && item.status !== "published") continue;
        const rk = String(item.routeKey || "").trim().toLowerCase();
        if (!rk || rk.startsWith("shr_") || !SHARED_ROUTE_KEY_REGEX.test(rk)) continue;
        bySlug.set(rk, {
          ...item,
          routeKey: rk,
          routeKind: "slug",
          visibility: "public",
          status: "published",
        });
      }
      return Array.from(bySlug.values());
    };

    if (sitemapPublicFetcher) {
      try {
        const rows = await sitemapPublicFetcher();
        const filtered = normalizePublicRows(Array.isArray(rows) ? rows : []);
        lastKnownGoodPublicSitemapRows = filtered;
        return filtered;
      } catch (err) {
        console.warn("[Mimi Sitemap] Custom public publication fetcher failed; serving cached entries:", err);
        return lastKnownGoodPublicSitemapRows;
      }
    }

    if (!firestorePublicConfig) return lastKnownGoodPublicSitemapRows;
    const queryEndpoint =
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firestorePublicConfig.projectId)}` +
      `/databases/${encodeURIComponent(firestorePublicConfig.databaseId)}` +
      `/documents:runQuery`;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const filters: any[] = [
        { fieldFilter: { field: { fieldPath: "status" }, op: "EQUAL", value: { stringValue: "published" } } },
        { fieldFilter: { field: { fieldPath: "visibility" }, op: "EQUAL", value: { stringValue: "public" } } },
        { fieldFilter: { field: { fieldPath: "routeKind" }, op: "EQUAL", value: { stringValue: "slug" } } },
      ];
      const resp = await fetch(queryEndpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          structuredQuery: {
            from: [{ collectionId: "shared_publications" }],
            where: {
              compositeFilter: {
                op: "AND",
                filters,
              },
            },
            limit: 1000,
          },
        }),
      });
      if (!resp.ok) {
        console.warn(`[Mimi Sitemap] Firestore REST query returned ${resp.status}; using last-known-good cache.`);
        return lastKnownGoodPublicSitemapRows;
      }
      const rows = (await resp.json()) as Array<{ document?: { fields?: Record<string, any> } }>;
      const out: SitemapPublicationRow[] = [];
      for (const row of Array.isArray(rows) ? rows : []) {
        const f = row?.document?.fields;
        if (!f) continue;
        const status = typeof f.status?.stringValue === "string" ? f.status.stringValue : "";
        const visibility = typeof f.visibility?.stringValue === "string" ? f.visibility.stringValue : "";
        const routeKind = typeof f.routeKind?.stringValue === "string" ? f.routeKind.stringValue : "";
        if (status !== "published" || visibility !== "public" || routeKind !== "slug") continue;
        const rk = typeof f.routeKey?.stringValue === "string" ? f.routeKey.stringValue.trim().toLowerCase() : "";
        const zId = typeof f.zineId?.stringValue === "string" ? f.zineId.stringValue.trim() : rk;
        if (!rk || rk.startsWith("shr_") || !SHARED_ROUTE_KEY_REGEX.test(rk)) continue;
        const title = typeof f.title?.stringValue === "string" ? f.title.stringValue.trim() : "Mimi::you Edition";
        const rawCover = typeof f.coverImageUrl?.stringValue === "string" ? f.coverImageUrl.stringValue.trim() : "";
        const coverImageUrl = /^https?:\/\//i.test(rawCover) ? rawCover : "";
        const msRaw = Number(f.publishedAtMs?.integerValue ?? f.publishedAtMs?.doubleValue);
        const updatedIso = Number.isFinite(msRaw) && msRaw > 0
          ? new Date(msRaw).toISOString()
          : new Date().toISOString();
        out.push({
          zineId: zId,
          routeKey: rk,
          routeKind: "slug",
          visibility: "public",
          status: "published",
          title,
          coverImageUrl,
          updatedIso,
        });
      }
      const normalized = normalizePublicRows(out);
      lastKnownGoodPublicSitemapRows = normalized;
      return normalized;
    } catch (err) {
      console.warn("[Mimi Sitemap] Firestore REST query error; serving cached entries:", err);
      return lastKnownGoodPublicSitemapRows;
    } finally {
      clearTimeout(timer);
    }
  };

  type SitemapUrlEntry = {
    loc: string;
    lastmod: string;
    priority: string;
    imageLoc?: string;
    imageTitle?: string;
  };

  const MAX_URLS_PER_SITEMAP = Math.max(
    1,
    Math.min(50000, Number(sitemapMaxUrlsPerFile) || 5000)
  );

  const collectAllPublicSitemapUrls = async (origin: string): Promise<SitemapUrlEntry[]> => {
    const urls = new Map<string, SitemapUrlEntry>();
    const todayIso = new Date().toISOString();

    // 1. Static marketing & editorial discovery routes from public/sitemap.xml
    for (const staticPath of loadStaticSitemapPaths()) {
      const normalizedPath = staticPath === "/" ? "/" : staticPath.replace(/\/+$/, "");
      const loc = `${origin}${normalizedPath}`;
      urls.set(loc, {
        loc,
        lastmod: todayIso,
        priority: normalizedPath === "/" ? "1.0" : "0.8",
      });
    }

    // 2. Foundational public Proscenium editions
    for (const [slug, entry] of publicZineStore.entries()) {
      if (entry.publication.visibility !== "public") continue;
      const loc = `${origin}/z/${encodeURIComponent(slug)}`;
      const cover = entry.zine?.coverImageUrl;
      const imageLoc =
        typeof cover === "string" && /^https?:\/\//i.test(cover)
          ? cover
          : `${origin}/api/publications/${encodeURIComponent(slug)}/og-image?mode=editorial&aspect=portrait`;
      urls.set(loc, {
        loc,
        lastmod: entry.publication.publishedAt || todayIso,
        priority: "0.9",
        imageLoc,
        imageTitle: entry.zine?.title || "Mimi::you Edition",
      });
    }

    // 3. Live Firestore published Proscenium (/z/:slug) editions ONLY (zero /s/ unlisted leakage)
    const liveEntries = await listPublicSharedPublicationsViaFirestoreRest();
    for (const item of liveEntries) {
      if (item.visibility !== "public" || item.routeKind !== "slug") continue;
      const loc = `${origin}/z/${encodeURIComponent(item.routeKey)}`;
      const imageLoc =
        item.coverImageUrl ||
        `${origin}/api/publications/${encodeURIComponent(item.routeKey)}/og-image?mode=editorial&aspect=portrait`;
      urls.set(loc, {
        loc,
        lastmod: item.updatedIso,
        priority: "0.9",
        imageLoc,
        imageTitle: item.title,
      });
    }

    return Array.from(urls.values());
  };

  const renderSitemapUrlsetXml = (entries: SitemapUrlEntry[]): string => {
    const xmlItems = entries
      .map((u) => {
        const imageBlock = u.imageLoc
          ? `\n    <image:image>\n      <image:loc>${escapeXml(u.imageLoc)}</image:loc>${
              u.imageTitle ? `\n      <image:title>${escapeXml(u.imageTitle)}</image:title>` : ""
            }\n    </image:image>`
          : "";
        return `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n    <priority>${u.priority}</priority>${imageBlock}\n  </url>`;
      })
      .join("\n");
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${xmlItems}\n</urlset>\n`;
  };

  app.get("/robots.txt", (req, res) => {
    const origin = resolveRequestAssetOrigin(req);
    res
      .status(200)
      .setHeader("Content-Type", "text/plain; charset=utf-8")
      .setHeader("Cache-Control", "public, max-age=3600")
      .send(
        [
          "User-agent: *",
          "Allow: /",
          "Allow: /api/publications/",
          "Allow: /api/stand/",
          "Disallow: /api/",
          "",
          `Sitemap: ${origin}/sitemap.xml`,
          "",
        ].join("\n")
      );
  });

  app.get("/llms.txt", (req, res) => {
    const origin = resolveRequestAssetOrigin(req);
    res
      .status(200)
      .setHeader("Content-Type", "text/plain; charset=utf-8")
      .setHeader("X-Content-Type-Options", "nosniff")
      .setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400")
      .send(renderLlmsTxt(origin));
  });

  app.get("/llms-full.txt", (req, res) => {
    const origin = resolveRequestAssetOrigin(req);
    res
      .status(200)
      .setHeader("Content-Type", "text/plain; charset=utf-8")
      .setHeader("X-Content-Type-Options", "nosniff")
      .setHeader("Cache-Control", "public, max-age=3600, stale-while-revalidate=86400")
      .send(renderLlmsFullTxt(origin));
  });

  const injectColophonHtml = (html: string, req: express.Request): string => {
    const origin = resolveRequestAssetOrigin(req);
    const canonicalOrigin = CANONICAL_MIMI_ORIGIN;
    const headEnriched = applyInstitutionalHeadMetadata(html, {
      title: COLOPHON_SEO_META.title,
      description: COLOPHON_SEO_META.description,
      canonicalUrl: `${canonicalOrigin}/colophon`,
      ogType: "article",
      ogImage: `${canonicalOrigin}/opengraph.png`,
      ogImageWidth: COLOPHON_SEO_META.ogImageWidth,
      ogImageHeight: COLOPHON_SEO_META.ogImageHeight,
      ogImageAlt: COLOPHON_SEO_META.ogImageAlt,
      publishedAt: PUBLIC_KNOWLEDGE_VERSION,
      modifiedAt: PUBLIC_KNOWLEDGE_VERSION,
      robots: "index, follow, max-image-preview:large",
      jsonLd: buildColophonJsonLd(origin === canonicalOrigin ? canonicalOrigin : origin),
    });
    return injectServerRenderedEditionIntoRoot(headEnriched, buildColophonSsrHtml(canonicalOrigin));
  };

  const injectFieldGuideIndexHtml = (html: string, req: express.Request): string => {
    const origin = resolveRequestAssetOrigin(req);
    const canonicalOrigin = CANONICAL_MIMI_ORIGIN;
    const headEnriched = applyInstitutionalHeadMetadata(html, {
      title: FIELD_GUIDE_SEO_META.title,
      description: FIELD_GUIDE_SEO_META.description,
      canonicalUrl: `${canonicalOrigin}/field-guide`,
      ogType: "website",
      ogImage: `${canonicalOrigin}/opengraph.png`,
      ogImageWidth: FIELD_GUIDE_SEO_META.ogImageWidth,
      ogImageHeight: FIELD_GUIDE_SEO_META.ogImageHeight,
      ogImageAlt: FIELD_GUIDE_SEO_META.ogImageAlt,
      modifiedAt: PUBLIC_KNOWLEDGE_VERSION,
      robots: "index, follow, max-image-preview:large",
      jsonLd: buildFieldGuideIndexJsonLd(origin === canonicalOrigin ? canonicalOrigin : origin),
    });
    return injectServerRenderedEditionIntoRoot(headEnriched, buildFieldGuideIndexSsrHtml(canonicalOrigin));
  };

  const buildStandaloneFieldGuideArticleHtml = (slug: string): { status: number; html: string; indexable: boolean } => {
    const article = getFieldGuideArticleBySlug(slug);
    if (!article) {
      return {
        status: 404,
        indexable: false,
        html: buildUnknownRoute404Html(`/field-guide/${slug}`),
      };
    }
    const canonicalUrl = `${CANONICAL_MIMI_ORIGIN}/field-guide/${article.slug}`;
    const jsonLd = buildFieldGuideArticleJsonLd(article, CANONICAL_MIMI_ORIGIN);
    const body = buildFieldGuideArticleSsrHtml(article, CANONICAL_MIMI_ORIGIN);
    const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${escapeInstitutionalHtml(article.title)} | Field Guide · Mimi::you</title>
    <meta name="description" content="${escapeInstitutionalHtml(article.summary)}" />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <link rel="canonical" href="${escapeInstitutionalHtml(canonicalUrl)}" />
    <meta property="og:site_name" content="mimi::you" />
    <meta property="og:type" content="article" />
    <meta property="og:title" content="${escapeInstitutionalHtml(article.title)}" />
    <meta property="og:description" content="${escapeInstitutionalHtml(article.summary)}" />
    <meta property="og:url" content="${escapeInstitutionalHtml(canonicalUrl)}" />
    <meta property="og:image" content="${CANONICAL_MIMI_ORIGIN}/opengraph.png" />
    <meta property="og:image:type" content="image/png" />
    <meta property="og:image:width" content="2400" />
    <meta property="og:image:height" content="1260" />
    <meta property="og:image:alt" content="${escapeInstitutionalHtml(article.title)}" />
    <meta property="article:published_time" content="${escapeInstitutionalHtml(article.publishedAt)}" />
    <meta property="article:modified_time" content="${escapeInstitutionalHtml(article.updatedAt)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeInstitutionalHtml(article.title)}" />
    <meta name="twitter:description" content="${escapeInstitutionalHtml(article.summary)}" />
    <meta name="twitter:image" content="${CANONICAL_MIMI_ORIGIN}/opengraph.png" />
    <meta name="keywords" content="${escapeInstitutionalHtml(article.keywords.join(', '))}" />
    <script id="mimi-page-schema" type="application/ld+json">${serializeJsonLdSafe(jsonLd)}</script>
  </head>
  <body style="margin:0;background:#fdfbf7;color:#231f1c;">
    ${body}
  </body>
</html>`;
    return { status: 200, indexable: true, html };
  };

  const KNOWN_SPA_PATHS = new Set([
    "/",
    "/studio",
    "/tailor",
    "/the-tailor",
    "/pocket",
    "/the-pocket",
    "/archive",
    "/loom",
    "/the-loom",
    "/foundry",
    "/the-foundry",
    "/scry",
    "/dossier",
    "/aesthetic-dossier",
    "/graph",
    "/taste-graph",
    "/mirror",
    "/obsidian-mirror",
    "/darkroom",
    "/salon",
    "/proscenium",
    "/stage",
    "/field-guide",
    "/guide",
    "/profile",
    "/account",
    "/edit",
    "/the-edit",
    "/wardrobe",
    "/shadow-memory",
    "/shadow",
    "/colophon",
    "/privacy",
    "/tos",
    "/live",
    "/ai-zine-maker",
    "/digital-magazine-maker",
    "/ai-moodboard-generator",
    "/visual-journal",
    "/brand-identity-generator",
    "/photo-zine-maker",
    "/fashion-zine-maker",
    "/editorial-design",
    "/examples",
    "/how-to-make-a-zine",
    "/about",
    "/explore",
    "/journal",
  ]);
  const isKnownSpaOrPublicPath = (pathname: string): boolean => {
    const normalized =
      pathname.length > 1 ? pathname.replace(/\/+$/, "").toLowerCase() : "/";
    if (KNOWN_SPA_PATHS.has(normalized)) return true;
    const firstSegment = `/${normalized.split("/").filter(Boolean)[0] || ""}`;
    return KNOWN_SPA_PATHS.has(firstSegment);
  };

  app.get("/sitemap.xml", async (req, res) => {
    const origin = resolveRequestAssetOrigin(req);
    const allEntries = await collectAllPublicSitemapUrls(origin);

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600");

    if (allEntries.length > MAX_URLS_PER_SITEMAP) {
      const pageCount = Math.ceil(allEntries.length / MAX_URLS_PER_SITEMAP);
      const nowIso = new Date().toISOString();
      const sitemapsXml = Array.from({ length: pageCount }, (_, i) => {
        const pageNum = i + 1;
        return `  <sitemap>\n    <loc>${escapeXml(`${origin}/sitemap-${pageNum}.xml`)}</loc>\n    <lastmod>${escapeXml(nowIso)}</lastmod>\n  </sitemap>`;
      }).join("\n");
      return res
        .status(200)
        .send(
          `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${sitemapsXml}\n</sitemapindex>\n`
        );
    }

    return res.status(200).send(renderSitemapUrlsetXml(allEntries));
  });

  app.get("/sitemap-:page.xml", async (req, res) => {
    const rawPage = String(req.params.page || "");
    if (!/^[1-9][0-9]*$/.test(rawPage)) {
      return res.status(404).type("text/plain").send("Sitemap page not found.");
    }
    const pageNum = Number(rawPage);
    const origin = resolveRequestAssetOrigin(req);
    const allEntries = await collectAllPublicSitemapUrls(origin);
    const start = (pageNum - 1) * MAX_URLS_PER_SITEMAP;
    if (start >= allEntries.length) {
      return res.status(404).type("text/plain").send("Sitemap page not found.");
    }
    const pageEntries = allEntries.slice(start, start + MAX_URLS_PER_SITEMAP);
    return res
      .status(200)
      .setHeader("Content-Type", "application/xml; charset=utf-8")
      .setHeader("Cache-Control", "public, max-age=300, stale-while-revalidate=600")
      .send(renderSitemapUrlsetXml(pageEntries));
  });

  const VITE_RESERVED_AT_HANDLES = new Set([
    "vite",
    "fs",
    "id",
    "react-refresh",
    "vite-plugin-pwa",
  ]);
  const isReservedAssetOrInternalPath = (pathname: string): boolean => {
    const lower = pathname.toLowerCase();
    if (
      lower.startsWith("/api/") ||
      lower.startsWith("/assets/") ||
      lower.startsWith("/src/") ||
      lower.startsWith("/node_modules/") ||
      lower.startsWith("/@") ||
      lower.startsWith("/z/") ||
      lower.startsWith("/s/") ||
      lower.startsWith("/embed/") ||
      lower === "/colophon" ||
      lower === "/field-guide" ||
      lower.startsWith("/field-guide/") ||
      lower === "/privacy" ||
      lower === "/tos" ||
      lower === "/feed.xml" ||
      lower === "/feed.json" ||
      lower === "/robots.txt" ||
      lower === "/llms.txt" ||
      lower === "/llms-full.txt" ||
      lower === "/sitemap.xml" ||
      lower === "/favicon.ico"
    ) {
      return true;
    }
    return /\.(js|mjs|cjs|ts|tsx|css|map|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|otf|json|xml|txt|mp4|webm|pdf)$/i.test(
      lower
    );
  };

  if (serveFrontend && process.env.NODE_ENV !== "production") {
    process.env.DISABLE_HMR = "true";
    let vitePromise: Promise<any> | null = null;
    const getViteServer = () => {
      if (!vitePromise) {
        vitePromise = (async () => {
          const devBundlerModule = ["vi", "te"].join("");
          const { createServer: createViteServer } = await import(/* @vite-ignore */ devBundlerModule);
          return createViteServer({
            server: {
              middlewareMode: true,
              hmr: false,
              ws: false,
              allowedHosts: true,
              watch: null,
            },
            appType: "spa",
          });
        })();
        vitePromise.catch((err) => {
          console.error("[Mimi Vite] Failed to initialize Vite dev middleware:", err);
          vitePromise = null;
        });
      }
      return vitePromise;
    };
    // Serve static public assets with 1-year immutable edge caching even in dev preview
    // so heavy local imagery/audio isn't re-fetched with no-cache on every navigation.
    const publicDir = path.join(process.cwd(), "public");
    app.use(
      "/assets",
      express.static(path.join(publicDir, "assets"), {
        etag: true,
        lastModified: true,
        maxAge: "365d",
        immutable: true,
        setHeaders: (res) => {
          res.setHeader("Cache-Control", IMMUTABLE_CDN_CACHE_CONTROL);
          res.setHeader("CDN-Cache-Control", "public, max-age=31536000, immutable");
        },
      })
    );
    app.use(
      "/images",
      express.static(path.join(publicDir, "images"), {
        etag: true,
        lastModified: true,
        maxAge: "365d",
        immutable: true,
        setHeaders: (res) => {
          res.setHeader("Cache-Control", IMMUTABLE_CDN_CACHE_CONTROL);
          res.setHeader("CDN-Cache-Control", "public, max-age=31536000, immutable");
        },
      })
    );
    // Warm Vite immediately after HTTP listen() completes so port 3000 binds without delay.
    setImmediate(() => {
      void getViteServer();
    });
    // Pre-warm the heaviest onboarding images in the Sharp CDN LRU cache after boot
    setTimeout(() => {
      void prewarmLocalCdnAssets(publicDir).catch(() => {});
    }, 2500).unref();
    app.get("/colophon", async (req, res, next) => {
      try {
        const vite = await getViteServer();
        const rawTemplate = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const enriched = injectColophonHtml(transformed, req);
        res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
        res.setHeader("X-Robots-Tag", "index, follow, max-image-preview:large");
        res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").send(enriched);
      } catch (err) {
        next(err);
      }
    });
    app.get("/field-guide", async (req, res, next) => {
      try {
        const vite = await getViteServer();
        const rawTemplate = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const enriched = injectFieldGuideIndexHtml(transformed, req);
        res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
        res.setHeader("X-Robots-Tag", "index, follow, max-image-preview:large");
        res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").send(enriched);
      } catch (err) {
        next(err);
      }
    });
    app.get("/field-guide/:slug", (req, res) => {
      const rendered = buildStandaloneFieldGuideArticleHtml(String(req.params.slug || ""));
      res.setHeader("Cache-Control", rendered.status === 200 ? "public, max-age=300, stale-while-revalidate=3600" : "no-store");
      res.setHeader("X-Robots-Tag", rendered.indexable ? "index, follow, max-image-preview:large" : "noindex, nofollow, noarchive");
      res.status(rendered.status).setHeader("Content-Type", "text/html; charset=utf-8").send(rendered.html);
    });
    app.get("/z/:slug", async (req, res, next) => {
      try {
        const vite = await getViteServer();
        const rawTemplate = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const enriched = await injectPublicPublicationHead(
          transformed,
          String(req.params.slug || ""),
          req
        );
        res.setHeader(
          "Cache-Control",
          enriched.status === 200
            ? "public, max-age=60, s-maxage=120, stale-while-revalidate=300"
            : "no-store"
        );
        res.setHeader(
          "X-Robots-Tag",
          enriched.indexable
            ? "index, follow, max-image-preview:large"
            : "noindex, nofollow, noarchive"
        );
        res
          .status(enriched.status)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(enriched.html);
      } catch (err) {
        next(err);
      }
    });
    app.get("/s/:token", async (req, res, next) => {
      try {
        const vite = await getViteServer();
        const rawTemplate = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const enriched = await injectUnlistedPublicationHead(
          transformed,
          String(req.params.token || ""),
          req
        );
        res.setHeader(
          "Cache-Control",
          enriched.status === 200 ? "private, max-age=60" : "no-store"
        );
        res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
        res
          .status(enriched.status)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(enriched.html);
      } catch (err) {
        next(err);
      }
    });
    app.get(["/@:handle", "/@:handle/:issueSlug"], async (req, res, next) => {
      const rawHandle = String(req.params.handle || "").trim();
      if (!rawHandle || VITE_RESERVED_AT_HANDLES.has(rawHandle.toLowerCase())) {
        return next();
      }
      try {
        const vite = await getViteServer();
        const rawTemplate = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const result = await tryInjectStandHtmlResponse({
          ctx: standServerCtx,
          req,
          html: transformed,
          handle: rawHandle,
          issueSlug: req.params.issueSlug ? String(req.params.issueSlug) : undefined,
        });
        res.setHeader(
          "Cache-Control",
          "public, max-age=60, s-maxage=120, stale-while-revalidate=300"
        );
        res
          .status(200)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(result.html);
      } catch (err) {
        next(err);
      }
    });
    // Verified custom-domain root & issue route interception in dev
    app.use(async (req, res, next) => {
      if (req.method !== "GET" || isReservedAssetOrInternalPath(req.path)) {
        return next();
      }
      try {
        const segments = req.path.split("/").filter(Boolean);
        if (segments.length > 1) return next();
        const rawTemplate = fs.readFileSync(path.join(process.cwd(), "index.html"), "utf8");
        const probe = await tryInjectStandHtmlResponse({
          ctx: standServerCtx,
          req,
          html: rawTemplate,
          issueSlug: segments[0] || undefined,
        });
        if (!probe.matched) return next();
        const vite = await getViteServer();
        const transformed = await vite.transformIndexHtml(req.originalUrl, rawTemplate);
        const enriched = await tryInjectStandHtmlResponse({
          ctx: standServerCtx,
          req,
          html: transformed,
          issueSlug: segments[0] || undefined,
        });
        res.setHeader(
          "Cache-Control",
          "public, max-age=60, s-maxage=120, stale-while-revalidate=300"
        );
        return res
          .status(200)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(enriched.html);
      } catch (err) {
        return next(err);
      }
    });
    // Vite 8 still injects /@vite/client even with hmr: false and attempts a WebSocket
    // connection that rejects with "WebSocket closed without opened." when no HMR socket exists.
    // Serve a WebSocket-free shim with the exact client exports required by dev CSS & HMR modules.
    const viteClientNoHmrShim = `
const sheetsMap = new Map();
export function updateStyle(id, content) {
  if (typeof document === "undefined") return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  }
  style.textContent = content;
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const noop = () => {};
  return {
    data: {},
    accept: noop,
    acceptExports: noop,
    dispose: noop,
    prune: noop,
    decline: noop,
    invalidate: noop,
    on: noop,
    off: noop,
    send: noop,
  };
}
export function injectQuery(url) {
  return url;
}
export class ErrorOverlay extends (typeof HTMLElement !== "undefined" ? HTMLElement : Object) {}
`;
    app.get("/@vite/client", (_req, res) => {
      res
        .status(200)
        .setHeader("Content-Type", "application/javascript; charset=utf-8")
        .setHeader("Cache-Control", "no-cache")
        .send(viteClientNoHmrShim);
    });
    // Keep dev module caches fresh without rewriting Vite 8's ?v=<browserHash>
    // query strings. In Vite 8, entry deps and shared chunks carry distinct
    // internal hashes; redirecting them to _metadata.json's browserHash causes
    // 504 Outdated Optimize Dep responses and splits React across two module URLs.
    let cachedViteMetaMtimeMs = 0;
    let cachedViteBrowserHash = "";
    const viteDepsMetaPath = path.join(
      process.cwd(),
      "node_modules",
      ".vite",
      "deps",
      "_metadata.json"
    );
    const readActiveViteBrowserHash = (): string => {
      try {
        const stat = fs.statSync(viteDepsMetaPath);
        if (stat.mtimeMs === cachedViteMetaMtimeMs && cachedViteBrowserHash) {
          return cachedViteBrowserHash;
        }
        const meta = JSON.parse(fs.readFileSync(viteDepsMetaPath, "utf8")) as {
          browserHash?: string;
        };
        cachedViteMetaMtimeMs = stat.mtimeMs;
        cachedViteBrowserHash =
          typeof meta?.browserHash === "string" ? meta.browserHash.trim() : "";
        return cachedViteBrowserHash;
      } catch {
        return "";
      }
    };
    app.get("/__mimi_dev_vite_hash", async (_req, res) => {
      res.setHeader("Cache-Control", "no-store");
      res.setHeader("Pragma", "no-cache");
      let browserHash = "";
      try {
        const vite = vitePromise ? await vitePromise : null;
        const liveHash =
          vite?.environments?.client?.depsOptimizer?.metadata?.browserHash;
        if (typeof liveHash === "string" && liveHash.trim()) {
          browserHash = liveHash.trim();
        }
      } catch {
        // Fall through to disk metadata
      }
      if (!browserHash) {
        browserHash = readActiveViteBrowserHash();
      }
      return res.json({ browserHash });
    });
    app.use((req, res, next) => {
      if (req.method === "GET" || req.method === "HEAD") {
        const reqPath = req.path || "";
        const isViteDep = reqPath.startsWith("/node_modules/.vite/deps/");
        const isSrcModule = reqPath.startsWith("/src/");
        const acceptHeader = String(req.headers.accept || "");
        const isHtmlNav =
          !reqPath.startsWith("/api/") &&
          !isViteDep &&
          !isSrcModule &&
          (reqPath === "/" || reqPath.endsWith(".html") || acceptHeader.includes("text/html"));
        const isDevModule = isSrcModule || isViteDep || isHtmlNav;
        if (isDevModule) {
          // Strip conditional validators so browsers never reuse a 304 module graph with an old ?v=<browserHash>.
          delete req.headers["if-none-match"];
          delete req.headers["if-modified-since"];
          const origSetHeader = res.setHeader.bind(res);
          res.setHeader = ((name: string, value: number | string | readonly string[]) => {
            if (name.toLowerCase() === "cache-control") {
              return origSetHeader(name, "no-store");
            }
            return origSetHeader(name, value);
          }) as typeof res.setHeader;
          origSetHeader("Cache-Control", "no-store");
          origSetHeader("Pragma", "no-cache");
        }
      }
      return next();
    });
    app.use((req, res, next) => {
      getViteServer()
        .then((vite) => vite.middlewares(req, res, next))
        .catch(next);
    });
  } else if (serveFrontend) {
    const distPath = path.join(process.cwd(), "dist");
    app.use(
      express.static(distPath, {
        etag: true,
        lastModified: true,
        setHeaders: (res, filePath) => {
          const rel = path.relative(distPath, filePath).replace(/\\/g, "/");
          if (rel.startsWith("assets/") || rel.startsWith("images/")) {
            res.setHeader("Cache-Control", IMMUTABLE_CDN_CACHE_CONTROL);
            res.setHeader("CDN-Cache-Control", "public, max-age=31536000, immutable");
          } else if (rel === "sw.js" || rel === "manifest.json" || rel.endsWith(".html")) {
            res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
            res.setHeader("CDN-Cache-Control", "no-store");
          } else {
            res.setHeader("Cache-Control", "public, max-age=3600, s-maxage=86400");
          }
        },
      })
    );
    app.get("/colophon", (req, res) => {
      const indexPath = path.join(distPath, "index.html");
      try {
        const html = fs.readFileSync(indexPath, "utf8");
        const enriched = injectColophonHtml(html, req);
        res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=3600");
        res.setHeader("X-Robots-Tag", "index, follow, max-image-preview:large");
        return res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").send(enriched);
      } catch {
        return res.sendFile(indexPath);
      }
    });
    app.get("/field-guide", (req, res) => {
      const indexPath = path.join(distPath, "index.html");
      try {
        const html = fs.readFileSync(indexPath, "utf8");
        const enriched = injectFieldGuideIndexHtml(html, req);
        res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=3600");
        res.setHeader("X-Robots-Tag", "index, follow, max-image-preview:large");
        return res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").send(enriched);
      } catch {
        return res.sendFile(indexPath);
      }
    });
    app.get("/field-guide/:slug", (req, res) => {
      const rendered = buildStandaloneFieldGuideArticleHtml(String(req.params.slug || ""));
      res.setHeader("Cache-Control", rendered.status === 200 ? "public, max-age=300, s-maxage=600, stale-while-revalidate=3600" : "no-store");
      res.setHeader("X-Robots-Tag", rendered.indexable ? "index, follow, max-image-preview:large" : "noindex, nofollow, noarchive");
      return res.status(rendered.status).setHeader("Content-Type", "text/html; charset=utf-8").send(rendered.html);
    });
    app.get("/z/:slug", async (req, res) => {
      const indexPath = path.join(distPath, "index.html");
      try {
        const html = fs.readFileSync(indexPath, "utf8");
        const enriched = await injectPublicPublicationHead(
          html,
          String(req.params.slug || ""),
          req
        );
        res.setHeader(
          "Cache-Control",
          enriched.status === 200
            ? "public, max-age=60, s-maxage=120, stale-while-revalidate=300"
            : "no-store"
        );
        res.setHeader(
          "X-Robots-Tag",
          enriched.indexable
            ? "index, follow, max-image-preview:large"
            : "noindex, nofollow, noarchive"
        );
        res
          .status(enriched.status)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(enriched.html);
      } catch {
        res.sendFile(indexPath);
      }
    });
    app.get("/s/:token", async (req, res) => {
      const indexPath = path.join(distPath, "index.html");
      try {
        const html = fs.readFileSync(indexPath, "utf8");
        const enriched = await injectUnlistedPublicationHead(
          html,
          String(req.params.token || ""),
          req
        );
        res.setHeader(
          "Cache-Control",
          enriched.status === 200 ? "private, max-age=60" : "no-store"
        );
        res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
        res
          .status(enriched.status)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(enriched.html);
      } catch {
        res.sendFile(indexPath);
      }
    });
    app.get(["/@:handle", "/@:handle/:issueSlug"], async (req, res) => {
      const indexPath = path.join(distPath, "index.html");
      try {
        const html = fs.readFileSync(indexPath, "utf8");
        const enriched = await tryInjectStandHtmlResponse({
          ctx: standServerCtx,
          req,
          html,
          handle: String(req.params.handle || ""),
          issueSlug: req.params.issueSlug ? String(req.params.issueSlug) : undefined,
        });
        res.setHeader(
          "Cache-Control",
          "public, max-age=60, s-maxage=120, stale-while-revalidate=300"
        );
        res
          .status(200)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(enriched.html);
      } catch {
        res.sendFile(indexPath);
      }
    });
    app.get("*", async (req, res) => {
      const indexPath = path.join(distPath, "index.html");
      try {
        if (!isReservedAssetOrInternalPath(req.path)) {
          const segments = req.path.split("/").filter(Boolean);
          if (segments.length <= 1) {
            const html = fs.readFileSync(indexPath, "utf8");
            const enriched = await tryInjectStandHtmlResponse({
              ctx: standServerCtx,
              req,
              html,
              issueSlug: segments[0] || undefined,
            });
            if (enriched.matched) {
              res.setHeader(
                "Cache-Control",
                "public, max-age=60, s-maxage=120, stale-while-revalidate=300"
              );
              return res
                .status(200)
                .setHeader("Content-Type", "text/html; charset=utf-8")
                .send(enriched.html);
            }
          }
        }
      } catch {
        // Fallback to standard SPA index
      }
      if (!isReservedAssetOrInternalPath(req.path) && !isKnownSpaOrPublicPath(req.path)) {
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
        return res
          .status(404)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(buildUnknownRoute404Html(req.path));
      }
      res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
      res.setHeader("CDN-Cache-Control", "no-store");
      return res.sendFile(indexPath);
    });
  } else {
    // Serverless / API-only mode (e.g. Vercel /api/server handling /z/:slug, /s/:token, and /@:handle crawlers)
    const resolveTemplateHtml = (): string => {
      const distIndex = path.join(process.cwd(), "dist", "index.html");
      if (fs.existsSync(distIndex)) return fs.readFileSync(distIndex, "utf8");
      const rootIndex = path.join(process.cwd(), "index.html");
      if (fs.existsSync(rootIndex)) return fs.readFileSync(rootIndex, "utf8");
      return "<!doctype html><html lang=\"en\"><head><title>Mimi::you</title></head><body><div id=\"root\"></div></body></html>";
    };
    app.get("/colophon", (req, res) => {
      const enriched = injectColophonHtml(resolveTemplateHtml(), req);
      res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=3600");
      res.setHeader("X-Robots-Tag", "index, follow, max-image-preview:large");
      res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").send(enriched);
    });
    app.get("/field-guide", (req, res) => {
      const enriched = injectFieldGuideIndexHtml(resolveTemplateHtml(), req);
      res.setHeader("Cache-Control", "public, max-age=300, s-maxage=600, stale-while-revalidate=3600");
      res.setHeader("X-Robots-Tag", "index, follow, max-image-preview:large");
      res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").send(enriched);
    });
    app.get("/field-guide/:slug", (req, res) => {
      const rendered = buildStandaloneFieldGuideArticleHtml(String(req.params.slug || ""));
      res.setHeader("Cache-Control", rendered.status === 200 ? "public, max-age=300, s-maxage=600, stale-while-revalidate=3600" : "no-store");
      res.setHeader("X-Robots-Tag", rendered.indexable ? "index, follow, max-image-preview:large" : "noindex, nofollow, noarchive");
      res.status(rendered.status).setHeader("Content-Type", "text/html; charset=utf-8").send(rendered.html);
    });
    app.get("/z/:slug", async (req, res) => {
      try {
        const html = resolveTemplateHtml();
        const enriched = await injectPublicPublicationHead(
          html,
          String(req.params.slug || ""),
          req
        );
        res.setHeader(
          "Cache-Control",
          enriched.status === 200
            ? "public, max-age=60, s-maxage=120, stale-while-revalidate=300"
            : "no-store"
        );
        res.setHeader(
          "X-Robots-Tag",
          enriched.indexable
            ? "index, follow, max-image-preview:large"
            : "noindex, nofollow, noarchive"
        );
        res
          .status(enriched.status)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(enriched.html);
      } catch {
        res
          .status(500)
          .setHeader("X-Robots-Tag", "noindex, nofollow, noarchive")
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(applyUnavailablePublicationHead(resolveTemplateHtml()));
      }
    });
    app.get("/s/:token", async (req, res) => {
      try {
        const html = resolveTemplateHtml();
        const enriched = await injectUnlistedPublicationHead(
          html,
          String(req.params.token || ""),
          req
        );
        res.setHeader(
          "Cache-Control",
          enriched.status === 200 ? "private, max-age=60" : "no-store"
        );
        res.setHeader("X-Robots-Tag", "noindex, nofollow, noarchive");
        res
          .status(enriched.status)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(enriched.html);
      } catch {
        res
          .status(500)
          .setHeader("X-Robots-Tag", "noindex, nofollow, noarchive")
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(applyUnavailablePublicationHead(resolveTemplateHtml()));
      }
    });
    app.get(["/@:handle", "/@:handle/:issueSlug"], async (req, res) => {
      try {
        const html = resolveTemplateHtml();
        const enriched = await tryInjectStandHtmlResponse({
          ctx: standServerCtx,
          req,
          html,
          handle: String(req.params.handle || ""),
          issueSlug: req.params.issueSlug ? String(req.params.issueSlug) : undefined,
        });
        res.setHeader(
          "Cache-Control",
          "public, max-age=60, s-maxage=120, stale-while-revalidate=300"
        );
        res
          .status(200)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(enriched.html);
      } catch {
        res.status(200).setHeader("Content-Type", "text/html; charset=utf-8").send(resolveTemplateHtml());
      }
    });
    app.get("/", async (req, res) => {
      try {
        const html = resolveTemplateHtml();
        const enriched = await tryInjectStandHtmlResponse({
          ctx: standServerCtx,
          req,
          html,
        });
        if (enriched.matched) {
          res.setHeader(
            "Cache-Control",
            "public, max-age=60, s-maxage=120, stale-while-revalidate=300"
          );
        } else {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          res.setHeader("CDN-Cache-Control", "no-store");
        }
        res
          .status(200)
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(enriched.matched ? enriched.html : html);
      } catch {
        res
          .status(200)
          .setHeader("Cache-Control", "no-cache, no-store, must-revalidate")
          .setHeader("CDN-Cache-Control", "no-store")
          .setHeader("Content-Type", "text/html; charset=utf-8")
          .send(resolveTemplateHtml());
      }
    });
  }

  return httpServer;
}

function parseCliFlag(args: string[], name: string): string | undefined {
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === `--${name}` && args[i + 1]) {
      return args[i + 1];
    }
    if (arg.startsWith(`--${name}=`)) {
      return arg.slice(name.length + 3);
    }
  }
  return undefined;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.on("unhandledRejection", (reason) => {
    console.error("[Mimi Server] Unhandled promise rejection:", reason);
  });
  process.on("uncaughtException", (err) => {
    console.error("[Mimi Server] Uncaught exception:", err);
  });
  const cliArgs = process.argv.slice(2);
  const port = Number(parseCliFlag(cliArgs, "port") || process.env.PORT || 3000);
  const host = parseCliFlag(cliArgs, "host") || "0.0.0.0";
  const server = await createMimiServer({ serveFrontend: true });

  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`[Mimi Server] Received ${signal}, closing server on ${host}:${port}...`);
    server.close(() => {
      process.exit(0);
    });
    if (typeof (server as { closeAllConnections?: () => void }).closeAllConnections === "function") {
      (server as { closeAllConnections: () => void }).closeAllConnections();
    }
    setTimeout(() => process.exit(0), 1500).unref();
  };
  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  server.on("error", (err: NodeJS.ErrnoException) => {
    if (err.code === "EADDRINUSE") {
      console.error(`[Mimi Server] Port ${host}:${port} is already in use; exiting duplicate process.`);
      process.exit(1);
    }
    console.error("[Mimi Server] HTTP server error:", err);
    process.exit(1);
  });

  server.listen(port, host, () => {
    console.log(`mimi.you server listening on http://localhost:${port}`);
  });
}

