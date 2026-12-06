import { describe, expect, it } from 'vitest';
import request from 'supertest';
import type { PrismaClient } from '@prisma/client';
import { createApp } from '../app.js';
import type { AuthenticatedUser, SessionResolver } from '../middleware/security.js';

/**
 * In-memory relational store implementing the exact Prisma delegate methods
 * used by GameService, UserService, and AdminRoutes so we can exercise the
 * real Express middleware, Zod validators, UserService ownership queries,
 * and route handlers deterministically without requiring a live Postgres daemon.
 */
function createTestDatabase() {
  const users = new Map<
    string,
    {
      id: string;
      name: string;
      username: string;
      email: string;
      role: 'USER' | 'ADMIN';
      passwordHash: string; // Stored strictly internal; must NEVER leak
      createdAt: Date;
    }
  >([
    [
      'user-a',
      {
        id: 'user-a',
        name: 'Alice Tester',
        username: 'alice_test',
        email: 'alice.test@example.invalid',
        role: 'USER',
        passwordHash: 'scrypt$secret_hash_alice_never_expose',
        createdAt: new Date('2026-12-01T00:00:00Z'),
      },
    ],
    [
      'user-b',
      {
        id: 'user-b',
        name: 'Bob Tester',
        username: 'bob_test',
        email: 'bob.test@example.invalid',
        role: 'USER',
        passwordHash: 'scrypt$secret_hash_bob_never_expose',
        createdAt: new Date('2026-12-02T00:00:00Z'),
      },
    ],
    [
      'user-admin',
      {
        id: 'user-admin',
        name: 'Admin Tester',
        username: 'admin_test',
        email: 'admin.test@example.invalid',
        role: 'ADMIN',
        passwordHash: 'scrypt$secret_hash_admin_never_expose',
        createdAt: new Date('2026-12-01T00:00:00Z'),
      },
    ],
  ]);

  const prefs = new Map<
    string,
    {
      userId: string;
      inAppEnabled: boolean;
      emailEnabled: boolean;
      priceDropAlerts: boolean;
      targetPriceAlerts: boolean;
      newDiscountAlerts: boolean;
      preferredDisplayCurrency: 'USD' | 'PHP';
      defaultRegion: 'US' | 'PH';
    }
  >();

  const games = [
    {
      id: 'game-zelda',
      slug: 'zelda-totk',
      title: 'The Legend of Zelda: Tears of the Kingdom',
      description: 'Action adventure across Hyrule.',
      coverImage: 'https://assets.nintendo.com/test/zelda.jpg',
      publisher: 'Nintendo',
      developer: 'Nintendo EPD',
      genres: ['Action', 'Adventure'],
      platform: 'Nintendo Switch',
      releaseDate: new Date('2023-05-12T00:00:00Z'),
      popularityScore: 99,
      updatedAt: new Date('2026-12-06T00:00:00Z'),
      regionalListings: [
        {
          id: 'listing-zelda-us',
          gameId: 'game-zelda',
          region: 'US',
          regionalGameId: '70010000063714',
          storeUrl: 'https://www.nintendo.com/us/store/products/zelda/',
          availabilityStatus: 'AVAILABLE',
          currentPrice: {
            originalPrice: 69.99,
            currentPrice: 49.99,
            currency: 'USD',
            discountPercentage: 29,
            saleStart: null,
            saleEnd: null,
            lastCheckedAt: new Date('2026-12-06T00:00:00Z'),
          },
        },
        {
          id: 'listing-zelda-ph',
          gameId: 'game-zelda',
          region: 'PH',
          regionalGameId: '70010000108820',
          storeUrl: 'https://ec.nintendo.com/PH/en/titles/70010000108820',
          availabilityStatus: 'AVAILABLE',
          currentPrice: {
            originalPrice: 3490,
            currentPrice: 2690,
            currency: 'PHP',
            discountPercentage: 23,
            saleStart: null,
            saleEnd: null,
            lastCheckedAt: new Date('2026-12-06T00:00:00Z'),
          },
        },
      ],
    },
  ];

  const wishlists: Array<{ id: string; userId: string; gameId: string; createdAt: Date }> = [];
  const priceAlerts: Array<{
    id: string;
    userId: string;
    regionalListingId: string;
    targetPrice: number;
    enabled: boolean;
    createdAt: Date;
  }> = [];
  const notifications: Array<{
    id: string;
    userId: string;
    gameId: string | null;
    notificationType: 'PRICE_DROP' | 'TARGET_PRICE_REACHED' | 'NEW_DISCOUNT' | 'SYSTEM';
    title: string;
    message: string;
    isRead: boolean;
    createdAt: Date;
  }> = [
    {
      id: 'notif-user-a-1',
      userId: 'user-a',
      gameId: 'game-zelda',
      notificationType: 'TARGET_PRICE_REACHED',
      title: 'Private Alert for Alice',
      message: 'Secret Alice-only price drop details',
      isRead: false,
      createdAt: new Date('2026-12-06T01:00:00Z'),
    },
    {
      id: 'notif-user-b-1',
      userId: 'user-b',
      gameId: 'game-zelda',
      notificationType: 'NEW_DISCOUNT',
      title: 'Private Alert for Bob',
      message: 'Secret Bob-only discount details',
      isRead: false,
      createdAt: new Date('2026-12-06T02:00:00Z'),
    },
  ];

  let idSeq = 1;
  let forceNextGameError = false;

  const db = {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => {
        const u = users.get(where.id);
        if (!u) return null;
        return {
          id: u.id,
          name: u.name,
          username: u.username,
          email: u.email,
          role: u.role,
          createdAt: u.createdAt,
          notificationPreferences: prefs.get(u.id) ?? null,
        };
      },
    },
    notificationPreference: {
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { userId: string };
        create: typeof prefs extends Map<string, infer V> ? V : never;
        update: Partial<typeof prefs extends Map<string, infer V> ? V : never>;
      }) => {
        const existing = prefs.get(where.userId);
        const next = existing ? { ...existing, ...update } : { ...create };
        prefs.set(where.userId, next);
        return next;
      },
    },
    game: {
      findMany: async () => {
        if (forceNextGameError) {
          forceNextGameError = false;
          throw new Error('PrismaClientKnownRequestError: secret_db_host=10.0.0.55 password=xyz');
        }
        return games;
      },
      findFirst: async ({ where }: { where: { OR?: Array<{ id?: string; slug?: string }> } }) => {
        const matchId = where.OR?.[0]?.id;
        const matchSlug = where.OR?.[1]?.slug;
        return games.find((g) => g.id === matchId || g.slug === matchSlug) ?? null;
      },
      findUnique: async ({ where }: { where: { id: string } }) =>
        games.find((g) => g.id === where.id) ?? null,
    },
    regionalListing: {
      findUnique: async ({
        where,
      }: {
        where: { gameId_region: { gameId: string; region: string } };
      }) => {
        const g = games.find((x) => x.id === where.gameId_region.gameId);
        return g?.regionalListings.find((l) => l.region === where.gameId_region.region) ?? null;
      },
    },
    priceHistory: {
      groupBy: async () => [],
      aggregate: async () => ({
        _min: { price: 2690, recordedAt: new Date('2026-11-15T00:00:00Z') },
        _max: { price: 3490 },
        _count: { _all: 3 },
      }),
      findMany: async () => [
        {
          id: 'ph-1',
          price: 3490,
          originalPrice: 3490,
          discountPercentage: 0,
          recordedAt: new Date('2026-11-15T00:00:00Z'),
        },
        {
          id: 'ph-2',
          price: 2690,
          originalPrice: 3490,
          discountPercentage: 23,
          recordedAt: new Date('2026-12-05T00:00:00Z'),
        },
      ],
    },
    exchangeRate: {
      findFirst: async () => ({
        baseCurrency: 'USD',
        targetCurrency: 'PHP',
        exchangeRate: 58.65,
        provider: 'exchangerate-api',
        recordedAt: new Date('2026-12-06T00:00:00Z'),
      }),
    },
    wishlist: {
      findMany: async ({ where }: { where: { userId: string } }) =>
        wishlists.filter((w) => w.userId === where.userId),
      upsert: async ({
        where,
        create,
      }: {
        where: { userId_gameId: { userId: string; gameId: string } };
        create: { userId: string; gameId: string };
      }) => {
        const found = wishlists.find(
          (w) => w.userId === where.userId_gameId.userId && w.gameId === where.userId_gameId.gameId,
        );
        if (found) return found;
        const item = { id: `wish-${idSeq++}`, ...create, createdAt: new Date() };
        wishlists.push(item);
        return item;
      },
      deleteMany: async ({ where }: { where: { userId: string; gameId: string } }) => {
        const before = wishlists.length;
        for (let i = wishlists.length - 1; i >= 0; i--) {
          if (wishlists[i].userId === where.userId && wishlists[i].gameId === where.gameId) {
            wishlists.splice(i, 1);
          }
        }
        return { count: before - wishlists.length };
      },
    },
    priceAlert: {
      findMany: async ({ where }: { where: { userId: string } }) =>
        priceAlerts
          .filter((a) => a.userId === where.userId)
          .map((a) => {
            const game = games[0];
            const listing = game.regionalListings.find((l) => l.id === a.regionalListingId)!;
            return {
              ...a,
              regionalListing: {
                region: listing.region,
                game: { id: game.id, title: game.title, coverImage: game.coverImage },
                currentPrice: listing.currentPrice,
              },
            };
          }),
      upsert: async ({
        where,
        create,
        update,
      }: {
        where: { userId_regionalListingId: { userId: string; regionalListingId: string } };
        create: { userId: string; regionalListingId: string; targetPrice: number; enabled: boolean };
        update: { targetPrice: number; enabled: boolean };
      }) => {
        const existing = priceAlerts.find(
          (a) =>
            a.userId === where.userId_regionalListingId.userId &&
            a.regionalListingId === where.userId_regionalListingId.regionalListingId,
        );
        if (existing) {
          existing.targetPrice = update.targetPrice;
          existing.enabled = update.enabled;
          return { id: existing.id };
        }
        const created = { id: `alert-${idSeq++}`, ...create, createdAt: new Date() };
        priceAlerts.push(created);
        return { id: created.id };
      },
      updateMany: async ({
        where,
        data,
      }: {
        where: { id: string; userId: string };
        data: { targetPrice?: number; enabled?: boolean };
      }) => {
        let count = 0;
        for (const a of priceAlerts) {
          if (a.id === where.id && a.userId === where.userId) {
            if (data.targetPrice !== undefined) a.targetPrice = data.targetPrice;
            if (data.enabled !== undefined) a.enabled = data.enabled;
            count++;
          }
        }
        return { count };
      },
      deleteMany: async ({ where }: { where: { id: string; userId: string } }) => {
        const before = priceAlerts.length;
        for (let i = priceAlerts.length - 1; i >= 0; i--) {
          if (priceAlerts[i].id === where.id && priceAlerts[i].userId === where.userId) {
            priceAlerts.splice(i, 1);
          }
        }
        return { count: before - priceAlerts.length };
      },
    },
    notification: {
      findMany: async ({ where }: { where: { userId: string } }) =>
        notifications.filter((n) => n.userId === where.userId),
      updateMany: async ({
        where,
        data,
      }: {
        where: { id?: string; userId: string; isRead?: boolean };
        data: { isRead: boolean };
      }) => {
        let count = 0;
        for (const n of notifications) {
          if (
            n.userId === where.userId &&
            (where.id === undefined || n.id === where.id) &&
            (where.isRead === undefined || n.isRead === where.isRead)
          ) {
            n.isRead = data.isRead;
            count++;
          }
        }
        return { count };
      },
    },
    backgroundJobLog: {
      findMany: async () => [],
    },
    providerStatus: {
      findMany: async () => [],
    },
  };

  return {
    db: db as unknown as PrismaClient,
    state: { wishlists, priceAlerts, notifications },
    triggerNextGameError: () => {
      forceNextGameError = true;
    },
  };
}

