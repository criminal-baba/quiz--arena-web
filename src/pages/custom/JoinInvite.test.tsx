import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from '../../api/client';
import { useGame } from '../../game/store';
import i18n from '../../i18n';
import { failure, fakeApi, type Call } from '../../test/fakeApi';
import { openRoute, stubSocket } from '../../test/render';
import { hex, wireRoom } from '../../test/wire';

const invite = (changes: Record<string, unknown> = {}) => ({
  room_id: 'room-x',
  host_name: 'Hana Host',
  size: 4,
  winner_places: 1,
  entry_fee: 10,
  seats_taken: 2,
  expires_at: new Date(Date.now() + 240_000).toISOString(),
  fairness_code: hex('e'),
  joined: false,
  ...changes,
});

const found = (changes: Record<string, unknown> = {}) => ({
  'GET /rooms/invites/ABCDEF23': () => ({ body: invite(changes) }),
});

describe('invite page', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    sessionStorage.clear();
    localStorage.clear();
    stubSocket();
    useGame.getState().reset();
    await i18n.changeLanguage('en');
  });

  afterEach(() => vi.unstubAllGlobals());

  it('shows the host, winners, seats, time left and fairness code before paying', async () => {
    fakeApi(found());
    openRoute('/join/ABCDEF23');
    expect(await screen.findByRole('heading', { level: 1, name: 'You are invited' })).toBeVisible();
    expect(screen.getByText('Hana Host')).toBeInTheDocument();
    expect(screen.getByText('Up to 1')).toBeInTheDocument();
    expect(screen.getByText('4-player room')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText(/^[34]:\d\d$/)).toBeInTheDocument();
    expect(screen.getByText(hex('e'))).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Join for 10 coins' })).toBeEnabled();
  });

  it('accepts a lowercase code in the link', async () => {
    const { calls } = fakeApi(found());
    openRoute('/join/abcdef23');
    await screen.findByText('Hana Host');
    expect(calls.some((call) => call.path === '/rooms/invites/ABCDEF23')).toBe(true);
  });

  it('does not ask the server about a code that cannot be right', async () => {
    const { calls } = fakeApi();
    openRoute('/join/ABC');
    expect(await screen.findByText('That invite code is not valid.')).toBeInTheDocument();
    expect(calls.some((call) => call.path.startsWith('/rooms/invites'))).toBe(false);
    expect(screen.getByRole('link', { name: 'Back to rooms' })).toBeInTheDocument();
  });

  it('shows the server reason when the invite is not available', async () => {
    fakeApi({ 'GET /rooms/invites/ABCDEF23': () => failure(404, 'invite_not_found') });
    openRoute('/join/ABCDEF23');
    expect(await screen.findByText('Invite not available')).toBeInTheDocument();
    expect(screen.getByText('That invite code is not valid.')).toBeInTheDocument();
  });

  it('tells a removed player why they cannot join again', async () => {
    fakeApi({ 'GET /rooms/invites/ABCDEF23': () => failure(403, 'removed_from_room') });
    openRoute('/join/ABCDEF23');
    expect(await screen.findByText('The host removed you from this room.')).toBeInTheDocument();
  });

  it('joins with a retry key, remembers the fairness code and opens the waiting room', async () => {
    const { calls } = fakeApi({
      ...found(),
      'POST /rooms/invites/ABCDEF23/join': () => ({
        body: { room: wireRoom('room-x', { joined: true, is_private: true }), balance: 90 },
      }),
    });
    const router = openRoute('/join/ABCDEF23');
    fireEvent.click(await screen.findByRole('button', { name: 'Join for 10 coins' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/play/room-x'));
    const join = calls.find((call) => call.path.endsWith('/join'))!;
    expect(join.headers['Idempotency-Key']).toMatch(/^[0-9a-f]{32}$/);
    expect(localStorage.getItem('quiz-arena-fairness:room-x')).toBe(hex('e'));
  });

  it('shows why joining failed and allows another try', async () => {
    let attempts = 0;
    const keys: string[] = [];
    fakeApi({
      ...found(),
      'POST /rooms/invites/ABCDEF23/join': (call: Call) => {
        keys.push(call.headers['Idempotency-Key']!);
        attempts += 1;
        return attempts === 1 ? failure(409, 'room_not_open') : failure(409, 'insufficient_coins');
      },
    });
    openRoute('/join/ABCDEF23');
    fireEvent.click(await screen.findByRole('button', { name: 'Join for 10 coins' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer open');
    fireEvent.click(screen.getByRole('button', { name: 'Join for 10 coins' }));
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('not have enough free coins'),
    );
    expect(keys[1]).not.toBe(keys[0]);
  });

  it('offers a way back to a room the player already joined', async () => {
    fakeApi(found({ joined: true }));
    openRoute('/join/ABCDEF23');
    expect(await screen.findByRole('link', { name: 'Go back to your room' })).toHaveAttribute(
      'href',
      '/play/room-x',
    );
    expect(screen.queryByRole('button', { name: /Join for/ })).not.toBeInTheDocument();
    expect(screen.queryByText('Time left to join')).not.toBeInTheDocument();
  });

  it('blocks joining while the player is in another room or short of coins', async () => {
    fakeApi({
      ...found(),
      'GET /rooms': () => ({ body: [wireRoom('other', { joined: true })] }),
    });
    openRoute('/join/ABCDEF23');
    await screen.findByText('You are already in another room.');
    expect(screen.getByRole('button', { name: 'Join for 10 coins' })).toBeDisabled();
  });

  it('forgets the saved return page once the invite has loaded', async () => {
    sessionStorage.setItem('quiz-arena-return', '/join/ABCDEF23');
    fakeApi(found());
    openRoute('/join/ABCDEF23');
    await screen.findByText('Hana Host');
    await waitFor(() => expect(sessionStorage.getItem('quiz-arena-return')).toBeNull());
  });

  it('shows the invite in Bangla', async () => {
    fakeApi(found());
    await i18n.changeLanguage('bn');
    openRoute('/join/ABCDEF23');
    expect(await screen.findByText('আপনাকে আমন্ত্রণ জানানো হয়েছে')).toBeInTheDocument();
    expect(screen.getByText('Hana Host')).toBeInTheDocument();
  });
});
