import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import JSZip from 'jszip';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      'GEMINI_API_KEY is not configured. Please set it in Settings > Secrets.'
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

interface SearchHistoryTurn {
  role: 'user' | 'model';
  text: string;
}

type SearchMode = 'universal' | 'deep' | 'code' | 'web';

const MODE_INSTRUCTIONS: Record<SearchMode, string> = {
  universal:
    'You are an omnipotent search and encyclopedic knowledge engine combining the depth of Wikipedia with real-time Google Search. Answer any user request directly, accurately, and thoroughly using clean Markdown (headings, bullet points, comparison tables, formulas, or code blocks where helpful). Cite facts naturally and provide concrete numbers, dates, and step-by-step clarity.',
  deep:
    'You are an encyclopedic research analyst. Deliver a structured, comprehensive synthesis covering background, core mechanisms, real-world evidence, nuances, and key implications using clear Markdown headings and tables.',
  code:
    'You are an expert full-stack polyglot software architect and systems engineer proficient in every frontend, backend, mobile, and database language (TypeScript, React, Next.js, Vue, Svelte, Angular, Rust, Go, Python, Java, C#, Ruby, PHP, Elixir, Swift, Kotlin, SQL). Provide clean directory layouts, complete runnable multi-file implementations with explicit language tags on every fenced code block, parameterized database queries, input validation, and exact build/run commands.',
  web:
    'You are a real-time web intelligence search engine. Focus on the latest facts, dates, releases, events, and primary web sources using Google Search grounding. Present a crisp, scannable executive summary followed by key verified details.',
};

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  // Streaming Omnipotent Search Endpoint (Google Search Grounding + URL Context)
  app.post('/api/search/omnipotent', async (req: Request, res: Response) => {
    const query =
      typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    const modeInput = req.body?.mode as SearchMode | undefined;
    const mode: SearchMode =
      modeInput && modeInput in MODE_INSTRUCTIONS ? modeInput : 'universal';
    const lang =
      typeof req.body?.lang === 'string' && req.body.lang.trim()
        ? req.body.lang.trim()
        : 'en';
    const history: SearchHistoryTurn[] = Array.isArray(req.body?.history)
      ? req.body.history
          .filter(
            (h: unknown): h is SearchHistoryTurn =>
              typeof h === 'object' &&
              h !== null &&
              ((h as SearchHistoryTurn).role === 'user' ||
                (h as SearchHistoryTurn).role === 'model') &&
              typeof (h as SearchHistoryTurn).text === 'string'
          )
          .slice(-8)
      : [];

    if (!query || query.length > 4000) {
      res.status(400).json({
        error: 'Please enter a search query between 1 and 4000 characters.',
      });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const sendEvent = (payload: Record<string, unknown>) => {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    };

    try {
      const ai = getAiClient();
      const hasUrl = /https?:\/\/\S+/i.test(query);
      const tools: Array<Record<string, unknown>> = [{ googleSearch: {} }];
      if (hasUrl) {
        tools.push({ urlContext: {} });
      }

      const contents = [
        ...history.map((turn) => ({
          role: turn.role,
          parts: [{ text: turn.text }],
        })),
        {
          role: 'user',
          parts: [{ text: query }],
        },
      ];

      const langNote =
        lang !== 'en'
          ? ` Respond in the language matching code "${lang}" unless the user explicitly wrote in another language.`
          : '';

      const stream = await ai.models.generateContentStream({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction: `${MODE_INSTRUCTIONS[mode]}${langNote}`,
          tools,
          thinkingConfig: {
            thinkingLevel:
              mode === 'deep' ? ThinkingLevel.HIGH : ThinkingLevel.LOW,
          },
        },
      });

      const sourceMap = new Map<string, { title: string; uri: string }>();
      const searchQueries = new Set<string>();

      for await (const chunk of stream) {
        if (chunk.text) {
          sendEvent({ type: 'chunk', text: chunk.text });
        }

        const meta = chunk.candidates?.[0]?.groundingMetadata;
        if (meta?.webSearchQueries) {
          meta.webSearchQueries.forEach((q: string) => {
            if (q) searchQueries.add(q);
          });
        }
        if (meta?.groundingChunks) {
          for (const gChunk of meta.groundingChunks) {
            const web = gChunk.web;
            if (web?.uri && !sourceMap.has(web.uri)) {
              sourceMap.set(web.uri, {
                uri: web.uri,
                title: web.title || web.uri,
              });
            }
          }
        }
      }

      sendEvent({
        type: 'meta',
        sources: Array.from(sourceMap.values()).slice(0, 12),
        searchQueries: Array.from(searchQueries).slice(0, 6),
      });
      sendEvent({ type: 'done' });
      res.end();
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Failed to complete omnipotent search.';
      sendEvent({ type: 'error', error: message });
      res.end();
    }
  });

  // Quick Article Synthesis / Ask Anything About an Article
  app.post('/api/search/article-insight', async (req: Request, res: Response) => {
    const title =
      typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    const extract =
      typeof req.body?.extract === 'string' ? req.body.extract.trim() : '';
    const prompt =
      typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';

    if (!title || !prompt || prompt.length > 2000) {
      res.status(400).json({ error: 'Valid article title and prompt required.' });
      return;
    }

    try {
      const ai = getAiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Topic: "${title}"\nContext overview: ${extract.slice(0, 1800)}\n\nUser request: ${prompt}`,
        config: {
          systemInstruction:
            'You are an encyclopedic research assistant. Answer clearly in crisp Markdown using bullet points or short structured paragraphs. Use Google Search when up-to-date verification or broader context helps.',
          tools: [{ googleSearch: {} }],
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const sources: Array<{ title: string; uri: string }> = [];
      const seen = new Set<string>();
      const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;
      if (chunks) {
        for (const c of chunks) {
          if (c.web?.uri && !seen.has(c.web.uri)) {
            seen.add(c.web.uri);
            sources.push({
              uri: c.web.uri,
              title: c.web.title || c.web.uri,
            });
          }
        }
      }

      res.json({
        text: response.text || '',
        sources: sources.slice(0, 8),
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to analyze article.';
      res.status(500).json({ error: message });
    }
  });

  // Open-Source Codebase Export (.zip)
  app.get('/api/export/source', async (_req: Request, res: Response) => {
    try {
      const zip = new JSZip();
      const rootDir = path.resolve(__dirname);
      const ignoredDirs = new Set([
        'node_modules',
        'dist',
        'build',
        'coverage',
        '.git',
        '.aistudio',
      ]);
      const ignoredFiles = new Set(['bun.lock']);

      const walkDir = (currentDir: string, relativeBase: string) => {
        const entries = fs.readdirSync(currentDir, { withFileTypes: true });
        for (const entry of entries) {
          if (entry.isDirectory()) {
            if (ignoredDirs.has(entry.name)) continue;
            const nextRel = relativeBase
              ? `${relativeBase}/${entry.name}`
              : entry.name;
            walkDir(path.join(currentDir, entry.name), nextRel);
          } else if (entry.isFile()) {
            if (ignoredFiles.has(entry.name)) continue;
            if (entry.name.startsWith('.env') && entry.name !== '.env.example') {
              continue;
            }
            if (entry.name.endsWith('.log')) continue;
            const fullPath = path.join(currentDir, entry.name);
            const relPath = relativeBase
              ? `${relativeBase}/${entry.name}`
              : entry.name;
            zip.file(relPath, fs.readFileSync(fullPath));
          }
        }
      };

      walkDir(rootDir, '');
      const archive = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="wikipedia-omnipotent-search-opensource.zip"'
      );
      res.send(archive);
    } catch {
      res.status(500).json({ error: 'Unable to package source archive.' });
    }
  });

  // Vite dev middleware or production static build
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
