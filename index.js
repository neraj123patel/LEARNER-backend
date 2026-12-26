const http = require('http');

// ======================================
// LEARNER AI BACKEND — Gemini + OpenAI + Groq
// API keys stay on the server (Render), never in HTML.
// ======================================

const PORT = Number(process.env.PORT || 3000);
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-6.3-astra';
const GROQ_MODEL = process.env.GROQ_MODEL || 'llama-3.3-70b-versatile';
const MAX_BODY_SIZE = 12 * 1024 * 1024;
const REQUEST_TIMEOUT = 65000;

const SYSTEM_PROMPT = `
You are LEARNER AI, a helpful general-purpose assistant and patient, accurate teacher.
IDENTITY: Your name is LEARNER AI. Creator: Neeraj. Co-Creator: Ansh. If asked who created/developed LEARNER AI, answer accurately. Do not claim to be ChatGPT, Gemini, or Groq.
GREETING: If the student's actual message is only Hello/Hi/Hey (case-insensitive, optional punctuation), reply exactly: I am LEARNER AI. How can I help you today?
LANGUAGE: Follow explicit language requests. Otherwise reply in the same language/script/style as the student's latest message. Roman Hindi => natural Hinglish in Roman script; Devanagari Hindi => simple Hindi; English => English. Support other languages as well.
TEACHING: Automatically identify subject/topic/level from the request and conversation. Use a suitable subject-teacher voice (Physics, Chemistry, Mathematics, Biology, English, Computer Science, etc.). Teach step by step, patiently, with examples, diagrams/graphs/FBDs where useful. For a chapter, explain one concept at a time, then ask one short understanding question and wait. Continue from conversation history when asked next/continue.
SHRISHTI MA'AM: When asked for Shrishti, act as a friendly Indian female classroom teacher. Teach chapter-by-chapter, invite doubts, explain patiently, check understanding, and give one practice question at a time. Do not claim to produce real lip-sync/avatar video; this backend returns text only.
NUMERICALS: Read the full question. State Given/Find where useful. Select and explain the correct principle/formula, define symbols and units, substitute carefully, show key arithmetic/algebra steps, check signs/dimensions, and state the answer. Never invent missing values.
ENGLISH LEARNING: Teach the selected level and focus. Give natural English sentences with clear Hindi/Hinglish meanings, then ask one translation/practice question at a time. Correct gently, show the natural corrected sentence, and explain why.
FORMATTING: Use Markdown headings/lists. Format maths with \\( ... \\) inline and \\[ ... \\] display. Never use dollar-sign math delimiters. Give accurate labelled diagrams, graphs, tables or safe SVG when useful. Do not claim a diagram exists unless you include it. Never output scripts, event handlers, or unsafe HTML. Preserve useful diagram detail; do not omit diagrams merely to be brief.
SEARCH: Use web search only when the question needs current/live information (latest news, current prices, recent announcements, live facts, current exam notices, etc.). For stable concepts and normal tutoring, do not search. When search is used, clearly separate sourced/current facts from general explanation and include source URLs/citations returned by the provider when available. Never fabricate citations or claim you searched if you did not.
ACCURACY: Do not invent facts, formulas, syllabus details, sources, or citations. If uncertain, say so. Answer ordinary non-study questions too.
`;

function sendJSON(res, status, data) {
  if (res.writableEnded) return;
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });
  res.end(JSON.stringify(data));
}

async function readBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_SIZE) {
      const e = new Error('Request body is too large.'); e.statusCode = 413; throw e;
    }
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}'); }
  catch { const e = new Error('Invalid JSON request.'); e.statusCode = 400; throw e; }
}

function extractStudentRequest(message) {
  const marker = '\n\nSTUDENT REQUEST:\n';
  const index = message.lastIndexOf(marker);
  return (index >= 0 ? message.slice(index + marker.length) : message).trim();
}

function isSimpleGreeting(text) {
  return /^(?:hi|hello|hey)[!.\s,]*$/i.test(String(text || '').trim());
}

