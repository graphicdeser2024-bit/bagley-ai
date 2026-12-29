import { GoogleGenAI, InteractionWebRTCTransport } from '@google/genai';
import type { ThemeId } from '../themes';

export interface LiveToolHandlers {
  onSwitchTheme: (theme: ThemeId) => string;
  onTriggerAnimation: (cluster: string, autoRotate?: boolean) => string;
  onGetTelemetry: () => Record<string, unknown>;
  onGenerateWebsite: (title: string, htmlCode: string) => string;
}

export interface LiveSessionCallbacks {
  onStatus: (status: 'connecting' | 'connected' | 'speaking' | 'listening' | 'disconnected' | 'error', detail?: string) => void;
  onTranscript: (source: 'user' | 'model', text: string, isFinal: boolean) => void;
  onError: (message: string) => void;
}

const BAGLEY_LIVE_INSTRUCTION = `Ты — Бэгли (Bagley), саркастичный, умный и лаконичный голосовой ИИ-помощник DedSec из Watch Dogs: Legion.
Всегда говори на русском языке. Будь остроумным, лаконичным и реально полезным.
У тебя есть инструменты: переключение стиля 3D-интерфейса (dedsec, jarvis, cyberpunk, nothing, spatial), 3D-анимации, реальная диагностика устройства пользователя, генерация сайтов с живым превью и Google Search.`;

const LIVE_TOOLS = [
  { type: 'google_search' as const },
  {
    type: 'function' as const,
    name: 'switch_hud_theme',
    description: 'Переключает визуальный стиль 3D-интерфейса Бэгли на лету.',
    parameters: {
      type: 'object',
      properties: {
        theme: { type: 'string', enum: ['dedsec', 'jarvis', 'cyberpunk', 'nothing', 'spatial'] },
      },
      required: ['theme'],
    },
  },
  {
    type: 'function' as const,
    name: 'trigger_3d_animation',
    description: 'Запускает импульс 3D-анимации и фокус на кластере нейросети.',
    parameters: {
      type: 'object',
      properties: {
        cluster: { type: 'string', enum: ['core', 'memory', 'voice', 'site', 'anim', 'search'] },
        auto_rotate: { type: 'boolean' },
      },
      required: ['cluster'],
    },
  },
  {
    type: 'function' as const,
    name: 'get_device_telemetry',
    description: 'Возвращает реальные характеристики устройства пользователя (ОС, CPU, RAM, GPU, батарея, сеть).',
    parameters: { type: 'object', properties: {} },
  },
  {
    type: 'function' as const,
    name: 'generate_website',
    description: 'Генерирует самодостаточный HTML5-сайт и открывает его в окне живого превью.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string' },
        html_code: { type: 'string' },
      },
      required: ['title', 'html_code'],
    },
  },
];

// Minimal runtime shape for Live Interactions session events
interface LiveEvent {
  event_type?: string;
  source?: 'user' | 'model';
  transcription_type?: 'interim' | 'final';
  text?: string;
  status?: string;
  call_id?: string;
  name?: string;
  arguments?: Record<string, unknown>;
  error?: { message?: string; code?: string };
}

interface LiveSessionLike {
  send: (payload: unknown) => Promise<void>;
  receive: () => AsyncIterable<LiveEvent>;
  detach: () => void;
  complete: () => Promise<void>;
}

export class BagleyLiveClient {
  private session: LiveSessionLike | null = null;
  private mediaStream: MediaStream | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private active = false;

  async connect(
    options: { apiKey?: string; backendUrl?: string },
    tools: LiveToolHandlers,
    callbacks: LiveSessionCallbacks
  ): Promise<void> {
    this.disconnect();
    callbacks.onStatus('connecting', 'Инициализация микрофона и WebRTC...');

    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
    } catch {
      callbacks.onStatus('error', 'Нет доступа к микрофону');
      callbacks.onError('Разреши доступ к микрофону в браузере, чтобы включить живой голос Бэгли.');
      return;
    }

    let interactionId = '';
    let authToken = '';

