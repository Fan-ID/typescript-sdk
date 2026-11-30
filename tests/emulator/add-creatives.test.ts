import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Soundlink } from '../../src/index.js';
import {
  createApiEmulator,
  type ApiEmulator,
  type EmulatorResponse,
  type EmulatorServer,
} from '../../src/emulator/index.js';
import type { CreativeMetrics } from '../../src/types/api.js';
import {
  asCampaignCreate,
  authHeaders,
  DEFAULT_CREATE_BODY,
  EMULATOR_API_KEY,
  envelopeData,
  envelopeError,
} from './helpers.js';

const video = (videoId: string) => ({ videoId, useEmbeddedVideoAudio: false });

describe('emulator add creatives', () => {
  let emu: ApiEmulator;
  let httpServer: EmulatorServer | undefined;
  let keyCounter = 0;

  beforeEach(() => {
    emu = createApiEmulator({ apiKey: EMULATOR_API_KEY, initialWalletBalance: 500 });
  });

  afterEach(async () => {
    if (httpServer) {
      await httpServer.close();
      httpServer = undefined;
    }
  });

  function create(body = DEFAULT_CREATE_BODY): string {
    keyCounter += 1;
    const response = emu.dispatch({
      method: 'POST',
      path: '/v1/campaigns',
      headers: authHeaders(`add-${String(keyCounter)}`),
      body,
    });
    expect(response.status).toBe(201);
    return asCampaignCreate(envelopeData(response.json)).campaignId;
  }

  function createActive(body?: typeof DEFAULT_CREATE_BODY): string {
    const id = create(body);
    emu.transition(id, 'activate');
    return id;
  }

  function addCreatives(
    id: string,
    body: unknown,
    idempotencyKey: string | null = 'add-key',
  ): EmulatorResponse {
    return emu.dispatch({
      method: 'POST',
      path: `/v1/campaigns/${id}/creatives`,
      headers: authHeaders(idempotencyKey ?? undefined),
      body,
    });
  }

  function videoIds(id: string): string[] {
    const response = emu.dispatch({
      method: 'GET',
      path: `/v1/campaigns/${id}/metrics/creatives`,
      headers: authHeaders(),
    });
    return (envelopeData(response.json) as CreativeMetrics).creatives.map(
      (creative) => creative.video_id,
    );
  }

  it('appends the videos, which then show in metrics/creatives', () => {
    const id = createActive();
    const response = addCreatives(id, {
      selectedCreatives: [video('vid-a'), video('vid-b')],
    });

    expect(response.status).toBe(202);
    expect(envelopeData(response.json)).toEqual({
      campaignId: id,
      status: 'adding_creatives',
      videoCount: 2,
    });
    // Added creatives replace the placeholder once the campaign has real ones.
    expect(videoIds(id)).toEqual(['vid-a', 'vid-b']);
  });

  it('accepts 1 to 5 creatives and rejects 0 or 6', () => {
    const id = createActive();
    const five = Array.from({ length: 5 }, (_, i) => video(`v${String(i)}`));

    expect(addCreatives(id, { selectedCreatives: [] }, 'k-0').status).toBe(400);
    expect(
      addCreatives(id, { selectedCreatives: five.concat(video('v5')) }, 'k-6').status,
    ).toBe(400);
    expect(addCreatives(id, { selectedCreatives: five }, 'k-5').status).toBe(202);
  });

  it('rejects a missing key and an invalid creative', () => {
    const id = createActive();

    const noKey = addCreatives(id, { selectedCreatives: [video('vid-a')] }, null);
    expect(noKey.status).toBe(400);
    expect(envelopeError(noKey.json).code).toBe('invalid_request');

    const badVideo = addCreatives(
      id,
      { selectedCreatives: [{ videoId: 42 }] },
      'k-bad',
    );
    expect(badVideo.status).toBe(400);
  });

  it('replays the stored response without adding the videos twice', () => {
    const id = createActive();
    const body = { selectedCreatives: [video('vid-a')] };

    const first = addCreatives(id, body, 'replay-1');
    const replay = addCreatives(id, body, 'replay-1');

    expect(replay.status).toBe(202);
    expect(envelopeData(replay.json)).toEqual(envelopeData(first.json));
    expect(videoIds(id)).toEqual(['vid-a']);
  });

  it('returns 409 when the key is reused with a different body', () => {
    const id = createActive();
    addCreatives(id, { selectedCreatives: [video('vid-a')] }, 'reuse-1');

    const conflict = addCreatives(
      id,
      { selectedCreatives: [video('vid-b')] },
      'reuse-1',
    );
    expect(conflict.status).toBe(409);
    expect(envelopeError(conflict.json).code).toBe('idempotency_key_conflict');
  });

  it('returns 404 for an unknown campaign', () => {
    const response = addCreatives('cmp_missing', {
      selectedCreatives: [video('vid-a')],
    });

    expect(response.status).toBe(404);
    expect(envelopeError(response.json).code).toBe('campaign_not_found');
  });

  it('returns 400 unless the campaign is active', () => {
    const creating = create();
    expect(
      addCreatives(creating, { selectedCreatives: [video('vid-a')] }, 'k-c').status,
    ).toBe(400);

    const ended = createActive();
    emu.transition(ended, 'end');
    expect(
      addCreatives(ended, { selectedCreatives: [video('vid-a')] }, 'k-e').status,
    ).toBe(400);
  });

  it('returns 400 for a playlist campaign', () => {
    const id = createActive({
      ...DEFAULT_CREATE_BODY,
      spotifyUrl: 'https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M',
    });

    const response = addCreatives(id, { selectedCreatives: [video('vid-a')] }, 'k-p');
    expect(response.status).toBe(400);
    expect(envelopeError(response.json).message).toBe(
      'Creatives can only be added to track campaigns.',
    );
  });

  it('works through the SDK over listen', async () => {
    const id = createActive();
    httpServer = await emu.listen();
    const soundlink = new Soundlink({
      apiKey: EMULATOR_API_KEY,
      baseUrl: httpServer.baseUrl,
    });

    const result = await soundlink.campaigns.addCreatives(
      id,
      {
        selectedCreatives: [
          { videoId: 'vid-a', useEmbeddedVideoAudio: false, caption: 'New drop' },
        ],
      },
      { idempotencyKey: 'sdk-add-1' },
    );

    expect(result).toMatchObject({
      error: null,
      data: { campaignId: id, status: 'adding_creatives', videoCount: 1 },
    });
    expect(videoIds(id)).toContain('vid-a');
  });
});
