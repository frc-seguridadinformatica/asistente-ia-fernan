import type { AppSettings, Conversation } from '../types/chat';
import { normalizeAccentColor } from '../utils/theme';

const CONVERSATIONS_KEY = 'nexo_conversations_v1';
const SETTINGS_KEY = 'nexo_settings_v1';

export const DEFAULT_SETTINGS: AppSettings = {
  provider: {
    activeProvider: 'builtin',
    builtinModel: 'gemini-4-hydrogen',
    ollamaUrl: 'http://localhost:11434',
    ollamaModel: 'llama3.2',
    hermesMode: 'ollama',
    hermesUrl: 'http://localhost:11434',
    hermesModel: 'hermes3',
    externalUrl: 'http://localhost:1234/v1/chat/completions',
    externalModel: 'local-model',
    externalUseServerEnv: false,
    temperature: 0.7,
  },
  voice: {
    autoReadStreaming: false,
    handsFreeMode: false,
    autoSendOnSilence: true,
    voiceCommandsEnabled: true,
    language: 'es-ES',
    rate: 1.05,
    pitch: 1.0,
    voiceURI: '',
  },
  appearance: {
    theme: 'light',
    accent: 'aurora',
    layoutStyle: 'bubbles',
    density: 'comfortable',
    assistantName: 'Nexo',
    systemPrompt:
      'Eres Nexo, un asistente virtual inteligente, claro y cercano. Responde en español con explicaciones estructuradas y directas, salvo que el usuario pida otro idioma.',
  },
};

export function createNewConversation(title = 'Nueva conversación'): Conversation {
  const now = Date.now();
  return {
    id: `conv_${now}_${Math.random().toString(36).slice(2, 8)}`,
    title,
    pinned: false,
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
}

export function loadConversations(): Conversation[] {
  try {
    const raw = localStorage.getItem(CONVERSATIONS_KEY);
    if (!raw) return [createNewConversation()];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [createNewConversation()];
    }
    const valid = parsed.filter(
      (c): c is Conversation =>
        Boolean(c) &&
        typeof c.id === 'string' &&
        typeof c.title === 'string' &&
        Array.isArray(c.messages)
    );
    return valid.length > 0 ? valid : [createNewConversation()];
  } catch {
    return [createNewConversation()];
  }
}

export function saveConversations(conversations: Conversation[]): void {
  try {
    localStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    const mergedAppearance = {
      ...DEFAULT_SETTINGS.appearance,
      ...(parsed.appearance || {}),
    };
    mergedAppearance.accent = normalizeAccentColor(mergedAppearance.accent);
    return {
      provider: { ...DEFAULT_SETTINGS.provider, ...(parsed.provider || {}) },
      voice: { ...DEFAULT_SETTINGS.voice, ...(parsed.voice || {}) },
      appearance: mergedAppearance,
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors silently
  }
}

export function exportConversationMarkdown(conv: Conversation): void {
  const lines: string[] = [
    `# ${conv.title}`,
    `Fecha: ${new Date(conv.createdAt).toLocaleString('es-ES')}`,
    '',
  ];
  for (const msg of conv.messages) {
    const author = msg.role === 'user' ? 'Usuario' : 'Asistente';
    const meta = msg.model ? ` (${msg.model})` : '';
    lines.push(`## ${author}${meta}`);
    lines.push(msg.content);
    lines.push('');
  }
  downloadFile(
    `${sanitizeFilename(conv.title)}.md`,
    lines.join('\n'),
    'text/markdown;charset=utf-8'
  );
}

export function exportAllBackup(conversations: Conversation[], settings: AppSettings): void {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    conversations,
    settings,
  };
  downloadFile(
    `nexo-asistente-respaldo-${new Date().toISOString().slice(0, 10)}.json`,
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8'
  );
}

export function parseImportedBackup(rawText: string): {
  conversations: Conversation[];
  settings?: AppSettings;
} | null {
  try {
    const data = JSON.parse(rawText);
    if (!data || !Array.isArray(data.conversations)) return null;
    const validConvs = data.conversations.filter(
      (c: unknown): c is Conversation =>
        Boolean(c) &&
        typeof (c as Conversation).id === 'string' &&
        typeof (c as Conversation).title === 'string' &&
        Array.isArray((c as Conversation).messages)
    );
    if (validConvs.length === 0) return null;
    return {
      conversations: validConvs,
      settings: data.settings
        ? {
            provider: { ...DEFAULT_SETTINGS.provider, ...(data.settings.provider || {}) },
            voice: { ...DEFAULT_SETTINGS.voice, ...(data.settings.voice || {}) },
            appearance: {
              ...DEFAULT_SETTINGS.appearance,
              ...(data.settings.appearance || {}),
              accent: normalizeAccentColor(data.settings.appearance?.accent),
            },
          }
        : undefined,
    };
  } catch {
    return null;
  }
}

function sanitizeFilename(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9áéíóúñü_-]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'conversacion'
  );
}

function downloadFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
