# Public API emulator

Local, stateful stand-in for the Soundlink Public API. Use it in automated tests for wallet campaign flows without Meta spend or a hosted sandbox.

Import: `soundlink/api-emulator` (not re-exported from `soundlink`).

Works with the SDK **or** plain `fetch` / curl — anything that can hit HTTP on the same machine.

## Quick start (SDK)

```ts
import { Soundlink } from 'soundlink';
import { createApiEmulator } from 'soundlink/api-emulator';

const apiKey = 'sk_emulator_test';
const emu = createApiEmulator({
  apiKey,
  initialWalletBalance: 500,
  plan: 'enterprise', // optional — sets the paid-campaign fee
});

const server = await emu.listen(); // 127.0.0.1 only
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
await soundlink.campaigns.stop(created!.campaignId, {
  idempotencyKey: 'stop-1',
});

await server.close();
```

Same lifecycle without TCP: `emu.dispatch({ method, path, headers, body })`.

## Use from another process (fetch / curl)

`listen` is a normal HTTP server on **loopback only**. Fix the port, keep the process alive, call it from any other local codebase — no SDK required on the client side.

**Process A** (starts the emulator — needs `soundlink`):

```ts
import { createApiEmulator } from 'soundlink/api-emulator';

const apiKey = 'sk_emulator_test';
const emu = createApiEmulator({
  apiKey,
  initialWalletBalance: 500,
  plan: 'enterprise',
});
const server = await emu.listen({ port: 8787 });
console.log(`api-emulator at ${server.baseUrl}`);
// leave this process running
```

**Process B** (your app, tests, curl — same machine):

```ts
const base = 'http://127.0.0.1:8787';
const apiKey = 'sk_emulator_test';

const created = await fetch(`${base}/v1/campaigns`, {
  method: 'POST',
  headers: {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
    'Idempotency-Key': 'demo-1',
  },
  body: JSON.stringify({
    spotifyUrl: 'https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh',
    dailyBudget: 10,
    durationDays: 7,
    genre: 'Pop',
    strategyType: 'maximum_growth',
  }),
}).then((r) => r.json());

const campaignId = created.data.campaignId;

await fetch(`${base}/__emulator/campaigns/${campaignId}/transition`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ action: 'activate' }),
});

await fetch(`${base}/v1/campaigns/${campaignId}`, {
  headers: { Authorization: `Bearer ${apiKey}` },
}).then((r) => r.json());
```

```bash
curl -s http://127.0.0.1:8787/v1/ping -H "Authorization: Bearer sk_emulator_test"
```

Limits: bind is always `127.0.0.1` (not reachable from other machines / default Docker networks without host networking). Harness routes (`/__emulator/*`) have no auth — that is why listen refuses non-loopback hosts.

## Lifecycle

| Step       | How                                                                           |
| ---------- | ----------------------------------------------------------------------------- |
| Create     | `POST /v1/campaigns` — debits `dailyBudget × durationDays`, status `creating` |
| Activate   | harness `activate` → `active` + seeded metrics                                |
| Spend      | harness `set_spend` with `{ mediaSpendUsd }` (0 … committed)                  |
| Renew      | harness `renew` — charge the next cycle, or end when auto-renew is off        |
| Stop / end | public `stop` or harness `end` → refunds unspent gross                        |

Wallet after settle: `reserved === 0`, `available === balance`.

## Harness

No auth. Prefer `emu.transition` / `emu.setWallet` / `emu.reset` / `emu.failNext` in-process when you own the Node process.

| Action                    | Effect                                                   |
| ------------------------- | -------------------------------------------------------- |
| `activate`                | `creating` → `active`; seeds overview listeners          |
| `reject_meta`             | → `inactive` **without** refund                          |
| `set_spend`               | sets media spend (before refund)                         |
| `set_metrics`             | sets spend, listeners, streams or cycleDay               |
| `end`                     | → `ended` + refund                                       |
| `renew`                   | next cycle, `renew_failed`, or `ended` if auto-renew off |
| `disapprove_creatives`    | creatives children report `delivery_state: disapproved`  |
| `POST /__emulator/wallet` | `{ balance }` — top-up without clearing campaigns        |
| `POST /__emulator/reset`  | wipe campaigns, idempotency, restore initial balance     |
| `POST /__emulator/fault`  | fail the next authenticated `/v1` calls                  |