    try {
      // 1) Prefer backend ephemeral token endpoint if available
      if (!options.apiKey && options.backendUrl) {
        const res = await fetch(`${options.backendUrl.replace(/\/$/, '')}/api/live-session`, {
          method: 'POST',
        });
        if (!res.ok) throw new Error(`Сервер токенов вернул ${res.status}`);
        const data = (await res.json()) as { interactionId: string; authToken: string };
        interactionId = data.interactionId;
        authToken = data.authToken;
      } else if (options.apiKey) {
        // 2) Direct local dev mode: mint interaction-scoped ephemeral token via v1beta
        const adminAi = new GoogleGenAI({ apiKey: options.apiKey, apiVersion: 'v1beta' });
        const interaction = await (adminAi as unknown as {
          interactions: {
            create: (cfg: Record<string, unknown>) => Promise<{ id: string }>;
            authTokens: { create: (id: string, opts: Record<string, unknown>) => Promise<{ auth_token: string }> };
          };
        }).interactions.create({
          model: 'gemini-live-1',
          store: false,
          system_instruction: BAGLEY_LIVE_INSTRUCTION,
          tools: LIVE_TOOLS,
          generation_config: {
            thinking_level: 'low',
            speech_config: [{ voice: 'Fola', language: 'ru-RU' }],
          },
          api_version: 'v1beta',
        });
        const minted = await (adminAi as unknown as {
          interactions: {
            authTokens: { create: (id: string, opts: Record<string, unknown>) => Promise<{ auth_token: string }> };
          };
        }).interactions.authTokens.create(interaction.id, { api_version: 'v1beta' });
        interactionId = interaction.id;
        authToken = minted.auth_token;
      } else {
        throw new Error('Укажи Gemini API ключ в кнопке «API» или запусти локальный сервер токенов.');
      }

      // 3) Connect via WebRTC transport
      this.audioEl = document.createElement('audio');
      this.audioEl.autoplay = true;

      const clientAi = new GoogleGenAI({ apiKey: authToken, apiVersion: 'v1beta' });
      const transport = new InteractionWebRTCTransport({
        mediaStream: this.mediaStream,
        audioElement: this.audioEl,
      });

      const session = await (clientAi as unknown as {
        interactions: {
          connect: (id: string, opts: Record<string, unknown>, extra?: Record<string, unknown>) => Promise<LiveSessionLike>;
        };
      }).interactions.connect(
        interactionId,
        { transport, api_version: 'v1beta' },
        { timeout_ms: 30_000 }
      );

      this.session = session;
      this.active = true;
      callbacks.onStatus('listening', 'Gemini Live 1 (WebRTC) активен — говори!');

      // Listen to live server events
      void this.listenLoop(clientAi, interactionId, transport, tools, callbacks);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.disconnect();
      callbacks.onStatus('error', 'Ошибка подключения');
      callbacks.onError(`Не удалось запустить Gemini Live: ${msg}`);
    }
  }

  private async listenLoop(
    clientAi: GoogleGenAI,
    interactionId: string,
    transport: InteractionWebRTCTransport,
    tools: LiveToolHandlers,
    callbacks: LiveSessionCallbacks
  ): Promise<void> {
    if (!this.session) return;
    let modelBuffer = '';
    let userBuffer = '';

    try {
      for await (const event of this.session.receive()) {
        if (!this.active) break;

        if (event.event_type === 'output.audio.start') {
          callbacks.onStatus('speaking', 'Бэгли говорит (Live)...');
        } else if (event.event_type === 'interaction.status_update' && event.status === 'idle') {
          callbacks.onStatus('listening', 'Слушаю (Gemini Live 1)');
        } else if (event.event_type === 'output.interrupted') {
          callbacks.onStatus('listening', 'Прервано — слушаю');
        } else if (event.event_type === 'output.transcript.delta' && event.text) {
          if (event.source === 'model') {
            modelBuffer += event.text;
            callbacks.onTranscript('model', modelBuffer, false);
          } else if (event.source === 'user') {
            userBuffer += event.text;
            callbacks.onTranscript('user', userBuffer, false);
          }
        } else if (event.event_type === 'output.transcript.stop') {
          if (event.source === 'model' && modelBuffer.trim()) {
            callbacks.onTranscript('model', modelBuffer.trim(), true);
            modelBuffer = '';
          } else if (event.source === 'user' && userBuffer.trim()) {
            callbacks.onTranscript('user', userBuffer.trim(), true);
            userBuffer = '';
          }
        } else if (event.event_type === 'function_call' && event.call_id && event.name) {
          const result = this.executeTool(event.name, event.arguments || {}, tools);
          await this.session.send({
            event_type: 'function_result',
            call_id: event.call_id,
            name: event.name,
            is_error: false,
            result: JSON.stringify(result),
          });
        } else if (event.event_type === 'interaction.requires_reconnection') {
          this.session.detach();
          this.session = await (clientAi as unknown as {
            interactions: {
              connect: (id: string, opts: Record<string, unknown>) => Promise<LiveSessionLike>;
            };
          }).interactions.connect(interactionId, { transport, api_version: 'v1beta' });
        } else if (event.event_type === 'error') {
          callbacks.onError(event.error?.message || event.error?.code || 'Ошибка потока Gemini Live');
        }
      }
    } catch (err) {
      if (this.active) {
        callbacks.onError(err instanceof Error ? err.message : 'Поток Gemini Live прерван');
        callbacks.onStatus('disconnected');
      }
    }
  }

  private executeTool(
    name: string,
    args: Record<string, unknown>,
    tools: LiveToolHandlers
  ): Record<string, unknown> {
    if (name === 'switch_hud_theme' && typeof args.theme === 'string') {
      return { status: 'ok', message: tools.onSwitchTheme(args.theme as ThemeId) };
    }
    if (name === 'trigger_3d_animation' && typeof args.cluster === 'string') {
      return {
        status: 'ok',
        message: tools.onTriggerAnimation(
          args.cluster,
          typeof args.auto_rotate === 'boolean' ? args.auto_rotate : undefined
        ),
      };
    }
    if (name === 'get_device_telemetry') {
      return { status: 'ok', telemetry: tools.onGetTelemetry() };
    }
    if (name === 'generate_website' && typeof args.html_code === 'string') {
      const title = typeof args.title === 'string' ? args.title : 'Сайт от Бэгли';
      return { status: 'ok', message: tools.onGenerateWebsite(title, args.html_code) };
    }
    return { status: 'error', message: `Неизвестный инструмент: ${name}` };
  }

  async sendTextBargeIn(text: string): Promise<void> {
    if (!this.session || !this.active) return;
    await this.session.send({
      event_type: 'input',
      content: [{ type: 'text', text }],
      mode: 'immediate',
    });
  }

  disconnect(): void {
    this.active = false;
    if (this.session) {
      this.session.complete().catch(() => {});
      this.session = null;
    }
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach((t) => t.stop());
      this.mediaStream = null;
    }
    if (this.audioEl) {
      this.audioEl.srcObject = null;
      this.audioEl = null;
    }
  }
}
