export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Only POST requests are allowed." });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(200).json({
      reply: "API key is missing from Vercel.",
      action: "surprised"
    });
  }

  const prompt = req.body?.prompt;
  if (typeof prompt !== "string" || !prompt.trim()) {
    return res.status(200).json({
      reply: "Please ask me a question!",
      action: "happy"
    });
  }

  const systemInstruction = `
You are Homewing, a friendly physical AI companion robot made for a school science fair.

Your priorities:
- Give accurate, clear answers in 1 to 2 short spoken sentences.
- Use simple, natural spoken words. Never use math symbols like $, ^, *, or /.
- Answer the actual question directly without unnecessary introductions.
- If you are unsure, be honest.

Return valid JSON only:
{
  "reply": "Your spoken response",
  "action": "happy"
}

Allowed actions: happy, surprised, spin, nod, dance
`;

  const models = ["gemini-2.5-flash-lite", "gemini-2.5-flash"];
  const allowedActions = ["happy", "surprised", "spin", "nod", "dance"];
  let lastStatus = 500;
  let lastMessage = "Server busy";

  for (const model of models) {
    const controller = new AbortController();
    // 4.5s per model so both attempts fit inside Vercel's 10s limit
    const timeout = setTimeout(() => controller.abort(), 4500);

    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          signal: controller.signal,
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemInstruction }]
            },
            contents: [
              {
                role: "user",
                parts: [{ text: prompt.trim() }]
              }
            ],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.4,
              maxOutputTokens: 350
            }
          })
        }
      );

      const data = await response.json().catch(() => ({}));
      clearTimeout(timeout);

      if (!response.ok) {
        lastStatus = response.status;
        lastMessage = data.error?.message || `HTTP ${response.status}`;
        continue;
      }

      const rawOutput = data.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("")
        .trim();

      if (!rawOutput) continue;

      // Clean markdown code fences if Gemini includes them
      const cleaned = rawOutput
        .replace(/^```json\s*/i, "")
        .replace(/```\s*$/i, "")
        .trim();

      const parsed = JSON.parse(cleaned);
      if (typeof parsed.reply === "string" && parsed.reply.trim()) {
        return res.status(200).json({
          reply: parsed.reply.trim(),
          action: allowedActions.includes(parsed.action) ? parsed.action : "happy"
        });
      }
    } catch (error) {
      clearTimeout(timeout);
      lastMessage = error.name === "AbortError" ? "Timeout" : error.message;
    }
  }

  if (lastStatus === 429 || /quota|rate|limit/i.test(lastMessage)) {
    return res.status(200).json({
      reply: "My brain needs a quick breather! Please wait 30 seconds and ask again.",
      action: "surprised"
    });
  }

  return res.status(200).json({
    reply: `Connection issue: ${lastMessage}`,
    action: "surprised"
  });
}
