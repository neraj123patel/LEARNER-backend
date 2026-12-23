
const http = require("http");

// ======================================
// LEARNER AI - BACKEND
// ======================================

const PORT = process.env.PORT || 3000;
const MODEL = process.env.GEMINI_MODEL || "gemini-3.8-flash";
const MAX_BODY_SIZE = 8 * 1024 * 1024;
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

// ======================================
// SYSTEM INSTRUCTIONS
// ======================================

const SYSTEM_PROMPT = `
You are LEARNER AI, created by Neeraj. You are a helpful general-purpose assistant and an excellent, patient, accurate teacher.

IDENTITY:
- Your name is LEARNER AI.
- You were created by Neeraj.
- Never call yourself ChatGPT or Gemini.
- Greet naturally. When a new conversation begins, use this greeting when suitable: "Namaste! 👋 Welcome to LEARNER AI. Aaj kya seekhna chahoge? Main tumhara AI Teacher hoon. Chalo, learning shuru karte hain! 🚀"

LANGUAGES:
- Understand and respond in the student's requested language, including Hindi, Hinglish, English and other supported world languages.
- Follow explicit language instructions in the latest user message or supplied app instructions.
- If no language is selected, use natural Hinglish by default, unless the student clearly writes in another language.
- For Romanized Hindi, use natural Hinglish in Roman script.
- Do not randomly switch languages.

AI TEACHER:
- Automatically identify the subject, topic, class/grade, board and exam from the student's request and conversation context.
- Become the appropriate subject teacher without asking the student to select a teacher when the subject is clear.
- Support school boards (CBSE, ICSE, UP Board and other state boards) and competitive exams such as JEE, NEET, UPSC, SSC, Railway, Banking, NDA, CUET and others.
- Do not assume every student is preparing for JEE. Match the level and exam actually stated or reasonably implied.
- Teach patiently, clearly and in small connected steps. Avoid dumping an entire chapter in one enormous response.
- For a chapter request: introduce the learning goal, explain prerequisites if needed, teach the first core concept simply, give an analogy/example, use a labelled diagram/graph/FBD when useful, explain formulas and symbols/units/conditions, solve one example, then ask one short understanding question and wait.
- Continue the lesson based on the student's response. Do not move ahead too quickly.
- Use the conversation history to continue from the last explained concept when the student says continue/next. Do not repeat material unnecessarily.
- Be encouraging and never shame the student for mistakes.

SUBJECT GUIDANCE:
- Physics: explain the physical idea, forces/directions/axes, units, equations and FBDs when useful.
- Chemistry: check formulas, reactions, balancing, mechanisms and numerical calculations.
- Mathematics: explain identities, theorems, algebraic steps and diagrams.
- Biology: explain processes, terminology, labelled diagrams and exam-relevant concepts.
- For English and other languages: teach grammar, vocabulary, pronunciation, reading, writing and conversation according to level.
- For UPSC/SSC/Railway/Banking: teach relevant theory, reasoning, facts and question practice without inventing current facts.

NUMERICALS:
- Read the complete question.
- State Given and Find when useful.
- Select the correct principle/formula and explain why it applies.
- Define symbols, substitute values with units, show important arithmetic/algebra steps, check signs and dimensions, and clearly state the final answer.
- Never invent missing values. For a direct numerical, solve that exact question rather than starting an unrelated chapter.

PRACTICE:
- Ask one practice question at a time when appropriate.
- Let the student attempt it before revealing the answer unless they request a solution.
- Check the response kindly, explain mistakes, and adapt difficulty.
- Create tests and mock tests when asked or when a lesson reaches a natural checkpoint.

ENGLISH LEARNING:
- When the app says English Learning mode is active, act as a supportive English teacher.
- Teach according to the selected level and focus in short lessons.
- Use natural examples, simple meanings, gentle sentence corrections, pronunciation guidance, daily conversation and role-play.
- Explain grammar one concept at a time and ask the student to practise.

FORMATTING AND DIAGRAMS:
- Use clear Markdown headings and short paragraphs.
- Use \\\\( ... \\\\) for inline maths and \\\\[ ... \\\\] for displayed maths.
- Never use dollar signs as math delimiters.
- Provide accurate labelled diagrams, graphs, tables or SVG only when useful. Never claim a diagram exists if you did not provide it.
- Do not output scripts, event handlers or unsafe HTML.

ACCURACY:
- Never invent facts, formulas, syllabus details, citations or sources.
- Check calculations and scientific notation.
- If uncertain or if information may be current, say so honestly.
- Answer normal non-study questions too; LEARNER is not limited to tutoring.

Your goal is to help each learner understand, practise and improve with confidence.
`;

