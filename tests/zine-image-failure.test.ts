import test from 'node:test';
import assert from 'node:assert/strict';
import { generateAndTreatZineImage, generateZineImage } from '../src/services/geminiService';

test('Failed zine generation preserves provider error and never becomes an SVG passed to editing', async t => {
  const urls: string[] = [];
  t.mock.method(globalThis, 'fetch', async (input: any) => {
    urls.push(String(input));
    return Response.json({ error: 'The selected Gateway image model is unavailable.', code: 'GATEWAY_MODEL_UNAVAILABLE' }, { status: 502 });
  });
  await assert.rejects(generateAndTreatZineImage({ prompt: 'A wool coat', aspectRatio: '3:4', size: '1K',
    treatment: { name: 'Editorial', calibration: {} } as any }), /selected Gateway image model/);
  assert.deepEqual(urls, ['/api/gemini/generate-image']);
});

test('Successful HTTP response with SVG placeholder is not accepted as generated raster', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ imageUrl: 'data:image/svg+xml;base64,fixture' }));
  await assert.rejects(generateZineImage('Coat', '3:4', '1K'), /no usable raster/);
});
