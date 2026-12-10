import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { generateGalleryCatalog } from './art/galleryCatalog';
import {
  buildMuseumWingFromPortfolio,
  buildRoomWorksFromPortfolio,
  fetchWordPressPortfolio,
  wpItemToArtworkSpec,
} from './art/wordpressPortfolio';
import { CommissionModal } from './components/CommissionModal';
import { ExhibitionCatalogSection } from './components/ExhibitionCatalogSection';
import { HighResArtworkModal } from './components/HighResArtworkModal';
import { MuseumHeroSection } from './components/MuseumHeroSection';
import { MuseumSceneController } from './museum/MuseumSceneController';
import { ArtworkSpec, MediumType, WpPortfolioItem } from './types/gallery';

export default function App() {
  const [wpItems, setWpItems] = useState<WpPortfolioItem[]>([]);
  const [productCount, setProductCount] = useState(0);
  const [isLoadingPortfolio, setIsLoadingPortfolio] = useState(true);
  const [portfolioError, setPortfolioError] = useState<string | null>(null);
  const [wingBatch, setWingBatch] = useState(0);
  const [autoRehang, setAutoRehang] = useState(true);
  const [proceduralMode, setProceduralMode] = useState(false);
  const [proceduralSeed, setProceduralSeed] = useState(202604);
  const [pinnedOverride, setPinnedOverride] = useState<ArtworkSpec | null>(null);

  const roomBatchesRef = useRef<[number, number, number, number]>([0, 0, 0, 0]);
  const controllerRef = useRef<MuseumSceneController | null>(null);
  const [highResArtwork, setHighResArtwork] = useState<ArtworkSpec | null>(null);
  const [commissionOpen, setCommissionOpen] = useState(false);
  const [commissionMedium, setCommissionMedium] = useState<MediumType>('acrylic');

  const loadPortfolio = useCallback(async () => {
    setIsLoadingPortfolio(true);
    setPortfolioError(null);
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const data = await fetchWordPressPortfolio();
        setWpItems(data.items);
        setProductCount(data.productCount || 0);
        setIsLoadingPortfolio(false);
        return;
      } catch (err) {
        if (attempt === 0) {
          await new Promise((r) => setTimeout(r, 1200));
          continue;
        }
        setPortfolioError(
          err instanceof Error ? err.message : 'Failed to reach WordPress API'
        );
      }
    }
    setIsLoadingPortfolio(false);
  }, []);

  useEffect(() => {
    loadPortfolio();
  }, [loadPortfolio]);

  const allWorks = useMemo(
    () => wpItems.map((item) => wpItemToArtworkSpec(item)),
    [wpItems]
  );

  const hungArtworks = useMemo(() => {
    if (proceduralMode) {
      return generateGalleryCatalog(proceduralSeed);
    }
    const baseWing = buildMuseumWingFromPortfolio(wpItems, wingBatch);
    if (!pinnedOverride || baseWing.length === 0) return baseWing;

    const alreadyHung = baseWing.some((a) => a.id === pinnedOverride.id);
    if (alreadyHung) return baseWing;

    const targetRoom = pinnedOverride.roomIndex;
    const slotIdx = baseWing.findIndex((a) => a.roomIndex === targetRoom);
    const replaceAt = slotIdx >= 0 ? slotIdx : 0;
    const slot = baseWing[replaceAt];

    const updated = [...baseWing];
    updated[replaceAt] = {
      ...pinnedOverride,
      wallSide: slot.wallSide,
      position: slot.position,
      rotationY: slot.rotationY,
    };
    return updated;
  }, [wpItems, wingBatch, pinnedOverride, proceduralMode, proceduralSeed]);

  const handleNextWing = useCallback(() => {
    setPinnedOverride(null);
    if (proceduralMode) {
      setProceduralSeed((s) => s + 7919);
      return;
    }
    setWingBatch((b) => {
      const next = b + 1;
      roomBatchesRef.current = [next, next, next, next];
      return next;
    });
  }, [proceduralMode]);

  // Automatic behind-the-scenes room rehanging as the camera walks between rooms
  const handleRoomTransition = useCallback(
    (nextRoomIndex: number) => {
      if (!autoRehang || !controllerRef.current) return;

      for (let r = 0; r < 4; r++) {
        if (Math.abs(r - nextRoomIndex) >= 2) {
          roomBatchesRef.current[r] += 1;
          if (proceduralMode) {
            const genWing = generateGalleryCatalog(
              proceduralSeed + roomBatchesRef.current[r] * 1013
            );
            const roomSlice = genWing.filter((a) => a.roomIndex === r);
            controllerRef.current.replaceRoomArtworks(r, roomSlice);
          } else if (wpItems.length > 0) {
            const nextWorks = buildRoomWorksFromPortfolio(
              wpItems,
              r,
              roomBatchesRef.current[r]
            );
            controllerRef.current.replaceRoomArtworks(r, nextWorks);
          }
        }
      }
    },
    [autoRehang, proceduralMode, proceduralSeed, wpItems]
  );

  const handleLocateIn3D = useCallback(
    (artwork: ArtworkSpec) => {
      setProceduralMode(false);
      const isHung = !proceduralMode && hungArtworks.some((a) => a.id === artwork.id);
      if (!isHung) {
        setPinnedOverride(artwork);
      }

      document
        .getElementById('walkthrough')
        ?.scrollIntoView({ behavior: 'smooth', block: 'start' });

      setTimeout(() => {
        controllerRef.current?.focusArtwork(artwork.id);
      }, isHung ? 260 : 440);
    },
    [hungArtworks, proceduralMode]
  );

  const handleScrollToCatalog = useCallback(() => {
    document
      .getElementById('exhibition')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F3EC] text-[#1C1917]">
      <header className="sticky top-0 z-30 h-[68px] bg-[#F6F3EC]/95 border-b border-stone-300/80">
        <div className="h-full max-w-[1400px] mx-auto px-6 md:px-10 flex items-center justify-between gap-8">
          <a
            href="#walkthrough"
            className="font-serif text-2xl font-semibold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0"
          >
            Harmarium
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-stone-600">
            <a
              href="#walkthrough"
              className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Walkthrough
            </a>
            <a
              href="#exhibition"
              className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Exhibition
            </a>
            <a
              href="#mediums"
              className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Wings
            </a>
            <a
              href="#about"
              className="hover:text-[#1C1917] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              About
            </a>
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={() => {
                setCommissionMedium('acrylic');
                setCommissionOpen(true);
              }}
              className="px-4 py-2 text-xs font-medium bg-[#1C1917] text-[#F6F3EC] rounded-md hover:bg-stone-800 transition-colors whitespace-nowrap shrink-0"
            >
              Commission Portrait
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <MuseumHeroSection
          artworks={hungArtworks}
          totalPortfolioCount={allWorks.length}
          productCount={productCount}
          wingBatch={wingBatch}
          autoRehang={autoRehang}
          proceduralMode={proceduralMode}
          isLoadingPortfolio={isLoadingPortfolio}
          portfolioError={portfolioError}
          controllerRef={controllerRef}
          onToggleAutoRehang={() => setAutoRehang((v) => !v)}
          onToggleProceduralMode={() => setProceduralMode((v) => !v)}
          onNextWing={handleNextWing}
          onRoomTransition={handleRoomTransition}
          onRetryPortfolio={loadPortfolio}
          onOpenHighRes={(art) => setHighResArtwork(art)}
          onScrollToCatalog={handleScrollToCatalog}
        />

        <ExhibitionCatalogSection
          allWorks={allWorks}
          isLoading={isLoadingPortfolio}
          error={portfolioError}
          onRetry={loadPortfolio}
          onLocateIn3D={handleLocateIn3D}
          onOpenHighRes={(art) => setHighResArtwork(art)}
          onNextWing={handleNextWing}
          onOpenCommission={(med) => {
            if (med) setCommissionMedium(med);
            setCommissionOpen(true);
          }}
        />
      </main>

      <footer className="bg-[#EFEAE0] border-t border-stone-300/80">
        <div className="max-w-[1400px] mx-auto px-6 md:px-10 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-stone-600">
          <div className="flex items-center gap-3">
            <span className="font-serif text-base font-medium text-[#1C1917]">
              Harmarium
            </span>
            <span aria-hidden="true">·</span>
            <span>
              WordPress Portfolio &amp; Shop Museum ({allWorks.length} Works)
            </span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#walkthrough" className="hover:text-[#1C1917] transition-colors">
              Gallery Walkthrough
            </a>
            <a href="#exhibition" className="hover:text-[#1C1917] transition-colors">
              Catalogue
            </a>
            <a
              href="https://harmarium.com/shop/"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#1C1917] transition-colors"
            >
              Shop
            </a>
            <a
              href="https://harmarium.com"
              target="_blank"
              rel="noreferrer"
              className="hover:text-[#1C1917] transition-colors"
            >
              harmarium.com
            </a>
          </div>
        </div>
      </footer>

      <HighResArtworkModal
        artwork={highResArtwork}
        allArtworks={allWorks}
        onClose={() => setHighResArtwork(null)}
        onSelectArtwork={(art) => setHighResArtwork(art)}
        onJumpTo3D={handleLocateIn3D}
      />

      <CommissionModal
        open={commissionOpen}
        defaultMedium={commissionMedium}
        onClose={() => setCommissionOpen(false)}
      />
    </div>
  );
}