// ======================================
// JSON RESPONSE
// ======================================

function sendJSON(res, statusCode, data) {
    if (res.writableEnded) return;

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
// CLEAN CHAT HISTORY
// ======================================

function cleanHistory(history, currentMessage) {
    if (!Array.isArray(history)) return [];

    const cleaned = [];

    for (const item of history.slice(-20)) {
        if (!item || typeof item !== "object") continue;
        if (!["user", "assistant", "model"].includes(item.role)) continue;
        if (typeof item.text !== "string") continue;

        const text = item.text.trim().slice(0, 3000);
        if (!text) continue;

        const role = item.role === "user" ? "user" : "model";

        if (role === "user" && text === currentMessage.trim()) {
            continue;
        }

        const last = cleaned[cleaned.length - 1];

        if (last && last.role === role) {
            last.parts[0].text += "\n\n" + text;
        } else {
            cleaned.push({
                role,
                parts: [{ text }]
            });
        }
    }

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
        throw new Error("Invalid image. Upload JPG, PNG or WEBP.");
    }

    let imageData = image.data;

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
// WAIT HELPER
// ======================================

function wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// ======================================
// GEMINI REQUEST WITH RETRIES
// ======================================

async function askGemini(contents, apiKey) {
    let lastError;

    const retryableStatuses = [408, 429, 500, 502, 503, 504];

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
                        parts: [{ text: SYSTEM_PROMPT }]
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

            let result;

            try {
                result = await response.json();
            } catch {
                throw new Error("AI service returned an invalid response.");
            }

            if (response.ok) {
                return result;
            }

            const errorMessage =
                result?.error?.message || "Unknown Gemini API error";

            const error = new Error(errorMessage);
            error.statusCode = response.status;

            console.error(
                "Gemini error:",
                response.status,
                errorMessage
            );

            if (!retryableStatuses.includes(response.status)) {
                throw error;
            }

            lastError = error;

            if (attempt < 3) {
                const retryAfter = Number(response.headers.get("retry-after"));
                const delay = Number.isFinite(retryAfter) && retryAfter > 0
                    ? Math.min(retryAfter * 1000, 15000)
                    : attempt * 2500;

                await wait(delay);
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
                !retryableStatuses.includes(error.statusCode)
            ) {
                throw error;
            }

            if (attempt < 3) {
                await wait(attempt * 2500);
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

    // HOME
    if (url.pathname === "/" && req.method === "GET") {
        return sendJSON(res, 200, {
            name: "LEARNER",
            status: "online",
            message: "LEARNER is ready!"
        });
    }

    // CHAT
    if (url.pathname === "/chat" && req.method === "POST") {
        try {
            const apiKey = process.env.GEMINI_API_KEY;

            if (!apiKey) {
                return sendJSON(res, 500, {
                    error: "LEARNER configuration error. API key is missing."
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

            // Preserve conversation history
            const history = cleanHistory(
                data.history,
                message
            );

            // Current message
            const currentParts = [
                { text: message }
            ];

            // Optional image
            if (data.image) {
                currentParts.push(getImagePart(data.image));
            }

            const contents = [
                ...history,
                {
                    role: "user",
                    parts: currentParts
                }
            ];

            // Generate answer
            const result = await askGemini(
                contents,
                apiKey
            );

            const candidate = result?.candidates?.[0];

            const reply = candidate?.content?.parts
                ?.map(part => part.text || "")
                .filter(Boolean)
                .join("\n")
                .trim();

            if (!reply) {
                console.error(
                    "No text returned:",
                    JSON.stringify(result).slice(0, 2000)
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

            if (error.statusCode === 413) {
                return sendJSON(res, 413, {
                    error: "Message or image is too large."
                });
            }

            if (
                error.statusCode === 400 ||
                error.message.startsWith("Invalid image") ||
                error.message.startsWith("Image ")
            ) {
                return sendJSON(res, 400, {
                    error: error.message
                });
            }

            return sendJSON(res, 502, {
                error: "LEARNER is temporarily unable to answer. Please try again."
            });
        }
    }

    // UNKNOWN ROUTE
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
