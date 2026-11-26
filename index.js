const http = require("http");

const server = http.createServer((req, res) => {
  res.writeHead(200, {
    "Content-Type": "application/json"
  });

  res.end(JSON.stringify({
    name: "NEERAJ AI",
    message: "Hello! NEERAJ AI Backend is Online!"
  }));
});

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
  console.log("NEERAJ AI Backend Started!");
});
