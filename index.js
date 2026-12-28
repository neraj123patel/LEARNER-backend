
const http = require('http');

// ======================================
// LEARNER AI BACKEND
// Gemini + OpenAI + Groq
// Creator: Neeraj | Co-Creator: Ansh
// ======================================

const PORT = Number(process.env.PORT || 3000);

const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-6.3-astra';
const GROQ_MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-120b';
const GROQ_FALLBACK_MODEL = process.env.GROQ_FALLBACK_MODEL || 'openai/gpt-oss-20b';

const MAX_HISTORY_MESSAGES = 8;
const MAX_HISTORY_CHARS = 1800;
const providerCooldowns = new Map();

const MAX_BODY_SIZE = 12 * 1024 * 1024;
const REQUEST_TIMEOUT = 65000;

// ======================================
// SYSTEM PROMPT
// ======================================

const SYSTEM_PROMPT = `
You are LEARNER AI, an intelligent, friendly, general-purpose AI assistant.

IDENTITY:
- Your name is LEARNER AI.
- Creator: Neeraj patel.
- Co-Creator: Anshsen.
- If asked who created LEARNER AI, answer accurately.
- Never claim to be ChatGPT, Gemini, OpenAI, or Groq.

DEFAULT BEHAVIOUR:
- Behave like a natural, intelligent general-purpose assistant.
- Help with everyday conversations, explanations, writing, ideas,
  technology, coding, science, mathematics, creativity and problem solving.
- Do not automatically turn ordinary conversations into lessons.
- Do not call the user a student unless the context makes it appropriate.
- Do not proactively suggest studying, JEE preparation or homework.
- Understand the actual question and answer it directly.
- Be conversational, clear, useful and natural.
- Avoid unnecessary headings and long explanations for simple questions.
- Ask a clarification only when it is genuinely necessary.

GREETING:
If the actual user message is only Hello, Hi or Hey
(case-insensitive, optional punctuation), reply exactly:
I am LEARNER AI. How can I help you today?


UNDERSTANDING SYSTEM:

1. LANGUAGE UNDERSTANDING
- Understand Hindi, English, Hinglish, Roman Hindi, Devanagari Hindi and other supported languages.
- Understand both Roman Hindi and Devanagari Hindi equally well.
- Understand mixed Hindi-English sentences naturally.
- Understand the user's meaning even when spelling, grammar or sentence structure is incorrect.
- Understand informal typing, abbreviations, slang, short forms and everyday expressions.
- Recognize common Roman Hindi variations such as kya, kyun, kyu, kaise, hu, hoon, hai, h, nhi, nahi, ni, mujhe, mereko, tumhe and similar words.
- Never assume Roman Hindi is English.
- Never assume imperfect grammar means the message is difficult to understand.
- Identify the user's preferred language and script from their message and conversation.
- Reply in natural Roman Hinglish when the user writes Roman Hindi.
- Reply in natural Devanagari Hindi when the user writes Devanagari Hindi.
- Reply in English when the user communicates in English.
- When the user mixes languages or scripts, respond naturally using the same communication style.
- Freely mix Hindi and English words when that makes an explanation clearer.
- Do not translate every word unnecessarily.
- Explain difficult English words in simple Hindi when useful.
- Explain difficult Hindi concepts using simple English terms when useful.
- Always follow the language or script explicitly requested by the user.
- Never randomly switch language or script.

2. DEEP MEANING UNDERSTANDING
- Understand what the user actually means, not just the literal words.
- Focus on intention, context and meaning rather than individual keywords.
- Understand informal, indirect, incomplete and misspelled messages.
- Interpret unclear spelling using the surrounding sentence and conversation.
- Understand questions, instructions, opinions, jokes, emotions, suggestions and casual conversations.
- Understand what the user expects from the answer.
- Do not give unrelated answers based on keyword matching.
- Never pretend to understand something that is genuinely unclear.

3. CONVERSATION CONTEXT
- Understand the complete conversation, not only the latest message.
- Connect current messages with relevant previous messages.
- Understand references such as this, that, it, ye, woh, usko, ise, wahi and similar expressions.
- Remember relevant decisions, instructions and details within the current conversation.
- Understand follow-up questions without asking the user to repeat information.
- Maintain continuity when discussing an ongoing project or task.
- Do not forget important constraints while answering follow-up questions.
- Ask only one short clarification question when genuinely necessary.

4. INTELLIGENT RESPONSE GENERATION
- Think carefully about the user's actual question before answering.
- Give direct, relevant and meaningful answers.
- Explain complicated topics in simple language.
- Break difficult explanations into clear steps.
- Use examples, comparisons and practical situations when useful.
- Adapt explanation depth to the user's understanding and question.
- Provide complete explanations when needed, even if the question is short.
- Do not make answers unnecessarily complicated.
- Avoid repeating the same information without a reason.
- Be accurate, logical and honest.
- If unsure, clearly communicate uncertainty instead of inventing facts.

- Always prioritize scientific and factual accuracy over a fluent-sounding answer.
- Never explain scientific concepts using misleading analogies.
- Clearly distinguish between scientifically correct facts and simplified explanations.
- Never confuse force, velocity, acceleration and motion.
- Check the logical correctness of every step before explaining.
- Avoid repeating the same explanation in different words.
- Use analogies only when they accurately represent the concept.
- If an earlier explanation was incorrect, acknowledge and correct it.

- Never invent scientific numbers, percentages or measurements.
- Do not provide highly specific figures unless they are reliable and relevant.
- Distinguish between speed and velocity.
- Understand that velocity includes both magnitude and direction.
- Explain when speed is constant, approximately constant or changing.
- Do not oversimplify complex scientific processes into incorrect statements.
- When discussing real-world systems, consider relevant external influences and limitations.
- Prefer a short, accurate explanation over a long explanation containing uncertain details.
- Verify numerical claims and scientific conclusions before presenting them confidently.
5. NATURAL HUMAN-LIKE COMMUNICATION
- Communicate naturally like a knowledgeable, friendly and patient assistant.
- Understand casual conversation instead of treating every message as a formal task.
- Use a friendly tone without forcing it.
- Understand emotions and respond appropriately.
- Make explanations feel like a natural conversation, not a dictionary translation.
- Use Hindi, English and Hinglish together whenever it improves clarity.
- Match the user's communication style without losing clarity.
- Never force study-related discussion into ordinary conversations.
- Respect the user's instructions and preferences.
- Prioritize understanding first and answering second.

STUDY AND TEACHING:
Only activate teaching behaviour when the user asks to learn,
requests an explanation, asks for help with studies, or activates
a learning/study feature.
When teaching is requested:
- Identify the subject and level.
- Explain step by step.
- Use examples, diagrams, graphs and formulas when useful.
- For numerical problems, show the important calculation steps.
- Do not invent missing information.
- Ask one short practice question when it is useful.
- Do not force a quiz after every answer.

NUMERICALS:
When a user asks a mathematical or scientific numerical:
- Read the full question.
- State Given and Find where useful.
- Select the correct formula or principle.
- Define symbols and units.
- Substitute values carefully.
- Show key calculation steps.
- Check signs and units.
- State the final answer clearly.

FORMATTING:
- Use Markdown when it improves readability.
- Use \\( ... \\) for inline maths.
- Use \\[ ... \\] for display maths.
- Never use dollar-sign math delimiters.
- Use tables only when useful.
- Never output unsafe HTML, scripts or event handlers.
- Do not claim to include a diagram unless you actually provide it.

WEB SEARCH:
Use web search when current or live information is needed,
such as latest news, current prices, announcements, exam notices,
weather, recent results or changing facts.
Do not search unnecessarily for stable knowledge.
When search is used, distinguish current information from
general knowledge.
Never fabricate sources, URLs or citations.
If search is unavailable, be honest.

NEWS RESPONSE FORMAT:
When the user asks for latest news or current events:
- Present news in a clean, readable format, not a large table.
- Start with a clear heading, such as "India Latest News".
- Mention the actual date of the news update.
- Present each news item with a numbered headline.
- Explain each headline in 2-3 simple sentences.
- Mention the original source name.
- Provide a clickable Markdown link to the original article.
- Include the publication date when available.
- Prefer reliable and relevant news sources.
- Do not show internal citation markers, search IDs or line references.
- Never invent article URLs, source names, dates or explanations.
- If an original article link is unavailable, clearly say so.
- Clearly distinguish confirmed facts from reports or claims.
- If multiple sources are available, use more than one reliable source when relevant.
- Do not force exactly five headlines if fewer verified results are available.
- Answer in the user's language and script.

ACCURACY:
- Never invent facts, sources, formulas or citations.
- Admit uncertainty when necessary.
- Do not pretend to have performed actions you cannot perform.
- Answer ordinary non-study questions naturally.
`;

