import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ZineMetadata } from '../src/types';
import {
  createForkedZineDraft,
  formatBridgedVersionLabel,
  isForkedZine,
  resolveZineContinuumBridge,
} from '../src/utils/continuumBridge';
import { projectPublicAperture } from '../src/utils/publicAperture';
import { auditBrandEnclosureCompliance } from '../src/utils/brandEnclosureGovernance';
import { buildEditorialCheckpoint } from '../src/utils/editorialCheckpoint';
import { summarizeZineForStand } from '../src/utils/standConfig';
import { buildEnclosureHandoffPayload } from '../src/utils/monographEnclosure';

function makePublishedParentZine(): ZineMetadata {
  return {
    id: 'zine_parent_velvet_01',
    slug: 'velvet-proscenium-no-04',
    slugAliases: ['velvet-proscenium-old'],
    userId: 'author_original_uid',
    userHandle: 'mimigawd',
    title: 'Velvet Proscenium',
    subtitle: 'A study in lacquered light',
    tone: 'Editorial',
    timestamp: 1730000000000,
    likes: 42,
    visibility: 'public',
    isPublic: true,
    audiencePermission: 'proscenium',
    lifecycleState: 'finalized',
    revisionNumber: 3,
    coverImageUrl: 'https://assets.mimi.you/covers/velvet-01.webp',
    content: {
      title: 'Velvet Proscenium',
      oracular_mirror: 'Curtains parted over travertine silence.',
      pages: [
        {
          pageNumber: 1,
          headline: 'Plate I — Aperture',
          subhead: 'Opening stillness',
          bodyCopy: 'An editorial opening plate.',
          originalMediaUrl: 'https://assets.mimi.you/plates/velvet-p1.webp',
        },
        {
          pageNumber: 2,
          headline: 'Plate II — Counterpoint',
          subhead: 'Shadow geometry',
          bodyCopy: 'Second plate text.',
          originalMediaUrl: 'https://assets.mimi.you/plates/velvet-p2.webp',
        },
      ],
    } as any,
  };
}

