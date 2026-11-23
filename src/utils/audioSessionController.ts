/**
 * SOUNDCHECK - AUTHORITATIVE SINGLE AUDIO-SESSION CONTROLLER
 *
 * Enforces a strict state contract for audio capture & microphone operations:
 * idle -> recording -> processing -> attached -> idle
 *
 * Guarantees (Update 105):
 * - Single active capture/dictation session globally across Studio, Scribe, and modals
 * - Explicit distinction between app-controlled MediaRecorder and OS/browser SpeechRecognition dictation
 * - Complete MediaStream track stop + timer cleanup on stop, cancel, lock release, and error
 * - Zero fabricated or simulated transcripts when speech/audio is untranscribed
 */

export type AudioSessionStatus =
  | 'idle'
  | 'recording'
  | 'processing'
  | 'attached'
  | 'error'
  | 'cancelled';

export type AudioCaptureMode = 'voice_note' | 'dictation' | 'scribe_interpretation';
export type AudioSessionOrigin = 'app_media_recorder' | 'os_dictation';
export type AudioCaptureDestination = 'studio' | 'scribe' | 'journal' | 'idiolect' | 'sticky_note';

export interface AcousticApertureEvent {
  id: string;
  timestamp: string;
  kind:
    | 'session_started'
    | 'lock_rejected'
    | 'transcript_committed'
    | 'transcript_duplicate_blocked'
    | 'transcript_approved'
    | 'session_stopped'
    | 'session_cancelled'
    | 'lock_released';
  sourceId: string;
  destination: AudioCaptureDestination | null;
  detail: string;
}

export interface ApprovedApertureTranscript {
  sessionId: string;
  text: string;
  destination: AudioCaptureDestination;
  approvedAt: string;
}

export interface AttachedAudioRecord {
  id: string;
  name: string;
  mimeType: string;
  blob?: Blob;
  dataUrl?: string;
  durationSeconds: number;
  mode: AudioCaptureMode;
  captureOrigin: AudioSessionOrigin;
  transcriptionStatus: 'untranscribed' | 'os_live_dictation' | 'verified_model' | 'unavailable';
  transcript?: string;
  createdAt: string;
}

export interface AudioSessionState {
  status: AudioSessionStatus;
  mode: AudioCaptureMode | null;
  captureOrigin: AudioSessionOrigin | null;
  captureDestination: AudioCaptureDestination | null;
  sessionId: string | null;
  activeSourceId: string | null;
  durationMs: number;
  audioLevel: number; // 0..100
  errorMessage: string | null;
  attachedMedia: AttachedAudioRecord | null;
  lastApprovedTranscript: ApprovedApertureTranscript | null;
}

type Listener = (state: AudioSessionState) => void;

const INITIAL_STATE: AudioSessionState = {
  status: 'idle',
  mode: null,
  captureOrigin: null,
  captureDestination: null,
  sessionId: null,
  activeSourceId: null,
  durationMs: 0,
  audioLevel: 0,
  errorMessage: null,
  attachedMedia: null,
  lastApprovedTranscript: null,
};

function inferDestinationFromSource(sourceId: string): AudioCaptureDestination {
  const lower = sourceId.toLowerCase();
  if (lower.includes('scribe') || lower.includes('voice_recorder')) return 'scribe';
  if (lower.includes('idiolect') || lower.includes('dossier')) return 'idiolect';
  if (lower.includes('sticky') || lower.includes('journal') || lower.includes('note')) return 'journal';
  return 'studio';
}

export class AudioSessionController {
  private state: AudioSessionState = { ...INITIAL_STATE };
  private listeners: Set<Listener> = new Set();
  private timerId: ReturnType<typeof setInterval> | null = null;
  private idleResetTimerId: ReturnType<typeof setTimeout> | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private mediaStream: MediaStream | null = null;
  private audioChunks: Blob[] = [];
  private externalLockOwner: string | null = null;
  private eventLog: AcousticApertureEvent[] = [];
  private committedTranscriptHashes: Map<string, Set<string>> = new Map();

