import type { IncomingMessage, Server } from 'http';
import type { Duplex } from 'stream';
import { WebSocketServer, WebSocket } from 'ws';
import { Modality, type LiveServerMessage } from '@google/genai';
import {
  buildInspectorSystemInstruction,
  getGeminiLiveClient,
  normalizeInspectorVoice,
  normalizeVoiceAge,
  sanitizeInspectorContext
} from './inspectorService.ts';

const LIVE_WS_PATH = '/ws/inspector-live';
const GEMINI_LIVE_MODEL = 'gemini-4-live';
const IDLE_TIMEOUT_MS = 10 * 60 * 1000;
const MAX_PAYLOAD_BYTES = 256 * 1024; // 256 KB per WS frame

interface ClientWsMessage {
  type?: string;
  voice?: string;
  voiceAge?: string;
  data?: string;
  context?: Record<string, unknown>;
}

const liveRateBuckets = new Map<string, number[]>();

function stripDefaultPort(host: string): string {
  return host.trim().toLowerCase().replace(/:(80|443)$/, '');
}

function getAllowedHostnames(req: IncomingMessage): Set<string> {
  const allowed = new Set<string>();
  const addRaw = (raw: string | string[] | undefined) => {
    if (!raw) return;
    const text = Array.isArray(raw) ? raw.join(',') : raw;
    for (const part of text.split(',')) {
      const cleaned = stripDefaultPort(part);
      if (cleaned) {
        allowed.add(cleaned);
        allowed.add(cleaned.split(':')[0]);
      }
    }
  };
  addRaw(req.headers['x-forwarded-host']);
  addRaw(req.headers.host);
  if (process.env.RENDER_EXTERNAL_HOSTNAME) {
    addRaw(process.env.RENDER_EXTERNAL_HOSTNAME);
  }
  if (process.env.RENDER_EXTERNAL_URL) {
    try {
      addRaw(new URL(process.env.RENDER_EXTERNAL_URL).host);
    } catch {
      // ignore invalid URL
    }
  }
  if (process.env.APP_URL) {
    try {
      addRaw(new URL(process.env.APP_URL).host);
    } catch {
      // ignore invalid URL
    }
  }
  return allowed;
}

function isSameOriginUpgrade(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  const allowed = getAllowedHostnames(req);
  if (allowed.size === 0) return false;
  try {
    const parsed = new URL(origin);
    const originHost = stripDefaultPort(parsed.host);
    const originName = parsed.hostname.toLowerCase();
    return allowed.has(originHost) || allowed.has(originName);
  } catch {
    return false;
  }
}

