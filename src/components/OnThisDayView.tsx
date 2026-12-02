import { ArrowRight, Calendar } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getOnThisDay } from '../services/wikiApi';
import type { OnThisDayEvent, OnThisDayFeed } from '../types/wiki';

interface OnThisDayViewProps {
  lang: string;
  onOpenArticle: (title: string, lang?: string) => void;
}

type CategoryFilter = 'all' | 'events' | 'births' | 'deaths' | 'holidays';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export function OnThisDayView({ lang, onOpenArticle }: OnThisDayViewProps) {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [day, setDay] = useState(now.getDate());
  const [filter, setFilter] = useState<CategoryFilter>('all');
  const [feed, setFeed] = useState<OnThisDayFeed | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    getOnThisDay(month, day, lang)
      .then((data) => {
        if (!cancelled) {
          setFeed(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError('Could not load historical records for this date.');
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [month, day, lang]);

  const getItems = (): Array<OnThisDayEvent & { categoryLabel: string }> => {
    if (!feed) return [];
    const list: Array<OnThisDayEvent & { categoryLabel: string }> = [];

    if (filter === 'all' || filter === 'events') {
      const source =
        filter === 'all' ? feed.selected || feed.events || [] : feed.events || [];
      source.forEach((e) => list.push({ ...e, categoryLabel: 'Event' }));
    }
    if (filter === 'all' || filter === 'births') {
      (feed.births || [])
        .slice(0, filter === 'all' ? 8 : 30)
        .forEach((e) => list.push({ ...e, categoryLabel: 'Birth' }));
    }
    if (filter === 'all' || filter === 'deaths') {
      (feed.deaths || [])
        .slice(0, filter === 'all' ? 8 : 30)
        .forEach((e) => list.push({ ...e, categoryLabel: 'Death' }));
    }
    if (filter === 'all' || filter === 'holidays') {
      (feed.holidays || []).forEach((e) =>
        list.push({ ...e, categoryLabel: 'Observance' })
      );
    }

    return list.sort((a, b) => (b.year ?? -9999) - (a.year ?? -9999));
  };

  const items = getItems();

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-8 pb-20 pt-8 sm:pt-12">
      {/* Header & Date Selector */}
      <section
        className="flex flex-col gap-6 border-b pb-8 lg:flex-row lg:items-end lg:justify-between"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        <div>
          <p className="text-xs font-medium" style={{ color: 'var(--text-muted)' }}>
            Historical Almanac · Wikimedia Chronology
          </p>
          <h1
            className="font-display text-balance mt-2 text-4xl sm:text-5xl font-semibold tracking-tight"
            style={{ color: 'var(--text-primary)' }}
          >
            {MONTHS[month - 1]} {day}
          </h1>
          <p
            className="mt-2 max-w-xl text-sm sm:text-base"
            style={{ color: 'var(--text-secondary)' }}
          >
            Anniversaries, historical turning points, births, and observances recorded on this calendar date.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <Calendar
              className="h-4 w-4"
              style={{ color: 'var(--text-muted)' }}
              aria-hidden="true"
            />
            <select
              aria-label="Select month"
              value={month}
              onChange={(e) => setMonth(Number(e.target.value))}
              className="h-10 cursor-pointer rounded-lg border px-3 text-sm font-medium outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {MONTHS.map((m, i) => (
                <option key={m} value={i + 1}>
                  {m}
                </option>
              ))}
            </select>
            <select
              aria-label="Select day"
              value={day}
              onChange={(e) => setDay(Number(e.target.value))}
              className="h-10 cursor-pointer rounded-lg border px-3 text-sm font-medium tabular-nums outline-none"
              style={{
                backgroundColor: 'var(--bg-elevated)',
                borderColor: 'var(--border-hairline)',
                color: 'var(--text-primary)',
              }}
            >
              {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div
            role="group"
            aria-label="Filter historical records"
            className="flex items-center rounded-lg border p-1"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            {(
              [
                { id: 'all', label: 'All' },
                { id: 'events', label: 'Events' },
                { id: 'births', label: 'Births' },
                { id: 'deaths', label: 'Deaths' },
                { id: 'holidays', label: 'Observances' },
              ] as Array<{ id: CategoryFilter; label: string }>
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className="cursor-pointer rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: active ? 'var(--bg-elevated)' : 'transparent',
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {loading && (
        <div className="py-16 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          Retrieving historical chronicle...
        </div>
      )}

      {error && !loading && (
        <div className="py-16 text-center text-sm" style={{ color: 'var(--text-secondary)' }}>
          {error}
        </div>
      )}

      {!loading && !error && (
        <div
          className="divide-y"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          {items.map((item, idx) => (
            <div
              key={`${item.categoryLabel}-${item.year ?? 'none'}-${idx}`}
              className="grid grid-cols-1 gap-4 py-6 md:grid-cols-12 md:items-start"
            >
              <div className="md:col-span-2">
                <div
                  className="font-mono-data tabular-nums text-lg font-semibold"
                  style={{ color: 'var(--accent)' }}
                >
                  {item.year !== undefined ? item.year : 'Annual'}
                </div>
                <div
                  className="mt-0.5 text-xs"
                  style={{ color: 'var(--text-muted)' }}
                >
                  {item.categoryLabel}
                </div>
              </div>

              <div className="md:col-span-6">
                <p
                  className="font-serif-prose text-base leading-relaxed"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {item.text}
                </p>
              </div>

              <div className="md:col-span-4 space-y-2">
                {item.pages?.slice(0, 2).map((page) => (
                  <button
                    key={page.title}
                    type="button"
                    onClick={() => onOpenArticle(page.title, lang)}
                    className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-lg border p-2.5 text-left transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-hairline)',
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div
                        className="truncate text-xs font-semibold group-hover:underline underline-offset-4"
                        style={{ color: 'var(--text-primary)' }}
                      >
                        {(page.displaytitle || page.title).replace(/<[^>]+>/g, '')}
                      </div>
                      {page.description && (
                        <div
                          className="truncate text-xs mt-0.5"
                          style={{ color: 'var(--text-secondary)' }}
                        >
                          {page.description}
                        </div>
                      )}
                    </div>
                    <ArrowRight
                      className="h-3.5 w-3.5 shrink-0 opacity-60"
                      style={{ color: 'var(--text-muted)' }}
                      aria-hidden="true"
                    />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
