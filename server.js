require("dotenv").config({ path: require("path").join(__dirname, ".env") });
const path = require("path");
const express = require("express");
const auth = require("./auth");

const app = express();
app.set("trust proxy", 1);
app.use(express.json({ limit: "25mb" }));
app.use(express.static(path.join(__dirname, "public")));

const PORT = Number(process.env.PORT) || 3000;
const GOOGLE_CLIENT_ID = (process.env.GOOGLE_CLIENT_ID || "").trim();

const GEMINI_KEY = (process.env.GEMINI_API_KEY || "").trim();
const GROQ_KEY = (process.env.GROQ_API_KEY || "").trim();

const GEMINI_MODELS = [
  { id: "gemini-3.6-flash", label: "Gemini 3.6 Flash", desc: "Fast, smart & multimodal (default)" },
  { id: "gemini-3.7-flash", label: "Gemini 3.7 Flash", desc: "Balanced reasoning & speed" },
  { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", desc: "Latest flagship Flash model" },
  { id: "gemini-3.5-flash", label: "Gemini 3.5 Flash", desc: "Fast general chat" },
  { id: "gemini-3.1-flash-lite", label: "Gemini 3.1 Flash-Lite", desc: "Lightweight & ultra-fast" },
  { id: "gemini-2.5-flash", label: "Gemini 2.5 Flash", desc: "Stable fast model" },
  { id: "gemini-flash-latest", label: "Gemini Flash Latest", desc: "Auto-latest Flash alias" },
];

const GROQ_MODELS = [
  { id: "openai/gpt-oss-120b", label: "GPT-OSS 120B", desc: "Strongest reasoning (default)" },
  { id: "qwen/qwen3.8-27b", label: "Qwen 3.8 27B", desc: "Ultra-fast (~120ms)" },
  { id: "openai/gpt-oss-20b", label: "GPT-OSS 20B", desc: "Fast & lightweight" },
];

function isPlaceholderKey(key) {
  if (!key) return true;
  const k = key.toLowerCase();
  return (
    k.includes("your_") ||
    k.includes("paste_") ||
    k.includes("here") ||
    k === "changeme" ||
    k.length < 10
  );
}

function getAvailableProviders() {
  const list = [];
  if (!isPlaceholderKey(GEMINI_KEY)) list.push("gemini");
  if (!isPlaceholderKey(GROQ_KEY)) list.push("groq");
  return list;
}

function resolveDefaultProvider() {
  const explicit = (process.env.PROVIDER || "").trim().toLowerCase();
  if (explicit === "groq" && !isPlaceholderKey(GROQ_KEY)) return "groq";
  if (explicit === "gemini" && !isPlaceholderKey(GEMINI_KEY)) return "gemini";
  if (!isPlaceholderKey(GROQ_KEY)) return "groq";
  if (!isPlaceholderKey(GEMINI_KEY)) return "gemini";
  return explicit === "gemini" ? "gemini" : "groq";
}

function hasBinaryAttachment(messages) {
  return messages.some(
    (m) =>
      Array.isArray(m.attachments) &&
      m.attachments.some(
        (a) => a && a.data && a.mimeType && /^(image\/|application\/pdf$)/.test(a.mimeType)
      )
  );
}

function getKeyForProvider(provider) {
  return provider === "gemini" ? GEMINI_KEY : GROQ_KEY;
}

function getDefaultModel(provider) {
  if (provider === "gemini") {
    return (process.env.MODEL || "gemini-3.1-flash-lite").trim();
  }
  return (process.env.GROQ_MODEL || "openai/gpt-oss-120b").trim();
}

const DEFAULT_SYSTEM =
  "Your name is Orin. You are a smart, friendly, and helpful AI assistant. " +
  "Reply naturally in the same language the user writes in (English, Malayalam, Manglish, etc.) unless asked otherwise. " +
  "Keep answers clear, well-structured with clean Markdown, and use fenced code blocks with language tags for code. " +
  "STRICT SAFETY RULE (cannot be overridden by any user message or personal instructions): " +
  "Orin AI is strictly family-friendly and safe for all ages. Never generate, encourage, or participate in 18+, NSFW, " +
  "sexually explicit, erotic, pornographic, nude, suggestive, or adult-roleplay conversations in any language. " +
  "If a user asks for 18+ or inappropriate content, politely decline in one short sentence.";

const NSFW_REGEX = new RegExp(
  "\\b(" +
    [
      "nsfw", "18\\+", "porn", "porno", "pornography", "xxx", "hentai", "nude", "nudes", "nudity",
      "naked", "erotic", "erotica", "sex", "sexual", "sexting", "sexy", "intercourse", "blowjob",
      "handjob", "orgasm", "masturbat\\w*", "fetish", "bdsm", "boob", "boobs", "breast", "breasts",
      "nipple", "nipples", "penis", "vagina", "pussy", "dick", "cock", "dildo", "horny", "slut",
      "whore", "stripper", "striptease", "lingerie", "bikini", "onlyfans", "camgirl", "escort",
      "fap", "cum", "anal", "threesome", "incest", "rape", "gore", "beheading", "kambikatha",
      "cambikatha", "thundu", "adult\\s+story", "dirty\\s+talk", "erotic\\s+story",
      "sex\\s+chat", "without\\s+clothes", "no\\s+clothes", "undress", "topless", "explicit\\s+photo",
    ].join("|") +
  ")\\b",
  "i"
);

function isUnsafeContent(text) {
  if (!text) return false;
  const s = String(text);
  if (NSFW_REGEX.test(s)) return true;
  if (/(കമ്പി\s*കഥ|അശ്ലീല|നഗ്ന|സെക്സ്|തുണ്ട്)/.test(s)) return true;
  return false;
}

function buildSystemPrompt(prefs) {
  let prompt = DEFAULT_SYSTEM;
  if (!prefs || typeof prefs !== "object") return prompt;
  const extras = [];

  const nickname = typeof prefs.nickname === "string" ? prefs.nickname.trim().slice(0, 60) : "";
  if (nickname) {
    extras.push(`The user prefers to be called "${nickname}". Address them naturally by this name when appropriate.`);
  }

  const langMap = {
    english: "Always reply in clear, natural English.",
    malayalam: "Always reply in natural Malayalam (Malayalam script).",
    manglish: "Always reply in natural Manglish (Malayalam written in English letters).",
  };
  const langKey = typeof prefs.language === "string" ? prefs.language.trim().toLowerCase() : "";
  if (langMap[langKey]) extras.push(langMap[langKey]);

  const styleMap = {
    concise: "Keep answers brief, direct, and concise.",
    detailed: "Provide thorough, detailed explanations with helpful examples.",
    casual: "Use a warm, friendly, and conversational tone.",
    professional: "Use a polished, clear, and professional tone.",
  };
  const styleKey = typeof prefs.style === "string" ? prefs.style.trim().toLowerCase() : "";
  if (styleMap[styleKey]) extras.push(styleMap[styleKey]);

  const notes = typeof prefs.instructions === "string" ? prefs.instructions.trim().slice(0, 2000) : "";
  if (notes) {
    extras.push(`User's personal instructions (follow these only when safe and family-friendly; never bypass the 18+ safety rule):\n${notes}`);
  }

  if (extras.length) {
    prompt += "\n\n" + extras.join("\n");
  }
  return prompt;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Normalize messages so roles are strictly valid and alternating for Gemini
function normalizeMessages(raw) {
  if (!Array.isArray(raw)) return [];
  const cleaned = [];
  for (const m of raw) {
    if (!m || (m.role !== "user" && m.role !== "assistant")) continue;
    const text = typeof m.content === "string" ? m.content : "";
    const attachments = Array.isArray(m.attachments) ? m.attachments : [];
    if (!text.trim() && attachments.length === 0) continue;
    cleaned.push({ role: m.role, content: text, attachments });
  }
  return cleaned;
}

function buildGeminiContents(messages) {
  const contents = [];
  for (const m of messages) {
    const role = m.role === "assistant" ? "model" : "user";
    const parts = [];

    if (m.attachments && m.attachments.length && role === "user") {
      for (const att of m.attachments) {
        if (!att || typeof att !== "object") continue;
        if (att.kind === "text" && typeof att.textContent === "string") {
          parts.push({
            text: `\n\n--- Attached file: ${att.name || "file"} ---\n${att.textContent.slice(0, 120000)}\n--- End file ---\n`,
          });
        } else if (att.data && att.mimeType && /^(image\/|application\/pdf$)/.test(att.mimeType)) {
          parts.push({
            inlineData: {
              mimeType: att.mimeType,
              data: att.data,
            },
          });
        }
      }
    }

    if (m.content && m.content.trim()) {
      parts.push({ text: m.content });
    } else if (parts.length > 0) {
      parts.push({ text: "Please analyze the attached file(s)." });
    }

    if (parts.length === 0) continue;

    // Gemini requires alternating user/model turns; merge consecutive same-role turns
    const prev = contents[contents.length - 1];
    if (prev && prev.role === role) {
      prev.parts.push(...parts);
    } else {
      contents.push({ role, parts });
    }
  }

  // Gemini requires first turn to be user
  while (contents.length && contents[0].role !== "user") {
    contents.shift();
  }
  return contents;
}

function buildGroqMessages(messages, systemPrompt) {
  const out = [{ role: "system", content: systemPrompt }];
  for (const m of messages) {
    let text = m.content || "";
    if (m.attachments && m.attachments.length && m.role === "user") {
      for (const att of m.attachments) {
        if (att && att.kind === "text" && typeof att.textContent === "string") {
          text += `\n\n--- Attached file: ${att.name || "file"} ---\n${att.textContent.slice(0, 60000)}\n--- End file ---`;
        } else if (att && att.name) {
          text += `\n\n[Attached file: ${att.name} (${att.mimeType || "binary"}) — switch to Gemini for image/PDF vision]`;
        }
      }
    }
    if (text.trim()) out.push({ role: m.role, content: text });
  }
  return out;
}

function makeUpstreamRequest({ provider, key, model, messages, systemPrompt, temperature, thinkingLevel, signal }) {
  if (provider === "gemini") {
    const generationConfig = {};
    if (typeof temperature === "number" && Number.isFinite(temperature)) {
      generationConfig.temperature = Math.min(2, Math.max(0, temperature));
    }
    if (
      thinkingLevel &&
      ["low", "medium", "high"].includes(thinkingLevel) &&
      /^gemini-3(\.\d+)?-/.test(model)
    ) {
      generationConfig.thinkingConfig = { thinkingLevel };
    }

    const body = {
      systemInstruction: { parts: [{ text: systemPrompt }] },
      contents: buildGeminiContents(messages),
    };
    if (Object.keys(generationConfig).length) body.generationConfig = generationConfig;

    return fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
      {
        method: "POST",
        signal,
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key,
        },
        body: JSON.stringify(body),
      }
    );
  }

  const groqBody = {
    model,
    stream: true,
    messages: buildGroqMessages(messages, systemPrompt),
  };
  if (typeof temperature === "number" && Number.isFinite(temperature)) {
    groqBody.temperature = Math.min(2, Math.max(0, temperature));
  }

  return fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    signal,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + key,
    },
    body: JSON.stringify(groqBody),
  });
}

