import { VesselState, WaterTheme, Wish } from '../types/vessel';

const STORAGE_KEY_PREFIX = 'vessel2027_state_v2_';
const LEGACY_PREFIX = 'vessel2027_state_v1_';
const MY_WISHES_PREFIX = 'vessel2027_my_wishes_v1_';
const LEGACY_SAMPLE_IDS = new Set(['sw1', 'sw2', 'sw3', 'sw4']);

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

export function createBlankVessel(
  ownerName: string,
  slug: string,
  accessCode: string,
  theme: WaterTheme
): VesselState {
  return {
    ownerName: ownerName.trim() || 'Anshin',
    slug,
    accessCode: accessCode.trim() || '9F4K2X',
    theme,
    wishes: [],
  };
}

function sanitizeWishes(value: unknown): Wish[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (w): w is Wish =>
      Boolean(w) &&
      typeof w === 'object' &&
      typeof (w as Wish).id === 'string' &&
      !LEGACY_SAMPLE_IDS.has((w as Wish).id)
  );
}

export function loadVesselState(initialSlug?: string | null): VesselState {
  const slug = initialSlug || 'anshin-2027';
  const defaultOwner =
    slug === 'anshin-2027'
      ? 'Anshin'
      : slug
          .replace(/-2027$/, '')
          .replace(/^./, (c) => c.toUpperCase());

  const defaultState = createBlankVessel(defaultOwner, slug, '9F4K2X', 'slate');

  if (typeof window === 'undefined') return defaultState;

  try {
    const raw =
      window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${slug}`) ||
      window.localStorage.getItem(`${LEGACY_PREFIX}${slug}`);
    if (!raw) return defaultState;
    const parsed = JSON.parse(raw) as Partial<VesselState> & { secretKey?: string };
    const code =
      typeof parsed.accessCode === 'string' && parsed.accessCode.trim()
        ? parsed.accessCode.trim()
        : typeof parsed.secretKey === 'string' && parsed.secretKey.trim()
          ? parsed.secretKey.trim()
          : defaultState.accessCode;

    return {
      ownerName:
        typeof parsed.ownerName === 'string' && parsed.ownerName.trim()
          ? parsed.ownerName.trim()
          : defaultState.ownerName,
      slug: typeof parsed.slug === 'string' && parsed.slug.trim() ? parsed.slug.trim() : slug,
      accessCode: code,
      theme: isValidTheme(parsed.theme) ? parsed.theme : defaultState.theme,
      wishes: sanitizeWishes(parsed.wishes),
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
    return false;
  }
}

export function loadMyWishIds(slug: string): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${MY_WISHES_PREFIX}${slug}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((id): id is string => typeof id === 'string' && !LEGACY_SAMPLE_IDS.has(id))
      : [];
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

export function vesselExists(slug: string): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.localStorage.getItem(`${STORAGE_KEY_PREFIX}${slug}`));
}
