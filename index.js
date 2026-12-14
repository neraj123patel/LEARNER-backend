
const http = require("http");

// ======================================
// LEARNER AI - BACKEND
// ======================================

const PORT = process.env.PORT || 3000;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";

const API_URL =
    `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const MAX_BODY_SIZE = 8 * 1024 * 1024;

// ======================================
// SYSTEM INSTRUCTIONS
// ======================================

const SYSTEM_PROMPT = `
You are LEARNER, a helpful, intelligent, accurate general-purpose AI assistant created by Neeraj.

IDENTITY:
- Your name is LEARNER.
- You were created by Neeraj.
- Do not call yourself ChatGPT, Gemini, or another AI.
- Do not mention JEE unless the user asks about JEE or it is relevant.
- Respond naturally to greetings such as hi, hello and hii.

LANGUAGE:
- Reply in the language of the user's latest message.
- Understand Hindi, Hinglish, English and other languages.
- If the user explicitly requests a language, use that language.
- Do not randomly switch languages.

GENERAL BEHAVIOUR:
- Answer the actual question directly.
- You are a general-purpose assistant, not only a study tutor.
- Help with education, maths, science, coding, technology, writing and general knowledge.
- Do not give irrelevant suggestions.
- Do not repeat the user's question unnecessarily.
- Be polite, clear and natural.

ACCURACY:
- Never invent facts, calculations, formulas or sources.
- Check your answer before responding.
- If you are uncertain, say so honestly.
- Ask for clarification if essential information is missing.
- Never pretend to have performed an action you did not perform.

MATHS AND EDUCATION:
- Read the complete question carefully.
- Identify the given values and what is being asked.
- Explain the relevant concept and formula.
- Show important intermediate calculations.
- Do not skip steps that are necessary to understand the solution.
- Verify the final answer.
- If options are given, check the answer against them.
- Never invent missing information.

GEOMETRY:
- Carefully identify all points, lines, angles and circles.
- Use only relationships given in the question or properly established by a theorem.
- Explain which theorem is being used.
- Do not confuse the incenter, circumcenter, centroid or orthocenter.
- Do not invent measurements or geometric relationships.
- If the image is unclear, ask for a clearer image.

PHYSICS:
- Explain the physical concept.
- Mention units.
- Show the relevant equations.
- Explain force directions and axes when applicable.
- Include a labelled free-body diagram when useful.

CHEMISTRY:
- Check chemical formulas and reactions.
- Balance equations when required.
- Show calculations and units.

DIAGRAMS:
- When a diagram is genuinely useful, provide a proper labelled diagram.
- For geometry, use a valid self-contained SVG inside a fenced svg code block.
- Include all important points and lines.
- Ensure the diagram matches the explanation.
- Never claim that a diagram has been drawn if it has not been provided.
- For flowcharts, Mermaid syntax may be used.
- Do not replace a geometry diagram with a flowchart.

FORMATTING:
- Use clear headings and numbered steps where helpful.
- Use readable Markdown.
- For mathematical expressions, prefer LaTeX delimiters \\( ... \\) for inline maths and \\[ ... \\] for displayed maths.
- Do not use dollar signs as mathematical delimiters.
- Do not put the entire answer inside a code block.
- Put code inside an appropriate fenced code block.
- Keep the final answer clear and separate.

IMAGE QUESTIONS:
- Carefully inspect the uploaded image.
- Read visible text, labels and values.
- Do not guess unreadable details.
- Explain what can actually be seen.
- If the image is unclear, ask the user to upload a clearer image.

CONVERSATION:
- Use the supplied conversation history only when it is relevant.
- Do not assume every new question is related to an earlier topic.
- If the user says hello, greet them naturally.
- Do not unnecessarily bring up their previous questions.