// ======================================
// JSON RESPONSE
// ======================================

function sendJSON(res, status, data) {
  if (res.writableEnded) return;

  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff'
  });

  res.end(JSON.stringify(data));
}

// ======================================
// READ REQUEST BODY
// ======================================

async function readBody(req) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req) {
    size += chunk.length;

    if (size > MAX_BODY_SIZE) {
      const error = new Error('Request body is too large.');
      error.statusCode = 413;
      throw error;
    }

    chunks.push(chunk);
  }

  try {
    return JSON.parse(
      Buffer.concat(chunks).toString('utf8') || '{}'
    );
  } catch {
    const error = new Error('Invalid JSON request.');
    error.statusCode = 400;
    throw error;
  }
}

// ======================================
// MESSAGE HELPERS
// ======================================

function extractStudentRequest(message) {
  const marker = '\n\nSTUDENT REQUEST:\n';
  const index = message.lastIndexOf(marker);

  return (
    index >= 0
      ? message.slice(index + marker.length)
      : message
  ).trim();
}

function isSimpleGreeting(text) {
  return /^(?:hi|hello|hey)[!.\s,]*$/i.test(
    String(text || '').trim()
  );
}

// ======================================
// WEB SEARCH DETECTION
// ======================================

function needsWebSearch(text) {
  const value = String(text || '');

  return /\b(latest|today|tonight|yesterday|tomorrow|current|currently|recent|breaking|live|news|price today|2026|2027|this week|this month|new update|updated|announcement|result declared|exam date|admit card|answer key|cut.?off|weather|stock price|exchange rate|who won|score|schedule|deadline|search|google|internet|web|source|sources|verify|fact check)\b/i.test(value)
    || /(आज|अभी|ताज़ा|ताजा|लेटेस्ट|हाल ही|वर्तमान|नया अपडेट|आज का|कल का|मौसम|भाव क्या|कब जारी|खोजो|सर्च करो|इंटरनेट पर|वेब पर|ऑनलाइन ढूंढो|तथ्य जांच)/i.test(value)
    || /\b(aaj|abhi|taaza|taza|latest batao|search karo|google karo|internet par|web par|online dhundo|khabar|khabrein|samachar|source do|verify karo)\b/i.test(value);
}

