import { BookOpen } from 'lucide-react';
import type { ArticleSummary } from '../types/wiki';

interface HoverPreviewProps {
  summary: ArticleSummary | null;
  loading: boolean;
  position: { x: number; y: number } | null;
}

export function HoverPreview({ summary, loading, position }: HoverPreviewProps) {
  if (!position || (!loading && !summary)) return null;

  // Keep popover inside viewport
  const left = Math.min(Math.max(16, position.x - 160), window.innerWidth - 356);
  const showAbove = position.y > window.innerHeight - 240;
  const top = showAbove ? position.y - 12 : position.y + 16;

  return (
    <div
      role="tooltip"
      className="pointer-events-none fixed z-50 w-[336px] overflow-hidden rounded-xl border shadow-xl transition-opacity duration-150"
      style={{
        left: `${left}px`,
        top: `${top}px`,
        transform: showAbove ? 'translateY(-100%)' : 'none',
        backgroundColor: 'var(--bg-elevated)',
        borderColor: 'var(--border-hairline)',
        color: 'var(--text-primary)',
      }}
    >
      {loading && !summary ? (
        <div className="p-4 text-xs" style={{ color: 'var(--text-muted)' }}>
          Loading article preview...
        </div>
      ) : summary ? (
        <div className="flex gap-3 p-3.5">
          <div className="min-w-0 flex-1">
            <h4 className="font-display text-sm font-semibold leading-snug">
              {summary.displayTitle}
            </h4>
            {summary.description && (
              <p
                className="mt-0.5 text-xs truncate"
                style={{ color: 'var(--text-muted)' }}
              >
                {summary.description}
              </p>
            )}
            <p
              className="mt-2 line-clamp-4 text-xs leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              {summary.extract}
            </p>
          </div>
          {summary.thumbnail ? (
            <img
              src={summary.thumbnail.source}
              alt={summary.displayTitle}
              referrerPolicy="no-referrer"
              className="h-20 w-20 shrink-0 rounded-md object-cover border"
              style={{ borderColor: 'var(--border-hairline)' }}
            />
          ) : (
            <div
              className="flex h-20 w-20 shrink-0 items-center justify-center rounded-md border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-muted)',
              }}
            >
              <BookOpen className="h-5 w-5" aria-hidden="true" />
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
