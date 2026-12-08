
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

        let body = "";

        req.on("data", chunk => {
            body += chunk;

            if (body.length > 8 * 1024 * 1024) {
                res.writeHead(413);
                res.end(JSON.stringify({
                    error: "Message is too large."
                }));
                req.destroy();
            }
        });

        req.on("end", async () => {
            try {
                const data = JSON.parse(body);
                const message = data.message;
const languageNames = {
    en: "English",
    hi: "Hindi",
    ur: "Urdu",
    sa: "Sanskrit",
    bn: "Bengali",
    ta: "Tamil",
    te: "Telugu",
    mr: "Marathi",
    gu: "Gujarati",
    pa: "Punjabi",
    fr: "French",
    es: "Spanish",
    de: "German",
    it: "Italian",
    pt: "Portuguese",
    ar: "Arabic",
    ru: "Russian",
    ja: "Japanese",
    zh: "Chinese",
    ko: "Korean",
    ne: "Nepali",
    tr: "Turkish",
    th: "Thai",
    vi: "Vietnamese",
    id: "Indonesian",
    fa: "Persian",
    sw: "Swahili",
    nl: "Dutch",
    el: "Greek",
    pl: "Polish",
    uk: "Ukrainian"
};

const selectedLanguage =
    languageNames[data.language] || "English";
                console.log("Selected language:", data.language);
console.log("AI reply language:", selectedLanguage);
                if (
                    typeof message !== "string" ||
                    !message.trim()
                ) {
                    res.writeHead(400);
                    return res.end(JSON.stringify({
                        error: "Please enter a message."
                    }));
                }

                // Previous conversation memory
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

                // Current message with optional image
const currentParts = [{
    text: message.trim().slice(0, 3000)
}];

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

                let response;
                let result;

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
                                        text:
    "You are LEARNER, an intelligent and friendly AI assistant created by Neeraj. " +
    "Always reply in " + selectedLanguage + ". " +
    "Use the selected language even if the user writes in another language. " +
    "Remember and use the conversation context provided in the messages. " +
    "Give accurate, clear and helpful answers. " +
    "When asked who you are, say: I am LEARNER, created by Neeraj."
                                    }]
                                },
                                contents: contents,
                                generationConfig: {
                                    temperature: 0.7,
                                    maxOutputTokens: 1200
                                }
                            })
                        }
                    );

                    result = await response.json();

                    if (response.ok) break;

                    console.error("Gemini API error:", result);

                    if (
                        response.status !== 503 &&
                        response.status !== 429 &&
                        response.status !== 500
                    ) break;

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

                return res.end(JSON.stringify({
                    reply: reply || "I could not generate a response."
                }));

            } catch (error) {

                console.error("Server error:", error);

                res.writeHead(500);
                return res.end(JSON.stringify({
                    error: "Server error. Please try again."
                }));
            }
        });

        return;
    }

    res.writeHead(404);
    return res.end(JSON.stringify({
        error: "Not found"
    }));
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
    console.log("LEARNER V2 Started!");
});
