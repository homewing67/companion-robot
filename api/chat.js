export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const prompt = (req.body?.prompt || "").trim();
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();

  if (!apiKey) {
    return res.status(200).json({ reply: "My Gemini API key is missing in Vercel.", action: "surprised" });
  }
  if (!prompt) {
    return res.status(200).json({ reply: "I didn't catch that. Please ask again!", action: "happy" });
  }

  const systemInstruction = `You are Homewing, a friendly physical AI companion robot built for a school science fair.
Your mission is to bring AI off screens and into a moving physical body.
Keep every answer short (1 to 2 clear sentences) so it speaks naturally out loud.
Return ONLY raw JSON with two keys: {"reply": "spoken answer", "action": "happy"|"surprised"|"spin"|"nod"|"dance"}`;

  const host = ["generativelanguage", "googleapis", "com"].join(".");

  // Fastest low-latency models first, with thinking disabled on 2.5-flash for instant replies
  const attempts = [
    { model: "gemini-2.5-flash-lite", config: { responseMimeType: "application/json", maxOutputTokens: 250 } },
    { model: "gemini-2.5-flash", config: { responseMimeType: "application/json", maxOutputTokens: 250, thinkingConfig: { thinkingBudget: 0 } } },
    { model: "gemini-3.5-flash-lite", config: { responseMimeType: "application/json", maxOutputTokens: 250 } }
  ];

  for (const item of attempts) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7500);

    try {
      const endpoint = `https://${host}/v1beta/models/${item.model}:generateContent?key=${apiKey}`;
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${systemInstruction}\n\nUser: ${prompt}` }] }],
          generationConfig: item.config
        })
      });

      clearTimeout(timer);
      const data = await response.json();
      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;

      if (response.ok && rawText) {
        const cleanJson = rawText.replace(/```json|```/g, "").trim();
        const parsed = JSON.parse(cleanJson);
        if (parsed.reply) {
          return res.status(200).json({
            reply: String(parsed.reply),
            action: parsed.action || "happy"
          });
        }
      }
    } catch (err) {
      clearTimeout(timer);
    }
  }

  return res.status(200).json({
    reply: "I am Homewing! The network took too long—please ask me that once more.",
    action: "happy"
  });
}
