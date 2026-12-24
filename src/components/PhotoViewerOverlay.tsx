import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut, Image as ImageIcon } from 'lucide-react';
import gsap from 'gsap';
import type { PolaroidPhoto } from '../shared/giftConfig';
import { resolvePolaroidDataUrl } from '../scene/textures';

interface PhotoViewerOverlayProps {
  open: boolean;
  photos: PolaroidPhoto[];
  onClose: () => void;
}

export function PhotoViewerOverlay({ open, photos, onClose }: PhotoViewerOverlayProps) {
  const [index, setIndex] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [brokenIds, setBrokenIds] = useState<Record<string, boolean>>({});
  const stageRef = useRef<HTMLDivElement>(null);

  const safePhotos: PolaroidPhoto[] =
    photos.length > 0
      ? photos
      : [{ id: 'default-empty', url: 'procedural:fireside', caption: 'Holiday Memory' }];

  const current = safePhotos[index % safePhotos.length];
  const resolvedSrc = resolvePolaroidDataUrl(current.url);
  const isBroken = Boolean(brokenIds[current.id]);

  useEffect(() => {
    if (!open) return;
    setZoomed(false);
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && safePhotos.length > 1) {
        setZoomed(false);
        setIndex((i) => (i + 1) % safePhotos.length);
      }
      if (e.key === 'ArrowLeft' && safePhotos.length > 1) {
        setZoomed(false);
        setIndex((i) => (i - 1 + safePhotos.length) % safePhotos.length);
      }
    };
    window.addEventListener('keydown', handleKey);
    if (stageRef.current) {
      gsap.fromTo(
        stageRef.current,
        { opacity: 0, scale: 0.95, y: 18 },
        { opacity: 1, scale: 1, y: 0, duration: 0.36, ease: 'power3.out' },
      );
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose, safePhotos.length]);

  useEffect(() => {
    if (index >= safePhotos.length) setIndex(0);
  }, [safePhotos.length, index]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex flex-col items-center justify-center p-4 sm:p-8 bg-black/82"
      role="dialog"
      aria-modal="true"
      aria-label="Polaroid photo strip viewer"
      onClick={onClose}
    >
      <div
        ref={stageRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl flex flex-col items-center"
      >
        {/* Top bar */}
        <div className="w-full flex items-center justify-between mb-4 text-[#f5ece0]">
          <div className="flex items-center gap-2 text-sm tabular-nums">
            <span className="font-display text-lg">Photo Strip</span>
            <span aria-hidden="true" className="text-[#a8947d]">
              ·
            </span>
            <span className="text-[#cbbba6]">
              {index + 1} of {safePhotos.length}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              aria-label={zoomed ? 'Zoom out' : 'Zoom in'}
              className="h-10 px-3 flex items-center gap-1.5 rounded-lg bg-[#241a15] border border-[#f5e7d2]/15 text-xs font-medium hover:bg-[#33251e] transition-colors whitespace-nowrap shrink-0"
            >
              {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
              <span>{zoomed ? 'Fit' : 'Zoom'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo viewer"
              className="w-10 h-10 flex items-center justify-center rounded-lg bg-[#241a15] border border-[#f5e7d2]/15 hover:bg-[#33251e] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Polaroid frame stage */}
        <div className="relative flex items-center justify-center w-full gap-3 sm:gap-5">
          {safePhotos.length > 1 && (
            <button
              type="button"
              aria-label="Previous photo"
              onClick={() => {
                setZoomed(false);
                setIndex((i) => (i - 1 + safePhotos.length) % safePhotos.length);
              }}
              className="shrink-0 w-11 h-11 flex items-center justify-center rounded-lg bg-[#241a15] border border-[#f5e7d2]/15 text-[#faf4ea] hover:bg-[#382820] transition-colors"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          <div
            className="bg-[#f8f1e4] text-[#2c2018] p-4 sm:p-5 pb-7 sm:pb-8 rounded-md shadow-2xl border border-[#dfd1b8] transition-transform duration-300 max-h-[68vh] flex flex-col items-center overflow-hidden"
            style={{ transform: zoomed ? 'scale(1.18)' : 'scale(1)' }}
          >
            <div className="w-[260px] h-[260px] sm:w-[380px] sm:h-[380px] bg-[#241914] overflow-hidden rounded-[2px] flex items-center justify-center">
              {isBroken ? (
                <div className="w-full h-full flex flex-col items-center justify-center gap-3 text-[#d9cbb8] bg-[#2c1f19] p-6 text-center">
                  <ImageIcon className="w-8 h-8 text-[#d4a24e]" />
                  <p className="text-sm">{current.caption || 'Holiday Memory'}</p>
                </div>
              ) : (
                <img
                  src={resolvedSrc}
                  alt={current.caption || `Holiday photo ${index + 1}`}
                  referrerPolicy="no-referrer"
                  onError={() => setBrokenIds((prev) => ({ ...prev, [current.id]: true }))}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <p className="font-display italic text-base sm:text-lg text-[#3a2a1e] mt-4 text-center max-w-[340px] truncate">
              {current.caption || 'Christmas Memory'}
            </p>
          </div>

          {safePhotos.length > 1 && (
            <button
              type="button"
              aria-label="Next photo"
              onClick={() => {
                setZoomed(false);
                setIndex((i) => (i + 1) % safePhotos.length);
              }}
              className="shrink-0 w-11 h-11 flex items-center justify-center rounded-lg bg-[#241a15] border border-[#f5e7d2]/15 text-[#faf4ea] hover:bg-[#382820] transition-colors"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Strip thumbnail selector */}
        {safePhotos.length > 1 && (
          <div className="flex items-center gap-2.5 mt-5 overflow-x-auto max-w-full pb-1">
            {safePhotos.map((p, i) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setZoomed(false);
                  setIndex(i);
                }}
                aria-label={`View photo ${i + 1}`}
                className={`w-14 h-14 p-1 rounded bg-[#f8f1e4] transition-opacity shrink-0 ${
                  i === index
                    ? 'opacity-100 ring-2 ring-[#d4a24e]'
                    : 'opacity-55 hover:opacity-85'
                }`}
              >
                <img
                  src={resolvePolaroidDataUrl(p.url)}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover rounded-[1px]"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
