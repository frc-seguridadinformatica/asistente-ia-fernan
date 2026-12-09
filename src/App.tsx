import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Cpu,
  Globe,
  Menu,
  Mic,
  MicOff,
  Moon,
  RotateCcw,
  Send,
  Server,
  SlidersHorizontal,
  Sparkles,
  Square,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AppSettings,
  ChatMessage,
  Conversation,
  ProviderId,
} from './types/chat';
import {
  createNewConversation,
  exportAllBackup,
  exportConversationMarkdown,
  loadConversations,
  loadSettings,
  parseImportedBackup,
  saveConversations,
  saveSettings,
} from './services/storage';
import {
  getActiveModelLabel,
  getProviderDisplayName,
  streamChatResponse,
} from './services/aiClient';
import {
  createSpeechRecognition,
  parseVoiceCommand,
  StreamingSpeechController,
} from './services/voiceEngine';
import type { SpeechRecognitionLike } from './services/voiceEngine';
import { ACCENT_STYLES, PROVIDER_VISUALS } from './utils/theme';
import { Sidebar } from './components/Sidebar';
import { SettingsDrawer } from './components/SettingsDrawer';
import { MessageMarkdown } from './components/MessageMarkdown';
import { AssistantAvatar } from './components/AssistantAvatar';
import { AudioWaveVisualizer } from './components/AudioWaveVisualizer';

const WELCOME_BANNER_SRC =
  '/src/assets/images/nexo_welcome_visual_1796833927035.jpg';
const VOICE_ORB_SRC = '/src/assets/images/nexo_voice_orb_1796833927818.jpg';

const STARTER_PROMPTS = [
  {
    title: 'Modelos locales',
    prompt:
      'Explícame de forma clara cómo ejecutar modelos locales con Ollama y Hermes.',
    iconBg: 'bg-gradient-to-br from-teal-500 to-cyan-600 text-white',
    hoverBorder: 'hover:border-teal-300 dark:hover:border-teal-700',
    icon: <Cpu className="h-4 w-4" />,
  },
  {
    title: 'Asistencia con código',
    prompt:
      'Escribe una función en TypeScript para validar y formatear fechas en español.',
    iconBg: 'bg-gradient-to-br from-indigo-500 to-violet-600 text-white',
    hoverBorder: 'hover:border-indigo-300 dark:hover:border-indigo-700',
    icon: <Code2 className="h-4 w-4" />,
  },
  {
    title: 'Lectura en vivo',
    prompt:
      'Cuéntame una curiosidad científica breve en tres frases para probar la lectura en tiempo real.',
    iconBg: 'bg-gradient-to-br from-rose-500 to-amber-500 text-white',
    hoverBorder: 'hover:border-rose-300 dark:hover:border-rose-700',
    icon: <Volume2 className="h-4 w-4" />,
  },
];

function renderProviderIcon(id: ProviderId) {
  switch (id) {
    case 'builtin':
      return <Sparkles className="h-3.5 w-3.5" />;
    case 'ollama':
      return <Cpu className="h-3.5 w-3.5" />;
    case 'hermes':
      return <Server className="h-3.5 w-3.5" />;
    case 'external':
      return <Globe className="h-3.5 w-3.5" />;
  }
}

