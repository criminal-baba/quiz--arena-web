import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeApi } from '../test/fakeApi';
import { hex, resultRow, resultsBody, winnerRows, wireRoom } from '../test/wire';
import { api } from '.';
import { setCsrfToken } from './client';

describe('rooms and invites', () => {
  beforeEach(() => setCsrfToken(null));
  afterEach(() => vi.unstubAllGlobals());

  it('reads the extra fields of a friends room', async () => {
    const expires = '2026-12-02T10:00:00Z';
    fakeApi({
      'GET /rooms': () => ({
        body: [
          wireRoom('private-1', {
            size: 7,
            winner_places: 2,
            joined: true,
            is_private: true,
            is_host: true,
            invite_code: 'ABCDEF23',
            expires_at: expires,
          }),
        ],
      }),
    });
    const [room] = await api.listRooms();
    expect(room).toMatchObject({
      size: 7,
      winners: 2,
      mine: true,
      isPrivate: true,
      isHost: true,
      inviteCode: 'ABCDEF23',
      expiresAt: Date.parse(expires),
      fairnessCode: hex('f'),
    });
  });

  it('treats a room without the new fields as a public room', async () => {
    fakeApi({
      'GET /rooms': () => ({
        body: [{ id: 'old', size: 5, status: 'open', entry_fee: 10, seats_taken: 1 }],
      }),
    });
    const [room] = await api.listRooms();
    expect(room).toMatchObject({
      isPrivate: false,
      isHost: false,
      inviteCode: null,
      expiresAt: null,
    });
  });

  it('creates a friends room with a retry key and returns its id', async () => {
    const { calls } = fakeApi({
      'POST /rooms/custom': () => ({
        status: 201,
        body: { room: wireRoom('new-room'), balance: 90 },
      }),
    });
    await expect(api.createRoom(7, 2, 'key-12345678')).resolves.toBe('new-room');
    const call = calls.find((item) => item.path === '/rooms/custom')!;
    expect(call.body).toEqual({ size: 7, winners: 2 });
    expect(call.headers['Idempotency-Key']).toBe('key-12345678');
  });

  it('reads an invite and joins it with the code in the path', async () => {
    const { calls } = fakeApi({
      'GET /rooms/invites/ABCDEF23': () => ({
        body: {
          room_id: 'room-x',
          host_name: 'Hana',
          size: 4,
          winner_places: 1,
          entry_fee: 10,
          seats_taken: 1,
          expires_at: null,
          fairness_code: hex('e'),
          joined: false,
        },
      }),
      'POST /rooms/invites/ABCDEF23/join': () => ({ body: {} }),
    });
    await expect(api.previewInvite('ABCDEF23')).resolves.toEqual({
      roomId: 'room-x',
      hostName: 'Hana',
      size: 4,
      winners: 1,
      entryFee: 10,
      seatsTaken: 1,
      expiresAt: null,
      fairnessCode: hex('e'),
      joined: false,
    });
    await api.joinInvite('ABCDEF23', 'join-key-1234');
    expect(calls.at(-1)!.headers['Idempotency-Key']).toBe('join-key-1234');
  });

  it('lists members and removes one', async () => {
    const { calls } = fakeApi({
      'GET /rooms/room-x/members': () => ({
        body: {
          players: [
            { entry_id: 'e1', display_name: 'Hana', is_you: true, is_host: true },
            { entry_id: 'e2', display_name: 'Fahim', is_you: false, is_host: false },
          ],
        },
      }),
      'POST /rooms/room-x/members/e2/remove': () => ({ body: wireRoom('room-x') }),
    });
    await expect(api.listMembers('room-x')).resolves.toEqual([
      { entryId: 'e1', name: 'Hana', isYou: true, isHost: true },
      { entryId: 'e2', name: 'Fahim', isYou: false, isHost: false },
    ]);
    await api.removeMember('room-x', 'e2', 'remove-key-12');
    expect(calls.at(-1)).toMatchObject({
      method: 'POST',
      path: '/rooms/room-x/members/e2/remove',
    });
  });
});

describe('results, review and coins', () => {
  beforeEach(() => setCsrfToken(null));
  afterEach(() => vi.unstubAllGlobals());

  it('reads points, wrong and empty answers, winners and the draw proof', async () => {
    const body = resultsBody(winnerRows());
    fakeApi({ 'GET /rooms/g1/results': () => ({ body }) });
    const result = await api.getResult('g1');
    expect(result).toMatchObject({
      place: 1,
      isWinner: true,
      hasWinner: true,
      correct: 9,
      wrong: 2,
      empty: 8,
      points: 80,
      winners: 2,
    });
    expect(result.standings.map((item) => item.isWinner)).toEqual([true, true, false]);
    expect(result.proof).toMatchObject({ code: hex('a'), key: hex('b') });
    expect(JSON.parse(result.proof!.checkFile)).toEqual(body);
  });

  it('knows when nobody won', async () => {
    const rows = [
      resultRow(1, 'Rafi', { is_you: true, correct_count: 0, score: 0 }),
      resultRow(2, 'Mim', { correct_count: 0, score: 0 }),
    ];
    fakeApi({ 'GET /rooms/g1/results': () => ({ body: resultsBody(rows) }) });
    expect(await api.getResult('g1')).toMatchObject({ isWinner: false, hasWinner: false });
  });

  it('reads an older result that has no wrong count or draw', async () => {
    const rows = [
      resultRow(1, 'Rafi', {
        is_you: true,
        is_winner: true,
        wrong_count: null,
        unanswered_count: null,
        draw_number: null,
        entry_id: null,
      }),
    ];
    fakeApi({ 'GET /rooms/g1/results': () => ({ body: resultsBody(rows, { draw: null }) }) });
    expect(await api.getResult('g1')).toMatchObject({ wrong: null, empty: null, proof: null });
  });

  it('reads the points of every reviewed question', async () => {
    fakeApi({
      'GET /rooms/g1/review': () => ({
        body: {
          room_id: 'g1',
          questions: [
            {
              position: 1,
              text_en: 'One?',
              text_bn: 'এক?',
              options_en: ['a', 'b', 'c', 'd'],
              options_bn: ['ক', 'খ', 'গ', 'ঘ'],
              correct_index: 0,
              your_choice: 1,
              is_correct: false,
              elapsed_ms: 800,
              points: -4,
            },
          ],
        },
      }),
    });
    const [item] = await api.getReview('g1');
    expect(item).toMatchObject({ correctChoice: 0, points: -4 });
    expect(item!.answer).toEqual({ choice: 1, timeMs: 800 });
  });

  it('names admin adjustments and keeps the room size of each entry', async () => {
    fakeApi({
      'GET /me/coins': () => ({
        body: {
          balance: 120,
          next_before: null,
          entries: [
            {
              sequence: 2,
              amount: 20,
              kind: 'admin_adjustment',
              room_size: null,
              created_at: '2026-12-02T00:00:00Z',
            },
            {
              sequence: 1,
              amount: -10,
              kind: 'entry_charge',
              room_size: 7,
              created_at: '2026-12-01T00:00:00Z',
            },
          ],
        },
      }),
    });
    const wallet = await api.getWallet();
    expect(wallet.entries.map((entry) => [entry.kind, entry.roomSize])).toEqual([
      ['adjustment', null],
      ['entry', 7],
    ]);
  });
});
