import { z } from 'zod';
import { computeDiscountPercentage, type RegionCode } from '@ns-price/shared';
import {
  safeFetchJson,
  type IPriceProvider,
  type LivePriceRecord,
} from './types.js';

// Official Nintendo real-time eShop price API (supports both US and PH, up to 50 NSUIDs/batch)
const EC_PRICE_API = 'https://api.ec.nintendo.com/v1/price';
const BATCH_SIZE = 50;

const priceMoneySchema = z.object({
  amount: z.string(),
  currency: z.string(),
  raw_value: z.string(),
  start_datetime: z.string().optional(),
  end_datetime: z.string().optional(),
});

const ecPriceResponseSchema = z.object({
  country: z.string(),
  prices: z.array(
    z.object({
      title_id: z.union([z.number(), z.string()]).transform((v) => String(v)),
      sales_status: z.string(),
      regular_price: priceMoneySchema.optional(),
      discount_price: priceMoneySchema.optional(),
    }),
  ),
});

export class NintendoPriceApiProvider implements IPriceProvider {
  readonly providerName = 'nintendo_ec_price_api';

  async fetchPrices(
    region: RegionCode,
    regionalGameIds: string[],
  ): Promise<LivePriceRecord[]> {
    const uniqueIds = Array.from(new Set(regionalGameIds.filter(Boolean)));
    const results: LivePriceRecord[] = [];
    const expectedCurrency = region === 'US' ? 'USD' : 'PHP';

    for (let i = 0; i < uniqueIds.length; i += BATCH_SIZE) {
      const batch = uniqueIds.slice(i, i + BATCH_SIZE);
      const qs = new URLSearchParams({
        country: region,
        lang: 'en',
        ids: batch.join(','),
      });

      const raw = await safeFetchJson(`${EC_PRICE_API}?${qs.toString()}`);
      const parsed = ecPriceResponseSchema.parse(raw);

      for (const entry of parsed.prices) {
        const status = entry.sales_status.toLowerCase();
        const regVal = entry.regular_price ? Number(entry.regular_price.raw_value) : null;
        const discVal = entry.discount_price ? Number(entry.discount_price.raw_value) : null;

        const originalPrice = regVal !== null && Number.isFinite(regVal) ? regVal : null;
        const currentPrice =
          discVal !== null && Number.isFinite(discVal) ? discVal : originalPrice;

        const availabilityStatus =
          status === 'not_found' || status === 'sales_termination' || currentPrice === null
            ? 'UNAVAILABLE'
            : currentPrice === 0
              ? 'FREE'
              : status === 'preorder'
                ? 'PREORDER'
                : 'AVAILABLE';

        const saleStart = entry.discount_price?.start_datetime
          ? new Date(entry.discount_price.start_datetime)
          : null;
        const saleEnd = entry.discount_price?.end_datetime
          ? new Date(entry.discount_price.end_datetime)
          : null;

        results.push({
          regionalGameId: entry.title_id,
          region,
          availabilityStatus,
          currency: expectedCurrency,
          originalPrice,
          currentPrice,
          discountPercentage: computeDiscountPercentage(originalPrice, currentPrice),
          saleStart: saleStart && !Number.isNaN(saleStart.getTime()) ? saleStart : null,
          saleEnd: saleEnd && !Number.isNaN(saleEnd.getTime()) ? saleEnd : null,
        });
      }
    }

    return results;
  }
}
