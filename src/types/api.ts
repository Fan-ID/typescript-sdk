/** Stable snake_case error codes returned by the Soundlink Public API. */
export type PublicApiErrorCode =
  | 'invalid_api_key'
  | 'invalid_token'
  | 'api_key_revoked'
  | 'api_key_expired'
  | 'access_denied'
  | 'insufficient_scope'
  | 'not_found'
  | 'not_in_listening_graph'
  | 'campaign_not_found'
  | 'invalid_query_parameter'
  | 'invalid_date_range'
  | 'page_size_exceeded'
  | 'invalid_request'
  | 'invalid_genre'
  | 'invalid_duration_or_budget'
  | 'invalid_daily_budget'
  | 'invalid_duration_days'
  | 'invalid_spotify_url'
  | 'invalid_tier_budget_allocation'
  | 'invalid_tier_status'
  | 'learning_edit_ack_required'
  | 'wallet_not_enabled'
  | 'premium_plan_required'
  | 'youtube_music_not_enabled'
  | 'attribution_not_enabled'
  | 'soundlink_plan_required'
  | 'stream_value_default_rate_required'
  | 'custom_pixel_not_enabled'
  | 'meta_pixel_conflict'
  | 'pixel_in_use'
  | 'insufficient_credit'
  | 'idempotency_key_conflict'
  | 'creatives_addition_in_progress'
  | 'rate_limit_exceeded'
  | 'invalid_video_url'
  | 'video_import_limit_exceeded'
  | 'video_import_session_not_found'
  | 'internal_error';

/** Campaign lifecycle status returned by the Public API. */
export type CampaignStatus =
  | 'creating'
  | 'active'
  | 'inactive'
  | 'ended'
  | 'renewing'
  | 'restarting'
  | 'restart_failed'
  | 'renew_awaiting_charge'
  | 'renew_failed'
  | 'stopped';

/** Ad platform used by the campaign. */
export type SocialPlatform = 'meta';

/**
 * Campaign resource generation.
 *
 * - `1` — Stripe / one-time / subscription / legacy
 * - `2` — managed
 * - `3` — wallet (writable via Public API)
 */
export type CampaignGeneration = 1 | 2 | 3;

/**
 * Engagement context for per-track metrics.
 *
 * - `catalog` — same-artist spillover and promoted track plays.
 * - `playlist` — per-track performance inside a promoted playlist.
 */
export type EngagementContext = 'catalog' | 'playlist';

/** Allowed `sortBy` values for {@link CampaignListParams}. */
export type CampaignSortBy = 'createdAt' | 'status';

/** Allowed `sortBy` values for {@link SoundlinkListParams}. */
export type SoundlinkSortBy = 'createdAt';

/** Allowed `sortBy` values for breakdown list requests. */
export type BreakdownSortBy = 'report_date' | 'spend_total';

/** Allowed `sortBy` values for soundlink breakdown list requests. */
export type SoundlinkBreakdownSortBy = 'report_date' | 'country_code';

/** Allowed `sortBy` values for soundlink engagement list requests. */
export type SoundlinkEngagementSortBy = 'report_date';

/** Allowed `sortBy` values for campaign engagement list requests. */
export type EngagementSortBy = 'report_date';

/** Sort direction for list endpoints. */
export type SortOrder = 'asc' | 'desc';

/** Lifecycle status for a self-serve soundlink. */
export type SoundlinkStatus = 'draft' | 'active' | 'archived';

/** Spotify resource type promoted by a soundlink. */
export type SoundlinkTargetType = 'track' | 'album' | 'playlist';

/** Growth strategy for campaign create / catalog. */
export type StrategyType =
  | 'maximum_growth'
  | 'market_discovery'
  | 'revenue_maximization'
  | 'custom';

/** Non-custom strategies (platform default tiering; no `tierTargeting`). */
export type BuiltInStrategyType = Exclude<StrategyType, 'custom'>;

/** Strictly validated genre list from the Public API. */
export type Genre =
  | 'Alternative/Indie'
  | 'Ambient/Sleep'
  | 'Chill/Background'
  | 'Classical'
  | 'Country'
  | 'Electronic/Dance'
  | 'Hip-Hop/R&B'
  | 'Latin/Reggaeton'
  | 'Pop'
  | 'Rock'
  | 'Christmas';

/** Budget increase mode for wallet campaigns. */
export type BudgetIncreaseMode =
  | 'current_cycle'
  | 'next_renewal'
  | 'current_and_renewals';

/** Budget decrease mode for wallet campaigns. */
export type BudgetDecreaseMode = 'current_cycle' | 'current_and_renewals';

/** Options for write methods that require an `Idempotency-Key` header. */
export interface IdempotencyOptions {
  /** Client-generated key; reused retries must send the same body. */
  idempotencyKey: string;
}

/** Server-generated request metadata. Include `requestId` when contacting Soundlink support. */
export interface ApiMeta {
  /** UUID for this API request. */
  requestId: string;
}

/** API error returned in `{ data: null, error }` — never thrown by SDK methods. */
export interface ApiError {
  /** Stable error code from the Public API. */
  code: PublicApiErrorCode;
  /** Human-readable description. Do not parse programmatically. */
  message: string;
  /** HTTP status code. */
  status: number;
  /** Same as `meta.requestId` when present. */
  requestId?: string;
  /** Seconds to wait before retrying, from the `Retry-After` header on `429`. */
  retryAfter?: number;
  /**
   * Error-code-specific context from the API (e.g. `available` / `required` on
   * `insufficient_credit`). Absent when the API sends no `details`.
   */
  details?: Record<string, unknown> | null;
}

