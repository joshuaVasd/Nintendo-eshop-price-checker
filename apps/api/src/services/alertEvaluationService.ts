import type { PrismaClient } from '@prisma/client';
import type { NotificationType } from '@ns-price/shared';
import { formatCurrency } from '@ns-price/shared';
import { logger } from '../config/logger.js';
import {
  notificationDispatchJobSchema,
  type NotificationDispatchJobPayload,
} from '../jobs/queues.js';
import { ResendEmailService, type IEmailSender } from './emailService.js';

const TARGET_ALERT_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24 hours
const WISHLIST_COOLDOWN_MS = 12 * 60 * 60 * 1000; // 12 hours

export interface AlertEvaluationSummary {
  targetAlertsTriggered: number;
  wishlistAlertsTriggered: number;
  inAppCreated: number;
  emailsSent: number;
}

export class AlertEvaluationService {
  private readonly emailSender: IEmailSender;

  constructor(
    private readonly db: PrismaClient,
    emailSender?: IEmailSender,
  ) {
    this.emailSender = emailSender ?? new ResendEmailService();
  }

  async evaluatePriceChange(rawPayload: unknown): Promise<AlertEvaluationSummary> {
    const event: NotificationDispatchJobPayload =
      notificationDispatchJobSchema.parse(rawPayload);

    const game = await this.db.game.findUnique({
      where: { id: event.gameId },
      select: { id: true, title: true },
    });

    if (!game) {
      return {
        targetAlertsTriggered: 0,
        wishlistAlertsTriggered: 0,
        inAppCreated: 0,
        emailsSent: 0,
      };
    }

    const now = new Date();
    const notifiedUserIds = new Set<string>();
    let targetAlertsTriggered = 0;
    let wishlistAlertsTriggered = 0;
    let inAppCreated = 0;
    let emailsSent = 0;

    // 1. Evaluate per-region target price alerts
    const matchingAlerts = await this.db.priceAlert.findMany({
      where: {
        regionalListingId: event.regionalListingId,
        enabled: true,
        targetPrice: { gte: event.newPrice },
      },
      select: {
        id: true,
        userId: true,
        targetPrice: true,
        lastTriggeredAt: true,
        user: {
          select: {
            email: true,
            name: true,
            username: true,
            notificationPreferences: {
              select: {
                inAppEnabled: true,
                emailEnabled: true,
                targetPriceAlerts: true,
              },
            },
          },
        },
      },
    });

    for (const alert of matchingAlerts) {
      // Enforce 24-hour cooldown to prevent alert spam
      if (
        alert.lastTriggeredAt &&
        now.getTime() - alert.lastTriggeredAt.getTime() < TARGET_ALERT_COOLDOWN_MS
      ) {
        continue;
      }

      const prefs = alert.user.notificationPreferences;
      const allowTarget = prefs?.targetPriceAlerts ?? true;
      if (!allowTarget) continue;

      const allowInApp = prefs?.inAppEnabled ?? true;
      const allowEmail = prefs?.emailEnabled ?? true;
      if (!allowInApp && !allowEmail) continue;

      const targetNum = Number(alert.targetPrice);
      const formattedCurrent = formatCurrency(event.newPrice, event.currency);
      const formattedTarget = formatCurrency(targetNum, event.currency);

      let sentEmail = false;
      if (allowEmail) {
        sentEmail = await this.emailSender.sendPriceAlertEmail({
          to: alert.user.email,
          username: alert.user.username || alert.user.name,
          notificationType: 'TARGET_PRICE_REACHED',
          gameId: game.id,
          gameTitle: game.title,
          region: event.region,
          currency: event.currency,
          newPrice: event.newPrice,
          originalPrice: event.originalPrice,
          targetPrice: targetNum,
          discountPercentage: event.discountPercentage,
        });
        if (sentEmail) emailsSent++;
      }

      if (allowInApp) {
        await this.db.notification.create({
          data: {
            userId: alert.userId,
            gameId: game.id,
            notificationType: 'TARGET_PRICE_REACHED',
            title: `Target price reached: ${game.title} (${event.region})`,
            message: `${event.region} eShop price dropped to ${formattedCurrent} (meets your target of ${formattedTarget}).`,
            emailSent: sentEmail,
          },
        });
        inAppCreated++;
      }

      await this.db.priceAlert.update({
        where: { id: alert.id },
        data: { lastTriggeredAt: now },
      });

      notifiedUserIds.add(alert.userId);
      targetAlertsTriggered++;
    }

    // 2. Evaluate wishlist price-drop / new-discount alerts (skipping users already notified above)
    const isDrop = event.previousPrice !== null && event.newPrice < event.previousPrice;
    if (isDrop || event.isNewDiscount) {
      const notifType: NotificationType = event.isNewDiscount ? 'NEW_DISCOUNT' : 'PRICE_DROP';
      const wishlists = await this.db.wishlist.findMany({
        where: { gameId: game.id },
        select: {
          userId: true,
          user: {
            select: {
              email: true,
              name: true,
              username: true,
              notificationPreferences: {
                select: {
                  inAppEnabled: true,
                  emailEnabled: true,
                  priceDropAlerts: true,
                  newDiscountAlerts: true,
                },
              },
            },
          },
        },
      });

      const cooldownCutoff = new Date(now.getTime() - WISHLIST_COOLDOWN_MS);

      for (const wish of wishlists) {
        if (notifiedUserIds.has(wish.userId)) continue;

        const prefs = wish.user.notificationPreferences;
        const allowType =
          notifType === 'NEW_DISCOUNT'
            ? (prefs?.newDiscountAlerts ?? true)
            : (prefs?.priceDropAlerts ?? true);
        if (!allowType) continue;

        const allowInApp = prefs?.inAppEnabled ?? true;
        const allowEmail = prefs?.emailEnabled ?? true;
        if (!allowInApp && !allowEmail) continue;

        // Per-user, per-game 12-hour cooldown check
        const recent = await this.db.notification.findFirst({
          where: {
            userId: wish.userId,
            gameId: game.id,
            createdAt: { gte: cooldownCutoff },
          },
          select: { id: true },
        });
        if (recent) continue;

        const formattedCurrent = formatCurrency(event.newPrice, event.currency);
        const title =
          notifType === 'NEW_DISCOUNT'
            ? `New ${event.discountPercentage}% discount: ${game.title} (${event.region})`
            : `Price drop: ${game.title} (${event.region})`;
        const message =
          event.discountPercentage > 0
            ? `${game.title} is now ${formattedCurrent} (-${event.discountPercentage}%) on the ${event.region} eShop.`
            : `${game.title} dropped to ${formattedCurrent} on the ${event.region} eShop.`;

        let sentEmail = false;
        if (allowEmail) {
          sentEmail = await this.emailSender.sendPriceAlertEmail({
            to: wish.user.email,
            username: wish.user.username || wish.user.name,
            notificationType: notifType,
            gameId: game.id,
            gameTitle: game.title,
            region: event.region,
            currency: event.currency,
            newPrice: event.newPrice,
            originalPrice: event.originalPrice,
            discountPercentage: event.discountPercentage,
          });
          if (sentEmail) emailsSent++;
        }

        if (allowInApp) {
          await this.db.notification.create({
            data: {
              userId: wish.userId,
              gameId: game.id,
              notificationType: notifType,
              title,
              message,
              emailSent: sentEmail,
            },
          });
          inAppCreated++;
        }

        wishlistAlertsTriggered++;
      }
    }

    logger.info('Evaluated price change alerts', {
      gameId: game.id,
      region: event.region,
      targetAlertsTriggered,
      wishlistAlertsTriggered,
      inAppCreated,
      emailsSent,
    });

    return {
      targetAlertsTriggered,
      wishlistAlertsTriggered,
      inAppCreated,
      emailsSent,
    };
  }
}
