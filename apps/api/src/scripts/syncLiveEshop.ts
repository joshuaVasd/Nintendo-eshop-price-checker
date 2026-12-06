import { prisma } from '../config/prisma.js';
import { logger } from '../config/logger.js';
import { UsEshopProvider } from '../providers/usEshopProvider.js';
import { PhEshopProvider } from '../providers/phEshopProvider.js';
import { NintendoPriceApiProvider } from '../providers/nintendoPriceProvider.js';
import { ExchangeRateProvider } from '../providers/exchangeRateProvider.js';
import { canonicalizeGameKey, EshopSyncService } from '../services/eshopSyncService.js';

async function runDryCheck() {
  const us = new UsEshopProvider();
  const ph = new PhEshopProvider();
  const priceApi = new NintendoPriceApiProvider();
  const fx = new ExchangeRateProvider();

  const [quote, usItems, phItems] = await Promise.all([
    fx.fetchUsdToPhp(),
    us.fetchCatalog({ maxPages: 1, pageSize: 20, onSaleOnly: true }),
    ph.fetchCatalog({ maxPages: 1, pageSize: 20, onSaleOnly: true }),
  ]);

  const [usLive, phLive] = await Promise.all([
    priceApi.fetchPrices('US', usItems.slice(0, 10).map((i) => i.regionalGameId)),
    priceApi.fetchPrices('PH', phItems.slice(0, 10).map((i) => i.regionalGameId)),
  ]);

  const usKeys = new Set(usItems.map((i) => canonicalizeGameKey(i.title, i.platform)));
  const phMatched = phItems.filter((i) =>
    usKeys.has(canonicalizeGameKey(i.title, i.platform)),
  );

  logger.info('Live eShop dry-run verification succeeded', {
    usdToPhp: quote.rate,
    usCatalogCount: usItems.length,
    phCatalogCount: phItems.length,
    usLiveVerified: usLive.length,
    phLiveVerified: phLive.length,
    matchedAcrossRegionsInSample: phMatched.length,
    sampleUsGame: usItems[0]
      ? { title: usItems[0].title, price: usItems[0].currentPrice, currency: usItems[0].currency }
      : null,
    samplePhGame: phItems[0]
      ? { title: phItems[0].title, price: phItems[0].currentPrice, currency: phItems[0].currency }
      : null,
  });
}

async function main() {
  const isDryRun = process.argv.includes('--dry-run');
  if (isDryRun) {
    await runDryCheck();
    return;
  }

  const sync = new EshopSyncService(prisma);
  const fx = await sync.syncExchangeRate();
  const usAll = await sync.syncRegionCatalog('US', { maxPages: 3, pageSize: 40 });
  const usDeals = await sync.syncRegionCatalog('US', {
    maxPages: 2,
    pageSize: 40,
    onSaleOnly: true,
  });
  const phAll = await sync.syncRegionCatalog('PH', { maxPages: 3, pageSize: 40 });
  const phDeals = await sync.syncRegionCatalog('PH', {
    maxPages: 2,
    pageSize: 40,
    onSaleOnly: true,
  });

  logger.info('Completed live US & PH Nintendo eShop sync', {
    usdToPhp: fx.rate,
    usSaved: usAll.saved + usDeals.saved,
    phSaved: phAll.saved + phDeals.saved,
  });

  await prisma.$disconnect();
}

main().catch(async (err) => {
  logger.error('eShop sync script failed', {
    message: err instanceof Error ? err.message : 'unknown',
  });
  await prisma.$disconnect();
  process.exit(1);
});
