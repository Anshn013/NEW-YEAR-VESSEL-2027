import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessCodeModal } from './components/AccessCodeModal';
import { ConfirmationModal } from './components/ConfirmationModal';
import { CreateVesselModal } from './components/CreateVesselModal';
import { DeliveryChoiceModal } from './components/DeliveryChoiceModal';
import { DetailModal } from './components/DetailModal';
import { OwnerDashboardModal } from './components/OwnerDashboardModal';
import { WaterCanvas } from './components/WaterCanvas';
import { WishCard } from './components/WishCard';
import { WishComposerModal } from './components/WishComposerModal';
import {
  GiftFilter,
  OwnerDashboardData,
  OwnerGift,
  PendingGiftDraft,
  PublicGift,
  PublicVessel,
  WATER_THEMES,
  WaterTheme,
  formatPossessive,
  getCountdownString,
  readSlugFromUrl,
} from './types/vessel';
import {
  ApiError,
  claimOwnerPassword,
  createVessel,
  deleteOwnerGift,
  exportOwnerGiftsJson,
  fetchOwnerGifts,
  fetchPublicVessel,
  loginOwner,
  logoutOwner,
  openOwnerGift,
  submitGift,
  updateOwnerTheme,
} from './utils/api';

interface DeviceOrientationEventWithPermission extends EventTarget {
  requestPermission?: () => Promise<'granted' | 'denied'>;
}

