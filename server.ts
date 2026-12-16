import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PRIMARY_MODEL = 'gemini-4-hydrogen';
const FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please check Settings > Secrets to verify your API key.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function isTransientUnavailable(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  return (
    raw.includes('503') ||
    raw.includes('UNAVAILABLE') ||
    lower.includes('high demand') ||
    lower.includes('overloaded') ||
    lower.includes('temporarily unavailable') ||
    raw.includes('502') ||
    raw.includes('504') ||
    lower.includes('fetch failed')
  );
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function generateWithFallback(
  ai: GoogleGenAI,
  params: Omit<Parameters<GoogleGenAI['models']['generateContent']>[0], 'model'>
) {
  let lastError: unknown;

  // Try primary model with brief exponential backoff on transient 503 spikes
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      return await ai.models.generateContent({
        ...params,
        model: PRIMARY_MODEL,
      });
    } catch (err) {
      lastError = err;
      if (!isTransientUnavailable(err)) {
        throw err;
      }
      if (attempt === 0) {
        await delay(750);
      }
    }
  }

  // Fallback to Gemini Flash Lite during primary model high-demand spikes
  try {
    return await ai.models.generateContent({
      ...params,
      model: FALLBACK_MODEL,
    });
  } catch (fallbackErr) {
    if (isTransientUnavailable(fallbackErr)) {
      await delay(900);
      return await ai.models.generateContent({
        ...params,
        model: FALLBACK_MODEL,
      });
    }
    throw lastError ?? fallbackErr;
  }
}

