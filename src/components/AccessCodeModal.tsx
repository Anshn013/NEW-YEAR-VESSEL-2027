import React, { useEffect, useState } from 'react';

interface AccessCodeModalProps {
  isOpen: boolean;
  ownerName: string;
  onClose: () => void;
  onVerify: (code: string) => boolean;
}

export const AccessCodeModal: React.FC<AccessCodeModalProps> = ({
  isOpen,
  ownerName,
  onClose,
  onVerify,
}) => {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setCode('');
      setError('');
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) {
      setError('Enter your access code.');
      return;
    }
    const ok = onVerify(trimmed);
    if (!ok) {
      setError('Incorrect access code. Only the vessel owner can unlock wishes.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-[28px] bg-[#FAF7F2] border border-white shadow-2xl p-6 sm:p-8 relative text-center">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 h-8 w-8 rounded-full bg-stone-200/80 hover:bg-stone-300/80 flex items-center justify-center text-stone-700 transition cursor-pointer"
          aria-label="Close access code modal"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="h-12 w-12 rounded-2xl bg-stone-900/5 text-stone-800 flex items-center justify-center mx-auto mb-4">
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
            />
          </svg>
        </div>

        <span className="text-[11px] uppercase tracking-[0.2em] text-stone-500 font-medium">
          Owner Only
        </span>
        <h2 className="font-serif text-3xl text-stone-900 mt-1 mb-2">Enter Access Code</h2>
        <p className="text-xs text-stone-500 mb-6 leading-relaxed">
          Enter the private access code for <strong>{ownerName.trim() || 'Anshin'}&apos;s</strong> vessel to read open wishes and remove unwanted ones.
        </p>

        <form onSubmit={handleSubmit} className="space-y-3 text-left">
          <input
            type="password"
            value={code}
            onChange={(e) => {
              setCode(e.target.value);
              if (error) setError('');
            }}
            placeholder="Access code"
            autoFocus
            className="w-full rounded-2xl bg-white border border-stone-200 px-4 py-3 text-sm font-mono text-center tracking-widest text-stone-900 placeholder:font-sans placeholder:tracking-normal placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800/15 focus:border-stone-400 transition"
          />
          {error && <p className="text-[11px] text-rose-600 text-center">{error}</p>}
          <button
            type="submit"
            className="w-full rounded-full bg-stone-900 hover:bg-stone-800 text-stone-50 py-3 text-sm font-medium shadow-md transition cursor-pointer"
          >
            Unlock Wishes
          </button>
        </form>
      </div>
    </div>
  );
};
