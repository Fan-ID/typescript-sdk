# soundlink

## 2.23.0

### Minor Changes

- [#90](https://github.com/Fan-ID/typescript-sdk/pull/90) [`3fec0ce`](https://github.com/Fan-ID/typescript-sdk/commit/3fec0cef3138a8921d089119f0be5b09ad4f2cd7) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add `videos.import` and `videos.importStatus` to import videos from public HTTPS URLs.

## 2.22.0

### Minor Changes

- [#88](https://github.com/Fan-ID/typescript-sdk/pull/88) [`ecce9bb`](https://github.com/Fan-ID/typescript-sdk/commit/ecce9bb94835990d2dd51924e873bd5047d928f4) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add `metrics.engagement.list` for paginated campaign engagement rows.

## 2.21.1

### Patch Changes

- [#85](https://github.com/Fan-ID/typescript-sdk/pull/85) [`932f6ee`](https://github.com/Fan-ID/typescript-sdk/commit/932f6eecc7cf7985c859beac39b442ae471bd343) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Soundlink create now documents `422 stream_value_default_rate_required` when the organization has no default Stream Value rate. The OpenAPI copy also lists the wallet reasons `campaign_cycle_end` and `campaign_prior_cycle_refund` as Usage.

## 2.21.0

### Minor Changes

- [#82](https://github.com/Fan-ID/typescript-sdk/pull/82) [`b4df4d9`](https://github.com/Fan-ID/typescript-sdk/commit/b4df4d985a07a0432c1d720f4ac8aebfc0212045) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add `spend_total` and `fees` to `CreativeDailyRow` (`metrics.creativeDaily`).

## 2.20.0

### Minor Changes

- [#80](https://github.com/Fan-ID/typescript-sdk/pull/80) [`2f38d07`](https://github.com/Fan-ID/typescript-sdk/commit/2f38d070c3b67d731640f3a176518e3668e6d4eb) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add campaign batch reads: `metrics.breakdown.exportBatch`, `metrics.engagement.exportBatch`, and `campaigns.tiers.batch` (up to 50 IDs).

- [#76](https://github.com/Fan-ID/typescript-sdk/pull/76) [`03051b4`](https://github.com/Fan-ID/typescript-sdk/commit/03051b4c6e7c261ac9aa0266448872f3a736fb16) Thanks [@yijencheng](https://github.com/yijencheng)! - Add `POST /v1/campaigns/:id/budget/decrease` to the API emulator: both modes, wallet refund of the unspent budget, idempotent replay, and the backend's validation rules.

- [#77](https://github.com/Fan-ID/typescript-sdk/pull/77) [`9f971ff`](https://github.com/Fan-ID/typescript-sdk/commit/9f971ff86f9767ebf3447f430d9e22447ac8e273) Thanks [@yijencheng](https://github.com/yijencheng)! - Add a `renew` harness transition to the API emulator so a wallet campaign can start its next cycle, fail that charge when the wallet is short, or end and refund when auto-renew is off.

### Patch Changes

- [#78](https://github.com/Fan-ID/typescript-sdk/pull/78) [`5597f77`](https://github.com/Fan-ID/typescript-sdk/commit/5597f778cccdad8d58838f97ee4dfbe6d37e054f) Thanks [@hieuduy1751](https://github.com/hieuduy1751)! - API emulator: budget increase (`current_cycle`, `current_and_renewals`) and budget decrease are now rejected only on the last cycle day, matching the Public API's 24-hour rule. They were rejected with 2 and 3 days left. The error message now matches the Public API: `Campaign {id} has less than 24 hours left in this cycle`.

- [#75](https://github.com/Fan-ID/typescript-sdk/pull/75) [`f9e6b48`](https://github.com/Fan-ID/typescript-sdk/commit/f9e6b481ed5b0d9230500ebfc267da50fb38c80f) Thanks [@yijencheng](https://github.com/yijencheng)! - API emulator: `GET /v1/campaigns/:id` now returns `nextRenewalAt` for active auto-renew campaigns, consistent with `cycleDay` from `set_metrics`. It was always `null`.

## 2.19.0

### Minor Changes

- [#72](https://github.com/Fan-ID/typescript-sdk/pull/72) [`84690a3`](https://github.com/Fan-ID/typescript-sdk/commit/84690a32a254bc40e197288fbc21ecd5626a0063) Thanks [@yijencheng](https://github.com/yijencheng)! - Add `GET /v1/campaigns/:id/metrics/breakdown/export` and `GET /v1/campaigns/:id/metrics/engagement/export` to the API emulator. Rows are JSONL, derived from the metrics set with `set_metrics`.

- [#73](https://github.com/Fan-ID/typescript-sdk/pull/73) [`1556d57`](https://github.com/Fan-ID/typescript-sdk/commit/1556d57b40b48a019112fd458816fb4b2346f778) Thanks [@yijencheng](https://github.com/yijencheng)! - Add `campaigns.addCreatives` for `POST /v1/campaigns/:id/creatives`, and the matching route to the API emulator.

## 2.18.0

### Minor Changes

- [#63](https://github.com/Fan-ID/typescript-sdk/pull/63) [`4661c50`](https://github.com/Fan-ID/typescript-sdk/commit/4661c50ad3bb462630248894412e3a3ec3e93197) Thanks [@yijencheng](https://github.com/yijencheng)! - Add `PUT /v1/campaigns/:id/auto-renew` and `POST /v1/campaigns/metrics/overview/batch` to the API emulator.

- [#65](https://github.com/Fan-ID/typescript-sdk/pull/65) [`ff1ee49`](https://github.com/Fan-ID/typescript-sdk/commit/ff1ee49b093a115a69b335f13060ec0f8d1942ff) Thanks [@yijencheng](https://github.com/yijencheng)! - Add `POST /v1/campaigns/:id/budget/increase` and a `set_metrics` harness action (`mediaSpendUsd`, `listeners`, `streams`, `cycleDay`) to the API emulator.

## 2.17.0

### Minor Changes

- [#59](https://github.com/Fan-ID/typescript-sdk/pull/59) [`d0bfbb7`](https://github.com/Fan-ID/typescript-sdk/commit/d0bfbb795558ac9d651de61339d49409efb6b52f) Thanks [@yijencheng](https://github.com/yijencheng)! - Add `useEmbeddedVideoAudio` and `caption` to `full_control` creatives, and make the API emulator store, validate, and report them. ([#59](https://github.com/Fan-ID/typescript-sdk/pull/59))

- [#60](https://github.com/Fan-ID/typescript-sdk/pull/60) [`7b912c0`](https://github.com/Fan-ID/typescript-sdk/commit/7b912c0cb4f054b6c4a038f499ac803272f59422) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add Public API catch-up: `soundlinks.breakdown.exportBatch`, `soundlinks.retentionExportBatch`, `retentionWeekly` (campaign + soundlink), `campaigns.activityBatch`, `metrics.overviewBatch`, `wallet.transactions`, and `soundlinks.sendTestEvent`. Sync OpenAPI with backend (batch export paths). Introduce `HttpClient.postJsonl` with a 120s default for batch exports.

## 2.16.0

### Minor Changes

- [#56](https://github.com/Fan-ID/typescript-sdk/pull/56) [`bcdd032`](https://github.com/Fan-ID/typescript-sdk/commit/bcdd0320b8706c5ec8e9dffebe5ebf1cca3fafdd) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add `delivery_reason` on creative metrics children: the Meta policy name when `delivery_state` is `disapproved`, otherwise `null`. The local API emulator's `disapprove_creatives` transition accepts an optional `reason` to set it.

## 2.15.0

### Minor Changes

- [#54](https://github.com/Fan-ID/typescript-sdk/pull/54) [`12ace94`](https://github.com/Fan-ID/typescript-sdk/commit/12ace946f1a2d33cc168e3c11e4ff4c300103add) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add optional `delivery_state` on creative metrics children (`disapproved` | `null`, omitted on older APIs). Expose `metrics.creativesBatch`, and teach the local API emulator `GET/POST` creatives metrics plus a `disapprove_creatives` harness transition for integrator tests. Prefer `== null` until every environment returns the field.

## 2.14.0

### Minor Changes

- [#52](https://github.com/Fan-ID/typescript-sdk/pull/52) [`e31f085`](https://github.com/Fan-ID/typescript-sdk/commit/e31f085287d53ae1484e454dd21f6950a58fd36a) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Support daily cohort retention schema 1.1: optional `groupBy: 'country'`, `country_code`, and `streams_on_day_N` on campaign and soundlink `retention()`. Release only after backend SOU-7646 is deployed — older APIs ignore `groupBy` and omit the new fields.

## 2.13.0

### Minor Changes

- [#50](https://github.com/Fan-ID/typescript-sdk/pull/50) [`2cefa2f`](https://github.com/Fan-ID/typescript-sdk/commit/2cefa2fa7f0b21557622dde3c19a4da852a19851) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add emulator pixel list, save, delete, and test-events. Keep `server_error` through the SDK default retries.

## 2.12.0

### Minor Changes

- [#48](https://github.com/Fan-ID/typescript-sdk/pull/48) [`a67f133`](https://github.com/Fan-ID/typescript-sdk/commit/a67f133502a50a8bfd7e1b79ce98c72f97021c0b) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Fail the next emulator request on demand with timeout, 409, or 500.

## 2.11.0

### Minor Changes

- [#46](https://github.com/Fan-ID/typescript-sdk/pull/46) [`6999a0c`](https://github.com/Fan-ID/typescript-sdk/commit/6999a0c643162bdf6c2346977556104d70879e98) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Accept `streamValueEventEnabled` on soundlink create and return it on soundlink detail.

## 2.10.0

### Minor Changes

- [#42](https://github.com/Fan-ID/typescript-sdk/pull/42) [`39e7138`](https://github.com/Fan-ID/typescript-sdk/commit/39e71386d981eff12be880f0096867dfa7042d3f) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add `soundlink/api-emulator` — local stateful Public API emulator for lifecycle tests (`create` → activate/spend → `stop`/`end` refund) without Meta spend.

### Patch Changes

- [#43](https://github.com/Fan-ID/typescript-sdk/pull/43) [`03e87a4`](https://github.com/Fan-ID/typescript-sdk/commit/03e87a48ac5b1b787ccb3ca68ff954297185782c) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add emulator plan presets so paid-campaign tests can set fee with `plan` and `getPlan()`.

## 2.9.0

### Minor Changes

- [#39](https://github.com/Fan-ID/typescript-sdk/pull/39) [`4a19ee6`](https://github.com/Fan-ID/typescript-sdk/commit/4a19ee6a0fb3fb85c71c6435e05b34d8564b62d9) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Sync pixels with SOU-7372 / SOU-7376: `isDefault` + send-health on `Pixel`, optional `isDefault` on update, `pixels.delete` (`204` / `pixel_in_use`), and ID-only `metaPixelId` on soundlink create.

## 2.8.0

### Minor Changes

- [#37](https://github.com/Fan-ID/typescript-sdk/pull/37) [`4e84808`](https://github.com/Fan-ID/typescript-sdk/commit/4e8480800556c4275ec647cf7059e6a94994cde3) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add per-DSP CTA fields on soundlink breakdown rows: `spotify_link_clicks`, `apple_music_link_clicks`, and `youtube_music_link_clicks` (SOU-7424).

## 2.7.0

### Minor Changes

- [#35](https://github.com/Fan-ID/typescript-sdk/pull/35) [`996c60f`](https://github.com/Fan-ID/typescript-sdk/commit/996c60ff063ee181398c3b70535fd07093420fd3) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add cohort retention (`metrics.retention`, `soundlinks.retention`) and listening insights (`campaigns.listeningInsights`, `soundlinks.listeningInsights`) for premium Public API endpoints (SOU-7393). Insights use a 120s per-request timeout.

## 2.6.0

### Minor Changes

- [#33](https://github.com/Fan-ID/typescript-sdk/pull/33) [`a251c84`](https://github.com/Fan-ID/typescript-sdk/commit/a251c8444945bdfce96876b1682299d58a59cf29) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add `pixels.list`, `pixels.update`, and `pixels.sendTestEvent` for `/v1/pixels` (SOU-7393). Requires `pixels:read` / `pixels:write`.

## 2.5.0

### Minor Changes

- [#27](https://github.com/Fan-ID/typescript-sdk/pull/27) [`7cf85a7`](https://github.com/Fan-ID/typescript-sdk/commit/7cf85a7277a6d1a070de8a872249ca365a12a079) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add `campaigns.activity` (`GET /v1/campaigns/{id}/activity`) and `metrics.creativeDaily` (`GET /v1/campaigns/{id}/metrics/creative-daily`). Creative variants include `timestamp_start_ms` and `timestamp_end_ms`.

- [#29](https://github.com/Fan-ID/typescript-sdk/pull/29) [`3abddcb`](https://github.com/Fan-ID/typescript-sdk/commit/3abddcb4b6fab4c0007cb3aba6f9b74b87a44dc0) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Sync Public API field types with schema 1.1 and recent campaign/soundlink additions (SOU-7393): `nextRenewalAt`, overview/breakdown `total_listeners` (and breakdown new/returning splits), tier `learningStatus` / `acknowledgeLearningWarning`, and soundlink `attributionEnabled`. Re-sync the bundled OpenAPI spec.

## 2.4.0

### Minor Changes

- [#21](https://github.com/Fan-ID/typescript-sdk/pull/21) [`573a727`](https://github.com/Fan-ID/typescript-sdk/commit/573a72796581c36457e32aafbbc589e1d109e8cf) Thanks [@Logan190101](https://github.com/Logan190101)! - Add optional `appleMusicUrl` to soundlink create and detail.

- [#22](https://github.com/Fan-ID/typescript-sdk/pull/22) [`cd1ccd5`](https://github.com/Fan-ID/typescript-sdk/commit/cd1ccd5bb5639bf584b56705c6e138830d2e9803) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add `wallet.get`, `campaigns.updateAutoRenew`, and `metrics.creatives`. Create and campaign detail include `autoRenew`. Campaign list and detail include artist, track, and `campaignUrl`. Soundlink create and detail include `youtubeMusicUrl`.

  `CampaignStatus` now matches the Public API: `creating`, `active`, `inactive`, `ended`, `renewing`, `restarting`, `restart_failed`, `renew_awaiting_charge`, `renew_failed`, `stopped`. `paused`, `completed`, and `failed` are removed.

## 2.3.0

### Minor Changes

- [#18](https://github.com/Fan-ID/typescript-sdk/pull/18) [`d8caabc`](https://github.com/Fan-ID/typescript-sdk/commit/d8caabcca24bd23f081d0bc4fe6592e9716ae7fb) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add `soundlinks.create` (`POST /v1/soundlinks`) and `soundlinks.delete` (`DELETE /v1/soundlinks/{id}`). Create requires `soundlinks:write` and `idempotencyKey`. Delete archives the soundlink (`status: archived`) and does not send `Idempotency-Key`.

## 2.2.0

### Minor Changes

- [#14](https://github.com/Fan-ID/lib/pull/14) [`6c562f8`](https://github.com/Fan-ID/lib/commit/6c562f8c323309b649f3f29438924e2901affd50) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Align self-serve soundlink metrics with the campaign-parity Public API. ([SOU-6696](https://linear.app/getsoundlink/issue/SOU-6696))

  - Add `soundlinks.breakdown.list` / `.export` / `.export.collect` (`soundlink_country_daily`)
  - Add `soundlinks.engagement.list` / `.export` / `.export.collect` (`soundlink_engagement_daily`)
  - Remove `soundlinks.metricsTimeseries` and the top-tracks `soundlinks.engagement()` helper
  - Fix `SoundlinkMetricsOverview` types (no new/returning splits on overview)

## 2.1.0

### Minor Changes

- [#11](https://github.com/Fan-ID/lib/pull/11) [`9429f58`](https://github.com/Fan-ID/lib/commit/9429f58799d8fcf4bb53701dec4d3c87dabf2e30) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add self-serve soundlinks API methods (`list`, `get`, `metricsOverview`, `metricsTimeseries`, `engagement`) with TypeScript types. Requires `soundlinks:read`.

## 2.0.0

### Major Changes

- [#SOU-6455](https://linear.app/getsoundlink/issue/SOU-6455) — **Breaking:** the SDK sends `Authorization: Bearer sk_...` instead of the deprecated `x-api-key` header. Constructor API is unchanged (`new Soundlink({ apiKey })`). Migrate by upgrading the package; no code changes required unless you were reading request headers in tests or proxies that expected `x-api-key`.

## 1.2.0

### Minor Changes

- [#3](https://github.com/Fan-ID/lib/pull/3) [`279a718`](https://github.com/Fan-ID/lib/commit/279a718eb13c19d57e6f0db2e3a9fbb29af0b0a8) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add Public API write surface: strategies catalog, campaign create / stop / budget / tiers with `Idempotency-Key`, `generation` on campaign types, expanded error codes. Remove unshipped `metrics.engagement.list`. Sync OpenAPI to the current v1 contract. ([SOU-6003](https://linear.app/getsoundlink/issue/SOU-6003))

## 1.1.1

### Patch Changes

- [`57ed16a`](https://github.com/Fan-ID/lib/commit/57ed16a090e91297845608935cbec8c074d6e15c) Thanks [@jotanarciso](https://github.com/jotanarciso)! - Add TSDoc comments on public methods and types for IDE hover hints and IntelliSense.

## 1.1.0

### Minor Changes

- First official TypeScript SDK release for the Soundlink Public API
- Campaigns: list, get, and `listAll` pagination helper
- Metrics: overview, breakdown, engagement (spec-ready), and JSONL exports with stream + `collect()`
- `{ data, error, meta }` response pattern on all methods
- Node.js 18+ and Edge Runtime support (native `fetch`)

> **Note:** `1.0.0` on npm was an empty placeholder. Use `>=1.1.0` for the SDK.
