import { createHash, randomUUID } from 'node:crypto';
import type {
  CampaignDetail,
  CampaignStatus,
  CreativeDeliveryState,
  CreativeMetrics,
  MetricsOverview,
  StrategyType,
  WalletData,
} from '../types/api.js';
import { DEFAULT_MAX_RETRIES } from '../constants/defaults.js';
import { computeCommittedUsd } from './money.js';

export const ORG_EMULATOR_ID = 'org_emulator';

export type EmulatorTransitionAction =
  | 'activate'
  | 'reject_meta'
  | 'set_spend'
  | 'set_metrics'
  | 'end'
  | 'renew'
  | 'disapprove_creatives';

export type EmulatorFault = 'timeout' | 'conflict' | 'server_error';

/** Authenticated responses a `server_error` covers: the call plus the SDK's default retries. */
export const SERVER_ERROR_FAULT_RESPONSES = DEFAULT_MAX_RETRIES + 1;

export function resolveFaultResponses(
  fault: EmulatorFault,
  maxRetries: unknown,
): { ok: true; responses: number } | { ok: false; message: string } {
  if (fault !== 'server_error') {
    if (maxRetries !== undefined) {
      return { ok: false, message: 'maxRetries applies only to server_error.' };
    }
    return { ok: true, responses: 1 };
  }
  if (maxRetries === undefined) {
    return { ok: true, responses: SERVER_ERROR_FAULT_RESPONSES };
  }
  if (
    typeof maxRetries !== 'number' ||
    !Number.isInteger(maxRetries) ||
    maxRetries < 0
  ) {
    return { ok: false, message: 'maxRetries must be a non-negative integer.' };
  }
  return { ok: true, responses: maxRetries + 1 };
}

export interface EmulatorPixelRecord {
  id: string;
  accessToken: string;
  isDefault: boolean;
}

/** A `full_control` creative as stored: caption trimmed, empty means no caption. */
export interface EmulatorSelectedCreative {
  videoId: string;
  useEmbeddedVideoAudio: boolean;
  caption: string;
}

export interface EmulatorCampaignRecord {
  campaignId: string;
  status: CampaignStatus;
  dailyBudget: number;
  durationDays: number;
  committedUsd: number;
  /** Media spend of the current cycle. Bounds and refunds use this, not earlier cycles. */
  mediaSpendUsd: number;
  /**
   * Media spend from completed cycles. Overview and export totals add this to
   * `mediaSpendUsd`, so a renewal does not reduce them.
   */
  priorCyclesMediaSpendUsd: number;
  /**
   * Day of the current cycle, 1-based. Days remaining are `durationDays - cycleDay`.
   * Set it with the `set_metrics` harness action.
   */
  cycleDay: number;
  /**
   * When the current cycle started, or `null` before activation. Set on `activate`
   * and whenever `set_metrics` sends `cycleDay`, so the cycle end agrees with `cycleDay`.
   */
  cycleStartedAt: string | null;
  /** Next-cycle daily budget once a budget change has set one, otherwise `null`. */
  nextCycleDailyBudget: number | null;
  refundedAt: string | null;
  autoRenew: boolean;
  strategyType: StrategyType;
  spotifyUrl: string;
  genre: string;
  campaignName: string;
  trackId: string | null;
  playlistId: string | null;
  artistId: string | null;
  artistName: string | null;
  trackName: string | null;
  createdAt: string;
  updatedAt: string;
  overview: MetricsOverview | null;
  /** When true, creatives children report `delivery_state: disapproved`. */
  partnerUploadDisapproved: boolean;
  /** Meta policy name reported as `delivery_reason` while disapproved. */
  partnerUploadDisapprovalReason: string | null;
  /** Creatives from a `full_control` create. Empty for every other campaign. */
  selectedCreatives: EmulatorSelectedCreative[];
  /** Creatives appended with `POST /v1/campaigns/:id/creatives`, in order. */
  addedCreatives: EmulatorSelectedCreative[];
}

