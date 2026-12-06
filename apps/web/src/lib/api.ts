import type {
  ExchangeRateInfo,
  GameFilterParams,
  GamePriceHistoryResponse,
  GameSummary,
  HistoryRange,
  NotificationPreferences,
  PaginatedResponse,
  PriceAlertItem,
  RegionCode,
  UserNotification,
  UserProfile,
  WishlistItem,
} from '@ns-price/shared';

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '');

// SECURITY: Purge any legacy Stage 1 preview keys from browser storage.
// Authentication sessions live strictly in HttpOnly server cookies — never in localStorage/sessionStorage.
const LEGACY_STORAGE_KEYS = [
  'switchprice_stage1_demo_user',
  'switchprice_stage1_demo_wishlist',
  'switchprice_stage1_demo_alerts',
  'switchprice_stage1_demo_notifications',
];

try {
  for (const key of LEGACY_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }
} catch {
  // Ignore storage restrictions
}

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
    // SECURITY: Always include HttpOnly session cookies for same-site / CORS-allowed API requests.
    credentials: 'include',
  });

  if (!res.ok) {
    let message = 'Request failed';
    try {
      const body = (await res.json()) as { error?: string; message?: string };
      message = body.error || body.message || message;
    } catch {
      // ignore non-JSON error bodies
    }
    throw new ApiError(res.status, message);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return (await res.json()) as T;
}

function buildQuery(params: GameFilterParams): string {
  const sp = new URLSearchParams();
  if (params.q) sp.set('q', params.q);
  if (params.region && params.region !== 'ALL') sp.set('region', params.region);
  if (params.discountedOnly) sp.set('discountedOnly', 'true');
  if (params.freeOnly) sp.set('freeOnly', 'true');
  if (typeof params.maxPrice === 'number' && !Number.isNaN(params.maxPrice)) {
    sp.set('maxPrice', String(params.maxPrice));
  }
  if (params.maxPriceCurrency) sp.set('maxPriceCurrency', params.maxPriceCurrency);
  if (typeof params.minDiscount === 'number' && params.minDiscount > 0) {
    sp.set('minDiscount', String(params.minDiscount));
  }
  if (params.genre && params.genre !== 'ALL') sp.set('genre', params.genre);
  if (params.cheapestRegion && params.cheapestRegion !== 'ALL') {
    sp.set('cheapestRegion', params.cheapestRegion);
  }
  if (params.availableInBoth) sp.set('availableInBoth', 'true');
  if (params.atHistoricalLow) sp.set('atHistoricalLow', 'true');
  if (params.sort) sp.set('sort', params.sort);
  if (params.page) sp.set('page', String(params.page));
  if (params.pageSize) sp.set('pageSize', String(params.pageSize));
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

export const trackerApi = {
  async getExchangeRate(): Promise<ExchangeRateInfo> {
    return apiFetch<ExchangeRateInfo>('/exchange-rates');
  },

  async getGames(params: GameFilterParams = {}): Promise<PaginatedResponse<GameSummary>> {
    return apiFetch<PaginatedResponse<GameSummary>>(`/games${buildQuery(params)}`);
  },

  async getGameById(id: string): Promise<GameSummary | null> {
    try {
      return await apiFetch<GameSummary>(`/games/${encodeURIComponent(id)}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) return null;
      throw err;
    }
  },

  async getPriceHistory(
    gameId: string,
    region: RegionCode,
    range: HistoryRange,
  ): Promise<GamePriceHistoryResponse> {
    return apiFetch<GamePriceHistoryResponse>(
      `/history/${encodeURIComponent(gameId)}/${region}?range=${encodeURIComponent(range)}`,
    );
  },

  // --- Better Auth (HttpOnly Cookie Session — Zero Client Token Storage) ---

  async getCurrentUser(): Promise<UserProfile | null> {
    try {
      return await apiFetch<UserProfile>('/me');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        return null;
      }
      throw err;
    }
  },

  async login(email: string, password: string): Promise<UserProfile> {
    await apiFetch('/auth/sign-in/email', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    const profile = await this.getCurrentUser();
    if (!profile) {
      throw new ApiError(401, 'Session could not be established after sign in');
    }
    return profile;
  },

  async register(username: string, email: string, password: string): Promise<UserProfile> {
    await apiFetch('/auth/sign-up/email', {
      method: 'POST',
      body: JSON.stringify({
        name: username.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
      }),
    });
    const profile = await this.getCurrentUser();
    if (!profile) {
      throw new ApiError(401, 'Session could not be established after registration');
    }
    return profile;
  },

  async logout(): Promise<void> {
    await apiFetch('/auth/sign-out', {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  async updatePreferences(
    updates: Partial<NotificationPreferences>,
  ): Promise<UserProfile> {
    return apiFetch<UserProfile>('/settings/preferences', {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  // --- Private User Data (Strictly Server-Authenticated & Owner-Scoped) ---

  async getWishlist(): Promise<WishlistItem[]> {
    try {
      return await apiFetch<WishlistItem[]>('/wishlist');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return [];
      throw err;
    }
  },

  async addToWishlist(gameId: string): Promise<WishlistItem[]> {
    return apiFetch<WishlistItem[]>('/wishlist', {
      method: 'POST',
      body: JSON.stringify({ gameId }),
    });
  },

  async removeFromWishlist(gameId: string): Promise<WishlistItem[]> {
    return apiFetch<WishlistItem[]>(`/wishlist/${encodeURIComponent(gameId)}`, {
      method: 'DELETE',
    });
  },

  async getAlerts(): Promise<PriceAlertItem[]> {
    try {
      return await apiFetch<PriceAlertItem[]>('/alerts');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return [];
      throw err;
    }
  },

  async createAlert(input: {
    gameId: string;
    region: RegionCode;
    targetPrice: number;
  }): Promise<PriceAlertItem[]> {
    return apiFetch<PriceAlertItem[]>('/alerts', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async updateAlert(
    id: string,
    updates: { targetPrice?: number; enabled?: boolean },
  ): Promise<PriceAlertItem[]> {
    return apiFetch<PriceAlertItem[]>(`/alerts/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(updates),
    });
  },

  async deleteAlert(id: string): Promise<PriceAlertItem[]> {
    return apiFetch<PriceAlertItem[]>(`/alerts/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async getNotifications(): Promise<UserNotification[]> {
    try {
      return await apiFetch<UserNotification[]>('/notifications');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return [];
      throw err;
    }
  },

  async markNotificationRead(id: string): Promise<UserNotification[]> {
    return apiFetch<UserNotification[]>(`/notifications/${encodeURIComponent(id)}/read`, {
      method: 'PUT',
    });
  },

  async markAllNotificationsRead(): Promise<UserNotification[]> {
    return apiFetch<UserNotification[]>('/notifications/read-all', {
      method: 'PUT',
    });
  },
};
