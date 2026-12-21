
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "Missing GEMINI_API_KEY in Vercel environment variables."
      });
    }

    const prompt = req.body?.prompt;

    if (typeof prompt !== "string" || !prompt.trim()) {
      return res.status(400).json({
        error: "Please provide a valid prompt."
      });
    }

    const systemInstruction = `
You are Homewing, a friendly AI companion robot
created for a school science fair.

Be friendly, helpful, cheerful and concise.
Use simple language suitable for a school audience.

Return valid JSON only:
{
  "reply": "Your spoken response",
  "action": "happy"
}

Allowed actions: happy, surprised, spin, nod, dance.
Use happy for normal conversations.
Do not include Markdown or code fences.
Make the reply suitable for text-to-speech.
`;

    // Current replacement models for the retired Gemini 2.5 models.
    const models = [
      "gemini-3.8-flash",
      "gemini-3.5-flash"
    ];

    let result = null;
    let lastError = null;

    for (const model of models) {
      try {
        const response = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json"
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

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            `${model}: ${response.status} - ${
              data.error?.message || "Gemini request failed"
            }`
          );
        }

        const output = data.candidates?.[0]?.content?.parts
          ?.map(part => part.text || "")
          .join("")
          .trim();

        if (!output) {
          throw new Error(`${model}: Gemini returned an empty response.`);
        }

        result = JSON.parse(output);
        break;

      } catch (error) {
        lastError = error;
        console.error("Gemini model error:", error.message);
      }
    }

    if (!result) {
      throw lastError || new Error("All Gemini models failed.");
    }

    const allowedActions = [
      "happy",
      "surprised",
      "spin",
      "nod",
      "dance"
    ];

    return res.status(200).json({
      reply:
        typeof result.reply === "string" && result.reply.trim()
          ? result.reply.trim()
          : "Hello! How can I help you?",
      action: allowedActions.includes(result.action)
        ? result.action
        : "happy"
    });

  } catch (error) {
    console.error("Homewing API error:", error);

    return res.status(500).json({
      error: error.message || "Unknown AI service error."
    });
  }
}