/**
 * Standard SDK response shape for every Public API method.
 *
 * @typeParam T - Success payload type. `null` when `error` is set.
 */
export interface ApiResponse<T> {
  /** Success payload, or `null` when the API returned an error. */
  data: T | null;
  /** API error details, or `null` on success. */
  error: ApiError | null;
  /** Request metadata (always present on successful envelope responses). */
  meta?: ApiMeta;
}

/** Pagination metadata included in list responses. */
export interface Pagination {
  /** Current page (1-indexed). */
  page: number;
  /** Items per page. */
  pageSize: number;
  /** Total items across all pages. */
  totalCount: number;
  /** Total number of pages. */
  totalPages: number;
}

/** Campaign summary returned by {@link CampaignsResource.list}. */
export interface CampaignSummary {
  campaignId: string;
  organizationId: string;
  status: CampaignStatus;
  socialPlatform: SocialPlatform;
  /** Daily budget in USD. */
  dailyBudget: number;
  /** Total budget in USD. */
  totalBudget: number;
  /** Campaign duration in days. */
  campaignDuration: number;
  /** Resource generation — writable Public API methods require `3`. */
  generation: CampaignGeneration;
  /** Follow-attribution Spotify artist ID. `null` when unset. */
  artistId: string | null;
  /** Display name for `artistId`. `null` when unknown or unset. */
  artistName: string | null;
  /** Promoted Spotify track ID. `null` for playlist campaigns. */
  trackId: string | null;
  /** Promoted Spotify playlist ID. `null` for track campaigns. */
  playlistId: string | null;
  /** Promoted track title. `null` for playlist campaigns or when unknown. */
  trackName: string | null;
  /** Logged-in campaign insights URL. Not a public share link. */
  campaignUrl: string;
  /** ISO 8601 creation timestamp. */
  createdAt: string;
  /** ISO 8601 last update timestamp. */
  updatedAt: string;
}

/** Meta ad set learning status on a campaign tier. */
export type TierLearningStatus = 'LEARNING' | 'FAIL' | 'SUCCESS';

/** Full campaign detail from {@link CampaignsResource.get}. */
export interface CampaignDetail extends CampaignSummary {
  /** Growth strategy set at creation (e.g. `custom`, `maximum_growth`). */
  strategyType?: StrategyType;
  /**
   * Whether this wallet campaign renews at the end of each cycle.
   * `false` when auto-renew is off or the campaign has no stored value.
   */
  autoRenew: boolean;
  /**
   * When the current wallet cycle ends and the campaign renews.
   * `null` unless the campaign is wallet-funded, auto-renew is on,
   * and a cycle end is stored.
   */
  nextRenewalAt: string | null;
}

/** Paginated campaign list payload. */
export interface CampaignListData {
  items: CampaignSummary[];
  pagination: Pagination;
}

/** Successful `GET /v1/ping` payload. */
export interface PingData {
  status: 'ok';
}

/** One entry from `GET /v1/strategies`. */
export interface StrategyCatalogItem {
  strategyType: StrategyType;
  /** When `false`, omit `tierTargeting` on create. */
  tierTargetingAllowed: boolean;
}

/** Payload from `GET /v1/strategies`. */
export interface StrategiesCatalogData {
  strategies: StrategyCatalogItem[];
}

/** Shared fields for wallet campaign create. */
export interface CreateCampaignRequestBase {
  /** Spotify track or playlist URL. */
  spotifyUrl: string;
  /** USD per day (minimum 10). */
  dailyBudget: number;
  /** Duration in days: 7–30, or 60, or 90. */
  durationDays: number;
  genre: Genre;
  /** Optional; server generates a default when omitted. */
  campaignName?: string;
  creativeDirection?: CreativeDirection;
  trackOptions?: {
    artistIdFollow?: string;
  };
  /** Lineage only — does not copy settings from the source campaign. */
  clonedFromCampaignId?: string;
  /**
   * When true, the wallet campaign renews at the end of each cycle if credit
   * remains. When false or omitted, auto-renew stays off.
   */
  autoRenew?: boolean;
}

export interface DoItForMeCreativeDirection {
  type: 'do_it_for_me';
}

/** One video creative for `full_control` campaigns. */
export interface SelectedCreative {
  /** ID of a video in your library or the Soundlink library. */
  videoId: string;
  /** When true (default), the video plays its own audio. When false, the track's Spotify preview is the audio. */
  useEmbeddedVideoAudio?: boolean;
  /** Caption shown on the creative. Trimmed; empty means no caption. Max 2048 characters. */
  caption?: string;
}

export interface FullControlCreativeDirection {
  type: 'full_control';
  selectedCreatives: SelectedCreative[];
}

export type CreativeDirection =
  | DoItForMeCreativeDirection
  | FullControlCreativeDirection;

export interface CustomTier {
  name: string;
  percentBudget: number;
  countries?: string[];
  language?: string;
}

export interface TierTargeting {
  customTierIds?: number[];
  customTiers?: CustomTier[];
}

/** Create with a built-in strategy (no `tierTargeting`). */
export interface CreateCampaignRequestBuiltIn extends CreateCampaignRequestBase {
  strategyType: BuiltInStrategyType;
  tierTargeting?: never;
}

/** Create with `custom` strategy (requires `tierTargeting`). */
export interface CreateCampaignRequestCustom extends CreateCampaignRequestBase {
  strategyType: 'custom';
  tierTargeting: TierTargeting;
}