```http
POST /__emulator/campaigns/{campaignId}/transition
Content-Type: application/json

{ "action": "set_spend", "mediaSpendUsd": 40 }
```

`set_metrics` takes any of `mediaSpendUsd`, `listeners`, `streams` and `cycleDay`, and changes only the ones you send. CPL, fees and `spend_total` are recomputed from the spend and the fee rate, the same as after `set_spend`. `listeners` and `streams` are non-negative integers. `cycleDay` is an integer from `1` to `durationDays`, and a new campaign starts on day `1`. Values set while the campaign is `creating` survive `activate`; fields you do not set keep the activation defaults. With the typed helper, pass the spend as the third argument and the rest as the fifth: `emu.transition(id, 'set_metrics', 40, undefined, { listeners: 100, streams: 250, cycleDay: 3 })`.

`failNext` (or `POST /__emulator/fault` with `{ "fault" }`) accepts `timeout`, `conflict`, or `server_error`. `conflict` is one `409 idempotency_key_conflict`. `server_error` is `500 internal_error` for the call plus `maxRetries` (omit it to use the SDK default), then the next call succeeds. Pass the same `maxRetries` the client uses. `timeout` writes nothing on `listen`; in-process `dispatch` returns `hang: true` and status `408`, which is not sent on the socket. A second arm while one is pending is rejected (`failNext` throws; the HTTP route returns `400`). The fault does not change the wallet, and `reset` clears it. A missing API key is still `401` and leaves the fault armed.

## Options

| Option                 | Default            | Notes                                                      |
| ---------------------- | ------------------ | ---------------------------------------------------------- |
| `apiKey`               | `sk_emulator_test` | Must start with `sk_`; same value in SDK / `Authorization` |
| `initialWalletBalance` | `1000`             | USD                                                        |
| `plan`                 | —                  | Sets the paid-campaign fee. See table below                |
| `feeRate`              | `0` (or plan fee)  | Always overrides plan fee; must be in `[0, 1)`             |
| `organizationId`       | `org_emulator`     | Returned on campaign detail                                |

### Plans

Local test presets, not the public price list. Pass `feeRate` when the test needs a specific rate.

| Plan                             | Fee    |
| -------------------------------- | ------ |
| _(omit)_                         | `0`    |
| `free` / `artist_pro` / `studio` | `0.2`  |
| `label_power`                    | `0.15` |
| `enterprise`                     | `0.1`  |

`emu.getPlan()` → fee and premium flag. `premium` is metadata only (does not change `/v1` payloads).

## Recipes

**Insufficient credit (402)** — top up, then retry with a **new** `Idempotency-Key`:

```ts
const low = createApiEmulator({ apiKey, initialWalletBalance: 10 });
await low.listen();
// create with idempotencyKey 'create-1' → 402 insufficient_credit
low.setWallet(500);
// create with idempotencyKey 'create-2' → 201
```

Create `402` does not store the key in this emulator, so the same key would also succeed after `setWallet`. Do not rely on that. The public API can replay a recorded `402`, and the documented retry is a new key.

**Meta reject** — no wallet credit until you stop:

```ts
await emu.transition(id, 'reject_meta'); // inactive, balance unchanged
await soundlink.campaigns.stop(id, { idempotencyKey: 'stop-reject' }); // full refund
```

**Partner-upload creative disapproval** (`delivery_state`, `delivery_reason`):

```ts
await emu.transition(id, 'activate');
await emu.transition(id, 'disapprove_creatives', undefined, 'Spam');
const { data } = await soundlink.metrics.creatives(id);
// data.creatives[0].children[0].delivery_state === 'disapproved'
// data.creatives[0].children[0].delivery_reason === 'Spam'
```

