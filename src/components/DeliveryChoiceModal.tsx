import React from 'react';

interface DeliveryChoiceModalProps {
  isOpen: boolean;
  ownerName: string;
  isSubmitting: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onChoose: (isSealed: boolean) => void;
}

export const DeliveryChoiceModal: React.FC<DeliveryChoiceModalProps> = ({
  isOpen,
  ownerName,
  isSubmitting,
  errorMessage,
  onClose,
  onChoose,
}) => {
  if (!isOpen) return null;

  const displayOwner = ownerName.trim() || 'Anshin';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
    >
      <div className="w-full max-w-md rounded-[28px] bg-[#FAF7F2] border border-white shadow-2xl p-6 sm:p-8 relative text-center">
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onClose}
          className="absolute top-5 right-5 h-8 w-8 rounded-full bg-stone-200/80 hover:bg-stone-300/80 disabled:opacity-50 flex items-center justify-center text-stone-700 transition cursor-pointer"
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
          When should <span>{displayOwner}</span> open this?
        </h2>
        <p className="text-xs text-stone-500 mb-6 leading-relaxed">
          Your gift is private—other visitors only see your name and wrapped gift, never what&apos;s inside.
        </p>

        {errorMessage && (
          <div className="mb-4 rounded-2xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700 text-left">
            {errorMessage}
          </div>
        )}

        <div className="space-y-3 text-left">
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onChoose(false)}
            className="w-full rounded-2xl border border-stone-200 bg-white hover:border-stone-900 disabled:opacity-60 p-4 flex items-start gap-3.5 transition shadow-sm cursor-pointer group"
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
              <p className="text-sm font-semibold text-stone-900">
                {isSubmitting ? 'Placing your gift...' : 'Let them unwrap it now'}
              </p>
              <p className="text-xs text-stone-500 mt-0.5 leading-snug">
                Delivered privately to {displayOwner}&apos;s owner dashboard right away.
              </p>
            </div>
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => onChoose(true)}
            className="w-full rounded-2xl border border-stone-200 bg-white hover:border-stone-900 disabled:opacity-60 p-4 flex items-start gap-3.5 transition shadow-sm cursor-pointer group"
          >
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-800 flex items-center justify-center flex-shrink-0 group-hover:bg-amber-100 transition">
              <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <rect x="3" y="11" width="18" height="11" rx="2" />
                <path d="M7 11V7a5 5 0 0110 0v4" />
              </svg>
            </div>
            <div>
              <p className="text-sm font-semibold text-stone-900">
                {isSubmitting ? 'Sealing your gift...' : 'Seal until Jan 1, 2027 (Midnight)'}
              </p>
              <p className="text-xs text-stone-500 mt-0.5 leading-snug">
                Locked on the server behind a live countdown until New Year&apos;s—even for {displayOwner}.
              </p>
            </div>
          </button>
        </div>
      </div>
    </div>
  );
};