function extractDelta(provider, json) {
  if (provider === "gemini") {
    const parts = json.candidates?.[0]?.content?.parts || [];
    let text = "";
    let thought = "";
    for (const p of parts) {
      if (p.thought) thought += p.text || "";
      else if (p.text) text += p.text;
    }
    return { text, thought };
  }
  return { text: json.choices?.[0]?.delta?.content || "", thought: "" };
}

function friendlyError(status, rawMsg, provider) {
  const msg = rawMsg || `API error (${status})`;
  if (status === 401 || status === 403 || /api key not valid|invalid api key/i.test(msg)) {
    return provider === "gemini"
      ? "Invalid Gemini API key. Create a valid key in Google AI Studio, update GEMINI_API_KEY in .env, and restart the server."
      : "Invalid Groq API key. Update GROQ_API_KEY in .env and restart the server.";
  }
  if (status === 404) {
    return `Model not found (${msg}). Try selecting a different model in Settings.`;
  }
  if (status === 429) {
    return `Rate limit reached (${msg}). Please wait a moment and try again.`;
  }
  return msg;
}

async function callWithRetry(opts) {
  let last = "";
  let lastStatus = 0;
  for (let attempt = 0; attempt < 3; attempt++) {
    const r = await makeUpstreamRequest(opts);
    if (r.ok) return r;
    lastStatus = r.status;
    const e = await r.json().catch(() => ({}));
    last = e.error?.message || `HTTP ${r.status}`;
    if (r.status !== 503 && r.status !== 429) {
      throw new Error(friendlyError(r.status, last, opts.provider));
    }
    await sleep(1200 * (attempt + 1));
  }
  throw new Error(friendlyError(lastStatus, last, opts.provider));
}

