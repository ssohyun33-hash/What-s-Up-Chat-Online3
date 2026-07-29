import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Initialize Gemini Client server-side
const apiKey = process.env.GEMINI_API_KEY;
let ai: GoogleGenAI | null = null;
if (apiKey) {
  ai = new GoogleGenAI({ apiKey });
}

// Health check endpoint
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok", geminiConfigured: !!ai });
});

// Gemini AI Chat Endpoint (Alex System AI)
app.post("/api/chat", async (req, res) => {
  try {
    const { prompt, history, appLanguage } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: "Prompt is required" });
    }

    if (!ai) {
      // Fallback response if GEMINI_API_KEY is not set yet
      return res.json({
        reply: "Hello! I am Alex, your AI assistant for What's Up Chat Online. How can I help you today?"
      });
    }

    const targetLang = appLanguage || 'Korean';
    const systemInstruction = `You are Alex System, a friendly, intelligent, and helpful AI assistant built directly into What's Up Chat Online. 
What's Up Chat Online is a real-time messaging app featuring emerald green and dark slate themes, a Gem currency economy (#cash command), custom group chats, an emoticon marketplace, and AI safety monitoring.
Respond in a warm, concise, and helpful manner in ${targetLang}. ALWAYS reply in ${targetLang} unless the user explicitly requests another language. If the user asks about app features (like Gem transfers, groups, themes, or admin privileges), explain them clearly in ${targetLang}.`;

    const contents = [];
    if (Array.isArray(history)) {
      for (const h of history) {
        contents.push({
          role: h.role === "user" ? "user" : "model",
          parts: [{ text: h.text }]
        });
      }
    }
    contents.push({ role: "user", parts: [{ text: prompt }] });

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents,
      config: {
        systemInstruction,
        temperature: 0.7,
        maxOutputTokens: 800,
      }
    });

    const reply = response.text || "I'm here to help! Feel free to ask me anything about What's Up Chat Online.";
    res.json({ reply });
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    res.status(500).json({ error: error.message || "Failed to process AI chat" });
  }
});

// Gemini Auto-Translation Endpoint
app.post("/api/translate", async (req, res) => {
  try {
    const { text, targetLang } = req.body;
    if (!text || !targetLang) {
      return res.status(400).json({ error: "Text and targetLang are required" });
    }

    if (!ai) {
      return res.json({ translatedText: text });
    }

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: `Translate the following text into ${targetLang}. Return ONLY the translated string without quotes or explanation:\n\n${text}`,
      config: {
        temperature: 0.2,
        maxOutputTokens: 300,
      }
    });

    res.json({ translatedText: response.text?.trim() || text });
  } catch (error) {
    console.warn("Translation Rate Limit / Error (using original text):", error);
    res.json({ translatedText: req.body.text || "" });
  }
});

// Helper function to detect and filter profanity & evasions
function normalizeAndFilterProfanity(input: string): string {
  if (!input) return input;

  let filtered = input;

  const evasionRegexes = [
    /f\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*u\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*k/gi,
    /p\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*h\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*u\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*k/gi,
    /f\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*u\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*k/gi,
    /f\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*k/gi,
    /s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*h\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[i1!]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*t/gi,
    /b\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[i1!]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*t\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*h/gi,
    /c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*u\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*n\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*t/gi,
    /d\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[i1!]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*c\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*k/gi,
    /p\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*u\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*y/gi,
    /a\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*h\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*o\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*l\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\$\d]*\s*e/gi,
    /b\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*a\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*s\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*t\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*a\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*r\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*d/gi,
    /n\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[i1!]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*a/gi,
    /n\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[i1!]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*e\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*r/gi,
    /f\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*a\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*g\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*o\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*t/gi,
    /[씨시쌰씝쓉]\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*[발빨팔바]/gi,
    /ㅅ\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*ㅂ/gi,
    /ㅂ\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*ㅅ/gi,
    /ㅆ\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*ㅂ/gi,
    /개\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*새\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*끼/gi,
    /지\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*랄/gi,
    /병\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*신/gi,
    /븅\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*신/gi,
    /닥\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*쳐/gi,
    /엠\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*창/gi,
    /느\s*[\*\.\_\-\~\!\@\#\$\%\^\&\+\=\d]*\s*금/gi,
    /좆/gi,
    /씹/gi,
  ];

  for (const regex of evasionRegexes) {
    filtered = filtered.replace(regex, (match) => '#'.repeat(match.length));
  }

  const stripped = input.toLowerCase().replace(/[\s\.\*\_\-\~\!\@\#\$\%\^\&\+\=\,\;\:\'\"\\\/\n\r\t]/g, '');
  const badSubstrings = [
    'fuck', 'phuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'asshole', 'bastard', 'nigger', 'nigga', 'faggot',
    '시발', '씨발', '쌰발', '개새끼', '지랄', '병신', '븅신', '닥쳐', '엠창', '느금마', 'ㅅㅂ', 'ㅂㅅ', 'ㅆㅂ'
  ];

  for (const bad of badSubstrings) {
    if (stripped.includes(bad)) {
      const badRegex = new RegExp(bad.split('').join('[\\s\\.\\*\\_\\-\\~\\!\\@\\#\\$\\%\\^\\&\\+\\=\\d\\n\\r]*'), 'gi');
      filtered = filtered.replace(badRegex, (match) => '#'.repeat(match.length));
    }
  }

  return filtered;
}

// Gemini Content Filter Endpoint
app.post("/api/filter", async (req, res) => {
  try {
    const { text } = req.body;
    if (!text) {
      return res.status(400).json({ error: "Text is required" });
    }

    const preFiltered = normalizeAndFilterProfanity(text);

    if (!ai) {
      return res.json({ filteredText: preFiltered });
    }

    const systemInstruction = `You are a strict, real-time profanity and content filtering AI shield. Review the provided text (in any language including English, Korean, etc.).
Your absolute top priority is to catch ALL profanity, vulgarity, insults, slurs, and ANY attempt to evade filtering (such as spacing out letters like 'f u c k' or 'fu ck', inserting periods/asterisks like 'f.u.c.k', line breaks, Korean initial consonants like 'ㅅㅂ', or leetspeak).
Replace ALL profanity, slurs, and evaded bad words with '#########'.
Keep non-profane words intact.
Return ONLY the sanitized text string. Do not output explanations, quotes, or markdown format.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: text,
      config: {
        systemInstruction,
        temperature: 0.0,
        maxOutputTokens: 1000,
      }
    });

    let filtered = response.text?.trim() || preFiltered;
    // Final pass through normalizeAndFilterProfanity to guarantee no evasions slipped through
    filtered = normalizeAndFilterProfanity(filtered);

    res.json({ filteredText: filtered });
  } catch (error) {
    console.error("Filter Error:", error);
    res.json({ filteredText: normalizeAndFilterProfanity(req.body.text || "") });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, host: "0.0.0.0", port: PORT },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
