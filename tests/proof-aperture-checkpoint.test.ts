import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { AddressInfo } from 'node:net';
import { createPublicationFixtureServer as createMimiServer, publishFixture } from './publication-fixtures';
import { buildFallbackZine, compileStyleDna } from '../src/utils/zineLogic';
import { projectPublicAperture, projectPublicApertureForEmbed } from '../src/utils/publicAperture';
import {
  approveProofVersion,
  compareProofVersions,
  createAnchoredProofVersion,
  describePersistenceHonesty,
  forkDraftFromWorkingEdit,
  formatProofCode,
  resolveActiveApprovedProof,
  resolveVersionProofState,
} from '../src/utils/proofState';
import {
  buildEditorialCheckpoint,
  isOperationAuthorizedForAction,
  recordAuthorizedOperation,
} from '../src/utils/editorialCheckpoint';
import type { TailorCalibrationInput, ZineMetadata } from '../src/types';

function makeSampleCalibration(vocab: string[], swatches: string[]): TailorCalibrationInput {
  return {
    visualVocabulary: vocab,
    culturalLineage: ['Carlo Scarpa', 'Agnes Martin'],
    chromatics: {
      favoriteColors: swatches,
      rejectedColors: ['#FF00FF'],
      warmth: 35,
      contrast: 70,
    },
    materiality: ['travertine', 'silver halide', 'uncoated cotton rag'],
    creativeBoundaries: ['neon glow', 'glossy plastic'],
    narrativeRegister: ['Chic', 'Editorial'],
    composition: {
      typography: 'Editorial Serif',
      spacing: 'Generous Gallery',
      symmetry: 65,
      imageToTextRatio: 55,
    },
  };
}

test('01. Proof State: separates saveState from editorial proofState (draft -> anchored P/01 -> approved P/01) and forks on edit', () => {
  const cal1 = makeSampleCalibration(['Carlo Scarpa', '35mm silver halide'], ['#FAF8F5', '#141413']);
  const dna1 = compileStyleDna(cal1);

  // Local persistence never claims cross-device durability
  const localHonesty = describePersistenceHonesty('saved_local');
  assert.equal(localHonesty.isDurableCrossDevice, false);
  const cloudHonesty = describePersistenceHonesty('saved_cloud');
  assert.equal(cloudHonesty.isDurableCrossDevice, true);

  // Anchor Plate PL-01 -> creates immutable P/01 in 'anchored' ('proposed') state, NOT yet approved!
  const p01 = createAnchoredProofVersion({
    existingVersions: [],
    ownerId: 'u_editor_01',
    plateId: 'PL-01',
    plateTitle: 'Visual Vocabulary',
    calibration: cal1,
    styleDna: dna1,
    saveState: 'saved_local',
  });
  assert.equal(p01.proofCode, 'P/01');
  assert.equal(formatProofCode(p01.versionNumber), 'P/01');
  assert.equal(resolveVersionProofState(p01), 'anchored');
  assert.equal(p01.approvalState, 'proposed');
  assert.equal(p01.saveState, 'saved_local');

  // Studio MUST NOT consume an unapproved anchored proof
  assert.equal(resolveActiveApprovedProof([p01]), null);

  // Explicit approval transitions P/01 -> 'approved' (usable) without fabricating cloud sync
  const { versions: afterApprove, approvedVersion } = approveProofVersion([p01], p01.id, {
    saveState: 'saved_local',
  });
  assert.ok(approvedVersion);
  assert.equal(resolveVersionProofState(approvedVersion!), 'approved');
  assert.equal(approvedVersion!.approvalState, 'approved');
  assert.equal(resolveActiveApprovedProof(afterApprove)?.proofCode, 'P/01');

  // Editing an approved plate forks working buffer into 'draft' without mutating P/01
  const forked = forkDraftFromWorkingEdit('approved', approvedVersion!.id);
  assert.equal(forked.nextProofState, 'draft');
  assert.equal(forked.forkedFromVersionId, approvedVersion!.id);

  // Anchoring a revised direction creates P/02 while P/01 remains intact & comparable
  const cal2 = makeSampleCalibration(
    ['Carlo Scarpa', '35mm silver halide', 'Tadao Ando concrete'],
    ['#FAF8F5', '#141413', '#0D7A53']
  );
  const p02 = createAnchoredProofVersion({
    existingVersions: afterApprove,
    ownerId: 'u_editor_01',
    plateId: 'PL-01',
    plateTitle: 'Visual Vocabulary',
    calibration: cal2,
    styleDna: compileStyleDna(cal2),
    saveState: 'saved_local',
  });
  assert.equal(p02.proofCode, 'P/02');
  assert.equal(resolveVersionProofState(p02), 'anchored');
  // Studio still resolves P/01 (the latest explicitly approved proof), NOT unapproved P/02!
  assert.equal(resolveActiveApprovedProof([p02, ...afterApprove])?.proofCode, 'P/01');

  const diff = compareProofVersions(approvedVersion!, p02);
  assert.deepEqual(diff.addedVocabulary, ['Tadao Ando concrete']);
  assert.deepEqual(diff.addedSwatches, ['#0D7A53']);
  assert.match(diff.summary, /P\/01 → P\/02/);
});

