import { PermissionsAndroid, Platform } from 'react-native';
import {
  VOICE_CHANNELS,
  VOICE_CHUNK_MS,
  VOICE_SAMPLE_RATE,
  VOICE_WS_URL,
  VOICE_WS_URL_CANDIDATES,
} from '../constants/voice';

export type VoiceAssistantMode = 'dictation' | 'conversation';
export type VoiceClientState = 'idle' | 'connecting' | 'listening' | 'processing' | 'error';

type VoiceClientEvents = {
  onState?: (state: VoiceClientState, message?: string) => void;
  onTranscript?: (text: string, isFinal: boolean) => void;
  onAssistant?: (text: string) => void;
  onError?: (message: string) => void;
};

type LiveAudioStreamModule = {
  init: (options: Record<string, unknown>) => void;
  on: (event: 'data', callback: (base64Chunk: string) => void) => void;
  start: () => void;
  stop: () => void;
};

const WS_OPEN = 1;
const PROCESSING_TIMEOUT_MS = 15000;

export class RealtimeVoiceAssistantClient {
  private ws: WebSocket | null = null;
  private stream: LiveAudioStreamModule | null = null;
  private readonly wsUrls: string[];
  private readonly events: VoiceClientEvents;
  private shouldReconnect = false;
  private isStreaming = false;
  private audioListenerInstalled = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private processingTimer: ReturnType<typeof setTimeout> | null = null;
  private mode: VoiceAssistantMode = 'dictation';
  private language = 'fr';
  private lastState: VoiceClientState = 'idle';
  private connectedUrl = '';

  constructor(events: VoiceClientEvents, wsUrl: string | string[] = VOICE_WS_URL) {
    this.events = events;
    const requested = Array.isArray(wsUrl) ? wsUrl : [wsUrl];
    this.wsUrls = dedupeUrls([...requested, ...VOICE_WS_URL_CANDIDATES]);
  }

  async start(options: { mode?: VoiceAssistantMode; language?: string } = {}): Promise<void> {
    this.mode = options.mode ?? 'dictation';
    this.language = options.language ?? 'fr';
    this.shouldReconnect = true;

    this.emitState('connecting', 'Connexion au service vocal...');
    await this.ensureMicrophonePermission();
    await this.connect();

    this.sendJson({
      type: 'start',
      mode: this.mode,
      language: this.language,
      sampleRate: VOICE_SAMPLE_RATE,
      channels: VOICE_CHANNELS,
      chunkMs: VOICE_CHUNK_MS,
    });

    this.startAudioCapture();
    this.emitState('listening', 'Ecoute en cours...');
  }

  stop(): void {
    this.shouldReconnect = false;
    this.isStreaming = false;
    this.clearReconnectTimer();

    try {
      this.stream?.stop();
    } catch {
      // Native modules can throw if stop is called twice; keep the UI responsive.
    }

    if (this.ws?.readyState !== WS_OPEN) {
      this.handleError(this.buildConnectionHelpMessage('Connexion vocale interrompue.'));
      return;
    }

    this.sendJson({ type: 'stop' });
    this.emitState('processing', 'Traitement de la voix...');
    this.startProcessingTimer();
  }

  dispose(): void {
    this.shouldReconnect = false;
    this.isStreaming = false;
    this.clearReconnectTimer();
    this.clearProcessingTimer();

    try {
      this.stream?.stop();
    } catch {
      // Keep dispose resilient on native module double-stop.
    }

    this.closeSocket();
    this.emitState('idle');
  }

  private async connect(): Promise<void> {
    if (this.ws?.readyState === WS_OPEN) return;

    let lastError = '';

    for (const url of this.wsUrls) {
      try {
        await this.connectToUrl(url);
        this.connectedUrl = url;
        return;
      } catch (error: any) {
        lastError = error?.message ? String(error.message) : 'Voice websocket error';
      }
    }

    const message = this.buildConnectionHelpMessage(
      lastError || 'Impossible de joindre le service vocal.'
    );
    this.handleError(message);
    throw new Error(message);
  }

  private scheduleReconnect(): void {
    if (this.reconnectTimer) return;

    this.emitState('connecting', 'Reconnexion au service vocal...');
    this.reconnectTimer = setTimeout(async () => {
      this.reconnectTimer = null;
      try {
        await this.connect();
        this.sendJson({
          type: 'start',
          mode: this.mode,
          language: this.language,
          sampleRate: VOICE_SAMPLE_RATE,
          channels: VOICE_CHANNELS,
          chunkMs: VOICE_CHUNK_MS,
        });
        this.emitState('listening', 'Ecoute en cours...');
      } catch {
        if (this.shouldReconnect && this.isStreaming) {
          this.scheduleReconnect();
        }
      }
    }, 900);
  }

  private startAudioCapture(): void {
    if (Platform.OS === 'web') {
      throw new Error("Le streaming audio temps reel est disponible sur l'application mobile.");
    }

    const stream = this.loadLiveAudioStream();
    if (!stream) {
      throw new Error('react-native-live-audio-stream doit etre installe pour la voix native.');
    }

    this.stream = stream;
    this.isStreaming = true;

    stream.init({
      sampleRate: VOICE_SAMPLE_RATE,
      channels: VOICE_CHANNELS,
      bitsPerSample: 16,
      audioSource: 6,
      bufferSize: VOICE_SAMPLE_RATE * 2 * VOICE_CHANNELS * (VOICE_CHUNK_MS / 1000),
      wavFile: 'beneficiaire-dictation.wav',
    });

    if (!this.audioListenerInstalled) {
      stream.on('data', (audioBase64) => {
        if (!this.isStreaming) return;
        this.sendJson({ type: 'audio', audioBase64 });
      });
      this.audioListenerInstalled = true;
    }

    stream.start();
  }

