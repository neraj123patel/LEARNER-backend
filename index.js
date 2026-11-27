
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
        if (!process.env.OPENAI_API_KEY) {
            res.writeHead(500);
            return res.end(JSON.stringify({
                error: "API key is not configured."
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

                if (typeof message !== "string" || !message.trim()) {
                    res.writeHead(400);
                    return res.end(JSON.stringify({
                        error: "Please enter a message."
                    }));
                }

                const response = await fetch(
                    "https://api.openai.com/v1/responses",
                    {
                        method: "POST",
                        headers: {
                            "Content-Type": "application/json",
                            "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
                        },
                        body: JSON.stringify({
                            model: "gpt-4.1-mini",
                            instructions: "You are NEERAJ AI, a helpful assistant. Answer clearly and politely. Use Hindi or Hinglish when the user does.",
                            input: message.trim().slice(0, 3000)
                        })
                    }
                );

                const result = await response.json();

                if (!response.ok) {
                    console.error("OpenAI API error:", result);
                    res.writeHead(502);
                    return res.end(JSON.stringify({
                        error: "AI service error. Please try again."
                    }));
                }

                const reply = (result.output || [])
                    .filter(item => item.type === "message")
                    .flatMap(item => item.content || [])
                    .filter(item => item.type === "output_text")
                    .map(item => item.text)
                    .join("\n");

                res.end(JSON.stringify({
                    reply: reply || "I could not generate a response."
                }));

            } catch (error) {
                console.error(error);
                res.writeHead(500);
                res.end(JSON.stringify({
                    error: "Server error. Please try again."
                }));
            }
        });

        return;
    }

    res.writeHead(404);
    res.end(JSON.stringify({ error: "Not found" }));
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
    console.log("NEERAJ AI Started!");
});
