import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeImagePixels,
  applyCalibrationToPixels,
  buildLocalOpticalReadingReport,
  computeCoherenceFromMeasurements,
  synthesizeLocalTreatmentFromAnalysis,
} from '../src/utils/darkroomOpticalEngine';
import {
  decodeRecordPayload,
  encodeRecordPayload,
} from '../src/services/recordPayload';
import {
  DurableRecordRepository,
  type DurableRecord,
  type RecordCloudStore,
  type RecordFamily,
  type RecordLocalStore,
} from '../src/services/durableRecords';

function makeSolidRgba(width: number, height: number, r: number, g: number, b: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    out[i * 4] = r;
    out[i * 4 + 1] = g;
    out[i * 4 + 2] = b;
    out[i * 4 + 3] = 255;
  }
  return out;
}

function makeSplitRgba(
  width: number,
  height: number,
  left: [number, number, number],
  right: [number, number, number]
): Uint8ClampedArray {
  const out = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const [r, g, b] = x < width / 2 ? left : right;
      out[idx] = r;
      out[idx + 1] = g;
      out[idx + 2] = b;
      out[idx + 3] = 255;
    }
  }
  return out;
}

function createMemoryLocalStore(): RecordLocalStore {
  const store = new Map<string, DurableRecord>();
  return {
    async list(uid, family) {
      return [...store.values()].filter((r) => r.uid === uid && r.recordFamily === family);
    },
    async update(uid, family, id, change) {
      const key = `${uid}:${family}:${id}`;
      const next = change(store.get(key) || null);
      store.set(key, next);
      return next;
    },
  };
}

function createSharedCloudStore(): RecordCloudStore {
  const cloud = new Map<string, DurableRecord>();
  return {
    available(uid) {
      return Boolean(uid && uid !== 'ghost_user');
    },
    async list(uid, family) {
      return [...cloud.values()]
        .filter((r) => r.uid === uid && r.recordFamily === family)
        .map((r) => JSON.parse(JSON.stringify(r)));
    },
    async save(record) {
      const key = `${record.uid}:${record.recordFamily}:${record.id}`;
      const prev = cloud.get(key);
      const nextRev = (prev?.revision || 0) + 1;
      cloud.set(key, {
        ...JSON.parse(JSON.stringify(record)),
        revision: nextRev,
        pending: false,
      });
      return nextRev;
    },
  };
}

test('Zero-AI Darkroom Optical Engine accurately measures dark/warm vs bright/cool pixels', () => {
  const darkWarm = makeSolidRgba(32, 32, 70, 42, 24);
  const brightCool = makeSolidRgba(32, 32, 196, 224, 246);
  const highContrast = makeSplitRgba(32, 32, [15, 15, 18], [242, 240, 234]);

  const darkAnalysis = analyzeImagePixels(darkWarm, 32, 32);
  const brightAnalysis = analyzeImagePixels(brightCool, 32, 32);
  const contrastAnalysis = analyzeImagePixels(highContrast, 32, 32);

  assert.equal(darkAnalysis.tonalKey, 'low-key');
  assert.ok(darkAnalysis.colorTemperature > 10, 'warm buffer should measure positive color temperature');
  assert.equal(darkAnalysis.histogram16.length, 16);
  assert.ok(darkAnalysis.palette.length >= 1);

  assert.equal(brightAnalysis.tonalKey, 'high-key');
  assert.ok(brightAnalysis.colorTemperature < -5, 'cool buffer should measure negative color temperature');

  assert.ok(
    contrastAnalysis.rmsContrast > darkAnalysis.rmsContrast + 30,
    'high-contrast split plate should have significantly higher RMS contrast'
  );
  assert.ok(contrastAnalysis.dynamicRange > 200);
});

test('Zero-AI local treatment synthesis & optical image reading produce valid Darkroom artifacts', () => {
  const split = makeSplitRgba(40, 30, [28, 34, 48], [228, 212, 192]);
  const analysis = analyzeImagePixels(split, 40, 30);

  const synthesized = synthesizeLocalTreatmentFromAnalysis(analysis, 'Travertine Study');
  assert.ok(synthesized.suggestedTitle.length > 0);
  assert.ok((synthesized.extracted.observed?.palette.length ?? 0) >= 2);
  assert.ok(synthesized.calibration.contrast >= 10 && synthesized.calibration.contrast <= 100);
  assert.ok(synthesized.editorialCommentary.length > 10);

  const reading = buildLocalOpticalReadingReport(analysis, 'Travertine Study');
  assert.ok(reading.observedVisualFacts.lightingAndContrast.toLowerCase().includes('contrast'));
  assert.ok(reading.observedVisualFacts.dominantColors.length >= 2);
  assert.ok(reading.interpretiveHypotheses.confidenceNote.toLowerCase().includes('local'));
});

test('Non-destructive local pixel grading respects intensity=0 identity and transforms pixels at intensity=100', () => {
  const src = makeSplitRgba(24, 24, [80, 90, 100], [160, 150, 140]);

  const identity = applyCalibrationToPixels(
    src,
    24,
    24,
    { contrast: 85, temperature: 85, saturation: 75, grain: 35 },
    0
  );
  assert.deepEqual(Array.from(identity), Array.from(src), 'intensity=0 must preserve original pixels exactly');

  const graded = applyCalibrationToPixels(
    src,
    24,
    24,
    { contrast: 65, temperature: 92, saturation: 65, grain: 0 },
    100
  );
  // High temperature (> 50) should shift red up relative to blue compared to original
  const origRMinusB = src[0] - src[2];
  const gradedRMinusB = graded[0] - graded[2];
  assert.ok(gradedRMinusB > origRMinusB + 8, 'warm temperature calibration should shift red > blue');
});

