import { SAMPLE_WISHES, VesselState, WaterTheme } from '../types/vessel';

const STORAGE_KEY_PREFIX = 'vessel2027_state_v1_';

function isValidTheme(value: unknown): value is WaterTheme {
  return value === 'slate' || value === 'teal' || value === 'champagne' || value === 'burgundy';
}

export function readUrlParams(): { slug: string | null; key: string | null } {
  if (typeof window === 'undefined') return { slug: null, key: null };
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('v')?.trim() || null;
  const key = params.get('key')?.trim() || null;
  return { slug, key };
}

export function loadVesselState(initialSlug?: string | null): VesselState {
  const slug = initialSlug || 'anshin-2027';
  const defaultState: VesselState = {
    ownerName: slug === 'anshin-2027' ? 'Anshin' : slug.replace(/-2027$/, '').replace(/^./, (c) => c.toUpperCase()),
    slug,
    secretKey: '9f4k2x',
    theme: 'slate',
    useSampleWishes: true,
    wishes: [...SAMPLE_WISHES],
  };

  if (typeof window === 'undefined') return defaultState;

  try {
    const raw = window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${slug}`);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<VesselState>;
    return {
      ownerName: typeof parsed.ownerName === 'string' && parsed.ownerName.trim() ? parsed.ownerName : defaultState.ownerName,
      slug: typeof parsed.slug === 'string' && parsed.slug.trim() ? parsed.slug : defaultState.slug,
      secretKey: typeof parsed.secretKey === 'string' && parsed.secretKey.trim() ? parsed.secretKey : defaultState.secretKey,
      theme: isValidTheme(parsed.theme) ? parsed.theme : defaultState.theme,
      useSampleWishes: typeof parsed.useSampleWishes === 'boolean' ? parsed.useSampleWishes : defaultState.useSampleWishes,
      wishes: Array.isArray(parsed.wishes) ? parsed.wishes : defaultState.wishes,
    };
  } catch {
    return defaultState;
  }
}

export function saveVesselState(state: VesselState): boolean {
  if (typeof window === 'undefined') return false;
  try {
    window.localStorage.setItem(`${STORAGE_KEY_PREFIX}${state.slug}`, JSON.stringify(state));
    return true;
  } catch {
    // Gracefully handle localStorage quota exceeded when large photos/audio are attached
    return false;
  }
}

const MY_WISHES_PREFIX = 'vessel2027_my_wishes_v1_';

export function loadMyWishIds(slug: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${MY_WISHES_PREFIX}${slug}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
  } catch {
    return [];
  }
}

export function saveMyWishIds(slug: string, ids: string[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${MY_WISHES_PREFIX}${slug}`, JSON.stringify(ids));
  } catch {
    // Ignore quota errors
  }
}