/** Body for `POST /v1/campaigns`. */
export type CreateCampaignRequest =
  | CreateCampaignRequestBuiltIn
  | CreateCampaignRequestCustom;

/** Success payload from campaign create. */
export interface CampaignCreateData {
  campaignId: string;
  status: CampaignStatus;
  /** Stored auto-renew flag for this wallet campaign. */
  autoRenew: boolean;
}

export interface UpdateCampaignAutoRenewRequest {
  autoRenew: boolean;
}

export interface CampaignAutoRenewData {
  campaignId: string;
  autoRenew: boolean;
}

/** Payload from `GET /v1/wallet`. */
export interface WalletData {
  balance: number;
  available: number;
  reserved: number;
  currency: 'USD';
  /** ISO 8601. `null` when the organization has no credits row. */
  updatedAt: string | null;
}

/** FOCUS charge category on {@link WalletTransaction}. */
export type WalletChargeCategory = 'Usage' | 'Purchase' | 'Credit' | 'Adjustment';

/** Ledger event type on {@link WalletTransaction}. */
export type WalletTransactionType = 'topup' | 'deduct' | 'refund' | 'admin_adjustment';

/** One wallet ledger row from `GET /v1/wallet/transactions` (FOCUS column names). */
export interface WalletTransaction {
  BillingAccountId: string;
  BillingCurrency: 'USD';
  ChargeCategory: WalletChargeCategory;
  ChargeClass: null;
  ChargeDescription: string;
  ChargePeriodStart: string;
  ChargePeriodEnd: string;
  BilledCost: number;
  EffectiveCost: number;
  ServiceProviderName: 'Soundlink';
  ServiceName: 'Wallet';
  ResourceId: string | null;
  ResourceName: string | null;
  x_TransactionType: WalletTransactionType;
  x_Reason: string | null;
  x_WalletAmount: number;
  x_BalanceAfter: number;
  x_StripeInvoiceId: string | null;
}

/** Page from {@link WalletResource.transactions}. */
export interface WalletTransactionsData {
  items: WalletTransaction[];
  pagination: Pagination;
}

/** Query for {@link WalletResource.transactions}. Max `pageSize` is **500**. */
export interface WalletTransactionsParams {
  /** Inclusive UTC day (`YYYY-MM-DD`). Omit to start at the first transaction. */
  startDate?: string;
  /** Inclusive UTC day (`YYYY-MM-DD`). Omit to include through the latest. */
  endDate?: string;
  page?: number;
  pageSize?: number;
}

/** Ad platform for an organization pixel. Only `meta` is supported today. */
export type PixelPlatform = 'meta';

/** Send-health status on an organization pixel. */
export type PixelStatus = 'ok' | 'error';

/** One pixel from {@link PixelsResource.list} / {@link PixelsResource.update}. */
export interface Pixel {
  id: string;
  platform: PixelPlatform;
  /** App soundlink create picker only; create APIs never fall back to it. */
  isDefault: boolean;
  status: PixelStatus;
  lastErrorCode: string | null;
  /** ISO 8601 when an open send-error episode started, or `null`. */
  errorSince: string | null;
}

/** Payload from `GET /v1/pixels`. */
export interface PixelListData {
  pixels: Pixel[];
}

/** Body for `PUT /v1/pixels/{pixelId}`. At least one of `accessToken` or `isDefault`. */
export interface UpdatePixelRequest {
  platform: PixelPlatform;
  /** Conversions API access token. Stored and never returned. Required when creating. */
  accessToken?: string;
  /** Sets or clears the organization default for Meta. */
  isDefault?: boolean;
}

/** Payload from `POST /v1/pixels/{pixelId}/test-events`. */
export interface PixelTestEventData {
  status: 'sent';
  pixelId: string;
}

/** Payload from `POST /v1/soundlinks/{soundlinkId}/test-events`. */
export interface SoundlinkTestEventData {
  status: 'sent';
  soundlinkId: string;
}

/** Partner-upload Meta rejection on a creative child (`GET .../metrics/creatives`). */
export type CreativeDeliveryState = 'disapproved';

/** One variant under a creative group (`GET .../metrics/creatives`). */
export interface CreativeMetricsChild {
  caption: string | null;
  language: string | null;
  spotify_track_id: string;
  /** Audio cut start in ms. `null` when the cut is not a ready sound. */
  timestamp_start_ms: number | null;
  /** Audio cut end in ms. `null` when the cut is not a ready sound. */
  timestamp_end_ms: number | null;
  listeners: number | null;
  followers: number | null;
  link_clicks: number | null;
  cpl: number | null;
  cpf: number | null;
  cpc_linkclick: number | null;
  frequency: number | null;
  /**
   * `disapproved` for partner-upload Meta DISAPPROVED ads; otherwise `null`
   * (including catalog videos). Omitted by older API responses — prefer
   * `== null` / `?? null` over `=== null` until every environment ships it.
   */
  delivery_state?: CreativeDeliveryState | null;
  /**
   * Meta policy name when `delivery_state` is `disapproved`; otherwise `null`.
   * Open list: values come from Meta and can change. Omitted by older API
   * responses, so prefer `== null` until every environment ships it.
   */
  delivery_reason?: string | null;
}

export interface CreativeMetricsBatchItem {
  campaignId: string;
  creatives: CreativeMetricsGroup[];
}

export interface CreativeMetricsBatch {
  items: CreativeMetricsBatchItem[];
}

/** Body for `POST /v1/campaigns/metrics/overview/batch` (max 50 IDs). */
export interface CampaignMetricsOverviewBatchRequest extends DateRangeParams {
  campaignIds: string[];
}

