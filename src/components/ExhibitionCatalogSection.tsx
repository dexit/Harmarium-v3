import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Compass,
  ExternalLink,
  Maximize2,
  RefreshCw,
  Search,
  ShoppingBag,
} from 'lucide-react';
import { WP_ROOM_SPECS } from '../art/wordpressPortfolio';
import { ArtworkSpec, MediumType } from '../types/gallery';

interface ExhibitionCatalogSectionProps {
  allWorks: ArtworkSpec[];
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  onLocateIn3D: (artwork: ArtworkSpec) => void;
  onOpenHighRes: (artwork: ArtworkSpec) => void;
  onNextWing: () => void;
  onOpenCommission: (defaultMedium?: MediumType) => void;
}

const CATEGORY_TABS = [
  { slug: 'all', label: 'All Works' },
  { slug: 'shop', label: 'Shop Products' },
  { slug: 'painting', label: 'Paintings' },
  { slug: 'sketch', label: 'Sketches' },
  { slug: 'digital', label: 'Digital' },
  { slug: 'earlydays', label: 'Early Days' },
];

export const ExhibitionCatalogSection: React.FC<ExhibitionCatalogSectionProps> = ({
  allWorks,
  isLoading,
  error,
  onRetry,
  onLocateIn3D,
  onOpenHighRes,
  onNextWing,
  onOpenCommission,
}) => {
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [visibleCount, setVisibleCount] = useState<number>(24);
  const [failedImages, setFailedImages] = useState<Set<string>>(() => new Set());
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    counts.set('all', allWorks.length);
    let shopTotal = 0;
    allWorks.forEach((w) => {
      if (w.productUrl) shopTotal++;
      w.categorySlugs.forEach((slug) => {
        counts.set(slug, (counts.get(slug) || 0) + 1);
      });
    });
    counts.set('shop', shopTotal);
    return counts;
  }, [allWorks]);

  const filteredArtworks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allWorks.filter((art) => {
      const catOk =
        categoryFilter === 'all'
          ? true
          : categoryFilter === 'shop'
          ? Boolean(art.productUrl)
          : art.categorySlugs.includes(categoryFilter);
      if (!catOk) return false;
      if (!q) return true;
      return (
        art.title.toLowerCase().includes(q) ||
        art.subjectNote.toLowerCase().includes(q) ||
        art.mediumLabel.toLowerCase().includes(q)
      );
    });
  }, [allWorks, categoryFilter, searchQuery]);

  const displayedArtworks = filteredArtworks.slice(0, visibleCount);
  const hasMore = displayedArtworks.length < filteredArtworks.length;

  // Fluid IntersectionObserver automatic lazy pagination while scrolling
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!sentinel || !hasMore) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisibleCount((prev) => Math.min(filteredArtworks.length, prev + 24));
        }
      },
      { rootMargin: '450px 0px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, filteredArtworks.length]);

  return (
    <div className="bg-[#F6F3EC] text-[#1C1917]">
      <section
        id="exhibition"
        className="max-w-[1400px] mx-auto px-6 md:px-10 py-20 border-b border-stone-300/70"
      >
        <div className="flex flex-col gap-6 pb-8 border-b border-stone-300/80">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <p className="text-xs uppercase tracking-widest text-stone-500">
                WordPress Portfolio &amp; Shop Archive · Harmarium.com
              </p>
              <h2 className="mt-2 font-serif text-3xl md:text-4xl font-medium text-[#1C1917]">
                Complete Works Catalogue ({allWorks.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setVisibleCount(24);
                  }}
                  placeholder="Filter by title or subject…"
                  aria-label="Search portfolio artworks"
                  className="pl-8 pr-3 py-2 text-xs bg-white border border-stone-300 rounded-md w-56 focus:outline-none focus:border-[#1C1917]"
                />
              </div>

              <button
                type="button"
                onClick={onNextWing}
                disabled={allWorks.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-stone-400/70 rounded-md text-[#1C1917] hover:bg-[#EAE4D8] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Rehang 3D Wing</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAE4D8] rounded-md border border-stone-300/80 self-start">
            {CATEGORY_TABS.map((tab) => {
              const count = categoryCounts.get(tab.slug) || 0;
              return (
                <button
                  key={tab.slug}
                  type="button"
                  onClick={() => {
                    setCategoryFilter(tab.slug);
                    setVisibleCount(24);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === tab.slug
                      ? 'bg-[#1C1917] text-[#F6F3EC]'
                      : 'text-stone-700 hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {isLoading ? (
          <div className="py-20 text-center text-sm text-stone-600">
            Loading all portfolio and shop works from Harmarium WordPress REST API…
          </div>
        ) : error ? (
          <div className="py-16 text-center space-y-3">
            <p className="text-sm text-stone-700">
              Unable to load Harmarium portfolio: {error}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 text-xs font-medium bg-[#1C1917] text-[#F6F3EC] rounded-md"
            >
              Retry Fetch
            </button>
          </div>
        ) : filteredArtworks.length === 0 ? (
          <div className="py-16 text-center text-sm text-stone-600">
            No artworks match your current filter.
          </div>
        ) : (
          <>
            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
              {displayedArtworks.map((art) => {
                const imgBroken = failedImages.has(art.id);
                return (
                  <article key={art.id} className="group flex flex-col">
                    <button
                      type="button"
                      onClick={() => onOpenHighRes(art)}
                      className="relative aspect-[4/5] w-full overflow-hidden bg-[#EAE4D8] border border-stone-300/90 p-5 text-left transition-colors hover:border-stone-500"
                    >
                      <div className="w-full h-full bg-[#FBF9F5] p-2.5 shadow-sm border border-stone-300/70 flex items-center justify-center overflow-hidden">
                        {!imgBroken && (art.thumbUrl || art.galleryUrl) ? (
                          <img
                            src={art.thumbUrl || art.galleryUrl}
                            alt={art.title}
                            loading="lazy"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedImages((prev) => new Set(prev).add(art.id))
                            }
                            className="w-full h-full object-contain transition-transform duration-500 group-hover:scale-[1.02]"
                          />
                        ) : (
                          <div className="w-full h-full bg-[#EFEAE0] flex flex-col items-center justify-center p-4 text-center">
                            <span className="font-serif text-lg text-[#1C1917]">
                              {art.title}
                            </span>
                            <span className="mt-1 font-mono text-xs text-stone-500">
                              {art.accessionNumber}
                            </span>
                          </div>
                        )}
                      </div>
                    </button>

                    <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-stone-500">
                      <span className="font-mono tabular-nums">
                        {art.accessionNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{art.mediumLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{art.year}</span>
                      {art.priceFormatted && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-[#9A3412] font-medium">
                            {art.priceFormatted}
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
                      {art.title}
                    </h3>

                    <p className="mt-1 text-sm text-stone-600 line-clamp-2">
                      {art.subjectNote}
                    </p>

                    <div className="mt-4 pt-3 border-t border-stone-300/70 flex flex-wrap items-center justify-between gap-3 text-xs font-medium">
                      <button
                        type="button"
                        onClick={() => onLocateIn3D(art)}
                        className="inline-flex items-center gap-1.5 text-[#1C1917] hover:text-[#9A3412] transition-colors whitespace-nowrap"
                      >
                        <Compass className="w-3.5 h-3.5" />
                        <span>Walk in 3D</span>
                      </button>

                      <div className="flex items-center gap-4">
                        {art.productUrl ? (
                          <a
                            href={art.productUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-[#9A3412] hover:underline underline-offset-4 whitespace-nowrap"
                          >
                            <ShoppingBag className="w-3.5 h-3.5" />
                            <span>Shop Product</span>
                          </a>
                        ) : (
                          art.wpLink && (
                            <a
                              href={art.wpLink}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-stone-600 hover:text-[#1C1917] transition-colors whitespace-nowrap"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Portfolio</span>
                            </a>
                          )
                        )}

                        <button
                          type="button"
                          onClick={() => onOpenHighRes(art)}
                          className="inline-flex items-center gap-1 text-[#1C1917] hover:text-[#9A3412] transition-colors whitespace-nowrap"
                        >
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span>Zoom 8×</span>
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {hasMore && (
              <div
                ref={sentinelRef}
                className="mt-12 py-6 flex flex-col items-center justify-center gap-3 text-xs text-stone-500"
              >
                <span>
                  Showing {displayedArtworks.length} of {filteredArtworks.length} works ·
                  Scroll for more
                </span>
                <button
                  type="button"
                  onClick={() => setVisibleCount(filteredArtworks.length)}
                  className="px-4 py-2 font-medium border border-stone-400 text-[#1C1917] rounded-md hover:bg-[#EAE4D8] transition-colors"
                >
                  Load All {filteredArtworks.length} Works Immediately
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <section
        id="mediums"
        className="max-w-[1400px] mx-auto px-6 md:px-10 py-20 border-b border-stone-300/70"
      >
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-widest text-stone-500">
            Gallery Wings &amp; Disciplines
          </p>
          <h2 className="mt-2 font-serif text-3xl md:text-4xl font-medium text-[#1C1917]">
            Four Wings of the Harmarium Collection
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {WP_ROOM_SPECS.map((room) => (
            <div
              key={room.index}
              className="pt-5 border-t border-stone-400/70 flex flex-col justify-between"
            >
              <div>
                <p className="font-mono text-xs text-stone-500 tabular-nums">
                  Wing {room.roman} · {categoryCounts.get(room.categorySlug) || 0} works
                </p>
                <h3 className="mt-2 font-serif text-2xl font-medium text-[#1C1917]">
                  {room.title.split('·')[1]?.trim() || room.title}
                </h3>
                <p className="mt-2.5 text-sm text-stone-600 leading-relaxed">
                  {room.subtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={() => onOpenCommission(room.mediumFocus)}
                className="mt-6 self-start text-xs font-medium text-[#9A3412] hover:underline underline-offset-4"
              >
                Inquire in this medium
              </button>
            </div>
          ))}
        </div>
      </section>

      <section id="about" className="max-w-[1400px] mx-auto px-6 md:px-10 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs uppercase tracking-widest text-stone-500">
              Harmarium Portrait Art
            </p>
            <h2 className="mt-2 font-serif text-3xl md:text-4xl font-medium text-[#1C1917] leading-tight">
              Every Portfolio Study &amp; Shop Edition in Architectural Light
            </h2>
          </div>

          <div className="lg:col-span-7 max-w-prose">
            <p className="text-base text-stone-700 leading-[1.8] first-letter:text-5xl first-letter:font-serif first-letter:font-medium first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-[#1C1917]">
              Drawn live from Harmarium&apos;s WordPress Portfolio and WooCommerce
              shop catalogue, this walkthrough arranges paintings, sketches, digital
              portraits, and early studies inside four sunlit museum galleries.
            </p>
            <p className="mt-5 text-base text-stone-700 leading-[1.8]">
              As you walk through the rooms, behind-the-scenes galleries automatically
              rehang fresh works with priority-queued lazy loading, or switch to
              generative mode to synthesize original programmatic portrait studies
              on demand.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
