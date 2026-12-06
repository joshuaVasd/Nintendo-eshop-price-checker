/**
 * STAGE 1 DEMO DATA MODULE
 * ------------------------
 * Strictly labeled DEMO DATA used only during Stage 1 Frontend Foundation
 * before Stage 2 (PostgreSQL + Express API) and Stage 3 (Live US & PH eShop
 * data providers) are connected.
 *
 * All items carry `isDemoData: true` and are visibly labeled DEMO DATA in the UI.
 */
import type {
  AvailabilityStatus,
  ExchangeRateInfo,
  GamePriceHistoryResponse,
  GameSummary,
  HistoryRange,
  PriceHistoryPoint,
  RegionCode,
  RegionalPriceSnapshot,
} from '@ns-price/shared';
import {
  compareRegionalPrices,
  computeDiscountPercentage,
  evaluateDealScore,
} from '@ns-price/shared';

const NOW = new Date();
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 3600 * 1000).toISOString();
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86400 * 1000).toISOString();
const daysFromNow = (d: number) => new Date(NOW.getTime() + d * 86400 * 1000).toISOString();

export const DEMO_EXCHANGE_RATE: ExchangeRateInfo = {
  baseCurrency: 'USD',
  targetCurrency: 'PHP',
  rate: 58.65,
  provider: 'DEMO DATA (Preview FX Rate)',
  recordedAt: hoursAgo(1),
  isDemoData: true,
};

interface RawDemoListing {
  region: RegionCode;
  regionalGameId: string;
  availabilityStatus: AvailabilityStatus;
  originalPrice: number | null;
  currentPrice: number | null;
  saleStart?: string | null;
  saleEnd?: string | null;
  lastCheckedAt: string;
  history: Array<{ daysAgo: number; price: number; originalPrice: number }>;
}

interface RawDemoGame {
  id: string;
  slug: string;
  title: string;
  description: string;
  coverImage: string;
  publisher: string;
  developer: string | null;
  genres: string[];
  platform: string;
  releaseDate: string | null;
  popularityScore: number;
  us: RawDemoListing | null;
  ph: RawDemoListing | null;
}

