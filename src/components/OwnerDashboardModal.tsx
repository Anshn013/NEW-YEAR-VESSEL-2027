import React, { useMemo, useState } from 'react';
import {
  MOOD_COLORS,
  OwnerDashboardData,
  OwnerGift,
  WATER_THEMES,
  WaterTheme,
} from '../types/vessel';
import { GiftArtwork } from './GiftArtwork';

interface OwnerDashboardModalProps {
  isOpen: boolean;
  data: OwnerDashboardData | null;
  loading: boolean;
  countdown: string;
  onClose: () => void;
  onSignOut: () => void;
  onOpenGift: (gift: OwnerGift) => void;
  onDeleteGift: (giftId: string) => Promise<void>;
  onChangeTheme: (theme: WaterTheme) => Promise<void>;
  onExportJson: () => Promise<void>;
  onExportCsv: () => void;
  onShare: () => void;
}

type DashFilter = 'all' | 'unopened' | 'opened' | 'sealed';

export const OwnerDashboardModal: React.FC<OwnerDashboardModalProps> = ({
  isOpen,
  data,
  loading,
  countdown,
  onClose,
  onSignOut,
  onOpenGift,
  onDeleteGift,
  onChangeTheme,
  onExportJson,
  onExportCsv,
  onShare,
}) => {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<DashFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredGifts = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.gifts.filter((g) => {
      if (filter === 'unopened' && (g.isLockedUntilNewYear || g.isOpenedByOwner)) return false;
      if (filter === 'opened' && (g.isLockedUntilNewYear || !g.isOpenedByOwner)) return false;
      if (filter === 'sealed' && !g.isLockedUntilNewYear) return false;
      if (!q) return true;
      return (
        g.senderName.toLowerCase().includes(q) ||
        (g.message && g.message.toLowerCase().includes(q))
      );
    });
  }, [data, search, filter]);

  if (!isOpen) return null;

  const handleConfirmDelete = async (giftId: string) => {
    setDeletingId(giftId);
    try {
      await onDeleteGift(giftId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto no-scrollbar rounded-[32px] bg-[#FAF7F2] border border-white shadow-2xl p-5 sm:p-8 relative">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4 mb-6 pr-10">
          <div>
            <span className="text-[11px] uppercase tracking-[0.2em] text-amber-800 font-semibold">
              Private Owner Dashboard
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl text-stone-900 mt-1">
              {data ? `${data.ownerName}'s Gifts` : 'Loading Gifts...'}
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={onShare}
              className="rounded-full bg-white hover:bg-stone-100 border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-800 transition cursor-pointer"
            >
              Share Link
            </button>
            <button
              type="button"
              onClick={() => void onExportJson()}
              className="rounded-full bg-white hover:bg-stone-100 border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-800 transition cursor-pointer"
            >
              Export JSON
            </button>
            <button
              type="button"
              onClick={onExportCsv}
              className="rounded-full bg-white hover:bg-stone-100 border border-stone-200 px-3.5 py-2 text-xs font-medium text-stone-800 transition cursor-pointer"
            >
              Export CSV
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="rounded-full bg-stone-900 hover:bg-stone-800 text-white px-3.5 py-2 text-xs font-medium transition cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 h-9 w-9 rounded-full bg-stone-200/80 hover:bg-stone-300/80 flex items-center justify-center text-stone-700 transition cursor-pointer"
          aria-label="Close dashboard"
        >
          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>

        {loading || !data ? (
          <div className="py-16 text-center text-sm text-stone-500">Loading your private gifts...</div>
        ) : (
          <div className="space-y-6">
            {/* Summary KPIs */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white border border-stone-200/80 p-4 text-center">
                <p className="font-serif text-3xl text-stone-900">{data.stats.totalCount}</p>
                <p className="text-[11px] uppercase tracking-wider text-stone-500 mt-0.5">Total Gifts</p>
              </div>
              <div className="rounded-2xl bg-white border border-stone-200/80 p-4 text-center">
                <p className="font-serif text-3xl text-emerald-700">{data.stats.unopenedCount}</p>
                <p className="text-[11px] uppercase tracking-wider text-stone-500 mt-0.5">Unopened</p>
              </div>
              <div className="rounded-2xl bg-white border border-stone-200/80 p-4 text-center">
                <p className="font-serif text-3xl text-amber-800">{data.stats.sealedCount}</p>
                <p className="text-[11px] uppercase tracking-wider text-stone-500 mt-0.5">Sealed 2027</p>
              </div>
            </div>

            {/* Search, Filters & Saved Vessel Theme */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search by sender or message..."
                className="flex-1 rounded-full bg-white border border-stone-200 px-4 py-2 text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-stone-800/15"
              />

              <div className="flex items-center gap-1.5 flex-wrap">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'unopened', label: 'Unopened' },
                    { id: 'opened', label: 'Opened' },
                    { id: 'sealed', label: 'Sealed' },
                  ] as const
                ).map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setFilter(pill.id)}
                    className={`rounded-full px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                      filter === pill.id
                        ? 'bg-stone-900 text-white'
                        : 'bg-white text-stone-700 border border-stone-200 hover:bg-stone-50'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Default Theme Selector */}
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-white/75 border border-stone-200/80 px-4 py-2.5">
              <span className="text-xs font-medium text-stone-600">Saved vessel water theme:</span>
              <div className="flex items-center gap-2">
                {WATER_THEMES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    title={t.title}
                    onClick={() => void onChangeTheme(t.key)}
                    className={`h-5 w-5 rounded-full ${t.headerBg} transition cursor-pointer ${
                      data.theme === t.key
                        ? 'ring-2 ring-stone-900 ring-offset-1'
                        : 'opacity-65 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Gifts List */}
            {filteredGifts.length === 0 ? (
              <div className="rounded-3xl bg-white border border-stone-200/80 py-14 px-6 text-center text-sm text-stone-500">
                {data.gifts.length === 0
                  ? 'No gifts yet. Share your vessel link with friends to start collecting wishes!'
                  : 'No gifts match your current search or filter.'}
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredGifts.map((gift) => {
                  const moodHex = (MOOD_COLORS[gift.mood] || MOOD_COLORS.slate).hex;
                  const isConfirming = confirmDeleteId === gift.id;

                  return (
                    <div
                      key={gift.id}
                      className="rounded-[24px] bg-white border border-stone-200/80 p-5 flex flex-col justify-between gap-4 shadow-sm hover:shadow-md transition"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="flex-shrink-0">
                          <GiftArtwork
                            wrapStyle={gift.wrapStyle}
                            mood={gift.mood}
                            isSealed={gift.isLockedUntilNewYear}
                            isOpened={gift.isOpenedByOwner}
                            size="sm"
                          />
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span
                                className="h-2 w-2 rounded-full flex-shrink-0"
                                style={{ backgroundColor: moodHex }}
                              />
                              <p className="text-sm font-semibold text-stone-900 truncate">
                                {gift.senderName}
                              </p>
                            </div>
                            <span className="text-[11px] text-stone-400 flex-shrink-0">{gift.date}</span>
                          </div>

                          <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                            {gift.isLockedUntilNewYear ? (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-100 text-amber-900">
                                Sealed • {countdown}
                              </span>
                            ) : gift.isOpenedByOwner ? (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                                Opened
                              </span>
                            ) : (
                              <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                                New • Unwrapped?
                              </span>
                            )}
                            {gift.hasPhotos && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                                Photo
                              </span>
                            )}
                            {gift.hasVoice && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-stone-100 text-stone-600">
                                Voice
                              </span>
                            )}
                          </div>

                          {!gift.isLockedUntilNewYear && gift.isOpenedByOwner && gift.message && (
                            <p className="text-xs text-stone-600 mt-2 line-clamp-2 leading-relaxed">
                              {gift.message}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-stone-100">
                        <button
                          type="button"
                          onClick={() => onOpenGift(gift)}
                          className="rounded-full bg-stone-900 hover:bg-stone-800 text-white px-4 py-1.5 text-xs font-medium transition cursor-pointer"
                        >
                          {gift.isLockedUntilNewYear
                            ? 'View Countdown'
                            : gift.isOpenedByOwner
                              ? 'Read Again'
                              : 'Unwrap Gift'}
                        </button>

                        {isConfirming ? (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === gift.id}
                              onClick={() => void handleConfirmDelete(gift.id)}
                              className="rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white px-3 py-1 text-[11px] font-medium transition cursor-pointer"
                            >
                              {deletingId === gift.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-full bg-stone-100 hover:bg-stone-200 text-stone-700 px-2.5 py-1 text-[11px] font-medium transition cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(gift.id)}
                            className="rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 px-3 py-1 text-[11px] font-medium transition cursor-pointer"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
