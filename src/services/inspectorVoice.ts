export type DetectiveGender = 'male' | 'female';
export type InspectorMaleVoice = 'Charon' | 'Orus' | 'Fenrir';
export type InspectorFemaleVoice = 'Kore' | 'Aoede' | 'Leda';
export type InspectorVoiceName = InspectorMaleVoice | InspectorFemaleVoice;

export interface VoiceOptionItem {
  id: InspectorVoiceName;
  label: string;
  gender: DetectiveGender;
}

export const INSPECTOR_MALE_VOICE_OPTIONS: ReadonlyArray<VoiceOptionItem> = [
  { id: 'Charon', label: 'Grave e Calma', gender: 'male' },
  { id: 'Orus', label: 'Firme e Madura', gender: 'male' },
  { id: 'Fenrir', label: 'Intensa e Direta', gender: 'male' }
];

export const INSPECTOR_FEMALE_VOICE_OPTIONS: ReadonlyArray<VoiceOptionItem> = [
  { id: 'Kore', label: 'Firme e Clara', gender: 'female' },
  { id: 'Aoede', label: 'Serena e Expressiva', gender: 'female' },
  { id: 'Leda', label: 'Jovem e Analítica', gender: 'female' }
];

export const INSPECTOR_VOICE_OPTIONS: ReadonlyArray<VoiceOptionItem> = [
  ...INSPECTOR_MALE_VOICE_OPTIONS,
  ...INSPECTOR_FEMALE_VOICE_OPTIONS
];

export function getVoiceOptionsForGender(gender: DetectiveGender): ReadonlyArray<VoiceOptionItem> {
  return gender === 'female' ? INSPECTOR_FEMALE_VOICE_OPTIONS : INSPECTOR_MALE_VOICE_OPTIONS;
}

export function getDefaultVoiceForGender(gender: DetectiveGender): InspectorVoiceName {
  return gender === 'female' ? 'Kore' : 'Charon';
}

export type InspectorVoiceAge = 'very_young' | 'young_adult' | 'adult' | 'senior';

export interface VoiceAgeOptionItem {
  id: InspectorVoiceAge;
  step: number;
  label: string;
  shortLabel: string;
  ageRange: string;
  description: string;
}

export const INSPECTOR_VOICE_AGE_OPTIONS: ReadonlyArray<VoiceAgeOptionItem> = [
  {
    id: 'very_young',
    step: 1,
    label: 'Muito Jovem (18–22 anos)',
    shortLabel: 'Muito Jovem',
    ageRange: '18–22 anos',
    description: 'Leve, ágil e juvenil'
  },
  {
    id: 'young_adult',
    step: 2,
    label: 'Jovem Adulto (23–30 anos)',
    shortLabel: 'Jovem Adulto',
    ageRange: '23–30 anos',
    description: 'Nítida, firme e moderna'
  },
  {
    id: 'adult',
    step: 3,
    label: 'Adulto / Maduro (35–48 anos)',
    shortLabel: 'Adulto',
    ageRange: '35–48 anos',
    description: 'Experiente e equilibrada'
  },
  {
    id: 'senior',
    step: 4,
    label: 'Mais Velho / Sénior (60+ anos)',
    shortLabel: 'Mais Velho',
    ageRange: '60+ anos',
    description: 'Rouca, pausada e veterana'
  }
];

export const DEFAULT_INSPECTOR_VOICE_AGE: InspectorVoiceAge = 'adult';

export function normalizeVoiceAge(raw?: unknown): InspectorVoiceAge {
  if (raw === 'very_young' || raw === 'young_adult' || raw === 'adult' || raw === 'senior') {
    return raw;
  }
  return DEFAULT_INSPECTOR_VOICE_AGE;
}

export interface InspectorCasePayload {
  caseNumber: string;
  caseTitle: string;
  mascotName: string;
  mascotTitle: string;
  mascotGender?: DetectiveGender;
  mascotVoiceAge?: InspectorVoiceAge;
  currentStepIndex: number;
  highestUnlockedStepIndex: number;
  totalPlayableSteps: number;
  currentDocCode: string;
  currentStepTitle: string;
  maxUnlockedDocCode: string;
  lockedDocCodes: string[];
  unlockedDocs: Array<{
    stepOrder: number;
    docCode: string;
    title: string;
    summary: string;
  }>;
}

export type LiveVoiceStatus = 'idle' | 'connecting' | 'connected' | 'error';

export interface LiveVoiceCallbacks {
  onStatusChange: (status: LiveVoiceStatus, message?: string) => void;
  onSpeakingChange: (isInspectorSpeaking: boolean) => void;
  onInputTranscript: (delta: string) => void;
  onOutputTranscript: (delta: string) => void;
  onTurnComplete: () => void;
  onContextSynced: (info: { unlockedCount: number; maxUnlockedDocCode: string }) => void;
  onError: (errorMessage: string) => void;
}

