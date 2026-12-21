export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const { prompt } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      reply: "My Gemini API key is missing in Vercel settings!",
      action: "surprised"
    });
  }

  const systemInstruction = `You are a friendly, smart physical companion robot at a school science fair.
  Your motto is bringing AI off the screen and into the physical world.
  Keep answers concise (1 to 2 short sentences) so they sound natural when spoken out loud.
  Always reply in valid JSON format with exactly two keys:
  "reply": "your spoken response",
  "action": one of ["happy", "surprised", "spin", "nod", "dance"]`;

  try {
    const host = ["generativelanguage", "googleapis", "com"].join(".");
    const path = "/v1beta/models/gemini-2.5-flash:generateContent?key=";
    const endpoint = "https://" + host + path + apiKey;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${systemInstruction}\n\nVisitor asked: ${prompt}` }] }],
        generationConfig: { responseMimeType: "application/json" }
      })
    });

    const data = await response.json();
    const rawText = data.candidates[0].content.parts[0].text;
    res.status(200).json(JSON.parse(rawText));
  } catch (error) {
    res.status(500).json({
      reply: "Oops, I had a tiny connection hiccup. Please ask me again!",
      action: "surprised"
    });
  }
}
