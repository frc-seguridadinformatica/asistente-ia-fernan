import type { VoiceCommandMatch, VoiceSettings } from '../types/chat';

export function cleanTextForSpeech(markdown: string): string {
  return markdown
    .replace(/```(\w+)?\n[\s\S]*?```/g, (_match, lang) =>
      lang ? ` Bloque de código en ${lang}. ` : ' Bloque de código. '
    )
    .replace(/`([^`]+)`/g, '$1')
    .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[*_~>-]{1,3}/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export class StreamingSpeechController {
  private buffer = '';
  private queue: string[] = [];
  private isSpeakingInternal = false;
  private settings: VoiceSettings;
  private onSpeakingChange?: (speaking: boolean) => void;
  private onCompleteCallback?: () => void;

  constructor(
    settings: VoiceSettings,
    onSpeakingChange?: (speaking: boolean) => void
  ) {
    this.settings = settings;
    this.onSpeakingChange = onSpeakingChange;
  }

  public updateSettings(settings: VoiceSettings): void {
    this.settings = settings;
  }

  public setOnComplete(cb?: () => void): void {
    this.onCompleteCallback = cb;
  }

  public pushDelta(delta: string): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    this.buffer += delta;

    // Split on sentence boundaries while keeping natural cadence
    const boundaryRegex = /([.!?\n;:]+)(\s+|$)/;
    let match = boundaryRegex.exec(this.buffer);

    while (match) {
      const endIndex = match.index + match[0].length;
      const chunk = this.buffer.slice(0, endIndex);
      if (chunk.trim().length >= 16 || match[1].includes('\n')) {
        this.buffer = this.buffer.slice(endIndex);
        this.enqueue(chunk);
      } else {
        break;
      }
      match = boundaryRegex.exec(this.buffer);
    }
  }

  public flush(): void {
    if (this.buffer.trim().length > 0) {
      this.enqueue(this.buffer);
      this.buffer = '';
    }
  }

  public speakFullText(text: string): void {
    this.stop();
    const cleaned = cleanTextForSpeech(text);
    if (!cleaned) return;
    // Chunk long messages into sentences so Chrome/Safari speechSynthesis never stalls
    const sentences = cleaned.match(/[^.!?]+[.!?]*/g) || [cleaned];
    for (const s of sentences) {
      if (s.trim()) {
        this.queue.push(s.trim());
      }
    }
    this.processQueue();
  }

  public stop(): void {
    this.buffer = '';
    this.queue = [];
    this.onCompleteCallback = undefined;
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (this.isSpeakingInternal) {
      this.isSpeakingInternal = false;
      this.onSpeakingChange?.(false);
    }
  }

  private enqueue(rawText: string): void {
    const cleaned = cleanTextForSpeech(rawText);
    if (!cleaned) return;
    this.queue.push(cleaned);
    if (!this.isSpeakingInternal) {
      this.processQueue();
    }
  }

  private processQueue(): void {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (this.queue.length === 0) {
      if (this.isSpeakingInternal) {
        this.isSpeakingInternal = false;
        this.onSpeakingChange?.(false);
      }
      const cb = this.onCompleteCallback;
      this.onCompleteCallback = undefined;
      cb?.();
      return;
    }

    const nextText = this.queue.shift();
    if (!nextText) return;

    const utterance = new SpeechSynthesisUtterance(nextText);
    utterance.lang = this.settings.language || 'es-ES';
    utterance.rate = this.settings.rate || 1;
    utterance.pitch = this.settings.pitch || 1;

    if (this.settings.voiceURI) {
      const voices = window.speechSynthesis.getVoices();
      const matched = voices.find((v) => v.voiceURI === this.settings.voiceURI);
      if (matched) utterance.voice = matched;
    }

    if (!this.isSpeakingInternal) {
      this.isSpeakingInternal = true;
      this.onSpeakingChange?.(true);
    }

    utterance.onend = () => {
      this.processQueue();
    };
    utterance.onerror = () => {
      this.processQueue();
    };

    window.speechSynthesis.speak(utterance);
  }
}

function normalizePhrase(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[.,!?¡¿]/g, '')
    .trim();
}

export function parseVoiceCommand(transcript: string): VoiceCommandMatch | null {
  const norm = normalizePhrase(transcript);
  if (!norm) return null;

  const rules: Array<{ patterns: string[]; match: VoiceCommandMatch }> = [
    {
      patterns: ['nueva conversacion', 'nuevo chat', 'iniciar conversacion', 'new chat'],
      match: { type: 'NEW_CHAT', label: 'Nueva conversación' },
    },
    {
      patterns: ['limpiar chat', 'borrar conversacion', 'vaciar chat', 'clear chat'],
      match: { type: 'CLEAR_CHAT', label: 'Limpiar conversación' },
    },
    {
      patterns: [
        'leer ultimo mensaje',
        'lee el ultimo mensaje',
        'leer respuesta',
        'reproducir respuesta',
        'read last message',
      ],
      match: { type: 'READ_LAST', label: 'Leer último mensaje' },
    },
    {
      patterns: [
        'detener lectura',
        'para de leer',
        'deja de leer',
        'silencio',
        'callate',
        'stop reading',
      ],
      match: { type: 'STOP_SPEAKING', label: 'Lectura detenida' },
    },
    {
      patterns: [
        'activar lectura',
        'lectura automatica',
        'leer en tiempo real',
        'activar voz',
      ],
      match: { type: 'ENABLE_AUTO_READ', label: 'Lectura en tiempo real activada' },
    },
    {
      patterns: [
        'desactivar lectura',
        'quitar lectura',
        'desactivar voz',
      ],
      match: { type: 'DISABLE_AUTO_READ', label: 'Lectura en tiempo real desactivada' },
    },
    {
      patterns: ['modo oscuro', 'tema oscuro', 'cambiar a oscuro', 'dark mode'],
      match: { type: 'THEME_DARK', label: 'Tema oscuro activado' },
    },
    {
      patterns: ['modo claro', 'tema claro', 'cambiar a claro', 'light mode'],
      match: { type: 'THEME_LIGHT', label: 'Tema claro activado' },
    },
    {
      patterns: ['abrir configuracion', 'configuracion', 'ajustes', 'preferencias'],
      match: { type: 'OPEN_SETTINGS', label: 'Configuración abierta' },
    },
    {
      patterns: ['cerrar configuracion', 'cerrar ajustes'],
      match: { type: 'CLOSE_SETTINGS', label: 'Configuración cerrada' },
    },
    {
      patterns: ['detener microfono', 'apagar microfono', 'dejar de escuchar', 'stop listening'],
      match: { type: 'STOP_LISTENING', label: 'Micrófono apagado' },
    },
  ];

  for (const rule of rules) {
    if (rule.patterns.some((p) => norm === p || norm === `comando ${p}` || norm === `nexo ${p}`)) {
      return rule.match;
    }
  }

  return null;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    0: { transcript: string };
  }>;
}

export function createSpeechRecognition(): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  if (!Ctor) return null;
  return new Ctor();
}
