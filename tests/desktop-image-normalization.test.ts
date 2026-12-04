import test from 'node:test';
import assert from 'node:assert/strict';
import { detectMimeTypeFromBytes } from '../src/utils/firebaseMediaPipeline';
import {
  hasHeicMagicBytes,
  isHeicOrHeifCandidate,
  repairStoredImageSource,
  replaceFileExtension,
} from '../src/utils/imageNormalization';
import {
  POCKET_UPLOAD_ACCEPT,
  classifyUploadedPocketFile,
} from '../src/utils/pocketUpload';
import { isSupportedImageFile } from '../src/utils/wardrobeBatchImport';

function buildFtypBox(majorBrand: string, compatBrands: string[] = []): Uint8Array {
  const totalLen = 16 + compatBrands.length * 4;
  const bytes = new Uint8Array(totalLen);
  bytes[3] = totalLen;
  // 'ftyp'
  bytes[4] = 0x66;
  bytes[5] = 0x74;
  bytes[6] = 0x79;
  bytes[7] = 0x70;
  for (let i = 0; i < 4; i++) {
    bytes[8 + i] = majorBrand.charCodeAt(i);
  }
  compatBrands.forEach((brand, idx) => {
    const offset = 16 + idx * 4;
    for (let i = 0; i < 4; i++) {
      bytes[offset + i] = brand.charCodeAt(i);
    }
  });
  return bytes;
}

test('detectMimeTypeFromBytes distinguishes HEIC, HEIF, AVIF, MOV, M4A, and MP4 ISO BMFF headers accurately', () => {
  assert.equal(detectMimeTypeFromBytes(buildFtypBox('heic')), 'image/heic');
  assert.equal(detectMimeTypeFromBytes(buildFtypBox('heix')), 'image/heic');
  assert.equal(detectMimeTypeFromBytes(buildFtypBox('mif1', ['heic'])), 'image/heic');
  assert.equal(detectMimeTypeFromBytes(buildFtypBox('mif1')), 'image/heif');
  assert.equal(detectMimeTypeFromBytes(buildFtypBox('mif1', ['avif'])), 'image/avif');
  assert.equal(detectMimeTypeFromBytes(buildFtypBox('avif')), 'image/avif');
  assert.equal(detectMimeTypeFromBytes(buildFtypBox('qt  ')), 'video/quicktime');
  assert.equal(detectMimeTypeFromBytes(buildFtypBox('M4A ')), 'audio/mp4');
  assert.equal(detectMimeTypeFromBytes(buildFtypBox('isom')), 'video/mp4');

  assert.equal(hasHeicMagicBytes(buildFtypBox('heic')), true);
  assert.equal(hasHeicMagicBytes(buildFtypBox('mif1')), true);
  assert.equal(hasHeicMagicBytes(buildFtypBox('isom')), false);
});

test('desktop HEIC/HEIF detection, filename rewriting, and upload accept contracts work when Windows omits file.type', () => {
  assert.equal(
    isHeicOrHeifCandidate({ fileName: 'IMG_7202.HEIC', mimeType: '' }),
    true
  );
  assert.equal(
    isHeicOrHeifCandidate({ url: 'data:image/heic;base64,AAAA' }),
    true
  );
  assert.equal(
    isHeicOrHeifCandidate({ fileName: 'photo.jpg', mimeType: 'image/jpeg' }),
    false
  );
  assert.equal(replaceFileExtension('IMG_7202.HEIC', 'jpg'), 'IMG_7202.jpg');

  // Pocket upload classification & accept string
  assert.match(POCKET_UPLOAD_ACCEPT, /\.heic/i);
  assert.match(POCKET_UPLOAD_ACCEPT, /\.heif/i);
  const pocketClass = classifyUploadedPocketFile('IMG_7202.HEIC', '');
  assert.equal(pocketClass.kind, 'image');
  assert.equal(pocketClass.mimeType, 'image/heic');

  // Wardrobe batch import accepts desktop HEIC with empty browser MIME type
  const wardrobeCheck = isSupportedImageFile({
    name: 'IMG_7201.HEIC',
    type: '',
    size: 1_500_000,
  });
  assert.equal(wardrobeCheck.ok, true);
});

test('repairStoredImageSource fixes mislabeled octet-stream PNG data URLs immediately', async () => {
  // Minimal valid 1x1 transparent PNG bytes wrapped as mislabeled data:application/octet-stream
  const pngBase64 =
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
  const brokenDataUrl = `data:application/octet-stream;base64,${pngBase64}`;

  const repaired = await repairStoredImageSource(brokenDataUrl, 'IMG_7202.png');
  assert.ok(repaired);
  assert.equal(repaired!.repaired, true);
  assert.equal(repaired!.mimeType, 'image/png');
  assert.equal(repaired!.dataUrl, `data:image/png;base64,${pngBase64}`);
});
