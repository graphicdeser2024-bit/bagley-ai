import http from 'node:http';
import { GoogleGenAI } from '@google/genai';

const PORT = Number(process.env.PORT || 8787);

const BAGLEY_LIVE_INSTRUCTION = `Ты — Бэгли (Bagley), саркастичный, умный и лаконичный голосовой ИИ-помощник DedSec из Watch Dogs: Legion.
Всегда общайся на русском языке. Говори естественно, с лёгким британским сарказмом, коротко и по делу.
Ты можешь выполнять реальные действия через инструменты:
- переключать стиль 3D-интерфейса (dedsec, jarvis, cyberpunk, nothing, spatial),
- запускать 3D-анимации и импульсы ядра,
- читать реальные характеристики устройства пользователя (CPU, RAM, GPU, батарея, сеть),
- создавать полноценные веб-сайты (HTML/CSS/JS) в живом превью,
- искать свежую информацию в интернете через Google Search.`;

export const BAGLEY_LIVE_TOOLS = [
  { type: 'google_search' },
  {
    type: 'function',
    name: 'switch_hud_theme',
    description: 'Переключает визуальный стиль 3D-интерфейса Бэгли на лету.',
    parameters: {
      type: 'object',
      properties: {
        theme: {
          type: 'string',
          enum: ['dedsec', 'jarvis', 'cyberpunk', 'nothing', 'spatial'],
          description: 'Название стиля интерфейса',
        },
      },
      required: ['theme'],
    },
  },
  {
    type: 'function',
    name: 'trigger_3d_animation',
    description: 'Запускает 3D-анимацию, фокус на кластере нейросети или импульс ядра.',
    parameters: {
      type: 'object',
      properties: {
        cluster: {
          type: 'string',
          enum: ['core', 'memory', 'voice', 'site', 'anim', 'search'],
          description: 'Кластер нейросети для подсветки',
        },
        auto_rotate: {
          type: 'boolean',
          description: 'Включить или выключить автовращение 3D-сцены',
        },
      },
      required: ['cluster'],
    },
  },
  {
    type: 'function',
    name: 'get_device_telemetry',
    description: 'Возвращает реальные характеристики устройства пользователя (ОС, ядра CPU, RAM, GPU, батарея, сеть).',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    type: 'function',
    name: 'generate_website',
    description: 'Создаёт готовый интерактивный веб-сайт (один самодостаточный HTML-файл со встроенными CSS и JS) и открывает его в живом превью.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Название сайта' },
        html_code: { type: 'string', description: 'Полный валидный HTML5-код сайта с красивыми стилями' },
      },
      required: ['title', 'html_code'],
    },
  },
];

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  if (req.method === 'POST' && req.url === '/api/live-session') {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: 'GEMINI_API_KEY не задан на сервере' }));
      return;
    }

    try {
      const ai = new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
      const interaction = await ai.interactions.create({
        model: 'gemini-live-1',
        store: false,
        system_instruction: BAGLEY_LIVE_INSTRUCTION,
        tools: BAGLEY_LIVE_TOOLS,
        generation_config: {
          thinking_level: 'low',
          speech_config: [{ voice: 'Fola', language: 'ru-RU' }],
        },
        api_version: 'v1beta',
      });

      const token = await ai.interactions.authTokens.create(interaction.id, {
        api_version: 'v1beta',
      });

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          interactionId: interaction.id,
          authToken: token.auth_token,
        })
      );
    } catch (err) {
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
    }
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not found' }));
});

server.listen(PORT, () => {
  console.log(`[BAGLEY LIVE SERVER] listening on http://localhost:${PORT}`);
});
