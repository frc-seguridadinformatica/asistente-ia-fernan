import type { AppSettings, ChatMessage, ProviderId } from '../types/chat';

export interface StreamCallbacks {
  onDelta: (delta: string) => void;
  onDone: () => void;
  onError: (errorMessage: string) => void;
}

export interface ServerHealthStatus {
  ok: boolean;
  geminiConfigured: boolean;
  externalConfigured: boolean;
  externalModel: string | null;
}

export function getActiveModelLabel(settings: AppSettings): string {
  const { provider } = settings;
  switch (provider.activeProvider) {
    case 'builtin':
      return provider.builtinModel === 'gemini-3.1-flash-lite'
        ? 'Motor Rápido (Lite)'
        : 'Motor Estándar';
    case 'ollama':
      return provider.ollamaModel || 'llama3.2';
    case 'hermes':
      return provider.hermesModel || 'hermes3';
    case 'external':
      return provider.externalUseServerEnv
        ? 'API Externa (Servidor)'
        : provider.externalModel || 'Modelo externo';
  }
}

export function getProviderDisplayName(id: ProviderId): string {
  switch (id) {
    case 'builtin':
      return 'Asistente Integrado';
    case 'ollama':
      return 'Ollama';
    case 'hermes':
      return 'Hermes';
    case 'external':
      return 'API Externa';
  }
}

export async function fetchServerHealth(): Promise<ServerHealthStatus | null> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) return null;
    return (await res.json()) as ServerHealthStatus;
  } catch {
    return null;
  }
}