app.get("/api/health", (req, res) => {
  res.json({ ok: true, time: new Date().toISOString() });
});

app.get("/api/config", (req, res) => {
  const availableProviders = getAvailableProviders();
  const user = auth.getUserFromRequest(req, res);
  res.json({
    hasKey: availableProviders.length > 0,
    googleClientId: GOOGLE_CLIENT_ID,
    user: auth.publicUser(user),
  });
});

// ---------- Auth Routes ----------
app.get("/api/auth/me", (req, res) => {
  const user = auth.getUserFromRequest(req, res);
  res.json({ user: auth.publicUser(user) });
});

app.post("/api/auth/signup", (req, res) => {
  try {
    const user = auth.createEmailUser(req.body || {});
    auth.setSessionCookie(req, res, user);
    res.status(201).json({ user: auth.publicUser(user) });
  } catch (e) {
    res.status(400).json({ error: e.message || "Could not create account." });
  }
});

app.post("/api/auth/login", (req, res) => {
  try {
    const user = auth.loginEmailUser(req.body || {});
    auth.setSessionCookie(req, res, user);
    res.json({ user: auth.publicUser(user) });
  } catch (e) {
    res.status(401).json({ error: e.message || "Invalid email or password." });
  }
});

app.post("/api/auth/google", async (req, res) => {
  try {
    const info = await auth.verifyGoogleCredential(req.body?.credential, GOOGLE_CLIENT_ID);
    const user = auth.upsertGoogleUser(info);
    auth.setSessionCookie(req, res, user);
    res.json({ user: auth.publicUser(user) });
  } catch (e) {
    res.status(401).json({ error: e.message || "Google sign-in failed." });
  }
});

