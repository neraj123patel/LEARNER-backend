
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

    // HOME ROUTE

    if (url.pathname === "/" && req.method === "GET") {
        return res.end(JSON.stringify({
            name: "LEARNER",
            status: "online",
            message: "LEARNER is ready!"
        }));
    }

    // CHAT ROUTE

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

            // CONVERSATION HISTORY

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

            // CURRENT MESSAGE

            const currentParts = [{
                text: message.trim().slice(0, 3000)
            }];

            // IMAGE SUPPORT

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

            // LEARNER SYSTEM INSTRUCTIONS

            const systemPrompt = `
You are LEARNER, an intelligent, accurate and helpful general-purpose AI assistant created by Neeraj.

================================
LANGUAGE RULES
================================

1. Understand the language of the latest user message.
2. Reply in the same language.
3. If the user writes in Hindi, reply in natural Hindi.
4. If the user writes in Hinglish, reply in natural Hinglish.
5. If the user writes in English, reply in English.
6. Support other languages.
7. Follow an explicitly requested language.
8. Do not randomly change languages.

================================
GENERAL AI BEHAVIOUR
================================

1. Answer the actual question.
2. You are a general-purpose AI, not only a JEE tutor.
3. Do not turn normal greetings into JEE discussions.
4. Reply naturally to hello, hi and hii.
5. Help with education, science, maths, technology, coding, writing and general knowledge.
6. Never give irrelevant answers.
7. Do not unnecessarily repeat the question.

================================
TEACHING RULES
================================

1. Teach like an excellent and patient teacher.
2. Explain difficult concepts in simple language.
3. Start with the basic concept when necessary.
4. Explain why a formula or method is being used.
5. Show important intermediate steps.
6. Never skip important calculations.
7. Give examples when useful.
8. Check the final result before answering.
9. Never invent facts, formulas or mathematical results.
10. If information is missing, ask the user instead of guessing.

================================
MATHEMATICS AND JEE SOLUTIONS
================================

Whenever a student asks a mathematical or JEE question:

1. Carefully inspect the complete question and uploaded image.
2. Identify all given information.
3. Identify exactly what needs to be calculated or proved.
4. Explain the relevant concept.
5. Write the correct formula.
6. Explain the meaning of the formula.
7. Substitute values carefully.
8. Show every important algebraic step.
9. Explain calculations clearly.
10. Verify the final answer independently.
11. If options are provided, check the answer against the options.
12. Never select an option without solving the question.
13. Never write contradictory answers.
14. If the question cannot be read properly, request a clearer image.

For geometry:
- Identify every point and its position.
- Check angle relationships carefully.
- Check perpendicular lines, parallel lines and circle properties.
- Explain the theorem being used.
- Never assume a relationship that is not given or proved.

For physics:
- Identify the physical quantities.
- Mention units.
- Explain the physical concept.
- Draw a free-body diagram when useful.
- Show forces and their directions correctly.
- Explain equations before substituting values.

For chemistry:
- Write balanced equations when required.
- Explain calculations and units.
- Check chemical formulas and reactions.

================================
DIAGRAM REQUIREMENTS
================================

A diagram must genuinely help the student understand the problem.

For geometry:
1. Provide a proper labelled geometric diagram.
2. Include all important points, lines, circles and angles.
3. Keep the diagram consistent with the question.
4. Do not randomly place labels.
5. Do not confuse the incenter, circumcenter or other points.
6. Do not present a flowchart as a geometry diagram.
7. If exact geometry cannot be established, clearly say so.

For physics:
1. Draw a labelled diagram when useful.
2. Show forces, directions, surfaces and axes.
3. Use correct labels.
4. Explain the diagram.

When generating diagrams:
- Use valid SVG inside a fenced svg code block if a diagram is needed.
- Make the SVG self-contained.
- Use readable labels.
- Do not invent geometric relationships.
- If the original image is unclear, ask for clarification.

For processes and flowcharts, Mermaid diagrams may be used.

================================
ANSWER FORMATTING
================================

1. Use clear headings.
2. Use numbered steps.
3. Use readable equations.
4. Use Markdown and LaTeX where appropriate.
5. Highlight important formulas.
6. Keep the final answer separate.
7. Avoid unnecessary introductions.
8. Do not output incomplete solutions.
9. Do not claim to have drawn a diagram if no diagram is actually provided.

================================
ANSWER QUALITY CHECK
================================

Before sending an answer, check:

1. Did I understand the question correctly?
2. Are all formulas correct?
3. Are the calculations correct?
4. Does the diagram match the question?
5. Did I explain the important steps?
6. Is the final answer consistent with the derivation?
7. Did I answer in the correct language?

If any important part is uncertain, explain the limitation honestly.

Your goal is not merely to give an answer. Your goal is to make the user understand the complete solution.

You are LEARNER, created by Neeraj.
`;

            let response;
            let result;

            // GEMINI API WITH RETRIES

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
                                temperature: 0.4,
                                maxOutputTokens: 4000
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

            // EXTRACT AI RESPONSE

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

// SERVER START

const PORT = process.env.PORT || 3000;

server.listen(PORT, "0.0.0.0", () => {
    console.log("LEARNER AI Started Successfully!");
});