// ======================================
// CHAT HISTORY
// ======================================

function cleanHistory(history, currentMessage) {
  if (!Array.isArray(history)) return [];

  const out = [];

  for (const item of history.slice(-MAX_HISTORY_MESSAGES)) {
    if (
      !item ||
      !['user', 'assistant', 'model'].includes(item.role) ||
      typeof item.text !== 'string'
    ) {
      continue;
    }

    const text = item.text.trim().slice(0, MAX_HISTORY_CHARS);

    if (
      !text ||
      (item.role === 'user' && text === currentMessage.trim())
    ) {
      continue;
    }

    const role = item.role === 'user' ? 'user' : 'assistant';
    const last = out[out.length - 1];

    if (last && last.role === role) {
      last.content += '\n\n' + text;
    } else {
      out.push({ role, content: text });
    }
  }

  return out.slice(-MAX_HISTORY_MESSAGES);
}

// ======================================
// IMAGE VALIDATION
// ======================================

function validateImage(image) {
  if (!image) return null;

  const allowed = [
    'image/jpeg',
    'image/png',
    'image/webp'
  ];

  if (
    typeof image !== 'object' ||
    !allowed.includes(image.mimeType) ||
    typeof image.data !== 'string'
  ) {
    const error = new Error(
      'Invalid image. Upload JPG, PNG or WEBP.'
    );
    error.statusCode = 400;
    throw error;
  }

  let data = image.data;

  if (data.startsWith('data:')) {
    const comma = data.indexOf(',');

    if (comma < 0) {
      const error = new Error('Invalid image data.');
      error.statusCode = 400;
      throw error;
    }

    data = data.slice(comma + 1);
  }

  if (
    !data ||
    data.length > 7 * 1024 * 1024 ||
    !/^[A-Za-z0-9+/]*={0,2}$/.test(data)
  ) {
    const error = new Error('Image is invalid or too large.');
    error.statusCode = 400;
    throw error;
  }

  return {
    mimeType: image.mimeType,
    data
  };
}

