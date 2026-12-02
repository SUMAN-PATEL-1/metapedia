import { ArrowRight, BookOpen, Compass, Eye } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { getArticleSummary } from '../services/wikiApi';
import type { ArticleSummary, ParsedArticle } from '../types/wiki';

interface KnowledgeGraphProps {
  article: ParsedArticle;
  related: ArticleSummary[];
  lang: string;
  onOpenArticle: (title: string, lang?: string) => void;
  onPeekArticle: (title: string, lang?: string) => void;
}

interface GraphNode {
  id: string;
  title: string;
  ring: 'center' | 'related' | 'link';
  x: number;
  y: number;
  description?: string;
}

export function KnowledgeGraph({
  article,
  related,
  lang,
  onOpenArticle,
  onPeekArticle,
}: KnowledgeGraphProps) {
  const [selectedTitle, setSelectedTitle] = useState<string>(article.title);
  const [inspectorSummary, setInspectorSummary] =
    useState<ArticleSummary | null>(null);
  const [loadingNode, setLoadingNode] = useState(false);

  const nodes = useMemo<GraphNode[]>(() => {
    const centerX = 400;
    const centerY = 290;
    const list: GraphNode[] = [
      {
        id: 'center',
        title: article.title,
        ring: 'center',
        x: centerX,
        y: centerY,
        description: article.description,
      },
    ];

    const relatedSet = new Set(related.map((r) => r.title.toLowerCase()));
    const innerItems = related.slice(0, 5);
    innerItems.forEach((rel, idx) => {
      const angle = (idx / Math.max(1, innerItems.length)) * Math.PI * 2 - Math.PI / 2;
      list.push({
        id: `rel-${idx}`,
        title: rel.title,
        ring: 'related',
        x: centerX + Math.cos(angle) * 145,
        y: centerY + Math.sin(angle) * 125,
        description: rel.description,
      });
    });

    const outerCandidates = article.outgoingLinks
      .filter(
        (l) =>
          l.toLowerCase() !== article.title.toLowerCase() &&
          !relatedSet.has(l.toLowerCase())
      )
      .slice(0, 10);

    outerCandidates.forEach((linkTitle, idx) => {
      const angle =
        (idx / Math.max(1, outerCandidates.length)) * Math.PI * 2 + 0.25;
      list.push({
        id: `link-${idx}`,
        title: linkTitle,
        ring: 'link',
        x: centerX + Math.cos(angle) * 265,
        y: centerY + Math.sin(angle) * 215,
      });
    });

    return list;
  }, [article, related]);

  useEffect(() => {
    setSelectedTitle(article.title);
  }, [article.title]);

  useEffect(() => {
    let cancelled = false;
    if (selectedTitle.toLowerCase() === article.title.toLowerCase()) {
      setInspectorSummary({
        title: article.title,
        displayTitle: article.displayTitle,
        description: article.description,
        extract: article.extract,
        thumbnail: article.thumbnail,
        url: article.url,
      });
      setLoadingNode(false);
      return;
    }

    setLoadingNode(true);
    getArticleSummary(selectedTitle, lang)
      .then((sum) => {
        if (!cancelled) {
          setInspectorSummary(sum);
          setLoadingNode(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setInspectorSummary(null);
          setLoadingNode(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedTitle, lang, article]);

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      {/* Interactive SVG Constellation */}
      <div
        className="lg:col-span-8 overflow-hidden rounded-xl border p-4"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-2">
          <div>
            <h2
              className="font-display text-lg font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Concept Constellation
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
              Click any node to inspect · Double-click or open from inspector to travel
            </p>
          </div>
          <div
            className="flex items-center gap-4 text-xs"
            style={{ color: 'var(--text-secondary)' }}
          >
            <span>Inner ring: Related topics</span>
            <span>Outer ring: Cited links</span>
          </div>
        </div>

        <svg
          viewBox="0 0 800 580"
          className="h-auto w-full select-none"
          role="img"
          aria-label={`Concept graph for ${article.displayTitle}`}
        >
          {/* Subtle orbital rings */}
          <ellipse
            cx="400"
            cy="290"
            rx="145"
            ry="125"
            fill="none"
            stroke="var(--border-hairline)"
            strokeDasharray="4 4"
          />
          <ellipse
            cx="400"
            cy="290"
            rx="265"
            ry="215"
            fill="none"
            stroke="var(--border-hairline)"
            strokeDasharray="2 6"
          />

          {/* Connecting edges */}
          {nodes
            .filter((n) => n.ring !== 'center')
            .map((node) => {
              const isSelected = node.title === selectedTitle;
              return (
                <line
                  key={`edge-${node.id}`}
                  x1={400}
                  y1={290}
                  x2={node.x}
                  y2={node.y}
                  stroke={isSelected ? 'var(--accent)' : 'var(--border-hairline)'}
                  strokeWidth={isSelected ? 2 : 1}
                  strokeOpacity={isSelected ? 0.9 : 0.75}
                />
              );
            })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isCenter = node.ring === 'center';
            const isSelected = node.title === selectedTitle;
            const radius = isCenter ? 14 : node.ring === 'related' ? 9 : 6.5;
            const label =
              node.title.length > 22
                ? `${node.title.slice(0, 20)}…`
                : node.title;

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className="cursor-pointer"
                onClick={() => setSelectedTitle(node.title)}
                onDoubleClick={() => {
                  if (!isCenter) onOpenArticle(node.title, lang);
                }}
              >
                <circle
                  r={radius + 6}
                  fill="transparent"
                />
                <circle
                  r={radius}
                  fill={
                    isCenter || isSelected
                      ? 'var(--accent)'
                      : 'var(--bg-elevated)'
                  }
                  stroke={
                    isCenter || isSelected
                      ? 'var(--accent)'
                      : 'var(--text-muted)'
                  }
                  strokeWidth={isCenter ? 2 : 1.5}
                />
                <rect
                  x={-Math.min(92, label.length * 3.6 + 10)}
                  y={radius + 6}
                  width={Math.min(184, label.length * 7.2 + 20)}
                  height={22}
                  rx={5}
                  fill="var(--bg-elevated)"
                  stroke={
                    isSelected ? 'var(--accent)' : 'var(--border-hairline)'
                  }
                  strokeWidth={1}
                />
                <text
                  y={radius + 20}
                  textAnchor="middle"
                  fill="var(--text-primary)"
                  fontSize={isCenter ? 11.5 : 10.5}
                  fontWeight={isCenter || isSelected ? 600 : 500}
                  fontFamily="var(--font-sans-ui)"
                >
                  {label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Live Node Inspector Panel */}
      <aside
        className="lg:col-span-4 flex flex-col justify-between rounded-xl border p-5"
        style={{
          backgroundColor: 'var(--bg-elevated)',
          borderColor: 'var(--border-hairline)',
        }}
      >
        <div>
          <div className="flex items-center gap-2 text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Node Inspector</span>
          </div>

          {loadingNode ? (
            <div className="py-12 text-sm" style={{ color: 'var(--text-muted)' }}>
              Fetching summary for &ldquo;{selectedTitle}&rdquo;...
            </div>
          ) : inspectorSummary ? (
            <div className="mt-4">
              {inspectorSummary.thumbnail ? (
                <img
                  src={inspectorSummary.thumbnail.source}
                  alt={inspectorSummary.displayTitle}
                  referrerPolicy="no-referrer"
                  className="mb-4 h-44 w-full rounded-lg object-cover border"
                  style={{ borderColor: 'var(--border-hairline)' }}
                />
              ) : (
                <div
                  className="mb-4 flex h-32 w-full items-center justify-center rounded-lg border"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-hairline)',
                    color: 'var(--text-muted)',
                  }}
                >
                  <BookOpen className="h-6 w-6" aria-hidden="true" />
                </div>
              )}

              {inspectorSummary.description && (
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>
                  {inspectorSummary.description}
                </p>
              )}
              <h3
                className="font-display mt-1 text-2xl font-semibold leading-tight"
                style={{ color: 'var(--text-primary)' }}
              >
                {inspectorSummary.displayTitle}
              </h3>
              <p
                className="font-serif-prose mt-3 line-clamp-6 text-sm leading-relaxed"
                style={{ color: 'var(--text-secondary)' }}
              >
                {inspectorSummary.extract}
              </p>
            </div>
          ) : (
            <div className="py-10 text-sm" style={{ color: 'var(--text-muted)' }}>
              Select any connected node on the constellation to inspect its overview.
            </div>
          )}
        </div>

        {inspectorSummary &&
          inspectorSummary.title.toLowerCase() !== article.title.toLowerCase() && (
            <div className="mt-6 flex items-center gap-2.5 pt-4 border-t" style={{ borderColor: 'var(--border-hairline)' }}>
              <button
                type="button"
                onClick={() => onOpenArticle(inspectorSummary.title, lang)}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-xs font-medium text-white transition-opacity hover:opacity-90 whitespace-nowrap"
                style={{ backgroundColor: 'var(--accent)' }}
              >
                <span>Open Article</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onPeekArticle(inspectorSummary.title, lang)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border px-3 py-2.5 text-xs font-medium whitespace-nowrap"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                  color: 'var(--text-primary)',
                }}
              >
                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Peek</span>
              </button>
            </div>
          )}
      </aside>
    </div>
  );
}