export interface MetricsOverviewBatchItem extends MetricsOverview {
  campaignId: string;
}

export interface CampaignMetricsOverviewBatch {
  items: MetricsOverviewBatchItem[];
}

/** Body for `POST /v1/campaigns/activity/batch` (max 50 IDs). */
export interface CampaignActivityBatchRequest {
  campaignIds: string[];
  /** `YYYY-MM-DD` (00:00:00Z) or ISO-8601 timestamp. Applied to every campaign. */
  startDate?: string;
  page?: number;
  pageSize?: number;
}

export interface CampaignActivityBatchItem {
  campaignId: string;
  items: CampaignActivityItem[];
  pagination: Pagination;
}

export interface CampaignActivityBatch {
  items: CampaignActivityBatchItem[];
}

/** Body for soundlink metrics batch JSONL exports (max 50 IDs). */
export interface SoundlinkMetricsBatchExportRequest extends DateRangeParams {
  soundlinkIds: string[];
}

/** Body for `POST /v1/soundlinks/metrics/retention/export/batch`. */
export interface SoundlinkMetricsRetentionBatchExportRequest extends SoundlinkMetricsBatchExportRequest {
  groupBy?: 'country';
}

/** Background-video group from `GET .../metrics/creatives`. */
export interface CreativeMetricsGroup {
  video_id: string;
  caption: string | null;
  listeners: number | null;
  followers: number | null;
  link_clicks: number | null;
  cpl: number | null;
  cpf: number | null;
  cpc_linkclick: number | null;
  frequency: number | null;
  children: CreativeMetricsChild[];
}

export interface CreativeMetrics {
  creatives: CreativeMetricsGroup[];
}

/** One event from `GET /v1/campaigns/{campaignId}/activity`. */
export interface CampaignActivityItem {
  event_type: string;
  /** ISO 8601 timestamp. */
  timestamp: string;
  summary: string;
}

/** Page from `campaigns.activity`. */
export interface CampaignActivityData {
  items: CampaignActivityItem[];
  pagination: Pagination;
}

/** Query for {@link CampaignsResource.activity}. */
export interface CampaignActivityParams {
  /**
   * Events at or after this moment. `YYYY-MM-DD` starts at 00:00:00Z.
   * An ISO-8601 timestamp uses that instant. Omit for the full history.
   */
  startDate?: string;
  /** Page number (1-indexed). Default: `1`. */
  page?: number;
  /** Items per page. Default: `20`. Max: **100**. */
  pageSize?: number;
}

/** One row from `GET .../metrics/creative-daily`. */
export interface CreativeDailyRow {
  /** UTC calendar date (`YYYY-MM-DD`). */
  date: string;
  meta_ad_creative_id: string;
  /** Meta media spend. Fees are not included. */
  spend_media: number;
  /** `spend_media + fees`. `null` when the campaign fee is unknown. */
  spend_total: number | null;
  /** Soundlink fees (`spend_total - spend_media`). `null` when the campaign fee is unknown. */
  fees: number | null;
  impressions: number;
  followers: number;
  /** `spend_media / followers` for this row. `null` when followers is zero. */
  cpf: number | null;
}

/** Page from `metrics.creativeDaily`. */
export interface CreativeDailyData {
  items: CreativeDailyRow[];
  pagination: Pagination;
}

/** Query for {@link MetricsResource.creativeDaily}. */
export interface CreativeDailyParams extends DateRangeParams {
  /** Page number (1-indexed). Default: `1`. */
  page?: number;
  /** Rows per page. Default: `50`. Max: **500**. */
  pageSize?: number;
}

/** Success payload from campaign stop. */
export interface CampaignStopData {
  campaignId: string;
  status: CampaignStatus;
}

export interface IncreaseCampaignBudgetRequest {
  amount: number;
  mode?: BudgetIncreaseMode;
  targetDailyBudget?: number;
}

/** Body for `POST /v1/campaigns/{campaignId}/creatives`. */
export interface AddCampaignCreativesRequest {
  /** 1 to 5 previously imported videos to add to the live campaign. */
  selectedCreatives: SelectedCreative[];
}

/** `202` body from `POST /v1/campaigns/{campaignId}/creatives`. Rendering continues in the background. */
export interface AddCampaignCreativesData {
  campaignId: string;
  status: 'adding_creatives';
  videoCount: number;
}

export interface IncreaseCampaignBudgetData {
  campaignId: string;
  mode: BudgetIncreaseMode;
  amount: number;
  walletBalance: number;
  walletNextCycleDailyBudget?: number | null;
}

export interface DecreaseCampaignBudgetRequest {
  targetDailyBudget: number;
  mode?: BudgetDecreaseMode;
}

export interface DecreaseCampaignBudgetData {
  campaignId: string;
  mode: BudgetDecreaseMode;
  targetDailyBudget: number;
  accepted: true;
  walletNextCycleDailyBudget?: number | null;
}

export interface CampaignTier {
  tierId: number;
  tierName: string;
  isEnabled: boolean;
  allocationPercent: number;
  /** Meta learning status for this tier. `null` when not yet reported. */
  learningStatus: TierLearningStatus | null;
}

export interface CampaignTiersData {
  lastUpdate: string | null;
  tiers: CampaignTier[];
}

/** Body for campaign metrics batch JSONL exports (max 50 IDs). */
export interface CampaignMetricsBatchExportRequest extends DateRangeParams {
  campaignIds: string[];
}

export interface CampaignTiersBatchItem extends CampaignTiersData {
  campaignId: string;
}

