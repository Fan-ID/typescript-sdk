import { http, HttpResponse, type HttpHandler, type JsonBodyType } from 'msw';

export const BASE_URL = 'https://api.getsoundlink.com';

export const TEST_API_KEY = 'sk_test_prefix_secret';

export const REQUEST_ID = '550e8400-e29b-41d4-a716-446655440000';

export function successEnvelope(data: unknown): HttpResponse<JsonBodyType> {
  return HttpResponse.json({
    data,
    meta: { requestId: REQUEST_ID },
  });
}

export function errorEnvelope(
  code: string,
  message: string,
  status = 400,
  headers?: Record<string, string>,
): HttpResponse<JsonBodyType> {
  return HttpResponse.json(
    {
      error: { code, message },
      meta: { requestId: REQUEST_ID },
    },
    { status, headers },
  );
}

export const handlers: HttpHandler[] = [
  http.get(`${BASE_URL}/v1/ping`, ({ request }) => {
    const authorization = request.headers.get('Authorization');
    if (!authorization?.startsWith('Bearer sk_')) {
      return errorEnvelope('invalid_api_key', 'Missing API key.', 401);
    }
    return successEnvelope({ status: 'ok' });
  }),

  http.get(`${BASE_URL}/v1/wallet`, () => {
    return successEnvelope({
      balance: 500,
      available: 420,
      reserved: 80,
      currency: 'USD',
      updatedAt: '2026-04-01T10:00:00.000Z',
    });
  }),

  http.get(`${BASE_URL}/v1/wallet/transactions`, () => {
    return successEnvelope({
      items: [
        {
          BillingAccountId: 'org_xyz',
          BillingCurrency: 'USD',
          ChargeCategory: 'Purchase',
          ChargeClass: null,
          ChargeDescription: 'Invoice top-up',
          ChargePeriodStart: '2026-04-01T09:00:00.000Z',
          ChargePeriodEnd: '2026-04-01T09:00:00.001Z',
          BilledCost: 100,
          EffectiveCost: 100,
          ServiceProviderName: 'Soundlink',
          ServiceName: 'Wallet',
          ResourceId: null,
          ResourceName: null,
          x_TransactionType: 'topup',
          x_Reason: 'invoice_topup',
          x_WalletAmount: 100,
          x_BalanceAfter: 500,
          x_StripeInvoiceId: 'in_123',
        },
      ],
      pagination: { page: 1, pageSize: 100, totalCount: 1, totalPages: 1 },
    });
  }),

  http.get(`${BASE_URL}/v1/strategies`, () => {
    return successEnvelope({
      strategies: [
        { strategyType: 'maximum_growth', tierTargetingAllowed: false },
        { strategyType: 'market_discovery', tierTargetingAllowed: false },
        { strategyType: 'revenue_maximization', tierTargetingAllowed: false },
        { strategyType: 'custom', tierTargetingAllowed: true },
      ],
    });
  }),

  http.get(`${BASE_URL}/v1/pixels`, () => {
    return successEnvelope({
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
    });
  }),

  http.put(`${BASE_URL}/v1/pixels/:pixelId`, async ({ request, params }) => {
    const body = (await request.json()) as {
      platform: string;
      accessToken?: string;
      isDefault?: boolean;
    };
    return successEnvelope({
      id: String(params.pixelId),
      platform: body.platform,
      isDefault: body.isDefault ?? false,
      status: 'ok',
      lastErrorCode: null,
      errorSince: null,
    });
  }),

  http.delete(`${BASE_URL}/v1/pixels/:pixelId`, () => {
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(`${BASE_URL}/v1/pixels/:pixelId/test-events`, ({ params }) => {
    return successEnvelope({
      status: 'sent',
      pixelId: String(params.pixelId),
    });
  }),

  http.get(`${BASE_URL}/v1/campaigns`, ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') ?? '1');
    const pageSize = Number(url.searchParams.get('pageSize') ?? '10');

    return successEnvelope({
      items: [
        {
          campaignId: 'camp_abc123',
          organizationId: 'org_xyz',
          status: 'active',
          socialPlatform: 'meta',
          dailyBudget: 20,
          totalBudget: 140,
          campaignDuration: 7,
          generation: 3,
          artistId: null,
          artistName: null,
          trackId: '11dFghVXANMlKmJXsNCbNl',
          playlistId: null,
          trackName: 'Anti-Hero',
          campaignUrl: 'https://getsoundlink.com/orgs/org_xyz/insights/smartlink-1',
          createdAt: '2026-04-01T10:00:00.000Z',
          updatedAt: '2026-04-08T12:00:00.000Z',
        },
      ],
      pagination: {
        page,
        pageSize,
        totalCount: 1,
        totalPages: 1,
      },
    });
  }),

  http.post(`${BASE_URL}/v1/campaigns`, async ({ request }) => {
    const idempotencyKey = request.headers.get('Idempotency-Key');
    if (!idempotencyKey) {
      return errorEnvelope(
        'invalid_request',
        'Idempotency-Key header is required and must not be empty.',
        400,
      );
    }

    if (idempotencyKey === 'conflict-key') {
      return errorEnvelope(
        'idempotency_key_conflict',
        'This Idempotency-Key was already used with a different request body.',
        409,
      );
    }

    const body = (await request.json()) as { autoRenew?: boolean };

    return successEnvelope({
      campaignId: 'camp_new123',
      status: 'creating',
      autoRenew: body.autoRenew ?? false,
    });
  }),

  http.get(`${BASE_URL}/v1/campaigns/:campaignId`, ({ params }) => {
    if (params.campaignId === 'missing') {
      return errorEnvelope('campaign_not_found', 'Campaign not found.', 404);
    }

    return successEnvelope({
      campaignId: String(params.campaignId),
      organizationId: 'org_xyz',
      status: 'active',
      socialPlatform: 'meta',
      dailyBudget: 20,
      totalBudget: 140,
      campaignDuration: 7,
      generation: 3,
      artistId: null,
      artistName: null,
      trackId: '11dFghVXANMlKmJXsNCbNl',
      playlistId: null,
      trackName: 'Anti-Hero',
      campaignUrl: 'https://getsoundlink.com/orgs/org_xyz/insights/smartlink-1',
      strategyType: 'custom',
      autoRenew: false,
      nextRenewalAt: null,
      createdAt: '2026-04-01T10:00:00.000Z',
      updatedAt: '2026-04-08T12:00:00.000Z',
    });
  }),

  http.put(
    `${BASE_URL}/v1/campaigns/:campaignId/auto-renew`,
    async ({ request, params }) => {
      const idempotencyKey = request.headers.get('Idempotency-Key');
      if (!idempotencyKey) {
        return errorEnvelope(
          'invalid_request',
          'Idempotency-Key header is required and must not be empty.',
          400,
        );
      }

      const body = (await request.json()) as { autoRenew: boolean };

      return successEnvelope({
        campaignId: String(params.campaignId),
        autoRenew: body.autoRenew,
      });
    },
  ),

  http.post(
    `${BASE_URL}/v1/campaigns/:campaignId/creatives`,
    async ({ request, params }) => {
      const idempotencyKey = request.headers.get('Idempotency-Key');
      if (!idempotencyKey) {
        return errorEnvelope(
          'invalid_request',
          'Idempotency-Key header is required and must not be empty.',
          400,
        );
      }

      const body = (await request.json()) as { selectedCreatives: unknown[] };

      return HttpResponse.json(
        {
          data: {
            campaignId: String(params.campaignId),
            status: 'adding_creatives',
            videoCount: body.selectedCreatives.length,
          },
          meta: { requestId: REQUEST_ID },
        },
        { status: 202 },
      );
    },
  ),

  http.post(`${BASE_URL}/v1/campaigns/:campaignId/stop`, ({ request, params }) => {
    const idempotencyKey = request.headers.get('Idempotency-Key');
    if (!idempotencyKey) {
      return errorEnvelope(
        'invalid_request',
        'Idempotency-Key header is required and must not be empty.',
        400,
      );
    }

    return successEnvelope({
      campaignId: String(params.campaignId),
      status: 'stopped',
    });
  }),

  http.post(
    `${BASE_URL}/v1/campaigns/:campaignId/budget/increase`,
    async ({ request, params }) => {
      const idempotencyKey = request.headers.get('Idempotency-Key');
      if (!idempotencyKey) {
        return errorEnvelope(
          'invalid_request',
          'Idempotency-Key header is required and must not be empty.',
          400,
        );
      }

      const body = (await request.json()) as { amount: number; mode?: string };

      return successEnvelope({
        campaignId: String(params.campaignId),
        mode: body.mode ?? 'current_and_renewals',
        amount: body.amount,
        walletBalance: 500,
        walletNextCycleDailyBudget: null,
      });
    },
  ),

  http.post(
    `${BASE_URL}/v1/campaigns/:campaignId/budget/decrease`,
    async ({ request, params }) => {
      const idempotencyKey = request.headers.get('Idempotency-Key');
      if (!idempotencyKey) {
        return errorEnvelope(
          'invalid_request',
          'Idempotency-Key header is required and must not be empty.',
          400,
        );
      }

      const body = (await request.json()) as {
        targetDailyBudget: number;
        mode?: string;
      };

      return successEnvelope({
        campaignId: String(params.campaignId),
        mode: body.mode ?? 'current_and_renewals',
        targetDailyBudget: body.targetDailyBudget,
        accepted: true,
        walletNextCycleDailyBudget: body.targetDailyBudget,
      });
    },
  ),

  http.post(`${BASE_URL}/v1/campaigns/tiers/batch`, async ({ request }) => {
    const body = (await request.json()) as { campaignIds: string[] };
    return successEnvelope({
      items: body.campaignIds.map((campaignId) => ({
        campaignId,
        lastUpdate: null,
        tiers: [
          {
            tierId: 1,
            tierName: 'Core',
            isEnabled: true,
            allocationPercent: 100,
            learningStatus: null,
          },
        ],
      })),
    });
  }),

  http.get(`${BASE_URL}/v1/campaigns/:campaignId/tiers`, () => {
    return successEnvelope({
      lastUpdate: null,
      tiers: [
        {
          tierId: 1,
          tierName: 'Core',
          isEnabled: true,
          allocationPercent: 100,
          learningStatus: null,
        },
      ],
    });
  }),

  http.patch(`${BASE_URL}/v1/campaigns/:campaignId/tiers`, async ({ request }) => {
    const body = (await request.json()) as {
      items: Array<{ targetingTierId: number; newAllocationPercent: number }>;
      acknowledgeLearningWarning?: boolean;
    };

    return successEnvelope({
      lastUpdate: '2026-07-27T12:00:00.000Z',
      tiers: body.items.map((item) => ({
        tierId: item.targetingTierId,
        tierName: `Tier ${String(item.targetingTierId)}`,
        isEnabled: true,
        allocationPercent: item.newAllocationPercent,
        learningStatus: body.acknowledgeLearningWarning ? 'LEARNING' : null,
      })),
    });
  }),

  http.get(`${BASE_URL}/v1/campaigns/:campaignId/metrics/creatives`, () => {
    return successEnvelope({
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
              delivery_reason: null,
            },
          ],
        },
      ],
    });
  }),

  http.get(`${BASE_URL}/v1/campaigns/:campaignId/metrics/overview`, () => {
    return successEnvelope({
      listeners: 100,
      total_listeners: 180,
      streams: 200,
      followers: 10,
      impressions: null,
      ad_clicks: null,
      link_clicks: null,
      spend_media: 50,
      spend_total: 50,
      fees: 0,
      currency: 'USD',
      cpl: 0.5,
      cpf: 5,
      streams_per_listener: 1.111,
    });
  }),

  http.get(`${BASE_URL}/v1/campaigns/:campaignId/metrics/retention`, () => {
    return successEnvelope({
      schemaVersion: '1.1',
      groupBy: null,
      items: [
        {
          provider: 'soundlink',
          account_id: 'org_xyz',
          schema_version: '1.1',
          cohort_date: '2026-08-01',
          cohort_date_timezone: 'UTC',
          exported_at: '2026-08-28T03:00:00.000Z',
          soundlink_id: 'sl_camp_linked',
          soundlink_name: 'Sleep Playlist',
          soundlink_target_type: 'track',
          soundlink_target_isrc: null,
          soundlink_target_spotify_track_id: '6habFhsOp2NvndAvgiJ01P',
          soundlink_target_playlist_id: null,
          country_code: null,
          cohort_size: 120,
          returned_on_day_1: 40,
          retention_by_day_1: 0.3333,
          streams_on_day_1: 64,
          returned_on_day_2: 25,
          retention_by_day_2: 0.4167,
          streams_on_day_2: 24,
          returned_on_day_3: null,
          retention_by_day_3: null,
          streams_on_day_3: null,
          returned_on_day_4: null,
          retention_by_day_4: null,
          streams_on_day_4: null,
          returned_on_day_5: null,
          retention_by_day_5: null,
          streams_on_day_5: null,
          returned_on_day_6: null,
          retention_by_day_6: null,
          streams_on_day_6: null,
          returned_on_day_7: null,
          retention_by_day_7: null,
          streams_on_day_7: null,
        },
      ],
    });
  }),

  http.get(
    `${BASE_URL}/v1/campaigns/:campaignId/listening-insights/:insight`,
    ({ params }) => {
      if (String(params.insight) === 'stream-split') {
        return successEnvelope({
          soundlinkId: 'sl_camp_linked',
          campaignId: String(params.campaignId),
          insight: 'stream-split',
          window: { startDate: '2026-07-30', endDate: '2026-09-29' },
          contexts: [
            {
              engagementContext: 'promoted',
              listeners: 80,
              streams: 200,
              tracks: 1,
            },
          ],
        });
      }
      return successEnvelope({
        soundlinkId: 'sl_camp_linked',
        campaignId: String(params.campaignId),
        insight: 'other-artists',
        window: { startDate: '2026-07-30', endDate: '2026-09-29' },
        artists: [{ artist: 'peer artist', listeners: 30, streams: 90 }],
      });
    },
  ),

  http.get(`${BASE_URL}/v1/campaigns/:campaignId/metrics/breakdown`, () => {
    return successEnvelope({
      schemaVersion: '1.1',
      items: [
        {
          provider: 'soundlink',
          account_id: 'org_xyz',
          schema_version: '1.1',
          report_date: '2026-04-01',
          report_date_timezone: 'UTC',
          exported_at: '2026-05-20T03:00:00.000Z',
          campaign_id: 'camp_abc123',
          campaign_name: 'Sleep Playlist',
          campaign_target_type: 'track',
          campaign_target_isrc: 'DEXW62500259',
          campaign_target_spotify_track_id: '6habFhsOp2NvndAvgiJ01P',
          campaign_target_playlist_id: null,
          country_code: 'US',
          impressions: null,
          ad_clicks: null,
          link_clicks: null,
          streams: 203,
          listeners: 145,
          new_listeners: 145,
          returning_listeners: 40,
          total_listeners: 185,
          followers: 12,
          streams_per_listener: 1.097,
          spend_media: 42.5,
          spend_total: 42.5,
          fees: 0,
          currency: 'USD',
          currency_account: 'USD',
          cpl: 0.293,
          cpf: 3.542,
          cpc_linkclick: null,
          ctr_linkclick: null,
          ctr_adclick: null,
          cost_per_result: 3.542,
          result_type: 'follow',
        },
      ],
      pagination: {
        page: 1,
        pageSize: 50,
        totalCount: 1,
        totalPages: 1,
      },
    });
  }),

  http.get(`${BASE_URL}/v1/campaigns/:campaignId/metrics/breakdown/export`, () => {
    const body = [
      '{"provider":"soundlink","country_code":"US","streams":10}',
      '{"provider":"soundlink","country_code":"DE","streams":20}',
    ].join('\n');

    return new HttpResponse(`${body}\n`, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson',
        'X-Row-Count': '2',
      },
    });
  }),

  http.get(`${BASE_URL}/v1/campaigns/:campaignId/metrics/engagement`, () => {
    return successEnvelope({
      schemaVersion: '1.0',
      items: [
        {
          provider: 'soundlink',
          account_id: 'org_xyz',
          schema_version: '1.0',
          report_date: '2026-08-01',
          report_date_timezone: 'UTC',
          exported_at: '2026-08-28T03:00:00.000Z',
          campaign_id: 'camp_abc123',
          campaign_name: '9 To 5',
          campaign_target_type: 'track',
          campaign_target_isrc: 'DEXW62500272',
          campaign_target_spotify_track_id: '2RkZ5WPkKyBf0u8vN3dNgb',
          campaign_target_playlist_id: null,
          status: 'ended',
          engagement_context: 'catalog',
          country_code: 'US',
          engaged_track_isrc: 'DEXW62500001',
          engaged_spotify_track_id: '4cOdK2wGLETKBW3PvgPWqT',
          engaged_track_name: 'Till The Sunrise',
          playlist_position: null,
          new_listeners: 42,
          returning_listeners: 18,
          listeners: 60,
          new_listener_streams: 58,
          returning_listener_streams: 31,
          streams: 89,
          spl: 1.48,
        },
      ],
      pagination: {
        page: 1,
        pageSize: 50,
        totalCount: 1,
        totalPages: 1,
      },
    });
  }),

  http.get(`${BASE_URL}/v1/campaigns/:campaignId/metrics/engagement/export`, () => {
    const body = '{"provider":"soundlink","streams":89}\n';

    return new HttpResponse(body, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson',
        'X-Row-Count': '1',
      },
    });
  }),

  http.get(`${BASE_URL}/v1/soundlinks`, ({ request }) => {
    const url = new URL(request.url);
    const page = Number(url.searchParams.get('page') ?? '1');
    const pageSize = Number(url.searchParams.get('pageSize') ?? '10');

    return successEnvelope({
      items: [
        {
          soundlinkId: 'sl_abc123',
          organizationId: 'org_xyz',
          name: 'Midnight Drive',
          url: 'https://sndl.ink/soundlink/sl_abc123',
          targetType: 'track',
          spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
          status: 'active',
          createdAt: '2026-04-01T10:00:00.000Z',
        },
      ],
      pagination: {
        page,
        pageSize,
        totalCount: 1,
        totalPages: 1,
      },
    });
  }),

  http.post(`${BASE_URL}/v1/soundlinks`, async ({ request }) => {
    const idempotencyKey = request.headers.get('Idempotency-Key');
    if (!idempotencyKey) {
      return errorEnvelope(
        'invalid_request',
        'Idempotency-Key header is required and must not be empty.',
        400,
      );
    }

    if (idempotencyKey === 'conflict-key') {
      return errorEnvelope(
        'idempotency_key_conflict',
        'This Idempotency-Key was already used with a different request body.',
        409,
      );
    }

    const body = (await request.json()) as {
      name: string;
      spotifyUrl: string;
      autoFollow?: boolean;
      artistIdFollow?: string;
      metaPixelId?: string;
      appleMusicUrl?: string;
      youtubeMusicUrl?: string;
      attributionEnabled?: boolean;
      streamValueEventEnabled?: boolean;
    };

    return HttpResponse.json(
      {
        data: {
          soundlinkId: 'sl_new123',
          organizationId: 'org_xyz',
          name: body.name,
          url: 'https://sndl.ink/soundlink/sl_new123',
          targetType: 'track',
          spotifyUrl: body.spotifyUrl,
          status: 'active',
          createdAt: '2026-04-01T10:00:00.000Z',
          autoFollow: body.autoFollow ?? false,
          artistIdFollow: body.artistIdFollow ?? null,
          metaPixelId: body.metaPixelId ?? null,
          tiktokPixelId: null,
          appleMusicUrl: body.appleMusicUrl ?? null,
          youtubeMusicUrl: body.youtubeMusicUrl ?? null,
          attributionEnabled: body.attributionEnabled ?? true,
          streamValueEventEnabled: body.streamValueEventEnabled ?? false,
        },
        meta: { requestId: REQUEST_ID },
      },
      { status: 201 },
    );
  }),

  http.get(`${BASE_URL}/v1/soundlinks/:soundlinkId`, ({ params }) => {
    if (params.soundlinkId === 'missing') {
      return errorEnvelope('not_found', 'Soundlink not found.', 404);
    }

    return successEnvelope({
      soundlinkId: String(params.soundlinkId),
      organizationId: 'org_xyz',
      name: 'Midnight Drive',
      url: `https://sndl.ink/soundlink/${String(params.soundlinkId)}`,
      targetType: 'track',
      spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
      status: 'active',
      createdAt: '2026-04-01T10:00:00.000Z',
      autoFollow: true,
      artistIdFollow: '4gzpq5DPGxSnKTe4SA8HAU',
      metaPixelId: '1234567890123456',
      tiktokPixelId: null,
      appleMusicUrl: null,
      youtubeMusicUrl: null,
      attributionEnabled: true,
      streamValueEventEnabled: false,
    });
  }),

  http.delete(`${BASE_URL}/v1/soundlinks/:soundlinkId`, ({ params }) => {
    if (params.soundlinkId === 'missing') {
      return errorEnvelope('not_found', 'Soundlink not found.', 404);
    }

    return successEnvelope({
      soundlinkId: String(params.soundlinkId),
      organizationId: 'org_xyz',
      name: 'Midnight Drive',
      url: `https://sndl.ink/soundlink/${String(params.soundlinkId)}`,
      targetType: 'track',
      spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
      status: 'archived',
      createdAt: '2026-04-01T10:00:00.000Z',
      autoFollow: true,
      artistIdFollow: '4gzpq5DPGxSnKTe4SA8HAU',
      metaPixelId: '1234567890123456',
      tiktokPixelId: null,
      appleMusicUrl: null,
      youtubeMusicUrl: null,
      attributionEnabled: true,
      streamValueEventEnabled: false,
    });
  }),

  http.get(`${BASE_URL}/v1/soundlinks/:soundlinkId/metrics/overview`, () => {
    return successEnvelope({
      views: 4821,
      link_clicks: 890,
      streams: 9340,
      listeners: 3980,
      followers: 312,
      streams_per_listener: 2.35,
      ctr_lp: 0.185,
    });
  }),

  http.get(`${BASE_URL}/v1/soundlinks/:soundlinkId/metrics/retention`, () => {
    return successEnvelope({
      schemaVersion: '1.1',
      groupBy: null,
      items: [
        {
          provider: 'soundlink',
          account_id: 'org_xyz',
          schema_version: '1.1',
          cohort_date: '2026-08-01',
          cohort_date_timezone: 'UTC',
          exported_at: '2026-08-28T03:00:00.000Z',
          soundlink_id: 'sl_abc123',
          soundlink_name: 'Midnight Drive',
          soundlink_target_type: 'track',
          soundlink_target_isrc: null,
          soundlink_target_spotify_track_id: '11dFghVXANMlKmJXsNCbNl',
          soundlink_target_playlist_id: null,
          country_code: null,
          cohort_size: 90,
          returned_on_day_1: 30,
          retention_by_day_1: 0.3333,
          streams_on_day_1: 48,
          returned_on_day_2: 18,
          retention_by_day_2: 0.4,
          streams_on_day_2: 20,
          returned_on_day_3: null,
          retention_by_day_3: null,
          streams_on_day_3: null,
          returned_on_day_4: null,
          retention_by_day_4: null,
          streams_on_day_4: null,
          returned_on_day_5: null,
          retention_by_day_5: null,
          streams_on_day_5: null,
          returned_on_day_6: null,
          retention_by_day_6: null,
          streams_on_day_6: null,
          returned_on_day_7: null,
          retention_by_day_7: null,
          streams_on_day_7: null,
        },
      ],
    });
  }),

  http.get(
    `${BASE_URL}/v1/soundlinks/:soundlinkId/listening-insights/:insight`,
    ({ params }) => {
      return successEnvelope({
        soundlinkId: String(params.soundlinkId),
        campaignId: null,
        insight: 'other-artists',
        window: { startDate: '2026-07-30', endDate: '2026-09-29' },
        artists: [{ artist: 'peer artist', listeners: 12, streams: 40 }],
      });
    },
  ),

  http.get(`${BASE_URL}/v1/soundlinks/:soundlinkId/metrics/breakdown`, () => {
    return successEnvelope({
      schemaVersion: '1.0',
      items: [
        {
          provider: 'soundlink',
          account_id: 'org_xyz',
          schema_version: '1.0',
          report_date: '2026-08-01',
          report_date_timezone: 'UTC',
          exported_at: '2026-08-28T03:00:00.000Z',
          soundlink_id: 'sl_abc123',
          soundlink_name: 'Midnight Drive',
          soundlink_target_type: 'track',
          soundlink_target_isrc: 'DEXW62500259',
          soundlink_target_spotify_track_id: '11dFghVXANMlKmJXsNCbNl',
          soundlink_target_playlist_id: null,
          country_code: 'US',
          views: 4821,
          link_clicks: 890,
          spotify_link_clicks: 820,
          apple_music_link_clicks: 50,
          youtube_music_link_clicks: 10,
          streams: 203,
          listeners: 145,
          new_listeners: 120,
          returning_listeners: 25,
          new_listener_streams: 160,
          returning_listener_streams: 43,
          followers: 12,
          streams_per_listener: 1.4,
          ctr_lp: 0.185,
        },
      ],
      pagination: {
        page: 1,
        pageSize: 50,
        totalCount: 1,
        totalPages: 1,
      },
    });
  }),

  http.get(`${BASE_URL}/v1/soundlinks/:soundlinkId/metrics/breakdown/export`, () => {
    const row = JSON.stringify({
      provider: 'soundlink',
      account_id: 'org_xyz',
      schema_version: '1.0',
      report_date: '2026-08-01',
      report_date_timezone: 'UTC',
      exported_at: '2026-08-28T03:00:00.000Z',
      soundlink_id: 'sl_abc123',
      soundlink_name: 'Midnight Drive',
      soundlink_target_type: 'track',
      soundlink_target_isrc: 'DEXW62500259',
      soundlink_target_spotify_track_id: '11dFghVXANMlKmJXsNCbNl',
      soundlink_target_playlist_id: null,
      country_code: 'US',
      views: 4821,
      link_clicks: 890,
      spotify_link_clicks: 820,
      apple_music_link_clicks: 50,
      youtube_music_link_clicks: 10,
      streams: 203,
      listeners: 145,
      new_listeners: 120,
      returning_listeners: 25,
      new_listener_streams: 160,
      returning_listener_streams: 43,
      followers: 12,
      streams_per_listener: 1.4,
      ctr_lp: 0.185,
    });

    return new HttpResponse(`${row}\n`, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson',
        'X-Row-Count': '1',
      },
    });
  }),

  http.get(`${BASE_URL}/v1/soundlinks/:soundlinkId/metrics/engagement`, () => {
    return successEnvelope({
      schemaVersion: '1.0',
      items: [
        {
          provider: 'soundlink',
          account_id: 'org_xyz',
          schema_version: '1.0',
          report_date: '2026-08-01',
          report_date_timezone: 'UTC',
          exported_at: '2026-08-28T03:00:00.000Z',
          soundlink_id: 'sl_abc123',
          soundlink_name: 'Midnight Drive',
          soundlink_target_type: 'track',
          soundlink_target_isrc: 'DEXW62500259',
          soundlink_target_spotify_track_id: '11dFghVXANMlKmJXsNCbNl',
          soundlink_target_playlist_id: null,
          engagement_context: 'catalog',
          country_code: 'US',
          engaged_track_isrc: 'DEXW62500001',
          engaged_spotify_track_id: '4cOdK2wGLETKBW3PvgPWqT',
          engaged_track_name: 'Till The Sunrise',
          playlist_position: null,
          new_listeners: 42,
          returning_listeners: 18,
          listeners: 60,
          new_listener_streams: 58,
          returning_listener_streams: 31,
          streams: 89,
          spl: 1.48,
        },
      ],
      pagination: {
        page: 1,
        pageSize: 50,
        totalCount: 1,
        totalPages: 1,
      },
    });
  }),

  http.get(`${BASE_URL}/v1/soundlinks/:soundlinkId/metrics/engagement/export`, () => {
    const row = JSON.stringify({
      provider: 'soundlink',
      account_id: 'org_xyz',
      schema_version: '1.0',
      report_date: '2026-08-01',
      report_date_timezone: 'UTC',
      exported_at: '2026-08-28T03:00:00.000Z',
      soundlink_id: 'sl_abc123',
      soundlink_name: 'Midnight Drive',
      soundlink_target_type: 'track',
      soundlink_target_isrc: 'DEXW62500259',
      soundlink_target_spotify_track_id: '11dFghVXANMlKmJXsNCbNl',
      soundlink_target_playlist_id: null,
      engagement_context: 'catalog',
      country_code: 'US',
      engaged_track_isrc: 'DEXW62500001',
      engaged_spotify_track_id: '4cOdK2wGLETKBW3PvgPWqT',
      engaged_track_name: 'Till The Sunrise',
      playlist_position: null,
      new_listeners: 42,
      returning_listeners: 18,
      listeners: 60,
      new_listener_streams: 58,
      returning_listener_streams: 31,
      streams: 89,
      spl: 1.48,
    });

    return new HttpResponse(`${row}\n`, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson',
        'X-Row-Count': '1',
      },
    });
  }),

  http.post(
    `${BASE_URL}/v1/campaigns/metrics/breakdown/export/batch`,
    async ({ request }) => {
      const body = (await request.json()) as { campaignIds: string[] };
      const lines = body.campaignIds
        .map((campaignId) =>
          JSON.stringify({
            provider: 'soundlink',
            campaign_id: campaignId,
            country_code: 'US',
          }),
        )
        .join('\n');
      return new HttpResponse(`${lines}\n`, {
        status: 200,
        headers: {
          'Content-Type': 'application/x-ndjson',
          'X-Row-Count': String(body.campaignIds.length),
        },
      });
    },
  ),

  http.post(
    `${BASE_URL}/v1/campaigns/metrics/engagement/export/batch`,
    async ({ request }) => {
      const body = (await request.json()) as { campaignIds: string[] };
      const row = JSON.stringify({
        provider: 'soundlink',
        campaign_id: body.campaignIds[0],
        engagement_context: 'catalog',
        streams: 89,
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

  http.post(`${BASE_URL}/v1/campaigns/activity/batch`, async ({ request }) => {
    const body = (await request.json()) as { campaignIds: string[] };
    return successEnvelope({
      items: body.campaignIds.map((campaignId) => ({
        campaignId,
        items: [
          {
            event_type: 'budget_increase',
            timestamp: '2026-04-01T12:00:00.000Z',
            summary: 'Budget increased',
          },
        ],
        pagination: { page: 1, pageSize: 20, totalCount: 1, totalPages: 1 },
      })),
    });
  }),

  http.post(`${BASE_URL}/v1/campaigns/metrics/overview/batch`, async ({ request }) => {
    const body = (await request.json()) as { campaignIds: string[] };
    return successEnvelope({
      items: body.campaignIds.map((campaignId) => ({
        campaignId,
        listeners: 20,
        total_listeners: 25,
        streams: 60,
        followers: 5,
        impressions: 1000,
        ad_clicks: 50,
        link_clicks: 40,
        spend_media: 80,
        spend_total: 100,
        fees: 20,
        currency: 'USD',
        cpl: 5,
        cpf: 20,
        streams_per_listener: 2.4,
      })),
    });
  }),

  http.get(`${BASE_URL}/v1/campaigns/:campaignId/metrics/retention-weekly`, () => {
    return successEnvelope({
      items: [
        {
          soundlink_id: 'sl_from_campaign',
          cohort_week: '2026-08-03',
          cohort_week_timezone: 'UTC',
          country_code: null,
          cohort_size: 40,
          days: [{ day: 0, active_users: 40, pct: 1, streams: 40 }],
          weeks: [{ week: 0, active_users: 40, pct: 1, streams: 80 }],
        },
      ],
    });
  }),

  http.get(`${BASE_URL}/v1/soundlinks/:soundlinkId/metrics/retention-weekly`, () => {
    return successEnvelope({
      items: [
        {
          soundlink_id: 'sl_abc123',
          cohort_week: '2026-08-03',
          cohort_week_timezone: 'UTC',
          country_code: null,
          cohort_size: 40,
          days: [{ day: 0, active_users: 40, pct: 1, streams: 40 }],
          weeks: [{ week: 0, active_users: 40, pct: 1, streams: 80 }],
        },
      ],
    });
  }),

  http.post(`${BASE_URL}/v1/soundlinks/:soundlinkId/test-events`, ({ params }) => {
    return successEnvelope({
      status: 'sent',
      soundlinkId: String(params.soundlinkId),
    });
  }),

  http.post(`${BASE_URL}/v1/soundlinks/metrics/breakdown/export/batch`, () => {
    const row = JSON.stringify({
      provider: 'soundlink',
      account_id: 'org_xyz',
      schema_version: '1.0',
      report_date: '2026-08-01',
      report_date_timezone: 'UTC',
      exported_at: '2026-08-28T03:00:00.000Z',
      soundlink_id: 'sl_abc123',
      soundlink_name: 'Midnight Drive',
      soundlink_target_type: 'track',
      soundlink_target_isrc: null,
      soundlink_target_spotify_track_id: '11dFghVXANMlKmJXsNCbNl',
      soundlink_target_playlist_id: null,
      country_code: 'US',
      views: 10,
      link_clicks: 5,
      spotify_link_clicks: 5,
      apple_music_link_clicks: 0,
      youtube_music_link_clicks: 0,
      streams: 8,
      listeners: 4,
      new_listeners: 4,
      returning_listeners: 0,
      new_listener_streams: 8,
      returning_listener_streams: 0,
      followers: 1,
      streams_per_listener: 2,
      ctr_lp: 0.5,
    });

    return new HttpResponse(`${row}\n`, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson',
        'X-Row-Count': '1',
      },
    });
  }),

  http.post(`${BASE_URL}/v1/soundlinks/metrics/retention/export/batch`, () => {
    const row = JSON.stringify({
      provider: 'soundlink',
      account_id: 'org_xyz',
      schema_version: '1.1',
      cohort_date: '2026-08-01',
      cohort_date_timezone: 'UTC',
      exported_at: '2026-08-28T03:00:00.000Z',
      soundlink_id: 'sl_abc123',
      soundlink_name: 'Midnight Drive',
      soundlink_target_type: 'track',
      soundlink_target_isrc: null,
      soundlink_target_spotify_track_id: '11dFghVXANMlKmJXsNCbNl',
      soundlink_target_playlist_id: null,
      country_code: 'us',
      cohort_size: 16,
      returned_on_day_1: null,
      retention_by_day_1: null,
      streams_on_day_1: null,
      returned_on_day_2: null,
      retention_by_day_2: null,
      streams_on_day_2: null,
      returned_on_day_3: null,
      retention_by_day_3: null,
      streams_on_day_3: null,
      returned_on_day_4: null,
      retention_by_day_4: null,
      streams_on_day_4: null,
      returned_on_day_5: null,
      retention_by_day_5: null,
      streams_on_day_5: null,
      returned_on_day_6: null,
      retention_by_day_6: null,
      streams_on_day_6: null,
      returned_on_day_7: null,
      retention_by_day_7: null,
      streams_on_day_7: null,
    });

    return new HttpResponse(`${row}\n`, {
      status: 200,
      headers: {
        'Content-Type': 'application/x-ndjson',
        'X-Row-Count': '1',
      },
    });
  }),

  http.post(`${BASE_URL}/v1/videos/import`, async ({ request }) => {
    const body = (await request.json()) as { videos?: unknown[] };
    return HttpResponse.json(
      {
        data: {
          sessionId: 'session-1',
          status: 'processing',
          count: body.videos?.length ?? 1,
        },
        meta: { requestId: REQUEST_ID },
      },
      { status: 202 },
    );
  }),

  http.get(`${BASE_URL}/v1/videos/import/:sessionId`, ({ params }) =>
    successEnvelope({
      sessionId: params.sessionId,
      status: 'ready',
      videoId: 'video-1',
    }),
  ),
];