export interface IdempotencyRecord {
  requestHash: string;
  status: number;
  body: unknown;
}

export interface EmulatorStoreOptions {
  apiKey: string;
  initialWalletBalance: number;
  feeRate: number;
  organizationId?: string;
}

export interface EmulatorStore {
  readonly apiKey: string;
  readonly feeRate: number;
  readonly organizationId: string;
  readonly initialWalletBalance: number;
  reset(): void;
  getWallet(): WalletData;
  setWalletBalance(balance: number): WalletData;
  listCampaigns(): EmulatorCampaignRecord[];
  getCampaign(campaignId: string): EmulatorCampaignRecord | undefined;
  createCampaign(input: {
    dailyBudget: number;
    durationDays: number;
    autoRenew: boolean;
    strategyType: StrategyType;
    spotifyUrl: string;
    genre: string;
    campaignName?: string;
    selectedCreatives?: EmulatorSelectedCreative[];
  }): EmulatorCampaignRecord;
  updateCampaign(campaign: EmulatorCampaignRecord): void;
  creditWallet(amount: number): void;
  debitWallet(amount: number): void;
  getIdempotency(key: string): IdempotencyRecord | undefined;
  setIdempotency(key: string, record: IdempotencyRecord): void;
  deleteIdempotency(key: string): void;
  armFault(fault: EmulatorFault, responses?: number): boolean;
  takeFault(): EmulatorFault | null;
  listPixels(): EmulatorPixelRecord[];
  getPixel(pixelId: string): EmulatorPixelRecord | undefined;
  findPixelByAccessToken(accessToken: string): EmulatorPixelRecord | undefined;
  savePixel(pixel: EmulatorPixelRecord): void;
  deletePixel(pixelId: string): void;
  toCampaignDetail(campaign: EmulatorCampaignRecord): CampaignDetail;
  buildOverview(campaign: EmulatorCampaignRecord): MetricsOverview;
  buildCreatives(campaign: EmulatorCampaignRecord): CreativeMetrics;
}

interface CreativeGroupInput {
  videoId: string;
  caption: string;
  campaign: EmulatorCampaignRecord;
  totals: MetricsOverview | null;
  deliveryState: CreativeDeliveryState | null;
  deliveryReason: string | null;
}

function buildCreativeGroup(input: CreativeGroupInput) {
  const listeners = input.totals?.listeners ?? 0;
  const followers = input.totals?.followers ?? 0;
  const linkClicks = input.totals?.link_clicks ?? 0;
  const spendMedia = input.totals?.spend_media ?? 0;
  const cpl = listeners > 0 ? Number((spendMedia / listeners).toFixed(4)) : 0;
  const cpf = followers > 0 ? Number((spendMedia / followers).toFixed(4)) : 0;
  const cpcLinkclick =
    linkClicks > 0 ? Number((spendMedia / linkClicks).toFixed(4)) : 0;
  const child = {
    caption: input.caption,
    language: 'en',
    spotify_track_id: input.campaign.trackId ?? 'emulator_track',
    timestamp_start_ms: null,
    timestamp_end_ms: null,
    listeners,
    followers,
    link_clicks: linkClicks,
    cpl,
    cpf,
    cpc_linkclick: cpcLinkclick,
    frequency: 1,
    delivery_state: input.deliveryState,
    delivery_reason: input.deliveryReason,
  };
  return {
    video_id: input.videoId,
    caption: input.caption,
    listeners,
    followers,
    link_clicks: linkClicks,
    cpl,
    cpf,
    cpc_linkclick: cpcLinkclick,
    frequency: 1,
    children: [child],
  };
}

function nowIso(): string {
  return new Date().toISOString();
}