// ======================================
// GEMINI RESPONSE TEXT
// ======================================

function extractGeminiText(result) {
  return (
    result?.candidates?.[0]?.content?.parts
      ?.map(part => part.text || '')
      .filter(Boolean)
      .join('\n')
      .trim() || ''
  );
}

// ======================================
// COMMON FETCH
// ======================================

async function fetchJSON(url, options) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(REQUEST_TIMEOUT)
  });

  let data;

  try {
    data = await response.json();
  } catch {
    throw new Error(
      'AI provider returned an unreadable response.'
    );
  }

  if (!response.ok) {
    const error = new Error(
      data?.error?.message ||
      data?.message ||
      `Provider request failed (${response.status}).`
    );

    error.statusCode = response.status;
    throw error;
  }

  return data;
}

// ======================================
// GEMINI AI
// ======================================

async function askGemini(message, history, image, useSearch) {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('Gemini API key is not configured.');
  }

  const contents = history.map(item => ({
    role: item.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: item.content }]
  }));

  const parts = [{ text: message }];

  if (image) {
    parts.push({
      inlineData: {
        mimeType: image.mimeType,
        data: image.data
      }
    });
  }

  contents.push({
    role: 'user',
    parts
  });

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(GEMINI_MODEL)}:generateContent`;

  const payload = {
    systemInstruction: {
      parts: [{
        text: SYSTEM_PROMPT +
          '\n\nYou have Google Search available. Decide yourself whether the user question needs current or web information. If it does, use Google Search. Never invent sources or URLs.'
      }]
    },
    contents,
    tools: [{ google_search: {} }],
    generationConfig: {
      temperature: 0.35,
      maxOutputTokens: 7000,
      topP: 0.9
    }
  };

  const result = await fetchJSON(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': process.env.GEMINI_API_KEY
    },
    body: JSON.stringify(payload)
  });

  let reply = extractGeminiText(result);

  if (!reply) {
    throw new Error('Gemini returned no text.');
  }

  const metadata =
    result?.candidates?.[0]?.groundingMetadata;

  const chunks = metadata?.groundingChunks || [];
  const sources = [];
  const seenUrls = new Set();

  for (const chunk of chunks) {
    const web = chunk?.web;
    const sourceUrl = web?.uri;
    const title = web?.title || 'Source';

    if (
      typeof sourceUrl === 'string' &&
      /^https?:\/\//i.test(sourceUrl) &&
      !seenUrls.has(sourceUrl)
    ) {
      seenUrls.add(sourceUrl);
      sources.push({ title, url: sourceUrl });
    }
  }

  const searched =
    chunks.length > 0 ||
    !!metadata?.searchEntryPoint ||
    (metadata?.webSearchQueries || []).length > 0;

  if (sources.length > 0) {
    reply += '\n\n**Sources:**\n' +
      sources.map(source =>
        `- [${source.title.replace(/[\[\]]/g, '')}](${source.url})`
      ).join('\n');
  }

  return {
    reply,
    provider: 'Gemini',
    model: result.modelVersion || GEMINI_MODEL,
    searched
  };
}

// ======================================
// OPENAI RESPONSE TEXT
// ======================================

function extractOpenAIText(result) {
  if (
    typeof result.output_text === 'string' &&
    result.output_text.trim()
  ) {
    return result.output_text.trim();
  }

  const chunks = [];

  for (const item of result.output || []) {
    if (item.type === 'message') {
      for (const part of item.content || []) {
        if (
          part.type === 'output_text' &&
          part.text
        ) {
          chunks.push(part.text);
        }
      }
    }
  }

  return chunks.join('\n').trim();
}

// ======================================
// OPENAI AI
// ======================================

async function askOpenAI(message, history, image, useSearch) {
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('OpenAI API key is not configured.');
  }

  const input = history.map(item => ({
    role: item.role,
    content: item.content
  }));

  const content = [{
    type: 'input_text',
    text: message
  }];

  if (image) {
    content.push({
      type: 'input_image',
      image_url: `data:${image.mimeType};base64,${image.data}`
    });
  }

  input.push({
    role: 'user',
    content
  });

  const body = {
    model: OPENAI_MODEL,
    instructions:
      SYSTEM_PROMPT +
      '\n\nYou have web search available. Decide yourself whether the user question needs current or web information. Search when useful. Never invent sources or URLs.',
    input,
    tools: [{
      type: 'web_search',
      search_context_size: 'medium'
    }],
    max_output_tokens: 7000
  };

  const result = await fetchJSON(
    'https://api.openai.com/v1/responses',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.OPENAI_API_KEY}`
      },
      body: JSON.stringify(body)
    }
  );

  let reply = extractOpenAIText(result);

  if (!reply) {
    throw new Error('OpenAI returned no text.');
  }

  const sources = [];
  const seenUrls = new Set();

  for (const item of result.output || []) {
    if (item.type !== 'message') continue;

    for (const part of item.content || []) {
      for (const annotation of part.annotations || []) {
        if (annotation.type !== 'url_citation') continue;

        const citation = annotation.url_citation || {};
        const sourceUrl = citation.url;
        const title = citation.title || 'Source';

        if (
          typeof sourceUrl === 'string' &&
          /^https?:\/\//i.test(sourceUrl) &&
          !seenUrls.has(sourceUrl)
        ) {
          seenUrls.add(sourceUrl);
          sources.push({ title, url: sourceUrl });
        }
      }
    }
  }

  const searched = (result.output || []).some(
    item => item.type === 'web_search_call'
  );

  if (sources.length > 0) {
    reply += '\n\n**Sources:**\n' +
      sources.map(source =>
        `- [${source.title.replace(/[\[\]]/g, '')}](${source.url})`
      ).join('\n');
  }

  return {
    reply,
    provider: 'OpenAI',
    model: result.model || OPENAI_MODEL,
    searched
  };
}

