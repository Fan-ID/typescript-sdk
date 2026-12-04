import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Soundlink } from '../../src/index.js';
import {
  createApiEmulator,
  type ApiEmulator,
  type EmulatorServer,
} from '../../src/emulator/index.js';
import type { CampaignDetail } from '../../src/types/api.js';
import {
  asCampaignCreate,
  asWallet,
  authHeaders,
  DEFAULT_CREATE_BODY,
  EMULATOR_API_KEY,
  envelopeData,
  envelopeError,
} from './helpers.js';

const INITIAL_BALANCE = 500;
/** Wallet after creating the default campaign: 500 - (10 * 7). */
const BALANCE_AFTER_CREATE = 430;

describe('emulator POST /v1/campaigns/:id/budget/decrease', () => {
  let emu: ApiEmulator;
  let httpServer: EmulatorServer | undefined;

  function makeEmulator(feeRate = 0): void {
    emu = createApiEmulator({
      apiKey: EMULATOR_API_KEY,
      initialWalletBalance: INITIAL_BALANCE,
      feeRate,
    });
  }

  beforeEach(() => {
    makeEmulator();
  });

  afterEach(async () => {
    if (httpServer) {
      await httpServer.close();
      httpServer = undefined;
    }
  });

  function createCampaign(idempotencyKey: string): string {
    const created = emu.dispatch({
      method: 'POST',
      path: '/v1/campaigns',
      headers: authHeaders(idempotencyKey),
      body: DEFAULT_CREATE_BODY,
    });
    expect(created.status).toBe(201);
    return asCampaignCreate(envelopeData(created.json)).campaignId;
  }

  function createActive(idempotencyKey: string): string {
    const campaignId = createCampaign(idempotencyKey);
    emu.transition(campaignId, 'activate');
    return campaignId;
  }

  function setCycleDay(campaignId: string, cycleDay: number): void {
    emu.transition(campaignId, 'set_metrics', undefined, undefined, { cycleDay });
  }

  function decrease(campaignId: string, body: unknown, idempotencyKey?: string) {
    return emu.dispatch({
      method: 'POST',
      path: `/v1/campaigns/${campaignId}/budget/decrease`,
      headers: authHeaders(idempotencyKey),
      body,
    });
  }

  function detailOf(campaignId: string): CampaignDetail {
    const response = emu.dispatch({
      method: 'GET',
      path: `/v1/campaigns/${campaignId}`,
      headers: authHeaders(),
    });
    return envelopeData(response.json) as CampaignDetail;
  }

  function walletBalance(): number {
    const response = emu.dispatch({
      method: 'GET',
      path: '/v1/wallet',
      headers: authHeaders(),
    });
    return asWallet(envelopeData(response.json)).balance;
  }

  describe('current_and_renewals (the default mode)', () => {
    it('lowers dailyBudget, sets the next cycle and refunds the unspent part beyond what the new rate needs', () => {
      const campaignId = createActive('dec-default');
      expect(walletBalance()).toBe(BALANCE_AFTER_CREATE);

      const response = decrease(campaignId, { targetDailyBudget: 6 }, 'dec-default-1');

      // 6 days remain at cycleDay 1. Unspent 70, needed 6 * 6 = 36, so refund 34.
      expect(response.status).toBe(200);
      expect(envelopeData(response.json)).toEqual({
        campaignId,
        mode: 'current_and_renewals',
        targetDailyBudget: 6,
        accepted: true,
        walletNextCycleDailyBudget: 6,
      });
      expect(detailOf(campaignId).dailyBudget).toBe(6);
      expect(walletBalance()).toBe(BALANCE_AFTER_CREATE + 34);
      expect(detailOf(campaignId).totalBudget).toBe(36);
    });

    it('is the mode when none is sent, and an explicit mode gives the same result', () => {
      const first = createActive('dec-explicit-a');
      const second = createActive('dec-explicit-b');

      const implicit = decrease(first, { targetDailyBudget: 6 }, 'dec-explicit-1');
      const explicit = decrease(
        second,
        { targetDailyBudget: 6, mode: 'current_and_renewals' },
        'dec-explicit-2',
      );

      expect(envelopeData(explicit.json)).toEqual({
        ...(envelopeData(implicit.json) as object),
        campaignId: second,
      });
    });
  });

  describe('current_cycle', () => {
    it('lowers dailyBudget and refunds, and leaves out walletNextCycleDailyBudget', () => {
      const campaignId = createActive('dec-cycle');

      const response = decrease(
        campaignId,
        { targetDailyBudget: 6, mode: 'current_cycle' },
        'dec-cycle-1',
      );

      expect(response.status).toBe(200);
      const data = envelopeData(response.json) as Record<string, unknown>;
      expect(data).toEqual({
        campaignId,
        mode: 'current_cycle',
        targetDailyBudget: 6,
        accepted: true,
      });
      expect('walletNextCycleDailyBudget' in data).toBe(false);
      expect(detailOf(campaignId).dailyBudget).toBe(6);
      expect(walletBalance()).toBe(BALANCE_AFTER_CREATE + 34);
    });
  });

  describe('refund', () => {
    it('counts the spend and the fee: unspent gross minus the new rate times the days left', () => {
      makeEmulator(0.2);
      const campaignId = createActive('dec-fee');
      emu.transition(campaignId, 'set_spend', 20);
      setCycleDay(campaignId, 3);

      const response = decrease(campaignId, { targetDailyBudget: 6 }, 'dec-fee-1');

      // 20 of media spend is 25 gross. Unspent 70 - 25 = 45. 4 days left, needed 24.
      expect(response.status).toBe(200);
      expect(walletBalance()).toBe(BALANCE_AFTER_CREATE + 21);
      expect(detailOf(campaignId).totalBudget).toBe(49);
    });

    it('refunds nothing when the unspent part is already below what the new rate needs', () => {
      const campaignId = createActive('dec-none');
      emu.transition(campaignId, 'set_spend', 50);
      setCycleDay(campaignId, 3);

      const response = decrease(campaignId, { targetDailyBudget: 6 }, 'dec-none-1');

      // Unspent 20, needed 6 * 4 = 24.
      expect(response.status).toBe(200);
      expect(walletBalance()).toBe(BALANCE_AFTER_CREATE);
      expect(detailOf(campaignId).totalBudget).toBe(70);
      expect(detailOf(campaignId).dailyBudget).toBe(6);
    });

    it('lets a later stop refund only what is still unspent', () => {
      const campaignId = createActive('dec-stop');
      decrease(campaignId, { targetDailyBudget: 6 }, 'dec-stop-1');
      const stop = emu.dispatch({
        method: 'POST',
        path: `/v1/campaigns/${campaignId}/stop`,
        headers: authHeaders('dec-stop-2'),
      });
      expect(stop.status).toBe(200);

      // The decrease refunded 34 and left a committed budget of 36. Stop returns the 36.
      expect(walletBalance()).toBe(INITIAL_BALANCE);
    });
  });

  describe('idempotency', () => {
    it('replays the stored response for the same key and body, and refunds once', () => {
      const campaignId = createActive('dec-replay');

      const first = decrease(campaignId, { targetDailyBudget: 6 }, 'dec-replay-1');
      const balanceAfterFirst = walletBalance();
      const second = decrease(campaignId, { targetDailyBudget: 6 }, 'dec-replay-1');

      expect(second.status).toBe(200);
      expect(envelopeData(second.json)).toEqual(envelopeData(first.json));
      expect(walletBalance()).toBe(balanceAfterFirst);
    });

    it('replays when the first call left mode out and the retry names the default', () => {
      const campaignId = createActive('dec-replay-mode');

      const first = decrease(campaignId, { targetDailyBudget: 6 }, 'dec-replay-mode-1');
      const second = decrease(
        campaignId,
        { targetDailyBudget: 6, mode: 'current_and_renewals' },
        'dec-replay-mode-1',
      );

      expect(second.status).toBe(200);
      expect(envelopeData(second.json)).toEqual(envelopeData(first.json));
    });

    it('returns 409 for the same key with a different body', () => {
      const campaignId = createActive('dec-conflict');
      decrease(campaignId, { targetDailyBudget: 6 }, 'dec-conflict-1');

      const response = decrease(campaignId, { targetDailyBudget: 5 }, 'dec-conflict-1');

      expect(response.status).toBe(409);
      expect(envelopeError(response.json).code).toBe('idempotency_key_conflict');
    });

    it('returns 409 for the same key with a different mode', () => {
      const campaignId = createActive('dec-conflict-mode');
      decrease(campaignId, { targetDailyBudget: 6 }, 'dec-conflict-mode-1');

      const response = decrease(
        campaignId,
        { targetDailyBudget: 6, mode: 'current_cycle' },
        'dec-conflict-mode-1',
      );

      expect(response.status).toBe(409);
    });

    it.each([
      ['missing', undefined],
      ['empty', ''],
    ])('rejects a %s Idempotency-Key with 400', (_label, key) => {
      const campaignId = createActive(`dec-key-${_label}`);

      const response = decrease(campaignId, { targetDailyBudget: 6 }, key);

      expect(response.status).toBe(400);
      expect(envelopeError(response.json).code).toBe('invalid_request');
    });
  });

  describe('validation', () => {
    it.each([
      ['equal to the current daily budget', 10],
      ['above the current daily budget', 12],
    ])('rejects a target %s with 400', (_label, target) => {
      const campaignId = createActive(`dec-target-${String(target)}`);

      const response = decrease(campaignId, { targetDailyBudget: target }, 'dec-t-1');

      expect(response.status).toBe(400);
      expect(envelopeError(response.json).code).toBe('invalid_request');
      expect(detailOf(campaignId).dailyBudget).toBe(10);
      expect(walletBalance()).toBe(BALANCE_AFTER_CREATE);
    });

    it('compares against the budget already lowered by an earlier decrease', () => {
      const campaignId = createActive('dec-twice');
      decrease(campaignId, { targetDailyBudget: 6 }, 'dec-twice-1');

      const again = decrease(campaignId, { targetDailyBudget: 7 }, 'dec-twice-2');
      const lower = decrease(campaignId, { targetDailyBudget: 5 }, 'dec-twice-3');

      expect(again.status).toBe(400);
      expect(lower.status).toBe(200);
    });

    it.each([
      ['no body', undefined],
      ['an array', []],
      ['no target', {}],
      ['a zero target', { targetDailyBudget: 0 }],
      ['a negative target', { targetDailyBudget: -5 }],
      ['a string target', { targetDailyBudget: '6' }],
      ['an unknown mode', { targetDailyBudget: 6, mode: 'sometimes' }],
      [
        'next_renewal, which a decrease does not support',
        {
          targetDailyBudget: 6,
          mode: 'next_renewal',
        },
      ],
    ])('rejects %s with 400', (_label, body) => {
      const campaignId = createActive('dec-body');

      const response = decrease(campaignId, body, 'dec-body-1');

      expect(response.status).toBe(400);
      expect(envelopeError(response.json).code).toBe('invalid_request');
    });

    it('returns 404 for an unknown campaign', () => {
      const response = decrease(
        'missing-campaign',
        { targetDailyBudget: 6 },
        'dec-404',
      );

      expect(response.status).toBe(404);
      expect(envelopeError(response.json).code).toBe('campaign_not_found');
    });

    it('rejects a campaign that is still creating with 400', () => {
      const campaignId = createCampaign('dec-creating');

      const response = decrease(campaignId, { targetDailyBudget: 6 }, 'dec-creating-1');

      expect(response.status).toBe(400);
      expect(envelopeError(response.json).code).toBe('invalid_request');
    });

    it.each(['stop', 'end', 'reject_meta'] as const)(
      'rejects a campaign after %s with 400',
      (how) => {
        const campaignId = createActive(`dec-after-${how}`);
        if (how === 'stop') {
          emu.dispatch({
            method: 'POST',
            path: `/v1/campaigns/${campaignId}/stop`,
            headers: authHeaders(`dec-after-${how}-stop`),
          });
        } else {
          emu.transition(campaignId, how);
        }

        const response = decrease(campaignId, { targetDailyBudget: 6 }, `dec-${how}-1`);

        expect(response.status).toBe(400);
        expect(envelopeError(response.json).code).toBe('invalid_request');
      },
    );

    it('rejects the last cycle day, less than 24 hours left, for either mode', () => {
      const campaignId = createActive('dec-days');
      setCycleDay(campaignId, 7);

      const cycle = decrease(
        campaignId,
        { targetDailyBudget: 6, mode: 'current_cycle' },
        'dec-days-1',
      );
      const renewals = decrease(campaignId, { targetDailyBudget: 6 }, 'dec-days-2');

      expect(cycle.status).toBe(400);
      expect(renewals.status).toBe(400);
      expect(envelopeError(cycle.json).message).toBe(
        `Campaign ${campaignId} has less than 24 hours left in this cycle`,
      );
      expect(walletBalance()).toBe(BALANCE_AFTER_CREATE);

      setCycleDay(campaignId, 6);
      const allowed = decrease(campaignId, { targetDailyBudget: 6 }, 'dec-days-3');
      expect(allowed.status).toBe(200);
    });
  });

  it('works through the SDK client over HTTP', async () => {
    httpServer = await emu.listen();
    const soundlink = new Soundlink({
      apiKey: EMULATOR_API_KEY,
      baseUrl: httpServer.baseUrl,
      maxRetries: 0,
    });
    const created = await soundlink.campaigns.create(DEFAULT_CREATE_BODY, {
      idempotencyKey: 'dec-sdk-create',
    });
    const campaignId = created.data?.campaignId ?? '';
    emu.transition(campaignId, 'activate');

    const result = await soundlink.campaigns.decreaseBudget(
      campaignId,
      { targetDailyBudget: 6 },
      { idempotencyKey: 'dec-sdk-1' },
    );

    expect(result.data).toEqual({
      campaignId,
      mode: 'current_and_renewals',
      targetDailyBudget: 6,
      accepted: true,
      walletNextCycleDailyBudget: 6,
    });
  });
});
