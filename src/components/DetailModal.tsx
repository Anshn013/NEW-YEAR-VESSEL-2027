import React from 'react';
import { MOOD_COLORS, Wish } from '../types/vessel';

interface DetailModalProps {
  wish: Wish | null;
  ownerName: string;
  canRead: boolean;
  countdown: string;
  isPlaying: boolean;
  progressPct: number;
  onClose: () => void;
  onOpenCreate: () => void;
  onToggleVoice: (wish: Wish, e: React.MouseEvent) => void;
}

export const DetailModal: React.FC<DetailModalProps> = ({
  wish,
  ownerName,
  canRead,
  countdown,
  isPlaying,
  progressPct,
  onClose,
  onOpenCreate,
  onToggleVoice,
}) => {
  if (!wish) return null;

  const moodHex = (MOOD_COLORS[wish.mood] || MOOD_COLORS.slate).hex;
  const hasVoice = Boolean(wish.audioUrl || wish.hasMockVoice);
  const displayOwner = ownerName.trim() || 'Anshin';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto no-scrollbar rounded-[28px] bg-[#FAF7F2] border border-white shadow-2xl p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 h-9 w-9 rounded-full bg-stone-200/80 hover:bg-stone-300/80 flex items-center justify-center text-stone-700 transition cursor-pointer"
          aria-label="Close detail modal"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {wish.isSealed ? (
          <div className="py-6 text-center">
            <div
              className="h-16 w-16 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner border border-white/80"
              style={{ backgroundColor: `${moodHex}22`, color: moodHex }}
            >
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
            </div>
            <span className="text-[11px] uppercase tracking-[0.2em] text-amber-800 font-semibold">
              Time-Locked Capsule
            </span>
            <h2 className="font-serif text-3xl text-stone-900 mt-1.5 mb-2">
              {wish.name || 'Anonymous'}
            </h2>
            <p className="text-xs text-stone-500 mb-6">
              Dropped on {wish.date || '2026'} • Sealed until midnight on Jan 1, 2027
            </p>
            <div className="rounded-2xl bg-white border border-stone-200/90 px-6 py-4 inline-block mb-6 shadow-sm">
              <span className="block text-[10px] uppercase tracking-wider text-stone-400 mb-1">
                Opens in
              </span>
              <span className="font-mono text-2xl sm:text-3xl text-stone-900 tracking-wide">
                {countdown}
              </span>
            </div>
            <p className="text-xs text-stone-500 max-w-sm mx-auto leading-relaxed">
              The sender chose to keep this wish sealed until the new year. Even {displayOwner} cannot open it before Jan 1, 2027.
            </p>
          </div>
        ) : !canRead ? (
          <div className="py-6 text-center">
            <div
              className="h-16 w-16 rounded-full flex items-center justify-center mx-auto mb-5 shadow-inner border border-white/80"
              style={{ backgroundColor: `${moodHex}22`, color: moodHex }}
            >
              <svg className="w-7 h-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                />
              </svg>
            </div>
            <span className="text-[11px] uppercase tracking-[0.2em] text-stone-500 font-semibold">
              Private Wish
            </span>
            <h2 className="font-serif text-3xl text-stone-900 mt-1.5 mb-2">
              From {wish.name || 'Anonymous'}
            </h2>
            <p className="text-xs text-stone-500 mb-6">
              Dropped on {wish.date || '2026'}
            </p>
            <p className="text-sm text-stone-600 max-w-sm mx-auto leading-relaxed mb-7">
              Wishes in this vessel are private—only <strong>{displayOwner}</strong> can read what&apos;s inside.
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
        ) : (
          <div className="space-y-5">
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="h-3 w-3 rounded-full shadow-sm" style={{ backgroundColor: moodHex }} />
                <span className="text-xs font-semibold uppercase tracking-wider text-stone-600">
                  {wish.name || 'Anonymous'}
                </span>
                <span className="text-stone-300">•</span>
                <span className="text-xs text-stone-500">{wish.date || '2027'}</span>
              </div>
              <h2 className="font-serif italic text-3xl text-stone-900">A Wish for 2027</h2>
            </div>

            {wish.images && wish.images.length > 0 && (
              <div className={`grid ${wish.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-3`}>
                {wish.images.slice(0, 3).map((img, i) => (
                  <div
                    key={`detail-img-${i}`}
                    className={`polaroid ${i === 0 && wish.images.length === 3 ? 'col-span-2' : ''}`}
                  >
                    <img
                      src={img.dataUrl}
                      alt={img.caption || 'Wish polaroid'}
                      className={`w-full ${wish.images.length === 1 ? 'max-h-80' : 'h-40'} object-cover rounded-lg`}
                    />
                    {img.caption && (
                      <p className="font-serif italic text-xs text-stone-500 text-center mt-2">
                        {img.caption}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}

            <p className="text-[15px] leading-relaxed text-stone-800 whitespace-pre-wrap">
              {wish.message}
            </p>

            {hasVoice && (
              <div
                className={`rounded-2xl bg-white border border-stone-200 p-4 flex items-center gap-3 ${
                  isPlaying ? 'playing' : ''
                }`}
              >
                <button
                  type="button"
                  onClick={(e) => onToggleVoice(wish, e)}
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
                    <span className="text-xs font-medium text-stone-700">
                      {wish.audioUrl ? 'Voice Note' : 'Sample Voice Note'}
                    </span>
                    <span className="text-[11px] font-mono text-stone-500">
                      {wish.voiceDuration || '0:12'}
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
