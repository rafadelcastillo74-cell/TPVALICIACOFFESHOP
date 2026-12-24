import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type TouchEvent as ReactTouchEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';

export interface FocusRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface ZoomableCanvasProps {
  contentWidth: number;
  contentHeight: number;
  focusRect?: FocusRect | null;
  focusKey?: string;
  className?: string;
  children: (ctx: { zoom: number; isPanning: boolean }) => ReactNode;
  onBackgroundClick?: () => void;
}

const MIN_ZOOM = 0.2;
const MAX_ZOOM = 3;

function clampZoom(z: number): number {
  return Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Math.round(z * 100) / 100));
}

function getTouchDistance(t1: React.Touch, t2: React.Touch): number {
  return Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
}

function getTouchCenter(t1: React.Touch, t2: React.Touch) {
  return {
    x: (t1.clientX + t2.clientX) / 2,
    y: (t1.clientY + t2.clientY) / 2,
  };
}

export function ZoomableCanvas({
  contentWidth,
  contentHeight,
  focusRect = null,
  focusKey = 'all',
  className = '',
  children,
  onBackgroundClick,
}: ZoomableCanvasProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [animating, setAnimating] = useState(false);
  const animTimerRef = useRef<number | null>(null);
  const lastFocusKeyRef = useRef<string | null>(null);

  const fitDoneRef = useRef(false);
  const panRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const pinchRef = useRef<{
    startDist: number;
    startZoom: number;
    startOffsetX: number;
    startOffsetY: number;
    startCenterX: number;
    startCenterY: number;
  } | null>(null);
  const suppressClickRef = useRef(false);

  const fitRectToView = useCallback(
    (rectTarget: FocusRect | null, animate = false) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const vpRect = vp.getBoundingClientRect();
      if (vpRect.width <= 0 || vpRect.height <= 0) return;

      const target = rectTarget || { x: 0, y: 0, width: contentWidth, height: contentHeight };
      const pad = rectTarget ? 20 : 16;
      const safeW = Math.max(80, target.width);
      const safeH = Math.max(80, target.height);
      const scaleX = (vpRect.width - pad * 2) / safeW;
      const scaleY = (vpRect.height - pad * 2) / safeH;
      const maxAutoZoom = rectTarget ? 2.2 : 1;
      const nextZoom = clampZoom(Math.min(maxAutoZoom, Math.min(scaleX, scaleY)));
      const centerX = target.x + target.width / 2;
      const centerY = target.y + target.height / 2;
      const nextX = vpRect.width / 2 - centerX * nextZoom;
      const nextY = vpRect.height / 2 - centerY * nextZoom;

      if (animate) {
        if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
        setAnimating(true);
        animTimerRef.current = window.setTimeout(() => setAnimating(false), 320);
      } else {
        setAnimating(false);
      }

      setZoom(nextZoom);
      setOffset({ x: nextX, y: nextY });
    },
    [contentWidth, contentHeight]
  );

  const fitToView = useCallback(() => {
    fitRectToView(focusRect, true);
  }, [fitRectToView, focusRect]);

  const fitFullMap = useCallback(() => {
    fitRectToView(null, true);
  }, [fitRectToView]);

  useLayoutEffect(() => {
    if (!fitDoneRef.current) {
      fitRectToView(focusRect, false);
      fitDoneRef.current = true;
      lastFocusKeyRef.current = focusKey;
    }
  }, [fitRectToView, focusRect, focusKey]);

  useEffect(() => {
    if (!fitDoneRef.current) return;
    if (lastFocusKeyRef.current === focusKey) return;
    lastFocusKeyRef.current = focusKey;
    fitRectToView(focusRect, true);
  }, [focusKey, focusRect, fitRectToView]);

  useEffect(() => {
    return () => {
      if (animTimerRef.current) window.clearTimeout(animTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const ro = new ResizeObserver(() => {
      if (!fitDoneRef.current) return;
      // Keep map visible on orientation change or resize if viewport was tiny initially
      const rect = vp.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && zoom === 1 && offset.x === 0 && offset.y === 0) {
        fitToView();
      }
    });
    ro.observe(vp);
    return () => ro.disconnect();
  }, [fitToView, zoom, offset.x, offset.y]);

  const zoomAtPoint = useCallback(
    (nextZoomRaw: number, clientX?: number, clientY?: number) => {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const targetZoom = clampZoom(nextZoomRaw);
      const px = clientX !== undefined ? clientX - rect.left : rect.width / 2;
      const py = clientY !== undefined ? clientY - rect.top : rect.height / 2;

      setOffset((prev) => {
        const ratio = targetZoom / zoom;
        return {
          x: px - (px - prev.x) * ratio,
          y: py - (py - prev.y) * ratio,
        };
      });
      setZoom(targetZoom);
    },
    [zoom]
  );

  // Touch pinch-to-zoom handlers
  const handleTouchStart = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2) {
      panRef.current = null;
      setIsPanning(false);
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const center = getTouchCenter(t1, t2);
      pinchRef.current = {
        startDist: Math.max(10, getTouchDistance(t1, t2)),
        startZoom: zoom,
        startOffsetX: offset.x,
        startOffsetY: offset.y,
        startCenterX: center.x,
        startCenterY: center.y,
      };
      suppressClickRef.current = true;
    }
  };

  const handleTouchMove = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length === 2 && pinchRef.current) {
      const vp = viewportRef.current;
      if (!vp) return;
      const rect = vp.getBoundingClientRect();
      const p = pinchRef.current;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = getTouchDistance(t1, t2);
      const center = getTouchCenter(t1, t2);
      const nextZoom = clampZoom(p.startZoom * (dist / p.startDist));

      const startLocalX = p.startCenterX - rect.left;
      const startLocalY = p.startCenterY - rect.top;
      const worldX = (startLocalX - p.startOffsetX) / p.startZoom;
      const worldY = (startLocalY - p.startOffsetY) / p.startZoom;

      const curLocalX = center.x - rect.left;
      const curLocalY = center.y - rect.top;

      setZoom(nextZoom);
      setOffset({
        x: curLocalX - worldX * nextZoom,
        y: curLocalY - worldY * nextZoom,
      });
    }
  };

  const handleTouchEnd = (e: ReactTouchEvent<HTMLDivElement>) => {
    if (e.touches.length < 2) {
      pinchRef.current = null;
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    }
  };

  // Single-pointer drag panning (starts only on empty space or non-stopped drag)
  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || pinchRef.current) return;
    if ((e.target as HTMLElement).closest('[data-zoom-controls="true"]')) return;
    panRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (!pan || pinchRef.current || pan.pointerId !== e.pointerId) return;
    const dx = e.clientX - pan.startX;
    const dy = e.clientY - pan.startY;
    if (!pan.moved && Math.hypot(dx, dy) > 6) {
      pan.moved = true;
      setIsPanning(true);
      suppressClickRef.current = true;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if capture is unavailable
      }
    }
    if (pan.moved) {
      setOffset({ x: pan.origX + dx, y: pan.origY + dy });
    }
  };

  const handlePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const pan = panRef.current;
    if (!pan || pan.pointerId !== e.pointerId) return;
    const wasMoved = pan.moved;
    panRef.current = null;
    setIsPanning(false);
    if (wasMoved) {
      setTimeout(() => {
        suppressClickRef.current = false;
      }, 60);
    } else if (
      e.target === e.currentTarget ||
      (e.target as HTMLElement).dataset.canvasBg === 'true'
    ) {
      onBackgroundClick?.();
    }
  };

  const handleClickCapture = (e: React.MouseEvent<HTMLDivElement>) => {
    if (suppressClickRef.current) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleWheel = (e: ReactWheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) < 1) return;
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.12 : 0.89;
    zoomAtPoint(zoom * factor, e.clientX, e.clientY);
  };

  return (
    <div
      ref={viewportRef}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onClickCapture={handleClickCapture}
      onWheel={handleWheel}
      className={`relative overflow-hidden bg-[#F3F0EA] border border-[#E5E0D8] rounded-xl select-none touch-none ${
        isPanning ? 'cursor-grabbing' : 'cursor-grab'
      } ${className}`}
    >
      {/* Transformed map stage */}
      <div
        className={`absolute top-0 left-0 origin-top-left will-change-transform ${
          animating && !isPanning ? 'transition-transform duration-300 ease-out' : ''
        }`}
        style={{
          width: contentWidth,
          height: contentHeight,
          transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${zoom})`,
        }}
      >
        {children({ zoom, isPanning })}
      </div>

      {/* Floating zoom toolbar */}
      <div
        data-zoom-controls="true"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => e.stopPropagation()}
        className="absolute bottom-3 right-3 z-20 inline-flex items-center bg-white/95 backdrop-blur-sm border border-[#D6CFC4] rounded-xl shadow-sm overflow-hidden"
      >
        <button
          type="button"
          onClick={() => zoomAtPoint(zoom / 1.25)}
          aria-label="Alejar plano"
          className="w-10 h-10 flex items-center justify-center text-[#1C1917] hover:bg-[#F3F0EA] active:bg-[#E5E0D8] cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={fitToView}
          title="Ver plano completo"
          className="px-2.5 h-10 text-xs font-mono-tabular font-medium text-[#1C1917] border-x border-[#E5E0D8] hover:bg-[#F3F0EA] cursor-pointer min-w-[54px]"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => zoomAtPoint(zoom * 1.25)}
          aria-label="Acercar plano"
          className="w-10 h-10 flex items-center justify-center text-[#1C1917] hover:bg-[#F3F0EA] active:bg-[#E5E0D8] cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={fitFullMap}
          aria-label="Ajustar mapa completo"
          title="Ajustar mapa completo"
          className="w-10 h-10 flex items-center justify-center text-[#57534E] hover:text-[#1C1917] border-l border-[#E5E0D8] hover:bg-[#F3F0EA] active:bg-[#E5E0D8] cursor-pointer"
        >
          <Maximize2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