test('02. Public Aperture: strips private Pocket references, Tailor directives, private notes, and provider config from public & embed projections', () => {
  const baseContent = buildFallbackZine('Travertine Silence', 'Chic', 'avawitty');
  const dirtyZine: any = {
    id: 'zine_aperture_fixture_01',
    slug: 'travertine-silence-aperture',
    userId: 'secret_firebase_uid_999',
    ownerEmail: 'founder-private@example.com',
    userHandle: 'avawitty',
    title: 'Travertine Silence',
    tone: 'Chic',
    timestamp: Date.now(),
    likes: 0,
    privatePocketReferences: [
      { id: 'pk_secret_1', title: 'CONFIDENTIAL_POCKET_DIARY_REF', visibility: 'private' },
    ],
    tailorDirectives: {
      compiledPromptBlock: 'SECRET_TAILOR_PROMPT_BLOCK_DO_NOT_LEAK',
    },
    providerConfig: {
      apiKey: 'AIzaSySECRET_PROVIDER_KEY_123456',
      model: 'gemini-3.1-flash-lite',
    },
    content: {
      ...baseContent,
      privateNotes: 'TOP_SECRET_WORKSPACE_NOTE_987',
      referenceLedger: [
        {
          id: 'ref_public_1',
          title: 'Carlo Scarpa — Brion Sanctuary Monograph',
          url: 'https://example.org/scarpa-brion',
          visibility: 'public',
          approvedForPublic: true,
        },
        {
          id: 'ref_private_pocket_2',
          title: 'PRIVATE_POCKET_UNSENT_LETTER_TOKEN',
          source: 'pocket',
          visibility: 'private',
          approvedForPublic: false,
        },
      ],
      pages: baseContent.pages.map((pg, idx) => ({
        ...pg,
        privateNotes: `PRIVATE_PAGE_MARGIN_NOTE_${idx}`,
        pocketItemId: `pk_hidden_${idx}`,
      })),
    },
  };

  const publicProj = projectPublicAperture(dirtyZine, { visibility: 'public' });
  const publicSerialized = JSON.stringify(publicProj);

  assert.equal(publicSerialized.includes('CONFIDENTIAL_POCKET_DIARY_REF'), false);
  assert.equal(publicSerialized.includes('PRIVATE_POCKET_UNSENT_LETTER_TOKEN'), false);
  assert.equal(publicSerialized.includes('SECRET_TAILOR_PROMPT_BLOCK_DO_NOT_LEAK'), false);
  assert.equal(publicSerialized.includes('AIzaSySECRET_PROVIDER_KEY_123456'), false);
  assert.equal(publicSerialized.includes('TOP_SECRET_WORKSPACE_NOTE_987'), false);
  assert.equal(publicSerialized.includes('PRIVATE_PAGE_MARGIN_NOTE_0'), false);
  assert.equal(publicSerialized.includes('founder-private@example.com'), false);
  assert.equal(publicSerialized.includes('secret_firebase_uid_999'), false);

  // Approved public source survives cleanly
  assert.equal(publicProj.apertureReport.disclosedSourcesCount >= 1, true);
  assert.equal(
    publicProj.apertureReport.disclosedSources.some((s) =>
      s.title.includes('Carlo Scarpa — Brion Sanctuary Monograph')
    ),
    true
  );
  assert.equal(publicProj.apertureReport.withheldPrivateItemsCount >= 5, true);

  // Embed projection is even narrower and equally leak-proof
  const embedProj = projectPublicApertureForEmbed(dirtyZine);
  assert.equal(embedProj.apertureReport.mode, 'embed');
  const embedSerialized = JSON.stringify(embedProj);
  assert.equal(embedSerialized.includes('PRIVATE_POCKET_UNSENT_LETTER_TOKEN'), false);
  assert.equal(embedSerialized.includes('CONFIDENTIAL_POCKET_DIARY_REF'), false);
});

