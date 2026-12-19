const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';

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

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    const model = body.model || process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';

    const upstream = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: Array.isArray(body.messages) ? body.messages : [],
        temperature: typeof body.temperature === 'number' ? body.temperature : 0.6,
        max_tokens: typeof body.max_tokens === 'number' ? body.max_tokens : 900,
        ...(body.response_format ? { response_format: body.response_format } : {}),
      }),
    });

    const data = await upstream.json();
    return res.status(upstream.status).json(data);
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Internal server error',
    });
  }
}

