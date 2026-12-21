let bestModel = null;

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const prompt = (req.body && req.body.prompt ? String(req.body.prompt) : "").trim();
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    return res.status(200).json({ reply: "API key missing in Vercel.", action: "surprised" });
  }
  if (!prompt) {
    return res.status(200).json({ reply: "Please ask me something!", action: "happy" });
  }

  const host = ["generativelanguage", "googleapis", "com"].join(".");

  try {
    if (!bestModel) {
      const listRes = await fetch("https://" + host + "/v1beta/models?key=" + apiKey);
      const listData = await listRes.json();
      const models = Array.isArray(listData.models) ? listData.models : [];

      const valid = models
        .filter(function (m) {
          const n = m.name || "";
          const methods = m.supportedGenerationMethods || [];
          return (
            n.indexOf("flash") !== -1 &&
            n.indexOf("image") === -1 &&
            n.indexOf("audio") === -1 &&
            n.indexOf("tts") === -1 &&
            n.indexOf("thinking") === -1 &&
            methods.indexOf("generateContent") !== -1
          );
        })
        .map(function (m) { return m.name; });

      bestModel =
        valid.find(function (n) { return n.indexOf("preview") === -1 && n.indexOf("exp") === -1 && n.indexOf("lite") === -1; }) ||
        valid.find(function (n) { return n.indexOf("preview") === -1 && n.indexOf("exp") === -1; }) ||
        valid[0];

      if (!bestModel) {
        return res.status(200).json({ reply: "No active Flash model found on your API key.", action: "surprised" });
      }
    }

    const sys = "You are Homewing, a friendly physical AI companion robot built for a school science fair. Answer clearly in 1 to 2 complete sentences. Start your reply with [MOOD:happy] or [MOOD:surprised] or [MOOD:spin] or [MOOD:nod] or [MOOD:dance] followed by your full spoken answer.";

    const r = await fetch("https://" + host + "/v1beta/" + bestModel + ":generateContent?key=" + apiKey, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: sys + "\n\nQuestion: " + prompt }] }],
        generationConfig: { maxOutputTokens: 1500, temperature: 0.6 }
      })
    });

    const data = await r.json();
    const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const raw = Array.isArray(parts)
      ? parts.map(function (p) { return p.text || ""; }).join(" ")
      : "";

    if (r.ok && raw.trim()) {
      const moodMatch = raw.match(/\[MOOD:(happy|surprised|spin|nod|dance)\]/i);
      const action = moodMatch ? moodMatch[1].toLowerCase() : "happy";
      const reply = raw.replace(/\[MOOD:[^\]]+\]/gi, "").replace(/[*#`]/g, "").trim();
      return res.status(200).json({ reply: reply || "I am Homewing, your AI companion!", action: action });
    }

    bestModel = null;
    return res.status(200).json({ reply: "Please ask me that once more!", action: "happy" });
  } catch (e) {
    bestModel = null;
    return res.status(200).json({ reply: "Connection hiccup, please try again.", action: "surprised" });
  }
}
