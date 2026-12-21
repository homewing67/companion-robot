export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const prompt = (req.body?.prompt || "").trim();
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return res.status(200).json({ reply: "Gemini API key missing in Vercel.", action: "surprised" });
  if (!prompt) return res.status(200).json({ reply: "Please ask me something!", action: "happy" });

  const sys = `You are Homewing, a friendly physical AI companion robot at a school science fair. Keep answers very short (1 to 2 sentences) so you speak immediately. Reply ONLY in JSON: {"reply":"your answer","action":"happy"|"surprised"|"spin"|"nod"|"dance"}`;
  const host = ["generativelanguage", "googleapis", "com"].join(".");

  const attempts = [
    { model: "gemini-2.5-flash", cfg: { responseMimeType: "application/json", maxOutputTokens: 200, thinkingConfig: { thinkingBudget: 0 } } },
    { model: "gemini-2.5-flash-lite", cfg: { responseMimeType: "application/json", maxOutputTokens: 200 } }
  ];

  for (const item of attempts) {
    try {
      const r = await fetch(`https://${host}/v1beta/models/${item.model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: `${sys}\n\nUser: ${prompt}` }] }],
          generationConfig: item.cfg
        })
      });
      const data = await r.json();
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (r.ok && raw) {
        const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
        if (parsed.reply) return res.status(200).json({ reply: String(parsed.reply), action: parsed.action || "happy" });
      }
    } catch (e) {}
  }

  return res.status(200).json({ reply: "I am Homewing! Please ask me once more.", action: "happy" });
}
