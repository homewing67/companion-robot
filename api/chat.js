export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { prompt } = req.body;
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    return res.status(500).json({ reply: "API key missing.", action: "surprised" });
  }

  const host = ["generativelanguage", "googleapis", "com"].join(".");

  try {
    // 1. Ask Google which Flash models are active on this API key
    const listRes = await fetch(`https://${host}/v1beta/models?key=${apiKey}`);
    const listData = await listRes.json();

    if (!listRes.ok || !listData.models) {
      return res.status(200).json({
        reply: "Key check failed: " + (listData.error?.message || "Invalid key"),
        action: "surprised"
      });
    }

    const flashModels = listData.models
      .filter(m => m.name.includes("flash") && m.supportedGenerationMethods?.includes("generateContent"))
      .map(m => m.name);

    const systemInstruction = `You are a friendly physical companion robot at a school science fair.
    Keep answers very short (1 sentence) so you speak immediately.
    Reply in valid JSON with two keys:
    "reply": "your spoken answer",
    "action": one of ["happy", "surprised", "spin", "nod", "dance"]`;

    let lastError = "No flash model responded";

    // 2. Try the available Flash models until one succeeds
    for (const modelName of flashModels) {
      const endpoint = `https://${host}/v1beta/${modelName}:generateContent?key=${apiKey}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemInstruction}\n\nQuestion: ${prompt}` }] }],
          generationConfig: { responseMimeType: "application/json" }
        })
      });

      const data = await response.json();
      if (response.ok && data.candidates?.[0]?.content?.parts?.[0]?.text) {
        return res.status(200).json(JSON.parse(data.candidates[0].content.parts[0].text));
      }
      lastError = `${modelName}: ${data.error?.message || "Busy"}`;
    }

    return res.status(200).json({
      reply: "Debug: " + lastError,
      action: "surprised"
    });
  } catch (err) {
    return res.status(200).json({
      reply: "Server error: " + err.message,
      action: "surprised"
    });
  }
}
