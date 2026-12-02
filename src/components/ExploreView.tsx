import { ArrowRight, Code2, Compass, RefreshCw, Shuffle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { getRandomArticle } from '../services/wikiApi';
import type { ArticleSummary } from '../types/wiki';
import { PolyglotStudio } from './PolyglotStudio';

export type ExploreTab = 'disciplines' | 'studio';

interface ExploreViewProps {
  lang: string;
  initialTab?: ExploreTab;
  onChangeTab?: (tab: ExploreTab) => void;
  onOpenArticle: (title: string, lang?: string) => void;
}

const ATLAS_PLATE_IMG =
  '/src/assets/images/knowledge_atlas_plate_1796226758463.jpg';

const DISCIPLINES = [
  {
    index: '01',
    title: 'Cosmos & Physical Sciences',
    summary:
      'Fundamental physics, observational astronomy, particle theory, and the architecture of space-time.',
    entries: [
      'General relativity',
      'James Webb Space Telescope',
      'Standard Model',
      'CRISPR',
      'Thermodynamics',
      'Voyager Golden Record',
    ],
  },
  {
    index: '02',
    title: 'History & Civilizations',
    summary:
      'Ancient empires, trade networks, archaeological discoveries, and turning points in human organization.',
    entries: [
      'Silk Road',
      'Rosetta Stone',
      'Library of Alexandria',
      'Bronze Age collapse',
      'Printing press',
      'Antikythera mechanism',
    ],
  },
  {
    index: '03',
    title: 'Mathematics & Computation',
    summary:
      'Number theory, algorithmic foundations, cryptography, and the formal language of logic.',
    entries: [
      'Euler’s identity',
      'Alan Turing',
      'Ada Lovelace',
      'Gödel’s incompleteness theorems',
      'Information theory',
      'Riemann hypothesis',
    ],
  },
  {
    index: '04',
    title: 'Architecture & Fine Arts',
    summary:
      'Monumental engineering, classical sculpture, modernist movements, and acoustic craftsmanship.',
    entries: [
      'Pantheon, Rome',
      'Bauhaus',
      'Hokusai',
      'Gothic architecture',
      'Sagrada Família',
      'Terracotta Army',
    ],
  },
  {
    index: '05',
    title: 'Earth & Biosphere',
    summary:
      'Plate tectonics, deep-sea ecosystems, atmospheric dynamics, and evolutionary biology.',
    entries: [
      'Mariana Trench',
      'Photosynthesis',
      'Plate tectonics',
      'Cambrian explosion',
      'Amazon rainforest',
      'Hydrothermal vent',
    ],
  },
  {
    index: '06',
    title: 'Philosophy & Literature',
    summary:
      'Epistemology, ethics, classic world epics, and the evolution of written thought.',
    entries: [
      'Epic of Gilgamesh',
      'Stoicism',
      'Socratic method',
      'Ibn Khaldun',
      'Don Quixote',
      'Phenomenology',
    ],
  },
];

export function ExploreView({
  lang,
  initialTab = 'disciplines',
  onChangeTab,
  onOpenArticle,
}: ExploreViewProps) {
  const [activeTab, setActiveTab] = useState<ExploreTab>(initialTab);
  const [discoveries, setDiscoveries] = useState<ArticleSummary[]>([]);
  const [loadingRandom, setLoadingRandom] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const handleTabSelect = (tab: ExploreTab) => {
    setActiveTab(tab);
    onChangeTab?.(tab);
  };

  const loadDiscoveries = async () => {
    setLoadingRandom(true);
    try {
      const results = await Promise.all([
        getRandomArticle(lang),
        getRandomArticle(lang),
        getRandomArticle(lang),
      ]);
      setDiscoveries(results);
    } catch {
      // Ignore transient failures
    } finally {
      setLoadingRandom(false);
    }
  };

  useEffect(() => {
    loadDiscoveries();
  }, [lang]);

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-8 pb-20 pt-8 sm:pt-12">
      {/* Atlas Workspace Switcher */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <div
          role="group"
          aria-label="Atlas workspace"
          className="inline-flex items-center gap-1 rounded-xl border p-1"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--border-hairline)',
          }}
        >
          <button
            type="button"
            onClick={() => handleTabSelect('disciplines')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            style={{
              backgroundColor:
                activeTab === 'disciplines' ? 'var(--bg-elevated)' : 'transparent',
              color:
                activeTab === 'disciplines'
                  ? 'var(--text-primary)'
                  : 'var(--text-secondary)',
            }}
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Knowledge Disciplines</span>
          </button>
          <button
            type="button"
            onClick={() => handleTabSelect('studio')}
            className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
            style={{
              backgroundColor:
                activeTab === 'studio' ? 'var(--bg-elevated)' : 'transparent',
              color:
                activeTab === 'studio'
                  ? 'var(--text-primary)'
                  : 'var(--text-secondary)',
            }}
          >
            <Code2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Polyglot Code Studio</span>
          </button>
        </div>

        <span className="text-xs" style={{ color: 'var(--text-muted)' }}>
          {activeTab === 'studio'
            ? 'Frontend × Backend × Database combinator'
            : 'Encyclopedic reading lists & random draw'}
        </span>
      </div>

      {activeTab === 'studio' ? (
        <PolyglotStudio lang={lang} onOpenArticle={onOpenArticle} />
      ) : (
        <>
          {/* Atlas Header */}
          <section
            className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch border-b pb-12"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="flex flex-col justify-between lg:col-span-7">
              <div>
                <p
                  className="text-xs font-medium"
                  style={{ color: 'var(--text-muted)' }}
                >
                  Knowledge Atlas · Curated Disciplines
                </p>
            <h1
              className="font-display text-balance mt-3 text-4xl sm:text-5xl font-semibold tracking-tight leading-[1.12]"
              style={{ color: 'var(--text-primary)' }}
            >
              Navigate Human Knowledge by Discipline
            </h1>
            <p
              className="font-serif-prose mt-4 max-w-2xl text-base sm:text-lg leading-relaxed"
              style={{ color: 'var(--text-secondary)' }}
            >
              Begin with foundational landmark articles across the sciences, humanities, and arts, or draw three unexpected entries directly from the live encyclopedia.
            </p>
          </div>

          <div className="mt-8 flex items-center gap-4">
            <button
              type="button"
              onClick={loadDiscoveries}
              disabled={loadingRandom}
              className="inline-flex cursor-pointer items-center gap-2 rounded-lg px-5 py-2.5 text-sm font-medium text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'var(--accent)' }}
            >
              <Shuffle className="h-4 w-4" aria-hidden="true" />
              <span>{loadingRandom ? 'Drawing Entries...' : 'Draw Random Trio'}</span>
            </button>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div
            className="h-64 sm:h-80 lg:h-full overflow-hidden rounded-xl border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <img
              src={ATLAS_PLATE_IMG}
              alt="Botanical and astronomical knowledge atlas engraving"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Live Random Discovery Trio */}
      {discoveries.length > 0 && (
        <section
          className="border-b py-10"
          style={{ borderColor: 'var(--border-hairline)' }}
        >
          <div className="mb-5 flex items-baseline justify-between">
            <h2
              className="font-display text-2xl font-semibold"
              style={{ color: 'var(--text-primary)' }}
            >
              Serendipity Desk
            </h2>
            <button
              type="button"
              onClick={loadDiscoveries}
              className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium hover:underline underline-offset-4"
              style={{ color: 'var(--accent)' }}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Refresh trio</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {discoveries.map((item) => (
              <button
                key={item.title}
                type="button"
                onClick={() => onOpenArticle(item.title, lang)}
                className="group flex flex-col justify-between rounded-xl border p-5 text-left transition-colors"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-hairline)',
                }}
              >
                <div>
                  {item.description && (
                    <div
                      className="text-xs truncate"
                      style={{ color: 'var(--text-muted)' }}
                    >
                      {item.description}
                    </div>
                  )}
                  <h3
                    className="font-display mt-1 text-xl font-semibold group-hover:underline underline-offset-4"
                    style={{ color: 'var(--text-primary)' }}
                  >
                    {item.displayTitle}
                  </h3>
                  <p
                    className="font-serif-prose mt-2.5 line-clamp-3 text-sm leading-relaxed"
                    style={{ color: 'var(--text-secondary)' }}
                  >
                    {item.extract}
                  </p>
                </div>
                <div
                  className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium"
                  style={{ color: 'var(--accent)' }}
                >
                  <span>Read entry</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Curated Disciplines Directory */}
      <section className="pt-10">
        <h2
          className="font-display text-2xl font-semibold mb-8"
          style={{ color: 'var(--text-primary)' }}
        >
          Foundational Reading Lists
        </h2>

        <div className="grid grid-cols-1 gap-8 md:grid-cols-2 lg:grid-cols-3">
          {DISCIPLINES.map((disc) => (
            <div
              key={disc.index}
              className="flex flex-col justify-between border-t pt-5"
              style={{ borderColor: 'var(--border-hairline)' }}
            >
              <div>
                <h3
                  className="font-display text-xl font-semibold"
                  style={{ color: 'var(--text-primary)' }}
                >
                  {disc.index}. {disc.title}
                </h3>
                <p
                  className="mt-2 text-sm leading-relaxed"
                  style={{ color: 'var(--text-secondary)' }}
                >
                  {disc.summary}
                </p>
              </div>

              <ul
                className="mt-5 divide-y border-t"
                style={{ borderColor: 'var(--border-hairline)' }}
              >
                {disc.entries.map((entry) => (
                  <li key={entry}>
                    <button
                      type="button"
                      onClick={() => onOpenArticle(entry, lang)}
                      className="flex w-full cursor-pointer items-center justify-between py-2.5 text-left text-sm font-medium transition-colors hover:underline underline-offset-4"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      <span>{entry}</span>
                      <ArrowRight
                        className="h-3.5 w-3.5 opacity-50"
                        aria-hidden="true"
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
        </>
      )}
    </main>
  );
}
