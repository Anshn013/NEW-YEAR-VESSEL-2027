import React from 'react';
import { MOOD_COLORS, PublicGift } from '../types/vessel';
import { GiftArtwork } from './GiftArtwork';

interface WishCardProps {
  gift: PublicGift;
  index: number;
  ownerName: string;
  countdown: string;
  onSelect: (gift: PublicGift) => void;
}

export const WishCard: React.FC<WishCardProps> = ({
  gift,
  index,
  ownerName,
  countdown,
  onSelect,
}) => {
  const moodHex = (MOOD_COLORS[gift.mood] || MOOD_COLORS.slate).hex;
  const bobClass =
    index % 3 === 0 ? 'capsule-bob-a' : index % 3 === 1 ? 'capsule-bob-b' : 'capsule-bob-c';

  return (
    <button
      type="button"
      onClick={() => onSelect(gift)}
      className={`gift-tile sealed-capsule ${bobClass} rounded-[28px] p-6 text-center flex flex-col items-center justify-center gap-3 cursor-pointer relative min-h-[210px]`}
    >
      <GiftArtwork
        wrapStyle={gift.wrapStyle}
        mood={gift.mood}
        isSealed={gift.isSealed}
        isOpened={gift.isOpenedByOwner}
        size="md"
      />

      <div>
        <p className="text-sm font-semibold text-stone-900">{gift.senderName || 'Anonymous'}</p>

        {gift.isSealed ? (
          <>
            <div className="inline-flex items-center gap-1.5 mt-1.5 rounded-full bg-amber-100/85 border border-amber-200/80 px-2.5 py-0.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: moodHex }} />
              <span className="text-[10px] font-medium text-amber-950">Sealed until Jan 1, 2027</span>
            </div>
            <p className="font-mono text-xs text-stone-600 mt-2 tracking-wide">{countdown}</p>
          </>
        ) : (
          <>
            <div className="inline-flex items-center gap-1.5 mt-1.5 rounded-full bg-white/85 border border-stone-200/80 px-2.5 py-0.5">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: moodHex }} />
              <span className="text-[10px] font-medium text-stone-700">
                Wrapped for {ownerName.trim() || 'Anshin'}
              </span>
            </div>
            <p className="text-[11px] text-stone-500 mt-2">{gift.date}</p>
          </>
        )}
      </div>
    </button>
  );
};
