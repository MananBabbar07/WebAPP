import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

function groqAgentPlugin(): Plugin {
  return {
    name: 'focusroom-groq-agent',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');

      server.middlewares.use('/api/agent/status', (req, res) => {
        if (req.method !== 'GET') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }
        const hasServerKey = Boolean(env.GROQ_API_KEY || process.env.GROQ_API_KEY);
        const defaultModel = env.GROQ_MODEL || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
        res.statusCode = 200;
        res.setHeader('Content-Type', 'application/json');
        res.end(JSON.stringify({ hasServerKey, defaultModel }));
      });

      server.middlewares.use('/api/agent', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({ error: 'Method not allowed' }));
          return;
        }

        let rawBody = '';
        req.on('data', (chunk: Buffer) => {
          rawBody += chunk.toString();
        });

        req.on('end', async () => {
          try {
            const parsed = JSON.parse(rawBody || '{}');
            const headerKey = req.headers['x-groq-api-key'];
            const clientKey = typeof headerKey === 'string' ? headerKey.trim() : '';
            const apiKey = clientKey || env.GROQ_API_KEY || process.env.GROQ_API_KEY || '';

            if (!apiKey) {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error:
                    'No Groq API key configured. Add GROQ_API_KEY to .env or paste your key in Settings.',
                })
              );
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
                messages: Array.isArray(parsed.messages) ? parsed.messages : [],
                temperature: typeof parsed.temperature === 'number' ? parsed.temperature : 0.6,
                max_tokens: typeof parsed.max_tokens === 'number' ? parsed.max_tokens : 900,
                ...(parsed.response_format ? { response_format: parsed.response_format } : {}),
              }),
            });

            const data = await upstream.text();
            res.statusCode = upstream.status;
            res.setHeader('Content-Type', 'application/json');
            res.end(data);
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Internal server error',
              })
            );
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

