import { describe, expect, it } from 'vitest';
import { assertAllowedExternalUrl } from '../providers/types.js';
import { canonicalizeGameKey, slugifyGameTitle } from '../services/eshopSyncService.js';

describe('Stage 3 Provider Security & Cross-Region Matching', () => {
  it('allows only allowlisted HTTPS Nintendo and ExchangeRate hosts (SSRF protection)', () => {
    expect(() =>
      assertAllowedExternalUrl('https://api.ec.nintendo.com/v1/price?country=PH&lang=en&ids=123'),
    ).not.toThrow();
    expect(() =>
      assertAllowedExternalUrl('https://search.nintendo.jp/nintendo_soft_ph/search.json'),
    ).not.toThrow();
    expect(() =>
      assertAllowedExternalUrl('https://U3B6GR4UA3-dsn.algolia.net/1/indexes/store_game_en_us/query'),
    ).not.toThrow();
    expect(() =>
      assertAllowedExternalUrl('https://open.er-api.com/v6/latest/USD'),
    ).not.toThrow();

    // Block internal metadata/localhost/non-HTTPS/arbitrary hosts
    expect(() => assertAllowedExternalUrl('http://api.ec.nintendo.com/v1/price')).toThrow();
    expect(() => assertAllowedExternalUrl('https://169.254.169.254/latest/meta-data/')).toThrow();
    expect(() => assertAllowedExternalUrl('https://localhost:5432/')).toThrow();
    expect(() => assertAllowedExternalUrl('https://evil.example.com/payload.json')).toThrow();
  });

  it('matches US and PH game titles cleanly despite trademark symbols while separating Switch 1 & 2', () => {
    const usKey = canonicalizeGameKey(
      'The Legend of Zelda™: Tears of the Kingdom',
      'Nintendo Switch',
    );
    const phKey = canonicalizeGameKey(
      'The Legend of Zelda: Tears of the Kingdom',
      'Nintendo Switch',
    );
    expect(usKey).toBe(phKey);

    const sw2Key = canonicalizeGameKey(
      'The Legend of Zelda: Tears of the Kingdom – Nintendo Switch 2 Edition',
      'Nintendo Switch 2',
    );
    expect(sw2Key).not.toBe(usKey);
    expect(sw2Key).toContain('::switch2');
  });

  it('generates clean URL-safe slugs', () => {
    expect(slugifyGameTitle('Pokémon™ Legends: Z-A', 'Nintendo Switch')).toBe(
      'pokemon-legends-z-a',
    );
    expect(slugifyGameTitle('Mario Kart World', 'Nintendo Switch 2')).toBe(
      'mario-kart-world-switch-2',
    );
  });
});
