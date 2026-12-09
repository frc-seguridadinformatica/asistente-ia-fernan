import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Globe,
  Mic,
  Palette,
  RefreshCw,
  Server,
  Sparkles,
  Volume2,
  X,
  AlertCircle,
} from 'lucide-react';
import type {
  AccentColor,
  AppSettings,
  ChatDensity,
  ChatLayoutStyle,
  ProviderId,
} from '../types/chat';
import { ACCENT_STYLES, PROVIDER_VISUALS } from '../utils/theme';
import { fetchOllamaModels, testProviderConnection } from '../services/aiClient';

interface SettingsDrawerProps {
  isOpen: boolean;
  settings: AppSettings;
  onClose: () => void;
  onChangeSettings: (next: AppSettings) => void;
  onTestVoice: () => void;
}

type SettingsTab = 'connection' | 'voice' | 'appearance';

const SYSTEM_PROMPT_PRESETS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Equilibrado',
    prompt:
      'Eres Nexo, un asistente virtual inteligente, claro y cercano. Responde en español con explicaciones estructuradas y directas, salvo que el usuario pida otro idioma.',
  },
  {
    label: 'Técnico y Código',
    prompt:
      'Eres un ingeniero de software senior. Da respuestas técnicas precisas, ejemplos de código limpios y buenas prácticas sin relleno innecesario.',
  },
  {
    label: 'Tutor Claro',
    prompt:
      'Eres un tutor paciente y didáctico. Explica conceptos paso a paso con analogías sencillas y verifica la comprensión con ejemplos prácticos.',
  },
  {
    label: 'Conciso (Voz)',
    prompt:
      'Responde de forma breve, natural y conversacional en 2 o 4 frases, ideal para ser escuchada en lectura en tiempo real sin listas extensas.',
  },
];

