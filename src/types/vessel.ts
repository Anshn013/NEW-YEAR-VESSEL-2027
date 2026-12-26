export type MoodKey = 'slate' | 'sand' | 'burgundy' | 'teal';

export type WaterTheme = 'slate' | 'teal' | 'champagne' | 'burgundy';

export type WishFilter = 'all' | 'open' | 'sealed';

export interface WishImage {
  dataUrl: string;
  caption?: string;
}

export interface CompressedImage extends WishImage {
  originalKB: number;
  compressedKB: number;
}

export interface Wish {
  id: string;
  name: string;
  date: string;
  mood: MoodKey;
  isSealed: boolean;
  message: string;
  images: WishImage[];
  audioUrl: string | null;
  hasMockVoice: boolean;
  voiceDuration: string;
}

export type PendingWish = Omit<Wish, 'isSealed'>;

export interface VesselState {
  ownerName: string;
  slug: string;
  secretKey: string;
  theme: WaterTheme;
  useSampleWishes: boolean;
  wishes: Wish[];
}

export const MOOD_COLORS: Record<MoodKey, { hex: string; label: string }> = {
  slate: { hex: '#385E7D', label: 'Slate Blue' },
  sand: { hex: '#C4A47C', label: 'Warm Sand' },
  burgundy: { hex: '#7A2B3D', label: 'Burgundy' },
  teal: { hex: '#1F6E70', label: 'Teal' },
};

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

export const SAMPLE_WISHES: Wish[] = [
  {
    id: 'sw1',
    name: 'Elena',
    date: 'Dec 26, 2026',
    mood: 'sand',
    isSealed: false,
    message:
      'May 2027 bring you slow mornings, unexpected laughter, and the courage to chase every quiet dream you kept in your notes app this year. Whenever things get noisy, come back and read how much everyone is rooting for you.',
    images: [
      {
        dataUrl:
          'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
        caption: 'Calm waters ahead',
      },
    ],
    audioUrl: null,
    hasMockVoice: false,
    voiceDuration: '0:00',
  },
  {
    id: 'sw2',
    name: 'Rohan',
    date: 'Dec 26, 2026',
    mood: 'slate',
    isSealed: true,
    message: 'Sealed until New Year midnight!',
    images: [],
    audioUrl: null,
    hasMockVoice: true,
    voiceDuration: '0:18',
  },
  {
    id: 'sw3',
    name: 'Meera & Dev',
    date: 'Dec 25, 2026',
    mood: 'burgundy',
    isSealed: false,
    message:
      'Here is to more late-night chai, terrible karaoke, and spontaneous road trips in the new year. Happy 2027!',
    images: [
      {
        dataUrl:
          'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=900&q=80',
        caption: 'To 2027 nights',
      },
      {
        dataUrl:
          'https://images.unsplash.com/photo-1467810563316-b5476525c0f9?auto=format&fit=crop&w=900&q=80',
        caption: 'Midnight spark',
      },
    ],
    audioUrl: null,
    hasMockVoice: false,
    voiceDuration: '0:00',
  },
  {
    id: 'sw4',
    name: 'Anonymous',
    date: 'Dec 24, 2026',
    mood: 'teal',
    isSealed: true,
    message: 'Sealed until New Year midnight!',
    images: [],
    audioUrl: null,
    hasMockVoice: false,
    voiceDuration: '0:00',
  },
];

export const UNLOCK_TIMESTAMP = new Date('2027-01-01T00:00:00').getTime();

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

export function slugifyOwner(name: string): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]/g, '') || 'vessel';
  return `${base}-2027`;
}

export function generateSecretKey(): string {
  return Math.random().toString(36).slice(2, 8);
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
