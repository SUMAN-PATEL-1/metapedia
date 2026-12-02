import { BookOpen, Code2, Layers, Send, Square } from 'lucide-react';
import { useRef, useState } from 'react';
import { streamOmnipotentSearch } from '../services/omnipotentSearch';
import type { GroundingSource } from '../types/wiki';
import { MarkdownRenderer } from './MarkdownRenderer';

interface PolyglotStudioProps {
  lang: string;
  onOpenArticle: (title: string, lang?: string) => void;
}

interface TechOption {
  id: string;
  label: string;
  wikiTitle: string;
}

const FRONTENDS: TechOption[] = [
  { id: 'react', label: 'React 19 + TypeScript', wikiTitle: 'React (software)' },
  { id: 'nextjs', label: 'Next.js (App Router)', wikiTitle: 'Next.js' },
  { id: 'vue', label: 'Vue 3 + TypeScript', wikiTitle: 'Vue.js' },
  { id: 'svelte', label: 'SvelteKit', wikiTitle: 'Svelte' },
  { id: 'angular', label: 'Angular + TypeScript', wikiTitle: 'Angular (web framework)' },
  { id: 'solid', label: 'SolidJS', wikiTitle: 'SolidJS' },
  { id: 'htmx', label: 'HTMX + Tailwind', wikiTitle: 'HTMX' },
  { id: 'flutter', label: 'Flutter (Dart)', wikiTitle: 'Flutter (software)' },
  { id: 'swiftui', label: 'SwiftUI (Swift)', wikiTitle: 'SwiftUI' },
];

const BACKENDS: TechOption[] = [
  { id: 'node', label: 'Node.js + Express (TS)', wikiTitle: 'Express.js' },
  { id: 'hono', label: 'Bun + Hono (TypeScript)', wikiTitle: 'Bun (software)' },
  { id: 'fastapi', label: 'Python + FastAPI', wikiTitle: 'FastAPI' },
  { id: 'django', label: 'Python + Django', wikiTitle: 'Django (web framework)' },
  { id: 'go', label: 'Go + Gin / Fiber', wikiTitle: 'Go (programming language)' },
  { id: 'rust', label: 'Rust + Axum', wikiTitle: 'Rust (programming language)' },
  { id: 'spring', label: 'Java + Spring Boot', wikiTitle: 'Spring Boot' },
  { id: 'dotnet', label: 'C# + .NET 9 Web API', wikiTitle: 'ASP.NET Core' },
  { id: 'rails', label: 'Ruby on Rails', wikiTitle: 'Ruby on Rails' },
  { id: 'laravel', label: 'PHP + Laravel', wikiTitle: 'Laravel' },
  { id: 'phoenix', label: 'Elixir + Phoenix', wikiTitle: 'Phoenix (web framework)' },
];

const DATA_LAYERS: TechOption[] = [
  { id: 'pg-rest', label: 'PostgreSQL + REST JSON', wikiTitle: 'PostgreSQL' },
  { id: 'pg-gql', label: 'PostgreSQL + GraphQL', wikiTitle: 'GraphQL' },
  { id: 'sqlite', label: 'SQLite + Drizzle / ORM', wikiTitle: 'SQLite' },
  { id: 'redis-ws', label: 'Redis + WebSockets', wikiTitle: 'Redis' },
  { id: 'grpc', label: 'gRPC + Protocol Buffers', wikiTitle: 'GRPC' },
  { id: 'mongo', label: 'MongoDB + SSE Stream', wikiTitle: 'MongoDB' },
];

const BLUEPRINTS = [
  'Complete Full-Stack Starter (API + Client + Shared Types)',
  'Authentication, JWT / Session & Role-Based Access Control',
  'Real-Time Live Updates (WebSockets / Server-Sent Events)',
  'CRUD Resource API with Input Validation & DB Migrations',
  'Production Dockerfile, Reverse Proxy & CI/CD Pipeline',
];

