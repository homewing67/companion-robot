let fastModel = null;

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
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

  try {
    if (!fastModel) {
      const lr = await fetch("https://" + host + "/v1beta/models?key=" + apiKey);
      const ld = await lr.json();
      const list = (ld.models || [])
        .filter(function (m) {
          const n = m.name || "";
          const ok = (m.supportedGenerationMethods || []).indexOf("generateContent") !== -1;
          return ok && n.indexOf("flash") !== -1 && n.indexOf("image") === -1 && n.indexOf("audio") === -1 && n.indexOf("tts") === -1 && n.indexOf("thinking") === -1;
        })
        .map(function (m) { return m.name; });

      // Pick fastest lite or stable flash model first
      fastModel =
        list.find(function (n) { return n.indexOf("lite") !== -1 && n.indexOf("preview") === -1; }) ||
        list.find(function (n) { return n.indexOf("preview") === -1 && n.indexOf("exp") === -1; }) ||
        list[0];
    }

    if (!fastModel) {
      return res.status(200).json({ reply: "No active Flash model found on your API key.", action: "surprised" });
    }

    const r = await fetch("https://" + host + "/v1beta/" + fastModel + ":generateContent?key=" + apiKey, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: sys + "\n\nQuestion: " + prompt }] }],
        generationConfig: { maxOutputTokens: 800, temperature: 0.5 }
      })
    });

    const data = await r.json();
    const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const raw = Array.isArray(parts) ? parts.map(function (p) { return p.text || ""; }).join(" ").trim() : "";

    if (r.ok && raw) {
      const moodMatch = raw.match(/\[MOOD:(happy|surprised|spin|nod|dance)\]/i);
      const action = moodMatch ? moodMatch[1].toLowerCase() : "happy";
      const reply = cleanForSpeech(raw);
      return res.status(200).json({ reply: reply || "I am Homewing!", action: action });
    }

    const err = (data.error && data.error.message) || "Model busy";
    fastModel = null;
    return res.status(200).json({ reply: "Homewing notice: " + err, action: "surprised" });
  } catch (e) {
    fastModel = null;
    return res.status(200).json({ reply: "Network error: " + e.message, action: "surprised" });
  }
}
