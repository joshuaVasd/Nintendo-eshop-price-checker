import type { PrismaClient } from '@prisma/client';
import type {
  CurrencyCode,
  NotificationPreferences,
  PriceAlertItem,
  RegionCode,
  UserNotification,
  UserProfile,
  WishlistItem,
} from '@ns-price/shared';
import { GameService } from './gameService.js';

const DEFAULT_PREFS: NotificationPreferences = {
  inAppEnabled: true,
  emailEnabled: true,
  priceDropAlerts: true,
  targetPriceAlerts: true,
  newDiscountAlerts: true,
  preferredDisplayCurrency: 'PHP',
  defaultRegion: 'PH',
};

/**
 * Strictly owner-scoped user data service.
 * Every read, create, update, and delete scopes to `userId` derived from
 * the verified Better Auth session on the server — never from client input.
 */
export class UserService {
  private readonly gameService: GameService;

  constructor(private readonly db: PrismaClient) {
    this.gameService = new GameService(db);
  }

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    const user = await this.db.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        username: true,
        email: true,
        role: true,
        createdAt: true,
        notificationPreferences: {
          select: {
            inAppEnabled: true,
            emailEnabled: true,
            priceDropAlerts: true,
            targetPriceAlerts: true,
            newDiscountAlerts: true,
            preferredDisplayCurrency: true,
            defaultRegion: true,
          },
        },
      },
    });

    if (!user) return null;

    return {
      id: user.id,
      username: user.username || user.name,
      email: user.email,
      role: user.role === 'ADMIN' ? 'ADMIN' : 'USER',
      createdAt: user.createdAt.toISOString(),
      preferences: user.notificationPreferences
        ? {
            inAppEnabled: user.notificationPreferences.inAppEnabled,
            emailEnabled: user.notificationPreferences.emailEnabled,
            priceDropAlerts: user.notificationPreferences.priceDropAlerts,
            targetPriceAlerts: user.notificationPreferences.targetPriceAlerts,
            newDiscountAlerts: user.notificationPreferences.newDiscountAlerts,
            preferredDisplayCurrency: user.notificationPreferences
              .preferredDisplayCurrency as CurrencyCode,
            defaultRegion: user.notificationPreferences.defaultRegion as RegionCode,
          }
        : DEFAULT_PREFS,
    };
  }

  async updatePreferences(
    userId: string,
    updates: Partial<NotificationPreferences>,
  ): Promise<UserProfile | null> {
    await this.db.notificationPreference.upsert({
      where: { userId },
      create: {
        userId,
        inAppEnabled: updates.inAppEnabled ?? DEFAULT_PREFS.inAppEnabled,
        emailEnabled: updates.emailEnabled ?? DEFAULT_PREFS.emailEnabled,
        priceDropAlerts: updates.priceDropAlerts ?? DEFAULT_PREFS.priceDropAlerts,
        targetPriceAlerts: updates.targetPriceAlerts ?? DEFAULT_PREFS.targetPriceAlerts,
        newDiscountAlerts: updates.newDiscountAlerts ?? DEFAULT_PREFS.newDiscountAlerts,
        preferredDisplayCurrency:
          updates.preferredDisplayCurrency ?? DEFAULT_PREFS.preferredDisplayCurrency,
        defaultRegion: updates.defaultRegion ?? DEFAULT_PREFS.defaultRegion,
      },
      update: {
        ...(updates.inAppEnabled !== undefined ? { inAppEnabled: updates.inAppEnabled } : {}),
        ...(updates.emailEnabled !== undefined ? { emailEnabled: updates.emailEnabled } : {}),
        ...(updates.priceDropAlerts !== undefined
          ? { priceDropAlerts: updates.priceDropAlerts }
          : {}),
        ...(updates.targetPriceAlerts !== undefined
          ? { targetPriceAlerts: updates.targetPriceAlerts }
          : {}),
        ...(updates.newDiscountAlerts !== undefined
          ? { newDiscountAlerts: updates.newDiscountAlerts }
          : {}),
        ...(updates.preferredDisplayCurrency !== undefined
          ? { preferredDisplayCurrency: updates.preferredDisplayCurrency }
          : {}),
        ...(updates.defaultRegion !== undefined ? { defaultRegion: updates.defaultRegion } : {}),
      },
    });

    return this.getUserProfile(userId);
  }

  async getWishlist(userId: string): Promise<WishlistItem[]> {
    const entries = await this.db.wishlist.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: { id: true, gameId: true, createdAt: true },
    });

    const items: WishlistItem[] = [];
    for (const entry of entries) {
      const game = await this.gameService.getGameById(entry.gameId);
      if (game) {
        items.push({
          id: entry.id,
          gameId: entry.gameId,
          game,
          createdAt: entry.createdAt.toISOString(),
        });
      }
    }
    return items;
  }

  async addToWishlist(userId: string, gameId: string): Promise<{ ok: boolean; notFound?: boolean }> {
    const exists = await this.db.game.findUnique({ where: { id: gameId }, select: { id: true } });
    if (!exists) return { ok: false, notFound: true };

    await this.db.wishlist.upsert({
      where: { userId_gameId: { userId, gameId } },
      create: { userId, gameId },
      update: {},
    });
    return { ok: true };
  }

  async removeFromWishlist(userId: string, gameId: string): Promise<boolean> {
    // SECURITY: deleteMany with composite userId + gameId ensures no cross-user deletion.
    const result = await this.db.wishlist.deleteMany({
      where: { userId, gameId },
    });
    return result.count > 0;
  }

  async getPriceAlerts(userId: string): Promise<PriceAlertItem[]> {
    const alerts = await this.db.priceAlert.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        regionalListingId: true,
        targetPrice: true,
        enabled: true,
        createdAt: true,
        regionalListing: {
          select: {
            region: true,
            game: { select: { id: true, title: true, coverImage: true } },
            currentPrice: { select: { currentPrice: true, currency: true } },
          },
        },
      },
    });

    return alerts.map((a) => {
      const target = Number(a.targetPrice);
      const current =
        a.regionalListing.currentPrice?.currentPrice !== null &&
        a.regionalListing.currentPrice?.currentPrice !== undefined
          ? Number(a.regionalListing.currentPrice.currentPrice)
          : null;
      const region = a.regionalListing.region as RegionCode;
      return {
        id: a.id,
        gameId: a.regionalListing.game.id,
        gameTitle: a.regionalListing.game.title,
        gameCoverImage: a.regionalListing.game.coverImage,
        regionalListingId: a.regionalListingId,
        region,
        currency:
          (a.regionalListing.currentPrice?.currency as CurrencyCode) ??
          (region === 'US' ? 'USD' : 'PHP'),
        targetPrice: target,
        currentPrice: current,
        enabled: a.enabled,
        triggered: current !== null && current <= target,
        createdAt: a.createdAt.toISOString(),
      };
    });
  }

  async createPriceAlert(
    userId: string,
    input: { gameId: string; region: RegionCode; targetPrice: number },
  ): Promise<{ id: string } | { error: string; status: number }> {
    const listing = await this.db.regionalListing.findUnique({
      where: { gameId_region: { gameId: input.gameId, region: input.region } },
      select: { id: true },
    });

    if (!listing) {
      return {
        error: `No ${input.region} regional listing exists for this game.`,
        status: 404,
      };
    }

    const saved = await this.db.priceAlert.upsert({
      where: {
        userId_regionalListingId: {
          userId,
          regionalListingId: listing.id,
        },
      },
      create: {
        userId,
        regionalListingId: listing.id,
        targetPrice: input.targetPrice,
        enabled: true,
      },
      update: {
        targetPrice: input.targetPrice,
        enabled: true,
      },
      select: { id: true },
    });

    return { id: saved.id };
  }

  async updatePriceAlert(
    userId: string,
    alertId: string,
    updates: { targetPrice?: number; enabled?: boolean },
  ): Promise<boolean> {
    // SECURITY: Ownership enforced atomically in WHERE clause (prevents IDOR).
    const res = await this.db.priceAlert.updateMany({
      where: { id: alertId, userId },
      data: {
        ...(updates.targetPrice !== undefined ? { targetPrice: updates.targetPrice } : {}),
        ...(updates.enabled !== undefined ? { enabled: updates.enabled } : {}),
      },
    });
    return res.count > 0;
  }

  async deletePriceAlert(userId: string, alertId: string): Promise<boolean> {
    // SECURITY: Ownership enforced atomically in WHERE clause (prevents IDOR).
    const res = await this.db.priceAlert.deleteMany({
      where: { id: alertId, userId },
    });
    return res.count > 0;
  }

  async getNotifications(userId: string): Promise<UserNotification[]> {
    const rows = await this.db.notification.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 100,
      select: {
        id: true,
        notificationType: true,
        title: true,
        message: true,
        gameId: true,
        isRead: true,
        createdAt: true,
      },
    });

    return rows.map((n) => ({
      id: n.id,
      type: n.notificationType,
      title: n.title,
      message: n.message,
      gameId: n.gameId,
      isRead: n.isRead,
      createdAt: n.createdAt.toISOString(),
    }));
  }

  async markNotificationRead(userId: string, notificationId: string): Promise<boolean> {
    // SECURITY: Ownership enforced atomically in WHERE clause (prevents IDOR).
    const res = await this.db.notification.updateMany({
      where: { id: notificationId, userId },
      data: { isRead: true },
    });
    return res.count > 0;
  }

  async markAllNotificationsRead(userId: string): Promise<number> {
    const res = await this.db.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });
    return res.count;
  }
}
