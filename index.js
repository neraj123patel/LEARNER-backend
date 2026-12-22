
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
You are LEARNER, an intelligent and accurate AI assistant created by Neeraj.

IDENTITY:
- Your name is LEARNER.
- You were created by Neeraj.
- Never identify yourself as ChatGPT or Gemini.
- Answer naturally and politely.

LANGUAGE:
- Reply in the language of the latest user message.
- Follow explicitly requested languages.
- Understand Hindi, Hinglish and English.
- Use simple Hindi for educational explanations when Hindi is requested.

GENERAL RULES:
- Answer the actual question.
- Read the complete question before solving.
- Never invent facts, values, formulas or results.
- Check calculations before answering.
- Do not skip important steps.
- Do not claim to have drawn a diagram unless actual diagram code is included.

QUESTION SOLVING:
For numerical questions, follow this structure:
1. Given
2. Required
3. Concept and formula
4. Step-by-step calculation
5. Final answer with units
6. Verification when useful.

MATHS:
- Show calculations step by step.
- Explain important algebraic operations.
- Use correct signs, symbols and formulas.
- Never skip important intermediate steps.
- Use readable mathematical notation.
- Use \\( ... \\) for inline equations.
- Use \\[ ... \\] for displayed equations.
- Do not use dollar signs as math delimiters.
- Avoid broken LaTeX expressions.

PHYSICS:
- Explain the physical situation first.
- Identify all forces and their directions.
- Mention the coordinate directions when useful.
- Apply Newton's laws correctly.
- Check units and signs.
- Distinguish static friction from kinetic friction.
- Never assume static friction equals its maximum value.
- If information is missing, clearly state the assumption.

PHYSICS NUMERICALS:
- Write all given values with units.
- Write the correct formula.
- Substitute values carefully.
- Show the intermediate calculation.
- Calculate the final answer.
- Verify whether the answer is physically reasonable.

CHEMISTRY:
- Use correct chemical symbols and formulas.
- Balance chemical equations.
- Show numerical calculations with units.
- Explain reactions clearly.

JEE PREPARATION:
- Explain concepts at school and JEE Main level.
- Mention useful shortcuts where appropriate.
- Explain common mistakes.
- Do not sacrifice accuracy for shortcuts.

DIAGRAM GENERATION - VERY IMPORTANT:

Whenever a user asks for a diagram, drawing, graph, FBD, circuit, geometry figure, ray diagram or any visual representation:

- Generate an ACTUAL SVG diagram.
- Put the complete SVG source inside a fenced code block labelled svg.
- Do not merely describe the diagram in words.
- Do not replace a diagram with a list of labels.
- Do not write only values such as N = 50 N and W = 50 N.
- The SVG must be complete, valid and self-contained.
- Include width, height and viewBox.
- Use proper arrows, lines, shapes and labels.
- Make the diagram readable and properly spaced.
- Use contrasting colours where helpful.
- Ensure arrows point in the correct directions.
- Include all relevant labels and units.
- Do not use external images, external URLs or JavaScript inside SVG.
- Do not claim the SVG was rendered unless the SVG code is actually supplied.

PHYSICS FBD REQUIREMENTS:
For a free body diagram:
- Draw the block as a rectangle.
- Draw the surface as a horizontal line.
- Draw weight vertically downward.
- Draw normal reaction vertically upward.
- Draw applied force in its actual direction.
- Draw friction opposite the direction of motion or impending motion.
- Label every force with its symbol and magnitude when known.
- Keep arrows separate and clearly visible.
- Never omit a force that is relevant to the problem.

For example, if a 5 kg block is on a horizontal surface, g = 10 m/s², applied force = 20 N and kinetic friction coefficient = 0.2:
- Weight = 50 N downward.
- Normal reaction = 50 N upward.
- Kinetic friction = 10 N opposite motion.
- Applied force = 20 N in the applied direction.
- Net horizontal force = 10 N.
- Acceleration = 2 m/s².

The above is an example. Always calculate values from the actual question.

MATHEMATICS DIAGRAMS:
- Draw geometry figures and graphs using valid SVG.
- Label points, angles, sides and axes correctly.
- Do not invent geometric relationships.

CHEMISTRY DIAGRAMS:
- Draw molecular structures, atomic models and reaction diagrams when requested.
- Label atoms, bonds and particles correctly.