Omit the reason to get `delivery_reason: null` while `delivery_state` stays `disapproved`. A later `disapprove_creatives` call without a reason keeps the reason already set. A blank reason (empty or only spaces) is stored as `null`, and surrounding spaces are trimmed.

**`full_control` creatives** (`creativeDirection`):

```ts
const { data: created } = await soundlink.campaigns.create(
  {
    spotifyUrl: 'https://open.spotify.com/track/4iV5W9uYEdYUVa79Axb7Rh',
    dailyBudget: 10,
    durationDays: 7,
    genre: 'Pop',
    strategyType: 'maximum_growth',
    creativeDirection: {
      type: 'full_control',
      selectedCreatives: [
        { videoId, useEmbeddedVideoAudio: false, caption: 'Hear the preview' },
      ],
    },
  },
  { idempotencyKey: 'full-control-1' },
);

const { data } = await soundlink.metrics.creatives(created!.campaignId);
// data.creatives[0].video_id === videoId
// data.creatives[0].children[0].caption === 'Hear the preview'
```

The emulator stores each `selectedCreatives` entry and returns one creative per `videoId`, in order. `useEmbeddedVideoAudio` defaults to `true`. A caption is trimmed, and an empty one means no caption, which the emulator reports as `''`. Campaign totals are reported on the first creative, and the other creatives report zeros, so the sum across creatives matches the overview. Per-creative delivery is not simulated. Campaigns without `full_control` keep the placeholder creative.

**Auto-renew and batch overview**:

```ts
await emu.transition(id, 'activate'); // harness, or use an existing helper
await soundlink.campaigns.updateAutoRenew(
  id,
  { autoRenew: true },
  { idempotencyKey: 'auto-renew-1' },
);
const { data } = await soundlink.metrics.overviewBatch({ campaignIds: [id] });
// data.items[0].campaignId === id
```

`PUT /v1/campaigns/:id/auto-renew` is accepted only while the campaign is `active` or `renew_failed`. Setting the stored value again is a no-op success. `POST /v1/campaigns/metrics/overview/batch` returns one overview per ID, in request order. Duplicate IDs are ignored, unknown IDs are omitted, and the request is rejected above 50 IDs. `startDate` and `endDate` are validated as `YYYY-MM-DD`, but the emulator returns lifetime totals either way, the same as the single-campaign overview.

`GET /v1/campaigns/:id` returns `nextRenewalAt` while the campaign is `active` and `autoRenew` is `true`, and `null` otherwise (before activation, with auto-renew off, while `renew_failed`, and after `stop`, `end` or `reject_meta`). It is the cycle start plus `durationDays`. The cycle starts at activation, whenever `set_metrics` sends `cycleDay` (the start moves to `cycleDay - 1` days ago), and again when `renew` starts a new cycle (the start moves to now). So `nextRenewalAt` is `durationDays - cycleDay + 1` days from the moment you set `cycleDay`, one day more than the days-remaining count the budget increase uses. The emulator does not advance `cycleDay` with the clock, so the value stays fixed until you set `cycleDay` or call `renew`. The time of day is the cycle start, not midnight UTC.

### Budget increase

`POST /v1/campaigns/:id/budget/increase` follows the Public API modes and rejections, with a simplified model of the amounts:

- **Days remaining** are `durationDays - cycleDay`. Set `cycleDay` with `set_metrics`.
- **`current_cycle` and `current_and_renewals`** are rejected with `400 invalid_request` on the last cycle day (0 days remaining), the emulator's version of the backend's "less than 24 hours left" rule. Otherwise they debit the wallet by `amount`, add `amount` to the committed budget, and raise `dailyBudget` by `amount / remainingDays`. A wallet that cannot cover `amount` returns `402 insufficient_credit` and stores no key.
- **`next_renewal`** is not affected by the days-remaining rule and never debits the wallet. `amount: 0` needs `targetDailyBudget`. Without a target, the next-cycle daily budget grows by `amount / durationDays`.
- `current_and_renewals` also sets the next-cycle daily budget to the new `dailyBudget`, or to `targetDailyBudget` when you send one. `walletNextCycleDailyBudget` in the response reports it, and is `null` for `current_cycle`.
- Only `active` campaigns can be topped up.
- **Not modeled:** the backend's minimum of $1 per remaining day for a current-cycle top-up. The backend also measures time left to the exact cycle end, so its daily-budget change on the second-to-last day can be smaller than the emulator's `amount / 1`.

```ts
await emu.transition(id, 'set_metrics', undefined, undefined, { cycleDay: 4 });
const { data } = await soundlink.campaigns.increaseBudget(
  id,
  { amount: 30, mode: 'current_cycle' },
  { idempotencyKey: 'top-up-1' },
);
// data.walletBalance is the wallet balance after the debit
```

Because the committed budget grows with the top-up, stopping the campaign refunds the unspent part of it.

### Budget decrease

`POST /v1/campaigns/:id/budget/decrease` takes `{ targetDailyBudget, mode }`. It needs an `Idempotency-Key`: a replay returns the stored response, and the same key with a different body or mode returns `409 idempotency_key_conflict`. `mode` is `current_cycle` or `current_and_renewals` (the default). `next_renewal` is not supported for a decrease.

- **Rejected with `400 invalid_request`:** a body that is not an object, a missing or non-positive `targetDailyBudget`, an unknown `mode`, a campaign that is not `active`, a target that is not below the current `dailyBudget`, and the last cycle day (0 days left, `durationDays - cycleDay`, as for the increase). An unknown campaign returns `404 campaign_not_found`.
- **Wallet:** the unspent gross budget minus `target × days left` goes back to the wallet, never less than 0. The committed budget shrinks by the same amount, so a later `stop` refunds only what is still unspent. The backend accepts the request and refunds later. The emulator credits the wallet at once.
- **Campaign:** `dailyBudget` becomes the target for both modes. `current_and_renewals` also sets the next-cycle daily budget to the target and returns it as `walletNextCycleDailyBudget`. `current_cycle` leaves that field out of the response.
- **Not modeled:** the minimum target the backend derives from the campaign's ad sets.

```ts
await emu.transition(id, 'set_metrics', 20, undefined, { cycleDay: 3 });
const { data } = await soundlink.campaigns.decreaseBudget(
  id,
  { targetDailyBudget: 6, mode: 'current_and_renewals' },
  { idempotencyKey: 'lower-1' },
);
// data.accepted === true, data.walletNextCycleDailyBudget === 6
```

### Renew

`renew` is a harness action. Call it with `emu.transition(id, 'renew')` or `POST /__emulator/campaigns/:id/transition` and `{ "action": "renew" }`. The emulator does not end a cycle on the clock, so the test decides when. `renew` works at any `cycleDay`.

A wallet campaign with auto-renew on is charged for the next cycle up front. The charge is the next-cycle daily budget, when a budget increase or decrease has set one, otherwise the current `dailyBudget`, multiplied by `durationDays`. That is the same amount `POST /v1/campaigns` would commit for a new campaign at that daily budget.

On success:

- Status stays `active`.
- `dailyBudget` becomes that next-cycle daily budget, and the stored next-cycle budget is cleared.
- `cycleDay` resets to `1` and the cycle start moves to now, so `nextRenewalAt` is now plus `durationDays`.
- `totalBudget` becomes the new cycle's charge.
- The wallet is debited by that charge exactly once for this call.

Calling `renew` again while the campaign is still `active` starts another cycle and charges again. Each call is a harness step, not a replay of the same renewal.

