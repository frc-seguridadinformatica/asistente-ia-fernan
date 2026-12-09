export type ProviderId = 'builtin' | 'ollama' | 'hermes' | 'external';

export type AccentColor =
  | 'aurora'
  | 'selva'
  | 'atardecer'
  | 'oceano'
  | 'orquidea'
  | 'editorial';

export type ChatLayoutStyle = 'bubbles' | 'editorial';
export type ChatDensity = 'comfortable' | 'compact';
export type ThemeMode = 'light' | 'dark';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
  provider?: ProviderId;
  model?: string;
  error?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  pinned?: boolean;
  createdAt: number;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface VoiceSettings {
  autoReadStreaming: boolean;
  handsFreeMode: boolean;
  autoSendOnSilence: boolean;
  voiceCommandsEnabled: boolean;
  language: string;
  rate: number;
  pitch: number;
  voiceURI: string;
}

export interface ProviderSettings {
  activeProvider: ProviderId;
  builtinModel: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
  ollamaUrl: string;
  ollamaModel: string;
  hermesMode: 'ollama' | 'openai';
  hermesUrl: string;
  hermesModel: string;
  externalUrl: string;
  externalModel: string;
  externalUseServerEnv: boolean;
  temperature: number;
}

export interface AppearanceSettings {
  theme: ThemeMode;
  accent: AccentColor;
  layoutStyle: ChatLayoutStyle;
  density: ChatDensity;
  assistantName: string;
  systemPrompt: string;
}

export interface AppSettings {
  provider: ProviderSettings;
  voice: VoiceSettings;
  appearance: AppearanceSettings;
}

export type VoiceCommandType =
  | 'NEW_CHAT'
  | 'CLEAR_CHAT'
  | 'READ_LAST'
  | 'STOP_SPEAKING'
  | 'ENABLE_AUTO_READ'
  | 'DISABLE_AUTO_READ'
  | 'THEME_DARK'
  | 'THEME_LIGHT'
  | 'OPEN_SETTINGS'
  | 'CLOSE_SETTINGS'
  | 'STOP_LISTENING';

export interface VoiceCommandMatch {
  type: VoiceCommandType;
  label: string;
}
