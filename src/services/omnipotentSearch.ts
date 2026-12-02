import type { GroundingSource, SearchMode } from '../types/wiki';

export interface StreamSearchCallbacks {
  onChunk: (text: string) => void;
  onMeta: (meta: {
    sources: GroundingSource[];
    searchQueries: string[];
  }) => void;
  onDone: () => void;
  onError: (message: string) => void;
}

export async function streamOmnipotentSearch(
  params: {
    query: string;
    mode: SearchMode;
    lang: string;
    history?: Array<{ role: 'user' | 'model'; text: string }>;
  },
  callbacks: StreamSearchCallbacks,
  signal?: AbortSignal
): Promise<void> {
  const res = await fetch('/api/search/omnipotent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal,
  });

  if (!res.ok) {
    let errMsg = `Search request failed (${res.status})`;
    try {
      const json = await res.json();
      if (json?.error) errMsg = json.error;
    } catch {
      // ignore parse error
    }
    callbacks.onError(errMsg);
    return;
  }

  const reader = res.body?.getReader();
  if (!reader) {
    callbacks.onError('Streaming response unavailable.');
    return;
  }

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const jsonStr = trimmed.slice(5).trim();
      if (!jsonStr) continue;

      try {
        const event = JSON.parse(jsonStr);
        if (event.type === 'chunk' && typeof event.text === 'string') {
          callbacks.onChunk(event.text);
        } else if (event.type === 'meta') {
          callbacks.onMeta({
            sources: Array.isArray(event.sources) ? event.sources : [],
            searchQueries: Array.isArray(event.searchQueries)
              ? event.searchQueries
              : [],
          });
        } else if (event.type === 'error') {
          callbacks.onError(event.error || 'Search error occurred.');
          return;
        } else if (event.type === 'done') {
          callbacks.onDone();
          return;
        }
      } catch {
        // Ignore partial lines
      }
    }
  }

  callbacks.onDone();
}

export async function analyzeWikipediaArticle(params: {
  title: string;
  extract: string;
  prompt: string;
}): Promise<{ text: string; sources: GroundingSource[] }> {
  const res = await fetch('/api/search/article-insight', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Could not analyze this entry.');
  }
  return {
    text: data.text || '',
    sources: Array.isArray(data.sources) ? data.sources : [],
  };
}