function getUpgradeIp(req: IncomingMessage): string {
  const xff = req.headers['x-forwarded-for'];
  if (typeof xff === 'string' && xff.trim()) {
    return xff.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function allowLiveConnection(ip: string): boolean {
  const now = Date.now();
  const windowMs = 5 * 60 * 1000;
  const cutoff = now - windowMs;
  if (liveRateBuckets.size > 1000) {
    for (const [k, list] of liveRateBuckets.entries()) {
      const fresh = list.filter((t) => t > cutoff);
      if (fresh.length === 0) liveRateBuckets.delete(k);
      else liveRateBuckets.set(k, fresh);
    }
  }
  const recent = (liveRateBuckets.get(ip) || []).filter((t) => t > cutoff);
  if (recent.length >= 20) {
    liveRateBuckets.set(ip, recent);
    return false;
  }
  recent.push(now);
  liveRateBuckets.set(ip, recent);
  return true;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

export function attachInspectorLiveWs(server: Server): void {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: MAX_PAYLOAD_BYTES
  });

  server.on('upgrade', (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const pathname = (req.url || '').split('?')[0];
    if (pathname !== LIVE_WS_PATH) {
      return;
    }

    if (!isSameOriginUpgrade(req)) {
      socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');
      socket.destroy();
      return;
    }

    const ip = getUpgradeIp(req);
    if (!allowLiveConnection(ip)) {
      socket.write('HTTP/1.1 429 Too Many Requests\r\n\r\n');
      socket.destroy();
      return;
    }

    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  wss.on('connection', (clientWs: WebSocket) => {
    const liveAi = getGeminiLiveClient();
    if (!liveAi) {
      sendJson(clientWs, {
        type: 'error',
        error:
          'A voz ao vivo precisa da chave GEMINI_API_KEY neste servidor. No Render, adicione-a em Environment → Environment Variables e faça redeploy.'
      });
      clientWs.close(1011, 'Missing API key');
      return;
    }

    let liveSession: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
    let isConnecting = false;
    let closed = false;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;

    const resetIdleTimer = () => {
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => {
        if (!closed) {
          sendJson(clientWs, {
            type: 'info',
            message: 'Chamada encerrada após alguns minutos de silêncio.'
          });
          cleanup();
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close(1000, 'Idle timeout');
          }
        }
      }, IDLE_TIMEOUT_MS);
    };

    const cleanup = () => {
      if (closed) return;
      closed = true;
      if (idleTimer) {
        clearTimeout(idleTimer);
        idleTimer = null;
      }
      if (liveSession) {
        try {
          liveSession.close();
        } catch {
          // ignore close errors
        }
        liveSession = null;
      }
    };

    resetIdleTimer();

    clientWs.on('message', async (rawData: Buffer | ArrayBuffer | Buffer[]) => {
      if (closed) return;
      resetIdleTimer();

      let msg: ClientWsMessage;
      try {
        const text = Buffer.isBuffer(rawData)
          ? rawData.toString('utf8')
          : Array.isArray(rawData)
          ? Buffer.concat(rawData).toString('utf8')
          : Buffer.from(rawData).toString('utf8');
        msg = JSON.parse(text) as ClientWsMessage;
      } catch {
        return;
      }

      if (msg.type === 'init') {
        if (liveSession || isConnecting) return;
        isConnecting = true;

        const safeContext = sanitizeInspectorContext(msg.context || {});
        safeContext.mascotVoiceAge = normalizeVoiceAge(msg.voiceAge || safeContext.mascotVoiceAge);
        const voiceName = normalizeInspectorVoice(msg.voice, safeContext.mascotGender);
        const systemInstruction = buildInspectorSystemInstruction(safeContext, {
          isVoiceMode: true
        });

        try {
          const session = await liveAi.live.connect({
            model: GEMINI_LIVE_MODEL,
            config: {
              responseModalities: [Modality.AUDIO],
              speechConfig: {
                voiceConfig: {
                  prebuiltVoiceConfig: { voiceName }
                }
              },
              inputAudioTranscription: {},
              outputAudioTranscription: {},
              systemInstruction
            },
            callbacks: {
              onmessage: (serverMsg: LiveServerMessage) => {
                if (closed) return;
                const content = serverMsg.serverContent;
                if (!content) return;

                if (content.inputTranscription?.text) {
                  sendJson(clientWs, {
                    type: 'input_transcript',
                    text: content.inputTranscription.text
                  });
                }

                if (content.outputTranscription?.text) {
                  sendJson(clientWs, {
                    type: 'output_transcript',
                    text: content.outputTranscription.text
                  });
                }

                for (const part of content.modelTurn?.parts ?? []) {
                  if (part.inlineData?.data) {
                    sendJson(clientWs, {
                      type: 'audio',
                      data: part.inlineData.data
                    });
                  }
                }

                if (content.interrupted) {
                  sendJson(clientWs, { type: 'interrupted' });
                }

                if (content.turnComplete) {
                  sendJson(clientWs, { type: 'turn_complete' });
                }
              },
              onerror: (err: unknown) => {
                const text = err instanceof Error ? err.message : String(err);
                console.error('Inspector Live session error:', text.slice(0, 260));
                if (!closed) {
                  sendJson(clientWs, {
                    type: 'error',
                    error: 'A ligação de voz com o inspetor foi interrompida. Tente ligar novamente.'
                  });
                }
              },
              onclose: () => {
                if (!closed) {
                  cleanup();
                  if (clientWs.readyState === WebSocket.OPEN) {
                    clientWs.close(1000, 'Upstream closed');
                  }
                }
              }
            }
          });

          if (closed) {
            try {
              session.close();
            } catch {
              // ignore
            }
            return;
          }

          liveSession = session;
          isConnecting = false;
          sendJson(clientWs, {
            type: 'ready',
            voice: voiceName,
            unlockedCount: safeContext.unlockedDocs.length,
            maxUnlockedDocCode: safeContext.maxUnlockedDocCode
          });
        } catch (err) {
          isConnecting = false;
          const errMsg = err instanceof Error ? err.message : String(err);
          console.error('Inspector Live connect error:', errMsg.slice(0, 300));
          let friendly = 'Não foi possível iniciar a chamada de voz agora. Tente novamente.';
          if (errMsg.includes('RESOURCE_EXHAUSTED') || errMsg.includes('429')) {
            friendly = 'Serviço de voz ocupado neste momento. Aguarde alguns segundos.';
          } else if (
            errMsg.includes('API_KEY_INVALID') ||
            errMsg.includes('PERMISSION_DENIED') ||
            errMsg.includes('401') ||
            errMsg.includes('403')
          ) {
            friendly =
              'Chave GEMINI_API_KEY inválida ou sem permissão. Verifique no Render (Environment Variables) ou em Settings > Secrets.';
          }
          sendJson(clientWs, { type: 'error', error: friendly });
          cleanup();
          if (clientWs.readyState === WebSocket.OPEN) {
            clientWs.close(1011, 'Connect failed');
          }
        }
        return;
      }

      if (msg.type === 'context_update' && liveSession) {
        try {
          const safeContext = sanitizeInspectorContext(msg.context || {});
          const systemInstruction = buildInspectorSystemInstruction(safeContext, {
            isVoiceMode: true
          });
          liveSession.sendContextUpdate({ systemInstruction });
          sendJson(clientWs, {
            type: 'context_synced',
            unlockedCount: safeContext.unlockedDocs.length,
            maxUnlockedDocCode: safeContext.maxUnlockedDocCode
          });
        } catch (err) {
          console.error(
            'Inspector Live context update error:',
            err instanceof Error ? err.message : String(err)
          );
        }
        return;
      }

      if (msg.type === 'audio' && liveSession && typeof msg.data === 'string' && msg.data.length > 0) {
        try {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000'
            }
          });
        } catch {
          // ignore transient send errors on closing sockets
        }
        return;
      }

      if (msg.type === 'stop') {
        cleanup();
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.close(1000, 'Stopped by client');
        }
      }
    });

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);
  });
}
