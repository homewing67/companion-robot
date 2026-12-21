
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

  const model = "gemini-3.8-flash";

  const systemInstruction = `
You are Homewing, a friendly AI companion robot
made for a school science fair.

Your priorities:
- Give accurate and precise answers.
- Respond in simple, natural language.
- Be friendly and helpful.
- Keep spoken answers short and clear.
- Answer the actual question directly.
- Avoid unnecessary introductions and repetition.
- If you are unsure, be honest.

Return valid JSON only:
{
  "reply": "Your spoken response",
  "action": "happy"
}

Allowed actions:
happy, surprised, spin, nod, dance

Use happy for normal conversation.
Use other actions only when appropriate.
Make every reply suitable for speaking aloud.
`;

  const controller = new AbortController();

  const timeout = setTimeout(() => {
    controller.abort();
  }, 5500);

  let response;
  let data;

  try {
    response = await fetch(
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
            temperature: 0.4,
            maxOutputTokens: 180
          }
        })
      }
    );

    data = await response.json().catch(() => ({}));

  } catch (error) {
    if (controller.signal.aborted) {
      return res.status(504).json({
        error: "Homewing took too long to respond. Please try again."
      });
    }

    console.error("HOMEWING CONNECTION ERROR:", error);

    return res.status(502).json({
      error: "Could not connect to Gemini. Please try again."
    });

  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    console.error("GEMINI ERROR:", response.status, data.error);

    if (response.status === 429) {
      return res.status(429).json({
        error: "Gemini usage limit reached. Please try again later."
      });
    }

    return res.status(502).json({
      error: "Gemini could not answer. Please try again."
    });
  }

  try {
    const output = data.candidates?.[0]?.content?.parts
      ?.map(part => part.text || "")
      .join("")
      .trim();

    if (!output) {
      throw new Error("Gemini returned an empty response.");
    }

    const result = JSON.parse(output);

    if (
      typeof result.reply !== "string" ||
      !result.reply.trim()
    ) {
      throw new Error("Invalid Gemini response.");
    }

    const allowedActions = [
      "happy",
      "surprised",
      "spin",
      "nod",
      "dance"
    ];

    return res.status(200).json({
      reply: result.reply.trim(),
      action: allowedActions.includes(result.action)
        ? result.action
        : "happy"
    });

  } catch (error) {
    console.error("HOMEWING RESPONSE ERROR:", error);

    return res.status(502).json({
      error: "Homewing received an invalid response. Please try again."
    });
  }
}
