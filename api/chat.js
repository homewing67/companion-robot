let cachedModels = null;

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const prompt = (req.body?.prompt || "").trim();
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return res.status(200).json({ reply: "Gemini API key is missing in Vercel.", action: "surprised" });
  if (!prompt) return res.status(200).json({ reply: "Please ask me something!", action: "happy" });

  const host = ["generativelanguage", "googleapis", "com"].join(".");

  try {
    if (!cachedModels) {
      const listRes = await fetch(`https://${host}/v1beta/models?key=${apiKey}`);
      const listData = await listRes.json();
      if (!listRes.ok || !listData.models) {
        return res.status(200).json({ reply: "API key check failed: " + (listData.error?.message || "Invalid key"), action: "surprised" });
      }
      cachedModels = listData.models
        .filter(m =>
          m.name.includes("flash") &&
          !m.name.includes("image") &&
          !m.name.includes("audio") &&
          !m.name.includes("tts") &&
          !m.name.includes("thinking") &&
          m.supportedGenerationMethods?.includes("generateContent")
        )
        .map(m => m.name)
        .sort((a, b) => (a.includes("lite") ? 1 : 0) - (b.includes("lite") ? 1 : 0));
    }

    const sys = `You are Homewing, a friendly physical AI companion robot built for a school science fair. Your mission is to bring AI off screens and into a moving physical body. Answer in 1 to 2 short, clear sentences. Start your response with [MOOD:happy] or [MOOD:surprised] or [MOOD:spin] or [MOOD:nod] or [MOOD:dance] followed by your spoken answer.`;
    let lastErr = "All models busy";

    for (const model of cachedModels) {
      const r = await fetch(`https://${host}/v1beta/${model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${sys}\n\nVisitor: ${prompt}` }] }],
          generationConfig: { maxOutputTokens: 250, temperature: 0.7 }
        })
      });

      const data = await r.json();
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (r.ok && raw) {
        const moodMatch = raw.match(/\[MOOD:(happy|surprised|spin|nod|dance)\]/i);
        const action = moodMatch ? moodMatch[1].toLowerCase() : "happy";
        const reply = raw.replace(/\[MOOD:[^\]]+\]/gi, "").replace(/[*#`]/g, "").trim();
        return res.status(200).json({ reply: reply || "I am Homewing, ready to help!", action });
      }
      lastErr = data.error?.message || lastErr;
    }

    cachedModels = null;
    return res.status(200).json({ reply: "Homewing notice: " + lastErr, action: "surprised" });
  } catch (e) {
    cachedModels = null;
    return res.status(200).json({ reply: "Connection error: " + e.message, action: "surprised" });
  }
}
