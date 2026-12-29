import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Cpu,
  Volume2,
  VolumeX,
  Mic,
  Radio,
  KeyRound,
  RotateCw,
  Zap,
  Send,
  Globe,
  X,
} from 'lucide-react';
import { NeuralCore3D } from './components/NeuralCore3D';
import { SitePreviewModal } from './components/SitePreviewModal';
import { useHardwareTelemetry } from './hooks/useHardwareTelemetry';
import { askBagley, speakRussian, type GeneratedSite } from './services/bagleyBrain';
import { BagleyLiveClient } from './services/geminiLive';
import { CLUSTERS, THEMES, type ClusterNode, type ThemeId } from './themes';

interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  time: string;
  isUser: boolean;
  sources?: { title: string; uri: string }[];
}

const THEME_LIST = Object.values(THEMES);

export default function App() {
  const [themeId, setThemeId] = useState<ThemeId>('dedsec');
  const [activeCluster, setActiveCluster] = useState<ClusterNode>(CLUSTERS[0]);
  const [autoRotate, setAutoRotate] = useState(true);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [energyPulse, setEnergyPulse] = useState(0);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  // Live Gemini WebRTC Voice state
  const liveClientRef = useRef<BagleyLiveClient | null>(null);
  const [liveState, setLiveState] = useState<'disconnected' | 'connecting' | 'listening' | 'speaking' | 'error'>('disconnected');
  const [liveDetail, setLiveDetail] = useState<string>('');
  const [liveCaption, setLiveCaption] = useState<{ source: 'user' | 'model'; text: string } | null>(null);

  // Generated Website Studio state
  const [generatedSite, setGeneratedSite] = useState<GeneratedSite | null>(null);
  const [showSiteModal, setShowSiteModal] = useState(false);

  // Optional Gemini API Key stored locally in browser
  const [apiKey, setApiKey] = useState<string>(() => localStorage.getItem('bagley_gemini_key') || '');
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [draftKey, setDraftKey] = useState(apiKey);

  const hw = useHardwareTelemetry();
  const theme = THEMES[themeId];

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'BAGLEY // OS',
      text: 'Все системы в строю: Three.js + Bloom, 5 стилей HUD, реальная телеметрия железа, студия генерации сайтов и голосовой WebRTC-движок Gemini Live 1. Нажми «[02] САЙТ / КОД», чтобы проверить генератор, или «LIVE» для живого голоса.',
      time: 'SYNC',
      isUser: false,
    },
  ]);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', themeId);
  }, [themeId]);

  useEffect(() => {
    return () => {
      liveClientRef.current?.disconnect();
    };
  }, []);

  const pulseCore = (clusterId?: string) => {
    if (clusterId) {
      const found = CLUSTERS.find((c) => c.id === clusterId);
      if (found) setActiveCluster(found);
    }
    setEnergyPulse(1);
    window.setTimeout(() => setEnergyPulse(0), 2000);
  };

  const appendMessage = (sender: string, text: string, isUser: boolean, sources?: { title: string; uri: string }[]) => {
    const time = new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [...prev, { id: crypto.randomUUID(), sender, text, time, isUser, sources }]);
  };

  const toggleLiveVoice = async () => {
    if (liveState === 'listening' || liveState === 'speaking' || liveState === 'connecting') {
      liveClientRef.current?.disconnect();
      setLiveState('disconnected');
      setLiveDetail('');
      setLiveCaption(null);
      setIsSpeaking(false);
      return;
    }

    if (!liveClientRef.current) {
      liveClientRef.current = new BagleyLiveClient();
    }

    await liveClientRef.current.connect(
      {
        apiKey: apiKey || import.meta.env.VITE_GEMINI_API_KEY || undefined,
        backendUrl: import.meta.env.VITE_LIVE_BACKEND_URL || 'http://localhost:8787',
      },
      {
        onSwitchTheme: (nextTheme) => {
          setThemeId(nextTheme);
          pulseCore('anim');
          return `Стиль интерфейса переключён на ${nextTheme}`;
        },
        onTriggerAnimation: (cluster, rotate) => {
          if (typeof rotate === 'boolean') setAutoRotate(rotate);
          pulseCore(cluster);
          return `Активирован кластер ${cluster}`;
        },
        onGetTelemetry: () => ({ ...hw }),
        onGenerateWebsite: (title, htmlCode) => {
          setGeneratedSite({ title, html: htmlCode });
          setShowSiteModal(true);
          pulseCore('site');
          return `Сайт "${title}" создан и открыт в живом превью`;
        },
      },
      {
        onStatus: (status, detail) => {
          if (status === 'connected') setLiveState('listening');
          else setLiveState(status);
          setLiveDetail(detail || '');
          setIsSpeaking(status === 'speaking');
        },
        onTranscript: (source, text, isFinal) => {
          if (isFinal) {
            setLiveCaption(null);
            appendMessage(source === 'user' ? 'OPERATOR (LIVE)' : 'BAGLEY // LIVE', text, source === 'user');
          } else {
            setLiveCaption({ source, text });
          }
        },
        onError: (msg) => {
          appendMessage('SYSTEM // LIVE', msg, false);
        },
      }
    );
  };

  const handleSend = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || loading) return;

    // If Gemini Live WebRTC session is active, send as immediate text barge-in!
    if ((liveState === 'listening' || liveState === 'speaking') && liveClientRef.current) {
      appendMessage('OPERATOR', trimmed, true);
      setInput('');
      await liveClientRef.current.sendTextBargeIn(trimmed);
      return;
    }

    appendMessage('OPERATOR', trimmed, true);
    setInput('');
    setLoading(true);

    const reply = await askBagley(trimmed, hw, apiKey);
    setLoading(false);
    pulseCore(reply.clusterId);

    if (reply.switchTheme) setThemeId(reply.switchTheme);
    if (reply.generatedSite) {
      setGeneratedSite(reply.generatedSite);
      setShowSiteModal(true);
    }

    appendMessage(
      reply.mode === 'gemini' ? 'BAGLEY // GEMINI' : 'BAGLEY // LOCAL',
      reply.text,
      false,
      reply.sources
    );

    speakRussian(
      reply.text,
      voiceEnabled,
      () => setIsSpeaking(true),
      () => setIsSpeaking(false)
    );
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void handleSend(input);
  };

  const handleMic = () => {
    const w = window as Window & {
      SpeechRecognition?: new () => {
        lang: string;
        start: () => void;
        onresult: (ev: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        start: () => void;
        onresult: (ev: { results: { [k: number]: { [k: number]: { transcript: string } } } }) => void;
      };
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      void handleSend('Проведи диагностику моего устройства');
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = 'ru-RU';
      rec.onresult = (ev) => {
        const transcript = ev.results[0][0].transcript;
        void handleSend(transcript);
      };
      rec.start();
    } catch {
      // ignore if mic blocked
    }
  };

  const saveApiKey = () => {
    const cleaned = draftKey.trim();
    setApiKey(cleaned);
    if (cleaned) localStorage.setItem('bagley_gemini_key', cleaned);
    else localStorage.removeItem('bagley_gemini_key');
    setShowKeyModal(false);
  };

  const isLiveOn = liveState === 'listening' || liveState === 'speaking' || liveState === 'connecting';

  return (
    <div className="app-shell">
      {/* Header + 5-Theme Switcher */}
      <header
        className="panel top-bar"
        data-augmented-ui={themeId === 'cyberpunk' || themeId === 'dedsec' ? 'tl-clip br-clip border' : undefined}
      >
        <div className="brand">
          <div className="brand-mark">
            <Cpu size={18} />
          </div>
          <div>
            <h1 className="brand-title">
              <span>BAGLEY // {theme.shortName}</span>
              <span className="status-dot" />
            </h1>
            <p className="brand-sub">{liveDetail || theme.subtitle}</p>
          </div>
        </div>

        {/* 5 Switchable Styles */}
        <div className="theme-strip" role="tablist" aria-label="Стили интерфейса">
          {THEME_LIST.map((t) => (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={themeId === t.id}
              className={`btn ${themeId === t.id ? 'active' : ''}`}
              onClick={() => setThemeId(t.id)}
            >
              {t.shortName}
            </button>
          ))}
        </div>

        {/* Utility & Live Voice Controls */}
        <div className="theme-strip">
          <button
            type="button"
            className={`btn ${isLiveOn ? 'active' : ''}`}
            onClick={() => void toggleLiveVoice()}
            title="Живой голос в реальном времени (Gemini Live 1 WebRTC)"
          >
            <Radio size={14} />
            <span>{isLiveOn ? 'LIVE ON' : 'LIVE ГОЛОС'}</span>
          </button>

          <button
            type="button"
            className={`btn ${voiceEnabled ? 'active' : ''}`}
            onClick={() => {
              const next = !voiceEnabled;
              setVoiceEnabled(next);
              if (!next && 'speechSynthesis' in window) window.speechSynthesis.cancel();
            }}
          >
            {voiceEnabled ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span>RU</span>
          </button>

          <button
            type="button"
            className={`btn ${autoRotate ? 'active' : ''}`}
            onClick={() => setAutoRotate((v) => !v)}
          >
            <RotateCw size={14} />
            <span>ОРБИТА</span>
          </button>

          <button type="button" className="btn" onClick={() => pulseCore('core')}>
            <Zap size={14} />
          </button>

          {generatedSite && (
            <button type="button" className="btn" onClick={() => setShowSiteModal(true)}>
              <Globe size={14} />
              <span>САЙТ</span>
            </button>
          )}

          <button
            type="button"
            className={`btn ${apiKey ? 'active' : ''}`}
            onClick={() => {
              setDraftKey(apiKey);
              setShowKeyModal(true);
            }}
          >
            <KeyRound size={14} />
            <span>{apiKey ? 'API ON' : 'API'}</span>
          </button>
        </div>
      </header>

      {/* Main Layout */}
      <main className="main-grid">
        {/* Left: 3D Three.js Neural Core + Real Hardware Telemetry */}
        <section className="panel viewport-card">
          <div className="viewport-header">
            <span>[THREE.JS + BLOOM // {theme.name.toUpperCase()}]</span>
            <span style={{ color: 'var(--accent)' }}>
              {isLiveOn
                ? `GEMINI LIVE 1 // ${liveState.toUpperCase()}`
                : isSpeaking
                ? 'ГОЛОС_RU // АКТИВЕН'
                : loading
                ? 'ОБРАБОТКА...'
                : `OS: ${hw.os.toUpperCase()} · ${hw.screen}`}
            </span>
          </div>

          <div className="canvas-stage">
            <NeuralCore3D
              theme={theme}
              activeClusterId={activeCluster.id}
              onSelectCluster={(c) => {
                setActiveCluster(c);
                pulseCore(c.id);
              }}
              autoRotate={autoRotate}
              isSpeaking={isSpeaking}
              energyPulse={energyPulse}
            />

            <div className="inspector-overlay">
              <div className="inspector-title">
                {activeCluster.name} ({activeCluster.tag})
              </div>
              <p className="inspector-desc">{activeCluster.desc}</p>
            </div>

            {liveCaption && (
              <div
                style={{
                  position: 'absolute',
                  bottom: 14,
                  left: 14,
                  right: 14,
                  padding: '8px 12px',
                  background: 'var(--surface)',
                  border: '1px solid var(--accent)',
                  borderRadius: 'var(--radius)',
                  fontFamily: 'var(--font-display)',
                  fontSize: 12,
                }}
              >
                <strong style={{ color: 'var(--accent)', marginRight: 8 }}>
                  {liveCaption.source === 'user' ? 'ВЫ:' : 'БЭГЛИ:'}
                </strong>
                <span>{liveCaption.text}</span>
              </div>
            )}
          </div>

          {/* Live Real Device Telemetry */}
          <div className="telemetry-header">
            <span>{hw.isDesktopApp ? `WINDOWS DESKTOP // ${hw.hostname || hw.os}` : 'РЕАЛЬНЫЕ ХАРАКТЕРИСТИКИ УСТРОЙСТВА'}</span>
            <span style={{ color: 'var(--muted)' }}>GPU: {hw.gpu}</span>
          </div>
          <div className="telemetry-grid">
            <div className="tele-cell">
              <div className="tele-label">{hw.cpuLoadPct !== null ? 'CPU ЗАГРУЗКА' : 'CPU ЯДРА'}</div>
              <div className="tele-value">
                {hw.cpuLoadPct !== null ? `${hw.cpuLoadPct}% · ${hw.cores} ЯД.` : hw.cores ? `${hw.cores} ПОТОКОВ` : 'Н/Д'}
              </div>
              <div className="tele-sub">{hw.cpuModel || `${hw.os} · DPR ${hw.dpr}`}</div>
            </div>
            <div className="tele-cell">
              <div className="tele-label">ПАМЯТЬ (RAM)</div>
              <div className="tele-value">
                {hw.ramUsedGb !== null && hw.ramGb !== null
                  ? `${hw.ramUsedGb} / ${hw.ramGb} ГБ`
                  : hw.ramGb
                  ? `~${hw.ramGb} ГБ`
                  : 'СКРЫТО OS'}
              </div>
              <div className="tele-sub">
                {hw.ramLoadPct !== null
                  ? `занято ${hw.ramLoadPct}% ОЗУ`
                  : hw.heapUsedMb
                  ? `вкладка: ${hw.heapUsedMb} МБ`
                  : 'ресурс устройства'}
              </div>
            </div>
            <div className="tele-cell">
              <div className="tele-label">БАТАРЕЯ</div>
              <div className="tele-value">{hw.batteryPct !== null ? `${hw.batteryPct}%` : 'Н/Д'}</div>
              <div className="tele-sub">
                {hw.batteryCharging === null ? 'нет датчика' : hw.batteryCharging ? 'заряжается' : 'от батареи'}
              </div>
            </div>
            <div className="tele-cell">
              <div className="tele-label">СЕТЬ / RTT</div>
              <div className="tele-value">{hw.netRtt !== null ? `${hw.netRtt} мс` : hw.netType}</div>
              <div className="tele-sub">
                {hw.netDownlink ? `${hw.netType} · ${hw.netDownlink} Мбит/с` : hw.online ? 'канал активен' : 'офлайн'}
              </div>
            </div>
          </div>
        </section>

        {/* Right: Quick Modules & Russian Console */}
        <aside className="sidebar">
          <div className="panel">
            <div className="viewport-header">
              <span>ИНСТРУМЕНТЫ БЭГЛИ</span>
              <span style={{ color: 'var(--muted)' }}>4 ACTIVE</span>
            </div>
            <div className="cmd-grid">
              <button type="button" className="cmd-tile" onClick={() => void handleSend('Проведи диагностику моего устройства')}>
                <div className="cmd-tile-title">[01] ДИАГНОСТИКА</div>
                <div className="cmd-tile-sub">Реальное железо</div>
              </button>
              <button type="button" className="cmd-tile" onClick={() => void handleSend('Создай сайт портфолио для хакера DedSec')}>
                <div className="cmd-tile-title">[02] САЙТ / КОД</div>
                <div className="cmd-tile-sub">Живая Site Studio</div>
              </button>
              <button type="button" className="cmd-tile" onClick={() => void handleSend('Переключи стиль на Джарвис')}>
                <div className="cmd-tile-title">[03] СМЕНА 3D</div>
                <div className="cmd-tile-sub">Стили и анимация</div>
              </button>
              <button type="button" className="cmd-tile" onClick={() => void handleSend('Найди последние новости про Watch Dogs и ИИ')}>
                <div className="cmd-tile-title">[04] ПОИСК</div>
                <div className="cmd-tile-sub">Google Search</div>
              </button>
            </div>
          </div>

          <div className="panel console-card">
            <div className="viewport-header">
              <span>ТЕРМИНАЛ БЭГЛИ (RU)</span>
              <span style={{ color: 'var(--muted)' }}>
                {isLiveOn ? 'WEBRTC LIVE' : apiKey ? 'GEMINI READY' : 'LOCAL MODE'}
              </span>
            </div>

            <div className="chat-log">
              {messages.map((m) => (
                <div key={m.id} className={`chat-msg ${m.isUser ? 'user' : ''}`}>
                  <div className="chat-meta">
                    <strong>{m.sender}</strong>
                    <span>{m.time}</span>
                  </div>
                  <div>{m.text}</div>
                  {m.sources && m.sources.length > 0 && (
                    <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {m.sources.map((s) => (
                        <a
                          key={s.uri}
                          href={s.uri}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            fontSize: 11,
                            color: 'var(--accent)',
                            textDecoration: 'underline',
                          }}
                        >
                          {s.title}
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <form className="chat-form" onSubmit={onSubmit}>
              <button type="button" className="btn" onClick={handleMic} title="Голосовой ввод (RU)">
                <Mic size={14} />
              </button>
              <input
                type="text"
                className="chat-input"
                placeholder={isLiveOn ? 'Перебить Бэгли текстом (barge-in)...' : 'Напиши или скажи Бэгли...'}
                value={input}
                onChange={(e) => setInput(e.target.value)}
              />
              <button type="submit" className="btn active" disabled={loading}>
                <Send size={14} />
              </button>
            </form>
          </div>
        </aside>
      </main>

      {/* Live Website Preview Studio */}
      {showSiteModal && (
        <SitePreviewModal site={generatedSite} onClose={() => setShowSiteModal(false)} />
      )}

      {/* Gemini API Key Settings Modal */}
      {showKeyModal && (
        <div className="modal-backdrop" onClick={() => setShowKeyModal(false)}>
          <div className="panel modal-box" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontFamily: 'var(--font-display)', fontSize: 14 }}>
                ПОДКЛЮЧЕНИЕ GEMINI LIVE API
              </strong>
              <button type="button" className="btn" onClick={() => setShowKeyModal(false)}>
                <X size={14} />
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--muted)', lineHeight: 1.5 }}>
              Вставь ключ Google Gemini API — заработает живой голосовой режим <strong>Gemini Live 1 (WebRTC)</strong>, веб-поиск Google Search и генератор сайтов. Ключ хранится только в твоём браузере.
            </p>
            <input
              type="password"
              className="chat-input"
              placeholder="AIza..."
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
            />
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className="btn" onClick={() => setDraftKey('')}>
                Очистить
              </button>
              <button type="button" className="btn active" onClick={saveApiKey}>
                Сохранить
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