/** `data` for `POST /v1/campaigns/tiers/batch`. */
export interface CampaignTiersBatch {
  items: CampaignTiersBatchItem[];
}

export interface TierStatusUpdateItem {
  /**
   * Targeting tier id — same value as `tierId` returned by
   * `campaigns.tiers.get` (`CampaignTier.tierId`).
   */
  targetingTierId: number;
  isEnabled: boolean;
  newAllocationPercent: number;
}

export interface UpdateCampaignTiersRequest {
  items: TierStatusUpdateItem[];
  /**
   * Set to `true` to continue a tier edit while ad sets are still learning.
   * Omit or `false` to leave the warning unacknowledged.
   */
  acknowledgeLearningWarning?: boolean;
}

/** Campaign-level metric totals from {@link MetricsResource.overview}. */
export interface MetricsOverview {
  /** Attributed new listeners (CPL denominator). */
  listeners: number;
  /**
   * Distinct new + returning listeners in the selected window.
   * Denominator for {@link MetricsOverview.streams_per_listener}.
   */
  total_listeners: number;
  streams: number;
  followers: number;
  impressions: number | null;
  ad_clicks: number | null;
  link_clicks: number | null;
  /** Meta ad spend excluding Soundlink fees (USD). */
  spend_media: number;
  /** Total billed amount including fees (USD). */
  spend_total: number;
  /** Soundlink service fee (USD). */
  fees: number;
  currency: string;
  /** Cost per listener. */
  cpl: number;
  /** Cost per follower. */
  cpf: number;
  /** Streams / `total_listeners`. Zero when `total_listeners` is 0. */
  streams_per_listener: number;
}

/** One row of the `campaign_country_daily` v1.1 schema. */
export interface BreakdownRow {
  provider: 'soundlink';
  account_id: string;
  schema_version: string;
  /** UTC calendar date (`YYYY-MM-DD`). */
  report_date: string;
  report_date_timezone: 'UTC';
  exported_at: string;
  campaign_id: string;
  campaign_name: string;
  campaign_target_type: 'track' | 'playlist' | null;
  campaign_target_isrc: string | null;
  campaign_target_spotify_track_id: string | null;
  campaign_target_playlist_id: string | null;
  country_code: string;
  impressions: number | null;
  ad_clicks: number | null;
  link_clicks: number | null;
  streams: number;
  /** Attributed new listeners. */
  listeners: number;
  /** Alias of `listeners`. */
  new_listeners: number;
  returning_listeners: number;
  /** `new_listeners` + `returning_listeners`. Do not sum across days. */
  total_listeners: number;
  followers: number;
  streams_per_listener: number;
  spend_media: number;
  spend_total: number;
  fees: number;
  currency: string;
  currency_account: string;
  cpl: number;
  cpf: number;
  cpc_linkclick: number | null;
  ctr_linkclick: number | null;
  ctr_adclick: number | null;
  cost_per_result: number;
  result_type: 'lp_click' | 'stream' | 'follow' | null;
}

/** One row of the `campaign_engagement_daily` v1.0 schema. */
export interface EngagementRow {
  provider: 'soundlink';
  account_id: string;
  schema_version: string;
  report_date: string;
  report_date_timezone: 'UTC';
  exported_at: string;
  campaign_id: string;
  campaign_name: string;
  campaign_target_type: 'track' | 'playlist' | null;
  campaign_target_isrc: string | null;
  campaign_target_spotify_track_id: string | null;
  campaign_target_playlist_id: string | null;
  status: string;
  engagement_context: EngagementContext;
  country_code: string;
  engaged_track_isrc: string | null;
  engaged_spotify_track_id: string;
  engaged_track_name: string;
  playlist_position: number | null;
  new_listeners: number;
  returning_listeners: number;
  listeners: number;
  new_listener_streams: number;
  returning_listener_streams: number;
  streams: number;
  spl: number;
}

/** Paginated campaign engagement list payload. */
export interface EngagementListData {
  schemaVersion: string;
  items: EngagementRow[];
  pagination: Pagination;
}

/**
 * Query params for {@link EngagementMetricsResource.list}.
 *
 * Defaults to the last 90 days ending today; max **90 days** per request.
 */
export interface EngagementListParams extends DateRangeParams {
  page?: number;
  /** Default: `50`. Max: **500**. */
  pageSize?: number;
  /** Filter to a single engagement context. Omit to return both. */
  engagementContext?: EngagementContext;
  /** Default: `report_date`. */
  sortBy?: EngagementSortBy;
  /** Default: `asc`. */
  sortOrder?: SortOrder;
}

/** Paginated breakdown list payload. */
export interface BreakdownListData {
  schemaVersion: string;
  items: BreakdownRow[];
  pagination: Pagination;
}

/** In-memory result from {@link ExportResource.collect}. */
export interface ExportCollection<T> {
  rows: T[];
  /** Same as `rows.length`. */
  rowCount: number;
}

/** Async iterable JSONL stream from export endpoints. May include `rowCount` from `X-Row-Count`. */
export interface JsonlStream<T> extends AsyncIterable<T> {
  /** Total rows when the API sent the `X-Row-Count` header. */
  rowCount?: number;
}

/** Options for {@link Soundlink} and {@link HttpClient}. */
export interface SoundlinkClientOptions {
  /** Soundlink API key (`sk_<prefix>_<secret>`). Sent as `Authorization: Bearer`. */
  apiKey: string;
  /** API base URL. Defaults to `https://api.getsoundlink.com`. */
  baseUrl?: string;
  /** Request timeout in milliseconds. Default: `30000`. */
  timeout?: number;
  /** Retries on `429` and `5xx`. Default: `2`. */
  maxRetries?: number;
  /** Custom `fetch` implementation (tests, Edge runtimes). */
  fetch?: typeof fetch;
}