test('03. Editorial Checkpoint: exposes only action-specific consequences for generate, publish, and subscribe and isolates operation scope', () => {
  const baseContent = buildFallbackZine('Checkpoint Study', 'Editorial', 'avawitty');
  const { apertureReport } = projectPublicAperture(
    {
      id: 'zine_chk_01',
      slug: 'checkpoint-study',
      userId: 'u1',
      userHandle: 'avawitty',
      title: 'Checkpoint Study',
      tone: 'Editorial',
      timestamp: Date.now(),
      likes: 0,
      content: baseContent,
    } as ZineMetadata,
    { visibility: 'public' }
  );

  // 1) Generate checkpoint: shows inputs, proof P/01, allowance — NO payment/price or public visibility terms
  const genSpec = buildEditorialCheckpoint({
    actionType: 'generate',
    premise: 'Study of travertine shadows',
    effortMode: 'LITE',
    outputType: 'ZINE',
    activeProofCode: 'P/01',
    activeProofLabel: 'P/01 · PL-01 Visual Vocabulary',
    useSearchGrounding: false,
    boundReferencesCount: 2,
    fundingModeLabel: 'Account Managed Allowance',
    estimatedAllowanceLabel: 'Lite tier ($0.02 est.)',
  });
  const genText = JSON.stringify(genSpec);
  assert.equal(genSpec.actionType, 'generate');
  assert.match(genText, /P\/01/);
  assert.match(genText, /Allowance/);
  assert.equal(genText.includes('Stripe Checkout'), false);
  assert.equal(genText.includes('Public Aperture'), false);

  // 2) Publish checkpoint: shows visibility, route, Public Aperture boundary — NO payment details
  const pubSpec = buildEditorialCheckpoint({
    actionType: 'publish',
    zineTitle: 'Checkpoint Study',
    visibility: 'public',
    canonicalRoute: '/z/checkpoint-study',
    allowComments: true,
    allowDownload: true,
    apertureReport,
  });
  const pubText = JSON.stringify(pubSpec);
  assert.equal(pubSpec.actionType, 'publish');
  assert.match(pubText, /Public Aperture/);
  assert.match(pubText, /\/z\/checkpoint-study/);
  assert.equal(pubText.includes('Stripe'), false);
  assert.equal(pubText.includes('Exact Price'), false);

  // 3) Subscribe checkpoint: shows exact price, interval, renewal terms — NO generation premise or publication visibility
  const subSpec = buildEditorialCheckpoint({
    actionType: 'subscribe',
    planName: 'Atelier Membership',
    priceDisplay: '$14',
    billingIntervalLabel: 'Monthly recurring subscription',
    renewalTerms: 'Renews monthly. Cancel anytime.',
    accountEmailOrHandle: 'editor@example.com',
    checkoutReady: true,
  });
  const subText = JSON.stringify(subSpec);
  assert.equal(subSpec.actionType, 'subscribe');
  assert.match(subText, /\$14/);
  assert.match(subText, /Monthly recurring subscription/);
  assert.equal(subText.includes('Premise'), false);
  assert.equal(subText.includes('Public Aperture'), false);

  // Operation record authorization is strictly scoped to its own action & token
  const genOp = recordAuthorizedOperation({ spec: genSpec, subjectLabel: 'Travertine lift' });
  assert.equal(isOperationAuthorizedForAction(genOp, 'generate', genSpec.scopeToken), true);
  assert.equal(isOperationAuthorizedForAction(genOp, 'publish', genSpec.scopeToken), false);
  assert.equal(isOperationAuthorizedForAction(genOp, 'subscribe', subSpec.scopeToken), false);
});

