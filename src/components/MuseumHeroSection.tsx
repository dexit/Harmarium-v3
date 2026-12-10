import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Maximize2,
  MoveDown,
  MoveUp,
  Palette,
  Pause,
  Play,
  RefreshCw,
  ShoppingBag,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { WP_ROOM_SPECS } from '../art/wordpressPortfolio';
import { MuseumSceneController } from '../museum/MuseumSceneController';
import { ArtworkSpec, CameraHudState } from '../types/gallery';

interface MuseumHeroSectionProps {
  artworks: ArtworkSpec[];
  totalPortfolioCount: number;
  productCount: number;
  wingBatch: number;
  autoRehang: boolean;
  proceduralMode: boolean;
  isLoadingPortfolio: boolean;
  portfolioError: string | null;
  controllerRef: React.MutableRefObject<MuseumSceneController | null>;
  onToggleAutoRehang: () => void;
  onToggleProceduralMode: () => void;
  onNextWing: () => void;
  onRoomTransition: (nextRoomIndex: number, prevRoomIndex: number) => void;
  onRetryPortfolio: () => void;
  onOpenHighRes: (artwork: ArtworkSpec) => void;
  onScrollToCatalog: () => void;
}

export const MuseumHeroSection: React.FC<MuseumHeroSectionProps> = ({
  artworks,
  totalPortfolioCount,
  productCount,
  wingBatch,
  autoRehang,
  proceduralMode,
  isLoadingPortfolio,
  portfolioError,
  controllerRef,
  onToggleAutoRehang,
  onToggleProceduralMode,
  onNextWing,
  onRoomTransition,
  onRetryPortfolio,
  onOpenHighRes,
  onScrollToCatalog,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const artworksRef = useRef<ArtworkSpec[]>(artworks);
  artworksRef.current = artworks;
  const onRoomTransitionRef = useRef(onRoomTransition);
  onRoomTransitionRef.current = onRoomTransition;

  const [hud, setHud] = useState<CameraHudState>({
    mode: 'walkthrough',
    currentRoomIndex: 0,
    zoomFactor: 1,
    focusedArtworkId: null,
    hoveredArtworkId: null,
    walkProgress: 0,
  });
  const [dockExpanded, setDockExpanded] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);

  // Initialize Three.js Museum Scene once in isolated canvas container
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    let controller: MuseumSceneController | null = null;
    try {
      controller = new MuseumSceneController(mount, artworksRef.current, {
        onHudUpdate: (nextHud) => setHud(nextHud),
        onArtworkSelect: () => {},
        onRoomTransition: (nextRoom, prevRoom) => {
          onRoomTransitionRef.current(nextRoom, prevRoom);
        },
        onWebglError: () => setWebglFailed(true),
      });
      controllerRef.current = controller;
    } catch {
      setWebglFailed(true);
    }

    const onKeyToggleHud = (e: KeyboardEvent) => {
      if (
        document.activeElement instanceof HTMLInputElement ||
        document.activeElement instanceof HTMLTextAreaElement
      ) {
        return;
      }
      if (e.key.toLowerCase() === 'h') {
        setDockExpanded((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyToggleHud);

    return () => {
      window.removeEventListener('keydown', onKeyToggleHud);
      controller?.dispose();
      controllerRef.current = null;
    };
  }, [controllerRef]);

  // Rebuild framed canvases whenever the hung artwork selection or mode updates
  const prevArtworksRef = useRef<ArtworkSpec[]>(artworks);
  useEffect(() => {
    if (prevArtworksRef.current === artworks) return;
    prevArtworksRef.current = artworks;
    if (artworks.length === 0) return;
    controllerRef.current?.rebuildArtworks(artworks);
  }, [artworks, controllerRef]);

  const focusedArtwork =
    artworks.find((a) => a.id === hud.focusedArtworkId) || null;
  const hoveredArtwork =
    artworks.find((a) => a.id === hud.hoveredArtworkId) || null;
  const activePlacard = focusedArtwork || hoveredArtwork;
  const currentRoom = WP_ROOM_SPECS[hud.currentRoomIndex] || WP_ROOM_SPECS[0];

  const inspectCandidate =
    activePlacard || artworks[hud.currentRoomIndex * 3] || artworks[0];

  return (
    <section
      id="walkthrough"
      className="relative w-full h-[calc(100vh-68px)] min-h-[660px] max-h-[980px] overflow-hidden bg-[#1D1A17] text-[#F6F3EC]"
    >
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Interactive 3D architectural museum walkthrough"
      />

      {webglFailed && artworks[0]?.galleryUrl && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1D1A17] p-8">
          <img
            src={artworks[0].galleryUrl}
            alt={artworks[0].title}
            referrerPolicy="no-referrer"
            className="max-h-[75vh] w-auto shadow-2xl border border-stone-700"
          />
        </div>
      )}

      {/* Measured Atmospheric Scrims */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-full md:w-[54%] bg-gradient-to-r from-[#141210]/82 via-[#141210]/38 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#141210]/85 via-[#141210]/35 to-transparent"
        aria-hidden="true"
      />

      {/* Semantic Editorial Hero Lockup */}
      <div className="pointer-events-none relative z-10 h-full max-w-[1400px] mx-auto px-6 md:px-10 flex flex-col justify-between pt-8 md:pt-12 pb-28">
        <div className="flex items-start justify-between gap-6">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-2 text-xs tracking-widest uppercase text-[#D6BC8D] font-medium">
              <span>{currentRoom.title}</span>
              <span aria-hidden="true">·</span>
              <span>
                {proceduralMode
                  ? 'Generative Atelier Studies'
                  : totalPortfolioCount > 0
                  ? `${totalPortfolioCount} Works · ${productCount} Shop Editions`
                  : isLoadingPortfolio
                  ? 'Loading Harmarium Archive'
                  : 'Harmarium Portfolio'}
              </span>
            </div>

            <h1
              className="mt-3 font-serif font-medium text-[#FBF9F5] leading-[1.04] tracking-tight"
              style={{
                fontSize: 'clamp(2.35rem, 4.1vw, 3.85rem)',
                textWrap: 'balance',
              }}
            >
              Harmarium Portrait Museum
            </h1>

            <p className="mt-4 max-w-md text-sm md:text-[15px] text-stone-200/95 leading-relaxed">
              Walking continuously through Harmarium&apos;s WordPress Portfolio and
              shop editions as rooms automatically rehang behind you. Drag to pan,
              click any canvas to approach, or magnify up to 8×.
            </p>

            {portfolioError && (
              <div className="pointer-events-auto mt-4 inline-flex items-center gap-3 px-3.5 py-2 bg-[#7F1D1D]/90 border border-white/20 rounded-md text-xs text-white">
                <span>Could not load WordPress archive ({portfolioError}).</span>
                <button
                  type="button"
                  onClick={onRetryPortfolio}
                  className="underline font-medium hover:text-stone-200"
                >
                  Retry
                </button>
              </div>
            )}

            <div className="pointer-events-auto mt-6 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onScrollToCatalog}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs md:text-sm font-medium bg-[#F6F3EC] text-[#1C1917] rounded-md hover:bg-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>
                  {totalPortfolioCount > 0
                    ? `Browse All ${totalPortfolioCount} Works`
                    : 'Browse Exhibition'}
                </span>
              </button>

              <button
                type="button"
                onClick={onNextWing}
                disabled={!proceduralMode && totalPortfolioCount === 0}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs md:text-sm font-medium bg-[#25211D]/90 text-[#F6F3EC] border border-white/20 rounded-md hover:bg-[#322C26] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Rehang Wing ({wingBatch + 1})</span>
              </button>

              <button
                type="button"
                onClick={onToggleProceduralMode}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  proceduralMode
                    ? 'bg-[#9A3412] border-[#9A3412] text-white'
                    : 'bg-[#25211D]/90 border-white/20 text-stone-200 hover:bg-[#322C26]'
                }`}
              >
                <Palette className="w-3.5 h-3.5" />
                <span>
                  {proceduralMode ? 'Show WordPress Works' : 'Generate New Art'}
                </span>
              </button>
            </div>
          </div>

          {activePlacard && (
            <div className="pointer-events-auto hidden md:block w-76 bg-[#1A1714]/95 border border-white/15 rounded-md p-4 shadow-xl">
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#D6BC8D]">
                <span>{activePlacard.accessionNumber}</span>
                <span>{hud.zoomFactor.toFixed(1)}× View</span>
              </div>
              <h2 className="mt-1.5 font-serif text-xl font-medium text-[#FBF9F5] leading-snug">
                {activePlacard.title}
              </h2>
              <p className="mt-1 text-xs text-stone-300">
                {activePlacard.mediumLabel} · {activePlacard.year}
              </p>

              <div className="mt-3.5 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenHighRes(activePlacard)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#9A3412] text-white rounded-md hover:bg-[#B43D16] transition-colors whitespace-nowrap"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>High-Res Zoom (8×)</span>
                  </button>

                  {focusedArtwork && (
                    <button
                      type="button"
                      onClick={() => controllerRef.current?.setWalkthroughMode(true)}
                      className="px-3 py-2 text-xs font-medium bg-white/10 text-stone-200 rounded-md hover:bg-white/15 transition-colors whitespace-nowrap"
                    >
                      Walk
                    </button>
                  )}
                </div>

                {activePlacard.productUrl && (
                  <a
                    href={activePlacard.productUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#F6F3EC] text-[#1C1917] rounded-md hover:bg-white transition-colors"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>
                      View Product
                      {activePlacard.priceFormatted
                        ? ` · ${activePlacard.priceFormatted}`
                        : ''}
                    </span>
                  </a>
                )}

                {activePlacard.wpLink && !activePlacard.productUrl && (
                  <a
                    href={activePlacard.wpLink}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-white/15 text-stone-200 rounded-md hover:bg-white/10 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>View on Harmarium.com</span>
                  </a>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Unified Collapsible Single-Row Bottom Control Dock */}
      <div className="pointer-events-none absolute inset-x-0 bottom-3.5 z-20 flex flex-col items-center px-3">
        <button
          type="button"
          onClick={() => setDockExpanded((v) => !v)}
          className="pointer-events-auto mb-1 inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-medium bg-[#181512]/95 text-stone-300 hover:text-white border border-white/15 rounded-md transition-colors whitespace-nowrap"
        >
          {dockExpanded ? (
            <>
              <ChevronDown className="w-3 h-3" />
              <span>Hide</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3 h-3" />
              <span>Controls</span>
            </>
          )}
        </button>

        {dockExpanded && (
          <div className="pointer-events-auto w-auto max-w-[96vw] overflow-x-auto bg-[#181512]/95 border border-white/15 rounded-lg px-2 py-1.5 shadow-2xl flex flex-nowrap items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                controllerRef.current?.setWalkthroughMode(
                  hud.mode !== 'walkthrough'
                )
              }
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                hud.mode === 'walkthrough'
                  ? 'bg-[#F6F3EC] text-[#1C1917]'
                  : 'bg-white/10 text-stone-100 hover:bg-white/15'
              }`}
            >
              {hud.mode === 'walkthrough' ? (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Pause</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Walk</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleAutoRehang}
              title={`Automatically rehang off-screen rooms: ${autoRehang ? 'On' : 'Off'}`}
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                autoRehang
                  ? 'bg-[#D6BC8D]/20 border-[#D6BC8D]/60 text-[#F3DFB9]'
                  : 'bg-white/5 border-white/10 text-stone-400 hover:text-white'
              }`}
            >
              <RefreshCw className="w-3 h-3" />
              <span>Auto</span>
            </button>

            <div className="flex flex-nowrap items-center gap-0.5 bg-white/5 p-0.5 rounded-md border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => controllerRef.current?.panBy(0.24, 0)}
                className="p-1.5 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Pan Left"
                aria-label="Pan Left"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.panBy(0, 0.12)}
                className="p-1.5 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Tilt Up"
                aria-label="Tilt Up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.panBy(0, -0.12)}
                className="p-1.5 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Tilt Down"
                aria-label="Tilt Down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.panBy(-0.24, 0)}
                className="p-1.5 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Pan Right"
                aria-label="Pan Right"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-3.5 bg-white/15 mx-0.5" aria-hidden="true" />
              <button
                type="button"
                onClick={() => controllerRef.current?.dolly(2.2)}
                className="p-1.5 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Step Forward"
                aria-label="Step Forward"
              >
                <MoveUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.dolly(-2.2)}
                className="p-1.5 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Step Backward"
                aria-label="Step Backward"
              >
                <MoveDown className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="hidden md:flex flex-nowrap items-center gap-0.5 bg-white/5 p-0.5 rounded-md border border-white/10 shrink-0">
              {WP_ROOM_SPECS.map((room) => {
                const active = hud.currentRoomIndex === room.index;
                return (
                  <button
                    key={room.index}
                    type="button"
                    onClick={() => controllerRef.current?.jumpToRoom(room.index)}
                    title={room.title}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#D6BC8D] text-[#1C1917]'
                        : 'text-stone-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {room.roman}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-nowrap items-center gap-0.5 bg-white/5 p-0.5 rounded-md border border-white/10 shrink-0">
              <button
                type="button"
                onClick={() => controllerRef.current?.adjustZoom(-0.45)}
                className="p-1.5 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Zoom Out"
                aria-label="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="px-1 text-[11px] font-mono tabular-nums text-[#D6BC8D] min-w-[36px] text-center whitespace-nowrap">
                {hud.zoomFactor.toFixed(1)}×
              </span>
              <button
                type="button"
                onClick={() => controllerRef.current?.adjustZoom(0.45)}
                className="p-1.5 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Zoom In"
                aria-label="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {inspectCandidate && (
              <button
                type="button"
                onClick={() => onOpenHighRes(inspectCandidate)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium bg-[#9A3412] text-white rounded-md hover:bg-[#B43D16] transition-colors whitespace-nowrap shrink-0"
                title="Open High-Resolution 8× Loupe"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>8×</span>
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