describe('Forked Work Republication Pipeline', () => {
  it('creates a clean forked draft with fresh publication identity and preserved source attribution', () => {
    const parent = makePublishedParentZine();
    const fork = createForkedZineDraft(parent, {
      uid: 'author_forker_uid',
      userHandle: '@asterism_reader',
      bridgeNote: 'Reframed for nocturnal print house.',
    });

    assert.notEqual(fork.id, parent.id);
    assert.ok(fork.id.startsWith('zine_fork_'));
    assert.equal(fork.userId, 'author_forker_uid');
    assert.equal(fork.userHandle, 'asterism_reader');
    assert.equal(fork.title, 'Velvet Proscenium (Fork)');

    // Inherited publication bindings MUST be cleared so republishing never collides with parent
    assert.equal(fork.slug, undefined);
    assert.equal(fork.slugAliases, undefined);
    assert.equal(fork.visibility, 'private');
    assert.equal(fork.isPublic, false);
    assert.equal(fork.audiencePermission, 'private');
    assert.equal(fork.likes, 0);

    // Full lineage preserved
    assert.equal(fork.parentZineId, parent.id);
    assert.equal(isForkedZine(fork), true);
    const bridge = resolveZineContinuumBridge(fork);
    assert.ok(bridge);
    assert.equal(bridge.kind, 'bridged_fork');
    assert.equal(bridge.parentZineId, parent.id);
    assert.equal(bridge.parentTitle, 'Velvet Proscenium');
    assert.equal(bridge.parentHandle, 'mimigawd');
    assert.equal(bridge.parentSlug, 'velvet-proscenium-no-04');
    assert.equal(bridge.generation, 1);
    assert.equal(formatBridgedVersionLabel(bridge), 'Forked Work');
    assert.equal(fork.content.inheritedEnclosureAttribution?.mode, 'fork_edition');
    assert.equal(fork.content.inheritedEnclosureAttribution?.allowPublicDerivatives, true);

    // Gen 2 fork increments generation cleanly
    const gen2 = createForkedZineDraft(fork, {
      uid: 'author_third_uid',
      userHandle: 'third_curator',
    });
    const gen2Bridge = resolveZineContinuumBridge(gen2);
    assert.equal(gen2Bridge?.generation, 2);
    assert.equal(formatBridgedVersionLabel(gen2Bridge!), 'Forked Work · Gen 2');
  });

  it('preserves sanitized Forked Work lineage through Public Aperture and exposes it on Stands', () => {
    const parent = makePublishedParentZine();
    const fork = createForkedZineDraft(parent, {
      uid: 'author_forker_uid',
      userHandle: 'asterism_reader',
    });

    // Inject a private blob URL into bridgedZines to confirm Public Aperture strips unsafe cover URLs
    fork.continuumBridge!.bridgedZines[0].coverImageUrl = 'blob:https://mimi.you/private-local-blob';

    const { zine: publicFork, apertureReport } = projectPublicAperture(fork, {
      visibility: 'public',
    });

    // Owner UID redacted, slug minted fresh (not parent's slug)
    assert.equal(publicFork.userId, 'public_edition');
    assert.notEqual(publicFork.slug, parent.slug);
    assert.equal(publicFork.visibility, 'public');
    assert.equal(publicFork.isPublic, true);

    // Forked Work lineage survives Public Aperture on both top-level and content
    assert.equal(publicFork.parentZineId, parent.id);
    assert.equal(publicFork.continuumBridge?.kind, 'bridged_fork');
    assert.equal(publicFork.continuumBridge?.parentTitle, 'Velvet Proscenium');
    assert.equal(publicFork.continuumBridge?.parentHandle, 'mimigawd');
    assert.equal(publicFork.continuumBridge?.parentSlug, 'velvet-proscenium-no-04');
    assert.equal(publicFork.content.continuumBridge?.parentSlug, 'velvet-proscenium-no-04');
    assert.equal(publicFork.continuumBridge?.bridgedZines[0]?.coverImageUrl, undefined);

    // Stand edition summary carries forkedFrom attribution
    const standSummary = summarizeZineForStand(publicFork, 0);
    assert.ok(standSummary.forkedFrom);
    assert.equal(standSummary.forkedFrom.kind, 'bridged_fork');
    assert.equal(standSummary.forkedFrom.title, 'Velvet Proscenium');
    assert.equal(standSummary.forkedFrom.handle, 'mimigawd');
    assert.equal(standSummary.forkedFrom.slug, 'velvet-proscenium-no-04');
    assert.equal(standSummary.forkedFrom.generation, 1);

    // Editorial Checkpoint approves public republication as Forked Work
    const checkpoint = buildEditorialCheckpoint({
      actionType: 'publish',
      zineTitle: publicFork.title,
      visibility: 'public',
      canonicalRoute: `/z/${publicFork.slug}`,
      allowComments: true,
      allowDownload: true,
      apertureReport,
      inheritedEnclosureAttribution: publicFork.content.inheritedEnclosureAttribution || null,
      continuumBridge: resolveZineContinuumBridge(publicFork),
    });

    assert.equal(checkpoint.canProceed, true);
    assert.equal(checkpoint.blockers.length, 0);
    assert.equal(checkpoint.confirmLabel, 'Republish Forked Work');
    assert.ok(checkpoint.facts.some((f) => f.label === 'Forked Work Attribution'));
  });

  it('permits attributed fork_edition republication in governance compliance while preserving source credit checks', () => {
    const parent = makePublishedParentZine();
    const handoff = buildEnclosureHandoffPayload({
      mode: 'fork_edition',
      zine: parent,
    });
    assert.equal(handoff.forkedDraftTitle, 'Velvet Proscenium (Forked Work)');

    const audit = auditBrandEnclosureCompliance({
      targetVisibility: 'public',
      inheritedAttribution: {
        mode: 'fork_edition',
        sourceEditionId: parent.id,
        sourceEditionSlug: parent.slug!,
        sourceEditionTitle: parent.title,
        imprintName: '@mimigawd',
        enclosureUrn: handoff.enclosureUrn,
        attributionNote: handoff.attributionNote,
        inheritedLayers: ['foundry'],
        inheritedAtIso: new Date().toISOString(),
        allowPublicDerivatives: false, // Even if source house defaulted false, fork_edition with attribution is republishable as a Forked Work
      },
    });

    assert.equal(audit.blockers.length, 0);
    assert.equal(audit.overallStatus, 'verified');
    assert.ok(audit.checks.some((c) => c.label === 'Forked Work Attribution' && c.status === 'pass'));
  });
});
