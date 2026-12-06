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
import { DEMO_EXCHANGE_RATE, DEMO_GAMES, getDemoPriceHistory } from './demoCatalog';

const STORAGE_KEYS = {
  USER: 'switchprice_stage1_demo_user',
  WISHLIST: 'switchprice_stage1_demo_wishlist',
  ALERTS: 'switchprice_stage1_demo_alerts',
  NOTIFICATIONS: 'switchprice_stage1_demo_notifications',
};

const DEFAULT_PREFERENCES: NotificationPreferences = {
  inAppEnabled: true,
  emailEnabled: true,
  priceDropAlerts: true,
  targetPriceAlerts: true,
  newDiscountAlerts: true,
  preferredDisplayCurrency: 'PHP',
  defaultRegion: 'PH',
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

function getEffectivePriceInPhp(game: GameSummary): number {
  const prices: number[] = [];
  if (game.ph?.currentPrice !== null && game.ph?.currentPrice !== undefined) {
    prices.push(game.ph.currentPrice);
  }
  if (game.comparison.usConvertedToPhp !== null) {
    prices.push(game.comparison.usConvertedToPhp);
  }
  return prices.length > 0 ? Math.min(...prices) : Number.POSITIVE_INFINITY;
}

function getBestDiscount(game: GameSummary): number {
  return Math.max(game.us?.discountPercentage ?? 0, game.ph?.discountPercentage ?? 0);
}

/**
 * Stage 1 Frontend API Service.
 * In Stage 2, these methods call the live Express REST API (`/api/...`).
 * During Stage 1, they operate against the explicitly labeled DEMO DATA dataset
 * with client-side persistence so every interactive workflow is testable end-to-end.
 */
export const trackerApi = {
  async getExchangeRate(): Promise<ExchangeRateInfo> {
    return DEMO_EXCHANGE_RATE;
  },

  async getGames(params: GameFilterParams = {}): Promise<PaginatedResponse<GameSummary>> {
    const {
      q = '',
      region = 'ALL',
      discountedOnly = false,
      freeOnly = false,
      maxPrice,
      maxPriceCurrency = 'PHP',
      minDiscount,
      genre,
      cheapestRegion = 'ALL',
      availableInBoth = false,
      atHistoricalLow = false,
      sort = 'discount_desc',
      page = 1,
      pageSize = 12,
    } = params;

    let list = [...DEMO_GAMES];

    const query = q.trim().toLowerCase();
    if (query) {
      list = list.filter(
        (g) =>
          g.title.toLowerCase().includes(query) ||
          g.publisher.toLowerCase().includes(query) ||
          g.genres.some((genreName) => genreName.toLowerCase().includes(query)),
      );
    }

    if (region === 'US') {
      list = list.filter((g) => g.comparison.usAvailable);
    } else if (region === 'PH') {
      list = list.filter((g) => g.comparison.phAvailable);
    }

    if (discountedOnly) {
      list = list.filter((g) => getBestDiscount(g) > 0);
    }

    if (freeOnly) {
      list = list.filter(
        (g) => g.us?.currentPrice === 0 || g.ph?.currentPrice === 0,
      );
    }

    if (typeof maxPrice === 'number' && !Number.isNaN(maxPrice) && maxPrice >= 0) {
      list = list.filter((g) => {
        if (maxPriceCurrency === 'USD') {
          const usP = g.us?.currentPrice ?? Number.POSITIVE_INFINITY;
          const phAsUsd = g.comparison.phConvertedToUsd ?? Number.POSITIVE_INFINITY;
          return Math.min(usP, phAsUsd) <= maxPrice;
        }
        return getEffectivePriceInPhp(g) <= maxPrice;
      });
    }

    if (typeof minDiscount === 'number' && minDiscount > 0) {
      list = list.filter((g) => getBestDiscount(g) >= minDiscount);
    }

    if (genre && genre !== 'ALL') {
      list = list.filter((g) => g.genres.includes(genre));
    }

    if (cheapestRegion !== 'ALL') {
      list = list.filter((g) => g.comparison.cheapestRegion === cheapestRegion);
    }

    if (availableInBoth) {
      list = list.filter((g) => g.comparison.availableInBoth);
    }

    if (atHistoricalLow) {
      list = list.filter((g) => Boolean(g.us?.isAtAllTimeLow || g.ph?.isAtAllTimeLow));
    }

    list.sort((a, b) => {
      switch (sort) {
        case 'price_asc':
          return getEffectivePriceInPhp(a) - getEffectivePriceInPhp(b);
        case 'price_desc':
          return getEffectivePriceInPhp(b) - getEffectivePriceInPhp(a);
        case 'discount_desc':
          return getBestDiscount(b) - getBestDiscount(a);
        case 'recently_updated':
          return new Date(b.lastUpdatedAt).getTime() - new Date(a.lastUpdatedAt).getTime();
        case 'title_asc':
          return a.title.localeCompare(b.title);
        case 'price_diff_desc':
          return (b.comparison.savingsPhp ?? -1) - (a.comparison.savingsPhp ?? -1);
        case 'cheapest_region': {
          const rank = (r: string | null) => (r === 'PH' ? 0 : r === 'US' ? 1 : 2);
          return rank(a.comparison.cheapestRegion) - rank(b.comparison.cheapestRegion);
        }
        default:
          return 0;
      }
    });

    const total = list.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const safePage = Math.min(Math.max(1, page), totalPages);
    const start = (safePage - 1) * pageSize;

    return {
      items: list.slice(start, start + pageSize),
      total,
      page: safePage,
      pageSize,
      totalPages,
      isDemoData: true,
    };
  },

  async getGameById(id: string): Promise<GameSummary | null> {
    return DEMO_GAMES.find((g) => g.id === id || g.slug === id) ?? null;
  },

  async getPriceHistory(
    gameId: string,
    region: RegionCode,
    range: HistoryRange,
  ): Promise<GamePriceHistoryResponse> {
    return getDemoPriceHistory(gameId, region, range);
  },

  // --- Stage 1 Local Interactive User State (replaced by Better Auth + PostgreSQL in Stage 2/5) ---

  async getCurrentUser(): Promise<UserProfile | null> {
    return readStorage<UserProfile | null>(STORAGE_KEYS.USER, null);
  },

  async loginDemo(email: string): Promise<UserProfile> {
    const existing = readStorage<UserProfile | null>(STORAGE_KEYS.USER, null);
    const user: UserProfile =
      existing && existing.email === email
        ? existing
        : {
            id: 'demo-user-1',
            username: email.split('@')[0] || 'player',
            email,
            role: 'USER',
            createdAt: new Date().toISOString(),
            preferences: DEFAULT_PREFERENCES,
          };
    writeStorage(STORAGE_KEYS.USER, user);
    return user;
  },

  async registerDemo(username: string, email: string): Promise<UserProfile> {
    const user: UserProfile = {
      id: 'demo-user-1',
      username: username.trim() || email.split('@')[0] || 'player',
      email: email.trim(),
      role: 'USER',
      createdAt: new Date().toISOString(),
      preferences: DEFAULT_PREFERENCES,
    };
    writeStorage(STORAGE_KEYS.USER, user);
    return user;
  },

  async logoutDemo(): Promise<void> {
    localStorage.removeItem(STORAGE_KEYS.USER);
  },

  async updatePreferences(
    updates: Partial<NotificationPreferences>,
  ): Promise<UserProfile | null> {
    const user = readStorage<UserProfile | null>(STORAGE_KEYS.USER, null);
    if (!user) return null;
    const next: UserProfile = {
      ...user,
      preferences: { ...user.preferences, ...updates },
    };
    writeStorage(STORAGE_KEYS.USER, next);
    return next;
  },

  async getWishlist(): Promise<WishlistItem[]> {
    const ids = readStorage<Array<{ id: string; gameId: string; createdAt: string }>>(
      STORAGE_KEYS.WISHLIST,
      [
        {
          id: 'wish-demo-1',
          gameId: 'demo-zelda-totk',
          createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
        },
        {
          id: 'wish-demo-2',
          gameId: 'demo-hollow-knight',
          createdAt: new Date(Date.now() - 86400000).toISOString(),
        },
      ],
    );
    return ids
      .map((entry) => {
        const game = DEMO_GAMES.find((g) => g.id === entry.gameId);
        return game ? { ...entry, game } : null;
      })
      .filter((x): x is WishlistItem => x !== null);
  },

  async addToWishlist(gameId: string): Promise<WishlistItem[]> {
    const current = await this.getWishlist();
    if (!current.some((w) => w.gameId === gameId)) {
      const next = [
        { id: `wish-${Date.now()}`, gameId, createdAt: new Date().toISOString() },
        ...current.map(({ id, gameId: gid, createdAt }) => ({ id, gameId: gid, createdAt })),
      ];
      writeStorage(STORAGE_KEYS.WISHLIST, next);
    }
    return this.getWishlist();
  },

  async removeFromWishlist(gameId: string): Promise<WishlistItem[]> {
    const current = await this.getWishlist();
    const next = current
      .filter((w) => w.gameId !== gameId)
      .map(({ id, gameId: gid, createdAt }) => ({ id, gameId: gid, createdAt }));
    writeStorage(STORAGE_KEYS.WISHLIST, next);
    return this.getWishlist();
  },

  async getAlerts(): Promise<PriceAlertItem[]> {
    const stored = readStorage<
      Array<{
        id: string;
        gameId: string;
        region: RegionCode;
        targetPrice: number;
        enabled: boolean;
        createdAt: string;
      }>
    >(STORAGE_KEYS.ALERTS, [
      {
        id: 'alert-demo-1',
        gameId: 'demo-zelda-totk',
        region: 'PH',
        targetPrice: 2700,
        enabled: true,
        createdAt: new Date(Date.now() - 86400000 * 3).toISOString(),
      },
      {
        id: 'alert-demo-2',
        gameId: 'demo-mario-wonder',
        region: 'US',
        targetPrice: 44.99,
        enabled: true,
        createdAt: new Date(Date.now() - 86400000 * 2).toISOString(),
      },
    ]);

    return stored
      .map((a) => {
        const game = DEMO_GAMES.find((g) => g.id === a.gameId);
        if (!game) return null;
        const snap = a.region === 'US' ? game.us : game.ph;
        const currentPrice = snap?.currentPrice ?? null;
        return {
          id: a.id,
          gameId: a.gameId,
          gameTitle: game.title,
          gameCoverImage: game.coverImage,
          regionalListingId: snap?.listingId ?? `${a.gameId}-${a.region.toLowerCase()}`,
          region: a.region,
          currency: a.region === 'US' ? 'USD' : 'PHP',
          targetPrice: a.targetPrice,
          currentPrice,
          enabled: a.enabled,
          triggered: currentPrice !== null && currentPrice <= a.targetPrice,
          createdAt: a.createdAt,
        } satisfies PriceAlertItem;
      })
      .filter((x): x is PriceAlertItem => x !== null);
  },

  async createAlert(input: {
    gameId: string;
    region: RegionCode;
    targetPrice: number;
  }): Promise<PriceAlertItem[]> {
    const existing = await this.getAlerts();
    const filtered = existing.filter(
      (a) => !(a.gameId === input.gameId && a.region === input.region),
    );
    const next = [
      {
        id: `alert-${Date.now()}`,
        gameId: input.gameId,
        region: input.region,
        targetPrice: input.targetPrice,
        enabled: true,
        createdAt: new Date().toISOString(),
      },
      ...filtered.map(({ id, gameId, region, targetPrice, enabled, createdAt }) => ({
        id,
        gameId,
        region,
        targetPrice,
        enabled,
        createdAt,
      })),
    ];
    writeStorage(STORAGE_KEYS.ALERTS, next);
    return this.getAlerts();
  },

  async updateAlert(
    id: string,
    updates: { targetPrice?: number; enabled?: boolean },
  ): Promise<PriceAlertItem[]> {
    const existing = await this.getAlerts();
    const next = existing.map((a) => ({
      id: a.id,
      gameId: a.gameId,
      region: a.region,
      targetPrice: a.id === id && updates.targetPrice !== undefined ? updates.targetPrice : a.targetPrice,
      enabled: a.id === id && updates.enabled !== undefined ? updates.enabled : a.enabled,
      createdAt: a.createdAt,
    }));
    writeStorage(STORAGE_KEYS.ALERTS, next);
    return this.getAlerts();
  },

  async deleteAlert(id: string): Promise<PriceAlertItem[]> {
    const existing = await this.getAlerts();
    const next = existing
      .filter((a) => a.id !== id)
      .map(({ id: aid, gameId, region, targetPrice, enabled, createdAt }) => ({
        id: aid,
        gameId,
        region,
        targetPrice,
        enabled,
        createdAt,
      }));
    writeStorage(STORAGE_KEYS.ALERTS, next);
    return this.getAlerts();
  },

  async getNotifications(): Promise<UserNotification[]> {
    return readStorage<UserNotification[]>(STORAGE_KEYS.NOTIFICATIONS, [
      {
        id: 'notif-demo-1',
        type: 'TARGET_PRICE_REACHED',
        title: '[DEMO DATA] Target price reached: Tears of the Kingdom (PH)',
        message:
          'Philippines eShop sample price dropped to ₱2,690 (your target: ₱2,700) — cheaper than US ($49.99 ≈ ₱2,932).',
        gameId: 'demo-zelda-totk',
        isRead: false,
        createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      },
      {
        id: 'notif-demo-2',
        type: 'NEW_DISCOUNT',
        title: '[DEMO DATA] New 65% discount on Hades',
        message:
          'Hades dropped to $8.74 in the US eShop (≈ ₱513), beating the PH sale price of ₱595.',
        gameId: 'demo-hades',
        isRead: false,
        createdAt: new Date(Date.now() - 3600000 * 6).toISOString(),
      },
      {
        id: 'notif-demo-3',
        type: 'PRICE_DROP',
        title: '[DEMO DATA] All-time low matched: Hollow Knight',
        message:
          'Hollow Knight is currently ₱375 on the PH eShop (50% off), matching its sample historical low.',
        gameId: 'demo-hollow-knight',
        isRead: true,
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
    ]);
  },

  async markNotificationRead(id: string): Promise<UserNotification[]> {
    const list = await this.getNotifications();
    const next = list.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    writeStorage(STORAGE_KEYS.NOTIFICATIONS, next);
    return next;
  },

  async markAllNotificationsRead(): Promise<UserNotification[]> {
    const list = await this.getNotifications();
    const next = list.map((n) => ({ ...n, isRead: true }));
    writeStorage(STORAGE_KEYS.NOTIFICATIONS, next);
    return next;
  },
};
