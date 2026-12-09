import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_GEMINI_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
]);

interface IncomingMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
}

interface ChatRequestBody {
  messages?: IncomingMessage[];
  systemInstruction?: string;
  model?: string;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY;
    const geminiConfigured = Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
    const externalConfigured = Boolean(process.env.EXTERNAL_API_URL);
    res.json({
      ok: true,
      geminiConfigured,
      externalConfigured,
      externalModel: process.env.EXTERNAL_API_MODEL || null,
    });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'El motor integrado del servidor no tiene una clave configurada en Settings > Secrets.',
      });
      return;
    }

    const body = (req.body || {}) as ChatRequestBody;
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const validMessages = rawMessages.filter(
      (m): m is IncomingMessage =>
        Boolean(m) &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string' &&
        m.content.trim().length > 0
    );

    if (validMessages.length === 0) {
      res.status(400).json({ error: 'Se requiere al menos un mensaje válido.' });
      return;
    }

    const requestedModel =
      typeof body.model === 'string' && ALLOWED_GEMINI_MODELS.has(body.model)
        ? body.model
        : 'gemini-4-hydrogen';

    const systemInstruction =
      typeof body.systemInstruction === 'string' &&
      body.systemInstruction.trim().length > 0
        ? body.systemInstruction.trim()
        : 'Eres Nexo, un asistente virtual útil, claro y preciso. Responde en el idioma del usuario.';

    const contents = validMessages.map((msg) => ({
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }],
    }));

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    let closed = false;
    req.on('close', () => {
      closed = true;
    });

    try {
      const stream = await ai.models.generateContentStream({
        model: requestedModel,
        contents,
        config: {
          systemInstruction,
        },
      });

      for await (const chunk of stream) {
        if (closed) break;
        const delta = chunk.text;
        if (delta) {
          res.write(`data: ${JSON.stringify({ delta })}\n\n`);
        }
      }

      if (!closed) {
        res.write('data: [DONE]\n\n');
        res.end();
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : 'Error al comunicarse con el modelo.';
      if (!closed) {
        res.write(`data: ${JSON.stringify({ error: message })}\n\n`);
        res.write('data: [DONE]\n\n');
        res.end();
      }
    }
  });

  // Optional server-configured external OpenAI-compatible API endpoint
  app.post('/api/external-env/chat', async (req: Request, res: Response) => {
    const endpoint = process.env.EXTERNAL_API_URL;
    if (!endpoint) {
      res.status(404).json({
        error: 'No hay una API externa configurada en las variables del servidor.',
      });
      return;
    }

    const body = (req.body || {}) as ChatRequestBody;
    const rawMessages = Array.isArray(body.messages) ? body.messages : [];
    const messages: Array<{ role: string; content: string }> = [];

    if (
      typeof body.systemInstruction === 'string' &&
      body.systemInstruction.trim().length > 0
    ) {
      messages.push({ role: 'system', content: body.systemInstruction.trim() });
    }

    for (const m of rawMessages) {
      if (
        m &&
        (m.role === 'user' || m.role === 'assistant') &&
        typeof m.content === 'string'
      ) {
        messages.push({ role: m.role, content: m.content });
      }
    }

    if (messages.length === 0) {
      res.status(400).json({ error: 'Se requiere al menos un mensaje válido.' });
      return;
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (process.env.EXTERNAL_API_KEY) {
      headers['Authorization'] = `Bearer ${process.env.EXTERNAL_API_KEY}`;
    }

    try {
      const upstream = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: body.model || process.env.EXTERNAL_API_MODEL || 'default',
          messages,
          stream: true,
        }),
      });

      if (!upstream.ok || !upstream.body) {
        const text = await upstream.text().catch(() => upstream.statusText);
        res.status(upstream.status || 502).json({
          error: `Error del servidor externo (${upstream.status}): ${text}`,
        });
        return;
      }

      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const reader = upstream.body.getReader();
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          res.write(value);
        }
      }
      res.end();
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : 'Error al conectar con la API externa del servidor.';
      res.status(502).json({ error: message });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Nexo Asistente server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
