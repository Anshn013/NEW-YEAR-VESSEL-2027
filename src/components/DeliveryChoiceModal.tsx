import React from 'react';

interface DeliveryChoiceModalProps {
  isOpen: boolean;
  ownerName: string;
  onClose: () => void;
  onChoose: (isSealed: boolean) => void;
}

export const DeliveryChoiceModal: React.FC<DeliveryChoiceModalProps> = ({
  isOpen,
  ownerName,
  onClose,
  onChoose,
}) => {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-[28px] bg-[#FAF7F2] border border-white shadow-2xl p-6 sm:p-8 relative text-center">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 h-8 w-8 rounded-full bg-stone-200/80 hover:bg-stone-300/80 flex items-center justify-center text-stone-700 transition cursor-pointer"
          title="Back to editing"
          aria-label="Back to editing"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="h-12 w-12 rounded-2xl bg-stone-900/5 text-stone-700 flex items-center justify-center mx-auto mb-4">
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>

        <span className="text-[11px] uppercase tracking-[0.2em] text-stone-500 font-medium">
          One last choice
        </span>
        <h2 className="font-serif text-3xl text-stone-900 mt-1 mb-2">
          When should <span>{ownerName.trim() || 'Anshin'}</span> read this?
        </h2>
        <p className="text-xs text-stone-500 mb-6 leading-relaxed">
          You are in full control of your wish. Choose whether it opens immediately or stays sealed until the new year.
        </p>

        <div className="space-y-3 text-left">
          <button
            type="button"
            onClick={() => onChoose(false)}
            className="w-full rounded-2xl border border-stone-200 bg-white hover:border-stone-900 p-4 flex items-start gap-3.5 transition shadow-sm cursor-pointer group"
          >
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center flex-shrink-0 group-hover:bg-emerald-100 transition">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-stone-900">Let them read it now</p>
              <p className="text-xs text-stone-500 mt-0.5 leading-snug">
                Only {ownerName.trim() || 'Anshin'} can read what&apos;s inside. Other visitors only see your name.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => onChoose(true)}
            className="w-full rounded-2xl border border-stone-200 bg-white hover:border-stone-900 p-4 flex items-start gap-3.5 transition shadow-sm cursor-pointer group"
          >
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center flex-shrink-0 group-hover:bg-amber-100 transition">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-stone-900">Seal until Jan 1, 2027 (Midnight)</p>
              <p className="text-xs text-stone-500 mt-0.5 leading-snug">
                Stays locked behind a live countdown until New Year&apos;s—even for the owner.
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