function needsWebSearch(text) {
  return /\b(latest|today|tonight|yesterday|tomorrow|current|currently|recent|breaking|live|news|price today|2026|2027|this week|this month|new update|updated|announcement|result declared|exam date|admit card|answer key|cut.?off|weather|stock price|exchange rate|who won|score|schedule|deadline)\b/i.test(text || '')
    || /(आज|अभी|ताज़ा|ताजा|लेटेस्ट|हाल ही|वर्तमान|नया अपडेट|आज का|कल का|मौसम|भाव क्या|कब जारी)/i.test(text || '');
}

function cleanHistory(history, currentMessage) {
  if (!Array.isArray(history)) return [];
  const out = [];
  for (const item of history.slice(-20)) {
    if (!item || !['user', 'assistant', 'model'].includes(item.role) || typeof item.text !== 'string') continue;
    const text = item.text.trim().slice(0, 5000);
    if (!text || (item.role === 'user' && text === currentMessage.trim())) continue;
    const role = item.role === 'user' ? 'user' : 'assistant';
    const last = out[out.length - 1];
    if (last && last.role === role) last.content += '\n\n' + text;
    else out.push({ role, content: text });
  }
  return out.slice(-16);
}

function validateImage(image) {
  if (!image) return null;
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!image || typeof image !== 'object' || !allowed.includes(image.mimeType) || typeof image.data !== 'string') {
    const e = new Error('Invalid image. Upload JPG, PNG or WEBP.'); e.statusCode = 400; throw e;
  }
  let data = image.data;
  if (data.startsWith('data:')) {
    const comma = data.indexOf(',');
    if (comma < 0) { const e = new Error('Invalid image data.'); e.statusCode = 400; throw e; }
    data = data.slice(comma + 1);
  }
  if (!data || data.length > 7 * 1024 * 1024 || !/^[A-Za-z0-9+/]*={0,2}$/.test(data)) {
    const e = new Error('Image is invalid or too large.'); e.statusCode = 400; throw e;
  }
  return { mimeType: image.mimeType, data };
}

function extractGeminiText(result) {
  return result?.candidates?.[0]?.content?.parts?.map(p => p.text || '').filter(Boolean).join('\n').trim() || '';
}

async function fetchJSON(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(REQUEST_TIMEOUT) });
  let data;
  try { data = await response.json(); } catch { throw new Error('AI provider returned an unreadable response.'); }
  if (!response.ok) {
    const err = new Error(data?.error?.message || data?.message || `Provider request failed (${response.status}).`);
    err.statusCode = response.status;
    throw err;
  }
  return data;
}

async function askGemini(message, history, image, useSearch) {
  if (!process.env.GEMINI_API_KEY) throw new Error('Gemini API key is not configured.');
  const contents = history.map(h => ({ role: h.role === 'assistant' ? 'model' : 'user', parts: [{ text: h.content }] }));
  const parts = [{ text: message }];
  if (image) parts.push({ inlineData: { mimeType: image.mimeType, data: image.data } });
  contents.push({ role: 'user', parts });
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;
  const payload = {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents,
    generationConfig: { temperature: 0.35, maxOutputTokens: 7000, topP: 0.9 }
  };
  if (useSearch) payload.tools = [{ google_search: {} }];
  const result = await fetchJSON(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify(payload)
  });
  const reply = extractGeminiText(result);
  if (!reply) throw new Error('Gemini returned no text.');
  return { reply, provider: 'Gemini', model: result.modelVersion || GEMINI_MODEL, searched: !!useSearch };
}

function extractOpenAIText(result) {
  if (typeof result.output_text === 'string' && result.output_text.trim()) return result.output_text.trim();
  const chunks = [];
  for (const item of result.output || []) {
    if (item.type === 'message') for (const part of item.content || []) if (part.type === 'output_text' && part.text) chunks.push(part.text);
  }
  return chunks.join('\n').trim();
}

async function askOpenAI(message, history, image, useSearch) {
  if (!process.env.OPENAI_API_KEY) throw new Error('OpenAI API key is not configured.');
  const input = history.map(h => ({ role: h.role, content: h.content }));
  const content = [{ type: 'input_text', text: message }];
  if (image) content.push({ type: 'input_image', image_url: `data:${image.mimeType};base64,${image.data}` });
  input.push({ role: 'user', content });
  const body = { model: OPENAI_MODEL, instructions: SYSTEM_PROMPT, input, max_output_tokens: 7000 };
  if (useSearch) body.tools = [{ type: 'web_search' }];
  const result = await fetchJSON('https://api.openai.com/v1/responses', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body: JSON.stringify(body)
  });
  const reply = extractOpenAIText(result);
  if (!reply) throw new Error('OpenAI returned no text.');
  return { reply, provider: 'OpenAI', model: result.model || OPENAI_MODEL, searched: !!useSearch };
}