export default function App() {
  const [conversations, setConversations] = useState<Conversation[]>(() =>
    loadConversations()
  );
  const [activeId, setActiveId] = useState<string>(() => {
    const loaded = loadConversations();
    return loaded[0]?.id || '';
  });
  const [settings, setSettings] = useState<AppSettings>(() => loadSettings());

  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);
  const [heroImgError, setHeroImgError] = useState(false);
  const [orbImgError, setOrbImgError] = useState(false);

  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [voiceBanner, setVoiceBanner] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const speechControllerRef = useRef<StreamingSpeechController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const shouldKeepListeningRef = useRef(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;
  const conversationsRef = useRef(conversations);
  conversationsRef.current = conversations;
  const isStreamingRef = useRef(isStreaming);
  isStreamingRef.current = isStreaming;

  useEffect(() => {
    const root = document.documentElement;
    if (settings.appearance.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveConversations(conversations);
  }, [conversations]);

  useEffect(() => {
    const controller = new StreamingSpeechController(
      settingsRef.current.voice,
      (speaking) => {
        setIsSpeaking(speaking);
      }
    );
    speechControllerRef.current = controller;
    return () => {
      controller.stop();
    };
  }, []);

  useEffect(() => {
    speechControllerRef.current?.updateSettings(settings.voice);
  }, [settings.voice]);

  const activeConversation = useMemo(() => {
    return (
      conversations.find((c) => c.id === activeId) ||
      conversations[0] ||
      createNewConversation()
    );
  }, [conversations, activeId]);

  useEffect(() => {
    if (!conversations.some((c) => c.id === activeId) && conversations[0]) {
      setActiveId(conversations[0].id);
    }
  }, [conversations, activeId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeConversation.messages.length, isStreaming]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [input]);

  const showBanner = useCallback((text: string) => {
    setVoiceBanner(text);
    window.setTimeout(() => {
      setVoiceBanner((prev) => (prev === text ? null : prev));
    }, 3200);
  }, []);

  const handleNewConversation = useCallback(() => {
    abortControllerRef.current?.abort();
    speechControllerRef.current?.stop();
    const fresh = createNewConversation();
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setInput('');
  }, []);

  const handleClearCurrentChat = useCallback(() => {
    abortControllerRef.current?.abort();
    speechControllerRef.current?.stop();
    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeIdRef.current
          ? {
              ...c,
              messages: [],
              title: 'Nueva conversación',
              updatedAt: Date.now(),
            }
          : c
      )
    );
  }, []);

  const handleStopSpeaking = useCallback(() => {
    speechControllerRef.current?.stop();
  }, []);

  const handleSpeakMessage = useCallback((text: string) => {
    speechControllerRef.current?.speakFullText(text);
  }, []);

  const stopListening = useCallback(() => {
    shouldKeepListeningRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    try {
      recognitionRef.current?.stop();
    } catch {
      // Ignore stop error
    }
  }, []);

  const startListeningRef = useRef<() => void>(() => {});

  const sendMessage = useCallback(async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isStreamingRef.current) return;

    const currentConvId = activeIdRef.current;
    const currentSettings = settingsRef.current;
    const userMsg: ChatMessage = {
      id: `msg_${Date.now()}_u`,
      role: 'user',
      content: trimmed,
      createdAt: Date.now(),
    };

    const assistantMsgId = `msg_${Date.now()}_a`;
    const assistantPlaceholder: ChatMessage = {
      id: assistantMsgId,
      role: 'assistant',
      content: '',
      createdAt: Date.now(),
      provider: currentSettings.provider.activeProvider,
      model: getActiveModelLabel(currentSettings),
    };

    let historyForRequest: ChatMessage[] = [];

    setConversations((prev) =>
      prev.map((conv) => {
        if (conv.id !== currentConvId) return conv;
        const nextTitle =
          conv.messages.length === 0
            ? trimmed.slice(0, 44) + (trimmed.length > 44 ? '...' : '')
            : conv.title;
        historyForRequest = [...conv.messages, userMsg];
        return {
          ...conv,
          title: nextTitle,
          updatedAt: Date.now(),
          messages: [...conv.messages, userMsg, assistantPlaceholder],
        };
      })
    );

    setInput('');
    setIsStreaming(true);

    const wasHandsFree = currentSettings.voice.handsFreeMode;
    const useRealTimeTTS = currentSettings.voice.autoReadStreaming;
    if (useRealTimeTTS) {
      speechControllerRef.current?.stop();
      if (shouldKeepListeningRef.current) {
        try {
          recognitionRef.current?.stop();
        } catch {
          // Ignore
        }
      }
      speechControllerRef.current?.setOnComplete(() => {
        if (wasHandsFree && shouldKeepListeningRef.current) {
          window.setTimeout(() => {
            startListeningRef.current();
          }, 350);
        }
      });
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    let accumulated = '';

    await streamChatResponse(
      historyForRequest,
      currentSettings,
      abortController.signal,
      {
        onDelta: (delta) => {
          accumulated += delta;
          if (settingsRef.current.voice.autoReadStreaming) {
            speechControllerRef.current?.pushDelta(delta);
          }
          setConversations((prev) =>
            prev.map((conv) =>
              conv.id === currentConvId
                ? {
                    ...conv,
                    updatedAt: Date.now(),
                    messages: conv.messages.map((m) =>
                      m.id === assistantMsgId ? { ...m, content: accumulated } : m
                    ),
                  }
                : conv
            )
          );
        },
        onDone: () => {
          setIsStreaming(false);
          abortControllerRef.current = null;
          if (settingsRef.current.voice.autoReadStreaming) {
            speechControllerRef.current?.flush();
          } else if (wasHandsFree && shouldKeepListeningRef.current) {
            window.setTimeout(() => {
              startListeningRef.current();
            }, 300);
          }
        },
        onError: (errMsg) => {
          setIsStreaming(false);
          abortControllerRef.current = null;
          speechControllerRef.current?.stop();
          setConversations((prev) =>
            prev.map((conv) =>
              conv.id === currentConvId
                ? {
                    ...conv,
                    messages: conv.messages.map((m) =>
                      m.id === assistantMsgId
                        ? {
                            ...m,
                            content: accumulated
                              ? `${accumulated}\n\n${errMsg}`
                              : errMsg,
                            error: !accumulated,
                          }
                        : m
                    ),
                  }
                : conv
            )
          );
        },
      }
    );
  }, []);

  const executeVoiceCommand = useCallback(
    (transcript: string): boolean => {
      if (!settingsRef.current.voice.voiceCommandsEnabled) return false;
      const match = parseVoiceCommand(transcript);
      if (!match) return false;

      showBanner(`Comando: ${match.label}`);

      switch (match.type) {
        case 'NEW_CHAT':
          handleNewConversation();
          break;
        case 'CLEAR_CHAT':
          handleClearCurrentChat();
          break;
        case 'READ_LAST': {
          const current = conversationsRef.current.find(
            (c) => c.id === activeIdRef.current
          );
          const lastAssistant = [...(current?.messages || [])]
            .reverse()
            .find((m) => m.role === 'assistant' && m.content.trim());
          if (lastAssistant) {
            handleSpeakMessage(lastAssistant.content);
          } else {
            showBanner('No hay respuestas recientes para leer.');
          }
          break;
        }
        case 'STOP_SPEAKING':
          handleStopSpeaking();
          break;
        case 'ENABLE_AUTO_READ':
          setSettings((prev) => ({
            ...prev,
            voice: { ...prev.voice, autoReadStreaming: true },
          }));
          break;
        case 'DISABLE_AUTO_READ':
          handleStopSpeaking();
          setSettings((prev) => ({
            ...prev,
            voice: { ...prev.voice, autoReadStreaming: false },
          }));
          break;
        case 'THEME_DARK':
          setSettings((prev) => ({
            ...prev,
            appearance: { ...prev.appearance, theme: 'dark' },
          }));
          break;
        case 'THEME_LIGHT':
          setSettings((prev) => ({
            ...prev,
            appearance: { ...prev.appearance, theme: 'light' },
          }));
          break;
        case 'OPEN_SETTINGS':
          setIsSettingsOpen(true);
          break;
        case 'CLOSE_SETTINGS':
          setIsSettingsOpen(false);
          break;
        case 'STOP_LISTENING':
          stopListening();
          break;
      }
      return true;
    },
    [
      handleClearCurrentChat,
      handleNewConversation,
      handleSpeakMessage,
      handleStopSpeaking,
      showBanner,
      stopListening,
    ]
  );

  const startListening = useCallback(() => {
    const recognition = createSpeechRecognition();
    if (!recognition) {
      showBanner(
        'Tu navegador no soporta reconocimiento de voz Web Speech API (usa Chrome o Edge).'
      );
      return;
    }

    try {
      recognitionRef.current?.abort();
    } catch {
      // Ignore abort error
    }

    recognition.lang = settingsRef.current.voice.language || 'es-ES';
    recognition.continuous = settingsRef.current.voice.handsFreeMode;
    recognition.interimResults = true;

    recognition.onresult = (event) => {
      let interim = '';
      let finalSegment = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const txt = res[0]?.transcript || '';
        if (res.isFinal) {
          finalSegment += txt;
        } else {
          interim += txt;
        }
      }

      setInterimTranscript(interim);

      if (finalSegment.trim()) {
        setInterimTranscript('');
        const wasCommand = executeVoiceCommand(finalSegment);
        if (!wasCommand) {
          const shouldAutoSend =
            settingsRef.current.voice.handsFreeMode ||
            settingsRef.current.voice.autoSendOnSilence;
          if (shouldAutoSend && !isStreamingRef.current) {
            void sendMessage(finalSegment);
          } else {
            setInput((prev) =>
              prev ? `${prev} ${finalSegment.trim()}` : finalSegment.trim()
            );
          }
        }
      }
    };

    recognition.onerror = (event) => {
      if (event.error === 'not-allowed') {
        shouldKeepListeningRef.current = false;
        setIsListening(false);
        showBanner('Permiso de micrófono denegado en el navegador.');
      } else if (event.error !== 'no-speech' && event.error !== 'aborted') {
        showBanner(`Error de micrófono: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setInterimTranscript('');
      if (
        shouldKeepListeningRef.current &&
        settingsRef.current.voice.handsFreeMode &&
        !isSpeaking
      ) {
        try {
          recognition.start();
        } catch {
          setIsListening(false);
          shouldKeepListeningRef.current = false;
        }
      } else if (!settingsRef.current.voice.handsFreeMode) {
        setIsListening(false);
        shouldKeepListeningRef.current = false;
      }
    };

    recognitionRef.current = recognition;
    shouldKeepListeningRef.current = true;
    setIsListening(true);
    try {
      recognition.start();
    } catch {
      setIsListening(false);
      shouldKeepListeningRef.current = false;
    }
  }, [executeVoiceCommand, isSpeaking, sendMessage, showBanner]);

  startListeningRef.current = startListening;

  const toggleMicrophone = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleRegenerateLast = () => {
    if (isStreaming) return;
    const msgs = activeConversation.messages;
    const lastUserIndex = [...msgs]
      .reverse()
      .findIndex((m) => m.role === 'user');
    if (lastUserIndex === -1) return;
    const actualUserIdx = msgs.length - 1 - lastUserIndex;
    const promptToRetry = msgs[actualUserIdx].content;

    setConversations((prev) =>
      prev.map((c) =>
        c.id === activeConversation.id
          ? { ...c, messages: c.messages.slice(0, actualUserIdx) }
          : c
      )
    );

    window.setTimeout(() => {
      void sendMessage(promptToRetry);
    }, 20);
  };

  const handleCopyMessage = async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedMsgId(id);
      window.setTimeout(() => setCopiedMsgId(null), 1600);
    } catch {
      // Ignore
    }
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = parseImportedBackup(text);
      if (!parsed) {
        showBanner('El archivo seleccionado no es un respaldo válido.');
        return;
      }
      setConversations(parsed.conversations);
      setActiveId(parsed.conversations[0].id);
      if (parsed.settings) {
        setSettings(parsed.settings);
      }
      showBanner(
        `Historial importado (${parsed.conversations.length} conversaciones).`
      );
    } catch {
      showBanner('No se pudo leer el archivo de respaldo.');
    }
  };

  const accentStyle = ACCENT_STYLES[settings.appearance.accent];
  const providerVisual = PROVIDER_VISUALS[settings.provider.activeProvider];
  const isCompact = settings.appearance.density === 'compact';
  const isEditorial = settings.appearance.layoutStyle === 'editorial';
  const activeProviderLabel = getProviderDisplayName(
    settings.provider.activeProvider
  );
  const activeModelLabel = getActiveModelLabel(settings);

  return (
    <div
      className={`flex h-dvh w-full overflow-hidden text-slate-900 dark:text-slate-100 ${accentStyle.ambientCanvasLight} ${accentStyle.ambientCanvasDark}`}
    >
      <Sidebar
        conversations={conversations}
        activeId={activeConversation.id}
        accent={settings.appearance.accent}
        assistantName={settings.appearance.assistantName}
        isOpenMobile={isSidebarOpenMobile}
        onCloseMobile={() => setIsSidebarOpenMobile(false)}
        onSelectConversation={(id) => setActiveId(id)}
        onNewConversation={handleNewConversation}
        onRenameConversation={(id, title) =>
          setConversations((prev) =>
            prev.map((c) => (c.id === id ? { ...c, title } : c))
          )
        }
        onTogglePin={(id) =>
          setConversations((prev) =>
            prev.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
          )
        }
        onDeleteConversation={(id) => {
          setConversations((prev) => {
            const next = prev.filter((c) => c.id !== id);
            return next.length > 0 ? next : [createNewConversation()];
          });
        }}
        onExportConversation={exportConversationMarkdown}
        onExportAll={() => exportAllBackup(conversations, settings)}
        onImportBackup={handleImportBackup}
        onClearAllHistory={() => {
          const fresh = createNewConversation();
          setConversations([fresh]);
          setActiveId(fresh.id);
        }}
        onChangeAccent={(accent) =>
          setSettings((prev) => ({
            ...prev,
            appearance: { ...prev.appearance, accent },
          }))
        }
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Workspace Bar */}
        <header className="flex items-center justify-between gap-2 sm:gap-4 border-b border-slate-200/80 bg-white/80 px-3 py-2.5 backdrop-blur-md sm:px-6 sm:py-3 dark:border-slate-800 dark:bg-slate-900/80">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpenMobile(true)}
              aria-label="Abrir historial"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <Menu className="h-5 w-5" />
            </button>

            <span
              className={`hidden sm:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${providerVisual.iconBg}`}
            >
              {renderProviderIcon(settings.provider.activeProvider)}
            </span>

            <div className="min-w-0 flex-1">
              <h1 className="truncate font-display text-sm font-semibold text-slate-900 sm:text-base dark:text-slate-100">
                {activeConversation.title}
              </h1>
              <div className="flex items-center gap-1.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                <span className={`shrink-0 font-medium ${providerVisual.textColor}`}>
                  {activeProviderLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate font-mono text-[11px]">
                  {activeModelLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {isSpeaking && (
              <div className="hidden md:flex items-center gap-2 px-2">
                <AudioWaveVisualizer
                  active={isSpeaking}
                  accent={settings.appearance.accent}
                  bars={6}
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                if (isSpeaking) {
                  handleStopSpeaking();
                } else {
                  setSettings((prev) => ({
                    ...prev,
                    voice: {
                      ...prev.voice,
                      autoReadStreaming: !prev.voice.autoReadStreaming,
                    },
                  }));
                }
              }}
              title="Lectura automática en tiempo real"
              aria-label={
                isSpeaking
                  ? 'Detener lectura'
                  : settings.voice.autoReadStreaming
                  ? 'Lectura en vivo activada'
                  : 'Activar lectura en tiempo real'
              }
              className={`inline-flex h-10 sm:h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 sm:px-3 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                settings.voice.autoReadStreaming || isSpeaking
                  ? `${accentStyle.activeBorder} ${accentStyle.softBg} ${accentStyle.activeText}`
                  : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
              }`}
            >
              {isSpeaking ? (
                <VolumeX className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              ) : (
                <Volume2 className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              )}
              <span className="hidden sm:inline">
                {isSpeaking
                  ? 'Detener lectura'
                  : settings.voice.autoReadStreaming
                  ? 'Lectura en vivo'
                  : 'Lectura apagada'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                setSettings((prev) => ({
                  ...prev,
                  appearance: {
                    ...prev.appearance,
                    theme: prev.appearance.theme === 'dark' ? 'light' : 'dark',
                  },
                }))
              }
              aria-label="Cambiar tema claro u oscuro"
              className="flex h-10 w-10 sm:h-9 sm:w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {settings.appearance.theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-500" />
              ) : (
                <Moon className="h-4 w-4 text-indigo-600" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsSettingsOpen(true)}
              aria-label="Configuración"
              className={`inline-flex h-10 sm:h-9 items-center justify-center gap-1.5 rounded-lg px-3 sm:px-3.5 text-xs font-medium transition-all whitespace-nowrap shrink-0 ${accentStyle.primaryButton}`}
            >
              <SlidersHorizontal className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">Configuración</span>
            </button>
          </div>
        </header>

        {/* Ephemeral Feedback Banner (Voice Commands / Imports) */}
        {voiceBanner && (
          <div
            className={`border-b border-slate-200/80 px-6 py-2 text-center text-xs font-medium ${accentStyle.softBg} ${accentStyle.activeText} dark:border-slate-800`}
          >
            {voiceBanner}
          </div>
        )}

        {/* Messages Viewport */}
        <main className="flex-1 overflow-y-auto px-3 py-4 sm:px-8 sm:py-6">
          <div className="mx-auto w-full max-w-3xl">
            {activeConversation.messages.length === 0 ? (
              <div className="py-2 sm:py-6 space-y-5 sm:space-y-6">
                {/* Visual Hero Banner Card */}
                <div className="relative flex min-h-[200px] sm:min-h-[248px] flex-col justify-end overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-900 shadow-sm dark:border-slate-800">
                  {heroImgError ? (
                    <div
                      className={`absolute inset-0 ${accentStyle.swatchClass}`}
                    />
                  ) : (
                    <img
                      src={WELCOME_BANNER_SRC}
                      alt="Ondas cromáticas y estudio visual de Nexo Asistente"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgError(true)}
                      className="absolute inset-0 h-full w-full object-cover"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/50 to-slate-950/20" />

                  <div className="relative z-10 p-5 sm:p-8 flex items-end justify-between gap-4">
                    <div className="space-y-1.5 sm:space-y-2 min-w-0">
                      <p className="text-[11px] sm:text-xs font-medium text-slate-200 truncate">
                        {settings.appearance.assistantName} · {activeProviderLabel}{' '}
                        · <span className="font-mono">{activeModelLabel}</span>
                      </p>
                      <h2 className="font-display text-xl sm:text-3xl font-semibold tracking-tight text-white text-balance">
                        ¿En qué te puedo ayudar hoy?
                      </h2>
                      <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-slate-200">
                        Conecta Ollama, Hermes o cualquier API externa, habla mediante comandos de voz y escucha cada respuesta en tiempo real.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Colorful Starter Prompt Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {STARTER_PROMPTS.map((item, idx) => (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => void sendMessage(item.prompt)}
                      className={`flex flex-col items-start justify-between rounded-2xl border border-slate-200/90 bg-white/90 p-4 text-left transition-all hover:-translate-y-0.5 hover:shadow-sm dark:border-slate-800 dark:bg-slate-900/90 ${
                        item.hoverBorder
                      } ${idx === 2 ? 'sm:col-span-2 lg:col-span-1' : ''}`}
                    >
                      <div className="flex sm:block items-center gap-3 sm:space-y-3">
                        <span
                          className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl shadow-xs ${item.iconBg}`}
                        >
                          {item.icon}
                        </span>
                        <span className="block font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {item.title}
                        </span>
                      </div>
                      <span className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        {item.prompt}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Visual Voice & Commands Card */}
                <div className="flex flex-col sm:flex-row items-stretch overflow-hidden rounded-2xl border border-slate-200/90 bg-white/90 dark:border-slate-800 dark:bg-slate-900/90">
                  <div className="relative w-full sm:w-40 shrink-0 bg-slate-900">
                    {orbImgError ? (
                      <div
                        className={`h-32 sm:h-full w-full ${accentStyle.swatchClass}`}
                      />
                    ) : (
                      <img
                        src={VOICE_ORB_SRC}
                        alt="Anillos acústicos luminosos de comandos por voz"
                        referrerPolicy="no-referrer"
                        onError={() => setOrbImgError(true)}
                        className="h-32 sm:h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col justify-between gap-3 p-5">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        Control por voz y lectura en tiempo real
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                        Pulsa el micrófono para dictar o pronunciar comandos como{' '}
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          &quot;Nueva conversación&quot;
                        </span>
                        ,{' '}
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          &quot;Activar lectura&quot;
                        </span>
                        ,{' '}
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          &quot;Modo oscuro&quot;
                        </span>{' '}
                        o{' '}
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          &quot;Leer último mensaje&quot;
                        </span>
                        .
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={toggleMicrophone}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${accentStyle.primaryButton}`}
                      >
                        <Mic className="h-3.5 w-3.5" />
                        <span>Probar micrófono</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setIsSettingsOpen(true)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5" />
                        <span>Conectar Ollama o Hermes</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className={isCompact ? 'space-y-4' : 'space-y-6'}>
                {activeConversation.messages.map((msg, index) => {
                  const isUser = msg.role === 'user';
                  const isLastAssistant =
                    !isUser && index === activeConversation.messages.length - 1;
                  const timeStr = new Date(msg.createdAt).toLocaleTimeString(
                    'es-ES',
                    { hour: '2-digit', minute: '2-digit' }
                  );
                  const msgProviderVisual = msg.provider
                    ? PROVIDER_VISUALS[msg.provider]
                    : providerVisual;

                  if (isEditorial) {
                    return (
                      <div
                        key={msg.id}
                        className={`border-b border-slate-200/80 pb-5 last:border-b-0 dark:border-slate-800 ${
                          isCompact ? 'pb-3.5' : 'pb-5'
                        }`}
                      >
                        <div className="mb-2 flex items-center gap-2.5">
                          {!isUser && (
                            <AssistantAvatar
                              accent={settings.appearance.accent}
                              size="sm"
                              alt={settings.appearance.assistantName}
                            />
                          )}
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {isUser ? 'Tú' : settings.appearance.assistantName}
                            </span>
                            {msg.model && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={`font-mono text-[11px] ${msgProviderVisual.textColor}`}
                                >
                                  {msg.model}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{timeStr}</span>
                          </div>
                        </div>

                        <div
                          className={
                            msg.error
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-800 dark:text-slate-200'
                          }
                        >
                          {msg.content ? (
                            <MessageMarkdown content={msg.content} />
                          ) : (
                            <span className="text-sm text-slate-400">
                              Generando respuesta...
                            </span>
                          )}
                        </div>

                        {!isUser && msg.content && (
                          <div className="mt-2.5 flex items-center gap-3 text-xs text-slate-400">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msg.id, msg.content)}
                              className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              {copiedMsgId === msg.id ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {copiedMsgId === msg.id ? 'Copiado' : 'Copiar'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSpeakMessage(msg.content)}
                              className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              <span>Leer</span>
                            </button>
                            {isLastAssistant && !isStreaming && (
                              <button
                                type="button"
                                onClick={handleRegenerateLast}
                                className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Regenerar</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Bubbles layout
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2.5 sm:gap-3 ${
                        isUser ? 'flex-row-reverse' : 'flex-row'
                      }`}
                    >
                      {!isUser && (
                        <div className="hidden sm:block mt-5 shrink-0">
                          <AssistantAvatar
                            accent={settings.appearance.accent}
                            size="sm"
                            alt={settings.appearance.assistantName}
                          />
                        </div>
                      )}

                      <div
                        className={`flex min-w-0 flex-1 flex-col ${
                          isUser ? 'items-end' : 'items-start'
                        }`}
                      >
                        <div className="mb-1 flex items-center gap-1.5 px-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {!isUser && (
                            <span className="sm:hidden mr-0.5">
                              <AssistantAvatar
                                accent={settings.appearance.accent}
                                size="sm"
                                alt={settings.appearance.assistantName}
                              />
                            </span>
                          )}
                          <span className="font-medium">
                            {isUser ? 'Tú' : settings.appearance.assistantName}
                          </span>
                          {!isUser && msg.model && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span
                                className={`truncate max-w-[130px] sm:max-w-none font-mono ${msgProviderVisual.textColor}`}
                              >
                                {msg.model}
                              </span>
                            </>
                          )}
                          <span aria-hidden="true">·</span>
                          <span>{timeStr}</span>
                        </div>

                        <div
                          className={`min-w-0 max-w-[95%] sm:max-w-[82%] rounded-2xl ${
                            isCompact ? 'px-3.5 py-2.5' : 'px-3.5 py-2.5 sm:px-4 sm:py-3'
                          } ${
                            isUser
                              ? accentStyle.userBubble
                              : msg.error
                              ? 'border border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300'
                              : 'border border-slate-200/90 bg-white/95 text-slate-800 shadow-xs dark:border-slate-800 dark:bg-slate-900/95 dark:text-slate-100'
                          }`}
                        >
                          {msg.content ? (
                            <MessageMarkdown
                              content={msg.content}
                              invert={isUser}
                            />
                          ) : (
                            <div className="flex items-center gap-2.5 py-1">
                              <AudioWaveVisualizer
                                active={true}
                                accent={settings.appearance.accent}
                                bars={5}
                              />
                              <span className="text-xs text-slate-400">
                                Escribiendo...
                              </span>
                            </div>
                          )}
                        </div>

                        {!isUser && msg.content && (
                          <div className="mt-1 flex items-center gap-2 sm:gap-3 px-0.5 text-xs text-slate-400">
                            <button
                              type="button"
                              onClick={() =>
                                handleCopyMessage(msg.id, msg.content)
                              }
                              className="inline-flex items-center gap-1 rounded px-1.5 py-1 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              {copiedMsgId === msg.id ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>
                                {copiedMsgId === msg.id ? 'Copiado' : 'Copiar'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleSpeakMessage(msg.content)}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-1 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              <span>Leer</span>
                            </button>
                            {isLastAssistant && !isStreaming && (
                              <button
                                type="button"
                                onClick={handleRegenerateLast}
                                className="inline-flex items-center gap-1 rounded px-1.5 py-1 hover:text-slate-700 dark:hover:text-slate-200"
                              >
                                <RotateCcw className="h-3.5 w-3.5" />
                                <span>Regenerar</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </main>

        {/* Bottom Composer */}
        <footer className="border-t border-slate-200/80 bg-white/85 px-3 pt-2.5 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-md sm:px-8 sm:py-4 dark:border-slate-800 dark:bg-slate-900/85">
          <div className="mx-auto max-w-3xl space-y-2">
            {(isListening || interimTranscript) && (
              <div
                className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2 text-xs ${accentStyle.activeBorder} ${accentStyle.softBg}`}
              >
                <div className="flex min-w-0 items-center gap-3 text-slate-800 dark:text-slate-100">
                  <AudioWaveVisualizer
                    active={isListening}
                    accent={settings.appearance.accent}
                    bars={7}
                  />
                  <span className="truncate font-medium">
                    {interimTranscript ||
                      (settings.voice.handsFreeMode
                        ? 'Escuchando en modo manos libres...'
                        : 'Escuchando dictado o comando...')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={stopListening}
                  className="text-xs font-semibold text-rose-600 hover:underline dark:text-rose-400 whitespace-nowrap shrink-0"
                >
                  Detener
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-end gap-2 rounded-2xl border border-slate-200 bg-white p-1.5 sm:p-2 shadow-xs transition-colors focus-within:border-slate-400 dark:border-slate-700 dark:bg-slate-950 dark:focus-within:border-slate-500"
            >
              <button
                type="button"
                onClick={toggleMicrophone}
                aria-label={
                  isListening ? 'Detener micrófono' : 'Hablar por micrófono'
                }
                title={
                  isListening
                    ? 'Detener micrófono'
                    : 'Dictado y comandos de voz'
                }
                className={`flex h-11 w-11 sm:h-10 sm:w-10 shrink-0 items-center justify-center rounded-xl transition-colors ${
                  isListening
                    ? 'bg-rose-600 text-white hover:bg-rose-700'
                    : `${accentStyle.softBg} ${accentStyle.activeText} hover:opacity-90`
                }`}
              >
                {isListening ? (
                  <MicOff className="h-4 w-4" />
                ) : (
                  <Mic className="h-4 w-4" />
                )}
              </button>

              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    void sendMessage(input);
                  }
                }}
                placeholder={`Escribe un mensaje para ${settings.appearance.assistantName}...`}
                className="max-h-44 flex-1 resize-none bg-transparent py-2.5 sm:py-2 text-base sm:text-sm text-slate-900 placeholder-slate-400 outline-none dark:text-slate-100 dark:placeholder-slate-500"
              />

              {isStreaming ? (
                <button
                  type="button"
                  onClick={() => abortControllerRef.current?.abort()}
                  aria-label="Detener respuesta"
                  className="flex h-11 sm:h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200 whitespace-nowrap shrink-0"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Detener</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  aria-label="Enviar mensaje"
                  className={`flex h-11 min-w-[44px] sm:h-10 items-center justify-center gap-1.5 rounded-xl px-3.5 sm:px-4 text-xs font-medium transition-all disabled:opacity-40 whitespace-nowrap shrink-0 ${accentStyle.primaryButton}`}
                >
                  <Send className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
                  <span className="hidden sm:inline">Enviar</span>
                </button>
              )}
            </form>
          </div>
        </footer>
      </div>

      <SettingsDrawer
        isOpen={isSettingsOpen}
        settings={settings}
        onClose={() => setIsSettingsOpen(false)}
        onChangeSettings={setSettings}
        onTestVoice={() =>
          handleSpeakMessage(
            `Hola, soy ${settings.appearance.assistantName}. La lectura en tiempo real está lista.`
          )
        }
      />
    </div>
  );
}
