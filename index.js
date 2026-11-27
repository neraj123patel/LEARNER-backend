const http = require("http");

const server = http.createServer((req, res) => {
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
            message: "Welcome to NEERAJ AI!"
        }));
    }

    if (url.pathname === "/chat" && req.method === "POST") {
        let body = "";

        req.on("data", chunk => body += chunk);

        req.on("end", () => {
            try {
                const data = JSON.parse(body);

                res.end(JSON.stringify({
                    reply: "NEERAJ AI received your message: " + data.message
                }));
            } catch {
                res.writeHead(400);
                res.end(JSON.stringify({ error: "Invalid message" }));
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
