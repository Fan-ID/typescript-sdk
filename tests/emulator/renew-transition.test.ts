import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiEmulator, type ApiEmulator } from '../../src/emulator/index.js';
import type {
  BreakdownRow,
  CampaignDetail,
  MetricsOverview,
} from '../../src/types/api.js';
import {
  asCampaignCreate,
  asWallet,
  authHeaders,
  DEFAULT_COMMITTED_USD,
  DEFAULT_CREATE_BODY,
  EMULATOR_API_KEY,
  envelopeData,
  envelopeError,
} from './helpers.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-01T10:30:00.000Z');
const INITIAL_BALANCE = 500;
/** Wallet after creating the default campaign: 500 - (10 * 7). */
const BALANCE_AFTER_CREATE = INITIAL_BALANCE - DEFAULT_COMMITTED_USD;

function inDays(days: number): string {
  return new Date(NOW.getTime() + days * DAY_MS).toISOString();
}

describe('emulator renew transition', () => {
  let emu: ApiEmulator;

  function makeEmulator(initialWalletBalance = INITIAL_BALANCE): void {
    emu = createApiEmulator({
      apiKey: EMULATOR_API_KEY,
      initialWalletBalance,
    });
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    makeEmulator();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function create(autoRenew: boolean, key: string): string {
    const response = emu.dispatch({
      method: 'POST',
      path: '/v1/campaigns',
      headers: authHeaders(key),
      body: { ...DEFAULT_CREATE_BODY, autoRenew },
    });
    expect(response.status).toBe(201);
    return asCampaignCreate(envelopeData(response.json)).campaignId;
  }

  function createActive(autoRenew: boolean, key: string): string {
    const campaignId = create(autoRenew, key);
    emu.transition(campaignId, 'activate');
    return campaignId;
  }

  function renew(campaignId: string) {
    return emu.dispatch({
      method: 'POST',
      path: `/__emulator/campaigns/${campaignId}/transition`,
      headers: { 'content-type': 'application/json' },
      body: { action: 'renew' },
    });
  }

  function detailOf(campaignId: string): CampaignDetail {
    const response = emu.dispatch({
      method: 'GET',
      path: `/v1/campaigns/${campaignId}`,
      headers: authHeaders(),
    });
    expect(response.status).toBe(200);
    return envelopeData(response.json) as CampaignDetail;
  }

  function overviewOf(campaignId: string): MetricsOverview {
    const response = emu.dispatch({
      method: 'GET',
      path: `/v1/campaigns/${campaignId}/metrics/overview`,
      headers: authHeaders(),
    });
    expect(response.status).toBe(200);
    return envelopeData(response.json) as MetricsOverview;
  }

  function walletBalance(): number {
    const response = emu.dispatch({
      method: 'GET',
      path: '/v1/wallet',
      headers: authHeaders(),
    });
    return asWallet(envelopeData(response.json)).balance;
  }

  function setAutoRenew(campaignId: string, autoRenew: boolean, key: string): void {
    const response = emu.dispatch({
      method: 'PUT',
      path: `/v1/campaigns/${campaignId}/auto-renew`,
      headers: authHeaders(key),
      body: { autoRenew },
    });
    expect(response.status).toBe(200);
  }

  function breakdownSpend(campaignId: string): { rows: number; spend: number } {
    const response = emu.dispatch({
      method: 'GET',
      path: `/v1/campaigns/${campaignId}/metrics/breakdown/export`,
      headers: authHeaders(),
    });
    expect(response.status).toBe(200);
    const rows = (response.text ?? '')
      .split('\n')
      .filter((line) => line.length > 0)
      .map((line) => JSON.parse(line) as BreakdownRow);
    const spend = rows.reduce((total, row) => total + row.spend_media, 0);
    return { rows: rows.length, spend: Math.round(spend * 100) / 100 };
  }

  it('debits the new cycle, resets the cycle, and moves nextRenewalAt', () => {
    const campaignId = createActive(true, 'renew-ok');
    emu.transition(campaignId, 'set_metrics', undefined, undefined, { cycleDay: 7 });
    expect(detailOf(campaignId).nextRenewalAt).toBe(inDays(1));
    expect(walletBalance()).toBe(BALANCE_AFTER_CREATE);

    const response = renew(campaignId);

    expect(response.status).toBe(200);
    expect(envelopeData(response.json)).toEqual({
      campaignId,
      status: 'active',
      mediaSpendUsd: 0,
      refundedAt: null,
    });
    expect(walletBalance()).toBe(BALANCE_AFTER_CREATE - DEFAULT_COMMITTED_USD);
    const detail = detailOf(campaignId);
    expect(detail.status).toBe('active');
    expect(detail.dailyBudget).toBe(10);
    expect(detail.totalBudget).toBe(DEFAULT_COMMITTED_USD);
    expect(detail.autoRenew).toBe(true);
    expect(detail.nextRenewalAt).toBe(inDays(7));
    // cycleDay 1 is one day of export rows (3 countries).
    expect(breakdownSpend(campaignId).rows).toBe(3);
  });

  it('applies a next_renewal target as the new daily budget and clears it', () => {
    makeEmulator(2000);
    const campaignId = createActive(true, 'renew-next');
    emu.transition(campaignId, 'set_metrics', undefined, undefined, { cycleDay: 5 });
    const before = walletBalance();

    const increase = emu.dispatch({
      method: 'POST',
      path: `/v1/campaigns/${campaignId}/budget/increase`,
      headers: authHeaders('renew-next-inc'),
      body: { amount: 0, mode: 'next_renewal', targetDailyBudget: 40 },
    });
    expect(increase.status).toBe(200);
    expect(walletBalance()).toBe(before);

    const response = renew(campaignId);

    expect(response.status).toBe(200);
    expect(walletBalance()).toBe(before - 40 * 7);
    expect(detailOf(campaignId)).toMatchObject({
      status: 'active',
      dailyBudget: 40,
      totalBudget: 280,
      nextRenewalAt: inDays(7),
    });

    // A current-cycle top-up must stick. If the next-cycle budget were kept,
    // the following renew would charge 40 per day again.
    const topUp = emu.dispatch({
      method: 'POST',
      path: `/v1/campaigns/${campaignId}/budget/increase`,
      headers: authHeaders('renew-next-top'),
      body: { amount: 60, mode: 'current_cycle' },
    });
    expect(topUp.status).toBe(200);
    expect(detailOf(campaignId).dailyBudget).toBe(50);

    const again = renew(campaignId);
    expect(again.status).toBe(200);
    expect(detailOf(campaignId)).toMatchObject({
      status: 'active',
      dailyBudget: 50,
      totalBudget: 350,
    });
    expect(walletBalance()).toBe(before - 280 - 60 - 350);
  });

  it('applies a current_and_renewals decrease as the new daily budget and clears it', () => {
    const campaignId = createActive(true, 'renew-dec');

    const decrease = emu.dispatch({
      method: 'POST',
      path: `/v1/campaigns/${campaignId}/budget/decrease`,
      headers: authHeaders('renew-dec-1'),
      body: { targetDailyBudget: 6, mode: 'current_and_renewals' },
    });
    expect(decrease.status).toBe(200);
    // Refund 34, then the renewal charges 6 * 7.
    expect(walletBalance()).toBe(BALANCE_AFTER_CREATE + 34);

    const response = renew(campaignId);

    expect(response.status).toBe(200);
    expect(walletBalance()).toBe(BALANCE_AFTER_CREATE + 34 - 42);
    expect(detailOf(campaignId)).toMatchObject({
      status: 'active',
      dailyBudget: 6,
      totalBudget: 42,
      nextRenewalAt: inDays(7),
    });

    const topUp = emu.dispatch({
      method: 'POST',
      path: `/v1/campaigns/${campaignId}/budget/increase`,
      headers: authHeaders('renew-dec-top'),
      body: { amount: 24, mode: 'current_cycle' },
    });
    expect(topUp.status).toBe(200);

    const again = renew(campaignId);
    expect(again.status).toBe(200);
    expect(detailOf(campaignId)).toMatchObject({
      dailyBudget: 10,
      totalBudget: 70,
    });
    expect(walletBalance()).toBe(BALANCE_AFTER_CREATE + 34 - 42 - 24 - 70);
  });

  it('returns renew_failed and leaves the wallet unchanged when it cannot pay', () => {
    makeEmulator(100);
    const campaignId = createActive(true, 'renew-short');
    emu.transition(campaignId, 'set_metrics', undefined, undefined, { cycleDay: 4 });
    const before = walletBalance();
    expect(before).toBe(30);
    expect(breakdownSpend(campaignId).rows).toBe(12);

    const first = renew(campaignId);
    const second = renew(campaignId);

    expect(first.status).toBe(200);
    expect(envelopeData(first.json)).toMatchObject({
      campaignId,
      status: 'renew_failed',
      refundedAt: null,
    });
    expect(second.status).toBe(200);
    expect(envelopeData(second.json)).toMatchObject({ status: 'renew_failed' });
    expect(walletBalance()).toBe(before);
    expect(detailOf(campaignId)).toMatchObject({
      status: 'renew_failed',
      dailyBudget: 10,
      totalBudget: DEFAULT_COMMITTED_USD,
      nextRenewalAt: null,
    });
    expect(breakdownSpend(campaignId).rows).toBe(12);
  });

  it('charges once when renew is retried after a top-up', () => {
    makeEmulator(100);
    const campaignId = createActive(true, 'renew-retry');
    expect(renew(campaignId).status).toBe(200);
    expect(walletBalance()).toBe(30);

    const topUp = emu.dispatch({
      method: 'POST',
      path: '/__emulator/wallet',
      headers: { 'content-type': 'application/json' },
      body: { balance: 100 },
    });
    expect(topUp.status).toBe(200);

    const response = renew(campaignId);

    expect(response.status).toBe(200);
    expect(envelopeData(response.json)).toMatchObject({
      status: 'active',
      mediaSpendUsd: 0,
    });
    expect(walletBalance()).toBe(100 - DEFAULT_COMMITTED_USD);
    expect(detailOf(campaignId)).toMatchObject({
      status: 'active',
      dailyBudget: 10,
      totalBudget: DEFAULT_COMMITTED_USD,
      nextRenewalAt: inDays(7),
    });
    expect(breakdownSpend(campaignId).rows).toBe(3);
  });

  it('charges twice when renew runs twice on an active campaign (each call is a harness step)', () => {
    const campaignId = createActive(true, 'renew-twice');

    expect(renew(campaignId).status).toBe(200);
    expect(renew(campaignId).status).toBe(200);

    expect(walletBalance()).toBe(BALANCE_AFTER_CREATE - DEFAULT_COMMITTED_USD * 2);
    expect(detailOf(campaignId).status).toBe('active');
    expect(detailOf(campaignId).totalBudget).toBe(DEFAULT_COMMITTED_USD);
  });

  it('ends the campaign and refunds the same amount as end when auto-renew is off', () => {
    const ended = createActive(true, 'renew-off-end');
    const renewed = createActive(true, 'renew-off-renew');
    emu.transition(ended, 'set_spend', 40);
    emu.transition(renewed, 'set_spend', 40);
    setAutoRenew(ended, false, 'renew-off-end-flag');
    setAutoRenew(renewed, false, 'renew-off-renew-flag');

    const beforeEnd = walletBalance();
    emu.transition(ended, 'end');
    const endRefund = walletBalance() - beforeEnd;

    const beforeRenew = walletBalance();
    const response = renew(renewed);
    const renewRefund = walletBalance() - beforeRenew;

    expect(response.status).toBe(200);
    expect(envelopeData(response.json)).toMatchObject({
      campaignId: renewed,
      status: 'ended',
    });
    expect(renewRefund).toBe(endRefund);
    expect(renewRefund).toBe(30);
    expect(detailOf(renewed).status).toBe('ended');
    expect(detailOf(renewed).totalBudget).toBe(detailOf(ended).totalBudget);
    expect(detailOf(renewed).nextRenewalAt).toBeNull();
  });

  it('ends a renew_failed campaign when auto-renew is turned off', () => {
    makeEmulator(100);
    const campaignId = createActive(true, 'renew-failed-off');
    emu.transition(campaignId, 'set_spend', 40);
    expect(renew(campaignId).status).toBe(200);
    expect(detailOf(campaignId).status).toBe('renew_failed');
    const before = walletBalance();

    setAutoRenew(campaignId, false, 'renew-failed-off-flag');
    const response = renew(campaignId);

    expect(response.status).toBe(200);
    expect(detailOf(campaignId).status).toBe('ended');
    expect(walletBalance() - before).toBe(30);
  });

  it('stops a renew_failed campaign and refunds the unspent part once', () => {
    makeEmulator(100);
    const campaignId = createActive(true, 'renew-failed-stop');
    emu.transition(campaignId, 'set_spend', 40);
    expect(renew(campaignId).status).toBe(200);
    expect(detailOf(campaignId).status).toBe('renew_failed');
    const before = walletBalance();

    const stop = (key: string) =>
      emu.dispatch({
        method: 'POST',
        path: `/v1/campaigns/${campaignId}/stop`,
        headers: authHeaders(key),
      });

    const first = stop('renew-failed-stop-1');
    expect(first.status).toBe(200);
    expect(envelopeData(first.json)).toMatchObject({ campaignId, status: 'stopped' });
    expect(detailOf(campaignId).status).toBe('stopped');
    expect(walletBalance() - before).toBe(30);

    const second = stop('renew-failed-stop-2');
    expect(second.status).toBe(200);
    expect(envelopeData(second.json)).toMatchObject({ status: 'stopped' });
    expect(walletBalance() - before).toBe(30);

    const renewed = renew(campaignId);
    expect(renewed.status).toBe(400);
    expect(envelopeError(renewed.json).message).toBe(
      'Cannot renew campaign in status "stopped".',
    );
  });

  it('rejects renew for a status other than active or renew_failed', () => {
    const creating = create(true, 'renew-creating');
    const inactive = createActive(true, 'renew-inactive');
    emu.transition(inactive, 'reject_meta');
    const ended = createActive(true, 'renew-ended');
    emu.transition(ended, 'end');
    const stopped = createActive(true, 'renew-stopped');
    const stop = emu.dispatch({
      method: 'POST',
      path: `/v1/campaigns/${stopped}/stop`,
      headers: authHeaders('renew-stopped-stop'),
    });
    expect(stop.status).toBe(200);
    const before = walletBalance();

    const creatingResponse = renew(creating);
    expect(creatingResponse.status).toBe(400);
    expect(envelopeError(creatingResponse.json)).toMatchObject({
      code: 'invalid_request',
      message: 'Cannot renew campaign in status "creating".',
    });

    const inactiveResponse = renew(inactive);
    expect(inactiveResponse.status).toBe(400);
    expect(envelopeError(inactiveResponse.json).message).toBe(
      'Cannot renew campaign in status "inactive".',
    );

    expect(renew(ended).status).toBe(400);
    expect(envelopeError(renew(ended).json).message).toBe(
      'Cannot renew campaign in status "ended".',
    );

    expect(renew(stopped).status).toBe(400);
    expect(envelopeError(renew(stopped).json).message).toBe(
      'Cannot renew campaign in status "stopped".',
    );
    expect(walletBalance()).toBe(before);
  });

  it('keeps overview and export spend from dropping after renewal', () => {
    const campaignId = createActive(true, 'renew-spend');
    emu.transition(campaignId, 'set_metrics', 40, undefined, { cycleDay: 4 });
    expect(overviewOf(campaignId)).toMatchObject({
      spend_media: 40,
      spend_total: 40,
    });
    expect(breakdownSpend(campaignId)).toEqual({ rows: 12, spend: 40 });

    expect(renew(campaignId).status).toBe(200);

    expect(overviewOf(campaignId)).toMatchObject({
      spend_media: 40,
      spend_total: 40,
    });
    expect(breakdownSpend(campaignId)).toEqual({ rows: 3, spend: 40 });

    emu.transition(campaignId, 'set_spend', 10);
    expect(overviewOf(campaignId).spend_media).toBe(50);

    const over = emu.dispatch({
      method: 'POST',
      path: `/__emulator/campaigns/${campaignId}/transition`,
      headers: { 'content-type': 'application/json' },
      body: { action: 'set_spend', mediaSpendUsd: DEFAULT_COMMITTED_USD + 1 },
    });
    expect(over.status).toBe(400);
    expect(envelopeError(over.json).message).toBe(
      `mediaSpendUsd must be between 0 and ${String(DEFAULT_COMMITTED_USD)}.`,
    );
    expect(overviewOf(campaignId).spend_media).toBe(50);
  });

  it('returns 404 for an unknown campaign and does not change the wallet', () => {
    const before = walletBalance();

    const first = renew('missing-campaign');
    const second = renew('missing-campaign');

    expect(first.status).toBe(404);
    expect(envelopeError(first.json).code).toBe('campaign_not_found');
    expect(second.status).toBe(404);
    expect(envelopeError(second.json).code).toBe('campaign_not_found');
    expect(walletBalance()).toBe(before);
  });
});