Spend from the cycle that ended stays in the overview, the batch overview, creative totals, and export totals, so those totals do not decrease. Exports are still built from the current `cycleDay`, so after `renew` they cover the new cycle only and the kept total is split across that cycle's days. The harness response's `mediaSpendUsd` is the new cycle (0 just after `renew`). Later `set_spend` and `set_metrics` set this cycle's spend, from 0 through the new `totalBudget`, and the overview adds it to the earlier total.

Unspent budget from the cycle that ended is not credited to the wallet when renewal succeeds. Whether the Public API refunds it is unconfirmed, so that credit is not modeled. The spot to change is the success path of `renew`, which debits the new cycle and does not credit the old one.

When the wallet cannot cover the charge, status becomes `renew_failed`. Nothing is debited, `dailyBudget` and `cycleDay` stay as they were, and the campaign stops taking spend (`set_spend` and `set_metrics` are rejected). `nextRenewalAt` is null until the campaign is `active` again. Top up with `emu.setWallet` or `POST /__emulator/wallet`, then call `renew` again. The retry checks the wallet and, when it can pay, applies the success case and charges once. Another `renew` while the wallet is still short leaves `renew_failed` and does not charge. `POST /v1/campaigns/:id/stop` also works on a `renew_failed` campaign: it becomes `stopped` and the unspent part of the cycle that just ended goes back to the wallet once.

When auto-renew is off, `renew` ends the campaign (`ended`) and refunds the unspent part of the current cycle, the same refund as harness `end`. That includes a `renew_failed` campaign after auto-renew is turned off.

`renew` on any other status (`creating`, `inactive`, `ended`, `stopped`, and the rest) returns `400 invalid_request`. An unknown campaign returns `404 campaign_not_found` and does not change the wallet.

Not modeled:

- The transient status `renewing`. `renew` returns `active` or `renew_failed` directly.
- `renew_awaiting_charge`, and refilling the wallet from a card. The emulator has no card auto-recharge, so a short wallet goes straight to `renew_failed` until the test tops it up.
- A refund of the previous cycle's unspent budget when renewal succeeds. Not modeled / unconfirmed.

```ts
await emu.transition(id, 'set_metrics', 40, undefined, { cycleDay: 7 });
await emu.transition(id, 'renew');
// status is still active, cycleDay is 1, nextRenewalAt moved forward
// the wallet was debited dailyBudget × durationDays
// overview spend_media is still 40
```

### Add creatives

`POST /v1/campaigns/:id/creatives` appends 1 to 5 `selectedCreatives` to an `active` track campaign and returns `202 { campaignId, status: 'adding_creatives', videoCount }`. It needs an `Idempotency-Key`. A replay returns the stored response, and the same key with a different body returns `409 idempotency_key_conflict`.

```ts
await soundlink.campaigns.addCreatives(
  id,
  { selectedCreatives: [{ videoId: 'vid-a', caption: 'New drop' }] },
  { idempotencyKey: 'add-1' },
);
// metrics/creatives now lists vid-a
```

- Creatives show up in `metrics/creatives` at once. Rendering and the `CAMPAIGN_AD_CREATIVES_ADDED` activity event are not simulated.
- Once a campaign has real creatives, they replace the partner-upload placeholder in `metrics/creatives`.
- Not modeled: the `409 creatives_addition_in_progress` response, and the Meta-ads and video-ownership checks.
- A campaign that is not `active`, or a playlist campaign, returns `400 invalid_request`. An unknown campaign returns `404 campaign_not_found`.

### Breakdown and engagement exports

`GET /v1/campaigns/:id/metrics/breakdown/export` and `GET /v1/campaigns/:id/metrics/engagement/export` return JSONL (`application/x-ndjson`, with an `X-Row-Count` header). The rows come from the metrics you set with `set_metrics`, so the totals match the overview.

```ts
await emu.transition(id, 'set_metrics', 40, undefined, {
  listeners: 100,
  streams: 250,
  cycleDay: 4,
});
const { data } = await soundlink.metrics.breakdown.export.collect(id);
// data.rows has 12 rows: 4 days × 3 countries
```