function emptyOverview(): MetricsOverview {
  return {
    listeners: 0,
    total_listeners: 0,
    streams: 0,
    followers: 0,
    impressions: null,
    ad_clicks: null,
    link_clicks: null,
    spend_media: 0,
    spend_total: 0,
    fees: 0,
    currency: 'USD',
    cpl: 0,
    cpf: 0,
    streams_per_listener: 0,
  };
}

const DEFAULT_ACTIVATE_LISTENERS = 120;
const DEFAULT_ACTIVATE_TOTAL_LISTENERS = 150;
const DEFAULT_ACTIVATE_STREAMS = 450;
const DEFAULT_ACTIVATE_FOLLOWERS = 18;

function seedOverviewAfterActivate(listenersGranted: number): MetricsOverview {
  const scale = listenersGranted / DEFAULT_ACTIVATE_LISTENERS;
  const listeners = listenersGranted;
  const totalListeners = Math.round(DEFAULT_ACTIVATE_TOTAL_LISTENERS * scale);
  const streams = Math.round(DEFAULT_ACTIVATE_STREAMS * scale);
  const followers = Math.round(DEFAULT_ACTIVATE_FOLLOWERS * scale);
  return {
    listeners,
    total_listeners: totalListeners,
    streams,
    followers,
    impressions: listeners > 0 ? 8000 : 0,
    ad_clicks: listeners > 0 ? 400 : 0,
    link_clicks: listeners > 0 ? 220 : 0,
    spend_media: 0,
    spend_total: 0,
    fees: 0,
    currency: 'USD',
    cpl: 0,
    cpf: 0,
    streams_per_listener:
      totalListeners > 0 ? Number((streams / totalListeners).toFixed(4)) : 0,
  };
}