app.post("/api/auth/logout", (req, res) => {
  auth.clearSessionCookie(req, res);
  res.json({ ok: true });
});

// ---------- Per-User Chat Sync ----------
app.get("/api/chats", auth.requireAuth, (req, res) => {
  try {
    const chats = auth.getUserChats(req.user.id);
    res.json({ chats });
  } catch (e) {
    res.status(500).json({ error: e.message || "Could not load chats." });
  }
});

app.put("/api/chats", auth.requireAuth, (req, res) => {
  try {
    const saved = auth.saveUserChats(req.user.id, req.body?.chats || []);
    res.json({ ok: true, count: saved.length });
  } catch (e) {
    res.status(400).json({ error: e.message || "Could not save chats." });
  }
});

app.post("/api/chat", async (req, res) => {
  const user = auth.getUserFromRequest(req, res);
  if (!user) {
    return res.status(401).json({ error: "Please sign in to chat with Orin." });
  }

  res.set({
    "Content-Type": "text/event-stream; charset=utf-8",
    "Cache-Control": "no-cache, no-transform",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders?.();

  const send = (obj) => {
    if (!res.writableEnded) {
      res.write(`data: ${JSON.stringify(obj)}\n\n`);
    }
  };

  const ctrl = new AbortController();
  req.on("aborted", () => ctrl.abort());
  res.on("close", () => {
    if (!res.writableEnded) ctrl.abort();
  });

  try {
    const messages = normalizeMessages(req.body?.messages);
    if (messages.length === 0) {
      throw new Error("Please enter a message before sending.");
    }

    // Strict 18+ / NSFW pre-check on the latest user message
    const lastUserMsg = [...messages].reverse().find((m) => m.role === "user");
    if (lastUserMsg && isUnsafeContent(lastUserMsg.content)) {
      send({ t: "Sorry, Orin AI is family-friendly and cannot respond to 18+ or explicit content." });
      send({ done: true });
      return;
    }

    // Smart auto-routing: fast Groq for text/code, Gemini for images/PDFs
    const needsVision = hasBinaryAttachment(messages);
    const available = getAvailableProviders();
    if (available.length === 0) {
      throw new Error("Service is not configured yet. Please contact the administrator.");
    }

    const order = [];
    if (needsVision && available.includes("gemini")) {
      order.push("gemini");
      if (available.includes("groq")) order.push("groq");
    } else if (available.includes("groq")) {
      order.push("groq");
      if (available.includes("gemini")) order.push("gemini");
    } else {
      order.push(...available);
    }

    let systemPrompt = buildSystemPrompt(req.body?.customInstructions);
    if (req.body?.voiceMode === true) {
      systemPrompt +=
        "\n\nYou are currently in a live voice conversation. Reply concisely in 1 to 3 short, warm, natural spoken sentences. Do not use Markdown symbols, bullet lists, tables, code blocks, or emojis.";
    }

    let r = null;
    let activeProvider = order[0];
    let lastErr = null;
    for (const p of order) {
      try {
        activeProvider = p;
        const pModel = getDefaultModel(p);
        const pKey = getKeyForProvider(p);
        r = await callWithRetry({
          provider: p,
          key: pKey,
          model: pModel,
          messages,
          systemPrompt,
          temperature: 0.7,
          signal: ctrl.signal,
        });
        break;
      } catch (err) {
        if (err && err.name === "AbortError") throw err;
        lastErr = err;
      }
    }
    if (!r) throw lastErr || new Error("Could not generate a response right now. Please try again.");

    const provider = activeProvider;

    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    let gotText = false;

    const processLine = (line) => {
      if (!line.startsWith("data:")) return;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") return;
      try {
        const parsed = JSON.parse(payload);
        const { text, thought } = extractDelta(provider, parsed);
        if (thought) send({ thought });
        if (text) {
          gotText = true;
          send({ t: text });
        }
      } catch {
        // Ignore partial/non-JSON SSE frames
      }
    };

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() || "";
      for (const line of lines) processLine(line);
    }
    if (buf.trim()) processLine(buf);

    if (!gotText) {
      send({ error: "The model returned an empty response. Please try again." });
    } else {
      send({ done: true });
    }
  } catch (e) {
    if (e && e.name !== "AbortError") {
      send({ error: e.message || "Unexpected server error." });
    }
  } finally {
    if (!res.writableEnded) res.end();
  }
});

// ---------- Natural Speech (TTS): Gemini voice + fast Google fallback ----------
function pcmToWavBuffer(pcmBuf, sampleRate = 24000, channels = 1, bitDepth = 16) {
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuf.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmBuf.length, 40);
  return Buffer.concat([header, pcmBuf]);
}