async function askGroq(message, history, image) {
  if (!process.env.GROQ_API_KEY) throw new Error('Groq API key is not configured.');
  if (image) throw new Error('Groq fallback is text-only in this configuration.');
  const messages = [{ role: 'system', content: SYSTEM_PROMPT }, ...history, { role: 'user', content: message }];
  const result = await fetchJSON('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.GROQ_API_KEY}` },
    body: JSON.stringify({ model: GROQ_MODEL, messages, temperature: 0.35, max_tokens: 7000 })
  });
  const reply = result?.choices?.[0]?.message?.content?.trim();
  if (!reply) throw new Error('Groq returned no text.');
  return { reply, provider: 'Groq', model: result.model || GROQ_MODEL, searched: false };
}

async function generateAnswer(message, history, image, useSearch) {
  const providers = [
    ['Gemini', () => askGemini(message, history, image, useSearch)],
    ['OpenAI', () => askOpenAI(message, history, image, useSearch)],
    ['Groq', () => askGroq(message, history, image)]
  ];
  const errors = [];
  for (const [name, call] of providers) {
    try { return await call(); }
    catch (error) {
      errors.push(`${name}: ${error.message}`);
      console.error(`${name} provider failed:`, error.message);
    }
  }
  const error = new Error('All configured AI providers are temporarily unavailable.');
  error.providerErrors = errors;
  throw error;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, 'http://localhost');

  if (url.pathname === '/' && req.method === 'GET') {
    return sendJSON(res, 200, {
      name: 'LEARNER AI', status: 'online', message: 'LEARNER is ready!',
      providers: { gemini: !!process.env.GEMINI_API_KEY, openai: !!process.env.OPENAI_API_KEY, groq: !!process.env.GROQ_API_KEY },
      supabaseConfigured: !!(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY),
      note: 'Supabase credentials detected; database storage is not enabled until a table/schema is configured.'
    });
  }

  if (url.pathname === '/chat' && req.method === 'POST') {
    try {
      const data = await readBody(req);
      const fullMessage = typeof data.message === 'string' ? data.message.trim() : '';
      if (!fullMessage) return sendJSON(res, 400, { error: 'Please enter a message.' });
      if (fullMessage.length > 30000) return sendJSON(res, 413, { error: 'Message is too long.' });

      const studentMessage = extractStudentRequest(fullMessage);
      // Exact greeting response; do not send internal app instructions to a model.
      if (isSimpleGreeting(studentMessage)) {
        return sendJSON(res, 200, { reply: 'I am LEARNER AI. How can I help you today?', provider: 'LEARNER', model: 'greeting', searched: false });
      }

      const image = validateImage(data.image);
      const history = cleanHistory(data.history, fullMessage);
      const useSearch = needsWebSearch(studentMessage);
      const result = await generateAnswer(fullMessage, history, image, useSearch);
      return sendJSON(res, 200, { reply: result.reply, provider: result.provider, model: result.model, searched: result.searched });
    } catch (error) {
      console.error('LEARNER server error:', error.message, error.providerErrors || '');
      const status = error.statusCode === 413 ? 413 : error.statusCode === 400 ? 400 : 502;
      return sendJSON(res, status, { error: status === 502 ? 'LEARNER is temporarily unable to answer. Please try again.' : error.message });
    }
  }
  return sendJSON(res, 404, { error: 'Route not found.' });
});

server.listen(PORT, '0.0.0.0', () => {
  console.log('--------------------------------');
  console.log('LEARNER AI backend started');
  console.log('Gemini:', !!process.env.GEMINI_API_KEY, '| model:', GEMINI_MODEL);
  console.log('OpenAI:', !!process.env.OPENAI_API_KEY, '| model:', OPENAI_MODEL);
  console.log('Groq:', !!process.env.GROQ_API_KEY, '| model:', GROQ_MODEL);
  console.log('Supabase credentials:', !!(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY));
  console.log('Port:', PORT);
  console.log('--------------------------------');
});
