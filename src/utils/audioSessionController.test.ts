import test from 'node:test';
import assert from 'node:assert/strict';
import type { AddressInfo } from 'node:net';
import { AudioSessionController, globalAudioSession } from './audioSessionController';
import { createMimiServer } from '../../server';

test('Soundcheck audio session transitions idle -> recording -> processing -> attached without fabricating transcripts', async () => {
  globalAudioSession.reset();
  const sourceId = 'test_studio_mic';
  const started = await globalAudioSession.startRecording(sourceId, 'voice_note');
  assert.equal(started, true);

  // Idempotent repeat start by same owner returns true without breaking lock
  const repeatStart = await globalAudioSession.startRecording(sourceId, 'voice_note');
  assert.equal(repeatStart, true);

  const recState = globalAudioSession.getState();
  assert.equal(recState.status, 'recording');
  assert.equal(recState.mode, 'voice_note');
  assert.equal(recState.captureOrigin, 'app_media_recorder');
  assert.equal(recState.activeSourceId, sourceId);

  // Attempting to start second session from another source fails & locks
  const secondStarted = await globalAudioSession.startRecording('other_source', 'dictation');
  assert.equal(secondStarted, false);
  assert.match(globalAudioSession.getState().errorMessage || '', /locked by source/);

  // Stop recording -> Update 105: never fabricate simulated speech transcript
  const attached = await globalAudioSession.stopRecording();
  assert.notEqual(attached, null);
  assert.equal(attached?.mode, 'voice_note');
  assert.equal(attached?.captureOrigin, 'app_media_recorder');
  assert.equal(attached?.transcriptionStatus, 'untranscribed');
  assert.equal(attached?.transcript, undefined);

  globalAudioSession.cancelRecording();
  assert.equal(globalAudioSession.getState().status, 'cancelled');
  globalAudioSession.reset();
});

test('Soundcheck coordinates external locks between app recorder and OS dictation and cleans up tracks on cancel/reset', async () => {
  const controller = new AudioSessionController();

  // Acquire external OS dictation lock
  const osLock = controller.acquireExternalLock('studio_os_dictation', 'dictation', 'os_dictation');
  assert.equal(osLock, true);
  assert.equal(controller.getState().captureOrigin, 'os_dictation');
  assert.equal(controller.isBusyForSource('voice_recorder_modal'), true);

  // App modal cannot simultaneously seize microphone while OS dictation is active
  const modalLock = controller.acquireExternalLock('voice_recorder_modal', 'voice_note', 'app_media_recorder');
  assert.equal(modalLock, false);
  assert.match(controller.getState().errorMessage || '', /locked by source \[studio_os_dictation\]/);

  // Releasing from wrong owner does not release lock
  controller.releaseExternalLock('voice_recorder_modal');
  assert.equal(controller.getState().status, 'recording');

  // Releasing from owning source restores idle cleanly
  controller.releaseExternalLock('studio_os_dictation');
  assert.equal(controller.getState().status, 'idle');

  // Now modal can acquire app_media_recorder lock
  const modalLockAfter = controller.acquireExternalLock('voice_recorder_modal', 'voice_note', 'app_media_recorder');
  assert.equal(modalLockAfter, true);
  assert.equal(controller.getState().captureOrigin, 'app_media_recorder');
  controller.reset();
});

test('Soundcheck stops all MediaStream tracks cleanly on cancel and stop', async () => {
  const controller = new AudioSessionController();
  let stoppedCount = 0;
  const origNavigatorDesc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const origMediaRecorder = (globalThis as any).MediaRecorder;

  class MockMediaRecorder {
    public state = 'inactive';
    public mimeType = 'audio/webm';
    public ondataavailable: ((e: any) => void) | null = null;
    public onstop: (() => void) | null = null;
    constructor(_stream: any) {}
    start() {
      this.state = 'recording';
    }
    stop() {
      this.state = 'inactive';
      if (this.ondataavailable) {
        this.ondataavailable({ data: new Blob(['abc'], { type: 'audio/webm' }) });
      }
      if (this.onstop) this.onstop();
    }
  }

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        getUserMedia: async () => ({
          getTracks: () => [
            {
              stop: () => {
                stoppedCount += 1;
              },
            },
          ],
        }),
      },
    },
  });
  (globalThis as any).MediaRecorder = MockMediaRecorder;

  try {
    const ok = await controller.startRecording('track_test', 'voice_note');
    assert.equal(ok, true);
    const attached = await controller.stopRecording();
    assert.equal(stoppedCount, 1);
    assert.ok(attached?.blob);
    assert.equal(attached?.transcript, undefined);

    const ok2 = await controller.startRecording('track_test_cancel', 'voice_note');
    assert.equal(ok2, true);
    controller.cancelRecording();
    assert.equal(stoppedCount, 2);
  } finally {
    controller.reset();
    if (origNavigatorDesc) {
      Object.defineProperty(globalThis, 'navigator', origNavigatorDesc);
    } else {
      delete (globalThis as any).navigator;
    }
    (globalThis as any).MediaRecorder = origMediaRecorder;
  }
});

test('Server /api/gemini/transcribe refuses fabricated fallback text when provider is unavailable (503)', async () => {
  const prevGeminiKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  const httpServer = await createMimiServer({ serveFrontend: false });
  await new Promise<void>((resolve) => httpServer.listen(0, '127.0.0.1', () => resolve()));
  const port = (httpServer.address() as AddressInfo).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    const res = await fetch(`${baseUrl}/api/gemini/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        data: 'ZmFrZQ==',
        mimeType: 'audio/webm',
        mode: 'verbatim',
      }),
    });

    // Must NOT return 200 OK with fabricated prose when Gemini is unavailable
    assert.notEqual(res.status, 200);
    const body = await res.json();
    assert.equal(body.transcript, undefined);
    assert.equal(body.text, undefined);
    assert.ok(
      res.status === 503 || res.status === 401 || res.status === 403,
      `Expected unavailable/auth failure status, got ${res.status}`
    );
  } finally {
    if (prevGeminiKey !== undefined) process.env.GEMINI_API_KEY = prevGeminiKey;
    await new Promise<void>((resolve) => httpServer.close(() => resolve()));
  }
});