const VOICE_COMMANDS_REFERENCE: Array<{ phrase: string; action: string }> = [
  { phrase: '"Nueva conversación"', action: 'Abre un chat limpio' },
  { phrase: '"Leer último mensaje"', action: 'Lee en voz alta la última respuesta' },
  { phrase: '"Detener lectura" / "Silencio"', action: 'Detiene la voz al instante' },
  { phrase: '"Activar lectura"', action: 'Activa la lectura en tiempo real' },
  { phrase: '"Modo oscuro" / "Modo claro"', action: 'Cambia el tema visual' },
  { phrase: '"Limpiar chat"', action: 'Vacía los mensajes actuales' },
  { phrase: '"Abrir configuración"', action: 'Muestra este panel' },
  { phrase: '"Apagar micrófono"', action: 'Detiene el reconocimiento de voz' },
];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  isOpen,
  settings,
  onClose,
  onChangeSettings,
  onTestVoice,
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>('connection');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [detectedModels, setDetectedModels] = useState<string[]>([]);
  const [isLoadingModels, setIsLoadingModels] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  const accentStyle = ACCENT_STYLES[settings.appearance.accent];

  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const syncVoices = () => {
      const list = window.speechSynthesis.getVoices();
      setVoices(list);
    };
    syncVoices();
    window.speechSynthesis.addEventListener('voiceschanged', syncVoices);
    return () => {
      window.speechSynthesis.removeEventListener('voiceschanged', syncVoices);
    };
  }, []);

  if (!isOpen) return null;

  const updateProvider = <K extends keyof AppSettings['provider']>(
    key: K,
    value: AppSettings['provider'][K]
  ) => {
    setTestResult(null);
    onChangeSettings({
      ...settings,
      provider: { ...settings.provider, [key]: value },
    });
  };

  const updateVoice = <K extends keyof AppSettings['voice']>(
    key: K,
    value: AppSettings['voice'][K]
  ) => {
    onChangeSettings({
      ...settings,
      voice: { ...settings.voice, [key]: value },
    });
  };

  const updateAppearance = <K extends keyof AppSettings['appearance']>(
    key: K,
    value: AppSettings['appearance'][K]
  ) => {
    onChangeSettings({
      ...settings,
      appearance: { ...settings.appearance, [key]: value },
    });
  };

  const handleDetectOllamaModels = async (url: string) => {
    setIsLoadingModels(true);
    setTestResult(null);
    try {
      const models = await fetchOllamaModels(url);
      setDetectedModels(models);
      if (models.length > 0) {
        if (settings.provider.activeProvider === 'ollama') {
          updateProvider('ollamaModel', models[0]);
        } else if (
          settings.provider.activeProvider === 'hermes' &&
          settings.provider.hermesMode === 'ollama'
        ) {
          const hermesCandidate =
            models.find((m) => m.toLowerCase().includes('hermes')) || models[0];
          updateProvider('hermesModel', hermesCandidate);
        }
        setTestResult({
          ok: true,
          message: `Se detectaron ${models.length} modelos locales.`,
        });
      } else {
        setTestResult({
          ok: false,
          message: 'Ollama respondió sin modelos instalados.',
        });
      }
    } catch {
      setTestResult({
        ok: false,
        message:
          'No se pudo conectar con Ollama. Inicia Ollama con OLLAMA_ORIGINS="*" para habilitar el acceso local desde el navegador.',
      });
    } finally {
      setIsLoadingModels(false);
    }
  };

  const handleTestConnection = async () => {
    setIsTesting(true);
    setTestResult(null);
    const res = await testProviderConnection(settings);
    setIsTesting(false);
    setTestResult({ ok: res.ok, message: res.message });
    if (res.models && res.models.length > 0) {
      setDetectedModels(res.models);
    }
  };

  const providerCards: Array<{
    id: ProviderId;
    title: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    {
      id: 'builtin',
      title: 'Asistente Integrado',
      subtitle: 'Listo para usar vía servidor',
      icon: <Sparkles className="h-4 w-4" />,
    },
    {
      id: 'ollama',
      title: 'Ollama',
      subtitle: 'Modelos locales en tu equipo',
      icon: <Cpu className="h-4 w-4" />,
    },
    {
      id: 'hermes',
      title: 'Hermes',
      subtitle: 'Nous Hermes vía Ollama o OpenAI',
      icon: <Server className="h-4 w-4" />,
    },
    {
      id: 'external',
      title: 'API Externa',
      subtitle: 'Endpoint OpenAI-compatible',
      icon: <Globe className="h-4 w-4" />,
    },
  ];

  const sortedVoices = [...voices].sort((a, b) => {
    const aEs = a.lang.startsWith('es') ? 0 : 1;
    const bEs = b.lang.startsWith('es') ? 0 : 1;
    if (aEs !== bEs) return aEs - bEs;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={onClose}
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-label="Configuración del asistente"
        className="relative z-10 flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3.5 sm:px-6 sm:py-4 dark:border-slate-800">
          <div className="min-w-0 pr-2">
            <h2 className="truncate font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100">
              Configuración y Personalización
            </h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              Motor de IA, comandos de voz y apariencia del chat
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="border-b border-slate-200 px-4 py-2.5 sm:px-6 dark:border-slate-800">
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-950">
            <button
              type="button"
              onClick={() => setActiveTab('connection')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'connection'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Server className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Conexión</span>
              <span className="hidden sm:inline">Conexión IA</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('voice')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'voice'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Mic className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">Voz</span>
              <span className="hidden sm:inline">Voz y Lectura</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('appearance')}
              className={`flex items-center justify-center gap-1.5 rounded-md px-2 sm:px-3 py-2 text-[11px] sm:text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === 'appearance'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Palette className="h-3.5 w-3.5 shrink-0" />
              <span>Apariencia</span>
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-4 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5 space-y-6">
          {activeTab === 'connection' && (
            <>
              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Proveedor activo
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {providerCards.map((item) => {
                    const selected = settings.provider.activeProvider === item.id;
                    const pVisual = PROVIDER_VISUALS[item.id];
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => updateProvider('activeProvider', item.id)}
                        className={`flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-all ${
                          selected
                            ? `${accentStyle.activeBorder} ${accentStyle.softBg}`
                            : 'border-slate-200 hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-900 dark:text-slate-100">
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${pVisual.iconBg}`}
                          >
                            {item.icon}
                          </span>
                          <span>{item.title}</span>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {settings.provider.activeProvider === 'builtin' && (
                <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Perfil de respuesta
                  </label>
                  <select
                    value={settings.provider.builtinModel}
                    onChange={(e) =>
                      updateProvider(
                        'builtinModel',
                        e.target.value as 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite'
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="gemini-4-hydrogen">
                      Motor Estándar (Equilibrado y rápido)
                    </option>
                    <option value="gemini-3.1-flash-lite">
                      Motor Rápido Lite (Baja latencia para voz)
                    </option>
                  </select>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Se ejecuta de forma segura a través del servidor integrado sin requerir configuración adicional.
                  </p>
                </div>
              )}

              {settings.provider.activeProvider === 'ollama' && (
                <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      URL del servidor Ollama
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={settings.provider.ollamaUrl}
                        onChange={(e) => updateProvider('ollamaUrl', e.target.value)}
                        placeholder="http://localhost:11434"
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      <button
                        type="button"
                        onClick={() => handleDetectOllamaModels(settings.provider.ollamaUrl)}
                        disabled={isLoadingModels}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                      >
                        <RefreshCw
                          className={`h-3.5 w-3.5 ${isLoadingModels ? 'animate-spin' : ''}`}
                        />
                        <span>Detectar</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Modelo
                    </label>
                    {detectedModels.length > 0 ? (
                      <select
                        value={settings.provider.ollamaModel}
                        onChange={(e) => updateProvider('ollamaModel', e.target.value)}
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      >
                        {detectedModels.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={settings.provider.ollamaModel}
                        onChange={(e) => updateProvider('ollamaModel', e.target.value)}
                        placeholder="llama3.2, qwen2.5, mistral..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    )}
                  </div>

                  <p className="rounded-lg bg-slate-50 p-3 text-[11px] leading-relaxed text-slate-600 dark:bg-slate-950 dark:text-slate-400">
                    Para conectar desde el navegador a Ollama local, inicia el servicio con:{' '}
                    <code className="font-mono text-slate-900 dark:text-slate-200">
                      OLLAMA_ORIGINS=&quot;*&quot; ollama serve
                    </code>
                  </p>
                </div>
              )}

              {settings.provider.activeProvider === 'hermes' && (
                <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Modo de conexión Hermes
                    </label>
                    <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-950">
                      <button
                        type="button"
                        onClick={() => {
                          onChangeSettings({
                            ...settings,
                            provider: {
                              ...settings.provider,
                              hermesMode: 'ollama',
                              hermesUrl: 'http://localhost:11434',
                              hermesModel: 'hermes3',
                            },
                          });
                        }}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          settings.provider.hermesMode === 'ollama'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Vía Ollama (hermes3)
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onChangeSettings({
                            ...settings,
                            provider: {
                              ...settings.provider,
                              hermesMode: 'openai',
                              hermesUrl: 'http://localhost:1234/v1/chat/completions',
                              hermesModel: 'NousResearch/Hermes-3-Llama-3.1-8B',
                            },
                          });
                        }}
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          settings.provider.hermesMode === 'openai'
                            ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-slate-100'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        Servidor OpenAI / vLLM
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Endpoint de Hermes
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="url"
                        value={settings.provider.hermesUrl}
                        onChange={(e) => updateProvider('hermesUrl', e.target.value)}
                        className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                      {settings.provider.hermesMode === 'ollama' && (
                        <button
                          type="button"
                          onClick={() => handleDetectOllamaModels(settings.provider.hermesUrl)}
                          disabled={isLoadingModels}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${isLoadingModels ? 'animate-spin' : ''}`}
                          />
                          <span>Detectar</span>
                        </button>
                      )}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Identificador del modelo Hermes
                    </label>
                    <input
                      type="text"
                      value={settings.provider.hermesModel}
                      onChange={(e) => updateProvider('hermesModel', e.target.value)}
                      placeholder="hermes3 o NousResearch/Hermes-3-Llama-3.1-8B"
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              {settings.provider.activeProvider === 'external' && (
                <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                  <label className="flex items-start gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={settings.provider.externalUseServerEnv}
                      onChange={(e) =>
                        updateProvider('externalUseServerEnv', e.target.checked)
                      }
                      className="mt-0.5 h-4 w-4 rounded border-slate-300"
                    />
                    <div>
                      <span className="block text-xs font-medium text-slate-900 dark:text-slate-100">
                        Usar endpoint y credenciales configuradas en el servidor
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                        Reenvía las peticiones mediante /api/external-env/chat usando EXTERNAL_API_URL y EXTERNAL_API_KEY de tus variables de entorno.
                      </span>
                    </div>
                  </label>

                  {!settings.provider.externalUseServerEnv && (
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                        URL del endpoint (OpenAI-compatible)
                      </label>
                      <input
                        type="url"
                        value={settings.provider.externalUrl}
                        onChange={(e) => updateProvider('externalUrl', e.target.value)}
                        placeholder="http://localhost:1234/v1/chat/completions"
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                      />
                    </div>
                  )}

                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Nombre del modelo
                    </label>
                    <input
                      type="text"
                      value={settings.provider.externalModel}
                      onChange={(e) => updateProvider('externalModel', e.target.value)}
                      placeholder="local-model, mistral-7b, llama-3.1..."
                      className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                    />
                  </div>
                </div>
              )}

              {settings.provider.activeProvider !== 'builtin' && (
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Temperatura (creatividad)
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {settings.provider.temperature.toFixed(1)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="1.2"
                    step="0.1"
                    value={settings.provider.temperature}
                    onChange={(e) =>
                      updateProvider('temperature', parseFloat(e.target.value))
                    }
                    className="w-full accent-slate-900 dark:accent-slate-100"
                  />
                </div>
              )}

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={isTesting}
                  className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition-colors disabled:opacity-50 ${accentStyle.primaryButton}`}
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isTesting ? 'animate-spin' : ''}`} />
                  <span>{isTesting ? 'Probando conexión...' : 'Probar conexión'}</span>
                </button>

                {testResult && (
                  <div
                    className={`flex items-start gap-2.5 rounded-lg border p-3 text-xs ${
                      testResult.ok
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
                    }`}
                  >
                    {testResult.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                    ) : (
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    )}
                    <span>{testResult.message}</span>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'voice' && (
            <>
              <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <label className="flex items-start justify-between gap-4 cursor-pointer">
                  <div>
                    <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                      Lectura en tiempo real
                    </span>
                    <span className="block text-xs text-slate-500 dark:text-slate-400">
                      Pronuncia cada frase automáticamente mientras la respuesta se genera en streaming.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.voice.autoReadStreaming}
                    onChange={(e) =>
                      updateVoice('autoReadStreaming', e.target.checked)
                    }
                    className="mt-1 h-4 w-4 rounded"
                  />
                </label>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <label className="flex items-start justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                        Modo manos libres
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        Envía el dictado automáticamente y vuelve a escuchar al terminar de leer.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.voice.handsFreeMode}
                      onChange={(e) => updateVoice('handsFreeMode', e.target.checked)}
                      className="mt-1 h-4 w-4 rounded"
                    />
                  </label>
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <label className="flex items-start justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                        Detectar comandos de voz
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        Ejecuta acciones directas al pronunciar órdenes como &quot;Modo oscuro&quot; o &quot;Nueva conversación&quot;.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.voice.voiceCommandsEnabled}
                      onChange={(e) =>
                        updateVoice('voiceCommandsEnabled', e.target.checked)
                      }
                      className="mt-1 h-4 w-4 rounded"
                    />
                  </label>
                </div>

                <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
                  <label className="flex items-start justify-between gap-4 cursor-pointer">
                    <div>
                      <span className="block text-sm font-medium text-slate-900 dark:text-slate-100">
                        Enviar dictado tras pausa
                      </span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">
                        Si está desactivado, el texto dictado queda en la caja para revisarlo antes de enviar.
                      </span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.voice.autoSendOnSilence}
                      onChange={(e) =>
                        updateVoice('autoSendOnSilence', e.target.checked)
                      }
                      className="mt-1 h-4 w-4 rounded"
                    />
                  </label>
                </div>
              </div>

              <div className="space-y-4 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Idioma de reconocimiento y voz
                  </label>
                  <select
                    value={settings.voice.language}
                    onChange={(e) => updateVoice('language', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="es-ES">Español (España)</option>
                    <option value="es-MX">Español (México)</option>
                    <option value="es-419">Español (Latinoamérica)</option>
                    <option value="en-US">English (US)</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Voz de lectura del sistema
                  </label>
                  <select
                    value={settings.voice.voiceURI}
                    onChange={(e) => updateVoice('voiceURI', e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="">Voz predeterminada del navegador</option>
                    {sortedVoices.map((v) => (
                      <option key={v.voiceURI} value={v.voiceURI}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Velocidad de lectura
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {settings.voice.rate.toFixed(2)}x
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.7"
                    max="1.8"
                    step="0.05"
                    value={settings.voice.rate}
                    onChange={(e) =>
                      updateVoice('rate', parseFloat(e.target.value))
                    }
                    className="w-full accent-slate-900 dark:accent-slate-100"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      Tono de voz
                    </span>
                    <span className="font-mono tabular-nums text-slate-500">
                      {settings.voice.pitch.toFixed(2)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0.7"
                    max="1.4"
                    step="0.05"
                    value={settings.voice.pitch}
                    onChange={(e) =>
                      updateVoice('pitch', parseFloat(e.target.value))
                    }
                    className="w-full accent-slate-900 dark:accent-slate-100"
                  />
                </div>

                <button
                  type="button"
                  onClick={onTestVoice}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Probar lectura de voz</span>
                </button>
              </div>

              <div className="space-y-2.5">
                <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Comandos de voz disponibles
                </h3>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {VOICE_COMMANDS_REFERENCE.map((cmd) => (
                    <div
                      key={cmd.phrase}
                      className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-4 px-3.5 py-2.5 text-xs"
                    >
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {cmd.phrase}
                      </span>
                      <span className="sm:text-right text-slate-500 dark:text-slate-400">
                        {cmd.action}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {activeTab === 'appearance' && (
            <>
              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Tema de interfaz
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => updateAppearance('theme', 'light')}
                    className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                      settings.appearance.theme === 'light'
                        ? `${accentStyle.activeBorder} ${accentStyle.softBg} text-slate-900 dark:text-slate-100`
                        : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                    }`}
                  >
                    Claro
                  </button>
                  <button
                    type="button"
                    onClick={() => updateAppearance('theme', 'dark')}
                    className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition-colors ${
                      settings.appearance.theme === 'dark'
                        ? `${accentStyle.activeBorder} ${accentStyle.softBg} text-slate-900 dark:text-slate-100`
                        : 'border-slate-200 text-slate-600 dark:border-slate-800 dark:text-slate-400'
                    }`}
                  >
                    Oscuro
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Paleta de colores del entorno
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {(Object.keys(ACCENT_STYLES) as AccentColor[]).map((key) => {
                    const item = ACCENT_STYLES[key];
                    const selected = settings.appearance.accent === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => updateAppearance('accent', key)}
                        className={`flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-all ${
                          selected
                            ? `${item.activeBorder} ${item.softBg} text-slate-900 dark:text-slate-100`
                            : 'border-slate-200 text-slate-700 hover:bg-slate-50 dark:border-slate-800 dark:text-slate-200 dark:hover:bg-slate-800'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-semibold">{item.label}</span>
                          <div className="flex items-center gap-1">
                            {item.swatches.map((hex) => (
                              <span
                                key={hex}
                                className="h-3 w-3 rounded-full border border-white/60 dark:border-slate-900/60"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </div>
                        </div>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {item.description}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Estilo del chat
                  </label>
                  <select
                    value={settings.appearance.layoutStyle}
                    onChange={(e) =>
                      updateAppearance(
                        'layoutStyle',
                        e.target.value as ChatLayoutStyle
                      )
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="bubbles">Burbujas modernas</option>
                    <option value="editorial">Editorial limpio</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Densidad
                  </label>
                  <select
                    value={settings.appearance.density}
                    onChange={(e) =>
                      updateAppearance('density', e.target.value as ChatDensity)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  >
                    <option value="comfortable">Cómoda</option>
                    <option value="compact">Compacta</option>
                  </select>
                </div>
              </div>

              <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-slate-800">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Nombre del asistente
                  </label>
                  <input
                    type="text"
                    value={settings.appearance.assistantName}
                    onChange={(e) =>
                      updateAppearance('assistantName', e.target.value)
                    }
                    placeholder="Nexo"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Instrucción del sistema (personalidad)
                    </label>
                  </div>
                  <div className="mb-2 flex flex-wrap gap-1.5">
                    {SYSTEM_PROMPT_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() =>
                          updateAppearance('systemPrompt', preset.prompt)
                        }
                        className="rounded-md border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={4}
                    value={settings.appearance.systemPrompt}
                    onChange={(e) =>
                      updateAppearance('systemPrompt', e.target.value)
                    }
                    className="w-full rounded-lg border border-slate-200 bg-white p-3 text-xs leading-relaxed text-slate-900 outline-none focus:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100"
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
