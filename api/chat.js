export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const prompt = (req.body?.prompt || "").trim();
  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) return res.status(200).json({ reply: "My Gemini API key is missing in Vercel.", action: "surprised" });
  if (!prompt) return res.status(200).json({ reply: "Please ask me something!", action: "happy" });

  const sys = `You are Homewing, a friendly physical AI companion robot built for a school science fair. Keep every answer short (1 to 2 clear sentences) so it speaks naturally out loud. Reply ONLY in valid JSON with two keys: {"reply":"your spoken answer","action":"happy"|"surprised"|"spin"|"nod"|"dance"}`;
  const host = ["generativelanguage", "googleapis", "com"].join(".");

  try {
    const r = await fetch(`https://${host}/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${sys}\n\nUser: ${prompt}` }] }],
        generationConfig: { responseMimeType: "application/json", maxOutputTokens: 300 }
      })
    });
    const data = await r.json();
    const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (r.ok && raw) {
      const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
      if (parsed.reply) {
        return res.status(200).json({ reply: String(parsed.reply), action: parsed.action || "happy" });
      }
    }
    const errReason = data.error?.message || "Busy right now";
    return res.status(200).json({ reply: "Homewing error: " + errReason, action: "surprised" });
  } catch (e) {
    return res.status(200).json({ reply: "Network error: " + e.message, action: "surprised" });
  }
}
