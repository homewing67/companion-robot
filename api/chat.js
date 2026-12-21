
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
        error: "GEMINI_API_KEY is missing"
      });
    }

    const prompt = req.body?.prompt;

    if (!prompt || typeof prompt !== "string") {
      return res.status(400).json({
        error: "Please provide a valid prompt"
      });
    }

    const systemInstruction = `
You are Homewing, a friendly AI companion robot
created for a school science fair.

Be friendly, helpful, cheerful and concise.
Use simple language.
Keep responses suitable for a school audience.

You must return valid JSON in this format:

{
  "reply": "Your spoken response",
  "action": "happy"
}

Allowed actions:
happy
surprised
spin
nod
dance

Choose an action that matches your response.
Use happy for normal conversations.

Do not include Markdown or code fences.
The reply must be suitable for text-to-speech.
`;

    const models = [
      "gemini-2.5-flash-lite",
      "gemini-2.5-flash",
      "gemini-3-flash-preview"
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
                parts: [
                  { text: systemInstruction }
                ]
              },
              contents: [
                {
                  role: "user",
                  parts: [
                    { text: prompt }
                  ]
                }
              ],
              generationConfig: {
                responseMimeType: "application/json",
                temperature: 0.7
              }
            })
          }
        );

        if (!response.ok) {
          const errorText = await response.text();

          throw new Error(
            model + ": " + response.status + " " + errorText
          );
        }

        const data = await response.json();

        const output =
          data.candidates?.[0]?.content?.parts
            ?.map(part => part.text || "")
            .join("")
            .trim();

        if (!output) {
          throw new Error("Empty Gemini response");
        }

        result = JSON.parse(output);
        break;

      } catch (error) {
        lastError = error;
        console.error("Gemini model failed:", error.message);
      }
    }

    if (!result) {
      throw lastError || new Error("All Gemini models failed");
    }

    const allowedActions = [
      "happy",
      "surprised",
      "spin",
      "nod",
      "dance"
    ];

    const reply =
      typeof result.reply === "string" && result.reply.trim()
        ? result.reply.trim()
        : "Hello! How can I help you?";

    const action = allowedActions.includes(result.action)
      ? result.action
      : "happy";

    return res.status(200).json({
      reply,
      action
    });

  } catch (error) {
    console.error("Homewing API error:", error);

    return res.status(500).json({
      error: "AI service unavailable",
      reply: "Sorry, I cannot connect right now.",
      action: "happy"
    });
  }
}