export async function fetchOllamaModels(baseUrl: string): Promise<string[]> {
  const cleanUrl = normalizeBaseUrl(baseUrl);
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${cleanUrl}/api/tags`, {
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as { models?: Array<{ name: string }> };
    if (!Array.isArray(data.models)) return [];
    return data.models.map((m) => m.name).filter(Boolean);
  } finally {
    window.clearTimeout(timeout);
  }
}

export async function testProviderConnection(
  settings: AppSettings
): Promise<{ ok: boolean; message: string; models?: string[] }> {
  const { provider } = settings;
  try {
    if (provider.activeProvider === 'builtin') {
      const health = await fetchServerHealth();
      if (!health) {
        return { ok: false, message: 'No se pudo contactar con el servidor local.' };
      }
      if (!health.geminiConfigured) {
        return {
          ok: false,
          message:
            'El motor integrado no tiene clave configurada en Settings > Secrets.',
        };
      }
      return {
        ok: true,
        message: 'Conexión verificada con el motor integrado del servidor.',
      };
    }

    if (
      provider.activeProvider === 'ollama' ||
      (provider.activeProvider === 'hermes' && provider.hermesMode === 'ollama')
    ) {
      const targetUrl =
        provider.activeProvider === 'ollama' ? provider.ollamaUrl : provider.hermesUrl;
      const models = await fetchOllamaModels(targetUrl);
      if (models.length === 0) {
        return {
          ok: true,
          message:
            'Servidor Ollama alcanzable, pero no se detectaron modelos descargados.',
          models: [],
        };
      }
      return {
        ok: true,
        message: `Conectado correctamente (${models.length} modelo${models.length === 1 ? '' : 's'} disponible${models.length === 1 ? '' : 's'}).`,
        models,
      };
    }

    if (provider.activeProvider === 'external' && provider.externalUseServerEnv) {
      const health = await fetchServerHealth();
      if (!health?.externalConfigured) {
        return {
          ok: false,
          message:
            'Define EXTERNAL_API_URL en las variables de entorno del servidor.',
        };
      }
      return {
        ok: true,
        message: 'Endpoint externo configurado en el servidor.',
      };
    }

    // OpenAI-compatible check (/v1/models)
    const rawEndpoint =
      provider.activeProvider === 'hermes' ? provider.hermesUrl : provider.externalUrl;
    const modelsUrl = deriveModelsEndpoint(rawEndpoint);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(modelsUrl, { signal: controller.signal });
      if (!res.ok) {
        return {
          ok: false,
          message: `El servidor respondió con estado HTTP ${res.status}.`,
        };
      }
      const data = (await res.json().catch(() => null)) as {
        data?: Array<{ id: string }>;
      } | null;
      const models = Array.isArray(data?.data)
        ? data.data.map((m) => m.id).filter(Boolean)
        : [];
      return {
        ok: true,
        message:
          models.length > 0
            ? `Endpoint OpenAI-compatible conectado (${models.length} modelos).`
            : 'Endpoint OpenAI-compatible accesible.',
        models,
      };
    } finally {
      window.clearTimeout(timeout);
    }
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : 'Error de red';
    return {
      ok: false,
      message: `No se pudo conectar (${detail}). Si usas Ollama en local, asegúrate de iniciarlo con OLLAMA_ORIGINS="*" para permitir el acceso desde el navegador.`,
    };
  }
}

export async function streamChatResponse(
  messages: ChatMessage[],
  settings: AppSettings,
  abortSignal: AbortSignal,
  callbacks: StreamCallbacks
): Promise<void> {
  const { provider, appearance } = settings;
  const active = provider.activeProvider;

  const formattedHistory = messages
    .filter((m) => !m.error && m.content.trim().length > 0)
    .map((m) => ({ role: m.role, content: m.content }));

  try {
    if (active === 'builtin') {
      await streamServerSSE(
        '/api/chat',
        {
          messages: formattedHistory,
          systemInstruction: appearance.systemPrompt,
          model: provider.builtinModel,
        },
        abortSignal,
        callbacks
      );
      return;
    }

    if (active === 'ollama' || (active === 'hermes' && provider.hermesMode === 'ollama')) {
      const baseUrl = normalizeBaseUrl(
        active === 'ollama' ? provider.ollamaUrl : provider.hermesUrl
      );
      const model = active === 'ollama' ? provider.ollamaModel : provider.hermesModel;
      await streamOllamaChat(
        `${baseUrl}/api/chat`,
        model,
        appearance.systemPrompt,
        formattedHistory,
        provider.temperature,
        abortSignal,
        callbacks
      );
      return;
    }

    if (active === 'external' && provider.externalUseServerEnv) {
      await streamOpenAISSE(
        '/api/external-env/chat',
        {
          messages: formattedHistory,
          systemInstruction: appearance.systemPrompt,
          model: provider.externalModel,
        },
        abortSignal,
        callbacks
      );
      return;
    }

    const endpoint = normalizeChatCompletionsUrl(
      active === 'hermes' ? provider.hermesUrl : provider.externalUrl
    );
    const model = active === 'hermes' ? provider.hermesModel : provider.externalModel;
    const payloadMessages: Array<{ role: string; content: string }> = [];
    if (appearance.systemPrompt.trim()) {
      payloadMessages.push({ role: 'system', content: appearance.systemPrompt.trim() });
    }
    for (const m of formattedHistory) {
      payloadMessages.push({ role: m.role, content: m.content });
    }

    await streamOpenAISSE(
      endpoint,
      {
        model,
        messages: payloadMessages,
        temperature: provider.temperature,
        stream: true,
      },
      abortSignal,
      callbacks
    );
  } catch (err: unknown) {
    if (abortSignal.aborted) {
      callbacks.onDone();
      return;
    }
    const msg =
      err instanceof Error ? err.message : 'Ocurrió un error inesperado al generar la respuesta.';
    callbacks.onError(msg);
  }
}

async function streamServerSSE(
  url: string,
  body: Record<string, unknown>,
  signal: AbortSignal,
  callbacks: StreamCallbacks
): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok || !res.body) {
    const errJson = (await res.json().catch(() => null)) as { error?: string } | null;
    throw new Error(errJson?.error || `Error del servidor (${res.status})`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') {
        callbacks.onDone();
        return;
      }
      try {
        const parsed = JSON.parse(payload) as { delta?: string; error?: string };
        if (parsed.error) {
          throw new Error(parsed.error);
        }
        if (parsed.delta) {
          callbacks.onDelta(parsed.delta);
        }
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
  callbacks.onDone();
}

async function streamOllamaChat(
  url: string,
  model: string,
  systemPrompt: string,
  history: Array<{ role: string; content: string }>,
  temperature: number,
  signal: AbortSignal,
  callbacks: StreamCallbacks
): Promise<void> {
  const messages: Array<{ role: string; content: string }> = [];
  if (systemPrompt.trim()) {
    messages.push({ role: 'system', content: systemPrompt.trim() });
  }
  messages.push(...history);

  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        messages,
        stream: true,
        options: { temperature },
      }),
      signal,
    });
  } catch {
    throw new Error(
      `No se pudo conectar con Ollama en ${url}. Verifica que Ollama esté ejecutándose con OLLAMA_ORIGINS="*" para habilitar el acceso CORS.`
    );
  }

  if (!res.ok || !res.body) {
    const txt = await res.text().catch(() => res.statusText);
    throw new Error(`Ollama respondió con error (${res.status}): ${txt}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      try {
        const parsed = JSON.parse(trimmed) as {
          message?: { content?: string };
          done?: boolean;
          error?: string;
        };
        if (parsed.error) {
          throw new Error(parsed.error);
        }
        if (parsed.message?.content) {
          callbacks.onDelta(parsed.message.content);
        }
        if (parsed.done) {
          callbacks.onDone();
          return;
        }
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
  callbacks.onDone();
}

async function streamOpenAISSE(
  url: string,
  body: Record<string, unknown>,
  signal: AbortSignal,
  callbacks: StreamCallbacks
): Promise<void> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal,
    });
  } catch {
    throw new Error(
      `No se pudo conectar con el endpoint ${url}. Comprueba que el servidor esté activo y permita solicitudes CORS.`
    );
  }

  if (!res.ok) {
    const txt = await res.text().catch(() => res.statusText);
    throw new Error(`El endpoint respondió con error (${res.status}): ${txt}`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json') && !contentType.includes('text/event-stream')) {
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      error?: { message?: string };
    };
    if (json.error?.message) throw new Error(json.error.message);
    const content = json.choices?.[0]?.message?.content;
    if (content) callbacks.onDelta(content);
    callbacks.onDone();
    return;
  }

  if (!res.body) {
    throw new Error('La respuesta no contiene un flujo de datos.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') {
        callbacks.onDone();
        return;
      }
      try {
        const parsed = JSON.parse(payload) as {
          choices?: Array<{ delta?: { content?: string }; text?: string }>;
          error?: { message?: string };
        };
        if (parsed.error?.message) {
          throw new Error(parsed.error.message);
        }
        const delta = parsed.choices?.[0]?.delta?.content ?? parsed.choices?.[0]?.text;
        if (delta) {
          callbacks.onDelta(delta);
        }
      } catch (e) {
        if (e instanceof SyntaxError) continue;
        throw e;
      }
    }
  }
  callbacks.onDone();
}

function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function normalizeChatCompletionsUrl(url: string): string {
  const clean = normalizeBaseUrl(url);
  if (clean.endsWith('/chat/completions')) return clean;
  if (clean.endsWith('/v1')) return `${clean}/chat/completions`;
  return `${clean}/v1/chat/completions`;
}

function deriveModelsEndpoint(url: string): string {
  const clean = normalizeBaseUrl(url);
  if (clean.endsWith('/chat/completions')) {
    return clean.replace(/\/chat\/completions$/, '/models');
  }
  if (clean.endsWith('/v1')) return `${clean}/models`;
  return `${clean}/v1/models`;
}
