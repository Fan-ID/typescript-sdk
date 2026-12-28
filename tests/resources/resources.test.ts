import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { Soundlink } from '../../src/index.js';
import {
  BASE_URL,
  TEST_API_KEY,
  errorEnvelope,
  successEnvelope,
} from '../mocks/handlers.js';
import { server } from '../mocks/server.js';

describe('Wallet resource', () => {
  let soundlink: Soundlink;

  beforeEach(() => {
    soundlink = new Soundlink({ apiKey: TEST_API_KEY, baseUrl: BASE_URL });
  });

  it('gets the organization wallet snapshot', async () => {
    const response = await soundlink.wallet.get();

    expect(response).toMatchObject({
      error: null,
      data: {
        balance: 500,
        available: 420,
        reserved: 80,
        currency: 'USD',
        updatedAt: '2026-04-01T10:00:00.000Z',
      },
    });
  });

  it('lists wallet transactions', async () => {
    const response = await soundlink.wallet.transactions({ page: 1, pageSize: 100 });

    expect(response).toMatchObject({
      error: null,
      data: {
        items: [
          {
            ChargeCategory: 'Purchase',
            x_TransactionType: 'topup',
            x_WalletAmount: 100,
          },
        ],
        pagination: { totalCount: 1 },
      },
    });
  });
});

describe('Pixels resource', () => {
  let soundlink: Soundlink;

  beforeEach(() => {
    soundlink = new Soundlink({ apiKey: TEST_API_KEY, baseUrl: BASE_URL });
  });

  it('lists organization pixels', async () => {
    const response = await soundlink.pixels.list();

    expect(response).toMatchObject({
      error: null,
      data: {
        pixels: [
          {
            id: '1234567890123456',
            platform: 'meta',
            isDefault: true,
            status: 'ok',
            lastErrorCode: null,
            errorSince: null,
          },
        ],
      },
    });
  });

  it('updates a pixel without Idempotency-Key', async () => {
    let sawIdempotencyKey = false;

    server.use(
      http.put(`${BASE_URL}/v1/pixels/:pixelId`, ({ request }) => {
        sawIdempotencyKey = request.headers.has('Idempotency-Key');
        return HttpResponse.json({
          data: {
            id: '1234567890123456',
            platform: 'meta',
            isDefault: true,
            status: 'ok',
            lastErrorCode: null,
            errorSince: null,
          },
          meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
        });
      }),
    );

    const response = await soundlink.pixels.update('1234567890123456', {
      platform: 'meta',
      accessToken: 'EAAB-test-token',
      isDefault: true,
    });

    expect(sawIdempotencyKey).toBe(false);
    expect(response).toMatchObject({
      error: null,
      data: {
        id: '1234567890123456',
        platform: 'meta',
        isDefault: true,
        status: 'ok',
      },
    });
  });

  it('deletes a pixel with 204', async () => {
    const response = await soundlink.pixels.delete('1234567890123456');

    expect(response).toEqual({ data: null, error: null });
  });

  it('surfaces pixel_in_use on delete', async () => {
    server.use(
      http.delete(`${BASE_URL}/v1/pixels/:pixelId`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'pixel_in_use',
              message: 'This pixel is still used by one or more soundlinks.',
              details: { smartLinkCount: 2 },
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          },
          { status: 409 },
        ),
      ),
    );

    const response = await soundlink.pixels.delete('1234567890123456');

    expect(response).toMatchObject({
      data: null,
      error: {
        code: 'pixel_in_use',
        status: 409,
        details: { smartLinkCount: 2 },
      },
    });
  });

  it('sends a pixel test event', async () => {
    const response = await soundlink.pixels.sendTestEvent('1234567890123456');

    expect(response).toMatchObject({
      error: null,
      data: { status: 'sent', pixelId: '1234567890123456' },
    });
  });

  it('surfaces custom_pixel_not_enabled on list', async () => {
    server.use(
      http.get(`${BASE_URL}/v1/pixels`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'custom_pixel_not_enabled',
              message: 'This organization does not have a custom Meta pixel enabled.',
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          },
          { status: 403 },
        ),
      ),
    );

    const response = await soundlink.pixels.list();

    expect(response).toMatchObject({
      data: null,
      error: { code: 'custom_pixel_not_enabled', status: 403 },
    });
  });
});

describe('Strategies resource', () => {
  let soundlink: Soundlink;

  beforeEach(() => {
    soundlink = new Soundlink({ apiKey: TEST_API_KEY, baseUrl: BASE_URL });
  });

  it('lists strategies', async () => {
    const response = await soundlink.strategies.list();

    expect(response).toMatchObject({
      error: null,
      data: {
        strategies: [
          { strategyType: 'maximum_growth', tierTargetingAllowed: false },
          { strategyType: 'market_discovery', tierTargetingAllowed: false },
          { strategyType: 'revenue_maximization', tierTargetingAllowed: false },
          { strategyType: 'custom', tierTargetingAllowed: true },
        ],
      },
    });
  });
});

