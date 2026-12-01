import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApiEmulator, type ApiEmulator } from '../../src/emulator/index.js';
import type { CampaignDetail } from '../../src/types/api.js';
import {
  asCampaignCreate,
  authHeaders,
  DEFAULT_CREATE_BODY,
  EMULATOR_API_KEY,
  envelopeData,
} from './helpers.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const NOW = new Date('2026-12-01T10:30:00.000Z');

function inDays(days: number): string {
  return new Date(NOW.getTime() + days * DAY_MS).toISOString();
}

describe('emulator nextRenewalAt', () => {
  let emu: ApiEmulator;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    emu = createApiEmulator({ apiKey: EMULATOR_API_KEY, initialWalletBalance: 500 });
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

  function detailOf(campaignId: string): CampaignDetail {
    const response = emu.dispatch({
      method: 'GET',
      path: `/v1/campaigns/${campaignId}`,
      headers: authHeaders(),
    });
    return envelopeData(response.json) as CampaignDetail;
  }

  function setCycleDay(campaignId: string, cycleDay: number): void {
    emu.transition(campaignId, 'set_metrics', undefined, undefined, { cycleDay });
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

  it('is the activation time plus the cycle length for an active auto-renew campaign', () => {
    const campaignId = createActive(true, 'nra-default');

    expect(detailOf(campaignId).nextRenewalAt).toBe(inDays(7));
  });

  it('is null before activation', () => {
    const campaignId = create(true, 'nra-creating');

    expect(detailOf(campaignId).nextRenewalAt).toBeNull();
  });

  it('is null when auto-renew is off', () => {
    const campaignId = createActive(false, 'nra-off');

    expect(detailOf(campaignId).nextRenewalAt).toBeNull();
  });

  it('follows the auto-renew toggle', () => {
    const campaignId = createActive(true, 'nra-toggle');

    setAutoRenew(campaignId, false, 'nra-toggle-off');
    expect(detailOf(campaignId).nextRenewalAt).toBeNull();

    setAutoRenew(campaignId, true, 'nra-toggle-on');
    expect(detailOf(campaignId).nextRenewalAt).toBe(inDays(7));
  });

  describe('consistency with cycleDay', () => {
    it.each([
      [1, 7],
      [4, 4],
      [7, 1],
    ])('cycleDay %i renews in %i days', (cycleDay, daysLeft) => {
      const campaignId = createActive(true, `nra-day-${String(cycleDay)}`);

      setCycleDay(campaignId, cycleDay);

      expect(detailOf(campaignId).nextRenewalAt).toBe(inDays(daysLeft));
    });

    it('keeps one rule with the days-remaining count the increase route uses', () => {
      const campaignId = createActive(true, 'nra-rule');
      setCycleDay(campaignId, 4);

      const renewsInDays =
        (Date.parse(detailOf(campaignId).nextRenewalAt ?? '') - NOW.getTime()) / DAY_MS;
      const daysRemaining = DEFAULT_CREATE_BODY.durationDays - 4;

      expect(renewsInDays).toBe(daysRemaining + 1);
    });

    it('does not move when set_metrics leaves cycleDay alone', () => {
      const campaignId = createActive(true, 'nra-keep');
      setCycleDay(campaignId, 3);
      const before = detailOf(campaignId).nextRenewalAt;

      emu.transition(campaignId, 'set_metrics', undefined, undefined, {
        listeners: 50,
      });

      expect(detailOf(campaignId).nextRenewalAt).toBe(before);
    });

    it('uses a cycleDay set while the campaign was still creating', () => {
      const campaignId = create(true, 'nra-pre-activate');
      setCycleDay(campaignId, 5);

      emu.transition(campaignId, 'activate');

      expect(detailOf(campaignId).nextRenewalAt).toBe(inDays(3));
    });

    it('stays fixed as time passes until the harness sets cycleDay again', () => {
      const campaignId = createActive(true, 'nra-clock');
      vi.setSystemTime(new Date(NOW.getTime() + 2 * DAY_MS));

      expect(detailOf(campaignId).nextRenewalAt).toBe(inDays(7));

      setCycleDay(campaignId, 3);
      expect(detailOf(campaignId).nextRenewalAt).toBe(inDays(7));
    });
  });

  describe('after the campaign leaves active', () => {
    it('is null once the campaign is stopped', () => {
      const campaignId = createActive(true, 'nra-stop');

      const stop = emu.dispatch({
        method: 'POST',
        path: `/v1/campaigns/${campaignId}/stop`,
        headers: authHeaders('nra-stop-call'),
      });
      expect(stop.status).toBe(200);

      expect(detailOf(campaignId).nextRenewalAt).toBeNull();
    });

    it('is null once the campaign has ended', () => {
      const campaignId = createActive(true, 'nra-end');

      emu.transition(campaignId, 'end');

      expect(detailOf(campaignId).nextRenewalAt).toBeNull();
    });

    it('is null once Meta rejects the campaign', () => {
      const campaignId = createActive(true, 'nra-reject');

      emu.transition(campaignId, 'reject_meta');

      expect(detailOf(campaignId).nextRenewalAt).toBeNull();
    });
  });
});
