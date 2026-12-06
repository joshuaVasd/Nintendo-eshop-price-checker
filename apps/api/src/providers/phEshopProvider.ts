import { z } from 'zod';
import { computeDiscountPercentage } from '@ns-price/shared';
import {
  safeFetchJson,
  type IRegionCatalogProvider,
  type RegionCatalogItem,
} from './types.js';

// Official Nintendo Philippines software catalog API used by nintendo.com/ph (verified live)
const PH_CATALOG_ENDPOINT = 'https://search.nintendo.jp/nintendo_soft_ph/search.json';

const phItemSchema = z.object({
  id: z.string().optional(),
  nsuid: z.string().nullable().optional(),
  title: z.string().min(1),
  text: z.string().nullable().optional(),
  maker: z.string().nullable().optional(),
  genre: z.array(z.string()).nullable().optional(),
  hard: z.string().nullable().optional(),
  sform: z.string().nullable().optional(),
  sctg: z.string().nullable().optional(),
  ssitu: z.string().nullable().optional(),
  iurl: z.string().nullable().optional(),
  price: z.number().nullable().optional(),
  dprice: z.number().nullable().optional(),
  sprice: z.number().nullable().optional(),
  current_price: z.number().nullable().optional(),
  dsdate: z.string().nullable().optional(),
  ssdate: z.string().nullable().optional(),
  sedate: z.string().nullable().optional(),
  sale_flg: z.union([z.number(), z.string(), z.boolean()]).nullable().optional(),
});

const phResponseSchema = z.object({
  result: z.object({
    total: z.number().optional(),
    items: z.array(phItemSchema).default([]),
  }),
});

function buildPhCoverImage(iurl: string | null | undefined): string {
  if (!iurl) return '';
  if (iurl.startsWith('https://')) return iurl;
  return `https://img-eshop.cdn.nintendo.net/i/${iurl}.jpg`;
}

function parseNintendoDate(raw: string | null | undefined): Date | null {
  if (!raw) return null;
  const isoCandidate = raw.includes('T') ? raw : `${raw.replace(' ', 'T')}Z`;
  const d = new Date(isoCandidate);
  return Number.isNaN(d.getTime()) ? null : d;
}

export class PhEshopProvider implements IRegionCatalogProvider {
  readonly providerName = 'nintendo_ph_official_search';
  readonly region = 'PH' as const;

  async fetchCatalog(options?: {
    maxPages?: number;
    pageSize?: number;
    onSaleOnly?: boolean;
  }): Promise<RegionCatalogItem[]> {
    const maxPages = Math.min(options?.maxPages ?? 3, 20);
    const limit = Math.min(options?.pageSize ?? 40, 100);
    const items: RegionCatalogItem[] = [];

    for (let page = 1; page <= maxPages; page++) {
      const qs = new URLSearchParams({
        opt_sshow: '1',
        limit: String(limit),
        page: String(page),
      });
      qs.append('opt_hard[]', '1_HAC');
      qs.append('opt_hard[]', '05_BEE');
      if (options?.onSaleOnly) {
        qs.set('opt_sale_flg', '1');
      }

      const raw = await safeFetchJson(`${PH_CATALOG_ENDPOINT}?${qs.toString()}`);
      const parsed = phResponseSchema.parse(raw);

      if (parsed.result.items.length === 0) break;

      for (const item of parsed.result.items) {
        const nsuid = item.nsuid || item.id;
        if (!nsuid) continue;

        // Skip pure DLC / add-on content items
        if (item.sctg === 'aoc' || item.sform === 'DLC') continue;

        const isSwitch2 =
          item.hard === '05_BEE' ||
          item.title.toLowerCase().includes('switch 2 edition');
        const platform = isSwitch2 ? 'Nintendo Switch 2' : 'Nintendo Switch';

        const regularPrice = item.price ?? item.dprice ?? null;
        const salePrice = item.sprice ?? null;
        const currentPrice = item.current_price ?? salePrice ?? regularPrice;

        const ssitu = (item.ssitu ?? '').toLowerCase();
        const availabilityStatus =
          currentPrice === null || ssitu === 'not_found'
            ? 'UNAVAILABLE'
            : currentPrice === 0
              ? 'FREE'
              : ssitu === 'preorder'
                ? 'PREORDER'
                : ssitu === 'unreleased'
                  ? 'UNAVAILABLE'
                  : 'AVAILABLE';

        items.push({
          region: 'PH',
          regionalGameId: nsuid,
          title: item.title.trim(),
          description: (item.text ?? '').trim(),
          coverImage: buildPhCoverImage(item.iurl),
          publisher: (item.maker ?? 'Unknown').trim(),
          developer: null,
          genres: (item.genre ?? []).filter(Boolean),
          platform,
          releaseDate: parseNintendoDate(item.dsdate),
          popularityScore: 50,
          storeUrl: `https://ec.nintendo.com/PH/en/titles/${nsuid}`,
          availabilityStatus,
          currency: 'PHP',
          originalPrice: regularPrice,
          currentPrice,
          discountPercentage: computeDiscountPercentage(regularPrice, currentPrice),
          saleStart: parseNintendoDate(item.ssdate),
          saleEnd: parseNintendoDate(item.sedate),
        });
      }
    }

    return items;
  }
}
