import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { AlertEvaluationService } from '../services/alertEvaluationService.js';
import { renderPriceAlertEmailHtml, type IEmailSender } from '../services/emailService.js';

describe('Stage 5 Price Alerts, Notifications & Resend Email Delivery', () => {
  it('renders HTML-escaped email templates with zero secrets or tokens', () => {
    const { subject, html } = renderPriceAlertEmailHtml({
      to: 'player@example.invalid',
      username: '<b>Alice</b>',
      notificationType: 'TARGET_PRICE_REACHED',
      gameId: 'game-zelda',
      gameTitle: 'Zelda <script>alert(1)</script>',
      region: 'PH',
      currency: 'PHP',
      newPrice: 2490,
      originalPrice: 3490,
      targetPrice: 2600,
      discountPercentage: 29,
    });

    expect(subject).toContain('Target Price Reached');
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('&lt;b&gt;Alice&lt;/b&gt;');
    expect(html).toContain('₱2,490');
    expect(html).toContain('Philippines (PH)');
    expect(html).not.toContain('token');
  });

  it('triggers target alerts + wishlist alerts while respecting preferences, deduplication, and 24h cooldown', async () => {
    const createdNotifications: Array<Record<string, unknown>> = [];
    const updatedAlerts: Array<{ id: string; lastTriggeredAt: Date }> = [];

    const db = {
      game: {
        findUnique: async () => ({ id: 'game-1', title: 'Hollow Knight' }),
      },
      priceAlert: {
        findMany: async () => [
          // User A: active target alert, all channels enabled -> SHOULD trigger both in-app & email
          {
            id: 'alert-a',
            userId: 'user-a',
            targetPrice: 400,
            lastTriggeredAt: null,
            user: {
              email: 'alice@example.invalid',
              name: 'Alice',
              username: 'alice',
              notificationPreferences: {
                inAppEnabled: true,
                emailEnabled: true,
                targetPriceAlerts: true,
              },
            },
          },
          // User B: recently triggered 1 hour ago -> SHOULD skip (24h cooldown)
          {
            id: 'alert-b',
            userId: 'user-b',
            targetPrice: 450,
            lastTriggeredAt: new Date(Date.now() - 3600 * 1000),
            user: {
              email: 'bob@example.invalid',
              name: 'Bob',
              username: 'bob',
              notificationPreferences: {
                inAppEnabled: true,
                emailEnabled: true,
                targetPriceAlerts: true,
              },
            },
          },
          // User C: emailEnabled=false -> SHOULD create in-app only, skip email
          {
            id: 'alert-c',
            userId: 'user-c',
            targetPrice: 500,
            lastTriggeredAt: null,
            user: {
              email: 'carol@example.invalid',
              name: 'Carol',
              username: 'carol',
              notificationPreferences: {
                inAppEnabled: true,
                emailEnabled: false,
                targetPriceAlerts: true,
              },
            },
          },
        ],
        update: async ({
          where,
          data,
        }: {
          where: { id: string };
          data: { lastTriggeredAt: Date };
        }) => {
          updatedAlerts.push({ id: where.id, lastTriggeredAt: data.lastTriggeredAt });
        },
      },
      wishlist: {
        findMany: async () => [
          // User A already got target alert -> MUST NOT duplicate wishlist alert
          {
            userId: 'user-a',
            user: {
              email: 'alice@example.invalid',
              name: 'Alice',
              username: 'alice',
              notificationPreferences: {
                inAppEnabled: true,
                emailEnabled: true,
                priceDropAlerts: true,
                newDiscountAlerts: true,
              },
            },
          },
          // User D only wishlisted (no target alert) -> SHOULD receive NEW_DISCOUNT alert
          {
            userId: 'user-d',
            user: {
              email: 'dave@example.invalid',
              name: 'Dave',
              username: 'dave',
              notificationPreferences: {
                inAppEnabled: true,
                emailEnabled: true,
                priceDropAlerts: true,
                newDiscountAlerts: true,
              },
            },
          },
        ],
      },
      notification: {
        findFirst: async () => null,
        create: async ({ data }: { data: Record<string, unknown> }) => {
          createdNotifications.push(data);
          return { id: `notif-${createdNotifications.length}` };
        },
      },
    } as unknown as PrismaClient;

    const emailSender: IEmailSender = {
      sendPriceAlertEmail: vi.fn(async () => true),
    };

    const service = new AlertEvaluationService(db, emailSender);
    const summary = await service.evaluatePriceChange({
      gameId: 'game-1',
      regionalListingId: 'listing-ph-1',
      region: 'PH',
      currency: 'PHP',
      previousPrice: 750,
      newPrice: 375,
      originalPrice: 750,
      discountPercentage: 50,
      isNewDiscount: true,
    });

    expect(summary).toEqual({
      targetAlertsTriggered: 2, // User A & User C (User B skipped by cooldown)
      wishlistAlertsTriggered: 1, // User D only (User A deduplicated)
      inAppCreated: 3, // User A, User C, User D
      emailsSent: 2, // User A & User D (User C opted out of email)
    });

    expect(updatedAlerts.map((a) => a.id)).toEqual(['alert-a', 'alert-c']);
    expect(createdNotifications.map((n) => [n.userId, n.notificationType, n.emailSent])).toEqual([
      ['user-a', 'TARGET_PRICE_REACHED', true],
      ['user-c', 'TARGET_PRICE_REACHED', false],
      ['user-d', 'NEW_DISCOUNT', true],
    ]);
  });
});
