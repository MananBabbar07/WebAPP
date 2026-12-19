const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const UPSTREAM_TIMEOUT_MS = 30_000;

export default async function handler(req, res) {
  if (req.method === 'GET') {
    return res.status(200).json({
      hasServerKey: Boolean(process.env.GROQ_API_KEY),
      defaultModel: process.env.GROQ_MODEL || 'llama-3.3-70b-versatile',
    });
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const headerKey = req.headers['x-groq-api-key'];
  const clientKey = typeof headerKey === 'string' ? headerKey.trim() : '';
  const apiKey = clientKey || process.env.GROQ_API_KEY || '';

  if (!apiKey) {
    return res.status(400).json({
      error: 'No Groq API key configured. Set GROQ_API_KEY in server environment or Settings.',
    });
  }

  let body;
  try {
    body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  } catch {
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return res.status(400).json({ error: 'messages must be a non-empty array' });
  }

  const model =
    typeof body.model === 'string' && body.model.trim()
      ? body.model.trim()
      : process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

  try {
    const upstream = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: body.messages,
        temperature: typeof body.temperature === 'number' ? body.temperature : 0.6,
        max_tokens: typeof body.max_tokens === 'number' ? body.max_tokens : 900,
        ...(body.response_format ? { response_format: body.response_format } : {}),
      }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });

    const rawText = await upstream.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      return res.status(upstream.status).json({ error: rawText || 'Invalid upstream response' });
    }

    return res.status(upstream.status).json(data);
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'TimeoutError';
    return res.status(isTimeout ? 504 : 500).json({
      error: isTimeout
        ? 'Upstream Groq request timed out'
        : err instanceof Error
          ? err.message
          : 'Internal server error',
    });
  }
}