import { Resend } from 'resend';
import type { CurrencyCode, NotificationType, RegionCode } from '@ns-price/shared';
import { formatCurrency } from '@ns-price/shared';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';

export interface PriceAlertEmailPayload {
  to: string;
  username: string;
  notificationType: NotificationType;
  gameId: string;
  gameTitle: string;
  region: RegionCode;
  currency: CurrencyCode;
  newPrice: number;
  originalPrice: number;
  targetPrice?: number;
  discountPercentage: number;
}

export interface IEmailSender {
  sendPriceAlertEmail(payload: PriceAlertEmailPayload): Promise<boolean>;
}

function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function renderPriceAlertEmailHtml(payload: PriceAlertEmailPayload): {
  subject: string;
  html: string;
} {
  const regionName = payload.region === 'PH' ? 'Philippines (PH)' : 'United States (US)';
  const currentFormatted = formatCurrency(payload.newPrice, payload.currency);
  const originalFormatted = formatCurrency(payload.originalPrice, payload.currency);
  const targetFormatted =
    payload.targetPrice !== undefined
      ? formatCurrency(payload.targetPrice, payload.currency)
      : null;

  const subjectPrefix =
    payload.notificationType === 'TARGET_PRICE_REACHED'
      ? 'Target Price Reached'
      : payload.notificationType === 'NEW_DISCOUNT'
        ? `New ${payload.discountPercentage}% Discount`
        : 'Price Drop Alert';

  const subject = `${subjectPrefix}: ${payload.gameTitle} (${currentFormatted} in ${payload.region})`;
  const safeTitle = escapeHtml(payload.gameTitle);
  const safeUser = escapeHtml(payload.username);
  const gameUrl = `${env.CORS_ORIGIN.replace(/\/$/, '')}/games/${encodeURIComponent(payload.gameId)}`;
  const settingsUrl = `${env.CORS_ORIGIN.replace(/\/$/, '')}/settings`;

  // SECURITY: Email templates contain zero authentication tokens, session secrets, or private account details.
  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#f6f7f9;font-family:system-ui,-apple-system,Segoe UI,sans-serif;color:#111318;">
    <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e2e5ec;border-radius:12px;overflow:hidden;">
      <div style="background:#e60012;padding:16px 24px;color:#ffffff;font-weight:800;font-size:16px;">
        SwitchPrice — US &amp; Philippines eShop Alert
      </div>
      <div style="padding:24px;">
        <p style="margin:0 0 12px;font-size:14px;color:#525969;">Hi ${safeUser},</p>
        <h1 style="margin:0 0 12px;font-size:20px;line-height:1.3;color:#111318;">${safeTitle}</h1>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.5;color:#334155;">
          <strong>${regionName}</strong> price is now <strong>${escapeHtml(currentFormatted)}</strong>${
            payload.discountPercentage > 0
              ? ` (was ${escapeHtml(originalFormatted)}, <strong>-${payload.discountPercentage}%</strong>)`
              : ''
          }.${
            targetFormatted
              ? ` This meets your target price of <strong>${escapeHtml(targetFormatted)}</strong>.`
              : ''
          }
        </p>
        <a href="${gameUrl}" style="display:inline-block;background:#e60012;color:#ffffff;text-decoration:none;font-weight:700;font-size:14px;padding:10px 18px;border-radius:8px;">
          Compare US vs. PH Prices
        </a>
        <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid #e2e5ec;font-size:12px;color:#64748b;">
          You received this alert because of your wishlist or target price settings.
          <a href="${settingsUrl}" style="color:#e60012;">Manage notification preferences</a>.
        </p>
      </div>
    </div>
  </body>
</html>`;

  return { subject, html };
}

export class ResendEmailService implements IEmailSender {
  private readonly client: Resend | null;

  constructor(apiKey: string = env.RESEND_API_KEY) {
    this.client = apiKey && apiKey.trim().length > 0 ? new Resend(apiKey) : null;
  }

  async sendPriceAlertEmail(payload: PriceAlertEmailPayload): Promise<boolean> {
    if (!this.client) {
      logger.info('Skipped email delivery because RESEND_API_KEY is not configured', {
        gameId: payload.gameId,
        region: payload.region,
        type: payload.notificationType,
      });
      return false;
    }

    const { subject, html } = renderPriceAlertEmailHtml(payload);

    const { error } = await this.client.emails.send({
      from: env.EMAIL_FROM,
      to: [payload.to],
      subject,
      html,
    });

    if (error) {
      logger.error('Resend email delivery failed', {
        gameId: payload.gameId,
        region: payload.region,
        errorName: error.name,
      });
      return false;
    }

    return true;
  }
}
