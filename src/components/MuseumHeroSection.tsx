import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronDown,
  ChevronUp,
  Maximize2,
  MoveDown,
  MoveUp,
  Pause,
  Play,
  RefreshCw,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ROOM_SPECS } from '../art/galleryCatalog';
import { getArtworkDataUrl } from '../art/proceduralArtEngine';
import { MuseumSceneController } from '../museum/MuseumSceneController';
import { ArtworkSpec, CameraHudState } from '../types/gallery';

interface MuseumHeroSectionProps {
  artworks: ArtworkSpec[];
  controllerRef: React.MutableRefObject<MuseumSceneController | null>;
  onRegenerate: () => void;
  onOpenHighRes: (artwork: ArtworkSpec) => void;
  onScrollToCatalog: () => void;
}

export const MuseumHeroSection: React.FC<MuseumHeroSectionProps> = ({
  artworks,
  controllerRef,
  onRegenerate,
  onOpenHighRes,
  onScrollToCatalog,
}) => {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const artworksRef = useRef<ArtworkSpec[]>(artworks);
  artworksRef.current = artworks;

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

  // Rebuild framed canvases smoothly when user regenerates the exhibition
  const initialMountRef = useRef(true);
  useEffect(() => {
    if (initialMountRef.current) {
      initialMountRef.current = false;
      return;
    }
    controllerRef.current?.rebuildArtworks(artworks);
  }, [artworks, controllerRef]);

  const focusedArtwork =
    artworks.find((a) => a.id === hud.focusedArtworkId) || null;
  const hoveredArtwork =
    artworks.find((a) => a.id === hud.hoveredArtworkId) || null;
  const currentRoom = ROOM_SPECS[hud.currentRoomIndex] || ROOM_SPECS[0];

  // Fallback artwork to inspect if user clicks High-Res Zoom while walking
  const inspectCandidate =
    focusedArtwork ||
    hoveredArtwork ||
    artworks[hud.currentRoomIndex * 3] ||
    artworks[0];

  return (
    <section
      id="walkthrough"
      className="relative w-full h-[calc(100vh-68px)] min-h-[660px] max-h-[980px] overflow-hidden bg-[#1D1A17] text-[#F6F3EC]"
    >
      {/* Isolated WebGL Canvas Mount */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        aria-label="Interactive 3D architectural museum walkthrough"
      />

      {/* Graceful WebGL Fallback */}
      {webglFailed && artworks[0] && (
        <div className="absolute inset-0 flex items-center justify-center bg-[#1D1A17] p-8">
          <img
            src={getArtworkDataUrl(artworks[0], 960, 1200)}
            alt={artworks[0].title}
            className="max-h-[75vh] w-auto shadow-2xl border border-stone-700"
          />
        </div>
      )}

      {/* Measured Atmospheric Scrims for Legibility (Center stays 100% clear) */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-full md:w-[54%] bg-gradient-to-r from-[#141210]/82 via-[#141210]/38 to-transparent"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44 bg-gradient-to-t from-[#141210]/85 via-[#141210]/35 to-transparent"
        aria-hidden="true"
      />

      {/* Semantic Editorial Hero Lockup (Left Zone) */}
      <div className="pointer-events-none relative z-10 h-full max-w-[1400px] mx-auto px-6 md:px-10 flex flex-col justify-between pt-8 md:pt-12 pb-28">
        <div className="flex items-start justify-between gap-6">
          <div className="max-w-xl">
            <div className="flex flex-wrap items-center gap-2 text-xs tracking-widest uppercase text-[#D6BC8D] font-medium">
              <span>{currentRoom.title}</span>
              <span aria-hidden="true">·</span>
              <span>Programmatic Exhibition</span>
            </div>

            <h1
              className="mt-3 font-serif font-medium text-[#FBF9F5] leading-[1.04] tracking-tight"
              style={{
                fontSize: 'clamp(2.35rem, 4.1vw, 3.85rem)',
                textWrap: 'balance',
              }}
            >
              Living Rooms of Portraiture &amp; Light
            </h1>

            <p className="mt-4 max-w-md text-sm md:text-[15px] text-stone-200/95 leading-relaxed">
              Four interconnected galleries procedurally painted in acrylic impasto, oil
              pastel, watercolor, and archival ink. Drag anywhere to pan, click any
              canvas to approach, or magnify up to 8×.
            </p>

            <div className="pointer-events-auto mt-6 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onScrollToCatalog}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs md:text-sm font-medium bg-[#F6F3EC] text-[#1C1917] rounded-md hover:bg-white transition-colors whitespace-nowrap shrink-0"
              >
                <span>Browse Exhibition Index</span>
              </button>

              <button
                type="button"
                onClick={onRegenerate}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-xs md:text-sm font-medium bg-[#25211D]/90 text-[#F6F3EC] border border-white/20 rounded-md hover:bg-[#322C26] transition-colors whitespace-nowrap shrink-0"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Generate New Works</span>
              </button>
            </div>
          </div>

          {/* Focused or Hovered Artwork Placard (Top-Right, only when inspecting/hovering) */}
          {(focusedArtwork || hoveredArtwork) && (
            <div className="pointer-events-auto hidden md:block w-72 bg-[#1A1714]/95 border border-white/15 rounded-md p-4 shadow-xl">
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#D6BC8D]">
                <span>{(focusedArtwork || hoveredArtwork)!.accessionNumber}</span>
                <span>{hud.zoomFactor.toFixed(1)}× View</span>
              </div>
              <h2 className="mt-1.5 font-serif text-xl font-medium text-[#FBF9F5] leading-snug">
                {(focusedArtwork || hoveredArtwork)!.title}
              </h2>
              <p className="mt-1 text-xs text-stone-300">
                {(focusedArtwork || hoveredArtwork)!.mediumLabel} ·{' '}
                {(focusedArtwork || hoveredArtwork)!.dimensionsCm}
              </p>

              <div className="mt-3.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenHighRes((focusedArtwork || hoveredArtwork)!)
                  }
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
            </div>
          )}
        </div>
      </div>

      {/* Unified Collapsible Bottom Control Dock (Zero Backdrop-Filter over WebGL) */}
      <div className="pointer-events-none absolute inset-x-0 bottom-4 z-20 flex flex-col items-center px-4">
        <button
          type="button"
          onClick={() => setDockExpanded((v) => !v)}
          className="pointer-events-auto mb-1.5 inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-medium bg-[#181512]/95 text-stone-300 hover:text-white border border-white/15 rounded-md transition-colors whitespace-nowrap"
        >
          {dockExpanded ? (
            <>
              <ChevronDown className="w-3.5 h-3.5" />
              <span>Hide Controls</span>
            </>
          ) : (
            <>
              <ChevronUp className="w-3.5 h-3.5" />
              <span>Show Controls</span>
            </>
          )}
        </button>

        {dockExpanded && (
          <div className="pointer-events-auto w-full max-w-[960px] bg-[#181512]/95 border border-white/15 rounded-lg px-3.5 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-3">
            {/* 1. Walkthrough Play / Pause */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  controllerRef.current?.setWalkthroughMode(
                    hud.mode !== 'walkthrough'
                  )
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  hud.mode === 'walkthrough'
                    ? 'bg-[#F6F3EC] text-[#1C1917]'
                    : 'bg-white/10 text-stone-100 hover:bg-white/15'
                }`}
              >
                {hud.mode === 'walkthrough' ? (
                  <>
                    <Pause className="w-3.5 h-3.5" />
                    <span>Pause Walk</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    <span>Walkthrough</span>
                  </>
                )}
              </button>
            </div>

            {/* 2. Interactive Panning & Step Controls */}
            <div className="flex items-center gap-1 bg-white/5 p-1 rounded-md border border-white/10">
              <button
                type="button"
                onClick={() => controllerRef.current?.panBy(0.24, 0)}
                className="p-2 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Pan Left"
                aria-label="Pan Left"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.panBy(0, 0.12)}
                className="p-2 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Tilt Up"
                aria-label="Tilt Up"
              >
                <ArrowUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.panBy(0, -0.12)}
                className="p-2 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Tilt Down"
                aria-label="Tilt Down"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.panBy(-0.24, 0)}
                className="p-2 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Pan Right"
                aria-label="Pan Right"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <span className="w-px h-4 bg-white/15 mx-0.5" aria-hidden="true" />
              <button
                type="button"
                onClick={() => controllerRef.current?.dolly(2.2)}
                className="p-2 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Step Forward"
                aria-label="Step Forward"
              >
                <MoveUp className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => controllerRef.current?.dolly(-2.2)}
                className="p-2 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                title="Step Backward"
                aria-label="Step Backward"
              >
                <MoveDown className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* 3. Room Wing Selector */}
            <div className="hidden lg:flex items-center gap-1 bg-white/5 p-1 rounded-md border border-white/10">
              {ROOM_SPECS.map((room) => {
                const active = hud.currentRoomIndex === room.index;
                return (
                  <button
                    key={room.index}
                    type="button"
                    onClick={() => controllerRef.current?.jumpToRoom(room.index)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#D6BC8D] text-[#1C1917]'
                        : 'text-stone-300 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    Room {room.roman}
                  </button>
                );
              })}
            </div>

            {/* 4. 3D Optical Zoom & High-Res Loupe Trigger */}
            <div className="flex items-center gap-1.5">
              <div className="flex items-center gap-1 bg-white/5 p-1 rounded-md border border-white/10">
                <button
                  type="button"
                  onClick={() => controllerRef.current?.adjustZoom(-0.45)}
                  className="p-2 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
                  title="Zoom Out"
                  aria-label="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-1.5 text-xs font-mono tabular-nums text-[#D6BC8D] min-w-[42px] text-center">
                  {hud.zoomFactor.toFixed(1)}×
                </span>
                <button
                  type="button"
                  onClick={() => controllerRef.current?.adjustZoom(0.45)}
                  className="p-2 text-stone-200 hover:text-white hover:bg-white/10 rounded transition-colors"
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
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium bg-[#9A3412] text-white rounded-md hover:bg-[#B43D16] transition-colors whitespace-nowrap shrink-0"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Inspect 8×</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
