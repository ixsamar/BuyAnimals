import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Crop,
  Maximize2,
  RotateCcw,
  RotateCw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { compressCanvasToTargetSize } from '../services/animalStorage';

const EXPORT_WIDTH = 800;
const EXPORT_HEIGHT = 600;
const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3.5;

function clamp(val, min, max) {
  return Math.min(max, Math.max(min, val));
}

function getTouchDistance(touches) {
  if (!touches || touches.length < 2) return 0;
  const dx = touches[0].clientX - touches[1].clientX;
  const dy = touches[0].clientY - touches[1].clientY;
  return Math.hypot(dx, dy);
}

export default function PhotoCropModal({ imageSrc, onApply, onClose }) {
  const frameRef = useRef(null);
  const imgRef = useRef(null);
  const dragRef = useRef(null);
  const pinchRef = useRef(null);

  const [frameSize, setFrameSize] = useState({ width: 320, height: 240 });
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [rotation, setRotation] = useState(0);
  const [cropError, setCropError] = useState('');

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return undefined;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setFrameSize({ width: rect.width, height: rect.height });
      }
    };

    measure();
    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver(measure);
      ro.observe(el);
      return () => ro.disconnect();
    }
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const isRotatedQuarter = rotation % 180 !== 0;
  const effectiveW = isRotatedQuarter ? naturalSize.height : naturalSize.width;
  const effectiveH = isRotatedQuarter ? naturalSize.width : naturalSize.height;

  const baseScale =
    effectiveW > 0 && effectiveH > 0
      ? Math.min(frameSize.width / effectiveW, frameSize.height / effectiveH)
      : 1;

  const fillZoom =
    effectiveW > 0 && effectiveH > 0 && baseScale > 0
      ? clamp(
          Math.max(frameSize.width / effectiveW, frameSize.height / effectiveH) /
            baseScale,
          MIN_ZOOM,
          MAX_ZOOM
        )
      : 1;

  const handleImageLoad = (event) => {
    const img = event.currentTarget;
    if (img.naturalWidth && img.naturalHeight) {
      setNaturalSize({ width: img.naturalWidth, height: img.naturalHeight });
    }
  };

  const handlePointerDown = (event) => {
    if (event.pointerType === 'touch') return;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    dragRef.current = {
      startX: event.clientX,
      startY: event.clientY,
      originX: offset.x,
      originY: offset.y,
    };
  };

  const handlePointerMove = (event) => {
    if (event.pointerType === 'touch' || !dragRef.current) return;
    setOffset({
      x: dragRef.current.originX + (event.clientX - dragRef.current.startX),
      y: dragRef.current.originY + (event.clientY - dragRef.current.startY),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleTouchStart = (event) => {
    if (event.touches.length === 1) {
      pinchRef.current = null;
      dragRef.current = {
        startX: event.touches[0].clientX,
        startY: event.touches[0].clientY,
        originX: offset.x,
        originY: offset.y,
      };
    } else if (event.touches.length === 2) {
      dragRef.current = null;
      pinchRef.current = {
        startDist: getTouchDistance(event.touches),
        startZoom: zoom,
      };
    }
  };

  const handleTouchMove = (event) => {
    if (event.touches.length === 2 && pinchRef.current) {
      const dist = getTouchDistance(event.touches);
      if (pinchRef.current.startDist > 0) {
        const nextZoom = clamp(
          pinchRef.current.startZoom * (dist / pinchRef.current.startDist),
          MIN_ZOOM,
          MAX_ZOOM
        );
        setZoom(nextZoom);
      }
      return;
    }

    if (event.touches.length === 1 && dragRef.current) {
      setOffset({
        x:
          dragRef.current.originX +
          (event.touches[0].clientX - dragRef.current.startX),
        y:
          dragRef.current.originY +
          (event.touches[0].clientY - dragRef.current.startY),
      });
    }
  };

  const handleTouchEnd = (event) => {
    if (event.touches.length < 2) {
      pinchRef.current = null;
    }
    if (event.touches.length === 0) {
      dragRef.current = null;
    } else if (event.touches.length === 1) {
      dragRef.current = {
        startX: event.touches[0].clientX,
        startY: event.touches[0].clientY,
        originX: offset.x,
        originY: offset.y,
      };
    }
  };

  const handleWheel = (event) => {
    event.preventDefault();
    const delta = event.deltaY < 0 ? 0.1 : -0.1;
    setZoom((prev) => clamp(Number((prev + delta).toFixed(2)), MIN_ZOOM, MAX_ZOOM));
  };

  const handleApplyCrop = () => {
    const imgEl = imgRef.current;
    if (!imgEl || !naturalSize.width || !naturalSize.height) {
      setCropError('Image is still loading. Please wait a moment.');
      return;
    }

    try {
      const canvas = document.createElement('canvas');
      canvas.width = EXPORT_WIDTH;
      canvas.height = EXPORT_HEIGHT;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        setCropError('Canvas is not supported in this browser.');
        return;
      }

      const exportRatio = EXPORT_WIDTH / Math.max(1, frameSize.width);
      const totalScale = baseScale * zoom * exportRatio;

      ctx.fillStyle = '#FAF7F2';
      ctx.fillRect(0, 0, EXPORT_WIDTH, EXPORT_HEIGHT);

      ctx.save();
      ctx.translate(
        EXPORT_WIDTH / 2 + offset.x * exportRatio,
        EXPORT_HEIGHT / 2 + offset.y * exportRatio
      );
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.drawImage(
        imgEl,
        (-naturalSize.width * totalScale) / 2,
        (-naturalSize.height * totalScale) / 2,
        naturalSize.width * totalScale,
        naturalSize.height * totalScale
      );
      ctx.restore();

      const croppedDataUrl = compressCanvasToTargetSize(canvas);
      onApply(croppedDataUrl);
    } catch {
      setCropError('Could not crop this photo. Try replacing it from Gallery or Camera.');
    }
  };

  const renderedWidth = naturalSize.width * baseScale;
  const renderedHeight = naturalSize.height * baseScale;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="photo-crop-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[94vh] w-full flex-col overflow-hidden rounded-t-2xl bg-[#FAF7F2] shadow-2xl sm:max-w-lg sm:rounded-2xl animate-fade-in">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[#E5DEC9] bg-white px-4 py-3.5 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF2EC] text-[#2D5A3D]">
              <Crop className="h-4 w-4" />
            </span>
            <div>
              <h2
                id="photo-crop-title"
                className="text-sm font-extrabold text-[#1F2933] sm:text-base"
              >
                Adjust &amp; Crop Photo
              </h2>
              <p className="text-[11px] text-[#5F6C72]">
                Drag to position • Pinch or slide to zoom for 4:3 card
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close photo cropper"
            className="flex h-9 w-9 items-center justify-center rounded-full text-[#5F6C72] hover:bg-[#F2EDE4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Crop Viewport */}
        <div className="space-y-4 overflow-y-auto p-4 sm:p-5">
          <div
            ref={frameRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
            onWheel={handleWheel}
            className="relative aspect-[4/3] w-full cursor-grab touch-none overflow-hidden rounded-2xl border-2 border-[#2D5A3D]/40 bg-[#FAF7F2] shadow-inner select-none active:cursor-grabbing"
          >
            <img
              ref={imgRef}
              src={imageSrc}
              alt="Crop preview"
              crossOrigin="anonymous"
              draggable={false}
              onLoad={handleImageLoad}
              style={{
                width: renderedWidth > 0 ? `${renderedWidth}px` : '100%',
                height: renderedHeight > 0 ? `${renderedHeight}px` : '100%',
                left: '50%',
                top: '50%',
                position: 'absolute',
                maxWidth: 'none',
                maxHeight: 'none',
                transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px)) rotate(${rotation}deg) scale(${zoom})`,
                transformOrigin: 'center center',
              }}
              className="pointer-events-none object-contain"
            />

            {/* Subtle 4:3 Grid Guides */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div
                  key={idx}
                  className="border border-white/25"
                />
              ))}
            </div>
          </div>

          {/* Zoom Slider + Quick Adjustments */}
          <div className="space-y-3 rounded-2xl border border-[#E5DEC9] bg-white p-3.5">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setZoom((prev) => clamp(Number((prev - 0.15).toFixed(2)), MIN_ZOOM, MAX_ZOOM))
                }
                aria-label="Zoom out"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] text-[#1F2933] hover:bg-[#EAF2EC]"
              >
                <ZoomOut className="h-4 w-4" />
              </button>

              <input
                type="range"
                min={MIN_ZOOM}
                max={MAX_ZOOM}
                step="0.05"
                value={zoom}
                aria-label="Zoom level"
                onChange={(e) => setZoom(Number(e.target.value))}
                className="h-2 flex-1 cursor-pointer accent-[#2D5A3D]"
              />

              <button
                type="button"
                onClick={() =>
                  setZoom((prev) => clamp(Number((prev + 0.15).toFixed(2)), MIN_ZOOM, MAX_ZOOM))
                }
                aria-label="Zoom in"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] text-[#1F2933] hover:bg-[#EAF2EC]"
              >
                <ZoomIn className="h-4 w-4" />
              </button>

              <span className="min-w-[44px] text-right text-xs font-extrabold text-[#2D5A3D]">
                {zoom.toFixed(1)}x
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setZoom(fillZoom);
                  setOffset({ x: 0, y: 0 });
                }}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-2.5 text-xs font-bold text-[#1F2933] hover:border-[#2D5A3D] hover:bg-[#EAF2EC]"
              >
                <Maximize2 className="h-3.5 w-3.5 text-[#2D5A3D]" />
                <span>Fill Frame</span>
              </button>

              <button
                type="button"
                onClick={() => setRotation((prev) => (prev + 90) % 360)}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-2.5 text-xs font-bold text-[#1F2933] hover:border-[#2D5A3D] hover:bg-[#EAF2EC]"
              >
                <RotateCw className="h-3.5 w-3.5 text-[#2D5A3D]" />
                <span>Rotate</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setOffset({ x: 0, y: 0 });
                  setRotation(0);
                }}
                className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-[#D8CFBE] bg-[#FAF7F2] px-2.5 text-xs font-bold text-[#5F6C72] hover:bg-[#EFEAE0]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          {cropError && (
            <p className="text-xs font-bold text-red-600">{cropError}</p>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-3 border-t border-[#E5DEC9] bg-white px-4 py-3.5 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] flex-1 rounded-xl border border-[#D8CFBE] bg-white px-4 py-2 text-sm font-bold text-[#5F6C72] hover:bg-[#F5F1E8]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleApplyCrop}
            className="inline-flex min-h-[44px] flex-[1.5] items-center justify-center gap-1.5 rounded-xl bg-[#2D5A3D] px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-[#22462F]"
          >
            <Check className="h-4 w-4" />
            <span>Apply Crop</span>
          </button>
        </div>
      </div>
    </div>
  );
}
