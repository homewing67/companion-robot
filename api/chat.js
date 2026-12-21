
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Only POST requests are allowed."
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY is missing from Vercel."
    });
  }

  const prompt = req.body?.prompt;

  if (typeof prompt !== "string" || !prompt.trim()) {
    return res.status(400).json({
      error: "Please provide a message."
    });
  }

  const models = [
    "gemini-3.8-flash",
    "gemini-3.5-flash-lite"
  ];

  const allowedActions = [
    "happy",
    "surprised",
    "spin",
    "nod",
    "dance"
  ];

  const systemInstruction = `
You are Homewing, a friendly AI companion robot
made for a school science fair.

Be cheerful, friendly, helpful and concise.
Use simple language.

Return JSON only:
{
  "reply": "Your spoken response",
  "action": "happy"
}

Allowed actions:
happy, surprised, spin, nod, dance

Use happy for normal conversation.
Make replies suitable for speaking aloud.
`;

  const errors = [];
  let quotaError = false;

  for (const model of models) {
    try {
      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify({
            systemInstruction: {
              parts: [{ text: systemInstruction }]
            },
            contents: [{
              role: "user",
              parts: [{ text: prompt.trim() }]
            }],
            generationConfig: {
              responseMimeType: "application/json",
              temperature: 0.7,
              maxOutputTokens: 300
            }
          })
        }
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message =
          data.error?.message || "Gemini request failed";

        errors.push(model + ": " + response.status + " " + message);

        if (
          response.status === 429 ||
          data.error?.status === "RESOURCE_EXHAUSTED"
        ) {
          quotaError = true;
        }

        console.error(model, response.status, message);
        continue;
      }

      const output = data.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

      if (!output) {
        errors.push(model + ": Empty response");
        continue;
      }

      const result = JSON.parse(output);

      if (typeof result.reply !== "string" || !result.reply.trim()) {
        errors.push(model + ": Invalid reply");
        continue;
      }

      return res.status(200).json({
        reply: result.reply,
        action: allowedActions.includes(result.action)
          ? result.action
          : "happy"
      });

    } catch (error) {
      errors.push(model + ": " + error.message);
      console.error("Homewing model error:", error);
    }
  }

  console.error("All Gemini models failed:", errors);

  if (quotaError) {
    return res.status(429).json({
      error: "Gemini quota exceeded. Please check your API usage and rate limits.",
      details: errors
    });
  }

  return res.status(502).json({
    error: "Gemini could not generate a response.",
    details: errors
  });
}
