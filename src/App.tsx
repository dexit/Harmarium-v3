import React, { useCallback, useMemo, useRef, useState } from 'react';
import { generateGalleryCatalog } from './art/galleryCatalog';
import { CommissionModal } from './components/CommissionModal';
import { ExhibitionCatalogSection } from './components/ExhibitionCatalogSection';
import { HighResArtworkModal } from './components/HighResArtworkModal';
import { MuseumHeroSection } from './components/MuseumHeroSection';
import { MuseumSceneController } from './museum/MuseumSceneController';
import { ArtworkSpec, MediumType } from './types/gallery';

export default function App() {
  const [exhibitionSeed, setExhibitionSeed] = useState<number>(202604);
  const artworks = useMemo(
    () => generateGalleryCatalog(exhibitionSeed),
    [exhibitionSeed]
  );

  const controllerRef = useRef<MuseumSceneController | null>(null);
  const [highResArtwork, setHighResArtwork] = useState<ArtworkSpec | null>(null);
  const [commissionOpen, setCommissionOpen] = useState(false);
  const [commissionMedium, setCommissionMedium] = useState<MediumType>('acrylic');

  const handleRegenerate = useCallback(() => {
    setExhibitionSeed((prev) => prev + 7919);
  }, []);

  const handleLocateIn3D = useCallback((artwork: ArtworkSpec) => {
    const heroEl = document.getElementById('walkthrough');
    heroEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => {
      controllerRef.current?.focusArtwork(artwork.id);
    }, 280);
  }, []);

  const handleScrollToCatalog = useCallback(() => {
    document
      .getElementById('exhibition')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F3EC] text-[#1C1917]">
      {/* Strict 3-Zone Top Navigation Bar */}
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
              Mediums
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
          artworks={artworks}
          controllerRef={controllerRef}
          onRegenerate={handleRegenerate}
          onOpenHighRes={(art) => setHighResArtwork(art)}
          onScrollToCatalog={handleScrollToCatalog}
        />

        <ExhibitionCatalogSection
          artworks={artworks}
          onLocateIn3D={handleLocateIn3D}
          onOpenHighRes={(art) => setHighResArtwork(art)}
          onRegenerate={handleRegenerate}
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
            <span>Generative Portrait Museum &amp; Atelier</span>
          </div>
          <div className="flex items-center gap-6">
            <a href="#walkthrough" className="hover:text-[#1C1917] transition-colors">
              Gallery Walkthrough
            </a>
            <a href="#exhibition" className="hover:text-[#1C1917] transition-colors">
              Catalogue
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
        allArtworks={artworks}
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