describe('Campaigns resource', () => {
  let soundlink: Soundlink;

  beforeEach(() => {
    soundlink = new Soundlink({ apiKey: TEST_API_KEY, baseUrl: BASE_URL });
  });

  it('lists campaigns with pagination', async () => {
    const response = await soundlink.campaigns.list({ page: 1, pageSize: 10 });

    expect(response).toMatchObject({
      error: null,
      data: {
        items: [{ generation: 3 }],
        pagination: { totalCount: 1 },
      },
    });
  });

  it('gets a campaign by id', async () => {
    const response = await soundlink.campaigns.get('camp_abc123');

    expect(response).toMatchObject({
      error: null,
      data: {
        campaignId: 'camp_abc123',
        strategyType: 'custom',
        generation: 3,
        autoRenew: false,
        nextRenewalAt: null,
      },
    });
  });

  it('pages campaign activity and omits startDate when unset', async () => {
    let requestUrl = '';

    server.use(
      http.get(`${BASE_URL}/v1/campaigns/:campaignId/activity`, ({ request }) => {
        requestUrl = request.url;
        return HttpResponse.json({
          data: {
            items: [
              {
                event_type: 'BUDGET_TOPUP',
                timestamp: '2026-03-01T12:00:00.000Z',
                summary: 'Budget increased',
              },
            ],
            pagination: { page: 1, pageSize: 20, totalCount: 1, totalPages: 1 },
          },
          meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
        });
      }),
    );

    const response = await soundlink.campaigns.activity('camp_abc123');

    expect(new URL(requestUrl).search).toBe('');
    expect(response).toMatchObject({
      error: null,
      data: { items: [{ event_type: 'BUDGET_TOPUP' }] },
    });

    await soundlink.campaigns.activity('camp_abc123', {
      startDate: '2026-03-01T00:00:00Z',
      page: 2,
      pageSize: 20,
    });

    const params = new URL(requestUrl).searchParams;
    expect(params.get('startDate')).toBe('2026-03-01T00:00:00Z');
    expect(params.get('page')).toBe('2');
    expect(params.get('pageSize')).toBe('20');
  });

  it('fetches listening insights for a campaign', async () => {
    const otherArtists = await soundlink.campaigns.listeningInsights(
      'camp_abc123',
      'other-artists',
    );
    expect(otherArtists).toMatchObject({
      error: null,
      data: {
        insight: 'other-artists',
        artists: [{ artist: 'peer artist' }],
      },
    });

    const streamSplit = await soundlink.campaigns.listeningInsights(
      'camp_abc123',
      'stream-split',
    );
    expect(streamSplit).toMatchObject({
      error: null,
      data: {
        insight: 'stream-split',
        contexts: [{ engagementContext: 'promoted' }],
      },
    });
  });

  it('returns premium_plan_required for listening insights', async () => {
    server.use(
      http.get(`${BASE_URL}/v1/campaigns/:campaignId/listening-insights/:insight`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'premium_plan_required',
              message: 'Listening insights require a premium plan.',
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          },
          { status: 403 },
        ),
      ),
    );

    const response = await soundlink.campaigns.listeningInsights(
      'camp_abc123',
      'other-artists',
    );

    expect(response).toMatchObject({
      data: null,
      error: { code: 'premium_plan_required', status: 403 },
    });
  });

  it('iterates all campaigns via listAll', async () => {
    const items: Array<{ campaignId: string }> = [];
    for await (const campaign of soundlink.campaigns.listAll({ pageSize: 10 })) {
      items.push(campaign);
    }

    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ campaignId: 'camp_abc123' });
  });

  it('creates a campaign with Idempotency-Key', async () => {
    const response = await soundlink.campaigns.create(
      {
        spotifyUrl: 'https://open.spotify.com/track/6habFhsOp2NvndAvgiJ01P',
        dailyBudget: 20,
        durationDays: 7,
        genre: 'Pop',
        strategyType: 'maximum_growth',
      },
      { idempotencyKey: 'create-test-01' },
    );

    expect(response).toMatchObject({
      error: null,
      data: { campaignId: 'camp_new123', status: 'creating', autoRenew: false },
    });
  });

  it('sends autoRenew on create when set', async () => {
    let body: { autoRenew?: boolean } | undefined;

    server.use(
      http.post(`${BASE_URL}/v1/campaigns`, async ({ request }) => {
        body = (await request.json()) as { autoRenew?: boolean };
        return HttpResponse.json({
          data: {
            campaignId: 'camp_new123',
            status: 'creating',
            autoRenew: body.autoRenew ?? false,
          },
          meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
        });
      }),
    );

    const response = await soundlink.campaigns.create(
      {
        spotifyUrl: 'https://open.spotify.com/track/6habFhsOp2NvndAvgiJ01P',
        dailyBudget: 20,
        durationDays: 7,
        genre: 'Pop',
        strategyType: 'maximum_growth',
        autoRenew: true,
      },
      { idempotencyKey: 'create-autorenew-01' },
    );

    expect(body?.autoRenew).toBe(true);
    expect(response.data?.autoRenew).toBe(true);
  });

  it('updates auto-renew with Idempotency-Key', async () => {
    const response = await soundlink.campaigns.updateAutoRenew(
      'camp_abc123',
      { autoRenew: true },
      { idempotencyKey: 'auto-renew-01' },
    );

    expect(response).toMatchObject({
      error: null,
      data: { campaignId: 'camp_abc123', autoRenew: true },
    });
  });

  it('returns idempotency_key_conflict on create', async () => {
    const response = await soundlink.campaigns.create(
      {
        spotifyUrl: 'https://open.spotify.com/track/6habFhsOp2NvndAvgiJ01P',
        dailyBudget: 20,
        durationDays: 7,
        genre: 'Pop',
        strategyType: 'maximum_growth',
      },
      { idempotencyKey: 'conflict-key' },
    );

    expect(response).toMatchObject({
      data: null,
      error: { code: 'idempotency_key_conflict', status: 409 },
    });
  });

  it('returns insufficient_credit on create', async () => {
    server.use(
      http.post(`${BASE_URL}/v1/campaigns`, () =>
        HttpResponse.json(
          {
            error: {
              code: 'insufficient_credit',
              message: 'Insufficient wallet balance for this campaign.',
              details: { available: 10, required: 140 },
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          },
          { status: 402 },
        ),
      ),
    );

    const response = await soundlink.campaigns.create(
      {
        spotifyUrl: 'https://open.spotify.com/track/6habFhsOp2NvndAvgiJ01P',
        dailyBudget: 20,
        durationDays: 7,
        genre: 'Pop',
        strategyType: 'maximum_growth',
      },
      { idempotencyKey: 'create-no-credit' },
    );

    expect(response).toMatchObject({
      data: null,
      error: {
        code: 'insufficient_credit',
        status: 402,
        details: { available: 10, required: 140 },
      },
    });
  });

  it('stops a campaign', async () => {
    const response = await soundlink.campaigns.stop('camp_abc123', {
      idempotencyKey: 'stop-01',
    });

    expect(response).toMatchObject({
      error: null,
      data: { status: 'stopped' },
    });
  });

  it('adds creatives to a campaign', async () => {
    const response = await soundlink.campaigns.addCreatives(
      'camp_abc123',
      { selectedCreatives: [{ videoId: 'vid-a', caption: 'New drop' }] },
      { idempotencyKey: 'add-creatives-01' },
    );

    expect(response).toMatchObject({
      error: null,
      data: { campaignId: 'camp_abc123', status: 'adding_creatives', videoCount: 1 },
    });
  });

  it('increases budget', async () => {
    const response = await soundlink.campaigns.increaseBudget(
      'camp_abc123',
      { amount: 50, mode: 'current_and_renewals' },
      { idempotencyKey: 'inc-01' },
    );

    expect(response).toMatchObject({
      error: null,
      data: { amount: 50, walletBalance: 500 },
    });
  });

  it('decreases budget', async () => {
    const response = await soundlink.campaigns.decreaseBudget(
      'camp_abc123',
      { targetDailyBudget: 15 },
      { idempotencyKey: 'dec-01' },
    );

    expect(response).toMatchObject({
      error: null,
      data: { accepted: true, targetDailyBudget: 15 },
    });
  });

  it('gets and updates tiers', async () => {
    const getResult = await soundlink.campaigns.tiers.get('camp_abc123');
    expect(getResult).toMatchObject({
      error: null,
      data: { tiers: [{ tierId: 1, learningStatus: null }] },
    });

    const updateResult = await soundlink.campaigns.tiers.update('camp_abc123', {
      items: [
        {
          targetingTierId: 1,
          isEnabled: true,
          newAllocationPercent: 100,
        },
      ],
      acknowledgeLearningWarning: true,
    });

    expect(updateResult).toMatchObject({
      error: null,
      data: {
        lastUpdate: '2026-07-27T12:00:00.000Z',
        tiers: [{ allocationPercent: 100, learningStatus: 'LEARNING' }],
      },
    });
  });
});

