import React, { useEffect, useState } from 'react';
import { MOOD_COLORS, OwnerGift, PublicGift } from '../types/vessel';
import { GiftArtwork } from './GiftArtwork';

interface DetailModalProps {
  publicGift: PublicGift | null;
  ownerGift: OwnerGift | null;
  ownerName: string;
  countdown: string;
  isPlaying: boolean;
  progressPct: number;
  onClose: () => void;
  onOpenCreate: () => void;
  onToggleVoice: (giftId: string, audioUrl: string, e: React.MouseEvent) => void;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  publicGift,
  ownerGift,
  ownerName,
  countdown,
  isPlaying,
  progressPct,
  onClose,
  onOpenCreate,
  onToggleVoice,
}) => {
  const [unwrapping, setUnwrapping] = useState(false);

  useEffect(() => {
    if (!ownerGift || ownerGift.isLockedUntilNewYear) {
      setUnwrapping(false);
      return;
    }
    setUnwrapping(true);
    const t = window.setTimeout(() => setUnwrapping(false), 580);
    return () => window.clearTimeout(t);
  }, [ownerGift?.id, ownerGift?.isLockedUntilNewYear]);

  const active = ownerGift || publicGift;
  if (!active) return null;

  const moodHex = (MOOD_COLORS[active.mood] || MOOD_COLORS.slate).hex;
  const displayOwner = ownerName.trim() || 'Anshin';
  const isOwnerReading = Boolean(ownerGift && !ownerGift.isLockedUntilNewYear);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto no-scrollbar rounded-[28px] bg-[#FAF7F2] border border-white shadow-2xl p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 z-10 h-9 w-9 rounded-full bg-stone-200/80 hover:bg-stone-300/80 flex items-center justify-center text-stone-700 transition cursor-pointer"
          aria-label="Close detail modal"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {active.isSealed && (!ownerGift || ownerGift.isLockedUntilNewYear) ? (
          <div className="py-6 text-center">
            <div className="flex justify-center mb-5">
              <GiftArtwork wrapStyle={active.wrapStyle} mood={active.mood} isSealed size="lg" />
            </div>
            <span className="text-[11px] uppercase tracking-[0.2em] text-amber-800 font-semibold">
              Time-Locked Gift
            </span>
            <h2 className="font-serif text-3xl text-stone-900 mt-1.5 mb-2">
              From {active.senderName || 'Anonymous'}
            </h2>
            <p className="text-xs text-stone-500 mb-6">
              Dropped on {active.date} • Sealed until midnight on Jan 1, 2027
            </p>
            <div className="rounded-2xl bg-white border border-stone-200/90 px-6 py-4 inline-block mb-6 shadow-sm">
              <span className="block text-[10px] uppercase tracking-wider text-stone-400 mb-1">
                Unwraps in
              </span>
              <span className="font-mono text-2xl sm:text-3xl text-stone-900 tracking-wide">
                {countdown}
              </span>
            </div>
            <p className="text-xs text-stone-500 max-w-sm mx-auto leading-relaxed">
              This gift is locked on the server until New Year&apos;s midnight. Even {displayOwner} cannot open it early.
            </p>
          </div>
        ) : !isOwnerReading || !ownerGift ? (
          <div className="py-6 text-center">
            <div className="flex justify-center mb-5">
              <GiftArtwork wrapStyle={active.wrapStyle} mood={active.mood} size="lg" />
            </div>
            <span className="text-[11px] uppercase tracking-[0.2em] text-stone-500 font-semibold">
              Private Gift
            </span>
            <h2 className="font-serif text-3xl text-stone-900 mt-1.5 mb-2">
              From {active.senderName || 'Anonymous'}
            </h2>
            <p className="text-xs text-stone-500 mb-5">Wrapped on {active.date}</p>
            <p className="text-sm text-stone-600 max-w-sm mx-auto leading-relaxed mb-7">
              What&apos;s inside this gift is private—only <strong>{displayOwner}</strong> can sign in to unwrap and read it.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenCreate();
              }}
              className="rounded-full bg-stone-900 hover:bg-stone-800 text-stone-50 px-6 py-2.5 text-xs font-medium shadow-sm transition cursor-pointer"
            >
              Create Your Own Vessel
            </button>
          </div>
        ) : unwrapping ? (
          <div className="py-12 text-center">
            <div className="flex justify-center animate-lid-lift">
              <GiftArtwork wrapStyle={ownerGift.wrapStyle} mood={ownerGift.mood} size="lg" />
            </div>
            <p className="font-serif italic text-2xl text-stone-800 mt-3">
              Unwrapping {ownerGift.senderName}&apos;s gift...
            </p>
          </div>
        ) : (
          <div className="space-y-5 animate-unwrap-pop">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="h-3 w-3 rounded-full shadow-sm" style={{ backgroundColor: moodHex }} />
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                  {ownerGift.senderName || 'Anonymous'}
                </span>
                <span className="text-stone-300">•</span>
                <span className="text-xs text-stone-500">{ownerGift.date}</span>
              </div>
              <h2 className="font-serif italic text-3xl text-stone-900">A Gift for 2027</h2>
            </div>

            {ownerGift.images && ownerGift.images.length > 0 && (
              <div className={`grid ${ownerGift.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
                {ownerGift.images.slice(0, 3).map((img, i) => (
                  <div
                    key={`detail-img-${i}`}
                    className={`polaroid ${i === 0 && ownerGift.images.length === 3 ? 'col-span-2' : ''}`}
                  >
                    <img
                      src={img.dataUrl}
                      alt={img.caption || 'Gift polaroid'}
                      className={`w-full ${ownerGift.images.length === 1 ? 'max-h-80' : 'h-40'} object-cover rounded-lg`}
                    />
                  </div>
                ))}
              </div>
            )}

            <p className="text-[15px] leading-relaxed text-stone-800 whitespace-pre-wrap">
              {ownerGift.message}
            </p>

            {ownerGift.audioUrl && (
              <div
                className={`rounded-2xl bg-white border border-stone-200 p-4 flex items-center gap-3 ${
                  isPlaying ? 'playing' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => onToggleVoice(ownerGift.id, ownerGift.audioUrl!, e)}
                  className="h-11 w-11 rounded-full bg-stone-900 text-white flex items-center justify-center flex-shrink-0 hover:bg-stone-800 transition cursor-pointer"
                  aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
                >
                  {isPlaying ? (
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
                    </svg>
                  ) : (
                    <svg className="w-4 h-4 ml-0.5" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M8 5v14l11-7z" />
                    </svg>
                  )}
                </button>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-xs font-medium text-stone-700">Voice Note</span>
                    <span className="text-[11px] font-mono text-stone-500">
                      {ownerGift.voiceDuration || '0:12'}
                    </span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-stone-200 overflow-hidden">
                    <div
                      className="h-full bg-stone-800 rounded-full transition-all duration-100"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>

                <div className="flex items-center gap-[2px] h-5 pr-1">
                  <span className="wave-bar w-0.5 h-3 bg-stone-500 rounded-full" style={{ animationDelay: '0s' }} />
                  <span className="wave-bar w-0.5 h-4 bg-stone-500 rounded-full" style={{ animationDelay: '0.15s' }} />
                  <span className="wave-bar w-0.5 h-2.5 bg-stone-500 rounded-full" style={{ animationDelay: '0.3s' }} />
                  <span className="wave-bar w-0.5 h-4 bg-stone-500 rounded-full" style={{ animationDelay: '0.45s' }} />
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
