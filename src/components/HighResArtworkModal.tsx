import React, { useEffect, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  ExternalLink,
  Maximize2,
  RotateCcw,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { renderProceduralArtwork } from '../art/proceduralArtEngine';
import { ArtworkSpec } from '../types/gallery';

interface HighResArtworkModalProps {
  artwork: ArtworkSpec | null;
  allArtworks: ArtworkSpec[];
  onClose: () => void;
  onSelectArtwork: (art: ArtworkSpec) => void;
  onJumpTo3D: (art: ArtworkSpec) => void;
}

export const HighResArtworkModal: React.FC<HighResArtworkModalProps> = ({
  artwork,
  allArtworks,
  onClose,
  onSelectArtwork,
  onJumpTo3D,
}) => {
  const sourceImageRef = useRef<HTMLImageElement | HTMLCanvasElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [loupeActive, setLoupeActive] = useState(false);
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(null);
  const [resolutionLabel, setResolutionLabel] = useState('');
  const [imageLoading, setImageLoading] = useState(false);
  const [sourceRevision, setSourceRevision] = useState(0);

  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  const drawStageCanvas = () => {
    const src = sourceImageRef.current;
    const dst = displayCanvasRef.current;
    const stage = stageRef.current;
    if (!src || !dst || !stage) return;

    const srcW = src instanceof HTMLImageElement ? src.naturalWidth : src.width;
    const srcH = src instanceof HTMLImageElement ? src.naturalHeight : src.height;
    if (!srcW || !srcH) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const stageW = stage.clientWidth;
    const stageH = stage.clientHeight;
    if (stageW === 0 || stageH === 0) return;

    if (dst.width !== Math.round(stageW * dpr) || dst.height !== Math.round(stageH * dpr)) {
      dst.width = Math.round(stageW * dpr);
      dst.height = Math.round(stageH * dpr);
    }

    const ctx = dst.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, stageW, stageH);

    const fitScale = Math.min((stageW - 64) / srcW, (stageH - 64) / srcH);
    const drawW = srcW * fitScale * zoom;
    const drawH = srcH * fitScale * zoom;

    const maxPanX = Math.max(0, (drawW - stageW * 0.72) / 2);
    const maxPanY = Math.max(0, (drawH - stageH * 0.72) / 2);
    const clampedX = Math.max(-maxPanX, Math.min(maxPanX, pan.x));
    const clampedY = Math.max(-maxPanY, Math.min(maxPanY, pan.y));

    const drawX = (stageW - drawW) / 2 + clampedX;
    const drawY = (stageH - drawH) / 2 + clampedY;

    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.fillRect(drawX + 8, drawY + 12, drawW, drawH);

    ctx.fillStyle = '#F4EFE4';
    const matPad = Math.max(6, 12 * zoom * 0.45);
    ctx.fillRect(drawX - matPad, drawY - matPad, drawW + matPad * 2, drawH + matPad * 2);

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, drawX, drawY, drawW, drawH);

    if (loupeActive && cursorPos) {
      const lx = cursorPos.x;
      const ly = cursorPos.y;
      const loupeRadius = 92;
      const macroFactor = 3.2;

      const relX = (lx - drawX) / drawW;
      const relY = (ly - drawY) / drawH;

      if (relX >= 0 && relX <= 1 && relY >= 0 && relY <= 1) {
        const srcX = relX * srcW;
        const srcY = relY * srcH;
        const sampleHalfW = loupeRadius / (fitScale * zoom) / macroFactor;
        const sampleHalfH = loupeRadius / (fitScale * zoom) / macroFactor;

        ctx.save();
        ctx.beginPath();
        ctx.arc(lx, ly, loupeRadius, 0, Math.PI * 2);
        ctx.clip();

        ctx.fillStyle = '#141210';
        ctx.fillRect(lx - loupeRadius, ly - loupeRadius, loupeRadius * 2, loupeRadius * 2);

        ctx.drawImage(
          src,
          srcX - sampleHalfW,
          srcY - sampleHalfH,
          sampleHalfW * 2,
          sampleHalfH * 2,
          lx - loupeRadius,
          ly - loupeRadius,
          loupeRadius * 2,
          loupeRadius * 2
        );
        ctx.restore();

        ctx.beginPath();
        ctx.arc(lx, ly, loupeRadius, 0, Math.PI * 2);
        ctx.strokeStyle = '#C8A96E';
        ctx.lineWidth = 3;
        ctx.stroke();

        ctx.strokeStyle = 'rgba(200, 169, 110, 0.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(lx - 10, ly);
        ctx.lineTo(lx + 10, ly);
        ctx.moveTo(lx, ly - 10);
        ctx.lineTo(lx, ly + 10);
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  useEffect(() => {
    if (!artwork) return;
    let cancelled = false;
    setZoom(1);
    setPan({ x: 0, y: 0 });

    const targetUrl = artwork.fullUrl || artwork.galleryUrl || artwork.thumbUrl;
    if (targetUrl) {
      setImageLoading(true);
      setResolutionLabel(artwork.pixelDimensions || 'Loading full resolution…');
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        if (cancelled) return;
        sourceImageRef.current = img;
        setResolutionLabel(`${img.naturalWidth} × ${img.naturalHeight} px`);
        setImageLoading(false);
        setSourceRevision((r) => r + 1);
      };
      img.onerror = () => {
        if (cancelled) return;
        const fallback = document.createElement('canvas');
        renderProceduralArtwork(artwork, fallback, 1440, 1800);
        sourceImageRef.current = fallback;
        setResolutionLabel('1440 × 1800 px');
        setImageLoading(false);
        setSourceRevision((r) => r + 1);
      };
      img.src = targetUrl;
    } else {
      const hiW =
        artwork.aspect === 'landscape' ? 2400 : artwork.aspect === 'square' ? 2048 : 2048;
      const hiH =
        artwork.aspect === 'landscape' ? 1744 : artwork.aspect === 'square' ? 2048 : 2560;
      const offscreen = document.createElement('canvas');
      renderProceduralArtwork(artwork, offscreen, hiW, hiH);
      sourceImageRef.current = offscreen;
      setResolutionLabel(`${hiW} × ${hiH} px`);
      setImageLoading(false);
      setSourceRevision((r) => r + 1);
    }

    return () => {
      cancelled = true;
    };
  }, [artwork]);

  useEffect(() => {
    drawStageCanvas();
  }, [artwork, sourceRevision, zoom, pan, loupeActive, cursorPos]);

  useEffect(() => {
    if (!artwork) return;
    const onResize = () => drawStageCanvas();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === '+' || e.key === '=')
        setZoom((z) => Math.min(8, Number((z + 0.6).toFixed(2))));
      if (e.key === '-')
        setZoom((z) => Math.max(1, Number((z - 0.6).toFixed(2))));
      if (e.key === '0') {
        setZoom(1);
        setPan({ x: 0, y: 0 });
      }
    };
    window.addEventListener('resize', onResize);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [artwork, onClose]);

  if (!artwork) return null;

  const currentIdx = allArtworks.findIndex((a) => a.id === artwork.id);
  const prevArtwork =
    currentIdx > 0 ? allArtworks[currentIdx - 1] : allArtworks[allArtworks.length - 1];
  const nextArtwork =
    currentIdx >= 0 && currentIdx < allArtworks.length - 1
      ? allArtworks[currentIdx + 1]
      : allArtworks[0];

  const handleStageWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.38 : -0.38;
    setZoom((z) => {
      const next = Math.max(1, Math.min(8, Number((z + delta).toFixed(2))));
      if (next === 1) setPan({ x: 0, y: 0 });
      return next;
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col lg:flex-row bg-[#161412] text-[#F6F3EC]"
      role="dialog"
      aria-modal="true"
      aria-label={`High-resolution view of ${artwork.title}`}
    >
      <div className="relative flex-1 flex flex-col min-h-[58vh] lg:min-h-0">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#1B1815]">
          <div className="flex items-center gap-3 text-xs text-stone-300">
            <span className="font-mono tabular-nums text-[#D6BC8D]">
              {artwork.accessionNumber}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate max-w-[200px] sm:max-w-none">{artwork.title}</span>
            <span aria-hidden="true" className="hidden sm:inline">
              ·
            </span>
            <span className="hidden sm:inline font-mono tabular-nums text-stone-400">
              {resolutionLabel}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLoupeActive((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                loupeActive
                  ? 'bg-[#9A3412] border-[#9A3412] text-white'
                  : 'bg-white/5 border-white/15 text-stone-200 hover:bg-white/10'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>Optical Loupe</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-white/15 bg-white/5 text-stone-200 hover:bg-white/15 transition-colors"
              aria-label="Close high-resolution viewer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={stageRef}
          onWheel={handleStageWheel}
          onDoubleClick={() => {
            if (zoom > 1.2) {
              setZoom(1);
              setPan({ x: 0, y: 0 });
            } else {
              setZoom(3.5);
            }
          }}
          onPointerDown={(e) => {
            isDraggingRef.current = true;
            dragStartRef.current = {
              x: e.clientX,
              y: e.clientY,
              panX: pan.x,
              panY: pan.y,
            };
            (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setCursorPos({ x: e.clientX - rect.left, y: e.clientY - rect.top });
            if (!isDraggingRef.current) return;
            const dx = e.clientX - dragStartRef.current.x;
            const dy = e.clientY - dragStartRef.current.y;
            setPan({
              x: dragStartRef.current.panX + dx,
              y: dragStartRef.current.panY + dy,
            });
          }}
          onPointerUp={(e) => {
            isDraggingRef.current = false;
            if ((e.currentTarget as HTMLElement).hasPointerCapture(e.pointerId)) {
              (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
            }
          }}
          onPointerLeave={() => setCursorPos(null)}
          className={`relative flex-1 overflow-hidden select-none ${
            loupeActive
              ? 'cursor-crosshair'
              : zoom > 1
              ? 'cursor-grab active:cursor-grabbing'
              : 'cursor-zoom-in'
          }`}
        >
          <canvas ref={displayCanvasRef} className="w-full h-full block" />
          {imageLoading && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#161412]/70">
              <span className="text-xs font-mono tracking-wider text-[#D6BC8D]">
                Loading high-resolution canvas…
              </span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-3 border-t border-white/10 bg-[#1B1815]">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setZoom((z) => {
                  const next = Math.max(1, Number((z - 0.5).toFixed(2)));
                  if (next === 1) setPan({ x: 0, y: 0 });
                  return next;
                })
              }
              className="p-2 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-stone-200 transition-colors"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <input
              type="range"
              min={1}
              max={8}
              step={0.1}
              value={zoom}
              onChange={(e) => {
                const next = parseFloat(e.target.value);
                setZoom(next);
                if (next === 1) setPan({ x: 0, y: 0 });
              }}
              aria-label="Zoom magnification"
              className="w-32 sm:w-44 accent-[#C8A96E]"
            />

            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(8, Number((z + 0.5).toFixed(2))))}
              className="p-2 rounded-md border border-white/15 bg-white/5 hover:bg-white/10 text-stone-200 transition-colors"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            <span className="ml-2 text-xs font-mono tabular-nums text-[#D6BC8D]">
              {zoom.toFixed(1)}×
            </span>

            <button
              type="button"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              className="ml-2 inline-flex items-center gap-1 px-2.5 py-1.5 text-xs text-stone-300 hover:text-white border border-white/10 rounded-md hover:bg-white/5 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>

          <p className="text-xs text-stone-400">
            Drag to pan across canvas · Scroll or double-click to magnify up to 8.0×
          </p>
        </div>
      </div>

      <aside className="w-full lg:w-[380px] shrink-0 border-t lg:border-t-0 lg:border-l border-white/10 bg-[#1F1C18] p-6 lg:p-8 flex flex-col justify-between overflow-y-auto">
        <div>
          <p className="text-xs font-mono tracking-widest uppercase text-[#D6BC8D]">
            {artwork.roomTitle}
          </p>
          <h2 className="mt-2 text-3xl font-serif font-medium text-[#F6F3EC] leading-tight">
            {artwork.title}
          </h2>
          <p className="mt-3 text-sm text-stone-300 leading-relaxed">
            {artwork.subjectNote}
          </p>

          <dl className="mt-7 divide-y divide-white/10 border-t border-b border-white/10 text-sm">
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-stone-400">Accession</dt>
              <dd className="font-mono tabular-nums text-stone-100">
                {artwork.accessionNumber}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-stone-400">Categories</dt>
              <dd className="text-right text-stone-100">{artwork.mediumLabel}</dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-stone-400">Resolution</dt>
              <dd className="font-mono tabular-nums text-stone-100">
                {resolutionLabel || artwork.dimensionsCm}
              </dd>
            </div>
            <div className="py-3 flex justify-between gap-4">
              <dt className="text-stone-400">Year</dt>
              <dd className="font-mono tabular-nums text-stone-100">{artwork.year}</dd>
            </div>
            {artwork.wpId && (
              <div className="py-3 flex justify-between gap-4">
                <dt className="text-stone-400">Portfolio ID</dt>
                <dd className="font-mono tabular-nums text-stone-100">#{artwork.wpId}</dd>
              </div>
            )}
          </dl>
        </div>

        <div className="mt-8 space-y-3">
          {artwork.productUrl && (
            <a
              href={artwork.productUrl}
              target="_blank"
              rel="noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#9A3412] text-white rounded-md hover:bg-[#B43D16] transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              <span>
                Shop Product on Harmarium
                {artwork.priceFormatted ? ` · ${artwork.priceFormatted}` : ''}
              </span>
            </a>
          )}

          <button
            type="button"
            onClick={() => {
              onJumpTo3D(artwork);
              onClose();
            }}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#F6F3EC] text-[#1C1917] rounded-md hover:bg-white transition-colors"
          >
            <Compass className="w-4 h-4" />
            <span>View Framed in 3D Gallery</span>
          </button>

          {artwork.wpLink && (
            <a
              href={artwork.wpLink}
              target="_blank"
              rel="noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium border border-white/15 rounded-md text-stone-200 hover:bg-white/10 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>View Original Post on Harmarium.com</span>
            </a>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onSelectArtwork(prevArtwork)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-white/15 rounded-md text-stone-200 hover:bg-white/10 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Previous</span>
            </button>
            <button
              type="button"
              onClick={() => onSelectArtwork(nextArtwork)}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium border border-white/15 rounded-md text-stone-200 hover:bg-white/10 transition-colors"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setZoom((z) => (z < 2.5 ? 4 : 1))}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs text-stone-400 hover:text-stone-200 transition-colors"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>Toggle 4.0× Detail Zoom</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
