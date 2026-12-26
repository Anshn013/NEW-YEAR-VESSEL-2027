import React from 'react';
import { PublicGift } from '../types/vessel';
import { GiftArtwork } from './GiftArtwork';

interface ConfirmationModalProps {
  gift: PublicGift | null;
  ownerName: string;
  onClose: () => void;
  onLeaveAnother: () => void;
  onCreateOwn: () => void;
}

export const ConfirmationModal: React.FC<ConfirmationModalProps> = ({
  gift,
  ownerName,
  onClose,
  onLeaveAnother,
  onCreateOwn,
}) => {
  if (!gift) return null;

  const displayOwner = ownerName.trim() || 'Anshin';

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center p-4 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-[32px] bg-[#FAF7F2] border border-white shadow-2xl p-7 sm:p-8 text-center relative animate-confirm-float">
        <div className="flex justify-center mb-4">
          <GiftArtwork wrapStyle={gift.wrapStyle} mood={gift.mood} isSealed={gift.isSealed} size="lg" />
        </div>

        <span className="text-[11px] uppercase tracking-[0.2em] text-emerald-700 font-semibold">
          Gift Placed Safely
        </span>
        <h2 className="font-serif italic text-3xl text-stone-900 mt-1.5 mb-2">
          Thank you, {gift.senderName}!
        </h2>
        <p className="text-xs sm:text-sm text-stone-600 leading-relaxed mb-6">
          {gift.isSealed
            ? `Your wrapped gift is floating in ${displayOwner}'s vessel and stays locked until midnight on Jan 1, 2027.`
            : `Your gift is stored safely inside ${displayOwner}'s vessel. Only ${displayOwner} can unwrap and read what's inside.`}
        </p>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-full bg-stone-900 hover:bg-stone-800 text-stone-50 py-3 text-sm font-medium shadow-md transition cursor-pointer"
          >
            Back to Vessel
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onLeaveAnother}
              className="flex-1 rounded-full bg-white hover:bg-stone-100 border border-stone-200 text-stone-800 py-2.5 text-xs font-medium transition cursor-pointer"
            >
              Send Another
            </button>
            <button
              type="button"
              onClick={onCreateOwn}
              className="flex-1 rounded-full bg-white hover:bg-stone-100 border border-stone-200 text-stone-800 py-2.5 text-xs font-medium transition cursor-pointer"
            >
              Create Your Own
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