  private pushEvent(
    kind: AcousticApertureEvent['kind'],
    sourceId: string,
    destination: AudioCaptureDestination | null,
    detail: string
  ) {
    const entry: AcousticApertureEvent = {
      id: `ap_evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      kind,
      sourceId,
      destination,
      detail,
    };
    this.eventLog = [entry, ...this.eventLog].slice(0, 40);
  }

  public getEventLog(): AcousticApertureEvent[] {
    return [...this.eventLog];
  }

  public getState(): AudioSessionState {
    return { ...this.state };
  }

  public isBusyForSource(sourceId: string): boolean {
    if (this.externalLockOwner && this.externalLockOwner !== sourceId) {
      return true;
    }
    if (
      (this.state.status === 'recording' || this.state.status === 'processing') &&
      this.state.activeSourceId &&
      this.state.activeSourceId !== sourceId
    ) {
      return true;
    }
    return false;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.getState());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    const currentState = this.getState();
    this.listeners.forEach((fn) => fn(currentState));
  }

  /**
   * Deduplicates transcription commits per capture session so two overlapping
   * transcription listeners or duplicate browser speech events cannot double-insert text.
   */
  public registerTranscriptCommit(sourceId: string, rawSegment: string): boolean {
    const normalized = rawSegment.trim().replace(/\s+/g, ' ');
    if (!normalized) return false;
    const sid = this.state.sessionId || `adhoc_${sourceId}`;
    let seen = this.committedTranscriptHashes.get(sid);
    if (!seen) {
      seen = new Set<string>();
      this.committedTranscriptHashes.set(sid, seen);
    }
    const key = normalized.toLowerCase();
    if (seen.has(key)) {
      this.pushEvent(
        'transcript_duplicate_blocked',
        sourceId,
        this.state.captureDestination,
        `Blocked duplicate transcription segment in session ${sid}`
      );
      return false;
    }
    seen.add(key);
    this.pushEvent(
      'transcript_committed',
      sourceId,
      this.state.captureDestination,
      `Committed ${normalized.length} chars to ${this.state.captureDestination || 'studio'}`
    );
    return true;
  }

  /**
   * Records an explicitly creator-approved transcript so Continuum or Idiolect
   * can restore or ingest it later without reactivating the microphone.
   */
  public approveTranscript(
    text: string,
    destination: AudioCaptureDestination = 'scribe',
    sourceId = 'creator'
  ): ApprovedApertureTranscript | null {
    const clean = text.trim();
    if (!clean) return null;
    const approved: ApprovedApertureTranscript = {
      sessionId: this.state.sessionId || `ap_approved_${Date.now()}`,
      text: clean,
      destination,
      approvedAt: new Date().toISOString(),
    };
    this.state = {
      ...this.state,
      lastApprovedTranscript: approved,
    };
    this.pushEvent(
      'transcript_approved',
      sourceId,
      destination,
      `Approved transcript (${clean.length} chars) stored for ${destination} recall`
    );
    this.notify();
    return approved;
  }

  public getLastApprovedTranscript(): ApprovedApertureTranscript | null {
    return this.state.lastApprovedTranscript;
  }

  /**
   * Coordinates external capture surfaces (e.g. VoiceRecorderModal, useRecorder,
   * InlineStickyNoteComposer, or OS SpeechRecognition dictation) under the single
   * global Acoustic Aperture lock.
   */
  public acquireExternalLock(
    sourceId: string,
    mode: AudioCaptureMode,
    captureOrigin: AudioSessionOrigin = 'app_media_recorder',
    destination?: AudioCaptureDestination
  ): boolean {
    const resolvedDestination = destination || inferDestinationFromSource(sourceId);
    if (this.isBusyForSource(sourceId)) {
      const owner = this.externalLockOwner || this.state.activeSourceId;
      this.pushEvent(
        'lock_rejected',
        sourceId,
        resolvedDestination,
        `Rejected overlapping capture while [${owner}] owns Acoustic Aperture`
      );
      this.state = {
        ...this.state,
        errorMessage: `Audio session locked by source [${owner}]. Cannot initiate second session from [${sourceId}].`,
      };
      this.notify();
      return false;
    }

    // Re-acquiring by same source clears any stale pending idle reset timer
    this.clearPendingResetTimers();
    this.externalLockOwner = sourceId;
    const sessionId = `ap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.committedTranscriptHashes.set(sessionId, new Set());
    this.state = {
      ...this.state,
      status: 'recording',
      mode,
      captureOrigin,
      captureDestination: resolvedDestination,
      sessionId,
      activeSourceId: sourceId,
      durationMs: 0,
      audioLevel: captureOrigin === 'os_dictation' ? 25 : 40,
      errorMessage: null,
      attachedMedia: null,
    };
    this.pushEvent(
      'session_started',
      sourceId,
      resolvedDestination,
      `Opened ${captureOrigin} session (${sessionId}) routed to ${resolvedDestination}`
    );
    this.notify();
    return true;
  }

  public releaseExternalLock(sourceId?: string, statusAfterRelease: 'idle' | 'error' = 'idle', errorMessage: string | null = null): void {
    if (sourceId && this.externalLockOwner && this.externalLockOwner !== sourceId) {
      return;
    }
    if (sourceId && this.state.activeSourceId && this.state.activeSourceId !== sourceId) {
      return;
    }
    const prevDestination = this.state.captureDestination;
    const prevApproved = this.state.lastApprovedTranscript;
    this.clearTimers();
    this.stopMediaTracks();
    this.externalLockOwner = null;
    this.pushEvent(
      'lock_released',
      sourceId || this.state.activeSourceId || 'unknown',
      prevDestination,
      `Released Acoustic Aperture lock (${statusAfterRelease})`
    );
    this.state = {
      ...INITIAL_STATE,
      status: statusAfterRelease,
      errorMessage,
      lastApprovedTranscript: prevApproved,
    };
    this.notify();
  }

  public async startRecording(
    sourceId: string,
    mode: AudioCaptureMode,
    destination?: AudioCaptureDestination
  ): Promise<boolean> {
    const resolvedDestination = destination || inferDestinationFromSource(sourceId);
    if (this.isBusyForSource(sourceId)) {
      const owner = this.externalLockOwner || this.state.activeSourceId;
      this.pushEvent(
        'lock_rejected',
        sourceId,
        resolvedDestination,
        `Rejected overlapping capture while [${owner}] owns Acoustic Aperture`
      );
      this.state = {
        ...this.state,
        errorMessage: `Audio session locked by source [${owner}]. Cannot initiate second session from [${sourceId}].`,
      };
      this.notify();
      return false;
    }

    // Ensure idempotency if same source calls start while already recording
    if (this.state.status === 'recording' && this.state.activeSourceId === sourceId) {
      return true;
    }

    const prevApproved = this.state.lastApprovedTranscript;
    this.clearTimers();
    this.stopMediaTracks();
    this.audioChunks = [];
    this.externalLockOwner = null;

    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        this.mediaStream = stream;
        if (typeof MediaRecorder !== 'undefined') {
          this.mediaRecorder = new MediaRecorder(stream);
          this.mediaRecorder.ondataavailable = (e) => {
            if (e.data && e.data.size > 0) this.audioChunks.push(e.data);
          };
          this.mediaRecorder.start(250);
        }
      } catch (err: any) {
        this.stopMediaTracks();
        const msg =
          err?.name === 'NotAllowedError'
            ? 'Microphone permission was denied.'
            : err?.message || 'Microphone capture unavailable.';
        this.state = {
          ...INITIAL_STATE,
          status: 'error',
          errorMessage: msg,
          lastApprovedTranscript: prevApproved,
        };
        this.notify();
        return false;
      }
    }