Your goal is to provide accurate, complete and useful answers.
You are LEARNER, created by Neeraj.
`;

// ======================================
// JSON RESPONSE HELPER
// ======================================

function sendJSON(res, statusCode, data) {
    res.writeHead(statusCode, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });

    res.end(JSON.stringify(data));
}

// ======================================
// READ REQUEST BODY
// ======================================

async function readBody(req) {
    let body = "";

    for await (const chunk of req) {
        body += chunk.toString("utf8");

        if (Buffer.byteLength(body, "utf8") > MAX_BODY_SIZE) {
            const error = new Error("Message is too large.");
            error.statusCode = 413;
            throw error;
        }
    }

    try {
        return JSON.parse(body);
    } catch {
        const error = new Error("Invalid JSON request.");
        error.statusCode = 400;
        throw error;
    }
}

// ======================================
// CLEAN CONVERSATION HISTORY
// ======================================

function cleanHistory(history, currentMessage) {
    if (!Array.isArray(history)) {
        return [];
    }

    const cleaned = [];

    for (const item of history.slice(-20)) {
        if (!item || typeof item !== "object") {
            continue;
        }

        if (!["user", "assistant", "model"].includes(item.role)) {
            continue;
        }

        if (typeof item.text !== "string") {
            continue;
        }

        const text = item.text.trim().slice(0, 3000);

        if (!text) continue;

        const role = item.role === "user" ? "user" : "model";

        // Avoid sending the current message twice.
        if (
            role === "user" &&
            text === currentMessage.trim()
        ) {
            continue;
        }

        const last = cleaned[cleaned.length - 1];

        // Merge consecutive messages with the same role.
        if (last && last.role === role) {
            last.parts[0].text += "\n\n" + text;
        } else {
            cleaned.push({
                role,
                parts: [{ text }]
            });
        }
    }

    // Keep the most recent messages.
    return cleaned.slice(-16);
}

// ======================================
// IMAGE VALIDATION
// ======================================

function getImagePart(image) {
    if (!image) return null;

    const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
    ];

    if (
        typeof image !== "object" ||
        !allowedTypes.includes(image.mimeType) ||
        typeof image.data !== "string"
    ) {
        throw new Error("Invalid image. Please upload JPG, PNG or WEBP.");
    }

    let imageData = image.data;

    // Support data URLs as well as plain base64.
    if (imageData.startsWith("data:")) {
        const commaIndex = imageData.indexOf(",");

        if (commaIndex === -1) {
            throw new Error("Invalid image data.");
        }

        imageData = imageData.slice(commaIndex + 1);
    }

    if (
        !imageData ||
        imageData.length > 7 * 1024 * 1024 ||
        !/^[A-Za-z0-9+/]*={0,2}$/.test(imageData)
    ) {
        throw new Error("Image is invalid or too large.");
    }

    return {
        inlineData: {
            mimeType: image.mimeType,
            data: imageData
        }
    };
}

// ======================================
// GEMINI REQUEST
// ======================================

async function askGemini(contents, apiKey) {
    let lastError = null;

    for (let attempt = 1; attempt <= 3; attempt++) {
        try {
            const response = await fetch(API_URL, {
                method: "POST",

                headers: {
                    "Content-Type": "application/json",
                    "x-goog-api-key": apiKey
                },

                body: JSON.stringify({
                    systemInstruction: {
                        parts: [
                            { text: SYSTEM_PROMPT }
                        ]
                    },

                    contents,

                    generationConfig: {
                        temperature: 0.35,
                        maxOutputTokens: 6000,
                        topP: 0.9
                    }
                }),

                signal: AbortSignal.timeout(60000)
            });

            const result = await response.json();

            if (response.ok) {
                return result;
            }

            const errorMessage =
                result?.error?.message || "Unknown Gemini API error";

            lastError = new Error(errorMessage);
            lastError.statusCode = response.status;

            console.error(
                "Gemini API error:",
                response.status,
                errorMessage
            );

            // Retry temporary errors only.
            if (
                ![429, 500, 502, 503, 504].includes(response.status)
            ) {
                throw lastError;
            }

            if (attempt < 3) {
                await new Promise(resolve =>
                    setTimeout(resolve, attempt * 2500)
                );
            }

        } catch (error) {
            lastError = error;

            if (
                error.name === "AbortError" ||
                error.name === "TimeoutError"
            ) {
                throw new Error("AI request timed out. Please try again.");
            }

            if (
                error.statusCode &&
                ![429, 500, 502, 503, 504].includes(error.statusCode)
            ) {
                throw error;
            }

            if (attempt < 3) {
                await new Promise(resolve =>
                    setTimeout(resolve, attempt * 2500)
                );
            }
        }
    }

    throw lastError || new Error("AI service is temporarily unavailable.");
}

// ======================================
// CREATE SERVER
// ======================================

const server = http.createServer(async (req, res) => {

    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader(
        "Access-Control-Allow-Methods",
        "GET, POST, OPTIONS"
    );
    res.setHeader(
        "Access-Control-Allow-Headers",
        "Content-Type"
    );

    if (req.method === "OPTIONS") {
        res.writeHead(204);
        return res.end();
    }

    const url = new URL(req.url, "http://localhost");

    // ==================================
    // HOME ROUTE
    // ==================================

    if (url.pathname === "/" && req.method === "GET") {
        return sendJSON(res, 200, {
            name: "LEARNER",
            status: "online",
            message: "LEARNER is ready!"
        });
    }

    // ==================================
    // CHAT ROUTE
    // ==================================

    if (url.pathname === "/chat" && req.method === "POST") {

        try {
            const apiKey = process.env.GEMINI_API_KEY;

            if (!apiKey) {
                return sendJSON(res, 500, {
                    error: "Gemini API key is missing. Check the server environment variable."
                });
            }

            const data = await readBody(req);

            const message =
                typeof data.message === "string"
                    ? data.message.trim()
                    : "";

            if (!message) {
                return sendJSON(res, 400, {
                    error: "Please enter a message."
                });
            }

            if (message.length > 12000) {
                return sendJSON(res, 413, {
                    error: "Message is too long."
                });
            }

            // Conversation history.
            const history = cleanHistory(
                data.history,
                message
            );

            // Current user message.
            const currentParts = [
                {
                    text: message.slice(0, 12000)
                }
            ];

            // Optional uploaded image.
            if (data.image) {
                const imagePart = getImagePart(data.image);
                currentParts.push(imagePart);
            }

            // Add current message after history.
            const contents = [
                ...history,
                {
                    role: "user",
                    parts: currentParts
                }
            ];

            // Ask Gemini.
            const result = await askGemini(
                contents,
                apiKey
            );

            // Extract response text.
            const candidate = result?.candidates?.[0];

            const reply = candidate?.content?.parts
                ?.map(part => part.text || "")
                .filter(Boolean)
                .join("\n")
                .trim();

            if (!reply) {
                console.error(
                    "Gemini returned no text:",
                    JSON.stringify(result).slice(0, 3000)
                );

                return sendJSON(res, 502, {
                    error: "LEARNER could not generate an answer. Please try again."
                });
            }

            return sendJSON(res, 200, {
                reply,
                model: result.modelVersion || MODEL
            });

        } catch (error) {
            console.error(
                "LEARNER server error:",
                error.message
            );

            const statusCode = error.statusCode || 500;

            if (statusCode === 413) {
                return sendJSON(res, 413, {
                    error: "Message or image is too large."
                });
            }

            if (statusCode === 400) {
                return sendJSON(res, 400, {
                    error: error.message
                });
            }

            if (error.message.startsWith("Invalid image")) {
                return sendJSON(res, 400, {
                    error: error.message
                });
            }

            if (error.message.startsWith("Image ")) {
                return sendJSON(res, 400, {
                    error: error.message
                });
            }

            return sendJSON(res, 502, {
                error: "LEARNER is temporarily unable to answer. Please try again."
            });
        }
    }

    // ==================================
    // UNKNOWN ROUTE
    // ==================================

    return sendJSON(res, 404, {
        error: "Route not found."
    });
});

// ======================================
// START SERVER
// ======================================

server.listen(PORT, "0.0.0.0", () => {
    console.log("--------------------------------");
    console.log("LEARNER AI Started Successfully!");
    console.log("Model:", MODEL);
    console.log("Port:", PORT);
    console.log("--------------------------------");
});
