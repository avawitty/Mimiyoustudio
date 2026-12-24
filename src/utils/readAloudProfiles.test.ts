import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  READ_ALOUD_VOICE_PROFILES,
  resolveVoiceProfile,
  inferAudioMimeAndExt,
  buildReadAloudFileName,
} from './readAloudProfiles.ts';

describe('readAloudProfiles', () => {
  it('exposes the three expected editorial voice profiles mapped to valid TTS voices', () => {
    assert.equal(READ_ALOUD_VOICE_PROFILES.length, 3);
    assert.deepEqual(
      READ_ALOUD_VOICE_PROFILES.map((p) => ({ id: p.id, voiceName: p.voiceName, label: p.label })),
      [
        { id: 'mimi_aoede', voiceName: 'Aoede', label: 'Mimi (Aoede)' },
        { id: 'archival_muse', voiceName: 'Kore', label: 'Archival Muse' },
        { id: 'nocturne_voice', voiceName: 'Charon', label: 'Nocturne Voice' },
      ]
    );
  });

  it('resolves voice profiles by id, voiceName, label, and defaults to Mimi (Aoede)', () => {
    assert.equal(resolveVoiceProfile('mimi_aoede').voiceName, 'Aoede');
    assert.equal(resolveVoiceProfile('archival_muse').voiceName, 'Kore');
    assert.equal(resolveVoiceProfile('nocturne_voice').voiceName, 'Charon');

    assert.equal(resolveVoiceProfile('Kore').id, 'archival_muse');
    assert.equal(resolveVoiceProfile('charon').id, 'nocturne_voice');
    assert.equal(resolveVoiceProfile('Nocturne Voice').id, 'nocturne_voice');
    assert.equal(resolveVoiceProfile('Archival Muse').id, 'archival_muse');

    assert.equal(resolveVoiceProfile('unknown-voice').id, 'mimi_aoede');
    assert.equal(resolveVoiceProfile('').id, 'mimi_aoede');
    assert.equal(resolveVoiceProfile(null).id, 'mimi_aoede');
    assert.equal(resolveVoiceProfile(undefined).id, 'mimi_aoede');
  });

  it('infers audio mime types and extensions from data URLs', () => {
    assert.deepEqual(inferAudioMimeAndExt('data:audio/wav;base64,AAAA'), {
      mimeType: 'audio/wav',
      ext: 'wav',
    });
    assert.deepEqual(inferAudioMimeAndExt('data:audio/mpeg;base64,AAAA'), {
      mimeType: 'audio/mpeg',
      ext: 'mp3',
    });
    assert.deepEqual(inferAudioMimeAndExt('data:audio/mp3;base64,AAAA'), {
      mimeType: 'audio/mp3',
      ext: 'mp3',
    });
    assert.deepEqual(inferAudioMimeAndExt('data:audio/webm;codecs=opus;base64,AAAA'), {
      mimeType: 'audio/webm',
      ext: 'webm',
    });
    assert.deepEqual(inferAudioMimeAndExt('data:audio/ogg;base64,AAAA'), {
      mimeType: 'audio/ogg',
      ext: 'ogg',
    });
    assert.deepEqual(inferAudioMimeAndExt('data:audio/mp4;base64,AAAA'), {
      mimeType: 'audio/mp4',
      ext: 'm4a',
    });
    assert.deepEqual(inferAudioMimeAndExt(''), {
      mimeType: 'audio/wav',
      ext: 'wav',
    });
  });

  it('builds sanitized download filenames with voice id and language code', () => {
    const muse = resolveVoiceProfile('archival_muse');
    assert.equal(
      buildReadAloudFileName('The Velvet Gag: Issue #01!', muse, 'FR', 'mp3'),
      'the-velvet-gag-issue-01-archival_muse-fr.mp3'
    );

    const nocturne = resolveVoiceProfile('nocturne_voice');
    assert.equal(
      buildReadAloudFileName('   ', nocturne, '', 'wav'),
      'mimi-recitation-nocturne_voice-en.wav'
    );
  });
});
