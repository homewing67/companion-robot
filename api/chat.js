export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const prompt = (req.body && req.body.prompt ? String(req.body.prompt) : "").trim();
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    return res.status(200).json({ reply: "API key is missing in Vercel.", action: "surprised" });
  }
  if (!prompt) {
    return res.status(200).json({ reply: "Please ask me a question!", action: "happy" });
  }

  const sys = "You are Homewing, a friendly physical AI companion robot at a school science fair. Answer in 1 to 2 short spoken sentences. NEVER use dollar signs, carets, asterisks, slashes, or math symbols. Write all formulas in plain spoken English words like a squared plus b squared equals c squared. Start your reply with [MOOD:happy] or [MOOD:surprised] or [MOOD:spin] or [MOOD:nod] or [MOOD:dance] followed by your answer.";

  function cleanSpeech(str) {
    return str
      .replace(/\[MOOD:[^\]]+\]/gi, "")
      .replace(/\$/g, "")
      .replace(/\^2/g, " squared")
      .replace(/\^3/g, " cubed")
      .replace(/\^/g, " to the power of ")
      .replace(/\+/g, " plus ")
      .replace(/=/g, " equals ")
      .replace(/[*#_`\\{}|<>]/g, "")
      .replace(/\s+/g, " ")
      .trim();
  }

  const host = ["generativelanguage", "googleapis", "com"].join(".");
  const models = ["gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-3-flash-preview"];
  let lastReason = "Server busy";

  for (let i = 0; i < models.length; i++) {
    try {
      const r = await fetch("https://" + host + "/v1beta/models/" + models[i] + ":generateContent?key=" + apiKey, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: sys + "\n\nVisitor: " + prompt }] }],
          generationConfig: { maxOutputTokens: 300, temperature: 0.5 }
        })
      });
      const data = await r.json();
      const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      const raw = Array.isArray(parts) ? parts.map(function (p) { return p.text || ""; }).join(" ").trim() : "";

      if (r.ok && raw) {
        const m = raw.match(/\[MOOD:(happy|surprised|spin|nod|dance)\]/i);
        return res.status(200).json({
          reply: cleanSpeech(raw) || "I am Homewing!",
          action: m ? m[1].toLowerCase() : "happy"
        });
      }
      lastReason = (data.error && data.error.message) || ("HTTP " + r.status);
    } catch (e) {
      lastReason = e.message;
    }
  }

  return res.status(200).json({ reply: "Error: " + lastReason, action: "surprised" });
}
