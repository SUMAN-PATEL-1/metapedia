import { Search } from 'lucide-react';
import type { AppView } from '../types/wiki';

interface HeaderProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenSearch: () => void;
  readingProgress?: number;
}

const NAV_ITEMS: Array<{ id: AppView; label: string }> = [
  { id: 'front', label: 'Front Page' },
  { id: 'explore', label: 'Atlas' },
  { id: 'onthisday', label: 'Almanac' },
  { id: 'saved', label: 'Library' },
];

export function Header({
  activeView,
  onNavigate,
  onOpenSearch,
  readingProgress,
}: HeaderProps) {
  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md transition-colors duration-200"
      style={{
        backgroundColor: 'color-mix(in srgb, var(--bg-canvas) 90%, transparent)',
        borderColor: 'var(--border-hairline)',
      }}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('front')}
          className="font-display cursor-pointer text-xl font-bold tracking-tight whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4"
          style={{ color: 'var(--text-primary)' }}
        >
          Wikipedia
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className="relative cursor-pointer py-1 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-4"
                style={{
                  color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                }}
              >
                <span className="hover:underline underline-offset-4">{item.label}</span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 -bottom-[21px] h-[2px]"
                    style={{ backgroundColor: 'var(--accent)' }}
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2"
            style={{
              backgroundColor: 'var(--accent)',
              color: '#ffffff',
            }}
          >
            <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>Search</span>
          </button>
        </div>
      </div>

      {/* Compact mobile nav bar */}
      <nav
        aria-label="Mobile navigation"
        className="flex md:hidden items-center justify-around border-t px-2 py-1.5 text-xs font-medium"
        style={{ borderColor: 'var(--border-hairline)' }}
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className="min-h-[36px] cursor-pointer px-2.5 py-1 whitespace-nowrap shrink-0"
              style={{
                color: isActive ? 'var(--accent)' : 'var(--text-secondary)',
                textDecoration: isActive ? 'underline' : 'none',
                textUnderlineOffset: '4px',
              }}
            >
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Reading depth progress bar */}
      {typeof readingProgress === 'number' && (
        <div
          aria-hidden="true"
          className="h-[2px] w-full overflow-hidden"
          style={{ backgroundColor: 'var(--border-hairline)' }}
        >
          <div
            className="h-full transition-transform duration-100 origin-left"
            style={{
              backgroundColor: 'var(--accent)',
              transform: `scaleX(${Math.max(0, Math.min(1, readingProgress))})`,
            }}
          />
        </div>
      )}
    </header>
  );
}