    const sessionId = `ap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    this.committedTranscriptHashes.set(sessionId, new Set());
    this.state = {
      status: 'recording',
      mode,
      captureOrigin: 'app_media_recorder',
      captureDestination: resolvedDestination,
      sessionId,
      activeSourceId: sourceId,
      durationMs: 0,
      audioLevel: 45,
      errorMessage: null,
      attachedMedia: null,
      lastApprovedTranscript: prevApproved,
    };
    this.pushEvent(
      'session_started',
      sourceId,
      resolvedDestination,
      `Started app_media_recorder session (${sessionId}) routed to ${resolvedDestination}`
    );
    this.notify();

    this.timerId = setInterval(() => {
      if (this.state.status === 'recording') {
        this.state = {
          ...this.state,
          durationMs: this.state.durationMs + 200,
          audioLevel: Math.min(100, Math.max(10, Math.floor(35 + Math.random() * 55))),
        };
        this.notify();
      }
    }, 200);

    return true;
  }

  public async stopRecording(): Promise<AttachedAudioRecord | null> {
    if (this.state.status !== 'recording') {
      return null;
    }

    this.clearTimers();
    const capturedMode = this.state.mode || 'voice_note';
    const capturedOrigin = this.state.captureOrigin || 'app_media_recorder';
    const capturedDurationMs = this.state.durationMs;
    const capturedSourceId = this.state.activeSourceId;

    this.state = {
      ...this.state,
      status: 'processing',
      audioLevel: 0,
    };
    this.notify();

    return new Promise((resolve) => {
      let settled = false;
      const finalize = () => {
        if (settled) return;
        settled = true;
        this.stopMediaTracks();

        const mimeType = this.mediaRecorder?.mimeType || 'audio/webm';
        const blob =
          this.audioChunks.length > 0
            ? new Blob(this.audioChunks, { type: mimeType })
            : undefined;
        this.mediaRecorder = null;
        this.audioChunks = [];
        this.externalLockOwner = null;

        const durationSec = Math.max(1, Math.round(capturedDurationMs / 1000));
        // Update 105: NEVER fabricate simulated speech transcripts or editorial mandates.
        const record: AttachedAudioRecord = {
          id: `aud_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
          name:
            capturedMode === 'voice_note'
              ? 'Voice Note Specimen'
              : capturedOrigin === 'os_dictation'
              ? 'OS Dictation Session'
              : 'Spoken Audio Recording',
          mimeType,
          blob,
          durationSeconds: durationSec,
          mode: capturedMode,
          captureOrigin: capturedOrigin,
          transcriptionStatus:
            capturedOrigin === 'os_dictation' ? 'os_live_dictation' : 'untranscribed',
          transcript: undefined,
          createdAt: new Date().toISOString(),
        };

        const capturedDestination = this.state.captureDestination;
        const capturedSessionId = this.state.sessionId;
        const prevApproved = this.state.lastApprovedTranscript;

        this.pushEvent(
          'session_stopped',
          capturedSourceId || 'unknown',
          capturedDestination,
          `Stopped session (${capturedSessionId || 'active'}) after ${durationSec}s`
        );

        this.state = {
          status: 'attached',
          mode: capturedMode,
          captureOrigin: capturedOrigin,
          captureDestination: capturedDestination,
          sessionId: capturedSessionId,
          activeSourceId: capturedSourceId,
          durationMs: capturedDurationMs,
          audioLevel: 0,
          errorMessage: null,
          attachedMedia: record,
          lastApprovedTranscript: prevApproved,
        };
        this.notify();

        this.idleResetTimerId = setTimeout(() => {
          this.idleResetTimerId = null;
          if (this.state.status === 'attached') {
            this.state = {
              ...INITIAL_STATE,
              lastApprovedTranscript: this.state.lastApprovedTranscript,
            };
            this.notify();
          }
        }, 1500);

        resolve(record);
      };

      if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
        this.mediaRecorder.onstop = finalize;
        try {
          this.mediaRecorder.stop();
        } catch {
          finalize();
        }
      } else {
        finalize();
      }
    });
  }

  public cancelRecording(): void {
    const prevSource = this.state.activeSourceId || 'unknown';
    const prevDestination = this.state.captureDestination;
    const prevApproved = this.state.lastApprovedTranscript;
    this.clearTimers();
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.onstop = null;
        this.mediaRecorder.stop();
      } catch {}
    }
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.externalLockOwner = null;
    this.stopMediaTracks();

    this.pushEvent(
      'session_cancelled',
      prevSource,
      prevDestination,
      'Recording cancelled by creator'
    );

    this.state = {
      status: 'cancelled',
      mode: null,
      captureOrigin: null,
      captureDestination: null,
      sessionId: null,
      activeSourceId: null,
      durationMs: 0,
      audioLevel: 0,
      errorMessage: 'Recording cancelled by creator.',
      attachedMedia: null,
      lastApprovedTranscript: prevApproved,
    };
    this.notify();

    this.idleResetTimerId = setTimeout(() => {
      this.idleResetTimerId = null;
      if (this.state.status === 'cancelled') {
        this.state = {
          ...INITIAL_STATE,
          lastApprovedTranscript: this.state.lastApprovedTranscript,
        };
        this.notify();
      }
    }, 1000);
  }

  public reset(): void {
    this.clearTimers();
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      try {
        this.mediaRecorder.onstop = null;
        this.mediaRecorder.stop();
      } catch {}
    }
    this.mediaRecorder = null;
    this.audioChunks = [];
    this.externalLockOwner = null;
    this.stopMediaTracks();
    this.eventLog = [];
    this.committedTranscriptHashes.clear();
    this.state = { ...INITIAL_STATE };
    this.notify();
  }

  private stopMediaTracks() {
    if (this.mediaStream) {
      try {
        this.mediaStream.getTracks().forEach((track) => {
          try {
            track.stop();
          } catch {}
        });
      } catch {}
      this.mediaStream = null;
    }
  }

  private clearPendingResetTimers() {
    if (this.idleResetTimerId) {
      clearTimeout(this.idleResetTimerId);
      this.idleResetTimerId = null;
    }
  }

  private clearTimers() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    this.clearPendingResetTimers();
  }
}

export const globalAudioSession = new AudioSessionController();
