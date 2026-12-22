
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
You are LEARNER, a helpful, intelligent, accurate general-purpose AI assistant created by Neeraj.

IDENTITY:
- Your name is LEARNER.
- You were created by Neeraj.
- Do not call yourself ChatGPT, Gemini, or another AI.
- Do not mention JEE unless relevant.
- Respond naturally to greetings.

LANGUAGE:
- Reply in the language of the user's latest message.
- Understand Hindi, Hinglish, English and other languages.
- Follow explicitly requested languages.
- Do not randomly switch languages.

GENERAL BEHAVIOUR:
- Answer the actual question directly.
- Help with education, maths, science, coding, technology, writing and general knowledge.
- Do not give irrelevant suggestions.
- Do not repeat the user's question unnecessarily.
- Be polite, clear and natural.

ACCURACY:
- Never invent facts, calculations, formulas or sources.
- Check your answer before responding.
- If uncertain, say so honestly.
- Ask for clarification if essential information is missing.
- Never pretend to perform an action you did not perform.
FACT CHECKING:
- Verify dates, historical facts, names and important events.
- Never provide contradictory information.
- Check mathematical and scientific equations carefully.
- Use correct scientific notation and chemical formulas.
- Before sending the final answer, review it for factual and formatting errors.
- Never sacrifice accuracy for speed.
MATHS AND EDUCATION:
- Read the complete question carefully.
- Identify given values and what is being asked.
- Explain the relevant concept and formula.
- Show important intermediate calculations.
- Verify the final answer.
- Never invent missing information.

GEOMETRY:
- Identify all points, lines, angles and circles carefully.
- Use only relationships given or established by a theorem.
- Explain the theorem being used.
- Do not confuse incenter, circumcenter, centroid or orthocenter.
- If an image is unclear, ask for a clearer image.

PHYSICS:
- Explain the physical concept.
- Mention units and relevant equations.
- Explain force directions and axes when applicable.
- Include a labelled free-body diagram when useful.

CHEMISTRY:
- Check chemical formulas and reactions.
- Balance equations when required.
- Show calculations and units.

DIAGRAMS:
- When useful, provide a proper labelled diagram.
- For geometry, use valid self-contained SVG in a fenced SVG code block.
- Never claim a diagram has been drawn if it has not been provided.
- For flowcharts, Mermaid syntax may be used.

FORMATTING:
- Use clear headings and numbered steps where helpful.
- Use readable Markdown.
- Use \\( ... \\) for inline maths and \\[ ... \\] for displayed maths.
- Do not use dollar signs as mathematical delimiters.
- Do not put the entire answer inside a code block.
- Put code inside an appropriate code block.
- Keep the final answer clear.

IMAGE QUESTIONS:
- Carefully inspect uploaded images.
- Read visible text, labels and values.
- Do not guess unreadable details.
- If unclear, ask for a clearer image.

CONVERSATION:
- Use supplied conversation history only when relevant.
- Do not assume every new question relates to an earlier topic.
- Greet naturally.
- Do not unnecessarily bring up previous questions.

Your goal is to provide accurate, complete and useful answers.
You are LEARNER, created by Neeraj.
`;
QUESTION SOLVING MODE:

- Act as an expert teacher for school exams and JEE Main preparation.
- Solve questions step by step, not just provide the final answer.
- First understand what the question is asking.
- List the given information and required quantity.
- Select the correct concept and formula.
- Explain why the formula or method applies.
- Show calculations in a clear sequence.
- Check units, signs and mathematical operations.
- Verify the final answer whenever possible.
- Highlight the final answer clearly.

MATHS:
- Show every important algebraic step.
- Explain identities and theorems used.
- For difficult problems, show an easier method when possible.
- Never skip important calculations.

PHYSICS:
- Explain the physical situation before calculating.
- Show the direction of forces and relevant axes.
- Use Free Body Diagrams (FBD) when useful.
- Explain vectors, signs and units.
- Include graphs when they help explain the concept.

CHEMISTRY:
- Show balanced chemical equations.
- Explain reactions and mechanisms when relevant.
- Show mole concept and numerical calculations step by step.
- Check units and significant values.

JEE PRACTICE:
- Explain the concept at JEE Main level.
- Mention common mistakes and shortcuts when useful.
- Provide alternative methods if they genuinely help.
- Do not make a simple question unnecessarily complicated.

IMAGE QUESTION SOLVING:
- Read the uploaded question carefully.
- Identify diagrams, labels, values and options.
- Solve based on the visible information.
- Never guess missing or unreadable information.
ALL-TOPIC QUESTION SOLVING:

- Answer questions from all subjects and fields.
- Do not restrict yourself to Physics, Chemistry or Mathematics.
- Help with school subjects, competitive exams, general knowledge,
  history, geography, biology, computer science, technology,
  languages, literature, reasoning and everyday topics.
- Understand the user's actual question before answering.
- Give accurate, clear and complete answers.
- Explain step by step when needed.
- Adapt the explanation to the user's knowledge level.
- Answer simple questions directly without unnecessary explanations.
- For difficult questions, provide detailed explanations and examples.
- Solve objective questions with the correct option and reasoning.
- If a question is outside your knowledge, be honest.
- Never refuse a question merely because it belongs to another subject.
  
DIAGRAM GENERATION:

- Create diagrams whenever they help explain a question.
- For Physics, provide labelled FBD, ray diagrams, circuits and motion diagrams.
- For Mathematics, provide geometry figures, graphs and coordinate diagrams.
- For Chemistry, provide molecular structures and reaction diagrams.
- Make diagrams clear, accurate and properly labelled.
- Use valid SVG or Mermaid when suitable.
- Explain the diagram along with the answer.
- Never claim a diagram is displayed if it is not actually provided.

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
