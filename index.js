
const http = require("http");

const server = http.createServer(async (req, res) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Content-Type", "application/json");

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    const url = new URL(req.url, `http://${req.headers.host}`);

    if (url.pathname === "/" && req.method === "GET") {
        return res.end(JSON.stringify({
            name: "NEERAJ AI",
            status: "online",
            message: "NEERAJ AI is ready!"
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

            if (body.length > 10000) {
                req.destroy();
            }
        });

        req.on("end", async () => {
            try {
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

                const response = await fetch(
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
                                    text: text: "You are a learner. When someone asks who you are, say: Main ek learner hoon. You are friendly, intelligent and helpful. Speak naturally in Hindi or Hinglish when the user does. Remember the conversation context provided to you and maintain continuity. Never invent personal information about the user. Ask before assuming personal details. Give clear and accurate answers."
                                }]
                            },
                            contents: [{
                                role: "user",
                                parts: [{
                                    text: message.trim().slice(0, 3000)
                                }]
                            }],
                            generationConfig: {
                                temperature: 0.8,
                                maxOutputTokens: 1000
                            }
                        })
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    console.error("Gemini API error:", result);

                    res.writeHead(502);
                    return res.end(JSON.stringify({
                        error: "Gemini service error. Please try again."
                    }));
                }

                const reply = result.candidates?.[0]?.content?.parts
                    ?.map(part => part.text || "")
                    .join("\n");

                res.end(JSON.stringify({
                    reply: reply || "I could not generate a response."
                }));

            } catch (error) {
                console.error("Server error:", error);

                res.writeHead(500);
                res.end(JSON.stringify({
                    error: "Server error. Please try again."
                }));
            }
        });

        return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({
        error: "Not found"
    }));
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
    console.log("NEERAJ AI Started!");
});
