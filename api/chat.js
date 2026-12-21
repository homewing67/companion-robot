export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { prompt } = req.body;
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    return res.status(500).json({ reply: "API key missing.", action: "surprised" });
  }

  const systemInstruction = `You are a friendly physical companion robot at a school science fair.
  Keep answers very short (1 sentence) so you speak immediately.
  Reply in valid JSON with two keys:
  "reply": "your spoken answer",
  "action": one of ["happy", "surprised", "spin", "nod", "dance"]`;

  const models = ["gemini-2.5-flash", "gemini-3.8-flash", "gemini-2.5-flash-lite"];
  const host = ["generativelanguage", "googleapis", "com"].join(".");
  let lastError = "";

  for (const model of models) {
    try {
      const endpoint = `https://${host}/v1beta/models/${model}:generateContent?key=${apiKey}`;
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
      lastError = data.error?.message || "Busy";
    } catch (err) {
      lastError = err.message;
    }
  }

  return res.status(200).json({
    reply: "Error: " + lastError,
    action: "surprised"
  });
}