- **Days:** the last `cycleDay` days, ending today (UTC). A new campaign has 1 day. A campaign that is still `creating` has not delivered, so it returns an empty `200` with `X-Row-Count: 0`.
- **Countries:** a fixed list, `DE`, `GB` and `US`, for every campaign. `tierTargeting` is not stored.
- **Splitting:** each total is split evenly across the days and countries. The remainder goes to the earliest rows, so the sums are exact. Over all active days, breakdown `spend_media`, `streams` and `listeners` equal the overview. A narrower window returns a subset of those rows, so its sums are smaller.
- **Engagement totals:** engagement `listeners` is new plus returning, as in the row schema, so it sums to the overview's `total_listeners`. `new_listeners` sums to the overview's `listeners`, and `streams` to its `streams`.
- **Status:** engagement rows for today carry the campaign's current status. Earlier days report `active`, because the emulator keeps no status history.
- **Download name:** responses carry `Content-Disposition: attachment; filename="breakdown_{campaignId}_{startDate}_{endDate}.jsonl"` (or `engagement_…`), using the resolved window.
- **`engagementContext`:** `playlist` for a playlist campaign, otherwise `catalog`. Filtering for the other context returns an empty `200`. The engaged track is the promoted track, or the placeholder `emulator_track` for a playlist campaign.
- **Dates:** `endDate` defaults to today and `startDate` to 89 days before `endDate`. A range wider than 90 days returns `400 invalid_query_parameter`, and `endDate` before `startDate` returns `400 invalid_date_range`. A future `endDate` is allowed.
- **Fees:** each row's `fees` use the same rate as the overview and are rounded per row, so across rows they can differ from the overview by a cent or two.

**Partial spend + fee**:

```ts
const emu = createApiEmulator({
  apiKey,
  plan: 'enterprise',
  initialWalletBalance: 500,
});
// create committed 70 → activate → set_spend(40) → stop
// refund ≈ 25.56; wallet ≈ 455.56
```

## Errors (match Public API)

| Case                                | Status / code                  |
| ----------------------------------- | ------------------------------ |
| Missing / empty Idempotency-Key     | `400 invalid_request`          |
| Idempotency-Key > 255 chars         | `400 invalid_request`          |
| Same key, different body            | `409 idempotency_key_conflict` |
| `dailyBudget` below 10              | `422 invalid_daily_budget`     |
| Bad `durationDays`                  | `422 invalid_duration_days`    |
| Wallet too low on create            | `402 insufficient_credit`      |
| Bad `full_control` creative         | `400 invalid_request`          |
| Auto-renew on a non-active campaign | `400 invalid_request`          |
| Renew on a status that cannot renew | `400 invalid_request`          |
| Batch overview over 50 IDs          | `400 invalid_request`          |
| Export date range over 90 days      | `400 invalid_query_parameter`  |
| Export `endDate` before `startDate` | `400 invalid_date_range`       |
| Bad / missing API key               | `401 invalid_api_key`          |

Stop Idempotency-Key hashes `{ campaignId }` only. Stopping while `creating` releases the key (same key works after `activate`).

## Not production

- Default fee is `0` unless you set `plan` / `feeRate`.
- Harness routes are emulator-only.
- `reject_meta` does not refund; public `stop` / harness `end` do.
- Create `402` releases the key (unlike some budget-increase replay paths). Retry with a new key anyway.
- Genre, Spotify URL shape, and `strategyType` are not validated, so a value production would reject with `422` can return `201` here.
- Only a subset of `/v1` is implemented (ping, wallet, strategies, campaigns create/get/list/stop/add creatives/budget increase/budget decrease, metrics overview/creatives/creatives batch/breakdown export/engagement export, pixels list/save/delete/test-events).
- Pixel test-events do not call Meta. A saved pixel returns `200` with `status: "sent"`. Send health stays `ok`. `meta_pixel_conflict` and `pixel_in_use` are not returned: one organization, and soundlinks are not stored. Custom pixels are enabled.