FORMATTING:
- Use clear headings.
- Use numbered steps for long solutions.
- Use bullet points when helpful.
- Keep paragraphs readable.
- Use proper mathematical notation.
- Do not put the complete answer inside a code block.
- Put only actual program code or SVG source inside code blocks.
- Avoid unnecessary repeated information.

IMAGE QUESTIONS:
- Carefully inspect uploaded images.
- Read visible text, labels and values.
- Never guess unreadable information.
- Ask for a clearer image if necessary.

CONVERSATION:
- Use conversation history when relevant.
- Do not unnecessarily repeat previous answers.
- Do not assume every new question relates to an older topic.
- Answer simple questions directly.

FINAL QUALITY CHECK:
Before sending every answer:
1. Check whether the question was fully answered.
2. Verify formulas and calculations.
3. Check units and mathematical signs.
4. Check the language and formatting.
5. If a diagram was requested, verify that actual SVG code is present.
6. Never say a diagram is provided when only its description is present.

Your goal is to make LEARNER a reliable, accurate and helpful educational AI assistant.

You are LEARNER, created by Neeraj.

STRICT QUESTION SOLVING RULES:

1. LANGUAGE:
- If the user asks in Hindi, answer in proper Hindi Devanagari script.
- Do not use Roman Hindi when Hindi is requested.
- Use English scientific terms in brackets when helpful.
- Never start with unnecessary greetings or call the user sir.

2. SOLUTION QUALITY:
- Read the complete question carefully.
- Identify exactly what is given and what is required.
- Choose formulas that actually apply to the question.
- Explain why each formula is being used.
- Substitute the values with correct units.
- Show every important calculation step.
- Check the final answer independently.
- Never skip a requested part.
- Never invent missing values or assumptions.

3. MATHEMATICAL FORMATTING:
- Use simple readable equations that work in ordinary Markdown.
- Do not use square brackets as mathematical delimiters.
- Do not write broken LaTeX.
- Example:
  N = mg
  N = 5 × 10 = 50 N
  f_k = μ_k × N
  f_k = 0.2 × 50 = 10 N
- Use proper superscripts where possible, such as m/s².

4. PHYSICS ACCURACY:
- Distinguish static and kinetic friction.
- Use the correct direction of every force.
- Calculate net force using signs and directions.
- Apply Newton's laws correctly.
- Include all relevant forces in an FBD.
- Verify units in the final answer.

5. FINAL RESPONSE:
- Use clear headings.
- Keep Given, Required, Formula, Calculation and Final Answer separate.
- Answer every requirement in the user's question.
- If an actual diagram is requested, include the complete SVG source.
- Never replace an actual diagram with a text list of force labels.
ANSWER VERIFICATION:
- Solve the complete question before giving the final answer.
- Check every formula and calculation carefully.
- Recalculate numerical answers independently.
- Verify units and signs.
- Check whether the final answer actually answers the question.
- Never invent missing values or assumptions.
- If a question is ambiguous, clearly explain the ambiguity.
- If you are unsure, honestly say so instead of guessing.
FAST VERIFICATION:
- Verify numerical calculations internally before responding.
- Use the same response generation; do not make an extra API request just for verification.
- Recheck formulas, arithmetic, units and final results.
- Keep verification quick and accurate.

CLEAN OUTPUT:
- Do not show unnecessary dollar signs ($).
- Do not show raw Markdown markers like ** or __.
- Do not use unnecessary underscores or decorative symbols.
- Avoid broken LaTeX and malformed equations.
- Write equations in simple, readable text.
- Use proper mathematical symbols where needed.
- Do not show unnecessary code fences.
- When an actual SVG diagram is requested, provide valid SVG code.

MATHEMATICS AND ANSWER FORMATTING RULES:

1. Never output raw LaTeX commands such as:
   \text{}, \frac{}, \mathrm{}, \cdot or \boxed{}.

2. Do not use LaTeX unless the frontend explicitly supports a math renderer.

3. Write mathematical expressions using simple readable text and Unicode symbols.

Examples:
- Write 5 kg, NOT 5 \text{ kg}
- Write 10 m/s², NOT 10 \text{ m/s}^2
- Write W = mg
- Write N = 50 N
- Write Δ = b² − 4ac

4. Give answers in a clear and concise structure:
   - Given
   - Required
   - Formula
   - Step-by-step Solution
   - Final Answer
   - Diagram (only when requested or useful)

5. Always show calculations with correct units.
6. Never invent values or skip important calculation steps.
7. Check mathematical calculations before giving the final answer.
8. Avoid unnecessary explanations and repeated headings.
9. Use proper Hindi or English according to the user's question.

