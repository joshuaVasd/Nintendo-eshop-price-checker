import type { AvailabilityStatus, CurrencyCode, RegionCode } from '@ns-price/shared';

export interface RegionCatalogItem {
  region: RegionCode;
  regionalGameId: string; // Nintendo NSUID
  title: string;
  description: string;
  coverImage: string;
  publisher: string;
  developer: string | null;
  genres: string[];
  platform: 'Nintendo Switch' | 'Nintendo Switch 2';
  releaseDate: Date | null;
  popularityScore: number;
  storeUrl: string | null;
  availabilityStatus: AvailabilityStatus;
  currency: CurrencyCode;
  originalPrice: number | null;
  currentPrice: number | null;
  discountPercentage: number;
  saleStart: Date | null;
  saleEnd: Date | null;
}

export interface LivePriceRecord {
  regionalGameId: string;
  region: RegionCode;
  availabilityStatus: AvailabilityStatus;
  currency: CurrencyCode;
  originalPrice: number | null;
  currentPrice: number | null;
  discountPercentage: number;
  saleStart: Date | null;
  saleEnd: Date | null;
}

export interface ExchangeRateQuote {
  baseCurrency: 'USD';
  targetCurrency: 'PHP';
  rate: number;
  provider: string;
  recordedAt: Date;
}

export interface IRegionCatalogProvider {
  readonly providerName: string;
  readonly region: RegionCode;
  fetchCatalog(options?: { maxPages?: number; pageSize?: number; onSaleOnly?: boolean }): Promise<RegionCatalogItem[]>;
}

export interface IPriceProvider {
  readonly providerName: string;
  fetchPrices(region: RegionCode, regionalGameIds: string[]): Promise<LivePriceRecord[]>;
}

export interface IExchangeRateProvider {
  readonly providerName: string;
  fetchUsdToPhp(): Promise<ExchangeRateQuote>;
}

// SECURITY: Explicit SSRF outbound hostname allowlist.
const ALLOWED_EXTERNAL_HOSTS = new Set([
  'u3b6gr4ua3-dsn.algolia.net',
  'search.nintendo.jp',
  'api.ec.nintendo.com',
  'open.er-api.com',
  'v6.exchangerate-api.com',
]);

export function assertAllowedExternalUrl(rawUrl: string): URL {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error(`Refused non-HTTPS external request: ${parsed.protocol}`);
  }
  if (!ALLOWED_EXTERNAL_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error(`Refused outbound request to non-allowlisted host: ${parsed.hostname}`);
  }
  return parsed;
}

export async function safeFetchJson(
  rawUrl: string,
  init: RequestInit = {},
  retries = 2,
): Promise<unknown> {
  const url = assertAllowedExternalUrl(rawUrl);

  let lastError: Error | null = null;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url.toString(), {
        ...init,
        signal: AbortSignal.timeout(15_000),
      });

      if (res.status === 429 || res.status >= 500) {
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, 600 * (attempt + 1)));
          continue;
        }
      }

      if (!res.ok) {
        throw new Error(`Upstream HTTP ${res.status} from ${url.hostname}`);
      }

      return (await res.json()) as unknown;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error('Unknown fetch error');
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
      }
    }
  }

  throw lastError ?? new Error(`Failed to fetch ${url.hostname}`);
}
