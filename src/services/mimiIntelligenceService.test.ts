import test from 'node:test';
import assert from 'node:assert/strict';
import { mimiIntelligenceService, MimiIntelligenceServiceImpl } from './mimiIntelligenceService';

test('blank personal memory starts empty and stays empty after reload', async (t) => {
  const values = new Map<string, string>();
  const storage = { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); } };
  const descriptors = ['window', 'localStorage'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: storage } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => {
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  for (let i = 0; i < 2; i++) {
    const service = new MimiIntelligenceServiceImpl();
    assert.deepEqual(service.getAllMios(), []);
    assert.deepEqual(service.getPendingProposals(), []);
    assert.deepEqual(await service.retrieve('', 'taste'), []);
  }
  assert.equal(values.size, 0);
});

test('legacy sample quarantine preserves stored records and authored edits across saves', async (t) => {
  const seed = {
    id: 'mio_src_scarpa', ownerId: 'subject_01', version: 1, type: 'source',
    content: { text: 'Carlo Scarpa: Querini Stampalia Foundation. Water channels in Venetian Istrian stone and brass joints.' },
    provenance: { operation: 'archival_ingestion' },
    lifecycle: 'approved', memoryScope: 'taste', consent: { allowMemory: true },
  };
  const edited = { ...seed, id: 'mio_mtf_monastic_brutalism', content: { text: 'My authored reference' } };
  const values = new Map([['mimi_intelligence_objects_v1', JSON.stringify([seed, edited])]]);
  const storage = { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); } };
  const descriptors = ['window', 'localStorage'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: storage } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => {
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  const service = new MimiIntelligenceServiceImpl();
  assert.deepEqual(service.getAllMios().map(m => m.id), [edited.id]);
  assert.deepEqual((await service.retrieve('', 'taste')).map(c => c.mio.id), [edited.id]);
  await service.ingest({ text: 'New authored specimen' });
  const persisted = JSON.parse(values.get('mimi_intelligence_objects_v1')!);
  assert.deepEqual(persisted.find((m: { id: string }) => m.id === seed.id), seed);
  const reloaded = new MimiIntelligenceServiceImpl();
  assert.equal(reloaded.getAllMios().length, 2);
  assert.ok(reloaded.getAllMios().every(m => m.id !== seed.id));
});

test('legacy creator approval and edited sample records survive quarantine and reload', async (t) => {
  const source = {
    id: 'mio_src_scarpa', ownerId: 'subject_01', version: 1, type: 'source',
    content: { text: 'Carlo Scarpa: Querini Stampalia Foundation. Water channels in Venetian Istrian stone and brass joints.' },
    provenance: { operation: 'archival_ingestion' },
    lifecycle: 'approved', memoryScope: 'taste', consent: { allowMemory: true },
  };
  const proposal = { ...source, id: 'mio_mtf_obsidian_romanticism', version: 3,
    content: { text: 'Obsidian Romanticism: Connecting dark mineral surfaces, Victorian ornament, and restrained digital interfaces.' },
    provenance: { operation: 'mimi_interpretation_proposal' } };
  const edited = { ...source, id: 'mio_mtf_monastic_brutalism',
    content: { text: 'My revised material reference' }, provenance: { operation: 'creator_approved_anchor' } };
  const values = new Map([
    ['mimi_intelligence_objects_v1', JSON.stringify([source, proposal, edited])],
    ['mimi_intelligence_audit_v1', JSON.stringify([{ mioId: source.id, actorId: 'creator', action: 'approve' }])],
  ]);
  const storage = { getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); } };
  const descriptors = ['window', 'localStorage'].map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const);
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { localStorage: storage } });
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  t.after(() => {
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else Reflect.deleteProperty(globalThis, key);
    }
  });
  const service = new MimiIntelligenceServiceImpl();
  assert.deepEqual((await service.retrieve('', 'taste')).map(c => c.mio.id), [source.id, proposal.id, edited.id]);
  const artifact = await service.compose({ title: 'Personal selection', conceptPrompt: 'Use my selected memory',
    toneTag: 'Chic', targetChamber: 'Studio' }, [source.id, proposal.id]);
  assert.match(artifact.generatedContent, /Carlo Scarpa/);
  assert.match(artifact.generatedContent, /Obsidian Romanticism/);
  const exported = await service.export([source.id, proposal.id, edited.id], 'json');
  assert.equal(exported.objectsExportedCount, 3);
  const reloaded = new MimiIntelligenceServiceImpl();
  assert.equal((await reloaded.retrieve('', 'taste')).length, 3);
});

