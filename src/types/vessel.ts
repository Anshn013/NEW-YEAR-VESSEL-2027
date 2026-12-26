export type MoodKey = 'slate' | 'sand' | 'burgundy' | 'teal';

export type WaterTheme = 'slate' | 'teal' | 'champagne' | 'burgundy';

export type WrapStyle = 'ribbon' | 'wax' | 'lantern' | 'origami';

export type GiftFilter = 'all' | 'open' | 'sealed';

export interface WishImage {
  dataUrl: string;
  caption?: string;
}

export interface CompressedImage extends WishImage {
  originalKB: number;
  compressedKB: number;
}

export interface PublicGift {
  id: string;
  senderName: string;
  date: string;
  createdAt: number;
  mood: MoodKey;
  wrapStyle: WrapStyle;
  isSealed: boolean;
  hasPhotos: boolean;
  hasVoice: boolean;
  isOpenedByOwner: boolean;
}

export interface OwnerGift extends PublicGift {
  isLockedUntilNewYear: boolean;
  message: string | null;
  images: WishImage[];
  audioUrl: string | null;
  voiceDuration: string;
}

export interface PublicVessel {
  slug: string;
  ownerName: string;
  theme: WaterTheme;
  createdAt: number;
  giftCount: number;
  isClaimed: boolean;
  usesEnvPasscode: boolean;
  gifts: PublicGift[];
}

export interface OwnerDashboardData {
  slug: string;
  ownerName: string;
  theme: WaterTheme;
  stats: {
    totalCount: number;
    sealedCount: number;
    unopenedCount: number;
    openableCount: number;
  };
  gifts: OwnerGift[];
}

export interface PendingGiftDraft {
  idempotencyKey: string;
  senderName: string;
  mood: MoodKey;
  wrapStyle: WrapStyle;
  message: string;
  images: WishImage[];
  audioUrl: string | null;
  voiceDuration: string;
}

export const MAX_MESSAGE_LEN = 4000;
export const MAX_SENDER_NAME_LEN = 60;

export const MOOD_COLORS: Record<MoodKey, { hex: string; label: string; soft: string }> = {
  slate: { hex: '#385E7D', label: 'Slate Blue', soft: '#E8EFF5' },
  sand: { hex: '#C4A47C', label: 'Warm Sand', soft: '#F7EFE3' },
  burgundy: { hex: '#7A2B3D', label: 'Burgundy', soft: '#F4E5E9' },
  teal: { hex: '#1F6E70', label: 'Teal', soft: '#E4F1F1' },
};

export const WRAP_STYLES: Array<{
  key: WrapStyle;
  label: string;
  desc: string;
}> = [
  { key: 'ribbon', label: 'Ribbon Parcel', desc: 'Tied with silk ribbon' },
  { key: 'wax', label: 'Wax Letter', desc: 'Stamped keepsake envelope' },
  { key: 'lantern', label: 'Floating Orb', desc: 'Luminous glass bauble' },
  { key: 'origami', label: 'Star Note', desc: 'Folded paper charm' },
];

export const WATER_THEMES: Array<{
  key: WaterTheme;
  label: string;
  title: string;
  headerBg: string;
  footerBg: string;
}> = [
  {
    key: 'slate',
    label: 'Slate',
    title: 'Slate Blue',
    headerBg: 'bg-[#385E7D]',
    footerBg: 'bg-[#4F7EA3]',
  },
  {
    key: 'teal',
    label: 'Teal',
    title: 'Midnight Teal',
    headerBg: 'bg-[#1F6E70]',
    footerBg: 'bg-[#2A8A8C]',
  },
  {
    key: 'champagne',
    label: 'Sand',
    title: 'Warm Sand / Champagne',
    headerBg: 'bg-[#9E7C4E]',
    footerBg: 'bg-[#B89563]',
  },
  {
    key: 'burgundy',
    label: 'Burgundy',
    title: 'Burgundy',
    headerBg: 'bg-[#7A2B3D]',
    footerBg: 'bg-[#963B50]',
  },
];

export const UNLOCK_TIMESTAMP = new Date('2027-01-01T00:00:00Z').getTime();

export function getCountdownString(now = Date.now()): string {
  const diff = Math.max(0, UNLOCK_TIMESTAMP - now);
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const mins = Math.floor((diff / (1000 * 60)) % 60);
  const secs = Math.floor((diff / 1000) % 60);
  return `${String(days).padStart(2, '0')}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
}

export function formatPossessive(name: string): string {
  const trimmed = name.trim() || 'Anshin';
  if (trimmed.endsWith('s') || trimmed.endsWith("'s")) {
    return trimmed;
  }
  return `${trimmed}'s`;
}

export function formatHostForDisplay(): string {
  if (typeof window !== 'undefined' && window.location.host) {
    return window.location.host;
  }
  return 'vessel2027.app';
}

export function buildShareBaseUrl(): string {
  if (typeof window !== 'undefined' && window.location.origin) {
    return `${window.location.origin}${window.location.pathname}`;
  }
  return 'https://vessel2027.app/';
}

export function readSlugFromUrl(): string {
  if (typeof window === 'undefined') return 'anshin-2027';
  const params = new URLSearchParams(window.location.search);
  const raw = params.get('v')?.trim().toLowerCase() || '';
  return /^[a-z0-9][a-z0-9-]{1,63}$/.test(raw) ? raw : 'anshin-2027';
}