test('04. End-to-End Tailor-to-Publication Flow: draft -> anchor P/01 -> approve -> generate -> publish -> inspect external ?embed=true network response', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mimi-tailor-to-embed-'));
  const storePath = path.join(tmpDir, 'publications.json');
  const httpServer = await createMimiServer({
    serveFrontend: false,
    publicationStorePath: storePath,
  });

  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const port = (httpServer.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // Step 1: Tailor autosave draft -> anchor scoped plate PL-01 -> approve P/01
    const cal = makeSampleCalibration(['Carlo Scarpa', 'Silver Halide'], ['#FAF8F5', '#141413']);
    const p01 = createAnchoredProofVersion({
      existingVersions: [],
      ownerId: 'u_flow_01',
      plateId: 'PL-01',
      plateTitle: 'Visual Vocabulary',
      calibration: cal,
      styleDna: compileStyleDna(cal),
      saveState: 'saved_local',
    });
    const { versions: approvedVersions, approvedVersion } = approveProofVersion([p01], p01.id, {
      saveState: 'saved_local',
    });
    assert.equal(resolveActiveApprovedProof(approvedVersions)?.proofCode, 'P/01');

    // Step 2: Generate artifact bound to approved proof P/01 + deliberate private Pocket reference
    const genCheckpoint = buildEditorialCheckpoint({
      actionType: 'generate',
      premise: 'Architectural quietude under rain',
      effortMode: 'LITE',
      activeProofCode: approvedVersion!.proofCode,
      activeProofLabel: approvedVersion!.label,
      useSearchGrounding: false,
      boundReferencesCount: 1,
      fundingModeLabel: 'Ghost Mode (Local)',
      estimatedAllowanceLabel: 'No metered cloud charge',
    });
    assert.equal(genCheckpoint.canProceed, true);

    const generatedContent = buildFallbackZine(
      'Architectural Quietude Under Rain',
      'Chic',
      'avawitty'
    );
    const workingZine: any = {
      id: 'zine_e2e_flow_01',
      slug: 'architectural-quietude-e2e',
      userId: 'private_uid_e2e',
      ownerEmail: 'private-e2e@example.com',
      userHandle: 'avawitty',
      title: 'Architectural Quietude Under Rain',
      tone: 'Chic',
      timestamp: Date.now(),
      likes: 0,
      privatePocketReferences: [
        {
          id: 'pk_e2e_secret',
          title: 'DELIBERATELY_PRIVATE_POCKET_REFERENCE_XYZZY',
          visibility: 'private',
        },
      ],
      tailorDirectives: {
        compiledPromptBlock: approvedVersion!.styleDna.compiledPromptBlock,
      },
      providerConfig: {
        apiKey: 'AIzaSyE2E_PRIVATE_KEY_NEVER_LEAK',
      },
      content: {
        ...generatedContent,
        privateNotes: 'DELIBERATELY_PRIVATE_RESEARCH_NOTE_XYZZY',
        sessionProvenance: {
          publicProofCode: approvedVersion!.proofCode,
          boundAnchorLabels: ['PRIVATE_INTERNAL_ANCHOR_TAG'],
        },
        referenceLedger: [
          {
            id: 'ref_pub_e2e',
            title: 'Venetian Travertine Archive (1972)',
            url: 'https://example.org/venetian-travertine',
            visibility: 'public',
            approvedForPublic: true,
          },
          {
            id: 'ref_priv_e2e',
            title: 'PRIVATE_POCKET_DIARY_ENTRY_XYZZY',
            source: 'pocket',
            visibility: 'private',
            approvedForPublic: false,
          },
        ],
      },
    };

    // Step 3: Publish checkpoint -> POST /api/publications/publish
    const previewAperture = projectPublicAperture(workingZine, { visibility: 'public' });
    const pubCheckpoint = buildEditorialCheckpoint({
      actionType: 'publish',
      zineTitle: workingZine.title,
      visibility: 'public',
      canonicalRoute: '/z/architectural-quietude-e2e',
      allowComments: true,
      allowDownload: true,
      apertureReport: previewAperture.apertureReport,
    });
    assert.equal(pubCheckpoint.canProceed, true);

    const publishRes = await publishFixture(`${baseUrl}/api/publications/publish`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ zine: workingZine, visibility: 'public' }),
    });
    assert.equal(publishRes.status, 200);

    // Step 4: Inspect external ?embed=true network response & verify ZERO private leakage
    const embedRes = await fetch(
      `${baseUrl}/api/publications/architectural-quietude-e2e?embed=true`
    );
    assert.equal(embedRes.status, 200);
    const embedRawText = await embedRes.text();
    const embedJson = JSON.parse(embedRawText);

    assert.equal(embedJson.publication.apertureMode, 'embed');
    assert.equal(embedJson.apertureReport.mode, 'embed');
    assert.equal(embedRawText.includes('DELIBERATELY_PRIVATE_POCKET_REFERENCE_XYZZY'), false);
    assert.equal(embedRawText.includes('DELIBERATELY_PRIVATE_RESEARCH_NOTE_XYZZY'), false);
    assert.equal(embedRawText.includes('PRIVATE_POCKET_DIARY_ENTRY_XYZZY'), false);
    assert.equal(embedRawText.includes('AIzaSyE2E_PRIVATE_KEY_NEVER_LEAK'), false);
    assert.equal(embedRawText.includes('private-e2e@example.com'), false);
    assert.equal(embedRawText.includes('private_uid_e2e'), false);
    assert.equal(embedRawText.includes('PRIVATE_INTERNAL_ANCHOR_TAG'), false);

    // Approved public disclosure IS cleanly available to the embed reader
    assert.equal(
      embedJson.apertureReport.disclosedSources.some((s: any) =>
        s.title.includes('Venetian Travertine Archive (1972)')
      ),
      true
    );
  } finally {
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
