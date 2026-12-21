export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const prompt = (req.body && req.body.prompt ? String(req.body.prompt) : "").trim();
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    return res.status(200).json({ reply: "API key is missing in Vercel.", action: "surprised" });
  }
  if (!prompt) {
    return res.status(200).json({ reply: "Please ask me something!", action: "happy" });
  }

  const host = ["generativelanguage", "googleapis", "com"].join(".");
  const sys = "You are Homewing, a friendly physical AI companion robot at a school science fair. Answer in 1 to 2 short spoken sentences. NEVER use dollar signs ($), carets (^), asterisks (*), or math symbols; write math in plain words (like 'a squared plus b squared equals c squared'). Start with [MOOD:happy] or [MOOD:surprised] or [MOOD:spin] or [MOOD:nod] or [MOOD:dance] followed by your answer.";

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

  const targets = [
    { model: "gemini-2.5-flash-lite", cfg: { maxOutputTokens: 200, temperature: 0.5 } },
    { model: "gemini-2.5-flash", cfg: { maxOutputTokens: 200, temperature: 0.5, thinkingConfig: { thinkingBudget: 0 } } }
  ];

  for (let i = 0; i < targets.length; i++) {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 4500);

    try {
      const r = await fetch("https://" + host + "/v1beta/models/" + targets[i].model + ":generateContent?key=" + apiKey, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: sys + "\n\nQuestion: " + prompt }] }],
          generationConfig: targets[i].cfg
        })
      });
      clearTimeout(timer);

      const data = await r.json();
      const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
      const raw = Array.isArray(parts) ? parts.map(function (p) { return p.text || ""; }).join(" ").trim() : "";

      if (r.ok && raw) {
        const moodMatch = raw.match(/\[MOOD:(happy|surprised|spin|nod|dance)\]/i);
        const action = moodMatch ? moodMatch[1].toLowerCase() : "happy";
        const reply = cleanForSpeech(raw);
        return res.status(200).json({ reply: reply || "I am Homewing!", action: action });
      }
    } catch (e) {
      clearTimeout(timer);
    }
  }

  return res.status(200).json({ reply: "I am Homewing! Please ask me once more.", action: "happy" });
}