function extractCleanErrorMessage(raw: string): string {
  const trimmed = raw.trim();
  const jsonStart = trimmed.indexOf('{');
  if (jsonStart !== -1) {
    try {
      const parsed = JSON.parse(trimmed.slice(jsonStart)) as {
        error?: { message?: string };
        message?: string;
      };
      if (parsed?.error?.message) return parsed.error.message;
      if (parsed?.message) return parsed.message;
    } catch {
      // Fall through to raw message cleanup
    }
  }
  return trimmed;
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes('API_KEY_INVALID') || raw.includes('PERMISSION_DENIED') || raw.includes('403')) {
    return {
      status: 403,
      message: 'API key error. Please check your Gemini API key in Settings > Secrets.',
    };
  }
  if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) {
    return {
      status: 429,
      message: 'Rate limit reached. Please wait a few seconds and try again.',
    };
  }
  if (isTransientUnavailable(err)) {
    return {
      status: 503,
      message: 'AI is experiencing a brief spike in demand. Please click Retry in a moment.',
    };
  }
  if (raw.includes('GEMINI_API_KEY is not configured')) {
    return { status: 500, message: raw };
  }
  return {
    status: 500,
    message: extractCleanErrorMessage(raw) || 'An unexpected AI service error occurred.',
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // CORS support for separately hosted frontends and mobile WebViews (Capacitor / PWA)
  const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const mobileOrigins = new Set([
    'capacitor://localhost',
    'ionic://localhost',
    'https://localhost',
    'http://localhost',
  ]);

  app.use('/api', (req: Request, res: Response, next) => {
    const origin = req.headers.origin;
    if (
      origin &&
      (configuredOrigins.includes('*') ||
        configuredOrigins.includes(origin) ||
        mobileOrigins.has(origin))
    ) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(204);
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // 1. Transform / Assist writing on a note or selected text
  app.post('/api/ai/transform', async (req: Request, res: Response) => {
    try {
      const { action, title, content, selection, customPrompt } = req.body as {
        action?: string;
        title?: string;
        content?: string;
        selection?: string;
        customPrompt?: string;
      };

      if (!action || typeof content !== 'string') {
        res.status(400).json({ error: 'Missing required action or note content.' });
        return;
      }

      const targetText = selection && selection.trim().length > 0 ? selection : content;
      if (!targetText.trim() && action !== 'continue') {
        res.status(400).json({ error: 'Add some text to your note before running this AI action.' });
        return;
      }

      const instructionMap: Record<string, string> = {
        summarize:
          'Write a crisp, minimal summary of this note in Markdown. Include a 1-sentence overview followed by 3 to 5 concise bullet points capturing the core ideas. Do not wrap in code fences.',
        polish:
          'Refine and polish the writing for clarity, flow, and conciseness while preserving the original meaning, voice, Markdown formatting, and any [[wiki-links]] or #tags. Return only the improved Markdown.',
        extract_tasks:
          'Extract every concrete, actionable task or follow-up from the text as a clean Markdown checklist using "- [ ] " items. If tasks are implicit, phrase them clearly. Return only the checklist items.',
        continue:
          'Seamlessly continue writing from the end of this note in the exact same tone, structure, and Markdown style. Add 1 to 2 thoughtful, high-signal paragraphs or bullet groups. Return only the new continuation text.',
        outline:
          'Reorganize these notes into a clear, scannable Markdown outline with ## headings and concise bullet points. Preserve all facts, links, and tags. Return only the structured Markdown.',
        simplify:
          'Distill this text into simpler, shorter, plainer language without losing key facts. Keep Markdown clean. Return only the simplified text.',
        custom:
          customPrompt && customPrompt.trim()
            ? `Apply this user instruction precisely: "${customPrompt.trim()}". Return clean Markdown only without conversational filler.`
            : 'Improve this note for clarity and structure. Return clean Markdown only.',
      };

      const systemInstruction =
        'You are Folio, a calm, minimalist editorial writing assistant embedded inside a personal notes app. Never add preamble like "Here is your summary:" or wrap the whole output in markdown code blocks. Output clean, directly usable Markdown.';

      const userPrompt = [
        title ? `Note Title: ${title}` : '',
        selection && selection.trim()
          ? `Full Note Context:\n${content}\n\nSelected Text to Transform:\n${selection}`
          : `Note Content:\n${content}`,
        `\nTask: ${instructionMap[action] ?? instructionMap.polish}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const ai = getAiClient();
      const response = await generateWithFallback(ai, {
        contents: userPrompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const resultText = (response.text ?? '').trim();
      res.json({ result: resultText });
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 2. Auto-Organize a note (folder, tags, related [[links]], summary, tasks)
  app.post('/api/ai/organize', async (req: Request, res: Response) => {
    try {
      const { title, content, folders, otherNotes } = req.body as {
        title?: string;
        content?: string;
        folders?: string[];
        otherNotes?: Array<{ id: string; title: string; excerpt: string }>;
      };

      if (typeof content !== 'string' || (!content.trim() && !(title ?? '').trim())) {
        res.status(400).json({ error: 'Write a title or some content before auto-organizing.' });
        return;
      }

      const ai = getAiClient();
      const folderList = (folders ?? []).join(', ') || 'Personal, Work, Reading, Journal';
      const noteIndex = (otherNotes ?? [])
        .slice(0, 35)
        .map((n) => `- "${n.title}": ${n.excerpt}`)
        .join('\n');

      const prompt = `Analyze the following personal note and suggest clean organization metadata.

Existing Folders: ${folderList}

Other Notes in Workspace:
${noteIndex || '(No other notes yet)'}

Current Note Title: ${title || 'Untitled Note'}
Current Note Content:
${content}

Rules:
- suggestedTitle: Keep current title if it is already clear and specific; otherwise propose a clean, concise title (3-7 words).
- suggestedFolder: Prefer one of the Existing Folders if it fits well; otherwise propose a clean single-word folder name.
- suggestedTags: 2 to 4 lowercase, hyphenated single-concept tags (no # prefix).
- relatedNoteTitles: Up to 3 exact titles from "Other Notes in Workspace" that genuinely connect conceptually to this note. Never invent titles not in that list.
- oneLineSummary: One calm, crisp sentence summarizing the note.
- extractedTasks: Up to 5 concrete action items found in the note (plain text without "- [ ]"). Return empty array if none.`;

      const response = await generateWithFallback(ai, {
        contents: prompt,
        config: {
          systemInstruction:
            'You are a minimalist knowledge-base organizer. Return strictly valid JSON matching the schema.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedTitle: { type: Type.STRING },
              suggestedFolder: { type: Type.STRING },
              suggestedTags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              relatedNoteTitles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              oneLineSummary: { type: Type.STRING },
              extractedTasks: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'suggestedTitle',
              'suggestedFolder',
              'suggestedTags',
              'relatedNoteTitles',
              'oneLineSummary',
              'extractedTasks',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  // 3. Ask Your Notes (Q&A across current note or entire workspace)
  app.post('/api/ai/ask', async (req: Request, res: Response) => {
    try {
      const { question, scope, notes, history } = req.body as {
        question?: string;
        scope?: 'current' | 'all';
        notes?: Array<{
          id: string;
          title: string;
          folder: string;
          tags: string[];
          updatedAt: string;
          content: string;
        }>;
        history?: Array<{ role: 'user' | 'assistant'; text: string }>;
      };

      if (!question || !question.trim()) {
        res.status(400).json({ error: 'Please enter a question.' });
        return;
      }

      const workspaceContext = (notes ?? [])
        .slice(0, 40)
        .map(
          (n) =>
            `[NOTE id="${n.id}" title="${n.title}" folder="${n.folder}" tags="${n.tags.join(', ')}" updated="${n.updatedAt}"]\n${n.content.slice(0, 2200)}`
        )
        .join('\n\n---\n\n');

      const recentHistory = (history ?? [])
        .slice(-6)
        .map((h) => `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.text}`)
        .join('\n');

      const prompt = `Scope: ${scope === 'current' ? 'Active note only' : 'Entire notes workspace'}

Notes Context:
${workspaceContext || '(Workspace is currently empty)'}

${recentHistory ? `Recent Conversation:\n${recentHistory}\n\n` : ''}User Question: ${question.trim()}

Instructions:
- Answer concisely, directly, and helpfully using clean Markdown (short paragraphs, ## headings, bullet points, or checklists when appropriate).
- If the user asks to write, draft, or add notes on a topic (e.g., "add notes on ML"), produce well-structured, ready-to-save Markdown notes on that topic and set suggestedNoteTitle to a clean, specific title (3–6 words).
- If the user is asking a question about their existing notes, ground your answer in the provided notes, mention note titles naturally, and set suggestedNoteTitle to a short title only if the synthesis would make a useful standalone note (otherwise empty string "").
- In citedNoteIds, include ONLY the exact id values of the notes you directly relied on.
- In suggestedFollowUps, provide 2 short, practical follow-up prompts (under 8 words each).`;

      const ai = getAiClient();
      const response = await generateWithFallback(ai, {
        contents: prompt,
        config: {
          systemInstruction:
            'You are the built-in knowledge assistant for Folio, a minimal personal notes organizer. Be clear, helpful, and concise.',
          responseMimeType: 'application/json',
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              suggestedNoteTitle: { type: Type.STRING },
              citedNoteIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              suggestedFollowUps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['answer', 'suggestedNoteTitle', 'citedNoteIds', 'suggestedFollowUps'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim());
      res.json(parsed);
    } catch (err) {
      const { status, message } = formatApiError(err);
      res.status(status).json({ error: message });
    }
  });

  const PORT = Number(process.env.PORT) || 3000;
  const httpServer = http.createServer(app);

  // Vite middleware in development, static dist in production
  if (process.env.NODE_ENV !== 'production') {
    const enableHmr =
      process.env.ENABLE_HMR === 'true' && process.env.DISABLE_HMR !== 'true';
    if (!enableHmr) {
      process.env.DISABLE_HMR = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: enableHmr,
        watch: enableHmr ? {} : null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Folio server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
