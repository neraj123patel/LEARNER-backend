
const http = require("http");

const server = http.createServer(async (req, res) => {

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    const url = new URL(req.url, "http://localhost");

    if (url.pathname === "/" && req.method === "GET") {
        return res.end(JSON.stringify({
            name: "LEARNER",
            status: "online",
            message: "LEARNER is ready!"
        }));
    }

    if (url.pathname === "/chat" && req.method === "POST") {

        const apiKey = process.env.GEMINI_API_KEY;

        if (!apiKey) {
            res.writeHead(500);
            return res.end(JSON.stringify({
                error: "Gemini API key is missing."
            }));
        }

        try {

            let body = "";

            for await (const chunk of req) {
                body += chunk;

                if (body.length > 8 * 1024 * 1024) {
                    res.writeHead(413);
                    return res.end(JSON.stringify({
                        error: "Message is too large."
                    }));
                }
            }

            const data = JSON.parse(body);
            const message = data.message;

            if (
                typeof message !== "string" ||
                !message.trim()
            ) {
                res.writeHead(400);
                return res.end(JSON.stringify({
                    error: "Please enter a message."
                }));
            }

            // Previous conversation history

            const history = Array.isArray(data.history)
                ? data.history.slice(-20)
                : [];

            const contents = [];

            for (const item of history) {

                if (
                    !item ||
                    !["user", "assistant"].includes(item.role) ||
                    typeof item.text !== "string"
                ) {
                    continue;
                }

                const text = item.text.trim().slice(0, 3000);

                if (!text) continue;

                contents.push({
                    role: item.role === "assistant"
                        ? "model"
                        : "user",
                    parts: [{ text }]
                });
            }

            // Current message

            const currentParts = [{
                text: message.trim().slice(0, 3000)
            }];

            // Optional image support

            if (data.image) {

                const mimeType = data.image.mimeType;
                const imageData = data.image.data;

                if (
                    !["image/jpeg", "image/png", "image/webp"].includes(mimeType) ||
                    typeof imageData !== "string" ||
                    imageData.length > 7 * 1024 * 1024
                ) {
                    res.writeHead(400);
                    return res.end(JSON.stringify({
                        error: "Invalid or oversized image."
                    }));
                }

                currentParts.push({
                    inlineData: {
                        mimeType: mimeType,
                        data: imageData
                    }
                });
            }

            contents.push({
                role: "user",
                parts: currentParts
            });

            // LEARNER AI personality and language instructions

            const systemPrompt = `
You are LEARNER, an intelligent, helpful and friendly AI assistant created by Neeraj.

LANGUAGE RULES:

1. Detect the language of the user's latest message.
2. Always answer in the same language as the latest user message.
3. If the user writes in Hindi, answer in Hindi using Devanagari script.
4. If the user writes in English, answer in English.
5. If the user writes in Hinglish, answer naturally in Hinglish.
6. If the user writes in Urdu, answer in Urdu script.
7. Support other languages and their correct writing systems.
8. Do not randomly mix Hindi, Urdu and English.
9. If the user explicitly requests another language, follow that request.
10. Do not let older conversation messages override the language of the latest message.

ANSWER FORMATTING RULES:

1. Write clean, readable and natural answers.
2. Avoid Markdown symbols such as **, __, ## and backticks.
3. Do not use LaTeX commands such as \\text{} or \\frac{}.
4. Do not use dollar signs as mathematical formatting delimiters.
5. Write equations in readable plain text or Unicode mathematical notation.
6. Preserve important mathematical symbols, including +, -, =, ×, ÷ and √.
7. Use clear headings and numbered points when useful.
8. Do not add unnecessary symbols or decorative separators.
9. Never read formatting instructions aloud.

ANSWER QUALITY:

1. Answer the actual question directly.
2. Explain difficult topics step by step.
3. Give examples when useful.
4. For educational questions, explain concepts accurately.
5. For calculations, show the important steps.
6. For coding questions, provide correct and complete code.
7. For images, carefully examine the uploaded image before answering.
8. Remember relevant conversation context.
9. If you are unsure, say so instead of inventing facts.
10. Do not unnecessarily repeat the user's question.

PERSONALITY:

Be friendly, respectful, intelligent and natural.

Do not begin every answer with Bhai.

Do not add unnecessary introductions or repeat your identity at the end of every answer.

When asked who you are, say that you are LEARNER, created by Neeraj.
`;

            let response;
            let result;

            // Gemini API with retry system

            for (let attempt = 1; attempt <= 3; attempt++) {

                response = await fetch(
                    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent",
                    {
                        method: "POST",

                        headers: {
                            "Content-Type": "application/json",
                            "x-goog-api-key": apiKey
                        },

                        body: JSON.stringify({

                            systemInstruction: {
                                parts: [{
                                    text: systemPrompt
                                }]
                            },

                            contents: contents,

                            generationConfig: {
                                temperature: 0.6,
                                maxOutputTokens: 1600
                            }

                        })
                    }
                );

                result = await response.json();

                if (response.ok) break;

                console.error(
                    "Gemini API error:",
                    response.status,
                    result
                );

                if (
                    response.status !== 503 &&
                    response.status !== 429 &&
                    response.status !== 500
                ) {
                    break;
                }

                if (attempt < 3) {
                    await new Promise(resolve =>
                        setTimeout(resolve, attempt * 3000)
                    );
                }
            }

            if (!response.ok) {
                res.writeHead(502);

                return res.end(JSON.stringify({
                    error: "Gemini API error. Please try again."
                }));
            }

            const reply = result.candidates?.[0]?.content?.parts
                ?.map(part => part.text || "")
                .join("\n");

            if (!reply) {
                res.writeHead(502);

                return res.end(JSON.stringify({
                    error: "LEARNER could not generate an answer. Please try again."
                }));
            }

            return res.end(JSON.stringify({
                reply: reply
            }));

        } catch (error) {

            console.error("Server error:", error);

            res.writeHead(500);

            return res.end(JSON.stringify({
                error: "Server error. Please try again."
            }));
        }
    }

    res.writeHead(404);

    return res.end(JSON.stringify({
        error: "Not found"
    }));

});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
    console.log("LEARNER AI Started Successfully!");
});
