# soundlink

Official TypeScript SDK for the [Soundlink Public API](https://docs.getsoundlink.com).

## Install

```bash
npm install soundlink
```

> **Version note:** `2.x` is the current line. `1.x` sent the deprecated `x-api-key` header — upgrade to `2.0.0+` for `Authorization: Bearer`. Write surface (create / budget / stop / tiers) shipped in `1.2.0` and remains in `2.x`.

Requires **Node.js 18+** (native `fetch`). Works in Edge Runtime when `fetch` is available.

## Quickstart

```typescript
import { Soundlink } from 'soundlink';

const soundlink = new Soundlink({
  apiKey: process.env.SOUNDLINK_API_KEY!,
});

// Verify your key
const { data, error, meta } = await soundlink.ping();
if (error) {
  console.error(error.message, meta?.requestId);
  process.exit(1);
}

console.log(data?.status); // "ok"
```

You can also pass the API key directly:

```typescript
const soundlink = new Soundlink('sk_your_prefix_your_secret');
```

## Authentication

Pass your Soundlink API key (`sk_<prefix>_<secret>`) via the client constructor.
The SDK sends it as `Authorization: Bearer sk_...` on every request.

Your organization is determined from the key. Do not send Firebase ID tokens on the Public API host.

Write methods on campaigns require the `campaigns:write` scope and an `Idempotency-Key` (passed as `idempotencyKey` on the method options). Soundlink create also requires `soundlinks:write` and `idempotencyKey`. Soundlink delete requires `soundlinks:write` and does **not** send `Idempotency-Key`.

## Response pattern

Every method returns:

```typescript
type ApiResponse<T> = {
  data: T | null;
  error: ApiError | null;
  meta?: { requestId: string };
};
```

Example:

```typescript
const { data, error } = await soundlink.campaigns.list({ page: 1, pageSize: 100 });

if (error) {
  console.error(error.code, error.message, error.requestId);
  return;
}

console.log(data.items);
```

HTTP errors from the API are **never thrown**. Exceptions are reserved for SDK configuration, parsing, and unexpected transport failures.

## Campaigns

```typescript
const { data, error } = await soundlink.campaigns.list({
  page: 1,
  pageSize: 100,
  sortBy: 'createdAt',
  sortOrder: 'desc',
});

const { data: campaign } = await soundlink.campaigns.get('camp_abc123');
// campaign.generation === 3 → wallet (writable)

const { data: activity } = await soundlink.campaigns.activity('camp_abc123', {
  startDate: '2026-03-01',
});

// Async iterator across all pages
for await (const item of soundlink.campaigns.listAll({ pageSize: 100 })) {
  console.log(item.campaignId, item.generation);
}
```

### Create, budget, tiers, stop (wallet / `generation: 3`)

```typescript
const { data: strategies } = await soundlink.strategies.list();

const { data: created, error: createError } = await soundlink.campaigns.create(
  {
    spotifyUrl: 'https://open.spotify.com/track/...',
    dailyBudget: 20,
    durationDays: 7,
    genre: 'Pop',
    strategyType: 'maximum_growth',
  },
  { idempotencyKey: 'create-mytrack-01' },
);

if (createError || !created) {
  console.error(createError);
  return;
}

await soundlink.campaigns.increaseBudget(
  created.campaignId,
  { amount: 50, mode: 'current_and_renewals' },
  { idempotencyKey: 'budget-inc-01' },
);

// GET returns `tierId`; PATCH expects the same value as `targetingTierId`
const { data: tiers } = await soundlink.campaigns.tiers.get(created.campaignId);
if (!tiers) {
  return;
}
await soundlink.campaigns.tiers.update(created.campaignId, {
  items: tiers.tiers.map((tier) => ({
    targetingTierId: tier.tierId,
    isEnabled: tier.isEnabled,
    newAllocationPercent: tier.allocationPercent,
  })),
});

await soundlink.campaigns.updateAutoRenew(
  created.campaignId,
  { autoRenew: false },
  { idempotencyKey: 'auto-renew-01' },
);

await soundlink.campaigns.stop(created.campaignId, {
  idempotencyKey: 'stop-01',
});

const { data: wallet } = await soundlink.wallet.get();
const { data: tx } = await soundlink.wallet.transactions({ pageSize: 100 });

// wallet.available is balance minus reserved
```

### Pixels (`pixels:read` / `pixels:write`)

```typescript
const { data: pixels } = await soundlink.pixels.list();
// pixels[0].isDefault, .status, .lastErrorCode, .errorSince

await soundlink.pixels.update('1234567890123456', {
  platform: 'meta',
  accessToken: process.env.META_CAPI_TOKEN!,
  isDefault: true,
});

await soundlink.pixels.sendTestEvent('1234567890123456');
await soundlink.pixels.delete('1234567890123456'); // 204 → { data: null, error: null }
```

Custom strategy create (requires `tierTargeting`):

```typescript
const { data: created } = await soundlink.campaigns.create(
  {
    spotifyUrl: 'https://open.spotify.com/track/...',
    dailyBudget: 20,
    durationDays: 7,
    genre: 'Pop',
    strategyType: 'custom',
    tierTargeting: {
      customTiers: [{ name: 'US focus', countries: ['US'], percentBudget: 100 }],
    },
  },
  { idempotencyKey: 'create-custom-01' },
);
```

## Soundlinks (self-serve)

List, get, and metrics require `soundlinks:read`. Create and delete require `soundlinks:write`. Lists only soundlinks **not** linked to a campaign (campaign-backed links use the Campaigns API). Schemas have no spend/fee fields.

```typescript
const { data, error } = await soundlink.soundlinks.list({
  page: 1,
  pageSize: 100,
  sortBy: 'createdAt',
  sortOrder: 'desc',
});

const { data: created } = await soundlink.soundlinks.create(
  {
    name: 'Midnight Drive',
    spotifyUrl: 'https://open.spotify.com/track/11dFghVXANMlKmJXsNCbNl',
  },
  { idempotencyKey: 'create-midnight-drive-01' },
);

const { data: detail } = await soundlink.soundlinks.get('sl_abc123');
// detail.streamValueEventEnabled, detail.autoFollow, detail.appleMusicUrl, detail.youtubeMusicUrl

const { data: archived } = await soundlink.soundlinks.delete('sl_abc123');
// archived.status === 'archived'

const { data: overview } = await soundlink.soundlinks.metricsOverview('sl_abc123', {
  startDate: '2026-08-01',
  endDate: '2026-08-31',
});

const { data: breakdown } = await soundlink.soundlinks.breakdown.list('sl_abc123', {
  page: 1,
  pageSize: 50,
});

const { data: engagement } = await soundlink.soundlinks.engagement.list('sl_abc123', {
  engagementContext: 'catalog',
});

// JSONL: soundlinks.breakdown.export / soundlinks.engagement.export (same pattern as Metrics below)

// Batch JSONL (up to 50 IDs; 120s timeout)
const { data: batch } = await soundlink.soundlinks.breakdown.exportBatch({
  soundlinkIds: ['sl_a', 'sl_b'],
  startDate: '2026-08-01',
  endDate: '2026-08-31',
});
const { data: retentionBatch } =
  await soundlink.soundlinks.retentionExportBatch.collect({
    soundlinkIds: ['sl_a', 'sl_b'],
    groupBy: 'country',
  });

// Premium: cohort retention + listening insights (same as Metrics section)
const { data: retention } = await soundlink.soundlinks.retention('sl_abc123', {
  groupBy: 'country', // optional; omit for the global rollup (requires API schema 1.1+)
});
const { data: retentionWeekly } =
  await soundlink.soundlinks.retentionWeekly('sl_abc123');
const { data: insight } = await soundlink.soundlinks.listeningInsights(
  'sl_abc123',
  'stream-split',
);
await soundlink.soundlinks.sendTestEvent('sl_abc123');
```

## Metrics

```typescript
const { data: overview } = await soundlink.metrics.overview('camp_abc123', {
  startDate: '2026-01-01',
  endDate: '2026-03-31',
});

const { data: overviewBatch } = await soundlink.metrics.overviewBatch({
  campaignIds: ['camp_a', 'camp_b'],
  startDate: '2026-01-01',
  endDate: '2026-03-31',
});

const { data: activityBatch } = await soundlink.campaigns.activityBatch({
  campaignIds: ['camp_a', 'camp_b'],
});

const { data: tiersBatch } = await soundlink.campaigns.tiers.batch({
  campaignIds: ['camp_a', 'camp_b'],
});

const { data: creatives } = await soundlink.metrics.creatives('camp_abc123');
// lifetime snapshot, grouped by background video. No date range.

const { data: creativeDaily } = await soundlink.metrics.creativeDaily('camp_abc123', {
  startDate: '2026-03-01',
  endDate: '2026-03-31',
});

const { data: breakdown } = await soundlink.metrics.breakdown.list('camp_abc123', {
  page: 1,
  pageSize: 50,
});

// Cohort retention — premium plan (`403 premium_plan_required` otherwise)
// Requires Public API daily retention schema 1.1+ (backend SOU-7646).
const { data: retention } = await soundlink.metrics.retention('camp_abc123', {
  startDate: '2026-08-01',
  endDate: '2026-08-31',
  groupBy: 'country', // optional; omit for the global rollup
});
const { data: retentionWeekly } =
  await soundlink.metrics.retentionWeekly('camp_abc123');

// Listening insights — premium; SDK uses a 120s timeout (API often takes 30–50s)
const { data: insight } = await soundlink.campaigns.listeningInsights(
  'camp_abc123',
  'other-artists',
);
```

### JSONL exports (streaming)

Export endpoints stream newline-delimited JSON. Use `for await` for pipelines:

```typescript
const { data: stream, error } = await soundlink.metrics.breakdown.export(
  'camp_abc123',
  {
    startDate: '2026-01-01',
    endDate: '2026-03-31',
  },
);

if (error || !stream) return;

for await (const row of stream) {
  await warehouse.insert(row);
}
```

Collect all rows into memory when the dataset is small:

```typescript
const { data } = await soundlink.metrics.breakdown.export.collect('camp_abc123');
console.log(data?.rowCount, data?.rows);
```

Engagement exports work the same way:

```typescript
const { data: stream } = await soundlink.metrics.engagement.export('camp_abc123', {
  engagementContext: 'catalog',
});

const { data: breakdownBatch } = await soundlink.metrics.breakdown.exportBatch({
  campaignIds: ['camp_a', 'camp_b'],
  startDate: '2026-01-01',
  endDate: '2026-03-31',
});
const { data: engagementBatch } =
  await soundlink.metrics.engagement.exportBatch.collect({
    campaignIds: ['camp_a'],
  });
```

## Videos

Import videos into your organization library from public HTTPS MP4 or QuickTime (`.mov`) URLs. Both methods require `videos:write`. Send one `url` or up to 5 `videos`.

```typescript
const { data: session, error } = await soundlink.videos.import({
  url: 'https://cdn.example.com/promo.mp4',
});

const { data: batch } = await soundlink.videos.import({
  videos: [
    { url: 'https://cdn.example.com/a.mp4' },
    { url: 'https://cdn.example.com/b.mov' },
  ],
});

// Poll until status is 'ready', 'partial', or 'failed'
const { data: status } = await soundlink.videos.importStatus(session!.sessionId);
// status.videoId (single), status.videoIds and status.counts (batch), status.error (failed)
```

Use the returned video IDs in `selectedCreatives` when creating a `full_control` campaign or adding creatives. `soundlink.videos.import` does not take an `Idempotency-Key` and is not retried automatically. On `429 rate_limit_exceeded`, wait `error.retryAfter` seconds before trying again.

## Configuration

```typescript
const soundlink = new Soundlink({
  apiKey: process.env.SOUNDLINK_API_KEY!,
  baseUrl: 'https://api.getsoundlink.com', // default
  timeout: 30_000, // ms, default
  maxRetries: 2, // retries on 429/5xx (same Idempotency-Key on writes), default
  fetch: customFetch, // optional, for Edge/tests
});
```

## Error codes

| Code                       | Typical HTTP |
| -------------------------- | ------------ |
| `invalid_api_key`          | 401          |
| `api_key_revoked`          | 401          |
| `api_key_expired`          | 401          |
| `invalid_token`            | 401          |
| `insufficient_scope`       | 403          |
| `access_denied`            | 403          |
| `wallet_not_enabled`       | 403          |
| `not_found`                | 404          |
| `campaign_not_found`       | 404          |
| `invalid_request`          | 400          |
| `invalid_query_parameter`  | 400          |
| `invalid_date_range`       | 400          |
| `page_size_exceeded`       | 400          |
| `insufficient_credit`      | 402          |
| `idempotency_key_conflict` | 409          |
| `tier_update_cooldown`     | 409          |
| `rate_limit_exceeded`      | 429          |
| `internal_error`           | 500          |

Include `meta.requestId` (or `error.requestId`) when contacting Soundlink support. On `402 insufficient_credit`, check `error.details` for `available` / `required` wallet amounts.

## API reference

Full endpoint documentation: [docs.getsoundlink.com](https://docs.getsoundlink.com).

OpenAPI spec shipped with this package: `openapi/soundlink-public-api-v1.yaml`.

## Test before publish

Smoke test against the live API (uses the local SDK source, not npm):

```bash
# Option A — .env file
cp .env.example .env
# edit .env → SOUNDLINK_API_KEY=sk_...

npm run test:live

# Option B — inline
SOUNDLINK_API_KEY=sk_your_prefix_your_secret npm run test:live

# Option C — CLI argument
npm run test:live -- sk_your_prefix_your_secret
```

The script runs: `ping` → `strategies.list` → `campaigns.list` (checks `generation`) → `campaigns.get` → `metrics.overview` (best effort).

Opt-in write smoke (debits wallet — use a sandbox org):

```bash
SOUNDLINK_LIVE_WRITE=1 \
SOUNDLINK_LIVE_SPOTIFY_URL='https://open.spotify.com/track/...' \
SOUNDLINK_API_KEY=sk_... \
npm run test:live
```

## Local Public API emulator

Local integration tests without Meta spend: import `soundlink/api-emulator`, `listen` on loopback, drive lifecycle with harness transitions (`activate` / `set_spend` / `reject_meta` / `end` / `renew`). Works with the SDK **or** plain `fetch` / curl (fix `port` and call from another local process).

Full guide: **[docs/api-emulator.md](./docs/api-emulator.md)**.

```ts
import { Soundlink } from 'soundlink';
import { createApiEmulator } from 'soundlink/api-emulator';

const apiKey = 'sk_emulator_test';
const emu = createApiEmulator({
  apiKey,
  initialWalletBalance: 500,
  plan: 'enterprise',
});
const server = await emu.listen(); // or { port: 8787 } for fetch from another process
const soundlink = new Soundlink({ apiKey, baseUrl: server.baseUrl });

const { data: created } = await soundlink.campaigns.create(
  {
    spotifyUrl: 'https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh',
    dailyBudget: 10,
    durationDays: 7,
    genre: 'Pop',
    strategyType: 'maximum_growth',
  },
  { idempotencyKey: 'demo-1' },
);
await emu.transition(created!.campaignId, 'activate');
await soundlink.metrics.overview(created!.campaignId);
await soundlink.campaigns.stop(created!.campaignId, { idempotencyKey: 'stop-1' });
await server.close();
```

## Roadmap

- Webhook helpers — when Public API webhooks ship

## Releases

GitHub Releases are created automatically when a **Version packages** PR is merged. Release notes come from `CHANGELOG.md`, with PR/issue links when referenced in changesets.

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the full flow.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

MIT
