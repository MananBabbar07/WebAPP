import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import type { ServerResponse } from 'node:http';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB
const UPSTREAM_TIMEOUT_MS = 30_000;

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function groqAgentPlugin(): Plugin {
  return {
    name: 'focusroom-groq-agent',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');

      server.middlewares.use('/api/agent/status', (req, res) => {
        if (req.method !== 'GET') {
          sendJson(res, 405, { error: 'Method not allowed' });
          return;
        }
        const hasServerKey = Boolean(env.GROQ_API_KEY || process.env.GROQ_API_KEY);
        const defaultModel = env.GROQ_MODEL || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
        sendJson(res, 200, { hasServerKey, defaultModel });
      });

      server.middlewares.use('/api/agent', (req, res) => {
        if (req.method !== 'POST') {
          sendJson(res, 405, { error: 'Method not allowed' });
          return;
        }

        let rawBody = '';
        let totalBytes = 0;
        let aborted = false;

        req.on('data', (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > MAX_BODY_BYTES) {
            aborted = true;
            sendJson(res, 413, { error: 'Request body too large' });
            req.destroy();
            return;
          }
          rawBody += chunk.toString();
        });

        req.on('end', async () => {
          if (aborted) return;

          let parsed: Record<string, unknown>;
          try {
            parsed = JSON.parse(rawBody || '{}');
          } catch {
            sendJson(res, 400, { error: 'Invalid JSON in request body' });
            return;
          }

          try {
            const headerKey = req.headers['x-groq-api-key'];
            const clientKey = typeof headerKey === 'string' ? headerKey.trim() : '';
            const apiKey = clientKey || env.GROQ_API_KEY || process.env.GROQ_API_KEY || '';

            if (!apiKey) {
              sendJson(res, 400, {
                error:
                  'No Groq API key configured. Add GROQ_API_KEY to .env or paste your key in Settings.',
              });
              return;
            }

            if (!Array.isArray(parsed.messages) || parsed.messages.length === 0) {
              sendJson(res, 400, { error: 'messages must be a non-empty array' });
              return;
            }

            const model =
              typeof parsed.model === 'string' && parsed.model.trim()
                ? parsed.model.trim()
                : env.GROQ_MODEL || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

            const upstream = await fetch(GROQ_ENDPOINT, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`,
              },
              body: JSON.stringify({
                model,
                messages: parsed.messages,
                temperature: typeof parsed.temperature === 'number' ? parsed.temperature : 0.6,
                max_tokens: typeof parsed.max_tokens === 'number' ? parsed.max_tokens : 900,
                ...(parsed.response_format ? { response_format: parsed.response_format } : {}),
              }),
              signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
            });

            const data = await upstream.text();
            res.statusCode = upstream.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(data);
          } catch (err) {
            const isTimeout = err instanceof Error && err.name === 'TimeoutError';
            sendJson(res, isTimeout ? 504 : 500, {
              error: isTimeout
                ? 'Upstream Groq request timed out'
                : err instanceof Error
                  ? err.message
                  : 'Internal server error',
            });
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), groqAgentPlugin()],
  server: {
    port: 5173,
  },
});