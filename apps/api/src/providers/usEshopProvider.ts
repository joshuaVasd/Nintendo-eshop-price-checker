import { z } from 'zod';
import { computeDiscountPercentage } from '@ns-price/shared';
import {
  safeFetchJson,
  type IRegionCatalogProvider,
  type RegionCatalogItem,
} from './types.js';

// Public Nintendo.com storefront Algolia search index (verified live)
const US_ALGOLIA_ENDPOINT =
  'https://U3B6GR4UA3-dsn.algolia.net/1/indexes/store_game_en_us/query';
const US_ALGOLIA_APP_ID = 'U3B6GR4UA3';
const US_ALGOLIA_SEARCH_KEY = 'a29c6927638bfd8cee23993e51e721c9';

const usHitSchema = z.object({
  nsuid: z.string().nullable().optional(),
  title: z.string().min(1),
  description: z.string().nullable().optional(),
  softwarePublisher: z.string().nullable().optional(),
  softwareDeveloper: z.string().nullable().optional(),
  gameGenreLabels: z.array(z.string()).nullable().optional(),
  platform: z.string().nullable().optional(),
  releaseDate: z.string().nullable().optional(),
  productImage: z.string().nullable().optional(),
  url: z.string().nullable().optional(),
  availability: z.array(z.string()).nullable().optional(),
  popularityRank: z.number().nullable().optional(),
  isOnlyDlc: z.boolean().nullable().optional(),
  price: z
    .object({
      regPrice: z.number().nullable().optional(),
      salePrice: z.number().nullable().optional(),
      finalPrice: z.number().nullable().optional(),
      discounted: z.boolean().nullable().optional(),
      percentOff: z.number().nullable().optional(),
    })
    .nullable()
    .optional(),
});

const usResponseSchema = z.object({
  hits: z.array(usHitSchema),
  nbPages: z.number().optional(),
});

function buildUsCoverImage(productImage: string | null | undefined): string {
  if (!productImage) return '';
  if (productImage.startsWith('https://')) return productImage;
  const cleaned = productImage.replace(/^\/+/, '');
  return `https://assets.nintendo.com/image/upload/ar_16:9,c_lpad,w_800/b_black/f_auto/q_auto/${cleaned}`;
}

export class UsEshopProvider implements IRegionCatalogProvider {
  readonly providerName = 'nintendo_us_algolia';
  readonly region = 'US' as const;

  async fetchCatalog(options?: {
    maxPages?: number;
    pageSize?: number;
    onSaleOnly?: boolean;
  }): Promise<RegionCatalogItem[]> {
    const maxPages = Math.min(options?.maxPages ?? 3, 20);
    const hitsPerPage = Math.min(options?.pageSize ?? 40, 100);
    const items: RegionCatalogItem[] = [];

    const facetFilters: string[][] = [['topLevelCategoryCode:GAMES']];
    if (options?.onSaleOnly) {
      facetFilters.push(['topLevelFilters:Deals']);
    }

    for (let page = 0; page < maxPages; page++) {
      const raw = await safeFetchJson(US_ALGOLIA_ENDPOINT, {
        method: 'POST',
        headers: {
          'X-Algolia-Application-Id': US_ALGOLIA_APP_ID,
          'X-Algolia-API-Key': US_ALGOLIA_SEARCH_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query: '',
          hitsPerPage,
          page,
          facetFilters,
        }),
      });

      const parsed = usResponseSchema.parse(raw);

      for (const hit of parsed.hits) {
        if (!hit.nsuid || hit.isOnlyDlc) continue;

        const isSwitch2 =
          (hit.platform ?? '').toLowerCase().includes('switch 2') ||
          hit.title.toLowerCase().includes('switch 2 edition');
        const platform = isSwitch2 ? 'Nintendo Switch 2' : 'Nintendo Switch';

        const regPrice = hit.price?.regPrice ?? null;
        const salePrice = hit.price?.salePrice ?? null;
        const finalPrice = hit.price?.finalPrice ?? salePrice ?? regPrice;

        const avail = hit.availability ?? [];
        const isPreorder = avail.some((a) => a.toLowerCase().includes('pre-order'));
        const isFree = finalPrice === 0;
        const availabilityStatus =
          finalPrice === null
            ? 'UNAVAILABLE'
            : isFree
              ? 'FREE'
              : isPreorder
                ? 'PREORDER'
                : 'AVAILABLE';

        const parsedRelease = hit.releaseDate ? new Date(hit.releaseDate) : null;
        const releaseDate =
          parsedRelease && !Number.isNaN(parsedRelease.getTime()) ? parsedRelease : null;

        const popularityScore =
          typeof hit.popularityRank === 'number' && hit.popularityRank > 0
            ? Math.max(1, 1000 - Math.min(hit.popularityRank, 999))
            : 50;

        items.push({
          region: 'US',
          regionalGameId: hit.nsuid,
          title: hit.title.trim(),
          description: (hit.description ?? '').trim(),
          coverImage: buildUsCoverImage(hit.productImage),
          publisher: (hit.softwarePublisher ?? 'Unknown').trim(),
          developer: hit.softwareDeveloper?.trim() || null,
          genres: (hit.gameGenreLabels ?? []).filter(Boolean),
          platform,
          releaseDate,
          popularityScore,
          storeUrl: hit.url
            ? hit.url.startsWith('https://')
              ? hit.url
              : `https://www.nintendo.com${hit.url}`
            : `https://ec.nintendo.com/US/en/titles/${hit.nsuid}`,
          availabilityStatus,
          currency: 'USD',
          originalPrice: regPrice,
          currentPrice: finalPrice,
          discountPercentage: computeDiscountPercentage(regPrice, finalPrice),
          saleStart: null,
          saleEnd: null,
        });
      }

      if (parsed.nbPages !== undefined && page + 1 >= parsed.nbPages) {
        break;
      }
    }

    return items;
  }
}