test('Constitutional D-04/D-05/D100.3: blank personal account starts with zero seeded MIOs and zero approved taste memories', async () => {
  const freshUid = `blank_creator_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(freshUid);
  mimiIntelligenceService.clearOwnerScope(freshUid);

  assert.equal(mimiIntelligenceService.getAllMios(freshUid).length, 0);
  assert.equal(mimiIntelligenceService.getPendingProposals(freshUid).length, 0);

  const retrievedTaste = await mimiIntelligenceService.retrieve('Scarpa', 'taste', freshUid);
  assert.equal(retrievedTaste.length, 0);

  // Demo preview samples remain strictly quarantined outside canonical stores
  const demoSamples = mimiIntelligenceService.getDemoPreviewObjects();
  assert.ok(demoSamples.length > 0);
  assert.ok(demoSamples.every((s) => s.isDemoSample === true && s.lifecycle === 'draft'));
  assert.equal(mimiIntelligenceService.getAllMios(freshUid).length, 0);
});

test('Constitutional owner isolation: account switch separates MIOs, pending proposals, and audit trails cleanly', async () => {
  const userA = `owner_alpha_${Date.now()}`;
  const userB = `owner_beta_${Date.now()}`;

  mimiIntelligenceService.setActiveOwner(userA);
  mimiIntelligenceService.clearOwnerScope(userA);
  const srcA = await mimiIntelligenceService.ingest({
    text: 'User Alpha private indigo dye ledger',
    chamberOrigin: 'Pocket',
  });
  await mimiIntelligenceService.analyze(srcA.mio.id);

  assert.equal(mimiIntelligenceService.getAllMios(userA).length, 2);
  assert.equal(mimiIntelligenceService.getPendingProposals(userA).length, 1);

  // Switch to User B -> must see zero records from User A
  mimiIntelligenceService.setActiveOwner(userB);
  mimiIntelligenceService.clearOwnerScope(userB);
  assert.equal(mimiIntelligenceService.getAllMios(userB).length, 0);
  assert.equal(mimiIntelligenceService.getPendingProposals(userB).length, 0);
  const retrievedForB = await mimiIntelligenceService.retrieve('indigo', undefined, userB);
  assert.equal(retrievedForB.length, 0);

  // Clean up
  mimiIntelligenceService.clearOwnerScope(userA);
  mimiIntelligenceService.clearOwnerScope(userB);
});

test('Mimi Intelligence Service ingests sources and assigns user_statement epistemic status', async () => {
  const uid = `creator_ingest_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(uid);
  mimiIntelligenceService.clearOwnerScope(uid);

  const record = await mimiIntelligenceService.ingest({
    text: 'Travertine stone thresholds and Venetian water channels.',
    chamberOrigin: 'Pocket',
  });

  assert.ok(record.mio.id.startsWith('mio_src_'));
  assert.equal(record.mio.ownerId, uid);
  assert.equal(record.mio.epistemicStatus, 'user_statement');
  assert.equal(record.mio.lifecycle, 'approved');
  assert.equal(record.mio.memoryScope, 'working');
  assert.equal(record.mio.isDemoSample, false);
  assert.ok(record.extractedKeywords.includes('travertine'));
});

