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
  Keep answers concise (1 to 2 short sentences) so you respond fast and sound natural out loud.
  Reply ONLY in valid JSON with two keys:
  "reply": "your spoken answer",
  "action": one of ["happy", "surprised", "spin", "nod", "dance"]`;

  const host = ["generativelanguage", "googleapis", "com"].join(".");
  const models = ["gemini-3.8-flash", "gemini-3.1-flash-lite", "gemini-2.5-flash"];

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
            maxOutputTokens: 800
          }
        })
      });

      const data = await response.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (response.ok && rawText) {
        const cleanJson = rawText.replace(/```json|```/g, "").trim();
        return res.status(200).json(JSON.parse(cleanJson));
      }
    } catch (err) {}
  }

  return res.status(200).json({
    reply: "I am Homewing, your AI companion! Please ask me that one more time.",
    action: "happy"
  });
}
