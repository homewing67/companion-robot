let workingModel = null;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const prompt = (req.body && req.body.prompt ? String(req.body.prompt) : "").trim();
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    return res.status(200).json({ reply: "API key is missing in Vercel settings.", action: "surprised" });
  }
  if (!prompt) {
    return res.status(200).json({ reply: "Please ask me something!", action: "happy" });
  }

  const host = ["generativelanguage", "googleapis", "com"].join(".");
  const sys = "You are Homewing, a friendly physical AI companion robot built for a school science fair. Answer clearly in 1 to 2 complete sentences. CRITICAL RULE: Your answer is read aloud by a voice synthesizer, so NEVER use dollar signs ($), carets (^), asterisks (*), slashes, or LaTeX math symbols. Write all math in plain spoken words (for example, write 'a squared plus b squared equals c squared' instead of '$a^2 + b^2 = c^2$'). Start with [MOOD:happy] or [MOOD:surprised] or [MOOD:spin] or [MOOD:nod] or [MOOD:dance] followed by your spoken answer.";

  function cleanForSpeech(text) {
    return text
      .replace(/\[MOOD:[^\]]+\]/gi, "")
      .replace(/\$/g, "")
      .replace(/\^2/g, " squared")
      .replace(/\^3/g, " cubed")
      .replace(/\^/g, " to the power of ")
      .replace(/[*#_`\\{}]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  async function askGemini(modelName) {
    const r = await fetch("https://" + host + "/v1beta/" + modelName + ":generateContent?key=" + apiKey, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: sys + "\n\nQuestion: " + prompt }] }],
        generationConfig: { maxOutputTokens: 1500, temperature: 0.6 }
      })
    });
    const data = await r.json();
    const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const raw = Array.isArray(parts) ? parts.map(function (p) { return p.text || ""; }).join(" ").trim() : "";

    if (r.ok && raw) {
      const moodMatch = raw.match(/\[MOOD:(happy|surprised|spin|nod|dance)\]/i);
      const action = moodMatch ? moodMatch[1].toLowerCase() : "happy";
      const reply = cleanForSpeech(raw);
      return { ok: true, reply: reply || "I am Homewing!", action: action };
    }
    return { ok: false, error: (data.error && data.error.message) || "HTTP " + r.status };
  }

  try {
    if (workingModel) {
      const fast = await askGemini(workingModel);
      if (fast.ok) {
        return res.status(200).json({ reply: fast.reply, action: fast.action });
      }
      workingModel = null;
    }

    const listRes = await fetch("https://" + host + "/v1beta/models?key=" + apiKey);
    const listData = await listRes.json();
    const models = Array.isArray(listData.models) ? listData.models : [];

    const candidates = models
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

    let lastError = "No Flash models found";
    for (let i = 0; i < candidates.length; i++) {
      const result = await askGemini(candidates[i]);
      if (result.ok) {
        workingModel = candidates[i];
        return res.status(200).json({ reply: result.reply, action: result.action });
      }
      lastError = candidates[i] + ": " + result.error;
    }

    return res.status(200).json({ reply: "API Error: " + lastError, action: "surprised" });
  } catch (e) {
    workingModel = null;
    return res.status(200).json({ reply: "Server error: " + e.message, action: "surprised" });
  }
}