/** API key string or full options object. */
export type SoundlinkOptions = SoundlinkClientOptions | string;

/** Query params for {@link CampaignsResource.list}. */
export interface CampaignListParams {
  /** Page number (1-indexed). Default: `1`. */
  page?: number;
  /** Items per page. Default: `10`. Max: **100**. */
  pageSize?: number;
  /** Sort field. Default: `createdAt`. */
  sortBy?: CampaignSortBy;
  /** Sort direction. Default: `desc`. */
  sortOrder?: SortOrder;
}

/** Query params for {@link SoundlinksResource.list}. */
export interface SoundlinkListParams {
  /** Page number (1-indexed). Default: `1`. */
  page?: number;
  /** Items per page. Default: `10`. Max: **100**. */
  pageSize?: number;
  /** Sort field. Default: `createdAt`. */
  sortBy?: SoundlinkSortBy;
  /** Sort direction. Default: `desc`. */
  sortOrder?: SortOrder;
}

/** Inclusive date range filter (`YYYY-MM-DD`). */
export interface DateRangeParams {
  /** Inclusive start date. */
  startDate?: string;
  /** Inclusive end date. Must not be before `startDate`. */
  endDate?: string;
}

/** Self-serve soundlink summary from {@link SoundlinksResource.list}. */
export interface SoundlinkSummary {
  soundlinkId: string;
  organizationId: string;
  name: string;
  /** Public landing page URL (`https://sndl.ink/soundlink/...`). */
  url: string;
  targetType: SoundlinkTargetType | null;
  spotifyUrl: string | null;
  status: SoundlinkStatus;
  /** ISO 8601 creation timestamp. */
  createdAt: string;
}

/** Full soundlink detail from {@link SoundlinksResource.get}. */
export interface SoundlinkDetail extends SoundlinkSummary {
  autoFollow: boolean;
  artistIdFollow: string | null;
  metaPixelId: string | null;
  tiktokPixelId: string | null;
  /** Stored Apple Music URL, or `null` when unset. */
  appleMusicUrl: string | null;
  /** Stored YouTube Music URL, or `null` when unset. */
  youtubeMusicUrl: string | null;
  /**
   * When `false`, the landing page skips Spotify login and only tracks the
   * landing-page click.
   */
  attributionEnabled: boolean;
  /**
   * Whether Soundlink Stream Value is on for this soundlink. `true` only when
   * it was set at creation.
   */
  streamValueEventEnabled: boolean;
}

/** Body for `POST /v1/soundlinks`. */
export interface CreateSoundlinkRequest {
  name: string;
  /** HTTPS Spotify track or playlist URL. */
  spotifyUrl: string;
  autoFollow?: boolean;
  /** Spotify artist ID for auto-follow on track links. Ignored for playlists. */
  artistIdFollow?: string;
  /**
   * Meta pixel ID. Alone: reuse a pixel already saved via `pixels`.
   * With `metaConversionAccessToken`: save or rotate. Never applies an org default.
   */
  metaPixelId?: string;
  /**
   * Meta Conversions API token. Write-only: accepted on create, never returned.
   * Requires `metaPixelId`.
   */
  metaConversionAccessToken?: string;
  /**
   * Optional HTTPS Apple Music song or playlist URL. The API checks URL shape
   * only and stores an album share-sheet link (`?i=`) as the canonical song URL.
   */
  appleMusicUrl?: string;
  /**
   * Optional HTTPS YouTube Music song or playlist URL. A missing video or
   * playlist returns `400 invalid_request`.
   */
  youtubeMusicUrl?: string;
  /**
   * When `false`, the landing page skips Spotify login and only tracks the
   * landing-page click. Defaults to `true`. Cannot combine with `autoFollow: true`.
   */
  attributionEnabled?: boolean;
  /**
   * When `true`, Soundlink sends a Meta conversion event named
   * "Soundlink Stream Value" for attributed streams on this soundlink.
   * Defaults to `false`. The organization must have a default Stream Value
   * rate, or create returns `422 stream_value_default_rate_required`. Cannot
   * combine with `attributionEnabled: false`. Can only be set at creation.
   */
  streamValueEventEnabled?: boolean;
}

/** Paginated soundlink list payload. */
export interface SoundlinkListData {
  items: SoundlinkSummary[];
  pagination: Pagination;
}

/**
 * Soundlink-level metric totals from {@link SoundlinksResource.metricsOverview}.
 *
 * No financial fields — ads for self-serve soundlinks run in the customer's Meta.
 */
export interface SoundlinkMetricsOverview {
  views: number;
  link_clicks: number | null;
  streams: number;
  listeners: number;
  followers: number;
  streams_per_listener: number;
  ctr_lp: number | null;
}

/** One row of the `soundlink_country_daily` v1.0 schema. */
export interface SoundlinkBreakdownRow {
  provider: 'soundlink';
  account_id: string;
  schema_version: string;
  /** UTC calendar date (`YYYY-MM-DD`). */
  report_date: string;
  report_date_timezone: 'UTC';
  exported_at: string;
  soundlink_id: string;
  soundlink_name: string;
  soundlink_target_type: 'track' | 'playlist' | null;
  soundlink_target_isrc: string | null;
  soundlink_target_spotify_track_id: string | null;
  soundlink_target_playlist_id: string | null;
  country_code: string;
  views: number;
  link_clicks: number | null;
  spotify_link_clicks: number;
  apple_music_link_clicks: number;
  youtube_music_link_clicks: number;
  streams: number;
  listeners: number;
  new_listeners: number | null;
  returning_listeners: number | null;
  new_listener_streams: number | null;
  returning_listener_streams: number | null;
  followers: number;
  streams_per_listener: number;
  ctr_lp: number | null;
}