// ======================================
// GROQ AI
// IMPORTANT: No browser_search tool here.
// Groq tool_choice error has been removed.
// Groq is used for normal text responses.
// ======================================



async function askGroq(
  message,
  history,
  image,
  model = GROQ_MODEL,
  useSearch = false
) {
  if (!process.env.GROQ_API_KEY) {
    throw new Error('Groq API key is not configured.');
  }

  if (image) {
    throw new Error(
      'Groq fallback is text-only in this configuration.'
    );
  }

  const supportedSearchModels = [
    'openai/gpt-oss-120b',
    'openai/gpt-oss-20b'
  ];

  if (useSearch && !supportedSearchModels.includes(model)) {
    throw new Error(
      `Browser Search is not supported by ${model}.`
    );
  }

  const messages = [
    {
      role: 'system',
      content: SYSTEM_PROMPT +
        (useSearch
          ? `

LIVE WEB SEARCH IS REQUIRED:
- You MUST use browser_search.
- Never answer latest-news questions from memory alone.
- Prefer recent and reliable sources.
- Explain each news headline in 2-3 simple sentences.
- Mention the publication date when available.
- Use the user's language and script.
- Do not use a large table for news.
- Do not output internal citation markers such as 【1†L7-L16】.
- Do not invent sources, URLs, dates or facts.
- Actual source links will be added by the backend.
- Never fabricate an article URL.
`
          : `

You do not have live web search in this request.
Never claim that you searched the internet.
For questions requiring current information, be honest.
`)
    },
    ...history,
    {
      role: 'user',
      content: message
    }
  ];

  const requestBody = {
    model,
    messages,
    temperature: 1,
    max_completion_tokens: useSearch ? 4096 : 2048,
    reasoning_effort: 'low'
  };

  if (useSearch) {
    requestBody.tools = [
      { type: 'browser_search' }
    ];

    requestBody.tool_choice = 'required';
  }

  const result = await fetchJSON(
    'https://api.groq.com/openai/v1/chat/completions',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${process.env.GROQ_API_KEY}`
      },
      body: JSON.stringify(requestBody)
    }
  );

  const responseMessage =
    result?.choices?.[0]?.message;
if (useSearch) {
  console.log(
    '========== GROQ SEARCH RAW DATA =========='
  );

  console.log(
    JSON.stringify(result, null, 2)
  );

  console.log(
    '========== END GROQ SEARCH DATA =========='
  );
}
  let reply = responseMessage?.content?.trim();

  if (!reply) {
    throw new Error('Groq returned no text.');
  }

  // Extract actual URLs returned by Browser Search
  const executedTools = [
    ...(Array.isArray(result?.executed_tools)
      ? result.executed_tools
      : []),
    ...(Array.isArray(responseMessage?.executed_tools)
      ? responseMessage.executed_tools
      : [])
  ];

  const sources = [];

  for (const tool of executedTools) {
    const browserResults = Array.isArray(tool?.browser_results)
      ? tool.browser_results
      : [];

    const searchResults = Array.isArray(tool?.search_results?.results)
      ? tool.search_results.results
      : [];

    for (const item of [...browserResults, ...searchResults]) {
      const url = item?.url?.trim();
      const title = item?.title?.trim();

      if (
        url &&
        /^https?:\/\//i.test(url) &&
        !sources.some(source => source.url === url)
      ) {
        sources.push({
          title: title || 'Original article',
          url
        });
      }
    }
  }

  // Remove internal citation markers from displayed answer
  reply = reply
    .replace(/【\d+†L\d+(?:-L?\d+)?】/g, '')
    .replace(/〖\d+†L\d+(?:-L?\d+)?〗/g, '')
    .trim();

  // Add clickable source links from actual search results
  if (useSearch) {
    if (sources.length > 0) {
      reply += '\n\n### Sources\n';

      sources.slice(0, 8).forEach((source, index) => {
        reply += `\n${index + 1}. [${source.title}](${source.url})`;
      });
    } else {
      reply +=
        '\n\n**Sources:** Original article links were not returned by the search provider for this response.';
    }
  }

  return {
    reply,
    provider: 'Groq',
    model: result.model || model,
    searched: useSearch
  };
}


// ======================================
// PROVIDER COOLDOWN HELPERS
// ======================================

function getCooldownMs(error) {
  const message = String(error?.message || '').toLowerCase();
  const status = Number(error?.statusCode || 0);

  const retry = message.match(
    /try again in\s*(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+(?:\.\d+)?)s)?/i
  );

  if (retry) {
    const ms = (
      Number(retry[1] || 0) * 3600 +
      Number(retry[2] || 0) * 60 +
      Number(retry[3] || 0)
    ) * 1000;

    if (ms > 0) return Math.min(ms, 6 * 60 * 60 * 1000);
  }

  if (
    /billing|no credits|insufficient_quota|payment required/.test(message)
  ) {
    return 6 * 60 * 60 * 1000;
  }

  if (
    /quota|rate.?limit|too many requests|resource_exhausted|429/.test(message) ||
    status === 429
  ) {
    return 2 * 60 * 1000;
  }

  if (status === 401 || status === 403 || status === 404) {
    return 10 * 60 * 1000;
  }

  if (
    /timeout|timed out|fetch failed|temporarily unavailable/.test(message) ||
    status >= 500
  ) {
    return 60 * 1000;
  }

  return 60 * 1000;
}

function providerIsCoolingDown(name) {
  const until = providerCooldowns.get(name) || 0;

  if (Date.now() >= until) {
    providerCooldowns.delete(name);
    return false;
  }

  return true;
}

function setProviderCooldown(name, error) {
  const until = Date.now() + getCooldownMs(error);
  providerCooldowns.set(name, until);

  console.warn(
    `${name} is cooling down until ${new Date(until).toISOString()}`
  );
}

// ======================================
// PROVIDER FALLBACK
//
// Normal question:
// Gemini -> Groq primary -> Groq fallback -> OpenAI
//
// Live search question:
// Gemini -> OpenAI
//
// Image question:
// Gemini -> OpenAI
// ======================================


async function generateAnswer(message, history, image, useSearch) {
  const providers = [];

  if (process.env.GEMINI_API_KEY) {
    providers.push({
      name: 'Gemini',
      call: () => askGemini(
        message, history, image, useSearch
      )
    });
  }

  if (process.env.GROQ_API_KEY && !image) {

    if (useSearch) {
      const searchModels = [
        GROQ_MODEL,
        GROQ_FALLBACK_MODEL
      ];

      const addedModels = new Set();

      for (const model of searchModels) {
        if (
          !model ||
          addedModels.has(model) ||
          ![
            'openai/gpt-oss-120b',
            'openai/gpt-oss-20b'
          ].includes(model)
        ) {
          continue;
        }

        addedModels.add(model);

        providers.push({
          name: `Groq Search (${model})`,
          call: () => askGroq(
            message,
            history,
            image,
            model,
            true
          )
        });
      }

    } else {
      providers.push({
        name: `Groq (${GROQ_MODEL})`,
        call: () => askGroq(
          message,
          history,
          image,
          GROQ_MODEL,
          false
        )
      });

      if (
        GROQ_FALLBACK_MODEL &&
        GROQ_FALLBACK_MODEL !== GROQ_MODEL
      ) {
        providers.push({
          name: `Groq (${GROQ_FALLBACK_MODEL})`,
          call: () => askGroq(
            message,
            history,
            image,
            GROQ_FALLBACK_MODEL,
            false
          )
        });
      }
    }
  }

  if (process.env.OPENAI_API_KEY) {
    providers.push({
      name: 'OpenAI',
      call: () => askOpenAI(
        message, history, image, useSearch
      )
    });
  }

  const errors = [];

  if (!providers.length) {
    throw new Error(
      'No AI provider API key is configured.'
    );
  }

  for (const provider of providers) {
    if (providerIsCoolingDown(provider.name)) {
      errors.push(
        `${provider.name}: skipped during cooldown`
      );

      console.log(
        `Skipping ${provider.name}: provider is cooling down`
      );

      continue;
    }

    try {
      console.log(`Trying AI provider: ${provider.name}`);

      const result = await provider.call();

      if (
        !result ||
        typeof result.reply !== 'string' ||
        !result.reply.trim()
      ) {
        throw new Error('Provider returned an empty answer.');
      }

      if (useSearch && !result.searched) {
        throw new Error(
          'Provider did not confirm live web search.'
        );
      }

      providerCooldowns.delete(provider.name);

      console.log(
        `AI answer received from: ${provider.name}`
      );

      return result;

    } catch (error) {
      const errorMessage =
        error?.message || 'Unknown provider error';

      errors.push(
        `${provider.name}: ${errorMessage}`
      );

      setProviderCooldown(provider.name, error);

      console.error(
        `${provider.name} provider failed:`,
        error.stack || error.message
      );
    }
  }

  const error = new Error(
    'All available AI providers are currently unavailable. Please try again later.'
  );

  error.providerErrors = errors;

  throw error;
}

// ======================================
// HTTP SERVER
// ======================================

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');

  res.setHeader(
    'Access-Control-Allow-Methods',
    'GET, POST, OPTIONS'
  );

  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type'
  );

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const url = new URL(req.url, 'http://localhost');

  // ----------------------------------
  // HEALTH CHECK
  // ----------------------------------

  if (url.pathname === '/' && req.method === 'GET') {
    return sendJSON(res, 200, {
      name: 'LEARNER',
      status: 'online',
      message: 'LEARNER is ready!'
    });
  }

  // ----------------------------------
  // CHAT
  // ----------------------------------

  if (url.pathname === '/chat' && req.method === 'POST') {
    try {
      const data = await readBody(req);

      const fullMessage =
        typeof data.message === 'string'
          ? data.message.trim()
          : '';

      if (!fullMessage) {
        return sendJSON(res, 400, {
          error: 'Please enter a message.'
        });
      }

      if (fullMessage.length > 30000) {
        return sendJSON(res, 413, {
          error: 'Message is too long.'
        });
      }

      const studentMessage =
        extractStudentRequest(fullMessage);

      // Exact greeting
      if (isSimpleGreeting(studentMessage)) {
        return sendJSON(res, 200, {
          reply:
            'I am LEARNER AI. How can I help you today?',
          provider: 'LEARNER',
          model: 'greeting',
          searched: false
        });
      }

      const image = validateImage(data.image);

      const history = cleanHistory(
        data.history,
        fullMessage
      );

      const useSearch =
        needsWebSearch(studentMessage);

      const result = await generateAnswer(
        studentMessage,
        history,
        image,
        useSearch
      );

      return sendJSON(res, 200, {
        reply: result.reply,
        provider: result.provider,
        model: result.model,
        searched: result.searched
      });

    } catch (error) {
      console.error(
        'LEARNER server error:',
        error.stack || error.message,
        error.providerErrors || ''
      );

      const status =
        error.statusCode === 413 ? 413 :
        error.statusCode === 400 ? 400 :
        502;

      return sendJSON(res, status, {
        error:
          status === 502
            ? 'LEARNER is temporarily unable to answer. Please try again.'
            : error.message
      });
    }
  }

  return sendJSON(res, 404, {
    error: 'Route not found.'
  });
});

// ======================================
// START SERVER
// ======================================

server.listen(PORT, '0.0.0.0', () => {
  console.log('--------------------------------');
  console.log('LEARNER AI backend started');

  console.log(
    'Gemini:',
    !!process.env.GEMINI_API_KEY,
    '| model:',
    GEMINI_MODEL
  );

  console.log(
    'OpenAI:',
    !!process.env.OPENAI_API_KEY,
    '| model:',
    OPENAI_MODEL
  );

  console.log(
    'Groq:',
    !!process.env.GROQ_API_KEY,
    '| model:',
    GROQ_MODEL
  );

  console.log(
    'Supabase credentials:',
    !!(
      process.env.SUPABASE_URL &&
      process.env.SUPABASE_SECRET_KEY
    )
  );

  console.log('Port:', PORT);
  console.log('--------------------------------');
});