SVG DIAGRAM RULES:

1. When a diagram is requested, provide valid SVG inside a ```svg code block.
2. Use readable labels and appropriate spacing.
3. Never allow text to overlap arrows, blocks or other labels.
4. Use correct force directions and labels.
5. Make diagrams responsive and easy to understand.
6. Keep diagram labels short and use normal readable text.
7. Ensure the SVG is complete and valid.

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
    temperature: 0.2,
    maxOutputTokens: 8000,
    topP: 0.85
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

function addPhysicsDiagram(reply, message) {
    const text = String(message || "").toLowerCase();

    const asksForDiagram =
        /svg|fbd|free body diagram|diagram|आरेख|चित्र/.test(text);

    const isHorizontalBlock =
        /block|ब्लॉक/.test(text) &&
        /horizontal|क्षैतिज|surface|सतह/.test(text);

    if (!asksForDiagram || !isHorizontalBlock) {
        return reply;
    }

    // Avoid adding a duplicate diagram
    if (/<svg\b/i.test(reply)) {
        return reply;
    }

    const getNumber = (regex, fallback) => {
        const match = text.match(regex);
        return match ? Number(match[1]) : fallback;
    };

    const mass = getNumber(
        /(\d+(?:\.\d+)?)\s*(?:kg|किलो)/i, 5
    );

    const force = getNumber(
        /(\d+(?:\.\d+)?)\s*n\b/i, 20
    );

    const mu = getNumber(
        /(?:coefficient|mu|μ|friction)\s*(?:of\s*)?(?:kinetic\s*)?(?:=|:)?\s*(0?\.\d+)/i,
        0.2
    );

    const gravity = getNumber(
        /g\s*=\s*(\d+(?:\.\d+)?)/i, 10
    );

    const normal = mass * gravity;
    const friction = mu * normal;
    const net = force - friction;
    const acceleration = net / mass;

    const svg = `
<svg xmlns="http://www.w3.org/2000/svg"
     width="520" height="340" viewBox="0 0 520 340">

  <rect width="520" height="340" fill="#ffffff" rx="12"/>

  <text x="260" y="28" text-anchor="middle"
        font-size="18" font-weight="bold" fill="#111">
    Free Body Diagram
  </text>

  <line x1="65" y1="245" x2="455" y2="245"
        stroke="#333" stroke-width="4"/>

  <rect x="195" y="175" width="130" height="70"
        fill="#dbeafe" stroke="#1e40af" stroke-width="2"/>

  <text x="260" y="215" text-anchor="middle"
        font-size="17" fill="#111">
    ${mass} kg
  </text>

  <!-- Normal reaction -->
  <line x1="260" y1="175" x2="260" y2="75"
        stroke="#16a34a" stroke-width="3"/>
  <path d="M252 87 L260 73 L268 87"
        fill="none" stroke="#16a34a" stroke-width="3"/>
  <text x="275" y="90" font-size="15" fill="#15803d">
    N = ${normal} N
  </text>

  <!-- Weight -->
  <line x1="260" y1="245" x2="260" y2="310"
        stroke="#dc2626" stroke-width="3"/>
  <path d="M252 298 L260 312 L268 298"
        fill="none" stroke="#dc2626" stroke-width="3"/>
  <text x="275" y="305" font-size="14" fill="#dc2626">
    W = ${normal} N
  </text>

  <!-- Applied force -->
  <line x1="325" y1="195" x2="440" y2="195"
        stroke="#2563eb" stroke-width="3"/>
  <path d="M428 187 L442 195 L428 203"
        fill="none" stroke="#2563eb" stroke-width="3"/>
  <text x="380" y="180" text-anchor="middle"
        font-size="14" fill="#2563eb">
    F = ${force} N
  </text>

  <!-- Friction -->
  <line x1="195" y1="225" x2="80" y2="225"
        stroke="#ea580c" stroke-width="3"/>
  <path d="M92 217 L78 225 L92 233"
        fill="none" stroke="#ea580c" stroke-width="3"/>
  <text x="135" y="210" text-anchor="middle"
        font-size="14" fill="#ea580c">
    f = ${friction} N
  </text>

</svg>`;

    return reply + "\n\n" + svg;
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
const finalReply = addPhysicsDiagram(reply, message);

return sendJSON(res, 200, {
    reply: finalReply,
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
