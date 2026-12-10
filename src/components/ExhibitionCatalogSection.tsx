import React, { useMemo, useState } from 'react';
import { Compass, Maximize2, RefreshCw } from 'lucide-react';
import { ROOM_SPECS } from '../art/galleryCatalog';
import { getArtworkDataUrl } from '../art/proceduralArtEngine';
import { ArtworkSpec, MediumType } from '../types/gallery';

interface ExhibitionCatalogSectionProps {
  artworks: ArtworkSpec[];
  onLocateIn3D: (artwork: ArtworkSpec) => void;
  onOpenHighRes: (artwork: ArtworkSpec) => void;
  onRegenerate: () => void;
  onOpenCommission: (defaultMedium?: MediumType) => void;
}

const FILTER_OPTIONS: Array<{ id: 'all' | MediumType; label: string }> = [
  { id: 'all', label: 'All Works' },
  { id: 'acrylic', label: 'Acrylic Impasto' },
  { id: 'oil_pastel', label: 'Oil Pastel' },
  { id: 'watercolor', label: 'Watercolor & Ink' },
  { id: 'archival_ink', label: 'Archival Ink' },
];

export const ExhibitionCatalogSection: React.FC<ExhibitionCatalogSectionProps> = ({
  artworks,
  onLocateIn3D,
  onOpenHighRes,
  onRegenerate,
  onOpenCommission,
}) => {
  const [mediumFilter, setMediumFilter] = useState<'all' | MediumType>('all');

  const filteredArtworks = useMemo(() => {
    if (mediumFilter === 'all') return artworks;
    return artworks.filter((a) => a.medium === mediumFilter);
  }, [artworks, mediumFilter]);

  const thumbnails = useMemo(() => {
    const map = new Map<string, string>();
    artworks.forEach((art) => {
      const w = art.aspect === 'landscape' ? 560 : art.aspect === 'square' ? 480 : 440;
      const h = art.aspect === 'landscape' ? 406 : art.aspect === 'square' ? 480 : 550;
      map.set(art.id, getArtworkDataUrl(art, w, h));
    });
    return map;
  }, [artworks]);

  return (
    <div className="bg-[#F6F3EC] text-[#1C1917]">
      {/* Exhibition Catalog Index */}
      <section
        id="exhibition"
        className="max-w-[1400px] mx-auto px-6 md:px-10 py-20 border-b border-stone-300/70"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8 border-b border-stone-300/80">
          <div>
            <p className="text-xs uppercase tracking-widest text-stone-500">
              Current Exhibition · Permanent &amp; Generative Wing
            </p>
            <h2 className="mt-2 font-serif text-3xl md:text-4xl font-medium text-[#1C1917]">
              Catalogue of Hung Works
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Interactive Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAE4D8] rounded-md border border-stone-300/80">
              {FILTER_OPTIONS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMediumFilter(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                    mediumFilter === opt.id
                      ? 'bg-[#1C1917] text-[#F6F3EC]'
                      : 'text-stone-700 hover:text-[#1C1917]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onRegenerate}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-stone-400/70 rounded-md text-[#1C1917] hover:bg-[#EAE4D8] transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Rehang Wing</span>
            </button>
          </div>
        </div>

        {/* Artwork Grid */}
        <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
          {filteredArtworks.map((art) => (
            <article key={art.id} className="group flex flex-col">
              <button
                type="button"
                onClick={() => onOpenHighRes(art)}
                className="relative aspect-[4/5] w-full overflow-hidden bg-[#EAE4D8] border border-stone-300/90 p-5 text-left transition-colors hover:border-stone-500"
              >
                <div className="w-full h-full bg-[#FBF9F5] p-2.5 shadow-sm border border-stone-300/70 flex items-center justify-center overflow-hidden">
                  <img
                    src={thumbnails.get(art.id)}
                    alt={`${art.title} — ${art.mediumLabel}`}
                    className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                </div>
              </button>

              <div className="mt-4 flex items-center gap-2 text-xs text-stone-500">
                <span className="font-mono tabular-nums">{art.accessionNumber}</span>
                <span aria-hidden="true">·</span>
                <span>Room {ROOM_SPECS[art.roomIndex]?.roman}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{art.dimensionsCm}</span>
              </div>

              <h3 className="mt-1 font-serif text-2xl font-medium text-[#1C1917]">
                {art.title}
              </h3>

              <p className="mt-1 text-sm text-stone-600 line-clamp-2">
                {art.subjectNote}
              </p>

              <div className="mt-4 pt-3 border-t border-stone-300/70 flex items-center justify-between gap-4 text-xs font-medium">
                <button
                  type="button"
                  onClick={() => onLocateIn3D(art)}
                  className="inline-flex items-center gap-1.5 text-[#1C1917] hover:text-[#9A3412] transition-colors whitespace-nowrap"
                >
                  <Compass className="w-3.5 h-3.5" />
                  <span>Walk to Frame in 3D</span>
                </button>

                <button
                  type="button"
                  onClick={() => onOpenHighRes(art)}
                  className="inline-flex items-center gap-1.5 text-[#9A3412] hover:text-[#7C2D12] transition-colors whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Zoom 8×</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Four Signature Mediums */}
      <section
        id="mediums"
        className="max-w-[1400px] mx-auto px-6 md:px-10 py-20 border-b border-stone-300/70"
      >
        <div className="max-w-2xl">
          <p className="text-xs uppercase tracking-widest text-stone-500">
            Studio Practice &amp; Materiality
          </p>
          <h2 className="mt-2 font-serif text-3xl md:text-4xl font-medium text-[#1C1917]">
            Four Mediums of Character Portraiture
          </h2>
        </div>

        <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
          {ROOM_SPECS.map((room) => (
            <div
              key={room.index}
              className="pt-5 border-t border-stone-400/70 flex flex-col justify-between"
            >
              <div>
                <p className="font-mono text-xs text-stone-500 tabular-nums">
                  Wing {room.roman}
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

      {/* Curatorial Note / About */}
      <section id="about" className="max-w-[1400px] mx-auto px-6 md:px-10 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-5">
            <p className="text-xs uppercase tracking-widest text-stone-500">
              Harmarium Portrait Art
            </p>
            <h2 className="mt-2 font-serif text-3xl md:text-4xl font-medium text-[#1C1917] leading-tight">
              Where Algorithmic Study Meets Tactile Portraiture
            </h2>
          </div>

          <div className="lg:col-span-7 max-w-prose">
            <p className="text-base text-stone-700 leading-[1.8] first-letter:text-5xl first-letter:font-serif first-letter:font-medium first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-[#1C1917]">
              Harmarium explores the quiet tension between classical portrait craft and
              generative composition. Each room in the architectural walkthrough renders
              original character studies directly onto textured digital canvases—mapping
              impasto ridges, wax-pastel hatching, capillary watercolor blooms, and
              archival ink lines that hold up under close 8× optical magnification.
            </p>
            <p className="mt-5 text-base text-stone-700 leading-[1.8]">
              Visitors can wander passively through the sunlit enfilade, pause to pan
              around the parquet galleries, or step directly up to any framed study to
              inspect its surface geometry and commission bespoke physical portraiture.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};