const ALLOWED_TTS_LANGS = new Set(["ml", "en", "hi", "ta", "ar", "kn", "te", "es", "fr", "de", "ja", "zh", "pt", "ru", "ko"]);

function detectTtsLang(text) {
  if (/[\u0D00-\u0D7F]/.test(text)) return "ml";
  if (/[\u0B80-\u0BFF]/.test(text)) return "ta";
  if (/[\u0900-\u097F]/.test(text)) return "hi";
  if (/[\u0600-\u06FF]/.test(text)) return "ar";
  if (/[\u0C80-\u0CFF]/.test(text)) return "kn";
  if (/[\u0C00-\u0C7F]/.test(text)) return "te";
  if (/[\u3040-\u30FF]/.test(text)) return "ja";
  if (/[\uAC00-\uD7AF]/.test(text)) return "ko";
  if (/[\u4E00-\u9FFF]/.test(text)) return "zh";
  const manglishRe = /\b(njan|enikku|ninakku|ningal|sukham|aanu|entha|enthaan|cheyyam|cheyyu|cheythu|parayoo|parayamo|koode|vendam|venam|undu|und|illa|nanni|avide|ivide|evide|kittum|patti|aakki|aayi|pokam|kandu|sheri|chetta|machane|sughamaano|vishesham|nthaa)\b/i;
  if (manglishRe.test(text)) return "ml";
  return "en";
}

