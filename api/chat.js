
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Only POST requests are allowed."
    });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      throw new Error(
        "GEMINI_API_KEY is missing from Vercel environment variables."
      );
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

    const systemInstruction = `
You are Homewing, a friendly AI companion robot
made for a school science fair.

Be cheerful, friendly, helpful and concise.
Use simple language.

Return JSON only in this format:
{
  "reply": "Your spoken response",
  "action": "happy"
}

Allowed actions:
happy, surprised, spin, nod, dance

Use happy for normal conversation.
Make replies suitable for speaking aloud.
`;

    let result = null;
    let errors = [];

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
                parts: [
                  { text: systemInstruction }
                ]
              },
              contents: [
                {
                  role: "user",
                  parts: [
                    { text: prompt.trim() }
                  ]
                }
              ],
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
            `${response.status}: ${
              data.error?.message || "Gemini request failed"
            }`
          );
        }

        const output = data.candidates?.[0]?.content?.parts
          ?.map(part => part.text || "")
          .join("")
          .trim();

        if (!output) {
          throw new Error("Gemini returned an empty response.");
        }

        result = JSON.parse(output);
        break;

      } catch (error) {
        errors.push(`${model}: ${error.message}`);
        console.error(error.message);
      }
    }

    if (!result) {
      throw new Error(errors.join(" | "));
    }

    const allowedActions = [
      "happy",
      "surprised",
      "spin",
      "nod",
      "dance"
    ];

    return res.status(200).json({
      reply: result.reply || "Hello! How can I help you?",
      action: allowedActions.includes(result.action)
        ? result.action
        : "happy"
    });

  } catch (error) {
    console.error("HOMEWING ERROR:", error);

    return res.status(500).json({
      error: error.message || "Unknown Gemini API error."
    });
  }
}
