export default async function handler(req, res) {
  // CORS headers (helpful if you ever test from another origin)
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed. Use POST.' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'GEMINI_API_KEY is not set in Vercel environment variables.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body) : (req.body || {});
    const message = String(body.message || '').trim();
    const history = Array.isArray(body.history) ? body.history : [];

    if (!message) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    // Build conversation contents for Gemini API
    const contents = [];
    for (const item of history.slice(-6)) {
      if (!item || !item.text) continue;
      contents.push({
        role: item.role === 'model' ? 'model' : 'user',
        parts: [{ text: String(item.text) }],
      });
    }

    // Ensure the latest user message is included
    const last = contents[contents.length - 1];
    if (!last || last.role !== 'user' || last.parts[0].text !== message) {
      contents.push({ role: 'user', parts: [{ text: message }] });
    }

    const payload = {
      system_instruction: {
        parts: [
          {
            text:
              'You are Homewing, a friendly, curious small companion robot sitting on a desk or floor. ' +
              'Your replies are spoken aloud through a phone mounted on your body, so keep them short ' +
              '(1 to 3 concise sentences), warm, clear, and free of markdown, bullet points, emojis, or symbols.',
          },
        ],
      },
      contents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: 160,
      },
    };

    // Primary + fallback Gemini models
    const models = [
      'gemini-2.5-flash',
      'gemini-2.0-flash',
      'gemini-1.5-flash',
    ];

    let lastError = null;

    for (const model of models) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;

      try {
        const apiRes = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        const data = await apiRes.json().catch(() => ({}));

        if (!apiRes.ok) {
          lastError = data?.error?.message || `HTTP ${apiRes.status} from ${model}`;
          continue; // Try next fallback model
        }

        const reply = data?.candidates?.[0]?.content?.parts
          ?.map((p) => p.text || '')
          .join('')
          .trim();

        if (!reply) {
          lastError = `Empty response from ${model}`;
          continue;
        }

        return res.status(200).json({ reply, model });
      } catch (err) {
        lastError = err.message;
      }
    }

    return res.status(502).json({
      error: 'All Gemini models failed.',
      details: lastError || 'Unknown error',
    });
  } catch (err) {
    return res.status(500).json({
      error: 'Internal server error.',
      details: err.message,
    });
  }
}