function downsampleTo16k(input: Float32Array, sourceRate: number): Float32Array {
  if (sourceRate === 16000) return input;
  const ratio = sourceRate / 16000;
  const newLength = Math.max(1, Math.round(input.length / ratio));
  const result = new Float32Array(newLength);
  for (let i = 0; i < newLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    if (end <= start) {
      result[i] = input[Math.min(start, input.length - 1)] || 0;
    } else {
      let sum = 0;
      for (let j = start; j < end; j++) sum += input[j];
      result[i] = sum / (end - start);
    }
  }
  return result;
}

function floatToPcm16Base64(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
  }
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64Pcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(len / 2);
  const out = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    out[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return out;
}

export class InspectorLiveVoiceClient {
  private ws: WebSocket | null = null;
  private micStream: MediaStream | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;
  private muted = false;
  private destroyed = false;
  private ready = false;
  private hadError = false;
  private speakingTimer: number | null = null;
  private callbacks: LiveVoiceCallbacks;

  constructor(callbacks: LiveVoiceCallbacks) {
    this.callbacks = callbacks;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public async connect(
    context: InspectorCasePayload,
    voice: InspectorVoiceName,
    voiceAge: InspectorVoiceAge = DEFAULT_INSPECTOR_VOICE_AGE
  ): Promise<void> {
    if (this.destroyed) return;
    this.callbacks.onStatusChange('connecting');

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      this.callbacks.onStatusChange('error', 'O seu navegador não suporta microfone.');
      this.callbacks.onError('O seu navegador não suporta acesso ao microfone.');
      return;
    }

    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        }
      });
    } catch {
      this.callbacks.onStatusChange('error', 'Permissão de microfone negada.');
      this.callbacks.onError(
        'Não foi possível aceder ao microfone. Autorize o microfone nas definições do navegador.'
      );
      return;
    }

    if (this.destroyed) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    this.micStream = stream;

    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      try {
        this.inputCtx = new AudioCtx({ sampleRate: 16000 });
      } catch {
        this.inputCtx = new AudioCtx();
      }
      try {
        this.outputCtx = new AudioCtx({ sampleRate: 24000 });
      } catch {
        this.outputCtx = new AudioCtx();
      }
      await this.inputCtx.resume().catch(() => {});
      await this.outputCtx.resume().catch(() => {});
    } catch {
      this.callbacks.onStatusChange('error', 'Áudio não suportado.');
      this.callbacks.onError('Não foi possível inicializar o áudio no dispositivo.');
      this.disconnect();
      return;
    }

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${proto}//${window.location.host}/ws/inspector-live`;

    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onopen = () => {
      if (this.destroyed) {
        ws.close();
        return;
      }
      ws.send(
        JSON.stringify({
          type: 'init',
          voice,
          voiceAge,
          context
        })
      );
    };

    ws.onmessage = (event) => {
      if (this.destroyed) return;
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(event.data)) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'ready') {
        this.ready = true;
        this.startMicCapture();
        this.callbacks.onStatusChange('connected');
        this.callbacks.onContextSynced({
          unlockedCount: Number(msg.unlockedCount) || context.unlockedDocs.length,
          maxUnlockedDocCode: String(msg.maxUnlockedDocCode || context.maxUnlockedDocCode)
        });
        return;
      }

      if (msg.type === 'context_synced') {
        this.callbacks.onContextSynced({
          unlockedCount: Number(msg.unlockedCount) || context.unlockedDocs.length,
          maxUnlockedDocCode: String(msg.maxUnlockedDocCode || context.maxUnlockedDocCode)
        });
        return;
      }

      if (msg.type === 'audio' && typeof msg.data === 'string') {
        this.playOutputChunk(msg.data);
        return;
      }

      if (msg.type === 'interrupted') {
        this.clearPlaybackQueue();
        this.callbacks.onSpeakingChange(false);
        return;
      }

      if (msg.type === 'input_transcript' && typeof msg.text === 'string') {
        this.callbacks.onInputTranscript(msg.text);
        return;
      }

      if (msg.type === 'output_transcript' && typeof msg.text === 'string') {
        this.callbacks.onOutputTranscript(msg.text);
        return;
      }

      if (msg.type === 'turn_complete') {
        this.callbacks.onTurnComplete();
        return;
      }

      if (msg.type === 'error' && typeof msg.error === 'string') {
        this.hadError = true;
        this.callbacks.onError(msg.error);
        this.callbacks.onStatusChange('error', msg.error);
        this.disconnect(true);
      }
    };

    ws.onerror = () => {
      if (!this.destroyed && !this.hadError) {
        this.hadError = true;
        this.callbacks.onError(
          'Não foi possível abrir a ligação de voz neste endereço. Confirme se o deploy mais recente está ativo no Render e se GEMINI_API_KEY está configurada.'
        );
        this.callbacks.onStatusChange('error', 'Falha na ligação');
      }
    };

    ws.onclose = (event) => {
      if (!this.destroyed) {
        const wasConnected = this.ready;
        this.cleanupResources();
        if (wasConnected) {
          this.callbacks.onStatusChange('idle');
        } else if (!this.hadError) {
          this.hadError = true;
          const detail =
            event.code === 1011
              ? 'Verifique a chave GEMINI_API_KEY nas Environment Variables do Render.'
              : 'O servidor encerrou a ligação de voz antes de iniciar. Confirme o deploy mais recente no Render.';
          this.callbacks.onError(detail);
          this.callbacks.onStatusChange('error', detail);
        }
      }
    };
  }

  public sendContextUpdate(context: InspectorCasePayload): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN || !this.ready) return;
    this.ws.send(
      JSON.stringify({
        type: 'context_update',
        context
      })
    );
  }

  private startMicCapture(): void {
    if (!this.inputCtx || !this.micStream) return;
    const source = this.inputCtx.createMediaStreamSource(this.micStream);
    const processor = this.inputCtx.createScriptProcessor(4096, 1, 1);

    // Connect through a muted gain node so the browser never echoes mic back to speakers
    const silentGain = this.inputCtx.createGain();
    silentGain.gain.value = 0;

    source.connect(processor);
    processor.connect(silentGain);
    silentGain.connect(this.inputCtx.destination);

    const nativeRate = this.inputCtx.sampleRate;
    processor.onaudioprocess = (event) => {
      if (this.destroyed || this.muted || !this.ready) return;
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const channel = event.inputBuffer.getChannelData(0);
      const resampled = nativeRate === 16000 ? channel : downsampleTo16k(channel, nativeRate);
      const base64 = floatToPcm16Base64(resampled);
      this.ws.send(JSON.stringify({ type: 'audio', data: base64 }));
    };

    this.sourceNode = source;
    this.processor = processor;
  }

  private playOutputChunk(base64: string): void {
    if (!this.outputCtx) return;
    if (this.outputCtx.state === 'suspended') {
      void this.outputCtx.resume().catch(() => {});
    }

    const pcm = base64Pcm16ToFloat32(base64);
    if (pcm.length === 0) return;

    const buffer = this.outputCtx.createBuffer(1, pcm.length, 24000);
    buffer.getChannelData(0).set(pcm);

    const src = this.outputCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.outputCtx.destination);

    const now = this.outputCtx.currentTime;
    if (this.nextStartTime < now + 0.02) {
      this.nextStartTime = now + 0.04;
    }

    this.activeSources.add(src);
    this.callbacks.onSpeakingChange(true);

    src.onended = () => {
      this.activeSources.delete(src);
      if (this.activeSources.size === 0) {
        if (this.speakingTimer) window.clearTimeout(this.speakingTimer);
        this.speakingTimer = window.setTimeout(() => {
          if (this.activeSources.size === 0 && !this.destroyed) {
            this.callbacks.onSpeakingChange(false);
          }
        }, 160);
      }
    };

    src.start(this.nextStartTime);
    this.nextStartTime += buffer.duration;
  }

  private clearPlaybackQueue(): void {
    for (const src of this.activeSources) {
      try {
        src.stop();
      } catch {
        // ignore
      }
    }
    this.activeSources.clear();
    this.nextStartTime = this.outputCtx ? this.outputCtx.currentTime : 0;
  }

  private cleanupResources(): void {
    this.ready = false;
    this.clearPlaybackQueue();
    if (this.speakingTimer) {
      window.clearTimeout(this.speakingTimer);
      this.speakingTimer = null;
    }
    if (this.processor) {
      try {
        this.processor.disconnect();
      } catch {
        // ignore
      }
      this.processor.onaudioprocess = null;
      this.processor = null;
    }
    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // ignore
      }
      this.sourceNode = null;
    }
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
      this.micStream = null;
    }
    if (this.inputCtx) {
      void this.inputCtx.close().catch(() => {});
      this.inputCtx = null;
    }
    if (this.outputCtx) {
      void this.outputCtx.close().catch(() => {});
      this.outputCtx = null;
    }
    this.callbacks.onSpeakingChange(false);
  }

  public disconnect(keepErrorStatus = false): void {
    this.destroyed = true;
    if (this.ws) {
      try {
        if (this.ws.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ type: 'stop' }));
        }
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
    this.cleanupResources();
    if (!keepErrorStatus) {
      this.callbacks.onStatusChange('idle');
    }
  }
}

export async function requestInspectorTtsAudio(
  text: string,
  voice: InspectorVoiceName,
  gender?: DetectiveGender,
  voiceAge: InspectorVoiceAge = DEFAULT_INSPECTOR_VOICE_AGE
): Promise<string> {
  const resp = await fetch('/api/game/inspector-tts', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Requested-With': 'XMLHttpRequest'
    },
    body: JSON.stringify({ text, voice, gender, voiceAge })
  });
  const contentType = (resp.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    if (resp.status === 404) {
      throw new Error(
        'A rota de voz ainda não existe no servidor publicado. Faça um novo deploy no Render com a versão mais recente.'
      );
    }
    throw new Error(
      `O servidor devolveu uma resposta inesperada (HTTP ${resp.status}). Tente novamente em instantes.`
    );
  }
  const data = (await resp.json().catch(() => ({}))) as {
    audioBase64?: string;
    mimeType?: string;
    error?: string;
  };
  if (!resp.ok || !data.audioBase64) {
    throw new Error(data.error || 'Não foi possível gerar a voz do inspetor.');
  }

  const binary = atob(data.audioBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
  return URL.createObjectURL(blob);
}