function parseSpotifyIds(spotifyUrl: string): {
  trackId: string | null;
  playlistId: string | null;
} {
  const trackMatch = /track\/([a-zA-Z0-9]+)/.exec(spotifyUrl);
  const trackId = trackMatch?.[1];
  if (typeof trackId === 'string') {
    return { trackId, playlistId: null };
  }
  const playlistMatch = /playlist\/([a-zA-Z0-9]+)/.exec(spotifyUrl);
  const playlistId = playlistMatch?.[1];
  if (typeof playlistId === 'string') {
    return { trackId: null, playlistId };
  }
  return { trackId: null, playlistId: null };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Start of a cycle that is on `cycleDay` (1-based) at `now`. */
export function cycleStartFor(cycleDay: number, now: Date = new Date()): string {
  return new Date(now.getTime() - (cycleDay - 1) * DAY_MS).toISOString();
}

/**
 * Cycle end for an active auto-renew campaign, otherwise `null`. Every emulator
 * campaign is wallet-funded. The end is the cycle start plus `durationDays`, so it
 * is `durationDays - cycleDay + 1` days away on the day `cycleDay` was set.
 */
function computeNextRenewalAt(campaign: EmulatorCampaignRecord): string | null {
  if (
    campaign.status !== 'active' ||
    !campaign.autoRenew ||
    campaign.cycleStartedAt === null
  ) {
    return null;
  }
  return new Date(
    Date.parse(campaign.cycleStartedAt) + campaign.durationDays * DAY_MS,
  ).toISOString();
}

function roundMoney(value: number): number {
  return Number(value.toFixed(2));
}

export function createEmulatorStore(options: EmulatorStoreOptions): EmulatorStore {
  const organizationId = options.organizationId ?? ORG_EMULATOR_ID;
  let balance = roundMoney(options.initialWalletBalance);
  let updatedAt: string | null = nowIso();
  const campaigns = new Map<string, EmulatorCampaignRecord>();
  const idempotency = new Map<string, IdempotencyRecord>();
  const pixels = new Map<string, EmulatorPixelRecord>();
  let pendingFault: EmulatorFault | null = null;
  let faultRemaining = 0;

  const store: EmulatorStore = {
    apiKey: options.apiKey,
    feeRate: options.feeRate,
    organizationId,
    initialWalletBalance: options.initialWalletBalance,

    reset() {
      balance = roundMoney(options.initialWalletBalance);
      updatedAt = nowIso();
      campaigns.clear();
      idempotency.clear();
      pixels.clear();
      pendingFault = null;
      faultRemaining = 0;
    },

    getWallet() {
      return {
        balance,
        available: balance,
        reserved: 0,
        currency: 'USD',
        updatedAt,
      };
    },

    setWalletBalance(nextBalance: number) {
      balance = roundMoney(nextBalance);
      updatedAt = nowIso();
      return store.getWallet();
    },

    listCampaigns() {
      return [...campaigns.values()].sort((a, b) =>
        a.createdAt < b.createdAt ? 1 : -1,
      );
    },

    getCampaign(campaignId: string) {
      return campaigns.get(campaignId);
    },

    createCampaign(input) {
      const committedUsd = computeCommittedUsd(input.dailyBudget, input.durationDays);
      const ids = parseSpotifyIds(input.spotifyUrl);
      const timestamp = nowIso();
      const campaignId = `cmp_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
      const record: EmulatorCampaignRecord = {
        campaignId,
        status: 'creating',
        dailyBudget: input.dailyBudget,
        durationDays: input.durationDays,
        committedUsd,
        mediaSpendUsd: 0,
        priorCyclesMediaSpendUsd: 0,
        cycleDay: 1,
        cycleStartedAt: null,
        nextCycleDailyBudget: null,
        refundedAt: null,
        autoRenew: input.autoRenew,
        strategyType: input.strategyType,
        spotifyUrl: input.spotifyUrl,
        genre: input.genre,
        campaignName: input.campaignName ?? `Emulator campaign ${campaignId}`,
        trackId: ids.trackId,
        playlistId: ids.playlistId,
        artistId: null,
        artistName: null,
        trackName: ids.trackId ? 'Emulator Track' : null,
        createdAt: timestamp,
        updatedAt: timestamp,
        overview: null,
        partnerUploadDisapproved: false,
        partnerUploadDisapprovalReason: null,
        selectedCreatives: input.selectedCreatives ?? [],
        addedCreatives: [],
      };
      campaigns.set(campaignId, record);
      return record;
    },

    updateCampaign(campaign) {
      campaign.updatedAt = nowIso();
      campaigns.set(campaign.campaignId, campaign);
    },

    creditWallet(amount: number) {
      if (!Number.isFinite(amount) || amount <= 0) return;
      balance = roundMoney(balance + amount);
      updatedAt = nowIso();
    },

    debitWallet(amount: number) {
      if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('debitWallet requires a finite positive amount.');
      }
      if (amount > balance) {
        throw new Error('debitWallet would make wallet balance negative.');
      }
      balance = roundMoney(balance - amount);
      updatedAt = nowIso();
    },

    getIdempotency(key: string) {
      return idempotency.get(key);
    },

    setIdempotency(key: string, record: IdempotencyRecord) {
      idempotency.set(key, record);
    },

    deleteIdempotency(key: string) {
      idempotency.delete(key);
    },

    armFault(fault, responses) {
      if (pendingFault) {
        return false;
      }
      pendingFault = fault;
      faultRemaining =
        responses ?? (fault === 'server_error' ? SERVER_ERROR_FAULT_RESPONSES : 1);
      return true;
    },

    takeFault() {
      if (!pendingFault || faultRemaining <= 0) {
        return null;
      }
      const fault = pendingFault;
      faultRemaining -= 1;
      if (faultRemaining === 0) {
        pendingFault = null;
      }
      return fault;
    },

    listPixels() {
      return [...pixels.values()];
    },

    getPixel(pixelId) {
      return pixels.get(pixelId);
    },

    findPixelByAccessToken(accessToken) {
      for (const pixel of pixels.values()) {
        if (pixel.accessToken === accessToken) {
          return pixel;
        }
      }
      return undefined;
    },

    savePixel(pixel) {
      if (pixel.isDefault) {
        for (const existing of pixels.values()) {
          if (existing.id !== pixel.id) {
            existing.isDefault = false;
          }
        }
      }
      pixels.set(pixel.id, pixel);
    },

    deletePixel(pixelId) {
      pixels.delete(pixelId);
    },

    toCampaignDetail(campaign) {
      return {
        campaignId: campaign.campaignId,
        organizationId,
        status: campaign.status,
        socialPlatform: 'meta',
        dailyBudget: campaign.dailyBudget,
        totalBudget: campaign.committedUsd,
        campaignDuration: campaign.durationDays,
        generation: 3,
        artistId: campaign.artistId,
        artistName: campaign.artistName,
        trackId: campaign.trackId,
        playlistId: campaign.playlistId,
        trackName: campaign.trackName,
        campaignUrl: `https://app.getsoundlink.com/campaigns/${campaign.campaignId}`,
        createdAt: campaign.createdAt,
        updatedAt: campaign.updatedAt,
        strategyType: campaign.strategyType,
        autoRenew: campaign.autoRenew,
        nextRenewalAt: computeNextRenewalAt(campaign),
      };
    },

    buildOverview(campaign) {
      const base = campaign.overview ?? emptyOverview();
      const spendMedia = roundMoney(
        campaign.priorCyclesMediaSpendUsd + campaign.mediaSpendUsd,
      );
      const rate = store.feeRate;
      const fees =
        rate > 0 && spendMedia > 0
          ? Number((spendMedia / (1 - rate) - spendMedia).toFixed(2))
          : 0;
      const listeners = base.listeners;
      const followers = base.followers;
      return {
        ...base,
        spend_media: spendMedia,
        spend_total: Number((spendMedia + fees).toFixed(2)),
        fees,
        cpl: listeners > 0 ? Number((spendMedia / listeners).toFixed(4)) : 0,
        cpf: followers > 0 ? Number((spendMedia / followers).toFixed(4)) : 0,
      };
    },

    buildCreatives(campaign) {
      const overview = store.buildOverview(campaign);
      const deliveryState: CreativeDeliveryState | null =
        campaign.partnerUploadDisapproved ? 'disapproved' : null;
      const deliveryReason = deliveryState
        ? campaign.partnerUploadDisapprovalReason
        : null;

      const creatives = [...campaign.selectedCreatives, ...campaign.addedCreatives];
      if (creatives.length === 0) {
        return {
          creatives: [
            buildCreativeGroup({
              videoId: 'emu_partner_upload_video',
              caption: 'Emulator partner upload',
              campaign,
              totals: overview,
              deliveryState,
              deliveryReason,
            }),
          ],
        };
      }

      // Per-creative delivery is not simulated. The campaign totals are reported
      // on the first creative so the sum across creatives matches the overview.
      return {
        creatives: creatives.map((creative, index) =>
          buildCreativeGroup({
            videoId: creative.videoId,
            caption: creative.caption,
            campaign,
            totals: index === 0 ? overview : null,
            deliveryState,
            deliveryReason,
          }),
        ),
      };
    },
  };

  return store;
}

/** Overview a campaign starts with once it is activated. */
export function defaultActivatedOverview(): MetricsOverview {
  return seedOverviewAfterActivate(DEFAULT_ACTIVATE_LISTENERS);
}

export function seedOverview(campaign: EmulatorCampaignRecord): void {
  campaign.overview = defaultActivatedOverview();
}

export function hashPayload(value: unknown): string {
  return createHash('sha256').update(stableStringify(value)).digest('hex');
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return `[${value.map((item) => stableStringify(item)).join(',')}]`;
  }
  const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) =>
    a.localeCompare(b),
  );
  return `{${entries
    .map(([key, entryValue]) => `${JSON.stringify(key)}:${stableStringify(entryValue)}`)
    .join(',')}}`;
}