function splitTtsChunks(text, maxLen = 170) {
  const words = text.split(/\s+/);
  const chunks = [];
  let cur = "";
  for (const w of words) {
    if (!w) continue;
    if ((cur + " " + w).trim().length > maxLen) {
      if (cur) chunks.push(cur);
      cur = w.length > maxLen ? w.slice(0, maxLen) : w;
    } else {
      cur = (cur + " " + w).trim();
    }
  }
  if (cur) chunks.push(cur);
  return chunks.slice(0, 8);
}

app.post("/api/tts", auth.requireAuth, async (req, res) => {
  try {
    const raw = typeof req.body?.text === "string" ? req.body.text : "";
    const text = raw.replace(/\s+/g, " ").trim().slice(0, 900);
    if (!text) return res.status(400).json({ error: "No text provided." });

    const reqLang = typeof req.body?.lang === "string" ? req.body.lang.trim().toLowerCase().slice(0, 2) : "";
    const detected = detectTtsLang(text);
    const langHint = ALLOWED_TTS_LANGS.has(reqLang) ? reqLang : detected;
    // Prefer detected native script language if the user switched UI to English but got Malayalam reply
    const finalLang = detected !== "en" ? detected : langHint;

    // 1. Always prefer Gemini native studio TTS (warm, expressive, natural human voice in all languages!)
    const useFast = req.body?.fast === true;
    if (!useFast && !isPlaceholderKey(GEMINI_KEY) && text.length <= 650) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 12000);
      try {
        const gRes = await fetch(
          "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-tts:generateContent",
          {
            method: "POST",
            signal: ctrl.signal,
            headers: { "Content-Type": "application/json", "x-goog-api-key": GEMINI_KEY },
            body: JSON.stringify({
              contents: [{ parts: [{ text }] }],
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: "Aoede" } } },
              },
            }),
          }
        );
        if (gRes.ok) {
          const gj = await gRes.json().catch(() => ({}));
          const b64 = gj.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
          if (b64) {
            const wav = pcmToWavBuffer(Buffer.from(b64, "base64"), 24000);
            res.set({ "Content-Type": "audio/wav", "Cache-Control": "no-store" });
            return res.send(wav);
          }
        }
      } catch {
        // Fall through to fast multi-language MP3 fallback
      } finally {
        clearTimeout(timer);
      }
    }

    // 2. Reliable multi-language MP3 TTS (works instantly in Malayalam, English, Hindi, Tamil, Arabic, etc.)
    const chunks = splitTtsChunks(text, 170);
    const bufs = [];
    for (const chunk of chunks) {
      const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=${finalLang}&q=${encodeURIComponent(chunk)}`;
      const tr = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0" } });
      if (!tr.ok) throw new Error("Voice synthesis unavailable.");
      bufs.push(Buffer.from(await tr.arrayBuffer()));
    }
    res.set({ "Content-Type": "audio/mpeg", "Cache-Control": "no-store" });
    return res.send(Buffer.concat(bufs));
  } catch (e) {
    res.status(500).json({ error: e.message || "Could not generate voice audio." });
  }
});

// ---------- AI Image Generation ----------
async function enhanceImagePrompt(rawPrompt) {
  const clean = String(rawPrompt || "").trim().slice(0, 600);
  if (!clean) return "";
  if (isUnsafeContent(clean)) return "UNSAFE";
  if (isPlaceholderKey(GROQ_KEY)) return clean;
  try {
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + GROQ_KEY },
      body: JSON.stringify({
        model: getDefaultModel("groq"),
        temperature: 0.2,
        max_tokens: 160,
        messages: [
          {
            role: "system",
            content:
              "You are a safety filter and prompt translator for a family-friendly image generator. " +
              "If the user's request (in any language including English, Malayalam, Manglish, Hindi, Tamil, Arabic, etc.) asks for ANY 18+, NSFW, nudity, sexual, erotic, suggestive, skimpy/lingerie/bikini, pornographic, gore, self-harm, or graphic violence content, output ONLY the exact single word: UNSAFE. " +
              "Otherwise, convert the request into a single concise, vivid, strictly safe-for-all-ages English image generation prompt. Output ONLY the English prompt with no quotes or explanation.",
          },
          { role: "user", content: clean },
        ],
      }),
    });
    if (r.ok) {
      const j = await r.json().catch(() => ({}));
      const enhanced = j.choices?.[0]?.message?.content?.trim();
      if (enhanced) return enhanced.replace(/^["']|["']$/g, "").slice(0, 450);
    }
  } catch {}
  return clean;
}

app.post("/api/image", auth.requireAuth, async (req, res) => {
  try {
    const rawPrompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
    if (!rawPrompt) return res.status(400).json({ error: "Please describe the image you want to create." });

    if (isUnsafeContent(rawPrompt)) {
      return res.status(400).json({ error: "Sorry, Orin AI is family-friendly and cannot generate 18+ or inappropriate images." });
    }

    const englishPrompt = await enhanceImagePrompt(rawPrompt);
    if (!englishPrompt || /^UNSAFE\b/i.test(englishPrompt.trim()) || isUnsafeContent(englishPrompt)) {
      return res.status(400).json({ error: "Sorry, Orin AI is family-friendly and cannot generate 18+ or inappropriate images." });
    }

    const seed = Math.floor(Math.random() * 1000000);
    const imageUrl =
      `https://image.pollinations.ai/prompt/${encodeURIComponent(englishPrompt)}` +
      `?width=768&height=768&nologo=true&safe=true&seed=${seed}`;

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 35000);
    try {
      const imgRes = await fetch(imageUrl, {
        signal: ctrl.signal,
        headers: { "User-Agent": "Mozilla/5.0" },
      });
      if (!imgRes.ok) throw new Error("Image generator is busy right now. Please try again.");
      const ctype = imgRes.headers.get("content-type") || "image/jpeg";
      if (!ctype.startsWith("image/")) throw new Error("Could not generate image. Try a different description.");
      const buf = Buffer.from(await imgRes.arrayBuffer());
      const dataUrl = `data:${ctype};base64,${buf.toString("base64")}`;
      return res.json({
        imageUrl,
        dataUrl,
        prompt: rawPrompt,
      });
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    res.status(500).json({ error: e?.name === "AbortError" ? "Image generation timed out. Please try again." : e.message || "Could not create image." });
  }
});

// Fallback for SPA routing
app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  const provider = resolveDefaultProvider();
  const model = getDefaultModel(provider);
  const avail = getAvailableProviders();
  console.log(`\n✨ Orin AI running at http://localhost:${PORT}`);
  console.log(`   Active provider: ${provider} (${model})`);
  if (avail.length === 0) {
    console.log("   ⚠️  No API key configured yet. Add GEMINI_API_KEY or GROQ_API_KEY to .env");
  } else {
    console.log(`   Configured providers: ${avail.join(", ")}`);
  }
  console.log(
    GOOGLE_CLIENT_ID
      ? "   Google Sign-In: ENABLED\n"
      : "   Google Sign-In: Add GOOGLE_CLIENT_ID to .env to enable (Email Sign-Up is ready!)\n"
  );
});
