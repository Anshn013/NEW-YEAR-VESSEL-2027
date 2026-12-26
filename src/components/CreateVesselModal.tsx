import React, { useEffect, useState } from 'react';
import {
  WATER_THEMES,
  WaterTheme,
  buildShareBaseUrl,
  formatHostForDisplay,
  formatPossessive,
  generateAccessCode,
  slugifyOwner,
} from '../types/vessel';

interface CreatedVesselInfo {
  ownerName: string;
  slug: string;
  accessCode: string;
  theme: WaterTheme;
}

interface CreateVesselModalProps {
  mode: 'create' | 'share' | null;
  ownerName: string;
  slug: string;
  accessCode: string;
  isUnlocked: boolean;
  currentTheme: WaterTheme;
  onClose: () => void;
  onSwitchMode: (mode: 'create' | 'share') => void;
  onCreateVessel: (info: CreatedVesselInfo) => void;
  onNotify: (msg: string, icon?: string) => void;
}

export const CreateVesselModal: React.FC<CreateVesselModalProps> = ({
  mode,
  ownerName,
  slug,
  accessCode,
  isUnlocked,
  currentTheme,
  onClose,
  onSwitchMode,
  onCreateVessel,
  onNotify,
}) => {
  const [nameInput, setNameInput] = useState('');
  const [codeInput, setCodeInput] = useState('');
  const [selectedTheme, setSelectedTheme] = useState<WaterTheme>(currentTheme);
  const [justCreated, setJustCreated] = useState<CreatedVesselInfo | null>(null);

  useEffect(() => {
    if (mode === 'create') {
      setNameInput('');
      setCodeInput(generateAccessCode());
      setSelectedTheme(currentTheme);
      setJustCreated(null);
    } else if (mode === 'share') {
      setJustCreated(null);
    }
  }, [mode, currentTheme]);

  if (!mode) return null;

  const baseUrl = buildShareBaseUrl();
  const displayHost = formatHostForDisplay();

  const activeOwner = justCreated ? justCreated.ownerName : ownerName;
  const activeSlug = justCreated ? justCreated.slug : slug;
  const activeCode = justCreated ? justCreated.accessCode : accessCode;
  const showPrivateOwnerCredentials = Boolean(justCreated) || isUnlocked;

  const publicUrl = `${baseUrl}?v=${activeSlug}`;
  const ownerUrl = `${baseUrl}?v=${activeSlug}&key=${encodeURIComponent(activeCode)}`;
  const cleanName = formatPossessive(activeOwner);
  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(
    `Drop a wish in ${cleanName} 2027 Vessel 💧 ${publicUrl}`
  )}`;

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const rawName = nameInput.trim();
    if (!rawName) {
      onNotify('Please enter your name', '💧');
      return;
    }
    const nextCode = codeInput.trim() || generateAccessCode();
    const nextSlug = slugifyOwner(rawName);
    const created: CreatedVesselInfo = {
      ownerName: rawName,
      slug: nextSlug,
      accessCode: nextCode,
      theme: selectedTheme,
    };
    setJustCreated(created);
    onCreateVessel(created);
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
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto no-scrollbar rounded-[28px] bg-[#FAF7F2] border border-white shadow-2xl p-6 sm:p-8 relative">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 h-9 w-9 rounded-full bg-stone-200/80 hover:bg-stone-300/80 flex items-center justify-center text-stone-700 transition cursor-pointer"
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
              Starts completely empty—no sample messages. Only you can read wishes inside using your private access code.
            </p>

            <form onSubmit={handleSubmitCreate} className="space-y-4">
              <div>
                <label htmlFor="newOwnerName" className="block text-xs font-medium text-stone-600 mb-1.5">
                  Your Name
                </label>
                <input
                  id="newOwnerName"
                  type="text"
                  required
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="e.g., Maya, Rohan, The Squad"
                  autoFocus
                  className="w-full rounded-2xl bg-white border border-stone-200 px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800/15"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="newAccessCode" className="text-xs font-medium text-stone-600">
                    Private Access Code
                  </label>
                  <button
                    type="button"
                    onClick={() => setCodeInput(generateAccessCode())}
                    className="text-[11px] font-medium text-stone-500 hover:text-stone-800 cursor-pointer"
                  >
                    Regenerate
                  </button>
                </div>
                <input
                  id="newAccessCode"
                  type="text"
                  required
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="Choose a code to unlock wishes"
                  className="w-full rounded-2xl bg-white border border-stone-200 px-4 py-2.5 text-sm font-mono tracking-wider text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-800/15"
                />
                <p className="text-[11px] text-stone-400 mt-1">
                  Save this code—anyone with only the public link cannot read what&apos;s inside.
                </p>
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

              <button
                type="submit"
                className="w-full rounded-full bg-stone-900 hover:bg-stone-800 text-stone-50 py-3 text-sm font-medium shadow-md transition cursor-pointer"
              >
                Create Blank Vessel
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
                ? 'Your new blank vessel is ready with zero messages inside. Save your access code before sharing.'
                : 'Send this public link to friends so they can drop a private wish. Other visitors only see sender names.'}
            </p>

            <div className="space-y-4">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-1">
                  Public Share Link (for friends)
                </span>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={publicUrl}
                    className="flex-1 rounded-xl bg-white border border-stone-200 px-3 py-2 text-xs font-mono text-stone-700"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopy(publicUrl, 'Public link copied!')}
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

              {showPrivateOwnerCredentials && (
                <div className="rounded-2xl bg-amber-50/90 border border-amber-200 p-4 space-y-3">
                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-amber-800 mb-1">
                      Your Private Access Code (keep secret)
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={activeCode}
                        className="flex-1 rounded-xl bg-white border border-amber-200 px-3 py-2 text-xs font-mono tracking-widest font-semibold text-amber-950"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCopy(activeCode, 'Access code copied!')}
                        className="rounded-xl bg-amber-900 text-amber-50 px-3 py-2 text-xs font-medium hover:bg-amber-950 transition cursor-pointer"
                      >
                        Copy
                      </button>
                    </div>
                  </div>

                  <div>
                    <span className="block text-[11px] font-semibold uppercase tracking-wider text-amber-800 mb-1">
                      Direct Owner Link (opens unlocked)
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={ownerUrl}
                        className="flex-1 rounded-xl bg-white border border-amber-200 px-3 py-2 text-xs font-mono text-amber-950"
                      />
                      <button
                        type="button"
                        onClick={() => void handleCopy(ownerUrl, 'Owner link copied!')}
                        className="rounded-xl bg-amber-900 text-amber-50 px-3 py-2 text-xs font-medium hover:bg-amber-950 transition cursor-pointer"
                      >
                        Copy
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* WhatsApp / Social Open Graph Preview Card */}
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-stone-500 mb-1.5">
                  WhatsApp / Social Link Preview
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
                      Drop a wish in {cleanName} 2027 Vessel
                    </p>
                    <p className="text-[11px] text-stone-500 mt-0.5 leading-snug">
                      Write a private letter, attach polaroid photos, or record a voice note. No sign-up needed.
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
                  Want one in your name? Create Your Own Blank Vessel
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
