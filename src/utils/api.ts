import {
  OwnerDashboardData,
  OwnerGift,
  PendingGiftDraft,
  PublicGift,
  PublicVessel,
  WaterTheme,
} from '../types/vessel';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function requestJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const message =
      typeof data === 'object' &&
      data !== null &&
      typeof (data as { error?: unknown }).error === 'string'
        ? (data as { error: string }).error
        : `Request failed (${response.status}). Please try again.`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export function fetchPublicVessel(slug: string): Promise<PublicVessel> {
  return requestJson<PublicVessel>(`/api/vessels/${encodeURIComponent(slug)}`);
}

export function createVessel(input: {
  ownerName: string;
  theme: WaterTheme;
  ownerPassword: string;
}): Promise<PublicVessel & { ownerToken: string }> {
  return requestJson<PublicVessel & { ownerToken: string }>('/api/vessels', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function submitGift(
  slug: string,
  draft: PendingGiftDraft,
  isSealed: boolean
): Promise<{ gift: PublicGift; giftCount: number; duplicate: boolean }> {
  return requestJson<{ gift: PublicGift; giftCount: number; duplicate: boolean }>(
    `/api/vessels/${encodeURIComponent(slug)}/gifts`,
    {
      method: 'POST',
      body: JSON.stringify({
        senderName: draft.senderName,
        mood: draft.mood,
        wrapStyle: draft.wrapStyle,
        message: draft.message,
        images: draft.images,
        audioUrl: draft.audioUrl,
        voiceDuration: draft.voiceDuration,
        isSealed,
        idempotencyKey: draft.idempotencyKey,
        website_url: '',
      }),
    }
  );
}

export function claimOwnerPassword(
  slug: string,
  password: string
): Promise<{ ownerToken: string; slug: string }> {
  return requestJson<{ ownerToken: string; slug: string }>(
    `/api/vessels/${encodeURIComponent(slug)}/auth/claim`,
    {
      method: 'POST',
      body: JSON.stringify({ password }),
    }
  );
}

export function loginOwner(
  slug: string,
  password: string
): Promise<{ ownerToken: string; slug: string }> {
  return requestJson<{ ownerToken: string; slug: string }>(
    `/api/vessels/${encodeURIComponent(slug)}/auth/login`,
    {
      method: 'POST',
      body: JSON.stringify({ password }),
    }
  );
}

export function logoutOwner(slug: string, token: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(`/api/vessels/${encodeURIComponent(slug)}/auth/logout`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function fetchOwnerGifts(slug: string, token: string): Promise<OwnerDashboardData> {
  return requestJson<OwnerDashboardData>(`/api/vessels/${encodeURIComponent(slug)}/owner/gifts`, {
    headers: { Authorization: `Bearer ${token}` },
  });
}

export function openOwnerGift(
  slug: string,
  giftId: string,
  token: string
): Promise<{ gift: OwnerGift }> {
  return requestJson<{ gift: OwnerGift }>(
    `/api/vessels/${encodeURIComponent(slug)}/owner/gifts/${encodeURIComponent(giftId)}/open`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
}

export function deleteOwnerGift(
  slug: string,
  giftId: string,
  token: string
): Promise<{ ok: boolean; giftCount: number }> {
  return requestJson<{ ok: boolean; giftCount: number }>(
    `/api/vessels/${encodeURIComponent(slug)}/owner/gifts/${encodeURIComponent(giftId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }
  );
}

export function updateOwnerTheme(
  slug: string,
  theme: WaterTheme,
  token: string
): Promise<{ ok: boolean; theme: WaterTheme }> {
  return requestJson<{ ok: boolean; theme: WaterTheme }>(
    `/api/vessels/${encodeURIComponent(slug)}/owner/theme`,
    {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
      body: JSON.stringify({ theme }),
    }
  );
}

export async function exportOwnerGiftsJson(slug: string, token: string): Promise<Blob> {
  const response = await fetch(`/api/vessels/${encodeURIComponent(slug)}/owner/export`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!response.ok) {
    throw new ApiError(`Export failed (${response.status}).`, response.status);
  }
  return response.blob();
}
