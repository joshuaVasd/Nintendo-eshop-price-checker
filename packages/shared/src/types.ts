export type RegionCode = 'US' | 'PH';

export type CurrencyCode = 'USD' | 'PHP';

export type AvailabilityStatus = 'AVAILABLE' | 'UNAVAILABLE' | 'UNLISTED' | 'PREORDER' | 'FREE';

export type DealScoreClassification =
  | 'EXCELLENT_DEAL'
  | 'GOOD_DEAL'
  | 'AVERAGE_DISCOUNT'
  | 'NOT_A_GOOD_DEAL'
  | 'INSUFFICIENT_DATA';

export type HistoryRange = '7d' | '30d' | '3m' | '6m' | '1y' | 'all';

export type NotificationType =
  | 'PRICE_DROP'
  | 'TARGET_PRICE_REACHED'
  | 'NEW_DISCOUNT'
  | 'SYSTEM';

export interface RegionalPriceSnapshot {
  listingId: string;
  region: RegionCode;
  regionalGameId: string;
  storeUrl: string | null;
  availabilityStatus: AvailabilityStatus;
  currency: CurrencyCode;
  originalPrice: number | null;
  currentPrice: number | null;
  discountPercentage: number;
  saleStart: string | null;
  saleEnd: string | null;
  lastCheckedAt: string;
  historicalLowest: number | null;
  historicalHighest: number | null;
  historyPointCount: number;
  isAtAllTimeLow: boolean;
  isNearAllTimeLow: boolean;
}

export interface RegionalComparisonResult {
  cheapestRegion: RegionCode | 'EQUAL' | null;
  usAvailable: boolean;
  phAvailable: boolean;
  availableInBoth: boolean;
  usPriceUsd: number | null;
  phPricePhp: number | null;
  /** Converted US price in PHP using the active USD->PHP rate (never replaces actual PH price). */
  usConvertedToPhp: number | null;
  /** Converted PH price in USD using the active USD->PHP rate (never replaces actual US price). */
  phConvertedToUsd: number | null;
  /** Positive savings in PHP when buying from the cheaper region vs the pricier region. */
  savingsPhp: number | null;
  /** Positive savings in USD when buying from the cheaper region vs the pricier region. */
  savingsUsd: number | null;
  /** Percentage saved by choosing the cheaper region (0-100). */
  savingsPercentage: number | null;
  exchangeRateUsed: number;
  exchangeRateRecordedAt: string;
}

export interface DealEvaluation {
  classification: DealScoreClassification;
  label: string;
  reason: string;
  dataPointsCount: number;
  hasSufficientHistory: boolean;
  region: RegionCode | null;
  currentPrice: number | null;
  historicalLowest: number | null;
  historicalHighest: number | null;
  percentAboveAllTimeLow: number | null;
}

export interface GameSummary {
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
  isDemoData?: boolean;
  us: RegionalPriceSnapshot | null;
  ph: RegionalPriceSnapshot | null;
  comparison: RegionalComparisonResult;
  dealEvaluation: DealEvaluation;
  lastUpdatedAt: string;
}

export interface PriceHistoryPoint {
  id: string;
  region: RegionCode;
  price: number;
  originalPrice: number;
  discountPercentage: number;
  currency: CurrencyCode;
  recordedAt: string;
  isDemoData?: boolean;
}

export interface GamePriceHistoryResponse {
  gameId: string;
  region: RegionCode;
  currency: CurrencyCode;
  range: HistoryRange;
  points: PriceHistoryPoint[];
  historicalLowest: number | null;
  historicalHighest: number | null;
  currentPrice: number | null;
  hasLimitedHistory: boolean;
  trackingStartedAt: string | null;
  isDemoData?: boolean;
}

export interface ExchangeRateInfo {
  baseCurrency: 'USD';
  targetCurrency: 'PHP';
  rate: number;
  provider: string;
  recordedAt: string;
  isDemoData?: boolean;
}

export interface WishlistItem {
  id: string;
  gameId: string;
  game: GameSummary;
  createdAt: string;
}

export interface PriceAlertItem {
  id: string;
  gameId: string;
  gameTitle: string;
  gameCoverImage: string;
  regionalListingId: string;
  region: RegionCode;
  currency: CurrencyCode;
  targetPrice: number;
  currentPrice: number | null;
  enabled: boolean;
  triggered: boolean;
  createdAt: string;
}

export interface UserNotification {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  gameId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationPreferences {
  inAppEnabled: boolean;
  emailEnabled: boolean;
  priceDropAlerts: boolean;
  targetPriceAlerts: boolean;
  newDiscountAlerts: boolean;
  preferredDisplayCurrency: CurrencyCode;
  defaultRegion: RegionCode;
}

export interface UserProfile {
  id: string;
  username: string;
  email: string;
  role: 'USER' | 'ADMIN';
  createdAt: string;
  preferences: NotificationPreferences;
}

export type GameSortOption =
  | 'price_asc'
  | 'price_desc'
  | 'discount_desc'
  | 'recently_updated'
  | 'title_asc'
  | 'price_diff_desc'
  | 'cheapest_region';

export interface GameFilterParams {
  q?: string;
  region?: RegionCode | 'ALL';
  discountedOnly?: boolean;
  freeOnly?: boolean;
  maxPrice?: number;
  maxPriceCurrency?: CurrencyCode;
  minDiscount?: number;
  genre?: string;
  cheapestRegion?: RegionCode | 'ALL';
  availableInBoth?: boolean;
  atHistoricalLow?: boolean;
  sort?: GameSortOption;
  page?: number;
  pageSize?: number;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  isDemoData?: boolean;
}