function escapeCsvCell(value: string): string {
  const str = String(value ?? '');
  const formulaSafe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${formulaSafe.replace(/"/g, '""')}"`;
}

export default function App() {
  const [slug, setSlug] = useState<string>(() => readSlugFromUrl());
  const [vessel, setVessel] = useState<PublicVessel | null>(null);
  const [localTheme, setLocalTheme] = useState<WaterTheme>('slate');
  const [loadingVessel, setLoadingVessel] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Auth token kept strictly in React memory (never localStorage/sessionStorage or URL)
  const [ownerToken, setOwnerToken] = useState<string | null>(null);
  const [ownerData, setOwnerData] = useState<OwnerDashboardData | null>(null);
  const [ownerLoading, setOwnerLoading] = useState(false);

  const [filter, setFilter] = useState<GiftFilter>('all');
  const [depthPct, setDepthPct] = useState(0);
  const [splashCount, setSplashCount] = useState(0);
  const [tiltEnabled, setTiltEnabled] = useState(false);
  const [countdown, setCountdown] = useState(() => getCountdownString());

  // Modals
  const [isComposerOpen, setIsComposerOpen] = useState(false);
  const [composerResetSignal, setComposerResetSignal] = useState(0);
  const [pendingDraft, setPendingDraft] = useState<PendingGiftDraft | null>(null);
  const [isSubmittingGift, setIsSubmittingGift] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedGift, setConfirmedGift] = useState<PublicGift | null>(null);

  const [selectedPublicGift, setSelectedPublicGift] = useState<PublicGift | null>(null);
  const [selectedOwnerGift, setSelectedOwnerGift] = useState<OwnerGift | null>(null);
  const [vesselModalMode, setVesselModalMode] = useState<'create' | 'share' | null>(null);
  const [isAccessModalOpen, setIsAccessModalOpen] = useState(false);
  const [isDashboardOpen, setIsDashboardOpen] = useState(false);

  // Toast
  const [toast, setToast] = useState<{ msg: string; icon: string; visible: boolean }>({
    msg: 'Saved',
    icon: '✨',
    visible: false,
  });
  const toastTimerRef = useRef<number | null>(null);

  // Audio playback
  const [activeAudioId, setActiveAudioId] = useState<string | null>(null);
  const [audioProgressPct, setAudioProgressPct] = useState(0);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  const showToast = useCallback((msg: string, icon = '✨') => {
    setToast({ msg, icon, visible: true });
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => ({ ...prev, visible: false }));
    }, 3000);
  }, []);

  const loadPublic = useCallback(async (targetSlug: string) => {
    setLoadingVessel(true);
    setLoadError(null);
    try {
      const data = await fetchPublicVessel(targetSlug);
      setVessel(data);
      setLocalTheme(data.theme);
    } catch (err) {
      setVessel(null);
      setLoadError(
        err instanceof Error ? err.message : 'Unable to load this vessel. Please check your connection.'
      );
    } finally {
      setLoadingVessel(false);
    }
  }, []);

  useEffect(() => {
    void loadPublic(slug);
  }, [slug, loadPublic]);

  useEffect(() => {
    document.body.dataset.theme = localTheme;
  }, [localTheme]);

  useEffect(() => {
    const id = window.setInterval(() => setCountdown(getCountdownString()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      if (activeAudioRef.current) {
        activeAudioRef.current.pause();
        activeAudioRef.current = null;
      }
    };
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
    (giftId: string, audioUrl: string, e: React.MouseEvent) => {
      e.stopPropagation();
      if (activeAudioId === giftId) {
        stopAllAudio();
        return;
      }
      stopAllAudio();
      setActiveAudioId(giftId);
      setAudioProgressPct(0);

      const audio = new Audio(audioUrl);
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

  const refreshOwnerDashboard = useCallback(
    async (targetSlug: string, token: string) => {
      setOwnerLoading(true);
      try {
        const dash = await fetchOwnerGifts(targetSlug, token);
        setOwnerData(dash);
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setOwnerToken(null);
          setOwnerData(null);
          setIsDashboardOpen(false);
          showToast('Session expired—please sign in again.', '🔒');
        } else {
          showToast(err instanceof Error ? err.message : 'Failed to load gifts.', '⚠️');
        }
      } finally {
        setOwnerLoading(false);
      }
    },
    [showToast]
  );

  const handleOpenOwnerArea = () => {
    if (ownerToken) {
      setIsDashboardOpen(true);
      void refreshOwnerDashboard(slug, ownerToken);
    } else {
      setIsAccessModalOpen(true);
    }
  };

  const handleLoginOwner = async (password: string) => {
    const res = await loginOwner(slug, password);
    setOwnerToken(res.ownerToken);
    setIsAccessModalOpen(false);
    setIsDashboardOpen(true);
    showToast('Signed in to your private Owner Dashboard', '🔓');
    await refreshOwnerDashboard(slug, res.ownerToken);
  };

  const handleClaimOwner = async (password: string) => {
    const res = await claimOwnerPassword(slug, password);
    setOwnerToken(res.ownerToken);
    setVessel((prev) => (prev ? { ...prev, isClaimed: true } : prev));
    setIsAccessModalOpen(false);
    setIsDashboardOpen(true);
    showToast('Owner password saved!', '🔑');
    await refreshOwnerDashboard(slug, res.ownerToken);
  };

  const handleSignOut = async () => {
    const tokenToRevoke = ownerToken;
    stopAllAudio();
    setOwnerToken(null);
    setOwnerData(null);
    setSelectedOwnerGift(null);
    setIsDashboardOpen(false);
    if (tokenToRevoke) {
      await logoutOwner(slug, tokenToRevoke).catch(() => {});
    }
    showToast('Signed out safely', '🔒');
  };

  const handleCreateVessel = async (input: {
    ownerName: string;
    theme: WaterTheme;
    ownerPassword: string;
  }) => {
    const created = await createVessel(input);
    stopAllAudio();
    setSelectedPublicGift(null);
    setSelectedOwnerGift(null);
    setIsDashboardOpen(false);
    setFilter('all');

    setSlug(created.slug);
    setVessel({
      slug: created.slug,
      ownerName: created.ownerName,
      theme: created.theme,
      createdAt: created.createdAt,
      giftCount: 0,
      isClaimed: true,
      usesEnvPasscode: false,
      gifts: [],
    });
    setLocalTheme(created.theme);
    setOwnerToken(created.ownerToken);
    setOwnerData({
      slug: created.slug,
      ownerName: created.ownerName,
      theme: created.theme,
      stats: { totalCount: 0, sealedCount: 0, unopenedCount: 0, openableCount: 0 },
      gifts: [],
    });

    if (typeof window !== 'undefined' && window.history?.replaceState) {
      const url = new URL(window.location.href);
      url.searchParams.set('v', created.slug);
      url.searchParams.delete('key');
      window.history.replaceState({}, '', url.toString());
    }

    triggerSplash();
    showToast('Your blank vessel is live!', '✨');
    return { slug: created.slug, ownerName: created.ownerName };
  };

  const handleSubmitDraft = (draft: PendingGiftDraft) => {
    setSubmitError(null);
    setPendingDraft(draft);
  };

  const handleFinalizeGift = async (isSealed: boolean) => {
    if (!pendingDraft || isSubmittingGift) return;
    setIsSubmittingGift(true);
    setSubmitError(null);
    try {
      const res = await submitGift(slug, pendingDraft, isSealed);
      setVessel((prev) => {
        if (!prev) return prev;
        const exists = prev.gifts.some((g) => g.id === res.gift.id);
        return {
          ...prev,
          giftCount: res.giftCount,
          gifts: exists ? prev.gifts : [res.gift, ...prev.gifts],
        };
      });
      setPendingDraft(null);
      setIsComposerOpen(false);
      setComposerResetSignal((n) => n + 1);
      setConfirmedGift(res.gift);
      triggerSplash();
      if (ownerToken && isDashboardOpen) {
        void refreshOwnerDashboard(slug, ownerToken);
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : 'Network error—please check your connection and retry.'
      );
    } finally {
      setIsSubmittingGift(false);
    }
  };

  const handleOpenOwnerGift = async (gift: OwnerGift) => {
    if (gift.isLockedUntilNewYear) {
      setSelectedOwnerGift(gift);
      return;
    }
    if (!ownerToken) return;
    try {
      const res = await openOwnerGift(slug, gift.id, ownerToken);
      setSelectedOwnerGift(res.gift);
      setOwnerData((prev) => {
        if (!prev) return prev;
        const nextGifts = prev.gifts.map((g) => (g.id === res.gift.id ? res.gift : g));
        const sealedCount = nextGifts.filter((g) => g.isLockedUntilNewYear).length;
        const unopenedCount = nextGifts.filter(
          (g) => !g.isLockedUntilNewYear && !g.isOpenedByOwner
        ).length;
        return {
          ...prev,
          gifts: nextGifts,
          stats: {
            totalCount: nextGifts.length,
            sealedCount,
            unopenedCount,
            openableCount: nextGifts.length - sealedCount,
          },
        };
      });
      setVessel((prev) =>
        prev
          ? {
              ...prev,
              gifts: prev.gifts.map((g) =>
                g.id === res.gift.id ? { ...g, isOpenedByOwner: true } : g
              ),
            }
          : prev
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open gift.', '⚠️');
    }
  };

  const handleDeleteOwnerGift = async (giftId: string) => {
    if (!ownerToken) return;
    try {
      const res = await deleteOwnerGift(slug, giftId, ownerToken);
      if (activeAudioId === giftId) stopAllAudio();
      setVessel((prev) =>
        prev
          ? {
              ...prev,
              giftCount: res.giftCount,
              gifts: prev.gifts.filter((g) => g.id !== giftId),
            }
          : prev
      );
      setOwnerData((prev) => {
        if (!prev) return prev;
        const nextGifts = prev.gifts.filter((g) => g.id !== giftId);
        const sealedCount = nextGifts.filter((g) => g.isLockedUntilNewYear).length;
        const unopenedCount = nextGifts.filter(
          (g) => !g.isLockedUntilNewYear && !g.isOpenedByOwner
        ).length;
        return {
          ...prev,
          gifts: nextGifts,
          stats: {
            totalCount: nextGifts.length,
            sealedCount,
            unopenedCount,
            openableCount: nextGifts.length - sealedCount,
          },
        };
      });
      showToast('Gift deleted', '🗑️');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete gift.', '⚠️');
    }
  };

  const handleChangeOwnerTheme = async (theme: WaterTheme) => {
    setLocalTheme(theme);
    triggerSplash();
    if (!ownerToken) return;
    try {
      await updateOwnerTheme(slug, theme, ownerToken);
      setVessel((prev) => (prev ? { ...prev, theme } : prev));
      setOwnerData((prev) => (prev ? { ...prev, theme } : prev));
      showToast('Saved vessel theme', '🎨');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save theme.', '⚠️');
    }
  };

  const handleExportJson = async () => {
    if (!ownerToken) return;
    try {
      const blob = await exportOwnerGiftsJson(slug, ownerToken);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug}-gifts.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast('Exported gifts as JSON', '📥');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Export failed.', '⚠️');
    }
  };

  const handleExportCsv = () => {
    if (!ownerData) return;
    const header = ['Sender', 'Date', 'Status', 'Wrap Style', 'Message', 'Has Photos', 'Has Voice'];
    const rows = ownerData.gifts.map((g) => [
      escapeCsvCell(g.senderName),
      escapeCsvCell(g.date),
      escapeCsvCell(
        g.isLockedUntilNewYear ? 'Sealed until Jan 1, 2027' : g.isOpenedByOwner ? 'Opened' : 'Unopened'
      ),
      escapeCsvCell(g.wrapStyle),
      escapeCsvCell(g.isLockedUntilNewYear ? '[Sealed until Jan 1, 2027]' : g.message || ''),
      escapeCsvCell(g.hasPhotos ? 'Yes' : 'No'),
      escapeCsvCell(g.hasVoice ? 'Yes' : 'No'),
    ]);
    const csv = [header.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}-gifts.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Exported gifts as CSV', '📥');
  };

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

  const ownerDisplayName = vessel?.ownerName || 'Anshin';
  const cleanPossessive = formatPossessive(ownerDisplayName);
  const filteredGifts = (vessel?.gifts || []).filter((g) => {
    if (filter === 'open') return !g.isSealed;
    if (filter === 'sealed') return g.isSealed;
    return true;
  });

  return (
    <>
      {/* Full-screen Dynamic Water Physics Canvas */}
      <WaterCanvas
        theme={localTheme}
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
              <button
                type="button"
                onClick={handleOpenOwnerArea}
                className={`rounded-full px-3 py-1 font-medium border transition cursor-pointer flex items-center gap-1.5 ${
                  ownerToken
                    ? 'bg-amber-100 text-amber-950 border-amber-300 hover:bg-amber-200/70'
                    : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'
                }`}
              >
                <svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="11" width="18" height="11" rx="2" />
                  <path d={ownerToken ? 'M7 11V7a5 5 0 019.9-1' : 'M7 11V7a5 5 0 0110 0v4'} />
                </svg>
                <span>{ownerToken ? 'Owner Dashboard' : 'Owner Sign In'}</span>
              </button>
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
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z" />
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

        {/* Loading / Error State */}
        {loadingVessel ? (
          <main className="flex-1 flex items-center justify-center px-6 py-24">
            <div className="glass-card rounded-[28px] px-8 py-10 text-center">
              <p className="font-serif italic text-2xl text-stone-800">Preparing vessel...</p>
            </div>
          </main>
        ) : loadError || !vessel ? (
          <main className="flex-1 flex items-center justify-center px-6 py-24">
            <div className="glass-card rounded-[32px] max-w-md w-full px-7 py-12 text-center space-y-4">
              <h1 className="font-serif text-3xl text-stone-900">Vessel Unavailable</h1>
              <p className="text-sm text-stone-600">{loadError || 'We could not find this vessel link.'}</p>
              <div className="flex items-center justify-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => void loadPublic(slug)}
                  className="rounded-full bg-stone-900 text-white px-5 py-2.5 text-xs font-medium cursor-pointer"
                >
                  Retry
                </button>
                <button
                  type="button"
                  onClick={() => setVesselModalMode('create')}
                  className="rounded-full bg-white border border-stone-200 text-stone-800 px-5 py-2.5 text-xs font-medium cursor-pointer"
                >
                  Create Your Own
                </button>
              </div>
            </div>
          </main>
        ) : (
          <>
            {/* Hero Section */}
            <section className="w-full max-w-4xl mx-auto px-5 sm:px-8 pt-10 sm:pt-14 pb-8 text-center">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/80 backdrop-blur-md border border-stone-200/80 px-4 py-1.5 text-xs font-medium text-stone-700 shadow-sm mb-6">
                <span className="h-2 w-2 rounded-full bg-sky-500" />
                <span>
                  Private 2027 Time Capsule • Only {ownerDisplayName} can unwrap gifts
                </span>
              </div>

              <h1 className="font-serif text-5xl sm:text-7xl leading-[1.03] tracking-tight text-stone-900 mb-4">
                {cleanPossessive} <span className="italic font-normal text-stone-700">2027 Vessel</span>
              </h1>

              <p className="max-w-xl mx-auto text-base sm:text-lg text-stone-600 font-light leading-relaxed mb-9">
                Wrap a private New Year message, polaroid photos, or a voice note and drop it into the water. No sign-up needed—other visitors only see your wrapped gift, never what&apos;s inside.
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
                  <span>Leave a Gift</span>
                </button>

                <button
                  type="button"
                  onClick={() => setVesselModalMode('create')}
                  className="rounded-full bg-white/85 hover:bg-white border border-stone-200/90 px-6 py-3.5 text-sm font-medium text-stone-800 shadow-sm transition cursor-pointer"
                >
                  Create Your Own
                </button>

                <div className="rounded-full bg-white/75 backdrop-blur-md border border-stone-200/80 px-5 py-3.5 text-sm text-stone-700 font-medium shadow-sm">
                  <span>{vessel.giftCount}</span>{' '}
                  <span>{vessel.giftCount === 1 ? 'Gift Inside' : 'Gifts Inside'}</span>
                </div>
              </div>

              {/* Subtle Water Tint Switcher */}
              <div className="mt-8 flex items-center justify-center gap-2.5">
                <span className="text-[11px] uppercase tracking-widest text-stone-500 font-medium">
                  Water:
                </span>
                <div className="inline-flex items-center gap-2 bg-white/65 backdrop-blur-md rounded-full px-3 py-1.5 border border-stone-200/70">
                  {WATER_THEMES.map((t) => {
                    const active = localTheme === t.key;
                    return (
                      <button
                        key={`header-${t.key}`}
                        type="button"
                        onClick={() => {
                          setLocalTheme(t.key);
                          triggerSplash();
                        }}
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

            {/* Interactive Digital Gifts Grid */}
            <main className="w-full max-w-6xl mx-auto px-5 sm:px-8 pt-6 pb-32 flex-1">
              {vessel.gifts.length > 0 && (
                <div className="flex items-center justify-center gap-2 mb-8 flex-wrap">
                  {(
                    [
                      { id: 'all', label: 'All Gifts' },
                      { id: 'open', label: `For ${ownerDisplayName}` },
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

              {vessel.gifts.length === 0 ? (
                <div className="grid grid-cols-1 gap-6">
                  <div className="glass-card rounded-[32px] py-16 px-6 text-center max-w-xl mx-auto w-full">
                    <div className="h-12 w-12 rounded-2xl bg-stone-900/5 text-stone-500 flex items-center justify-center mx-auto mb-4">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 2.69l5.66 5.66a8 8 0 11-11.31 0z" />
                      </svg>
                    </div>
                    <h3 className="font-serif italic text-3xl text-stone-800 mb-2">Still waters.</h3>
                    <p className="text-sm text-stone-500 max-w-sm mx-auto mb-6">
                      This vessel is fresh and empty. Be the first to wrap a private New Year gift for {ownerDisplayName}.
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setIsComposerOpen(true)}
                        className="rounded-full bg-stone-900 text-white px-6 py-2.5 text-xs font-medium hover:bg-stone-800 transition cursor-pointer"
                      >
                        Leave First Gift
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
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
                  {filteredGifts.length === 0 ? (
                    <div className="col-span-full glass-card rounded-[28px] py-14 text-center text-sm text-stone-500">
                      No gifts match this filter.
                    </div>
                  ) : (
                    filteredGifts.map((gift, idx) => (
                      <WishCard
                        key={gift.id}
                        gift={gift}
                        index={idx}
                        ownerName={ownerDisplayName}
                        countdown={countdown}
                        onSelect={setSelectedPublicGift}
                      />
                    ))
                  )}
                </div>
              )}
            </main>
          </>
        )}

        {/* Minimal Footer inside the Deep Water */}
        <footer className="w-full max-w-6xl mx-auto px-5 sm:px-8 pb-12 pt-6">
          <div className="footer-glass rounded-3xl p-6 sm:p-8 flex flex-col sm:flex-row items-center justify-between gap-5 text-white">
            <div className="text-center sm:text-left">
              <p className="font-serif italic text-2xl leading-none mb-1.5">2027 New Year Vessel</p>
              <p className="text-xs text-white/75">
                Tap anywhere for ripples • Scroll to fill • Zero sign-up for friends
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
                  const active = localTheme === t.key;
                  return (
                    <button
                      key={`footer-${t.key}`}
                      type="button"
                      onClick={() => {
                        setLocalTheme(t.key);
                        triggerSplash();
                      }}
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

      {/* Floating Leave a Gift Button */}
      {vessel && (
        <button
          type="button"
          onClick={() => setIsComposerOpen(true)}
          className="fixed bottom-6 right-5 sm:bottom-8 sm:right-8 z-30 rounded-full bg-stone-900 hover:bg-stone-800 text-stone-50 px-5 py-3.5 shadow-2xl shadow-black/30 flex items-center gap-2 text-sm font-medium transition transform hover:scale-105 active:scale-95 cursor-pointer"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
          </svg>
          <span>Leave a Gift</span>
        </button>
      )}

      {/* Toast Notification */}
      <div
        className={`toast-transition fixed top-16 left-1/2 -translate-x-1/2 z-[80] pointer-events-none rounded-full bg-stone-900 text-stone-50 px-5 py-2.5 text-xs sm:text-sm font-medium shadow-xl flex items-center gap-2 whitespace-nowrap ${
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
        isOpen={pendingDraft !== null}
        ownerName={ownerDisplayName}
        isSubmitting={isSubmittingGift}
        errorMessage={submitError}
        onClose={() => {
          if (!isSubmittingGift) setPendingDraft(null);
        }}
        onChoose={(isSealed) => void handleFinalizeGift(isSealed)}
      />

      <ConfirmationModal
        gift={confirmedGift}
        ownerName={ownerDisplayName}
        onClose={() => setConfirmedGift(null)}
        onLeaveAnother={() => {
          setConfirmedGift(null);
          setIsComposerOpen(true);
        }}
        onCreateOwn={() => {
          setConfirmedGift(null);
          setVesselModalMode('create');
        }}
      />

      <DetailModal
        publicGift={selectedPublicGift}
        ownerGift={selectedOwnerGift}
        ownerName={ownerDisplayName}
        countdown={countdown}
        isPlaying={
          selectedOwnerGift !== null && activeAudioId === selectedOwnerGift.id
        }
        progressPct={
          selectedOwnerGift !== null && activeAudioId === selectedOwnerGift.id
            ? audioProgressPct
            : 0
        }
        onClose={() => {
          stopAllAudio();
          setSelectedPublicGift(null);
          setSelectedOwnerGift(null);
        }}
        onOpenCreate={() => setVesselModalMode('create')}
        onToggleVoice={handleToggleVoice}
      />

      <AccessCodeModal
        isOpen={isAccessModalOpen}
        ownerName={ownerDisplayName}
        isClaimed={vessel?.isClaimed ?? true}
        onClose={() => setIsAccessModalOpen(false)}
        onLogin={handleLoginOwner}
        onClaim={handleClaimOwner}
      />

      <OwnerDashboardModal
        isOpen={isDashboardOpen}
        data={ownerData}
        loading={ownerLoading}
        countdown={countdown}
        onClose={() => setIsDashboardOpen(false)}
        onSignOut={() => void handleSignOut()}
        onOpenGift={(gift) => void handleOpenOwnerGift(gift)}
        onDeleteGift={handleDeleteOwnerGift}
        onChangeTheme={handleChangeOwnerTheme}
        onExportJson={handleExportJson}
        onExportCsv={handleExportCsv}
        onShare={() => {
          setIsDashboardOpen(false);
          setVesselModalMode('share');
        }}
      />

      <CreateVesselModal
        mode={vesselModalMode}
        ownerName={ownerDisplayName}
        slug={slug}
        currentTheme={localTheme}
        onClose={() => setVesselModalMode(null)}
        onSwitchMode={setVesselModalMode}
        onCreateVessel={handleCreateVessel}
        onNotify={showToast}
      />
    </>
  );
}