function makeCoverSvg(title: string, accent: string, bg: string): string {
  const escaped = title.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg}"/>
        <stop offset="100%" stop-color="${accent}"/>
      </linearGradient>
    </defs>
    <rect width="640" height="360" fill="url(#g)"/>
    <circle cx="560" cy="70" r="140" fill="rgba(255,255,255,0.08)"/>
    <circle cx="90" cy="330" r="120" fill="rgba(0,0,0,0.16)"/>
    <rect x="28" y="24" width="116" height="28" rx="6" fill="rgba(0,0,0,0.45)"/>
    <text x="86" y="43" text-anchor="middle" fill="#ffffff" font-family="system-ui,sans-serif" font-size="12" font-weight="700" letter-spacing="1">DEMO DATA</text>
    <text x="32" y="286" fill="#ffffff" font-family="system-ui,sans-serif" font-size="28" font-weight="800">${escaped.slice(0, 32)}</text>
    <text x="32" y="318" fill="rgba(255,255,255,0.82)" font-family="system-ui,sans-serif" font-size="14" font-weight="600">Nintendo Switch eShop Sample Listing</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const RAW_DEMO_GAMES: RawDemoGame[] = [
  {
    id: 'demo-zelda-totk',
    slug: 'the-legend-of-zelda-tears-of-the-kingdom',
    title: 'The Legend of Zelda: Tears of the Kingdom',
    description:
      'An epic adventure across the land and skies of Hyrule awaits. Harness Link’s new abilities to build, fuse, and explore a vast world filled with floating islands and hidden depths.',
    coverImage: makeCoverSvg('Zelda: Tears of the Kingdom', '#1f6f5b', '#0d2b2a'),
    publisher: 'Nintendo',
    developer: 'Nintendo EPD',
    genres: ['Action', 'Adventure'],
    platform: 'Nintendo Switch',
    releaseDate: '2023-05-12',
    popularityScore: 99,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-001',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 69.99,
      currentPrice: 49.99,
      saleStart: daysAgo(3),
      saleEnd: daysFromNow(8),
      lastCheckedAt: hoursAgo(1),
      history: [
        { daysAgo: 210, price: 69.99, originalPrice: 69.99 },
        { daysAgo: 150, price: 59.99, originalPrice: 69.99 },
        { daysAgo: 130, price: 69.99, originalPrice: 69.99 },
        { daysAgo: 70, price: 48.99, originalPrice: 69.99 },
        { daysAgo: 55, price: 69.99, originalPrice: 69.99 },
        { daysAgo: 3, price: 49.99, originalPrice: 69.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-001',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 3490,
      currentPrice: 2690,
      saleStart: daysAgo(3),
      saleEnd: daysFromNow(8),
      lastCheckedAt: hoursAgo(1),
      history: [
        { daysAgo: 90, price: 3490, originalPrice: 3490 },
        { daysAgo: 45, price: 2990, originalPrice: 3490 },
        { daysAgo: 25, price: 3490, originalPrice: 3490 },
        { daysAgo: 3, price: 2690, originalPrice: 3490 },
      ],
    },
  },
  {
    id: 'demo-hollow-knight',
    slug: 'hollow-knight',
    title: 'Hollow Knight',
    description:
      'Forge your own path in Hollow Knight! An epic action adventure through a vast ruined kingdom of insects and heroes.',
    coverImage: makeCoverSvg('Hollow Knight', '#3b4a7a', '#101629'),
    publisher: 'Team Cherry',
    developer: 'Team Cherry',
    genres: ['Action', 'Adventure', 'Indie'],
    platform: 'Nintendo Switch',
    releaseDate: '2018-06-12',
    popularityScore: 95,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-002',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 14.99,
      currentPrice: 7.49,
      saleStart: daysAgo(2),
      saleEnd: daysFromNow(11),
      lastCheckedAt: hoursAgo(1),
      history: [
        { daysAgo: 300, price: 14.99, originalPrice: 14.99 },
        { daysAgo: 220, price: 7.49, originalPrice: 14.99 },
        { daysAgo: 180, price: 14.99, originalPrice: 14.99 },
        { daysAgo: 90, price: 9.99, originalPrice: 14.99 },
        { daysAgo: 60, price: 14.99, originalPrice: 14.99 },
        { daysAgo: 2, price: 7.49, originalPrice: 14.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-002',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 750,
      currentPrice: 375,
      saleStart: daysAgo(2),
      saleEnd: daysFromNow(11),
      lastCheckedAt: hoursAgo(1),
      history: [
        { daysAgo: 60, price: 750, originalPrice: 750 },
        { daysAgo: 30, price: 499, originalPrice: 750 },
        { daysAgo: 15, price: 750, originalPrice: 750 },
        { daysAgo: 2, price: 375, originalPrice: 750 },
      ],
    },
  },
  {
    id: 'demo-hades',
    slug: 'hades',
    title: 'Hades',
    description:
      'Defy the god of the dead as you hack and slash out of the Underworld in this rogue-like dungeon crawler from the creators of Bastion and Transistor.',
    coverImage: makeCoverSvg('Hades', '#b82424', '#2a0d12'),
    publisher: 'Supergiant Games',
    developer: 'Supergiant Games',
    genres: ['Action', 'RPG', 'Indie'],
    platform: 'Nintendo Switch',
    releaseDate: '2020-09-17',
    popularityScore: 93,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-003',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 24.99,
      currentPrice: 8.74,
      saleStart: daysAgo(1),
      saleEnd: daysFromNow(5),
      lastCheckedAt: hoursAgo(2),
      history: [
        { daysAgo: 240, price: 24.99, originalPrice: 24.99 },
        { daysAgo: 170, price: 12.49, originalPrice: 24.99 },
        { daysAgo: 120, price: 24.99, originalPrice: 24.99 },
        { daysAgo: 65, price: 9.99, originalPrice: 24.99 },
        { daysAgo: 40, price: 24.99, originalPrice: 24.99 },
        { daysAgo: 1, price: 8.74, originalPrice: 24.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-003',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 1295,
      currentPrice: 595,
      saleStart: daysAgo(1),
      saleEnd: daysFromNow(5),
      lastCheckedAt: hoursAgo(2),
      history: [
        { daysAgo: 90, price: 1295, originalPrice: 1295 },
        { daysAgo: 45, price: 695, originalPrice: 1295 },
        { daysAgo: 20, price: 1295, originalPrice: 1295 },
        { daysAgo: 1, price: 595, originalPrice: 1295 },
      ],
    },
  },
  {
    id: 'demo-mario-wonder',
    slug: 'super-mario-bros-wonder',
    title: 'Super Mario Bros. Wonder',
    description:
      'Classic Mario side-scrolling gameplay is turned on its head with the addition of Wonder Flowers that unlock unpredictable, game-changing moments.',
    coverImage: makeCoverSvg('Super Mario Bros. Wonder', '#e60012', '#6b0710'),
    publisher: 'Nintendo',
    developer: 'Nintendo EPD',
    genres: ['Platformer', 'Action'],
    platform: 'Nintendo Switch',
    releaseDate: '2023-10-20',
    popularityScore: 96,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-004',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 59.99,
      currentPrice: 59.99,
      lastCheckedAt: hoursAgo(2),
      history: [
        { daysAgo: 260, price: 59.99, originalPrice: 59.99 },
        { daysAgo: 170, price: 41.99, originalPrice: 59.99 },
        { daysAgo: 155, price: 59.99, originalPrice: 59.99 },
        { daysAgo: 80, price: 44.99, originalPrice: 59.99 },
        { daysAgo: 65, price: 59.99, originalPrice: 59.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-004',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 2990,
      currentPrice: 2990,
      lastCheckedAt: hoursAgo(2),
      history: [
        { daysAgo: 80, price: 2990, originalPrice: 2990 },
        { daysAgo: 40, price: 2390, originalPrice: 2990 },
        { daysAgo: 25, price: 2990, originalPrice: 2990 },
      ],
    },
  },
  {
    id: 'demo-persona-5-royal',
    slug: 'persona-5-royal',
    title: 'Persona 5 Royal',
    description:
      'Don the mask of Joker and join the Phantom Thieves of Hearts. Break free from the chains of modern society and stage grand heists to infiltrate the minds of the corrupt.',
    coverImage: makeCoverSvg('Persona 5 Royal', '#d61c2e', '#1a1114'),
    publisher: 'SEGA',
    developer: 'ATLUS',
    genres: ['RPG', 'Adventure'],
    platform: 'Nintendo Switch',
    releaseDate: '2022-10-21',
    popularityScore: 92,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-005',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 59.99,
      currentPrice: 23.99,
      saleStart: daysAgo(4),
      saleEnd: daysFromNow(6),
      lastCheckedAt: hoursAgo(1),
      history: [
        { daysAgo: 320, price: 59.99, originalPrice: 59.99 },
        { daysAgo: 240, price: 29.99, originalPrice: 59.99 },
        { daysAgo: 180, price: 59.99, originalPrice: 59.99 },
        { daysAgo: 100, price: 23.99, originalPrice: 59.99 },
        { daysAgo: 70, price: 59.99, originalPrice: 59.99 },
        { daysAgo: 4, price: 23.99, originalPrice: 59.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-005',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 2690,
      currentPrice: 1076,
      saleStart: daysAgo(4),
      saleEnd: daysFromNow(6),
      lastCheckedAt: hoursAgo(1),
      history: [
        { daysAgo: 85, price: 2690, originalPrice: 2690 },
        { daysAgo: 50, price: 1345, originalPrice: 2690 },
        { daysAgo: 25, price: 2690, originalPrice: 2690 },
        { daysAgo: 4, price: 1076, originalPrice: 2690 },
      ],
    },
  },
  {
    id: 'demo-celeste',
    slug: 'celeste',
    title: 'Celeste',
    description:
      'Help Madeline survive her inner demons on her journey to the top of Celeste Mountain in this super-tight, hand-crafted platformer.',
    coverImage: makeCoverSvg('Celeste', '#6a4c93', '#1d1e3c'),
    publisher: 'Maddy Makes Games',
    developer: 'Extremely OK Games',
    genres: ['Platformer', 'Indie'],
    platform: 'Nintendo Switch',
    releaseDate: '2018-01-25',
    popularityScore: 88,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-006',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 19.99,
      currentPrice: 4.99,
      saleStart: daysAgo(2),
      saleEnd: daysFromNow(9),
      lastCheckedAt: hoursAgo(3),
      history: [
        { daysAgo: 280, price: 19.99, originalPrice: 19.99 },
        { daysAgo: 200, price: 4.99, originalPrice: 19.99 },
        { daysAgo: 150, price: 19.99, originalPrice: 19.99 },
        { daysAgo: 80, price: 9.99, originalPrice: 19.99 },
        { daysAgo: 40, price: 19.99, originalPrice: 19.99 },
        { daysAgo: 2, price: 4.99, originalPrice: 19.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-006',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 995,
      currentPrice: 248,
      saleStart: daysAgo(2),
      saleEnd: daysFromNow(9),
      lastCheckedAt: hoursAgo(3),
      history: [
        { daysAgo: 60, price: 995, originalPrice: 995 },
        { daysAgo: 30, price: 497, originalPrice: 995 },
        { daysAgo: 10, price: 995, originalPrice: 995 },
        { daysAgo: 2, price: 248, originalPrice: 995 },
      ],
    },
  },
  {
    id: 'demo-monster-hunter-rise',
    slug: 'monster-hunter-rise',
    title: 'Monster Hunter Rise',
    description:
      'Rise to the challenge and join the hunt! Battle fearsome monsters and use Wirebugs to traverse vertically across rich ecosystems.',
    coverImage: makeCoverSvg('Monster Hunter Rise', '#2563eb', '#0f172a'),
    publisher: 'CAPCOM',
    developer: 'CAPCOM',
    genres: ['Action', 'RPG'],
    platform: 'Nintendo Switch',
    releaseDate: '2021-03-26',
    popularityScore: 91,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-007',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 39.99,
      currentPrice: 9.99,
      saleStart: daysAgo(5),
      saleEnd: daysFromNow(4),
      lastCheckedAt: hoursAgo(2),
      history: [
        { daysAgo: 300, price: 39.99, originalPrice: 39.99 },
        { daysAgo: 210, price: 15.99, originalPrice: 39.99 },
        { daysAgo: 160, price: 39.99, originalPrice: 39.99 },
        { daysAgo: 90, price: 9.99, originalPrice: 39.99 },
        { daysAgo: 60, price: 39.99, originalPrice: 39.99 },
        { daysAgo: 5, price: 9.99, originalPrice: 39.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-007',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 1850,
      currentPrice: 647,
      saleStart: daysAgo(5),
      saleEnd: daysFromNow(4),
      lastCheckedAt: hoursAgo(2),
      history: [
        { daysAgo: 75, price: 1850, originalPrice: 1850 },
        { daysAgo: 40, price: 925, originalPrice: 1850 },
        { daysAgo: 18, price: 1850, originalPrice: 1850 },
        { daysAgo: 5, price: 647, originalPrice: 1850 },
      ],
    },
  },
  {
    id: 'demo-stardew-valley',
    slug: 'stardew-valley',
    title: 'Stardew Valley',
    description:
      'You’ve inherited your grandfather’s old farm plot in Stardew Valley. Armed with hand-me-down tools and a few coins, begin your new life.',
    coverImage: makeCoverSvg('Stardew Valley', '#15803d', '#14532d'),
    publisher: 'ConcernedApe',
    developer: 'ConcernedApe',
    genres: ['Simulation', 'RPG', 'Indie'],
    platform: 'Nintendo Switch',
    releaseDate: '2017-10-05',
    popularityScore: 94,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-008',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 14.99,
      currentPrice: 14.99,
      lastCheckedAt: hoursAgo(4),
      history: [
        { daysAgo: 200, price: 14.99, originalPrice: 14.99 },
        { daysAgo: 110, price: 9.99, originalPrice: 14.99 },
        { daysAgo: 95, price: 14.99, originalPrice: 14.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-008',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 699,
      currentPrice: 699,
      lastCheckedAt: hoursAgo(4),
      history: [
        { daysAgo: 40, price: 699, originalPrice: 699 },
        { daysAgo: 10, price: 699, originalPrice: 699 },
      ],
    },
  },
  {
    id: 'demo-mario-kart-8',
    slug: 'mario-kart-8-deluxe',
    title: 'Mario Kart 8 Deluxe',
    description:
      'Hit the road with the definitive version of Mario Kart 8 and play anytime, anywhere with up to 48 tracks and a revamped Battle Mode.',
    coverImage: makeCoverSvg('Mario Kart 8 Deluxe', '#dc2626', '#1e3a8a'),
    publisher: 'Nintendo',
    developer: 'Nintendo EPD',
    genres: ['Racing', 'Multiplayer'],
    platform: 'Nintendo Switch',
    releaseDate: '2017-04-28',
    popularityScore: 98,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-009',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 59.99,
      currentPrice: 41.99,
      saleStart: daysAgo(1),
      saleEnd: daysFromNow(10),
      lastCheckedAt: hoursAgo(1),
      history: [
        { daysAgo: 310, price: 59.99, originalPrice: 59.99 },
        { daysAgo: 200, price: 39.99, originalPrice: 59.99 },
        { daysAgo: 170, price: 59.99, originalPrice: 59.99 },
        { daysAgo: 95, price: 47.99, originalPrice: 59.99 },
        { daysAgo: 70, price: 59.99, originalPrice: 59.99 },
        { daysAgo: 1, price: 41.99, originalPrice: 59.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-009',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 2990,
      currentPrice: 2093,
      saleStart: daysAgo(1),
      saleEnd: daysFromNow(10),
      lastCheckedAt: hoursAgo(1),
      history: [
        { daysAgo: 65, price: 2990, originalPrice: 2990 },
        { daysAgo: 35, price: 2390, originalPrice: 2990 },
        { daysAgo: 14, price: 2990, originalPrice: 2990 },
        { daysAgo: 1, price: 2093, originalPrice: 2990 },
      ],
    },
  },
  {
    id: 'demo-metroid-prime-remastered',
    slug: 'metroid-prime-remastered',
    title: 'Metroid Prime Remastered',
    description:
      'Intergalactic bounty hunter Samus Aran receives a distress signal from a wrecked frigate in orbit around planet Tallon IV.',
    coverImage: makeCoverSvg('Metroid Prime Remastered', '#c2410c', '#18181b'),
    publisher: 'Nintendo',
    developer: 'Retro Studios',
    genres: ['Action', 'Adventure', 'Shooter'],
    platform: 'Nintendo Switch',
    releaseDate: '2023-02-08',
    popularityScore: 86,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-010',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 39.99,
      currentPrice: 31.99,
      saleStart: daysAgo(2),
      saleEnd: daysFromNow(7),
      lastCheckedAt: hoursAgo(2),
      history: [
        { daysAgo: 10, price: 39.99, originalPrice: 39.99 },
        { daysAgo: 2, price: 31.99, originalPrice: 39.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-010',
      availabilityStatus: 'UNLISTED',
      originalPrice: null,
      currentPrice: null,
      lastCheckedAt: hoursAgo(2),
      history: [],
    },
  },
  {
    id: 'demo-pokemon-unite',
    slug: 'pokemon-unite',
    title: 'Pokémon UNITE',
    description:
      'Team up and take down the opposition in Pokémon’s first 5-on-5 strategic team battle game. Free to start on Nintendo Switch.',
    coverImage: makeCoverSvg('Pokemon UNITE', '#7c3aed', '#1e1b4b'),
    publisher: 'The Pokémon Company',
    developer: 'TiMi Studio Group',
    genres: ['Action', 'Strategy', 'Multiplayer'],
    platform: 'Nintendo Switch',
    releaseDate: '2021-07-21',
    popularityScore: 89,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-011',
      availabilityStatus: 'FREE',
      originalPrice: 0,
      currentPrice: 0,
      lastCheckedAt: hoursAgo(3),
      history: [
        { daysAgo: 180, price: 0, originalPrice: 0 },
        { daysAgo: 90, price: 0, originalPrice: 0 },
        { daysAgo: 5, price: 0, originalPrice: 0 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-011',
      availabilityStatus: 'FREE',
      originalPrice: 0,
      currentPrice: 0,
      lastCheckedAt: hoursAgo(3),
      history: [
        { daysAgo: 45, price: 0, originalPrice: 0 },
        { daysAgo: 20, price: 0, originalPrice: 0 },
        { daysAgo: 5, price: 0, originalPrice: 0 },
      ],
    },
  },
  {
    id: 'demo-sea-of-stars',
    slug: 'sea-of-stars',
    title: 'Sea of Stars',
    description:
      'A turn-based RPG inspired by the classics. Tells the story of two Children of the Solstice who combine the powers of the sun and moon.',
    coverImage: makeCoverSvg('Sea of Stars', '#0284c7', '#0c4a6e'),
    publisher: 'Sabotage Studio',
    developer: 'Sabotage Studio',
    genres: ['RPG', 'Indie', 'Adventure'],
    platform: 'Nintendo Switch',
    releaseDate: '2023-08-29',
    popularityScore: 84,
    us: {
      region: 'US',
      regionalGameId: 'DEMO-US-012',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 34.99,
      currentPrice: 24.49,
      saleStart: daysAgo(1),
      saleEnd: daysFromNow(12),
      lastCheckedAt: hoursAgo(1),
      history: [
        { daysAgo: 210, price: 34.99, originalPrice: 34.99 },
        { daysAgo: 140, price: 24.49, originalPrice: 34.99 },
        { daysAgo: 90, price: 34.99, originalPrice: 34.99 },
        { daysAgo: 45, price: 22.74, originalPrice: 34.99 },
        { daysAgo: 20, price: 34.99, originalPrice: 34.99 },
        { daysAgo: 1, price: 24.49, originalPrice: 34.99 },
      ],
    },
    ph: {
      region: 'PH',
      regionalGameId: 'DEMO-PH-012',
      availabilityStatus: 'AVAILABLE',
      originalPrice: 1650,
      currentPrice: 1155,
      saleStart: daysAgo(1),
      saleEnd: daysFromNow(12),
      lastCheckedAt: hoursAgo(1),
      history: [
        { daysAgo: 60, price: 1650, originalPrice: 1650 },
        { daysAgo: 30, price: 1290, originalPrice: 1650 },
        { daysAgo: 14, price: 1650, originalPrice: 1650 },
        { daysAgo: 1, price: 1155, originalPrice: 1650 },
      ],
    },
  },
];

function buildSnapshot(raw: RawDemoListing | null, gameId: string): RegionalPriceSnapshot | null {
  if (!raw) return null;
  const currency = raw.region === 'US' ? 'USD' : 'PHP';
  const prices = raw.history.map((h) => h.price);
  const historicalLowest = prices.length > 0 ? Math.min(...prices) : raw.currentPrice;
  const historicalHighest = prices.length > 0 ? Math.max(...prices) : raw.originalPrice;
  const discountPercentage = computeDiscountPercentage(raw.originalPrice, raw.currentPrice);
  const isAtAllTimeLow =
    raw.currentPrice !== null &&
    historicalLowest !== null &&
    raw.history.length >= 3 &&
    raw.currentPrice <= historicalLowest;
  const isNearAllTimeLow =
    raw.currentPrice !== null &&
    historicalLowest !== null &&
    historicalLowest > 0 &&
    raw.history.length >= 3 &&
    raw.currentPrice <= historicalLowest * 1.08;

  return {
    listingId: `${gameId}-${raw.region.toLowerCase()}`,
    region: raw.region,
    regionalGameId: raw.regionalGameId,
    storeUrl: null,
    availabilityStatus: raw.availabilityStatus,
    currency,
    originalPrice: raw.originalPrice,
    currentPrice: raw.currentPrice,
    discountPercentage,
    saleStart: raw.saleStart ?? null,
    saleEnd: raw.saleEnd ?? null,
    lastCheckedAt: raw.lastCheckedAt,
    historicalLowest,
    historicalHighest,
    historyPointCount: raw.history.length,
    isAtAllTimeLow,
    isNearAllTimeLow,
  };
}

export const DEMO_GAMES: GameSummary[] = RAW_DEMO_GAMES.map((raw) => {
  const us = buildSnapshot(raw.us, raw.id);
  const ph = buildSnapshot(raw.ph, raw.id);
  const comparison = compareRegionalPrices(
    us,
    ph,
    DEMO_EXCHANGE_RATE.rate,
    DEMO_EXCHANGE_RATE.recordedAt,
  );
  // Evaluate deal score on the cheaper available region (or whichever region has sufficient history)
  const primarySnapshot =
    comparison.cheapestRegion === 'PH'
      ? ph
      : comparison.cheapestRegion === 'US'
        ? us
        : us ?? ph;
  const dealEvaluation = evaluateDealScore(primarySnapshot);
  const lastUpdatedAt =
    us && ph
      ? new Date(us.lastCheckedAt) > new Date(ph.lastCheckedAt)
        ? us.lastCheckedAt
        : ph.lastCheckedAt
      : us?.lastCheckedAt ?? ph?.lastCheckedAt ?? NOW.toISOString();

  return {
    id: raw.id,
    slug: raw.slug,
    title: raw.title,
    description: raw.description,
    coverImage: raw.coverImage,
    publisher: raw.publisher,
    developer: raw.developer,
    genres: raw.genres,
    platform: raw.platform,
    releaseDate: raw.releaseDate,
    popularityScore: raw.popularityScore,
    isDemoData: true,
    us,
    ph,
    comparison,
    dealEvaluation,
    lastUpdatedAt,
  };
});

export function getDemoPriceHistory(
  gameId: string,
  region: RegionCode,
  range: HistoryRange,
): GamePriceHistoryResponse {
  const rawGame = RAW_DEMO_GAMES.find((g) => g.id === gameId);
  const listing = region === 'US' ? rawGame?.us : rawGame?.ph;
  const currency = region === 'US' ? 'USD' : 'PHP';

  if (!listing || listing.history.length === 0) {
    return {
      gameId,
      region,
      currency,
      range,
      points: [],
      historicalLowest: null,
      historicalHighest: null,
      currentPrice: listing?.currentPrice ?? null,
      hasLimitedHistory: true,
      trackingStartedAt: null,
      isDemoData: true,
    };
  }

  const rangeDaysMap: Record<HistoryRange, number | null> = {
    '7d': 7,
    '30d': 30,
    '3m': 90,
    '6m': 180,
    '1y': 365,
    all: null,
  };

  const maxDays = rangeDaysMap[range];
  const allPoints: PriceHistoryPoint[] = listing.history
    .slice()
    .sort((a, b) => b.daysAgo - a.daysAgo)
    .map((pt, idx) => ({
      id: `${gameId}-${region}-${idx}`,
      region,
      price: pt.price,
      originalPrice: pt.originalPrice,
      discountPercentage: computeDiscountPercentage(pt.originalPrice, pt.price),
      currency,
      recordedAt: daysAgo(pt.daysAgo),
      isDemoData: true,
    }));

  const filteredPoints =
    maxDays === null
      ? allPoints
      : allPoints.filter(
          (pt) => NOW.getTime() - new Date(pt.recordedAt).getTime() <= maxDays * 86400 * 1000,
        );

  const visiblePoints = filteredPoints.length > 0 ? filteredPoints : allPoints.slice(-1);
  const allPrices = allPoints.map((p) => p.price);

  return {
    gameId,
    region,
    currency,
    range,
    points: visiblePoints,
    historicalLowest: Math.min(...allPrices),
    historicalHighest: Math.max(...allPrices),
    currentPrice: listing.currentPrice,
    hasLimitedHistory: allPoints.length < 3,
    trackingStartedAt: allPoints[0]?.recordedAt ?? null,
    isDemoData: true,
  };
}

export const DEMO_GENRES = Array.from(
  new Set(DEMO_GAMES.flatMap((g) => g.genres)),
).sort();
