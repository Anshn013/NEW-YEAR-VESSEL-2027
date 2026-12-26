import React from 'react';
import { MOOD_COLORS, Wish } from '../types/vessel';

interface WishCardProps {
  wish: Wish;
  index: number;
  ownerName: string;
  countdown: string;
  isOwnerMode: boolean;
  isSentByMe: boolean;
  isPlaying: boolean;
  progressPct: number;
  onSelect: (wish: Wish) => void;
  onDelete: (id: string, e: React.MouseEvent) => void;
  onToggleVoice: (wish: Wish, e: React.MouseEvent) => void;
}

export const WishCard: React.FC<WishCardProps> = ({
  wish,
  index,
  ownerName,
  countdown,
  isOwnerMode,
  isSentByMe,
  isPlaying,
  progressPct,
  onSelect,
  onDelete,
  onToggleVoice,
}) => {
  const moodHex = (MOOD_COLORS[wish.mood] || MOOD_COLORS.slate).hex;
  const bobClass =
    index % 3 === 0 ? 'capsule-bob-a' : index % 3 === 1 ? 'capsule-bob-b' : 'capsule-bob-c';

  // 1. Sealed until Jan 1, 2027 — locked for everyone (including the owner)
  if (wish.isSealed) {
    return (
      <button
        type="button"
        onClick={() => onSelect(wish)}
        className={`sealed-capsule ${bobClass} rounded-[28px] p-7 text-center flex flex-col items-center justify-center gap-3 cursor-pointer relative min-h-[210px]`}
      >
        {isOwnerMode && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => onDelete(wish.id, e)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onDelete(wish.id, e as unknown as React.MouseEvent);
              }
            }}
            className="absolute top-3.5 right-3.5 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 px-2.5 py-0.5 text-[10px] font-medium transition cursor-pointer"
            title="Delete wish (Owner Mode)"
          >
            Delete
          </span>
        )}
        <div
          className="h-12 w-12 rounded-full flex items-center justify-center shadow-inner border border-white/60"
          style={{ backgroundColor: `${moodHex}22`, color: moodHex }}
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0110 0v4" />
          </svg>
        </div>
        <div>
          <p className="text-sm font-semibold text-stone-900">
            {wish.name || 'Anonymous'}
            {isSentByMe && (
              <span className="ml-1.5 text-[10px] font-medium text-stone-500">(You)</span>
            )}
          </p>
          <div className="inline-flex items-center gap-1.5 mt-1.5 rounded-full bg-amber-100/80 border border-amber-200/80 px-2.5 py-0.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: moodHex }} />
            <span className="text-[10px] font-medium text-amber-950">Sealed until Jan 1, 2027</span>
          </div>
          <p className="font-mono text-xs text-stone-600 mt-2.5 tracking-wide">{countdown}</p>
        </div>
      </button>
    );
  }

  // 2. Private to owner — visitors only see WHO sent the wish, never what's inside
  const canReadContent = isOwnerMode || isSentByMe;
  if (!canReadContent) {
    return (
      <button
        type="button"
        onClick={() => onSelect(wish)}
        className={`sealed-capsule ${bobClass} rounded-[28px] p-7 text-center flex flex-col items-center justify-center gap-3 cursor-pointer relative min-h-[210px]`}
      >
        <div
          className="h-12 w-12 rounded-full flex items-center justify-center shadow-inner border border-white/60"
          style={{ backgroundColor: `${moodHex}22`, color: moodHex }}
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
            />
          </svg>
        </div>
        <div>
          <p className="text-sm font-semibold text-stone-900">{wish.name || 'Anonymous'}</p>
          <div className="inline-flex items-center gap-1.5 mt-1.5 rounded-full bg-white/80 border border-stone-200/80 px-2.5 py-0.5">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: moodHex }} />
            <span className="text-[10px] font-medium text-stone-700">
              Private for {ownerName.trim() || 'Anshin'}
            </span>
          </div>
          <p className="text-[11px] text-stone-500 mt-2.5">{wish.date || '2027'}</p>
        </div>
      </button>
    );
  }

  // 3. Full card — visible to the Owner (or the sender who just submitted it in this browser)
  const hasVoice = Boolean(wish.audioUrl || wish.hasMockVoice);

  return (
    <article
      onClick={() => onSelect(wish)}
      className="glass-card rounded-[28px] p-6 sm:p-7 flex flex-col justify-between gap-5 cursor-pointer relative"
    >
      <div>
        <div className="flex items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full shadow-sm" style={{ backgroundColor: moodHex }} />
            <span className="text-xs font-semibold tracking-wide text-stone-800">
              {wish.name || 'Anonymous'}
            </span>
            {isSentByMe && !isOwnerMode && (
              <span className="rounded-full bg-stone-900/5 border border-stone-900/10 px-2 py-0.5 text-[10px] font-medium text-stone-600">
                Your wish
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[11px] text-stone-500">{wish.date || '2027'}</span>
            {isOwnerMode && (
              <button
                type="button"
                onClick={(e) => onDelete(wish.id, e)}
                className="rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 px-2.5 py-0.5 text-[10px] font-medium transition cursor-pointer"
              >
                Delete
              </button>
            )}
          </div>
        </div>

        {wish.images && wish.images.length > 0 && (
          <div className={`grid ${wish.images.length === 1 ? 'grid-cols-1' : 'grid-cols-2'} gap-3 mb-4`}>
            {wish.images.slice(0, 3).map((img, i) => (
              <div
                key={`${wish.id}-img-${i}`}
                className={`polaroid ${i === 0 && wish.images.length === 3 ? 'col-span-2' : ''}`}
              >
                <img
                  src={img.dataUrl}
                  alt={img.caption || 'Wish polaroid'}
                  className={`w-full ${wish.images.length === 1 ? 'h-52' : 'h-32'} object-cover rounded-lg`}
                  loading="lazy"
                />
              </div>
            ))}
          </div>
        )}

        <p className="text-[15px] leading-relaxed text-stone-700 whitespace-pre-wrap">{wish.message}</p>
      </div>

      {hasVoice && (
        <div
          className={`rounded-2xl bg-stone-900/5 border border-stone-900/10 p-3 flex items-center gap-3 ${
            isPlaying ? 'playing' : ''
          }`}
        >
          <button
            type="button"
            onClick={(e) => onToggleVoice(wish, e)}
            className="h-10 w-10 rounded-full bg-stone-900 text-white flex items-center justify-center flex-shrink-0 hover:bg-stone-800 transition cursor-pointer"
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
              <span className="text-[11px] font-medium text-stone-700">
                {wish.audioUrl ? 'Voice Note' : 'Sample Voice Note'}
              </span>
              <span className="text-[10px] font-mono text-stone-500">{wish.voiceDuration || '0:12'}</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-stone-900/10 overflow-hidden">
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
    </article>
  );
};