  private loadLiveAudioStream(): LiveAudioStreamModule | null {
    try {
      const moduleRef = require('react-native-live-audio-stream');
      return moduleRef.default ?? moduleRef;
    } catch {
      return null;
    }
  }

  private async ensureMicrophonePermission(): Promise<void> {
    if (Platform.OS !== 'android') return;

    const granted = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
      {
        title: 'Microphone',
        message: "E-Situation utilise le micro pour dicter le beneficiaire.",
        buttonPositive: 'Autoriser',
        buttonNegative: 'Annuler',
      }
    );

    if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
      throw new Error('Permission microphone refusee.');
    }
  }

  private handleMessage(raw: unknown): void {
    if (typeof raw !== 'string') return;

    try {
      const payload = JSON.parse(raw) as {
        type?: string;
        text?: string;
        message?: string;
        state?: VoiceClientState;
        isFinal?: boolean;
      };

      if (payload.type === 'transcript' && payload.text) {
        this.events.onTranscript?.(payload.text, !!payload.isFinal);
        this.emitState(payload.isFinal ? 'idle' : 'listening');
        return;
      }

      if (payload.type === 'assistant' && payload.text) {
        this.events.onAssistant?.(payload.text);
        return;
      }

      if (payload.type === 'state' && payload.state) {
        this.emitState(payload.state, payload.message);
        return;
      }

      if (payload.type === 'error') {
        this.handleError(payload.message || 'Erreur du service vocal.');
      }
    } catch {
      this.handleError('Message vocal invalide.');
    }
  }

  private sendJson(payload: Record<string, unknown>): void {
    if (this.ws?.readyState === WS_OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private emitState(state: VoiceClientState, message?: string): void {
    this.lastState = state;

    if (state === 'idle' || state === 'error' || state === 'listening') {
      this.clearProcessingTimer();
    }

    if ((state === 'idle' || state === 'error') && !this.isStreaming) {
      this.closeSocket();
    }

    this.events.onState?.(state, message);
  }

  private handleError(message: string): void {
    this.shouldReconnect = false;
    this.isStreaming = false;
    this.clearReconnectTimer();
    this.clearProcessingTimer();
    this.closeSocket();
    this.events.onError?.(message);
    this.emitState('error', message);
  }

  private async connectToUrl(url: string): Promise<void> {
    await new Promise<void>((resolve, reject) => {
      const ws = new WebSocket(url);
      this.ws = ws;

      let settled = false;
      const timeout = setTimeout(() => {
        if (settled) return;
        settled = true;
        try {
          ws.close();
        } catch {
          // Ignore close failures on timed-out sockets.
        }
        reject(new Error(`Connexion vocale trop lente sur ${url}.`));
      }, 8000);

      const finishReject = (error: Error) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        try {
          ws.close();
        } catch {
          // Ignore close failures while rejecting.
        }
        reject(error);
      };

      ws.onopen = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        ws.onmessage = (event) => this.handleMessage(event.data);
        ws.onerror = () => {
          this.handleError(this.buildConnectionHelpMessage('Erreur du service vocal.'));
        };
        ws.onclose = () => {
          if (this.shouldReconnect && this.isStreaming) {
            this.scheduleReconnect();
            return;
          }

          if (this.lastState === 'processing') {
            this.handleError(
              this.buildConnectionHelpMessage(
                'Connexion vocale interrompue pendant le traitement.'
              )
            );
          }
        };
        resolve();
      };

      ws.onerror = () => {
        finishReject(new Error(`Voice websocket error on ${url}`));
      };

      ws.onclose = () => {
        if (!settled) {
          finishReject(new Error(`Connexion WebSocket fermee sur ${url}`));
        }
      };
    });
  }

  private startProcessingTimer(): void {
    this.clearProcessingTimer();
    this.processingTimer = setTimeout(() => {
      this.handleError(
        this.buildConnectionHelpMessage(
          'Le traitement vocal prend trop de temps. Vous pouvez reessayer.'
        )
      );
    }, PROCESSING_TIMEOUT_MS);
  }

  private clearProcessingTimer(): void {
    if (!this.processingTimer) return;
    clearTimeout(this.processingTimer);
    this.processingTimer = null;
  }

  private clearReconnectTimer(): void {
    if (!this.reconnectTimer) return;
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
  }

  private closeSocket(): void {
    try {
      this.ws?.close();
    } catch {
      // Nothing else to do if socket closure fails.
    }
    this.ws = null;
    this.connectedUrl = '';
  }

  private buildConnectionHelpMessage(baseMessage: string): string {
    const currentUrl = this.connectedUrl || this.wsUrls[0] || VOICE_WS_URL;

    if (Platform.OS === 'android' && currentUrl.includes('10.0.2.2')) {
      return `${baseMessage} Sur un telephone physique, 10.0.2.2 ne marche pas. Configurez EXPO_PUBLIC_VOICE_WS_URL avec l'IP locale du PC, par exemple ws://172.16.2.14:8000/ws.`;
    }

    return `${baseMessage} URL vocale utilisee: ${currentUrl}`;
  }
}

function dedupeUrls(values: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of values) {
    const clean = String(value || '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    result.push(clean);
  }

  return result;
}

export async function speakWithNativeTts(text: string): Promise<void> {
  try {
    const moduleRef = require('react-native-tts');
    const tts = moduleRef.default ?? moduleRef;
    await tts.stop?.();
    tts.speak?.(text);
  } catch {
    // TTS is optional for field dictation; ignore missing native module here.
  }
}