/** Paginated soundlink breakdown list payload. */
export interface SoundlinkBreakdownListData {
  schemaVersion: string;
  items: SoundlinkBreakdownRow[];
  pagination: Pagination;
}

/** One row of the `soundlink_engagement_daily` v1.0 schema. */
export interface SoundlinkEngagementRow {
  provider: 'soundlink';
  account_id: string;
  schema_version: string;
  report_date: string;
  report_date_timezone: 'UTC';
  exported_at: string;
  soundlink_id: string;
  soundlink_name: string;
  soundlink_target_type: 'track' | 'playlist' | null;
  soundlink_target_isrc: string | null;
  soundlink_target_spotify_track_id: string | null;
  soundlink_target_playlist_id: string | null;
  engagement_context: EngagementContext;
  country_code: string;
  engaged_track_isrc: string | null;
  engaged_spotify_track_id: string;
  engaged_track_name: string;
  playlist_position: number | null;
  new_listeners: number;
  returning_listeners: number;
  listeners: number;
  new_listener_streams: number;
  returning_listener_streams: number;
  streams: number;
  spl: number;
}

/** Paginated soundlink engagement list payload. */
export interface SoundlinkEngagementListData {
  schemaVersion: string;
  items: SoundlinkEngagementRow[];
  pagination: Pagination;
}

/** Query params for {@link SoundlinkBreakdownMetricsResource.list}. */
export interface SoundlinkBreakdownListParams extends DateRangeParams {
  page?: number;
  /** Default: `50`. Max: **500**. */
  pageSize?: number;
  /** Default: `report_date`. */
  sortBy?: SoundlinkBreakdownSortBy;
  /** Default: `asc`. */
  sortOrder?: SortOrder;
}

/**
 * Query params for {@link SoundlinkEngagementMetricsResource.list}.
 *
 * Defaults to the last 90 days ending today; max **90 days** per request.
 */
export interface SoundlinkEngagementListParams extends DateRangeParams {
  page?: number;
  /** Default: `50`. Max: **500**. */
  pageSize?: number;
  /** Filter to a single engagement context. Omit to return both. */
  engagementContext?: EngagementContext;
  /** Default: `report_date`. */
  sortBy?: SoundlinkEngagementSortBy;
  /** Default: `asc`. */
  sortOrder?: SortOrder;
}

/** Query params for {@link BreakdownMetricsResource.list}. */
export interface BreakdownListParams extends DateRangeParams {
  page?: number;
  /** Default: `50`. Max: **500**. */
  pageSize?: number;
  /** Default: `report_date`. */
  sortBy?: BreakdownSortBy;
  /** Default: `asc`. */
  sortOrder?: SortOrder;
}

/** Query params for engagement JSONL export. */
export interface EngagementExportParams extends DateRangeParams {
  engagementContext?: EngagementContext;
}

/** Query params for breakdown JSONL export. Max **90 days** per request. */
export type BreakdownExportParams = DateRangeParams;

/**
 * Query params for campaign/soundlink `metrics/retention`.
 * `groupBy` requires Public API daily retention schema 1.1+ (backend SOU-7646);
 * older deployments ignore the param and always return the global rollup.
 */
export interface CohortRetentionParams extends DateRangeParams {
  /** Split rows by acquisition country. Omit for the global rollup. */
  groupBy?: 'country';
}

/**
 * One row of the `soundlink_cohort_retention_daily` v1.1 schema.
 * Day-N fields are `null` until that day has passed for the cohort date.
 * Schema 1.1 fields (`country_code`, `streams_on_day_*`) may be absent on older APIs.
 */
export interface CohortRetentionDailyRow {
  provider: 'soundlink';
  account_id: string;
  schema_version: string;
  /** UTC calendar date (`YYYY-MM-DD`). */
  cohort_date: string;
  cohort_date_timezone: 'UTC';
  exported_at: string;
  soundlink_id: string;
  soundlink_name: string;
  soundlink_target_type: 'track' | 'playlist' | null;
  soundlink_target_isrc?: string | null;
  soundlink_target_spotify_track_id?: string | null;
  soundlink_target_playlist_id?: string | null;
  /** `null` on the global rollup. `XX` when unknown in country mode. */
  country_code?: string | null;
  cohort_size: number;
  returned_on_day_1: number | null;
  retention_by_day_1: number | null;
  streams_on_day_1?: number | null;
  returned_on_day_2: number | null;
  retention_by_day_2: number | null;
  streams_on_day_2?: number | null;
  returned_on_day_3: number | null;
  retention_by_day_3: number | null;
  streams_on_day_3?: number | null;
  returned_on_day_4: number | null;
  retention_by_day_4: number | null;
  streams_on_day_4?: number | null;
  returned_on_day_5: number | null;
  retention_by_day_5: number | null;
  streams_on_day_5?: number | null;
  returned_on_day_6: number | null;
  retention_by_day_6: number | null;
  streams_on_day_6?: number | null;
  returned_on_day_7: number | null;
  retention_by_day_7: number | null;
  streams_on_day_7?: number | null;
}

/** Payload from campaign/soundlink `metrics/retention`. */
export interface CohortRetentionListData {
  schemaVersion: string;
  /** Present on schema 1.1+: `null` when omitted; `"country"` when grouped. */
  groupBy?: 'country' | null;
  items: CohortRetentionDailyRow[];
}