describe('Metrics resource', () => {
  let soundlink: Soundlink;

  beforeEach(() => {
    soundlink = new Soundlink({ apiKey: TEST_API_KEY, baseUrl: BASE_URL });
  });

  it('fetches metrics overview', async () => {
    const response = await soundlink.metrics.overview('camp_abc123', {
      startDate: '2026-01-01',
      endDate: '2026-01-31',
    });

    expect(response).toMatchObject({
      error: null,
      data: {
        listeners: 100,
        total_listeners: 180,
        streams_per_listener: 1.111,
      },
    });
  });

  it('fetches creative metrics without a date range', async () => {
    let requestUrl = '';

    server.use(
      http.get(
        `${BASE_URL}/v1/campaigns/:campaignId/metrics/creatives`,
        ({ request }) => {
          requestUrl = request.url;
          return HttpResponse.json({
            data: {
              creatives: [
                {
                  video_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
                  caption: 'Late night version',
                  listeners: 400,
                  followers: 80,
                  link_clicks: 280,
                  cpl: 0.25,
                  cpf: 1.25,
                  cpc_linkclick: 0.357,
                  frequency: 1.8,
                  children: [
                    {
                      caption: 'Late night version',
                      language: 'en',
                      spotify_track_id: '11dFghVXANMlKmJXsNCbNl',
                      timestamp_start_ms: 45000,
                      timestamp_end_ms: 60000,
                      listeners: 200,
                      followers: 40,
                      link_clicks: 120,
                      cpl: 0.3,
                      cpf: 1.5,
                      cpc_linkclick: 0.5,
                      frequency: 2,
                      delivery_state: null,
                    },
                  ],
                },
              ],
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          });
        },
      ),
    );

    const response = await soundlink.metrics.creatives('camp_abc123');

    expect(new URL(requestUrl).search).toBe('');
    expect(response).toMatchObject({
      error: null,
      data: {
        creatives: [
          {
            video_id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
            children: [
              {
                spotify_track_id: '11dFghVXANMlKmJXsNCbNl',
                delivery_state: null,
              },
            ],
          },
        ],
      },
    });
  });

  it('posts creative metrics batch', async () => {
    let requestBody: unknown;

    server.use(
      http.post(
        `${BASE_URL}/v1/campaigns/metrics/creatives/batch`,
        async ({ request }) => {
          requestBody = await request.json();
          return HttpResponse.json({
            data: {
              items: [
                {
                  campaignId: 'camp_a',
                  creatives: [
                    {
                      video_id: 'video-a',
                      caption: null,
                      listeners: 1,
                      followers: 0,
                      link_clicks: 1,
                      cpl: 1,
                      cpf: null,
                      cpc_linkclick: 1,
                      frequency: 1,
                      children: [
                        {
                          caption: null,
                          language: 'en',
                          spotify_track_id: 'track-a',
                          timestamp_start_ms: null,
                          timestamp_end_ms: null,
                          listeners: 1,
                          followers: 0,
                          link_clicks: 1,
                          cpl: 1,
                          cpf: null,
                          cpc_linkclick: 1,
                          frequency: 1,
                          delivery_state: 'disapproved',
                        },
                      ],
                    },
                  ],
                },
              ],
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          });
        },
      ),
    );

    const response = await soundlink.metrics.creativesBatch(['camp_a', 'camp_b']);

    expect(requestBody).toEqual({ campaignIds: ['camp_a', 'camp_b'] });
    expect(response).toMatchObject({
      error: null,
      data: {
        items: [
          {
            campaignId: 'camp_a',
            creatives: [
              {
                children: [{ delivery_state: 'disapproved' }],
              },
            ],
          },
        ],
      },
    });
  });

  it('fetches creative daily rows for a date range', async () => {
    let requestUrl = '';

    server.use(
      http.get(
        `${BASE_URL}/v1/campaigns/:campaignId/metrics/creative-daily`,
        ({ request }) => {
          requestUrl = request.url;
          return HttpResponse.json({
            data: {
              items: [
                {
                  date: '2026-03-01',
                  meta_ad_creative_id: '1234567890',
                  spend_media: 40,
                  impressions: 400,
                  followers: 4,
                  cpf: 10,
                },
              ],
              pagination: { page: 1, pageSize: 50, totalCount: 1, totalPages: 1 },
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          });
        },
      ),
    );

    const ranged = await soundlink.metrics.creativeDaily('camp_abc123', {
      startDate: '2026-03-01',
      endDate: '2026-03-31',
    });

    const params = new URL(requestUrl).searchParams;
    expect(params.get('startDate')).toBe('2026-03-01');
    expect(params.get('endDate')).toBe('2026-03-31');
    expect(ranged).toMatchObject({
      error: null,
      data: { items: [{ meta_ad_creative_id: '1234567890', cpf: 10 }] },
    });

    await soundlink.metrics.creativeDaily('camp_abc123');
    expect(new URL(requestUrl).search).toBe('');
  });

  it('fetches cohort retention for a campaign', async () => {
    let requestUrl = '';

    server.use(
      http.get(
        `${BASE_URL}/v1/campaigns/:campaignId/metrics/retention`,
        ({ request }) => {
          requestUrl = request.url;
          return HttpResponse.json({
            data: {
              schemaVersion: '1.1',
              groupBy: 'country',
              items: [
                {
                  cohort_date: '2026-08-01',
                  country_code: 'US',
                  cohort_size: 80,
                  streams_on_day_1: 40,
                },
              ],
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          });
        },
      ),
    );

    const response = await soundlink.metrics.retention('camp_abc123', {
      startDate: '2026-08-01',
      endDate: '2026-08-31',
      groupBy: 'country',
    });

    const params = new URL(requestUrl).searchParams;
    expect(params.get('groupBy')).toBe('country');
    expect(response).toMatchObject({
      error: null,
      data: {
        schemaVersion: '1.1',
        groupBy: 'country',
        items: [{ country_code: 'US', streams_on_day_1: 40 }],
      },
    });
  });

  it('lists breakdown metrics', async () => {
    const response = await soundlink.metrics.breakdown.list('camp_abc123');

    expect(response).toMatchObject({
      error: null,
      data: {
        schemaVersion: '1.1',
        items: [
          {
            country_code: 'US',
            new_listeners: 145,
            returning_listeners: 40,
            total_listeners: 185,
          },
        ],
      },
    });
  });

  it('streams breakdown export rows', async () => {
    const response = await soundlink.metrics.breakdown.export('camp_abc123');

    expect(response.error).toBeNull();
    expect(response.data).toBeDefined();

    const rows: unknown[] = [];
    if (response.data) {
      for await (const row of response.data) {
        rows.push(row);
      }
    }

    expect(rows).toHaveLength(2);
  });

  it('collects breakdown export rows', async () => {
    const response = await soundlink.metrics.breakdown.export.collect('camp_abc123');

    expect(response.error).toBeNull();
    expect(response.data?.rowCount).toBe(2);
    expect(response.data?.rows).toHaveLength(2);
  });

  it('lists campaign engagement rows', async () => {
    let requestUrl = '';

    server.use(
      http.get(
        `${BASE_URL}/v1/campaigns/:campaignId/metrics/engagement`,
        ({ request }) => {
          requestUrl = request.url;
          return HttpResponse.json({
            data: {
              schemaVersion: '1.0',
              items: [
                {
                  campaign_id: 'camp_abc123',
                  engagement_context: 'catalog',
                  engaged_spotify_track_id: '4cOdK2wGLETKBW3PvgPWqT',
                },
              ],
              pagination: {
                page: 1,
                pageSize: 50,
                totalCount: 1,
                totalPages: 1,
              },
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          });
        },
      ),
    );

    const response = await soundlink.metrics.engagement.list('camp_abc123', {
      startDate: '2026-08-01',
      endDate: '2026-08-31',
      engagementContext: 'catalog',
      page: 1,
      pageSize: 50,
      sortBy: 'report_date',
      sortOrder: 'asc',
    });

    const url = new URL(requestUrl);
    expect(url.pathname).toBe('/v1/campaigns/camp_abc123/metrics/engagement');
    expect(url.searchParams.get('startDate')).toBe('2026-08-01');
    expect(url.searchParams.get('endDate')).toBe('2026-08-31');
    expect(url.searchParams.get('engagementContext')).toBe('catalog');
    expect(url.searchParams.get('page')).toBe('1');
    expect(url.searchParams.get('pageSize')).toBe('50');
    expect(url.searchParams.get('sortBy')).toBe('report_date');
    expect(url.searchParams.get('sortOrder')).toBe('asc');
    expect(response).toMatchObject({
      error: null,
      data: {
        schemaVersion: '1.0',
        items: [
          {
            campaign_id: 'camp_abc123',
            engagement_context: 'catalog',
            engaged_spotify_track_id: '4cOdK2wGLETKBW3PvgPWqT',
          },
        ],
      },
    });
  });

  it('streams engagement export rows', async () => {
    const response = await soundlink.metrics.engagement.export('camp_abc123');

    expect(response.error).toBeNull();

    const rows: unknown[] = [];
    if (response.data) {
      for await (const row of response.data) {
        rows.push(row);
      }
    }

    expect(rows).toHaveLength(1);
  });
});

describe('Soundlinks resource', () => {
  let soundlink: Soundlink;

  beforeEach(() => {
    soundlink = new Soundlink({ apiKey: TEST_API_KEY, baseUrl: BASE_URL });
  });

  it('lists soundlinks with pagination', async () => {
    const response = await soundlink.soundlinks.list({ page: 1, pageSize: 10 });

    expect(response).toMatchObject({
      error: null,
      data: {
        items: [{ soundlinkId: 'sl_abc123', status: 'active' }],
        pagination: { totalCount: 1 },
      },
    });
  });

  it('gets a soundlink by id', async () => {
    const response = await soundlink.soundlinks.get('sl_abc123');

    expect(response).toMatchObject({
      error: null,
      data: {
        soundlinkId: 'sl_abc123',
        autoFollow: true,
        artistIdFollow: '4gzpq5DPGxSnKTe4SA8HAU',
        metaPixelId: '1234567890123456',
        tiktokPixelId: null,
        appleMusicUrl: null,
        youtubeMusicUrl: null,
        attributionEnabled: true,
        streamValueEventEnabled: false,
      },
    });
  });

  it('returns youtubeMusicUrl from soundlink detail', async () => {
    const youtubeMusicUrl = 'https://music.youtube.com/watch?v=dQw4w9WgXcQ';

    server.use(
      http.get(`${BASE_URL}/v1/soundlinks/:soundlinkId`, () =>
        HttpResponse.json({
          data: {
            soundlinkId: 'sl_abc123',
            youtubeMusicUrl,
          },
          meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
        }),
      ),
    );

    const response = await soundlink.soundlinks.get('sl_abc123');

    expect(response.data?.youtubeMusicUrl).toBe(youtubeMusicUrl);
  });

  it('returns not_found for a missing soundlink', async () => {
    const response = await soundlink.soundlinks.get('missing');

    expect(response).toMatchObject({
      data: null,
      error: { code: 'not_found', status: 404 },
    });
  });

  it('creates a soundlink with Idempotency-Key', async () => {
    const response = await soundlink.soundlinks.create(
      {
        name: 'Midnight Drive',
        spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
      },
      { idempotencyKey: 'create-soundlink-01' },
    );

    expect(response).toMatchObject({
      error: null,
      data: {
        soundlinkId: 'sl_new123',
        name: 'Midnight Drive',
        status: 'active',
        artistIdFollow: null,
        appleMusicUrl: null,
        attributionEnabled: true,
        streamValueEventEnabled: false,
      },
    });
  });

  it('sends attributionEnabled false on create', async () => {
    let body: { attributionEnabled?: boolean } | undefined;

    server.use(
      http.post(`${BASE_URL}/v1/soundlinks`, async ({ request }) => {
        body = (await request.json()) as { attributionEnabled?: boolean };
        return HttpResponse.json(
          {
            data: {
              soundlinkId: 'sl_new123',
              attributionEnabled: false,
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          },
          { status: 201 },
        );
      }),
    );

    const response = await soundlink.soundlinks.create(
      {
        name: 'LP Click Only',
        spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
        attributionEnabled: false,
      },
      { idempotencyKey: 'create-soundlink-attr-off' },
    );

    expect(body?.attributionEnabled).toBe(false);
    expect(response.data?.attributionEnabled).toBe(false);
  });

  it('sends streamValueEventEnabled true on create', async () => {
    let body: { streamValueEventEnabled?: boolean } | undefined;

    server.use(
      http.post(`${BASE_URL}/v1/soundlinks`, async ({ request }) => {
        body = (await request.json()) as { streamValueEventEnabled?: boolean };
        return HttpResponse.json(
          {
            data: {
              soundlinkId: 'sl_new123',
              streamValueEventEnabled: true,
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          },
          { status: 201 },
        );
      }),
    );

    const response = await soundlink.soundlinks.create(
      {
        name: 'Stream Value Mix',
        spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
        streamValueEventEnabled: true,
      },
      { idempotencyKey: 'create-soundlink-stream-value' },
    );

    expect(body?.streamValueEventEnabled).toBe(true);
    expect(response.data?.streamValueEventEnabled).toBe(true);
  });

  it('sends appleMusicUrl on create and returns it on the detail', async () => {
    const appleMusicUrl = 'https://music.apple.com/us/song/anti-hero/1645937493';
    const response = await soundlink.soundlinks.create(
      {
        name: 'Midnight Drive',
        spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
        appleMusicUrl,
      },
      { idempotencyKey: 'create-soundlink-apple-01' },
    );

    expect(response).toMatchObject({
      error: null,
      data: {
        soundlinkId: 'sl_new123',
        appleMusicUrl,
      },
    });
  });

  it('sends youtubeMusicUrl on create and returns it on the detail', async () => {
    const youtubeMusicUrl = 'https://music.youtube.com/watch?v=dQw4w9WgXcQ';
    let body: { youtubeMusicUrl?: string } | undefined;

    server.use(
      http.post(`${BASE_URL}/v1/soundlinks`, async ({ request }) => {
        body = (await request.json()) as { youtubeMusicUrl?: string };
        return HttpResponse.json(
          {
            data: {
              soundlinkId: 'sl_new123',
              youtubeMusicUrl: body.youtubeMusicUrl ?? null,
            },
            meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
          },
          { status: 201 },
        );
      }),
    );

    const response = await soundlink.soundlinks.create(
      {
        name: 'Midnight Drive',
        spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
        youtubeMusicUrl,
      },
      { idempotencyKey: 'create-soundlink-youtube-01' },
    );

    expect(body?.youtubeMusicUrl).toBe(youtubeMusicUrl);
    expect(response.data?.youtubeMusicUrl).toBe(youtubeMusicUrl);
  });

  it('returns invalid_request when create omits Idempotency-Key', async () => {
    const response = await soundlink.soundlinks.create(
      {
        name: 'Midnight Drive',
        spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
      },
      { idempotencyKey: '' },
    );

    expect(response).toMatchObject({
      data: null,
      error: { code: 'invalid_request', status: 400 },
    });
  });

  it('returns idempotency_key_conflict on soundlink create', async () => {
    const response = await soundlink.soundlinks.create(
      {
        name: 'Midnight Drive',
        spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
      },
      { idempotencyKey: 'conflict-key' },
    );

    expect(response).toMatchObject({
      data: null,
      error: { code: 'idempotency_key_conflict', status: 409 },
    });
  });

  it('deletes a soundlink and returns status archived', async () => {
    const response = await soundlink.soundlinks.delete('sl_abc123');

    expect(response).toMatchObject({
      error: null,
      data: { soundlinkId: 'sl_abc123', status: 'archived' },
    });
  });

  it('does not send Idempotency-Key on delete', async () => {
    let capturedKey: string | null | undefined;

    server.use(
      http.delete(`${BASE_URL}/v1/soundlinks/:soundlinkId`, ({ request }) => {
        capturedKey = request.headers.get('Idempotency-Key');
        return HttpResponse.json({
          data: { soundlinkId: 'sl_abc123', status: 'archived' },
          meta: { requestId: '550e8400-e29b-41d4-a716-446655440000' },
        });
      }),
    );

    await soundlink.soundlinks.delete('sl_abc123');
    expect(capturedKey).toBeNull();
  });

  it('returns not_found on a second delete', async () => {
    const response = await soundlink.soundlinks.delete('missing');

    expect(response).toMatchObject({
      data: null,
      error: { code: 'not_found', status: 404 },
    });
  });

  it('fetches soundlink metrics overview', async () => {
    const response = await soundlink.soundlinks.metricsOverview('sl_abc123', {
      startDate: '2026-08-01',
      endDate: '2026-08-31',
    });

    expect(response).toMatchObject({
      error: null,
      data: { views: 4821, streams: 9340, listeners: 3980 },
    });
  });

  it('fetches cohort retention for a soundlink', async () => {
    const response = await soundlink.soundlinks.retention('sl_abc123', {
      startDate: '2026-08-01',
      endDate: '2026-08-31',
    });

    expect(response).toMatchObject({
      error: null,
      data: {
        schemaVersion: '1.1',
        groupBy: null,
        items: [
          {
            soundlink_id: 'sl_abc123',
            country_code: null,
            cohort_size: 90,
            streams_on_day_1: 48,
          },
        ],
      },
    });
  });

  it('fetches listening insights for a soundlink', async () => {
    const response = await soundlink.soundlinks.listeningInsights(
      'sl_abc123',
      'other-artists',
    );

    expect(response).toMatchObject({
      error: null,
      data: {
        soundlinkId: 'sl_abc123',
        campaignId: null,
        insight: 'other-artists',
      },
    });
  });

  it('lists soundlink breakdown rows', async () => {
    const response = await soundlink.soundlinks.breakdown.list('sl_abc123', {
      page: 1,
      pageSize: 50,
    });

    expect(response).toMatchObject({
      error: null,
      data: {
        schemaVersion: '1.0',
        items: [
          {
            soundlink_id: 'sl_abc123',
            country_code: 'US',
            report_date: '2026-08-01',
            link_clicks: 890,
            spotify_link_clicks: 820,
            apple_music_link_clicks: 50,
            youtube_music_link_clicks: 10,
          },
        ],
      },
    });
  });

  it('streams soundlink breakdown export rows', async () => {
    const response = await soundlink.soundlinks.breakdown.export('sl_abc123', {
      startDate: '2026-08-01',
      endDate: '2026-08-31',
    });

    expect(response.error).toBeNull();
    expect(response.data).toBeDefined();

    const rows: unknown[] = [];
    if (response.data) {
      for await (const row of response.data) {
        rows.push(row);
      }
    }

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      soundlink_id: 'sl_abc123',
      country_code: 'US',
      spotify_link_clicks: 820,
      apple_music_link_clicks: 50,
      youtube_music_link_clicks: 10,
    });
  });

  it('collects soundlink breakdown export rows', async () => {
    const response = await soundlink.soundlinks.breakdown.export.collect('sl_abc123');

    expect(response.error).toBeNull();
    expect(response.data?.rowCount).toBe(1);
    expect(response.data?.rows).toHaveLength(1);
  });

  it('lists soundlink engagement rows', async () => {
    const response = await soundlink.soundlinks.engagement.list('sl_abc123', {
      engagementContext: 'catalog',
    });

    expect(response).toMatchObject({
      error: null,
      data: {
        schemaVersion: '1.0',
        items: [
          {
            soundlink_id: 'sl_abc123',
            engagement_context: 'catalog',
            engaged_spotify_track_id: '4cOdK2wGLETKBW3PvgPWqT',
          },
        ],
      },
    });
  });

  it('streams soundlink engagement export rows', async () => {
    const response = await soundlink.soundlinks.engagement.export('sl_abc123');

    expect(response.error).toBeNull();
    expect(response.data).toBeDefined();

    const rows: unknown[] = [];
    if (response.data) {
      for await (const row of response.data) {
        rows.push(row);
      }
    }

    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      soundlink_id: 'sl_abc123',
      engagement_context: 'catalog',
      streams: 89,
    });
  });

  it('fetches soundlink retention-weekly', async () => {
    const response = await soundlink.soundlinks.retentionWeekly('sl_abc123');

    expect(response).toMatchObject({
      error: null,
      data: {
        items: [{ soundlink_id: 'sl_abc123', cohort_week: '2026-08-03' }],
      },
    });
  });

  it('sends soundlink test events', async () => {
    const response = await soundlink.soundlinks.sendTestEvent('sl_abc123');

    expect(response).toMatchObject({
      error: null,
      data: { status: 'sent', soundlinkId: 'sl_abc123' },
    });
  });

  it('streams soundlink breakdown batch export', async () => {
    let requestBody: unknown;

    server.use(
      http.post(
        `${BASE_URL}/v1/soundlinks/metrics/breakdown/export/batch`,
        async ({ request }) => {
          requestBody = await request.json();
          const row = JSON.stringify({
            provider: 'soundlink',
            soundlink_id: 'sl_a',
            country_code: 'US',
          });
          return new HttpResponse(`${row}\n`, {
            status: 200,
            headers: {
              'Content-Type': 'application/x-ndjson',
              'X-Row-Count': '1',
            },
          });
        },
      ),
    );

    const response = await soundlink.soundlinks.breakdown.exportBatch({
      soundlinkIds: ['sl_a', 'sl_b'],
      startDate: '2026-08-01',
      endDate: '2026-08-31',
    });

    expect(requestBody).toEqual({
      soundlinkIds: ['sl_a', 'sl_b'],
      startDate: '2026-08-01',
      endDate: '2026-08-31',
    });
    expect(response.error).toBeNull();

    const rows: unknown[] = [];
    if (response.data) {
      for await (const row of response.data) {
        rows.push(row);
      }
    }
    expect(rows).toHaveLength(1);
  });

  it('collects soundlink retention batch export', async () => {
    const response = await soundlink.soundlinks.retentionExportBatch.collect({
      soundlinkIds: ['sl_abc123'],
      groupBy: 'country',
    });

    expect(response.error).toBeNull();
    expect(response.data?.rowCount).toBe(1);
    expect(response.data?.rows[0]).toMatchObject({
      soundlink_id: 'sl_abc123',
      country_code: 'us',
      schema_version: '1.1',
    });
  });
});

describe('Campaign batch and retention-weekly', () => {
  let soundlink: Soundlink;

  beforeEach(() => {
    soundlink = new Soundlink({ apiKey: TEST_API_KEY, baseUrl: BASE_URL });
  });

  it('batches campaign activity', async () => {
    const response = await soundlink.campaigns.activityBatch({
      campaignIds: ['camp_a', 'camp_b'],
      page: 1,
      pageSize: 20,
    });

    expect(response).toMatchObject({
      error: null,
      data: {
        items: [{ campaignId: 'camp_a' }, { campaignId: 'camp_b' }],
      },
    });
  });

  it('batches campaign metrics overview', async () => {
    const response = await soundlink.metrics.overviewBatch({
      campaignIds: ['camp_a'],
      startDate: '2026-08-01',
      endDate: '2026-08-31',
    });

    expect(response).toMatchObject({
      error: null,
      data: {
        items: [{ campaignId: 'camp_a', listeners: 20, spend_total: 100 }],
      },
    });
  });

  it('batches campaign tiers', async () => {
    const response = await soundlink.campaigns.tiers.batch({
      campaignIds: ['camp_a', 'camp_b'],
    });

    expect(response).toMatchObject({
      error: null,
      data: {
        items: [
          { campaignId: 'camp_a', tiers: [{ tierId: 1 }] },
          { campaignId: 'camp_b', tiers: [{ tierId: 1 }] },
        ],
      },
    });
  });

  it('streams campaign breakdown batch export', async () => {
    const response = await soundlink.metrics.breakdown.exportBatch({
      campaignIds: ['camp_a', 'camp_b'],
      startDate: '2026-08-01',
      endDate: '2026-08-31',
    });

    expect(response.error).toBeNull();
    const rows: unknown[] = [];
    if (response.data) {
      for await (const row of response.data) {
        rows.push(row);
      }
    }
    expect(rows).toEqual([
      { provider: 'soundlink', campaign_id: 'camp_a', country_code: 'US' },
      { provider: 'soundlink', campaign_id: 'camp_b', country_code: 'US' },
    ]);
  });

  it('collects campaign engagement batch export', async () => {
    const response = await soundlink.metrics.engagement.exportBatch.collect({
      campaignIds: ['camp_a'],
    });

    expect(response.error).toBeNull();
    expect(response.data?.rowCount).toBe(1);
    expect(response.data?.rows[0]).toMatchObject({
      campaign_id: 'camp_a',
      engagement_context: 'catalog',
      streams: 89,
    });
  });

  it('fetches campaign retention-weekly', async () => {
    const response = await soundlink.metrics.retentionWeekly('camp_abc123');

    expect(response).toMatchObject({
      error: null,
      data: {
        items: [{ soundlink_id: 'sl_from_campaign', cohort_week: '2026-08-03' }],
      },
    });
  });
});

describe('Videos resource', () => {
  let soundlink: Soundlink;

  beforeEach(() => {
    soundlink = new Soundlink({ apiKey: TEST_API_KEY, baseUrl: BASE_URL });
  });

  it('imports a single video', async () => {
    const response = await soundlink.videos.import({
      url: 'https://cdn.example.com/promo.mp4',
    });

    expect(response).toMatchObject({
      error: null,
      data: { sessionId: 'session-1', status: 'processing', count: 1 },
    });
  });

  it('imports a batch of videos without an Idempotency-Key', async () => {
    const body = {
      videos: [
        { url: 'https://cdn.example.com/a.mp4' },
        { url: 'https://cdn.example.com/b.mov' },
      ],
    };
    let sentBody: unknown;
    let idempotencyKey: string | null = 'unset';
    server.use(
      http.post(`${BASE_URL}/v1/videos/import`, async ({ request }) => {
        sentBody = await request.json();
        idempotencyKey = request.headers.get('Idempotency-Key');
        return successEnvelope({
          sessionId: 'session-2',
          status: 'processing',
          count: 2,
        });
      }),
    );

    const response = await soundlink.videos.import(body);

    expect(sentBody).toEqual(body);
    expect(idempotencyKey).toBeNull();
    expect(response.data?.count).toBe(2);
  });

  it('does not retry a rate-limited import', async () => {
    let attempts = 0;
    server.use(
      http.post(`${BASE_URL}/v1/videos/import`, () => {
        attempts += 1;
        return errorEnvelope('rate_limit_exceeded', 'Too many imports.', 429, {
          'Retry-After': '3600',
        });
      }),
    );

    const response = await soundlink.videos.import({
      url: 'https://cdn.example.com/promo.mp4',
    });

    expect(attempts).toBe(1);
    expect(response.error).toMatchObject({
      code: 'rate_limit_exceeded',
      retryAfter: 3600,
    });
  });

  it('does not retry an import after a server error', async () => {
    let attempts = 0;
    server.use(
      http.post(`${BASE_URL}/v1/videos/import`, () => {
        attempts += 1;
        return errorEnvelope('internal_error', 'Failed to enqueue video import', 500);
      }),
    );

    const response = await soundlink.videos.import({
      url: 'https://cdn.example.com/promo.mp4',
    });

    expect(attempts).toBe(1);
    expect(response.error?.code).toBe('internal_error');
  });

  it('gets the status of an import session', async () => {
    const response = await soundlink.videos.importStatus('session-1');

    expect(response).toMatchObject({
      error: null,
      data: { sessionId: 'session-1', status: 'ready', videoId: 'video-1' },
    });
  });

  it('encodes the session ID in the status path', async () => {
    let path = '';
    server.use(
      http.get(`${BASE_URL}/v1/videos/import/:sessionId`, ({ request }) => {
        path = new URL(request.url).pathname;
        return successEnvelope({ sessionId: 'a/b', status: 'processing' });
      }),
    );

    await soundlink.videos.importStatus('a/b');

    expect(path).toBe('/v1/videos/import/a%2Fb');
  });
});
