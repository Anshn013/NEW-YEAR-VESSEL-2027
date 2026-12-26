import React, { useEffect, useState } from 'react';

interface AccessCodeModalProps {
  isOpen: boolean;
  ownerName: string;
  isClaimed: boolean;
  onClose: () => void;
  onLogin: (password: string) => Promise<void>;
  onClaim: (password: string) => Promise<void>;
}

export const AccessCodeModal: React.FC<AccessCodeModalProps> = ({
  isOpen,
  ownerName,
  isClaimed,
  onClose,
  onLogin,
  onClaim,
}) => {
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setPassword('');
      setConfirmPassword('');
      setError('');
      setSubmitting(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const isClaimMode = !isClaimed;
  const displayOwner = ownerName.trim() || 'Anshin';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!password) {
      setError('Please enter your owner password.');
      return;
    }
    if (isClaimMode) {
      if (password.length < 6) {
        setError('Choose a password of at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
    }

    setSubmitting(true);
    try {
      if (isClaimMode) {
        await onClaim(password);
      } else {
        await onLogin(password);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-sm rounded-[28px] bg-[#FAF7F2] border border-white shadow-2xl p-6 sm:p-8 relative text-center">
        <button
          type="button"
          onClick={onClose}
          disabled={submitting}
          className="absolute top-5 right-5 h-8 w-8 rounded-full bg-stone-200/80 hover:bg-stone-300/80 disabled:opacity-50 flex items-center justify-center text-stone-700 transition cursor-pointer"
          aria-label="Close owner sign-in modal"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        <div className="h-12 w-12 rounded-2xl bg-stone-900/5 text-stone-800 flex items-center justify-center mx-auto mb-4">
          <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <rect x="3" y="11" width="18" height="11" rx="2" />
            <path d="M7 11V7a5 5 0 0110 0v4" />
          </svg>
        </div>

        <span className="text-[11px] uppercase tracking-[0.2em] text-stone-500 font-medium">
          {isClaimMode ? 'First-Time Owner Setup' : 'Owner Dashboard'}
        </span>
        <h2 className="font-serif text-3xl text-stone-900 mt-1 mb-2">
          {isClaimMode ? 'Claim Your Vessel' : 'Owner Sign In'}
        </h2>
        <p className="text-xs text-stone-500 mb-6 leading-relaxed">
          {isClaimMode
            ? `Set a private password for ${displayOwner}'s vessel. It is hashed securely on the server and unlocks your gift dashboard.`
            : `Enter the owner password for ${displayOwner}'s vessel to unwrap gifts, manage spam, and export messages.`}
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-left">
          <input
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError('');
            }}
            placeholder={isClaimMode ? 'Create owner password (min 6 chars)' : 'Owner password'}
            autoFocus
            autoComplete={isClaimMode ? 'new-password' : 'current-password'}
            className="w-full rounded-2xl bg-white border border-stone-200 px-4 py-3 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800/15 focus:border-stone-400 transition"
          />
          {isClaimMode && (
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                if (error) setError('');
              }}
              placeholder="Confirm password"
              autoComplete="new-password"
              className="w-full rounded-2xl bg-white border border-stone-200 px-4 py-3 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800/15 focus:border-stone-400 transition"
            />
          )}
          {error && <p className="text-[11px] text-rose-600 text-center">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-stone-50 py-3 text-sm font-medium shadow-md transition cursor-pointer"
          >
            {submitting
              ? isClaimMode
                ? 'Setting up...'
                : 'Signing in...'
              : isClaimMode
                ? 'Save Password & Open Dashboard'
                : 'Sign In to Dashboard'}
          </button>
        </form>
      </div>
    </div>
  );
};
