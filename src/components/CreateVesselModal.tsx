import React, { useEffect, useState } from 'react';
import {
  WATER_THEMES,
  WaterTheme,
  buildShareBaseUrl,
  formatHostForDisplay,
  formatPossessive,
} from '../types/vessel';

interface CreateVesselModalProps {
  mode: 'create' | 'share' | null;
  ownerName: string;
  slug: string;
  currentTheme: WaterTheme;
  onClose: () => void;
  onSwitchMode: (mode: 'create' | 'share') => void;
  onCreateVessel: (input: {
    ownerName: string;
    theme: WaterTheme;
    ownerPassword: string;
  }) => Promise<{ slug: string; ownerName: string }>;
  onNotify: (msg: string, icon?: string) => void;
}

export const CreateVesselModal: React.FC<CreateVesselModalProps> = ({
  mode,
  ownerName,
  slug,
  currentTheme,
  onClose,
  onSwitchMode,
  onCreateVessel,
  onNotify,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmInput, setConfirmInput] = useState('');
  const [selectedTheme, setSelectedTheme] = useState<WaterTheme>(currentTheme);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [justCreated, setJustCreated] = useState<{ slug: string; ownerName: string } | null>(null);

  useEffect(() => {
    if (mode === 'create') {
      setNameInput('');
      setPasswordInput('');
      setConfirmInput('');
      setSelectedTheme(currentTheme);
      setError('');
      setJustCreated(null);
      setSubmitting(false);
    } else if (mode === 'share') {
      setJustCreated(null);
      setError('');
    }
  }, [mode, currentTheme]);

  if (!mode) return null;

  const baseUrl = buildShareBaseUrl();
  const displayHost = formatHostForDisplay();
  const activeOwner = justCreated ? justCreated.ownerName : ownerName;
  const activeSlug = justCreated ? justCreated.slug : slug;
  const publicUrl = `${baseUrl}?v=${activeSlug}`;
  const cleanName = formatPossessive(activeOwner);
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Leave a private New Year gift in ${cleanName} 2027 Vessel 💧 ${publicUrl}`
  )}`;

  const handleSubmitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const rawName = nameInput.trim();
    if (!rawName) {
      setError('Please enter your name.');
      return;
    }
    if (passwordInput.length < 6) {
      setError('Owner password must be at least 6 characters.');
      return;
    }
    if (passwordInput !== confirmInput) {
      setError('Passwords do not match.');
      return;
    }

    setSubmitting(true);
    try {
      const created = await onCreateVessel({
        ownerName: rawName,
        theme: selectedTheme,
        ownerPassword: passwordInput,
      });
      setJustCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create vessel right now.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (text: string, label = 'Copied to clipboard!') => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        onNotify(label, '📋');
        return;
      }
    } catch {
      // Fallback below
    }
    try {
      const temp = document.createElement('textarea');
      temp.value = text;
      temp.style.position = 'fixed';
      temp.style.opacity = '0';
      document.body.appendChild(temp);
      temp.select();
      document.execCommand('copy');
      document.body.removeChild(temp);
      onNotify(label, '📋');
    } catch {
      onNotify('Link selected—copy manually', '🔗');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto no-scrollbar rounded-[28px] bg-[#FAF7F2] border border-white shadow-2xl p-6 sm:p-8 relative">
        <button
          type="button"
          disabled={submitting}
          onClick={onClose}
          className="absolute top-5 right-5 h-9 w-9 rounded-full bg-stone-200/80 hover:bg-stone-300/80 disabled:opacity-50 flex items-center justify-center text-stone-700 transition cursor-pointer"
          aria-label="Close modal"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {mode === 'create' && !justCreated ? (
          <>
            <span className="text-[11px] uppercase tracking-[0.2em] text-stone-500 font-medium">
              Fresh Blank Vessel
            </span>
            <h2 className="font-serif text-3xl text-stone-900 mt-1 mb-2">
              Create Your Own Vessel
            </h2>
            <p className="text-xs text-stone-500 mb-5 leading-relaxed">
              Starts completely empty with a unique link. Your password is hashed on the server—only you can sign in to open gifts.
            </p>

            <form onSubmit={(e) => void handleSubmitCreate(e)} className="space-y-4">
              <div>
                <label htmlFor="newOwnerName" className="block text-xs font-medium text-stone-600 mb-1.5">
                  Your Name
                </label>
                <input
                  id="newOwnerName"
                  type="text"
                  required
                  maxLength={50}
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g., Maya, Rohan, The Squad"
                  autoFocus
                  className="w-full rounded-2xl bg-white border border-stone-200 px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800/15"
                />
              </div>

              <div>
                <label htmlFor="newOwnerPassword" className="block text-xs font-medium text-stone-600 mb-1.5">
                  Owner Password (min 6 chars)
                </label>
                <input
                  id="newOwnerPassword"
                  type="password"
                  required
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Used to sign in to your dashboard"
                  autoComplete="new-password"
                  className="w-full rounded-2xl bg-white border border-stone-200 px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800/15"
                />
              </div>

              <div>
                <label htmlFor="newOwnerPasswordConfirm" className="block text-xs font-medium text-stone-600 mb-1.5">
                  Confirm Password
                </label>
                <input
                  id="newOwnerPasswordConfirm"
                  type="password"
                  required
                  value={confirmInput}
                  onChange={(e) => setConfirmInput(e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  className="w-full rounded-2xl bg-white border border-stone-200 px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800/15"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-stone-600 mb-1.5">
                  Default Water Theme
                </label>
                <div className="flex items-center gap-2.5">
                  {WATER_THEMES.map((t) => {
                    const active = selectedTheme === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setSelectedTheme(t.key)}
                        className={`flex-1 py-2 rounded-xl text-[11px] font-medium ${t.headerBg} text-white cursor-pointer transition ${
                          active ? 'ring-2 ring-stone-900 ring-offset-1' : 'opacity-75 hover:opacity-100'
                        }`}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && <p className="text-[11px] text-rose-600 text-center">{error}</p>}

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-full bg-stone-900 hover:bg-stone-800 disabled:opacity-60 text-stone-50 py-3 text-sm font-medium shadow-md transition cursor-pointer"
              >
                {submitting ? 'Creating Vessel...' : 'Create Blank Vessel'}
              </button>
            </form>
          </>
        ) : (
          <>
            <span className="text-[11px] uppercase tracking-[0.2em] text-stone-500 font-medium">
              {justCreated ? 'Ready & Clean' : 'Share Vessel'}
            </span>
            <h2 className="font-serif text-3xl text-stone-900 mt-1 mb-2">
              {cleanName} 2027 Vessel
            </h2>
            <p className="text-xs text-stone-500 mb-5 leading-relaxed">
              {justCreated
                ? 'Your blank vessel is live on the server and you are signed in to its Owner Dashboard. Share this link with friends!'
                : 'Share this single link with friends so they can drop a private gift. Visitors can never read other messages.'}
            </p>

            <div className="space-y-4">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-1">
                  Unique Vessel Share Link
                </span>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={publicUrl}
                    className="flex-1 rounded-xl bg-white border border-stone-200 px-3 py-2 text-xs font-mono text-stone-700"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy(publicUrl, 'Share link copied!')}
                    className="rounded-xl bg-stone-900 text-white px-3 py-2 text-xs font-medium hover:bg-stone-800 transition cursor-pointer"
                  >
                    Copy
                  </button>
                </div>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 w-full rounded-xl bg-[#25D366] hover:bg-[#1FB858] text-white py-2.5 text-xs font-semibold flex items-center justify-center gap-2 shadow-sm transition"
                >
                  <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 004.79 1.22h.01c5.46 0 9.91-4.45 9.91-9.91C21.96 6.45 17.5 2 12.04 2zm5.79 14.12c-.24.67-1.4 1.28-1.93 1.36-.5.07-1.12.1-1.81-.12-.42-.13-.95-.31-1.64-.61-2.88-1.24-4.76-4.14-4.9-4.33-.14-.19-1.17-1.56-1.17-2.97 0-1.41.74-2.1 1-2.39.26-.29.57-.36.76-.36h.55c.18 0 .42-.07.65.5.24.57.82 1.99.89 2.13.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.59.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.41.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.38-.24.65-.14.26.1 1.67.79 1.96.93.29.14.48.21.55.33.07.12.07.69-.17 1.36z" />
                  </svg>
                  <span>Share on WhatsApp / Status</span>
                </a>
              </div>

              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
                  Link Preview
                </span>
                <div className="rounded-2xl overflow-hidden border border-stone-200 bg-white shadow-sm">
                  <div
                    className="h-24 w-full flex flex-col items-center justify-center text-white px-4 text-center"
                    style={{ background: 'linear-gradient(135deg, var(--water-mid), var(--water-deep))' }}
                  >
                    <span className="font-serif italic text-xl leading-tight">
                      {cleanName} 2027 Vessel
                    </span>
                    <span className="text-[10px] uppercase tracking-[0.2em] text-white/75 mt-1">
                      Private New Year Time Capsule
                    </span>
                  </div>
                  <div className="p-3 bg-[#F7F7F5]">
                    <p className="text-[10px] uppercase tracking-wider text-stone-400 font-medium">
                      {displayHost}
                    </p>
                    <p className="text-xs font-semibold text-stone-900 mt-0.5">
                      Leave a gift in {cleanName} 2027 Vessel
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                      Write a private New Year message, attach polaroid photos, or record a voice note.
                    </p>
                  </div>
                </div>
              </div>

              {justCreated ? (
                <button
                  type="button"
                  onClick={onClose}
                  className="w-full rounded-full bg-stone-900 hover:bg-stone-800 text-stone-50 py-3 text-sm font-medium shadow-md transition cursor-pointer"
                >
                  Open My Blank Vessel
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onSwitchMode('create')}
                  className="w-full rounded-full bg-white hover:bg-stone-100 border border-stone-200 text-stone-800 py-2.5 text-xs font-medium transition cursor-pointer"
                >
                  Create Your Own Blank Vessel
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