/** One cell in {@link CohortRetentionWeeklyItem.days}. */
export interface CohortRetentionWeeklyDayCell {
  day: number;
  active_users: number;
  pct: number;
  streams: number;
}

/** One cell in {@link CohortRetentionWeeklyItem.weeks}. */
export interface CohortRetentionWeeklyWeekCell {
  week: number;
  active_users: number;
  pct: number;
  streams: number;
}

/** One weekly cohort from `metrics/retention-weekly`. */
export interface CohortRetentionWeeklyItem {
  soundlink_id: string;
  /** UTC Monday date (`YYYY-MM-DD`). */
  cohort_week: string;
  cohort_week_timezone: 'UTC';
  country_code: string | null;
  cohort_size: number;
  days: CohortRetentionWeeklyDayCell[];
  weeks: CohortRetentionWeeklyWeekCell[];
}

/** Payload from campaign/soundlink `metrics/retention-weekly`. */
export interface CohortRetentionWeeklyData {
  items: CohortRetentionWeeklyItem[];
}

/** Path param for listening-insights endpoints. */
export type ListeningInsight = 'other-artists' | 'catalog-dig-in' | 'stream-split';

/** Date window returned with every listening insight (from the listening graph). */
export interface ListeningInsightWindow {
  startDate: string;
  endDate: string;
}

export interface OtherArtistsInsightArtist {
  /** Lowercased, trimmed artist name. */
  artist: string;
  listeners: number;
  streams: number;
}

export interface OtherArtistsListeningInsight {
  soundlinkId: string;
  campaignId: string | null;
  insight: 'other-artists';
  window: ListeningInsightWindow;
  artists: OtherArtistsInsightArtist[];
}

export interface CatalogDigInInsightArtist {
  artist: string;
  playlistListeners: number;
  playlistStreams: number;
  catalogListeners: number;
  catalogStreams: number;
  catalogTracks: number;
  /** catalogListeners / playlistListeners. Null when playlistListeners is 0. */
  catalogListenerRate: number | null;
}

export interface CatalogDigInListeningInsight {
  soundlinkId: string;
  campaignId: string | null;
  insight: 'catalog-dig-in';
  window: ListeningInsightWindow;
  artists: CatalogDigInInsightArtist[];
}

export type StreamSplitEngagementContext = 'promoted' | 'playlist' | 'artist_catalog';

export interface StreamSplitContext {
  engagementContext: StreamSplitEngagementContext;
  listeners: number;
  streams: number;
  tracks: number;
}

export interface StreamSplitListeningInsight {
  soundlinkId: string;
  campaignId: string | null;
  insight: 'stream-split';
  window: ListeningInsightWindow;
  contexts: StreamSplitContext[];
}

/** Discriminated on `insight`. */
export type ListeningInsightsData =
  | OtherArtistsListeningInsight
  | CatalogDigInListeningInsight
  | StreamSplitListeningInsight;

/** Processing state of a video import session. */
export type VideoImportStatus = 'processing' | 'ready' | 'failed' | 'partial';

/** Machine-readable reason a video import session failed. */
export type VideoImportErrorCode =
  | 'video_too_large'
  | 'invalid_video_content_type'
  | 'storage_limit_exceeded'
  | 'no_videos_imported'
  | 'duplicate_videos'
  | 'import_failed';

/** One video in a batch import. */
export interface VideoImportItem {
  /** Public HTTPS URL to an MP4 or QuickTime (`.mov`) file. */
  url: string;
}

/**
 * Body for `POST /v1/videos/import`. Send either `url` (single) or `videos`
 * (batch of 1 to 5), not both.
 */
export type VideoImportRequest =
  | {
      /** Public HTTPS URL to an MP4 or QuickTime (`.mov`) file. */
      url: string;
      videos?: never;
    }
  | {
      /** 1 to 5 videos to import in one session. */
      videos: VideoImportItem[];
      url?: never;
    };

/** `data` of `POST /v1/videos/import`. */
export interface VideoImportStartData {
  /** Upload session ID for status polling. */
  sessionId: string;
  status: VideoImportStatus;
  /** Number of videos accepted for import. */
  count?: number;
  /** Present when `status` is `ready` (new or duplicate video). */
  videoId?: string | null;
}

/** Per-session counts for batch imports. */
export interface VideoImportCounts {
  /** Videos admitted in the session. */
  total: number;
  /** Ingested successfully. */
  ready: number;
  /** Ingestion failures. */
  failed: number;
}

/** Failure detail on a `failed` video import session. */
export interface VideoImportStatusError {
  code: VideoImportErrorCode;
  message: string;
}

/** `data` of `GET /v1/videos/import/{sessionId}`. */
export interface VideoImportStatusData {
  sessionId: string;
  status: VideoImportStatus;
  /** Present for single-URL sessions when ready, or failed after ingest. */
  videoId?: string | null;
  /** Ready video IDs for batch sessions (`count > 1`). */
  videoIds?: string[];
  counts?: VideoImportCounts;
  /** Present when `status` is `failed`. */
  error?: VideoImportStatusError | null;
}

/** Raw success envelope from the Public API (internal). */
export interface ApiEnvelopeSuccess<T> {
  data: T;
  meta: ApiMeta;
}

/** Raw error envelope from the Public API (internal). */
export interface ApiEnvelopeError {
  error: {
    code: string;
    message: string;
    details?: Record<string, unknown> | null;
  };
  meta: ApiMeta;
}
