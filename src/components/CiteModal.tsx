import { Check, Copy, X } from 'lucide-react';
import { useState } from 'react';
import type { ParsedArticle } from '../types/wiki';

interface CiteModalProps {
  article: ParsedArticle | null;
  isOpen: boolean;
  onClose: () => void;
}

export function CiteModal({ article, isOpen, onClose }: CiteModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen || !article) return null;

  const accessDate = new Date().toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const year = new Date().getFullYear();
  const permalink = `https://${article.lang}.wikipedia.org/w/index.php?title=${encodeURIComponent(
    article.title.replace(/ /g, '_')
  )}&oldid=${article.revid}`;

  const citations = [
    {
      id: 'apa',
      label: 'APA 7th Edition',
      text: `Wikipedia contributors. (${year}). ${article.title}. In Wikipedia, The Free Encyclopedia. Retrieved ${accessDate}, from ${permalink}`,
    },
    {
      id: 'mla',
      label: 'MLA 9th Edition',
      text: `"${article.title}." Wikipedia, The Free Encyclopedia. Wikimedia Foundation, ${accessDate}. Web. ${permalink}.`,
    },
    {
      id: 'chicago',
      label: 'Chicago Style',
      text: `Wikipedia contributors, "${article.title}," Wikipedia, The Free Encyclopedia, ${permalink} (accessed ${accessDate}).`,
    },
    {
      id: 'bibtex',
      label: 'BibTeX',
      text: `@misc{enwiki:${article.revid || article.pageid},
  author = "{Wikipedia contributors}",
  title = "${article.title} --- Wikipedia{,} The Free Encyclopedia",
  year = "${year}",
  url = "${permalink}",
  note = "[Online; accessed ${accessDate}]"
}`,
    },
  ];

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(id);
      window.setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Cite this article"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-xl border shadow-2xl"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-primary)',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className="flex items-center justify-between border-b px-6 py-4"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div>
            <h2 className="font-display text-xl font-semibold">Cite Entry</h2>
            <p className="mt-0.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              {article.displayTitle} · Revision {article.revid || article.pageid}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close citation dialog"
            className="cursor-pointer rounded-md p-1.5"
            style={{ color: 'var(--text-muted)' }}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] space-y-5 overflow-y-auto p-6">
          {citations.map((cite) => {
            const isCopied = copiedKey === cite.id;
            return (
              <div
                key={cite.id}
                className="border-b pb-4 last:border-b-0 last:pb-0"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span
                    className="text-xs font-semibold"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {cite.label}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(cite.id, cite.text)}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
                <pre
                  className="overflow-x-auto rounded-lg border p-3 font-mono-data text-xs leading-relaxed whitespace-pre-wrap"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-primary)',
                  }}
                >
                  {cite.text}
                </pre>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