function createMockSessionStore() {
  const activeSessions = new Map<string, AuthenticatedUser>([
    [
      'sess-token-alice',
      { id: 'user-a', email: 'alice.test@example.invalid', username: 'alice_test', role: 'USER' },
    ],
    [
      'sess-token-bob',
      { id: 'user-b', email: 'bob.test@example.invalid', username: 'bob_test', role: 'USER' },
    ],
    [
      'sess-token-admin',
      { id: 'user-admin', email: 'admin.test@example.invalid', username: 'admin_test', role: 'ADMIN' },
    ],
  ]);

  const resolver: SessionResolver = async (req) => {
    const cookieHeader = req.headers.cookie || '';
    const match = cookieHeader.match(/better-auth\.session_token=([^;]+)/);
    if (!match) return null;
    return activeSessions.get(match[1]) ?? null;
  };

  return {
    resolver,
    revokeSession: (token: string) => activeSessions.delete(token),
  };
}

describe('Security Audit & User Data Isolation Suite', () => {
  it('blocks unauthenticated access to every private and admin endpoint', async () => {
    const { db } = createTestDatabase();
    const { resolver } = createMockSessionStore();
    const app = createApp({ db, sessionResolver: resolver, mountBetterAuth: false });

    const protectedRequests = [
      request(app).get('/api/me'),
      request(app).put('/api/settings/preferences').send({ emailEnabled: false }),
      request(app).get('/api/wishlist'),
      request(app).post('/api/wishlist').send({ gameId: 'game-zelda' }),
      request(app).delete('/api/wishlist/game-zelda'),
      request(app).get('/api/alerts'),
      request(app).post('/api/alerts').send({ gameId: 'game-zelda', region: 'PH', targetPrice: 2000 }),
      request(app).put('/api/alerts/alert-1').send({ enabled: false }),
      request(app).delete('/api/alerts/alert-1'),
      request(app).get('/api/notifications'),
      request(app).put('/api/notifications/notif-user-a-1/read'),
      request(app).put('/api/notifications/read-all'),
      request(app).get('/api/admin/jobs'),
      // Attempt spoofing user identity via custom header
      request(app).get('/api/wishlist').set('x-user-id', 'user-a'),
    ];

    const responses = await Promise.all(protectedRequests);
    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it('enforces strict cross-account data isolation and blocks IDOR between User A and User B', async () => {
    const { db, state } = createTestDatabase();
    const { resolver, revokeSession } = createMockSessionStore();
    const app = createApp({ db, sessionResolver: resolver, mountBetterAuth: false });

    const aliceCookie = 'better-auth.session_token=sess-token-alice';
    const bobCookie = 'better-auth.session_token=sess-token-bob';

    // 1. User A creates a wishlist item and a price alert
    const wishRes = await request(app)
      .post('/api/wishlist')
      .set('Cookie', aliceCookie)
      .send({ gameId: 'game-zelda' });
    expect(wishRes.status).toBe(201);
    expect(wishRes.body).toHaveLength(1);

    const alertRes = await request(app)
      .post('/api/alerts')
      .set('Cookie', aliceCookie)
      .send({ gameId: 'game-zelda', region: 'PH', targetPrice: 2400 });
    expect(alertRes.status).toBe(201);
    const aliceAlertId = alertRes.body[0].id as string;
    expect(aliceAlertId).toBeTruthy();

    // 2. Simulate User A logging out -> old session token MUST immediately fail
    revokeSession('sess-token-alice');
    const postLogoutRes = await request(app).get('/api/me').set('Cookie', aliceCookie);
    expect(postLogoutRes.status).toBe(401);

    // 3. Log in as User B -> User B sees ZERO of User A's private data
    const bobProfile = await request(app).get('/api/me').set('Cookie', bobCookie);
    expect(bobProfile.status).toBe(200);
    expect(bobProfile.body.id).toBe('user-b');
    expect(bobProfile.body.email).toBe('bob.test@example.invalid');
    expect(JSON.stringify(bobProfile.body)).not.toContain('alice');
    expect(JSON.stringify(bobProfile.body)).not.toContain('passwordHash');
    expect(JSON.stringify(bobProfile.body)).not.toContain('scrypt');

    const bobWishlist = await request(app).get('/api/wishlist').set('Cookie', bobCookie);
    expect(bobWishlist.status).toBe(200);
    expect(bobWishlist.body).toEqual([]);

    const bobAlerts = await request(app).get('/api/alerts').set('Cookie', bobCookie);
    expect(bobAlerts.status).toBe(200);
    expect(bobAlerts.body).toEqual([]);

    const bobNotifs = await request(app).get('/api/notifications').set('Cookie', bobCookie);
    expect(bobNotifs.status).toBe(200);
    expect(bobNotifs.body).toHaveLength(1);
    expect(bobNotifs.body[0].id).toBe('notif-user-b-1');
    expect(JSON.stringify(bobNotifs.body)).not.toContain('Alice');

    // 4. IDOR Attack: User B tries to modify or delete User A's records directly by ID
    const idorUpdateAlert = await request(app)
      .put(`/api/alerts/${aliceAlertId}`)
      .set('Cookie', bobCookie)
      .send({ targetPrice: 1, enabled: false });
    expect(idorUpdateAlert.status).toBe(404);
    expect(state.priceAlerts[0].targetPrice).toBe(2400);
    expect(state.priceAlerts[0].enabled).toBe(true);

    const idorDeleteAlert = await request(app)
      .delete(`/api/alerts/${aliceAlertId}`)
      .set('Cookie', bobCookie);
    expect(idorDeleteAlert.status).toBe(404);
    expect(state.priceAlerts).toHaveLength(1);

    const idorDeleteWishlist = await request(app)
      .delete('/api/wishlist/game-zelda')
      .set('Cookie', bobCookie);
    expect(idorDeleteWishlist.status).toBe(404);
    expect(state.wishlists).toHaveLength(1);

    const idorReadNotif = await request(app)
      .put('/api/notifications/notif-user-a-1/read')
      .set('Cookie', bobCookie);
    expect(idorReadNotif.status).toBe(404);
    expect(state.notifications.find((n) => n.id === 'notif-user-a-1')?.isRead).toBe(false);
  });

  it('rejects mass assignment and privilege escalation attempts', async () => {
    const { db } = createTestDatabase();
    const { resolver } = createMockSessionStore();
    const app = createApp({ db, sessionResolver: resolver, mountBetterAuth: false });

    const bobCookie = 'better-auth.session_token=sess-token-bob';
    const adminCookie = 'better-auth.session_token=sess-token-admin';

    // Mass assignment on wishlist
    const badWish = await request(app)
      .post('/api/wishlist')
      .set('Cookie', bobCookie)
      .send({ gameId: 'game-zelda', userId: 'user-a' });
    expect(badWish.status).toBe(400);

    // Mass assignment on preferences (trying to escalate role)
    const badPrefs = await request(app)
      .put('/api/settings/preferences')
      .set('Cookie', bobCookie)
      .send({ emailEnabled: false, role: 'ADMIN' });
    expect(badPrefs.status).toBe(400);

    // Standard user blocked from admin jobs endpoint
    const userAdminRes = await request(app).get('/api/admin/jobs').set('Cookie', bobCookie);
    expect(userAdminRes.status).toBe(403);

    // Admin allowed on admin jobs endpoint
    const realAdminRes = await request(app).get('/api/admin/jobs').set('Cookie', adminCookie);
    expect(realAdminRes.status).toBe(200);
  });

  it('never leaks user PII in public endpoints and sanitizes internal errors', async () => {
    const { db, triggerNextGameError } = createTestDatabase();
    const { resolver } = createMockSessionStore();
    const app = createApp({ db, sessionResolver: resolver, mountBetterAuth: false });

    const publicEndpoints = [
      '/api/games',
      '/api/games/game-zelda',
      '/api/prices',
      '/api/prices/compare/game-zelda',
      '/api/history/game-zelda/PH',
      '/api/exchange-rates',
      '/api/health',
    ];

    for (const ep of publicEndpoints) {
      const res = await request(app).get(ep);
      expect(res.status).toBe(200);
      const bodyStr = JSON.stringify(res.body);
      expect(bodyStr).not.toContain('alice.test@example.invalid');
      expect(bodyStr).not.toContain('bob.test@example.invalid');
      expect(bodyStr).not.toContain('passwordHash');
      expect(bodyStr).not.toContain('scrypt');
    }

    // Internal database error must NEVER expose hostnames, passwords, or stack traces
    triggerNextGameError();
    const errRes = await request(app).get('/api/games');
    expect(errRes.status).toBe(500);
    expect(errRes.body).toEqual({ error: 'Internal server error' });
    expect(JSON.stringify(errRes.body)).not.toContain('secret_db_host');
    expect(JSON.stringify(errRes.body)).not.toContain('PrismaClient');
  });

  it('sets strict security headers, no-store on private routes, and blocks untrusted CORS origins', async () => {
    const { db } = createTestDatabase();
    const { resolver } = createMockSessionStore();
    const app = createApp({ db, sessionResolver: resolver, mountBetterAuth: false });

    const res = await request(app)
      .get('/api/health')
      .set('Origin', 'https://malicious.attacker.example');

    expect(res.headers['x-powered-by']).toBeUndefined();
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('DENY');
    expect(res.headers['referrer-policy']).toBe('no-referrer');
    expect(res.headers['content-security-policy']).toContain("default-src 'none'");
    expect(res.headers['access-control-allow-origin']).toBeUndefined();

    const privateRes = await request(app)
      .get('/api/me')
      .set('Cookie', 'better-auth.session_token=sess-token-bob');
    expect(privateRes.headers['cache-control']).toContain('no-store');
  });
});