test('Zero-AI local batch coherence audit scores tight series high and flags exposure/temp outliers', () => {
  const a = analyzeImagePixels(makeSolidRgba(24, 24, 120, 118, 114), 24, 24);
  const b = analyzeImagePixels(makeSolidRgba(24, 24, 126, 122, 117), 24, 24);
  const c = analyzeImagePixels(makeSolidRgba(24, 24, 118, 116, 112), 24, 24);
  const outlier = analyzeImagePixels(makeSolidRgba(24, 24, 248, 220, 140), 24, 24);

  const tightReport = computeCoherenceFromMeasurements('Monolith Haze', [
    { item: { id: 'p1', name: 'Plate 1' }, optical: a },
    { item: { id: 'p2', name: 'Plate 2' }, optical: b },
    { item: { id: 'p3', name: 'Plate 3' }, optical: c },
  ]);
  assert.ok(tightReport.coherenceScore >= 90);
  assert.equal(tightReport.flaggedIds.length, 0);

  const outlierReport = computeCoherenceFromMeasurements('Monolith Haze', [
    { item: { id: 'p1', name: 'Plate 1' }, optical: a },
    { item: { id: 'p2', name: 'Plate 2' }, optical: b },
    { item: { id: 'p3', name: 'Plate 3' }, optical: c },
    { item: { id: 'p4', name: 'Outlier' }, optical: outlier },
  ]);
  assert.ok(outlierReport.flaggedIds.includes('p4'), 'bright warm outlier should be flagged');
  assert.ok(outlierReport.coherenceScore < tightReport.coherenceScore);
});

test('Oversized uploaded image records split cleanly into SHA-256-verified chunks', async () => {
  const largeFakeImageDataUrl = `data:image/jpeg;base64,${'A'.repeat(750_000)}`;
  const record = {
    id: 'pkt_large_photo_1',
    type: 'image',
    content: { imageUrl: largeFakeImageDataUrl, prompt: 'Oversized Plate' },
  };

  const storedChunks = new Map<string, Uint8Array>();
  let uploadCounter = 0;

  const encoded = await encodeRecordPayload(record, async (blob: Blob) => {
    const url = `memory://chunk_${++uploadCounter}`;
    storedChunks.set(url, new Uint8Array(await blob.arrayBuffer()));
    return url;
  });

  const envelope = JSON.parse(encoded);
  assert.equal(envelope.format, 1);
  assert.ok(Array.isArray(envelope.chunks) && envelope.chunks.length >= 1);
  assert.ok(encoded.length < 10_000, 'parent Firestore payload envelope must stay tiny');

  const decoded = await decodeRecordPayload(encoded, async (url: string) => {
    const chunk = storedChunks.get(url);
    if (!chunk) throw new Error(`Missing chunk ${url}`);
    return chunk;
  });
  assert.deepEqual(decoded, record);

  // Tampered chunk must fail SHA-256 verification
  const firstChunkUrl = envelope.chunks[0].url;
  const tampered = new Uint8Array(storedChunks.get(firstChunkUrl)!);
  tampered[0] = tampered[0] ^ 0xff;
  storedChunks.set(firstChunkUrl, tampered);
  await assert.rejects(
    () =>
      decodeRecordPayload(encoded, async (url: string) => {
        const chunk = storedChunks.get(url);
        if (!chunk) throw new Error(`Missing chunk ${url}`);
        return chunk;
      }),
    /verification failed|corrupted|integrity/i
  );
});

test('Scribe worktable drafts, Darkroom recipes, and semiotic slips sync across two devices', async () => {
  const sharedCloud = createSharedCloudStore();
  const deviceA = new DurableRecordRepository(createMemoryLocalStore(), sharedCloud);
  const deviceB = new DurableRecordRepository(createMemoryLocalStore(), sharedCloud);
  const uid = 'user_cross_device_1';

  await deviceA.save(
    uid,
    'worktable',
    { id: 'draft_scribe_1', name: 'Scribe Manuscript', prompt: 'Volumetric quietude', updatedAt: 100 },
    false,
    { expectedChangeId: null }
  );
  await deviceA.save(
    uid,
    'treatmentRecipes',
    { id: 'recipe_local_1', name: 'Silver Halide Study', version: 1, updatedAt: 100 },
    false,
    { expectedChangeId: null }
  );
  await deviceA.save(
    uid,
    'semioticSlips',
    { id: 'slip_reading_1', label: 'Travertine Grain', updatedAt: 100 },
    false,
    { expectedChangeId: null }
  );

  // Wait for cloud flushes to settle
  await Promise.all([
    deviceA.retry(uid, 'worktable'),
    deviceA.retry(uid, 'treatmentRecipes'),
    deviceA.retry(uid, 'semioticSlips'),
  ]);

  // Device B (fresh empty local cache) hydrates from shared cloud
  const draftsB = await deviceB.list<{ id: string; name: string; prompt: string }>(uid, 'worktable');
  const recipesB = await deviceB.list<{ id: string; name: string }>(uid, 'treatmentRecipes');
  const slipsB = await deviceB.list<{ id: string; label: string }>(uid, 'semioticSlips');

  assert.equal(draftsB.length, 1);
  assert.equal(draftsB[0].prompt, 'Volumetric quietude');
  assert.equal(recipesB.length, 1);
  assert.equal(recipesB[0].name, 'Silver Halide Study');
  assert.equal(slipsB.length, 1);
  assert.equal(slipsB[0].label, 'Travertine Grain');
});