export function PolyglotStudio({ lang, onOpenArticle }: PolyglotStudioProps) {
  const [frontend, setFrontend] = useState<TechOption>(FRONTENDS[0]);
  const [backend, setBackend] = useState<TechOption>(BACKENDS[4]);
  const [dataLayer, setDataLayer] = useState<TechOption>(DATA_LAYERS[0]);
  const [blueprint, setBlueprint] = useState<string>(BLUEPRINTS[0]);
  const [customSpec, setCustomSpec] = useState('');

  const [output, setOutput] = useState('');
  const [sources, setSources] = useState<GroundingSource[]>([]);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const handleGenerate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setOutput('');
    setSources([]);
    setError(null);
    setStreaming(true);

    const prompt = [
      `Design and implement a production-ready ${blueprint} combining:`,
      `- Frontend: ${frontend.label}`,
      `- Backend: ${backend.label}`,
      `- Data & Transport Layer: ${dataLayer.label}`,
      customSpec.trim() ? `- Additional Requirement: ${customSpec.trim()}` : '',
      '',
      'Provide:',
      '1. Clean directory & architecture overview.',
      '2. Complete, idiomatic Backend implementation with parameterized queries and input validation.',
      '3. Complete, idiomatic Frontend implementation wired to the backend API.',
      '4. Exact run/build commands.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      await streamOmnipotentSearch(
        { query: prompt, mode: 'code', lang },
        {
          onChunk: (chunk) => setOutput((prev) => prev + chunk),
          onMeta: ({ sources: srcs }) => setSources(srcs),
          onDone: () => setStreaming(false),
          onError: (msg) => {
            setError(msg);
            setStreaming(false);
          },
        },
        controller.signal
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError('Generation interrupted.');
        setStreaming(false);
      }
    }
  };

  return (
    <div className="space-y-8">
      {/* Configuration Matrix */}
      <form
        onSubmit={handleGenerate}
        className="rounded-2xl border p-6 sm:p-8"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="flex flex-col gap-2 border-b pb-5 sm:flex-row sm:items-end sm:justify-between" style={{ borderColor: 'var(--border-hairline)' }}>
          <div>
            <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--accent)' }}>
              <Code2 className="h-4 w-4" aria-hidden="true" />
              <span>Polyglot Architecture Studio</span>
            </div>
            <h2
              className="font-display mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight"
              style={{ color: 'var(--text-primary)' }}
            >
              Combine Any Frontend, Backend &amp; Data Language
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            {[frontend, backend, dataLayer].map((tech) => (
              <button
                key={tech.id}
                type="button"
                onClick={() => onOpenArticle(tech.wikiTitle, lang)}
                className="inline-flex cursor-pointer items-center gap-1 font-medium hover:underline underline-offset-4"
                style={{ color: 'var(--text-secondary)' }}
              >
                <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{tech.label.split(' ')[0]} Wiki</span>
              </button>
            ))}
          </div>
        </div>

        {/* 3-Column Stack Selectors */}
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label
              htmlFor="poly-frontend"
              className="mb-2 block text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              01. Frontend Framework
            </label>
            <select
              id="poly-frontend"
              value={frontend.id}
              onChange={(e) => {
                const found = FRONTENDS.find((f) => f.id === e.target.value);
                if (found) setFrontend(found);
              }}
              className="h-11 w-full cursor-pointer rounded-xl border px-3.5 text-sm font-medium outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {FRONTENDS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="poly-backend"
              className="mb-2 block text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              02. Backend Language &amp; Runtime
            </label>
            <select
              id="poly-backend"
              value={backend.id}
              onChange={(e) => {
                const found = BACKENDS.find((b) => b.id === e.target.value);
                if (found) setBackend(found);
              }}
              className="h-11 w-full cursor-pointer rounded-xl border px-3.5 text-sm font-medium outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {BACKENDS.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="poly-data"
              className="mb-2 block text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              03. Database &amp; Protocol
            </label>
            <select
              id="poly-data"
              value={dataLayer.id}
              onChange={(e) => {
                const found = DATA_LAYERS.find((d) => d.id === e.target.value);
                if (found) setDataLayer(found);
              }}
              className="h-11 w-full cursor-pointer rounded-xl border px-3.5 text-sm font-medium outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {DATA_LAYERS.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Blueprint Selector + Custom Spec */}
        <div className="mt-5 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label
              htmlFor="poly-blueprint"
              className="mb-2 block text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              04. Architecture Pattern
            </label>
            <select
              id="poly-blueprint"
              value={blueprint}
              onChange={(e) => setBlueprint(e.target.value)}
              className="h-11 w-full cursor-pointer rounded-xl border px-3.5 text-sm font-medium outline-none"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {BLUEPRINTS.map((bp) => (
                <option key={bp} value={bp}>
                  {bp}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-7">
            <label
              htmlFor="poly-custom"
              className="mb-2 block text-xs font-semibold"
              style={{ color: 'var(--text-secondary)' }}
            >
              05. Custom Feature or Endpoint Specification (Optional)
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="poly-custom"
                type="text"
                value={customSpec}
                onChange={(e) => setCustomSpec(e.target.value)}
                placeholder="e.g., Add rate limiting, file upload, or real-time search..."
                className="h-11 flex-1 rounded-xl border px-3.5 text-sm outline-none"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              />
              {streaming ? (
                <button
                  type="button"
                  onClick={() => {
                    abortRef.current?.abort();
                    setStreaming(false);
                  }}
                  className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border px-5 text-sm font-semibold whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  <Square className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-6 text-sm font-semibold text-white transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'var(--accent)' }}
                >
                  <Layers className="h-4 w-4" aria-hidden="true" />
                  <span>Build Stack</span>
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>
      </form>

      {/* Error Message */}
      {error && (
        <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          {error}
        </div>
      )}

      {/* Streaming Output Studio */}
      {(streaming || output) && (
        <section
          className="rounded-2xl border p-6 sm:p-8"
          style={{
            backgroundColor: 'var(--bg-elevated)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <div
            className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b pb-3"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
              {frontend.label} + {backend.label} + {dataLayer.label}
            </div>
            <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
              {streaming ? 'Synthesizing full-stack blueprint...' : 'Ready to copy or save'}
            </span>
          </div>

          {output ? (
            <MarkdownRenderer content={output} />
          ) : (
            <p className="text-sm" style={{ color: 'var(--text-muted)' }}>
              Generating architecture and multi-language code...
            </p>
          )}

          {sources.length > 0 && (
            <div
              className="mt-6 border-t pt-4"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div
                className="mb-2 text-xs font-semibold"
                style={{ color: 'var(--text-muted)' }}
              >
                Documentation &amp; References
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                {sources.map((s, idx) => (
                  <a
                    key={`${s.uri}-${idx}`}
                    href={s.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline underline-offset-4"
                    style={{ color: 'var(--accent)' }}
                  >
                    [{idx + 1}] {s.title}
                  </a>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
