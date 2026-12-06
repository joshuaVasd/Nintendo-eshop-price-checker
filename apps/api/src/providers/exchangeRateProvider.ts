import { z } from 'zod';
import { env } from '../config/env.js';
import {
  safeFetchJson,
  type ExchangeRateQuote,
  type IExchangeRateProvider,
} from './types.js';

const openErResponseSchema = z.object({
  result: z.literal('success'),
  time_last_update_unix: z.number().optional(),
  rates: z.record(z.string(), z.number()).optional(),
  conversion_rates: z.record(z.string(), z.number()).optional(),
});

export class ExchangeRateProvider implements IExchangeRateProvider {
  readonly providerName = 'exchangerate_api';

  async fetchUsdToPhp(): Promise<ExchangeRateQuote> {
    const endpoint = env.EXCHANGE_RATE_API_KEY
      ? `https://v6.exchangerate-api.com/v6/${encodeURIComponent(env.EXCHANGE_RATE_API_KEY)}/latest/USD`
      : 'https://open.er-api.com/v6/latest/USD';

    const raw = await safeFetchJson(endpoint);
    const parsed = openErResponseSchema.parse(raw);
    const rates = parsed.conversion_rates ?? parsed.rates;
    const phpRate = rates?.PHP;

    if (typeof phpRate !== 'number' || !Number.isFinite(phpRate) || phpRate <= 0) {
      throw new Error('ExchangeRate provider did not return a valid PHP rate');
    }

    const recordedAt = parsed.time_last_update_unix
      ? new Date(parsed.time_last_update_unix * 1000)
      : new Date();

    return {
      baseCurrency: 'USD',
      targetCurrency: 'PHP',
      rate: phpRate,
      provider: this.providerName,
      recordedAt,
    };
  }
}
