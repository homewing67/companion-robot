export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { prompt } = req.body;
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    return res.status(500).json({ reply: "API key missing.", action: "surprised" });
  }

  const systemInstruction = `Your name is Homewing, the AI companion. You are a friendly physical robot built for a school science fair.
  Your mission is to bring AI off mobile screens and into a physical, moving companion.
  Always keep your answers concise (1 to 2 short sentences) so you respond fast and sound natural out loud.
  Reply ONLY in valid JSON with two keys:
  "reply": "your spoken answer",
  "action": one of ["happy", "surprised", "spin", "nod", "dance"]`;

  const host = ["generativelanguage", "googleapis", "com"].join(".");
  const models = ["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-3.8-flash"];

  for (const model of models) {
    try {
      const endpoint = `https://${host}/v1beta/models/${model}:generateContent?key=${apiKey}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemInstruction}\n\nVisitor asked: ${prompt}` }] }],
          generationConfig: {
            responseMimeType: "application/json",
            maxOutputTokens: 120
          }
        })
      });

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (response.ok && text) {
        return res.status(200).json(JSON.parse(text));
      }
    } catch (err) {}
  }

  return res.status(200).json({
    reply: "I am Homewing, your AI companion! Could you repeat that one more time?",
    action: "happy"
  });
}
