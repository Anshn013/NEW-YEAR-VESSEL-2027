import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessCodeModal } from './components/AccessCodeModal';
import { CreateVesselModal } from './components/CreateVesselModal';
import { DeliveryChoiceModal } from './components/DeliveryChoiceModal';
import { DetailModal } from './components/DetailModal';
import { WaterCanvas } from './components/WaterCanvas';
import { WishCard } from './components/WishCard';
import { WishComposerModal } from './components/WishComposerModal';
import {
  PendingWish,
  VesselState,
  WATER_THEMES,
  WaterTheme,
  Wish,
  WishFilter,
  formatPossessive,
  getCountdownString,
} from './types/vessel';
import {
  createBlankVessel,
  loadMyWishIds,
  loadVesselState,
  readUrlParams,
  saveMyWishIds,
  saveVesselState,
} from './utils/storage';

interface DeviceOrientationEventWithPermission extends EventTarget {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

export default function App() {
  const [vessel, setVessel] = useState<VesselState>(() => {
    const { slug } = readUrlParams();
    return loadVesselState(slug);
  });

  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    const { slug, key } = readUrlParams();
    if (!key) return false;
    const loaded = loadVesselState(slug);
    return key.toLowerCase() === loaded.accessCode.toLowerCase();
  });

  const [myWishIds, setMyWishIds] = useState<string[]>(() => {
    const { slug } = readUrlParams();
    return loadMyWishIds(slug || 'anshin-2027');
  });

  const [filter, setFilter] = useState<WishFilter>('all');
  const [depthPct, setDepthPct] = useState(0);
  const [splashCount, setSplashCount] = useState(0);
  const [tiltEnabled, setTiltEnabled] = useState(false);
  const [countdown, setCountdown] = useState(() => getCountdownString());

  // Modals state
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [composerResetSignal, setComposerResetSignal] = useState(0);
  const [pendingWish, setPendingWish] = useState<PendingWish | null>(null);
  const [selectedWish, setSelectedWish] = useState<Wish | null>(null);
  const [vesselModalMode, setVesselModalMode] = useState<'create' | 'share' | null>(null);
  const [isAccessModalOpen, setIsAccessModalOpen] = useState(false);

  // Toast state
  const [toast, setToast] = useState<{ msg: string; icon: string; visible: boolean }>({
    msg: 'Saved',
    icon: '✨',
    visible: false,
  });
  const toastTimerRef = useRef<number | null>(null);

  // Audio playback state
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [audioProgressPct, setAudioProgressPct] = useState(0);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  const showToast = useCallback((msg: string, icon = '✨') => {
    setToast({ msg, icon, visible: true });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 2800);
  }, []);

  // Cleanup timers and audio on unmount
  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
    };
  }, []);

  // Sync body theme attribute and persist vessel state in localStorage
  useEffect(() => {
    document.body.dataset.theme = vessel.theme;
    saveVesselState(vessel);
  }, [vessel]);

  useEffect(() => {
    saveMyWishIds(vessel.slug, myWishIds);
  }, [vessel.slug, myWishIds]);

  // Live countdown ticker for sealed capsules
  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getCountdownString());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const stopAllAudio = useCallback(() => {
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current = null;
    }
    setActiveAudioId(null);
    setAudioProgressPct(0);
  }, []);

  const handleToggleVoice = useCallback(
    (wish: Wish, e: React.MouseEvent) => {
      e.stopPropagation();
      if (activeAudioId === wish.id) {
        stopAllAudio();
        return;
      }
      stopAllAudio();
      if (!wish.audioUrl) return;
      setActiveAudioId(wish.id);
      setAudioProgressPct(0);

      const audio = new Audio(wish.audioUrl);
      activeAudioRef.current = audio;
      audio.ontimeupdate = () => {
        setAudioProgressPct(audio.duration ? (audio.currentTime / audio.duration) * 100 : 0);
      };
      audio.onended = () => stopAllAudio();
      audio.play().catch(() => stopAllAudio());
    },
    [activeAudioId, stopAllAudio]
  );

  const triggerSplash = useCallback(() => {
    setSplashCount((c) => c + 1);
  }, []);

  const handleSetTheme = useCallback(
    (theme: WaterTheme) => {
      setVessel((prev) => ({ ...prev, theme }));
      triggerSplash();
    },
    [triggerSplash]
  );

  const handleToggleTilt = async () => {
    if (tiltEnabled) {
      setTiltEnabled(false);
      showToast('Device tilt off', '📱');
      return;
    }

    const DOE = window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission | undefined;
    if (DOE && typeof DOE.requestPermission === 'function') {
      try {
        const perm = await DOE.requestPermission();
        if (perm === 'granted') {
          setTiltEnabled(true);
          showToast('Tilt your phone to slosh the water!', '🌊');
        } else {
          showToast('Motion permission denied', '⚠️');
        }
      } catch {
        showToast('Tilt unavailable here', '📱');
      }
    } else if (typeof window.DeviceOrientationEvent !== 'undefined') {
      setTiltEnabled(true);
      showToast('Tilt enabled (works on mobile gyro)', '🌊');
    } else {
      showToast('Gyroscope not supported on this device', '📱');
    }
  };

  const handleVerifyAccessCode = (enteredCode: string): boolean => {
    if (enteredCode.trim().toLowerCase() === vessel.accessCode.trim().toLowerCase()) {
      setIsUnlocked(true);
      setIsAccessModalOpen(false);
      showToast('Access unlocked — you can read all open wishes', '🔓');
      return true;
    }
    return false;
  };

  const handleLock = () => {
    stopAllAudio();
    setIsUnlocked(false);
    setSelectedWish(null);
    showToast('Locked — only sender names are visible', '🔒');
  };

  const handleDeleteWish = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isUnlocked) return;
    if (activeAudioId === id) {
      stopAllAudio();
    }
    setVessel((prev) => ({
      ...prev,
      wishes: prev.wishes.filter((w) => w.id !== id),
    }));
    showToast('Wish deleted', '🗑️');
  };

  const handleSubmitDraft = (draft: PendingWish) => {
    setPendingWish(draft);
  };

  const handleFinalizeWish = (isSealed: boolean) => {
    if (!pendingWish) return;
    const finalized: Wish = { ...pendingWish, isSealed };
    setVessel((prev) => ({
      ...prev,
      wishes: [finalized, ...prev.wishes],
    }));
    setMyWishIds((prev) => [finalized.id, ...prev]);
    setPendingWish(null);
    setIsComposerOpen(false);
    setComposerResetSignal((n) => n + 1);
    triggerSplash();
    showToast(
      isSealed ? 'Sealed until Jan 1, 2027!' : `Sent privately to ${vessel.ownerName.trim() || 'Anshin'}!`,
      isSealed ? '🔒' : '🌊'
    );
  };

  const handleCreateVessel = (info: {
    ownerName: string;
    slug: string;
    accessCode: string;
    theme: WaterTheme;
  }) => {
    stopAllAudio();
    setSelectedWish(null);
    setFilter('all');

    const blankVessel = createBlankVessel(info.ownerName, info.slug, info.accessCode, info.theme);
    saveVesselState(blankVessel);
    saveMyWishIds(blankVessel.slug, []);

    setVessel(blankVessel);
    setMyWishIds([]);
    setIsUnlocked(true);

    if (typeof window !== 'undefined' && window.history && window.history.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('v', blankVessel.slug);
      url.searchParams.delete('key');
      window.history.replaceState({}, '', url.toString());
    }

    triggerSplash();
    showToast('Blank vessel created!', '✨');
  };

  const filteredWishes = vessel.wishes.filter((w) => {
    if (filter === 'open') return !w.isSealed;
    if (filter === 'sealed') return Boolean(w.isSealed);
    return true;
  });

  const cleanPossessive = formatPossessive(vessel.ownerName);

  return (
    <>
      {/* Full-screen Dynamic Water Physics Canvas */}
      <WaterCanvas
        theme={vessel.theme}
        splashCount={splashCount}
        tiltEnabled={tiltEnabled}
        onDepthChange={setDepthPct}
      />

      {/* Main Content Layer */}
      <div className="relative z-10 min-h-[145vh] flex flex-col">
        {/* Top Utility Bar */}
        <div className="sticky top-0 z-30 w-full bg-white/75 backdrop-blur-md border-b border-stone-200/70">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
            <div className="flex items-center gap-2">
              {isUnlocked ? (
                <button
                  type="button"
                  onClick={handleLock}
                  className="rounded-full px-3 py-1 font-medium border transition cursor-pointer flex items-center gap-1.5 bg-amber-100 text-amber-950 border-amber-300 hover:bg-amber-200/70"
                >
                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <rect x="3" y="11" width="18" height="11" rx="2" />
                    <path d="M7 11V7a5 5 0 019.9-1" />
                  </svg>
                  <span>Unlocked • Lock</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAccessModalOpen(true)}
                  className="rounded-full px-3 py-1 font-medium border transition cursor-pointer flex items-center gap-1.5 bg-white text-stone-700 border-stone-300 hover:bg-stone-50"
                >
                  <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z"
                    />
                  </svg>
                  <span>Have an access code?</span>
                </button>
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => void handleToggleTilt()}
                className="rounded-full px-2.5 py-1 font-medium border border-stone-300 bg-white text-stone-700 hover:bg-stone-50 transition cursor-pointer flex items-center gap-1"
                title="Enable gyroscope waterline tilt on mobile"
              >
                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="7" y="2" width="10" height="20" rx="2" />
                  <path d="M12 18h.01" />
                </svg>
                <span>{tiltEnabled ? 'Tilt On' : 'Tilt'}</span>
              </button>
              <span className="rounded-full bg-stone-100 border border-stone-200 px-2.5 py-1 font-mono text-[10px] sm:text-[11px] text-stone-600">
                {depthPct}% full
              </span>
            </div>
          </div>
        </div>

        {/* App Header */}
        <header className="w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-2 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-2xl bg-stone-900 text-stone-50 flex items-center justify-center shadow-sm">
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z"
                />
              </svg>
            </div>
            <div className="leading-tight">
              <span className="text-sm font-semibold tracking-tight text-stone-900">Vessel</span>
              <span className="block text-[11px] text-stone-500">2027 Capsule</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setVesselModalMode('create')}
              className="rounded-full bg-white/80 hover:bg-white border border-stone-200/90 px-4 py-2 text-xs sm:text-sm font-medium text-stone-800 shadow-sm transition cursor-pointer"
            >
              Create Your Own
            </button>
            <button
              type="button"
              onClick={() => setVesselModalMode('share')}
              className="rounded-full bg-stone-900 hover:bg-stone-800 px-4 py-2 text-xs sm:text-sm font-medium text-stone-50 shadow-sm transition cursor-pointer flex items-center gap-1.5"
            >
              <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8M16 6l-4-4-4 4M12 2v13" />
              </svg>
              <span>Share</span>
            </button>
          </div>
        </header>

        {/* Owner Unlocked Banner */}
        {isUnlocked && (
          <div className="max-w-4xl mx-auto px-5 sm:px-8 mt-4 w-full">
            <div className="rounded-2xl bg-amber-50/90 border border-amber-200/90 backdrop-blur-md px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950 shadow-sm">
              <div className="flex items-center gap-2">
                <svg
                  className="w-4 h-4 text-amber-700 flex-shrink-0"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
                <span>
                  <strong>Access unlocked.</strong> You can read open wishes and delete unwanted ones. Sealed wishes stay locked until Jan 1, 2027.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setVesselModalMode('share')}
                className="font-semibold underline underline-offset-2 text-amber-900 hover:text-amber-950 cursor-pointer"
              >
                View Link &amp; Code
              </button>
            </div>
          </div>
        )}

        {/* Hero Section */}
        <section className="w-full max-w-4xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/80 backdrop-blur-md border border-stone-200/80 px-4 py-1.5 text-xs font-medium text-stone-700 shadow-sm mb-6">
            <span className="h-2 w-2 rounded-full bg-sky-500" />
            <span>
              Private 2027 Time Capsule • Only {vessel.ownerName.trim() || 'Anshin'} reads what&apos;s inside
            </span>
          </div>

          <h1 className="font-serif text-5xl sm:text-7xl leading-[1.03] tracking-tight text-stone-900 mb-4">
            {cleanPossessive} <span className="italic font-normal text-stone-700">2027 Vessel</span>
          </h1>

          <p className="max-w-xl mx-auto text-base sm:text-lg text-stone-600 font-light leading-relaxed mb-9">
            Drop an unlimited letter, up to 3 polaroid photos, or a real voice note into the water. Other visitors only see your name, not what&apos;s inside—and{' '}
            <strong>you</strong> decide whether {vessel.ownerName.trim() || 'Anshin'} reads it now or on Jan 1, 2027.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => setIsComposerOpen(true)}
              className="rounded-full bg-stone-900 hover:bg-stone-800 text-stone-50 px-7 py-3.5 text-sm font-medium shadow-lg shadow-stone-900/15 transition cursor-pointer flex items-center gap-2"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
              </svg>
              <span>Leave a Wish</span>
            </button>

            <button
              type="button"
              onClick={() => setVesselModalMode('create')}
              className="rounded-full bg-white/85 hover:bg-white border border-stone-200/90 px-6 py-3.5 text-sm font-medium text-stone-800 shadow-sm transition cursor-pointer"
            >
              Create Your Own
            </button>

            <div className="rounded-full bg-white/75 backdrop-blur-md border border-stone-200/80 px-5 py-3.5 text-sm text-stone-700 font-medium shadow-sm">
              <span>{vessel.wishes.length}</span>{' '}
              <span>{vessel.wishes.length === 1 ? 'Wish Inside' : 'Wishes Inside'}</span>
            </div>
          </div>

          {/* Subtle Water Tint Switcher in Header Area */}
          <div className="mt-8 flex items-center justify-center gap-2.5">
            <span className="text-[11px] uppercase tracking-widest text-stone-500 font-medium">
              Water:
            </span>
            <div className="inline-flex items-center gap-2 bg-white/65 backdrop-blur-md rounded-full px-3 py-1.5 border border-stone-200/70">
              {WATER_THEMES.map((t) => {
                const active = vessel.theme === t.key;
                return (
                  <button
                    key={`header-${t.key}`}
                    type="button"
                    onClick={() => handleSetTheme(t.key)}
                    title={t.title}
                    className={`h-5 w-5 rounded-full ${t.headerBg} transition cursor-pointer ${
                      active ? 'ring-2 ring-stone-900 ring-offset-1' : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </section>

        {/* Main Wishes / Capsules Grid */}
        <main className="w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-32 flex-1">
          {vessel.wishes.length > 0 && (
            <div className="flex items-center justify-center gap-2 mb-8 flex-wrap">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'open', label: isUnlocked ? 'Open Now' : `For ${vessel.ownerName.trim() || 'Anshin'}` },
                  { id: 'sealed', label: 'Sealed for 2027' },
                ] as const
              ).map((pill) => {
                const active = filter === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setFilter(pill.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition cursor-pointer ${
                      active
                        ? 'bg-stone-900 text-white shadow-sm'
                        : 'bg-white/75 text-stone-700 hover:bg-white border border-stone-200/80'
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>
          )}

          {vessel.wishes.length === 0 ? (
            <div className="grid grid-cols-1 gap-6">
              <div className="glass-card rounded-[32px] py-16 px-6 text-center max-w-xl mx-auto w-full">
                <div className="h-12 w-12 rounded-2xl bg-stone-900/5 text-stone-500 flex items-center justify-center mx-auto mb-4">
                  <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z"
                    />
                  </svg>
                </div>
                <h3 className="font-serif italic text-3xl text-stone-800 mb-2">Still waters.</h3>
                <p className="text-sm text-stone-500 max-w-sm mx-auto mb-6">
                  This vessel is fresh and empty. Be the first to drop a private letter, polaroid photo, or voice note into 2027.
                </p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setIsComposerOpen(true)}
                    className="rounded-full bg-stone-900 text-white px-6 py-2.5 text-xs font-medium hover:bg-stone-800 transition cursor-pointer"
                  >
                    Drop First Wish
                  </button>
                  <button
                    type="button"
                    onClick={() => setVesselModalMode('create')}
                    className="rounded-full bg-white text-stone-800 border border-stone-200 px-5 py-2.5 text-xs font-medium hover:bg-stone-50 transition cursor-pointer"
                  >
                    Create Your Own
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-7">
              {filteredWishes.length === 0 ? (
                <div className="col-span-full glass-card rounded-[28px] py-14 text-center text-sm text-stone-500">
                  No wishes match this filter.
                </div>
              ) : (
                filteredWishes.map((w, idx) => (
                  <WishCard
                    key={w.id}
                    wish={w}
                    index={idx}
                    ownerName={vessel.ownerName}
                    countdown={countdown}
                    isOwnerMode={isUnlocked}
                    isSentByMe={myWishIds.includes(w.id)}
                    isPlaying={activeAudioId === w.id}
                    progressPct={activeAudioId === w.id ? audioProgressPct : 0}
                    onSelect={setSelectedWish}
                    onDelete={handleDeleteWish}
                    onToggleVoice={handleToggleVoice}
                  />
                ))
              )}
            </div>
          )}
        </main>

        {/* Minimal Footer inside the Deep Water */}
        <footer className="w-full max-w-6xl mx-auto px-5 sm:px-8 pb-12 pt-6">
          <div className="footer-glass rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-5 text-white">
            <div className="text-center sm:text-left">
              <p className="font-serif italic text-2xl leading-none mb-1.5">2027 New Year Vessel</p>
              <p className="text-xs text-white/75">
                Tap anywhere for ripples • Scroll to fill • Zero sign-up required
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setVesselModalMode('create')}
                className="rounded-full bg-white/15 hover:bg-white/25 border border-white/25 px-4 py-2 text-xs font-medium text-white transition cursor-pointer"
              >
                Create Your Own
              </button>

              <div className="flex items-center gap-2.5 bg-black/20 rounded-full px-3.5 py-2 border border-white/15">
                <span className="text-[11px] text-white/80 mr-1">Tint:</span>
                {WATER_THEMES.map((t) => {
                  const active = vessel.theme === t.key;
                  return (
                    <button
                      key={`footer-${t.key}`}
                      type="button"
                      onClick={() => handleSetTheme(t.key)}
                      title={t.title}
                      className={`h-5 w-5 rounded-full ${t.footerBg} transition cursor-pointer ${
                        active ? 'ring-2 ring-white' : 'opacity-70 hover:opacity-100'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </footer>
      </div>

      {/* Floating Leave a Wish Button */}
      <button
        type="button"
        onClick={() => setIsComposerOpen(true)}
        className="fixed bottom-6 right-5 sm:bottom-8 sm:right-8 z-30 rounded-full bg-stone-900 hover:bg-stone-800 text-stone-50 px-5 py-3.5 shadow-2xl shadow-black/30 flex items-center gap-2 text-sm font-medium transition transform hover:scale-105 active:scale-95 cursor-pointer"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
        </svg>
        <span>Leave a Wish</span>
      </button>

      {/* Toast Notification */}
      <div
        className={`toast-transition fixed top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none rounded-full bg-stone-900 text-stone-50 px-5 py-2.5 text-xs sm:text-sm font-medium shadow-xl flex items-center gap-2 whitespace-nowrap ${
          toast.visible ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-4'
        }`}
      >
        <span>{toast.icon}</span>
        <span>{toast.msg}</span>
      </div>

      {/* Modals */}
      <WishComposerModal
        isOpen={isComposerOpen}
        resetSignal={composerResetSignal}
        onClose={() => setIsComposerOpen(false)}
        onSubmitDraft={handleSubmitDraft}
        onNotify={showToast}
      />

      <DeliveryChoiceModal
        isOpen={pendingWish !== null}
        ownerName={vessel.ownerName}
        onClose={() => setPendingWish(null)}
        onChoose={handleFinalizeWish}
      />

      <DetailModal
        wish={selectedWish}
        ownerName={vessel.ownerName}
        canRead={selectedWish !== null && (isUnlocked || myWishIds.includes(selectedWish.id))}
        countdown={countdown}
        isPlaying={selectedWish !== null && activeAudioId === selectedWish.id}
        progressPct={
          selectedWish !== null && activeAudioId === selectedWish.id ? audioProgressPct : 0
        }
        onClose={() => setSelectedWish(null)}
        onOpenCreate={() => setVesselModalMode('create')}
        onToggleVoice={handleToggleVoice}
      />

      <AccessCodeModal
        isOpen={isAccessModalOpen}
        ownerName={vessel.ownerName}
        onClose={() => setIsAccessModalOpen(false)}
        onVerify={handleVerifyAccessCode}
      />

      <CreateVesselModal
        mode={vesselModalMode}
        ownerName={vessel.ownerName}
        slug={vessel.slug}
        accessCode={vessel.accessCode}
        isUnlocked={isUnlocked}
        currentTheme={vessel.theme}
        onClose={() => setVesselModalMode(null)}
        onSwitchMode={setVesselModalMode}
        onCreateVessel={handleCreateVessel}
        onNotify={showToast}
      />
    </>
  );
}