test('Mimi Intelligence Service generates interpretive motif proposal with pending status and no automatic memory consent', async () => {
  const uid = `creator_analyze_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(uid);
  mimiIntelligenceService.clearOwnerScope(uid);

  const source = await mimiIntelligenceService.ingest({
    text: 'Silver halide 35mm film grain on uncoated rag paper.',
  });

  const proposals = await mimiIntelligenceService.analyze(source.mio.id);
  assert.equal(proposals.length, 1);
  assert.equal(proposals[0].mio.ownerId, uid);
  assert.equal(proposals[0].mio.lifecycle, 'pending');
  assert.equal(proposals[0].mio.epistemicStatus, 'interpretation');
  assert.equal(proposals[0].mio.consent.allowMemory, false);
  assert.ok(proposals[0].mio.confidence! > 0);
});

test('Mimi Intelligence Service approval promotes pending proposal to taste memory, and revokeAndDelete removes it', async () => {
  const uid = `creator_approve_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(uid);
  mimiIntelligenceService.clearOwnerScope(uid);

  const source = await mimiIntelligenceService.ingest({
    text: 'Unbleached linen bookbinding and brass corner pins.',
  });
  const proposals = await mimiIntelligenceService.analyze(source.mio.id);
  const targetPending = proposals[0].mio;

  const reviewResult = await mimiIntelligenceService.review(targetPending.id, {
    action: 'approve',
    targetMemoryScope: 'taste',
    reasonNote: 'Approved for Taste Memory',
  });

  assert.equal(reviewResult.mio.lifecycle, 'approved');
  assert.equal(reviewResult.promotedToScope, 'taste');
  assert.equal(reviewResult.mio.consent.allowMemory, true);
  assert.equal(reviewResult.auditEntry.action, 'approve');

  const retrieved = await mimiIntelligenceService.retrieve('linen', 'taste', uid);
  assert.equal(retrieved.length, 1);

  const revokeAudit = await mimiIntelligenceService.revokeAndDelete(targetPending.id, 'Creator deleted motif');
  assert.ok(revokeAudit);
  assert.equal(revokeAudit.action, 'revoke');
  assert.equal(revokeAudit.newLifecycle, 'deleted');

  const retrievedAfterDelete = await mimiIntelligenceService.retrieve('linen', 'taste', uid);
  assert.equal(retrievedAfterDelete.length, 0);
});

test('Mimi Intelligence Service rejection prevents covert persistence and revokes consent', async () => {
  const uid = `creator_reject_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(uid);
  mimiIntelligenceService.clearOwnerScope(uid);

  const source = await mimiIntelligenceService.ingest({ text: 'Experimental red dye specimen' });
  const proposals = await mimiIntelligenceService.analyze(source.mio.id);
  const proposalId = proposals[0].mio.id;

  const rejectedResult = await mimiIntelligenceService.review(proposalId, {
    action: 'reject',
    reasonNote: 'Do not remember red dye preference',
  });

  assert.equal(rejectedResult.mio.lifecycle, 'rejected');
  assert.equal(rejectedResult.mio.consent.allowMemory, false);
  assert.equal(rejectedResult.mio.consent.allowReuse, false);
});

test('Mimi Intelligence Service traces provenance DAG graph for derived artifacts', async () => {
  const uid = `creator_trace_${Date.now()}`;
  mimiIntelligenceService.setActiveOwner(uid);
  mimiIntelligenceService.clearOwnerScope(uid);

  const source = await mimiIntelligenceService.ingest({ text: 'Istrian travertine and Scarpa brass joints' });
  const artifact = await mimiIntelligenceService.compose(
    {
      title: 'Architectural Restraint Monograph',
      conceptPrompt: 'Reconcile travertine with 35mm halide grain',
      targetChamber: 'Studio',
      toneTag: 'Chic',
    },
    [source.mio.id]
  );

  const graph = await mimiIntelligenceService.trace(artifact.mio.id);
  assert.equal(graph.artifactId, artifact.mio.id);
  assert.ok(graph.nodes.length >= 2);
  assert.ok(graph.edges.length >= 1);
  assert.equal(graph.edges[0].fromId, source.mio.id);
});
