import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import gsap from 'gsap';

interface LetterOverlayProps {
  open: boolean;
  title: string;
  body: string;
  recipient: string;
  sender: string;
  onClose: () => void;
}

export function LetterOverlay({
  open,
  title,
  body,
  recipient,
  sender,
  onClose,
}: LetterOverlayProps) {
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    if (cardRef.current) {
      gsap.fromTo(
        cardRef.current,
        { opacity: 0, y: 28, scale: 0.96 },
        { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: 'power3.out' },
      );
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-8 bg-black/72"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-2xl max-h-[86vh] flex flex-col rounded-xl bg-[#faf4ea] text-[#2c2018] shadow-2xl border border-[#d8c7ab]"
      >
        {/* Stationery top header */}
        <div className="flex items-start justify-between gap-4 px-7 sm:px-10 pt-8 pb-5 border-b border-[#e5d8c3]">
          <div className="min-w-0">
            <p className="text-xs font-medium tracking-wide text-[#8f242c] mb-1.5">
              For {recipient}
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-semibold text-[#2a1d14] leading-tight text-balance">
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close letter"
            className="shrink-0 w-10 h-10 flex items-center justify-center rounded-lg text-[#5e4838] hover:bg-[#efe4d2] hover:text-[#2a1d14] transition-colors focus-visible:outline-2 focus-visible:outline-[#8f242c]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Smooth scrolling unlimited-length letter prose */}
        <div className="parchment-scroll flex-1 overflow-y-auto px-7 sm:px-10 py-7">
          <div className="text-[16px] sm:text-[17px] leading-[1.78] text-[#33241a] whitespace-pre-wrap break-words font-normal select-text">
            {body.trim() ? body : 'Your personal holiday letter will appear here.'}
          </div>

          <div className="mt-10 pt-6 border-t border-[#e5d8c3] flex flex-col items-end text-right">
            <span className="text-xs text-[#78604d] mb-1">Warmly,</span>
            <span className="font-display italic text-xl text-[#8f242c]">{sender}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
