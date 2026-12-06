import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from '../../api/client';
import { useGame } from '../../game/store';
import i18n from '../../i18n';
import { failure, fakeApi, type Call } from '../../test/fakeApi';
import { openRoute } from '../../test/render';
import { hex, wireRoom } from '../../test/wire';
import { Waiting } from './Waiting';

const tree = [
  { path: '/play/:roomId', element: <Waiting /> },
  { path: '/rooms', element: <p>lobby</p> },
  { path: '/rooms/:roomId', element: <p>public room page</p> },
];

const friends = (changes: Record<string, unknown> = {}) =>
  wireRoom('room-p', {
    joined: true,
    is_private: true,
    is_host: true,
    invite_code: 'ABCDEF23',
    expires_at: new Date(Date.now() + 240_000).toISOString(),
    ...changes,
  });

const members = {
  'GET /rooms/room-p/members': () => ({
    body: {
      players: [{ entry_id: 'e1', display_name: 'Hana Host', is_you: true, is_host: true }],
    },
  }),
};

function waitIn(roomId: string, joined = 2, size = 5) {
  useGame.setState({
    phase: 'waiting',
    roomId,
    roomSize: size,
    joined,
    connected: true,
    fairnessCode: hex('f'),
  });
  return openRoute(`/play/${roomId}`, tree);
}

describe('waiting room', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    useGame.getState().reset();
    await i18n.changeLanguage('en');
  });

  afterEach(() => vi.unstubAllGlobals());

  it('shows the fairness code and a plain leave button in a public room', async () => {
    fakeApi({ 'GET /rooms': () => ({ body: [wireRoom('room-5', { joined: true })] }) });
    waitIn('room-5');
    expect(
      await screen.findByRole('button', { name: 'Leave and get 10 coins back' }),
    ).toBeVisible();
    expect(screen.getByText(hex('f'))).toBeInTheDocument();
    expect(screen.queryByText('Invite your friends')).not.toBeInTheDocument();
  });

  it('shows the invite and the host button in a friends room', async () => {
    fakeApi({ ...members, 'GET /rooms': () => ({ body: [friends()] }) });
    waitIn('room-p');
    expect(
      await screen.findByRole('button', { name: 'Close room and refund everyone' }),
    ).toBeVisible();
    expect(screen.getByText('Invite your friends')).toBeInTheDocument();
    expect(screen.getByText('ABCD-EF23')).toBeInTheDocument();
    expect(
      screen.getByText(/Starts when full\. If it is not full 5 minutes after it is created/),
    ).toBeInTheDocument();
  });

  it('shows a normal leave button to a friend in the room', async () => {
    fakeApi({ ...members, 'GET /rooms': () => ({ body: [friends({ is_host: false })] }) });
    waitIn('room-p');
    expect(
      await screen.findByRole('button', { name: 'Leave and get 10 coins back' }),
    ).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Close room and refund everyone' })).toBeNull();
  });

  it('closes the room as host, ignores the cancellation it causes, and goes to the lobby', async () => {
    let leavingDuringRequest: boolean | null = null;
    const keys: string[] = [];
    fakeApi({
      ...members,
      'GET /rooms': () => ({ body: [friends()] }),
      'POST /rooms/room-p/leave': (call: Call) => {
        leavingDuringRequest = useGame.getState().leaving;
        keys.push(call.headers['Idempotency-Key']!);
        useGame.getState().receive({ type: 'cancelled', reason: 'host_left' });
        return { body: { room: wireRoom('room-p'), balance: 100 } };
      },
    });
    const router = waitIn('room-p');
    fireEvent.click(await screen.findByRole('button', { name: 'Close room and refund everyone' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms'));
    expect(leavingDuringRequest).toBe(true);
    expect(keys[0]).toMatch(/^[0-9a-f]{32}$/);
    expect(useGame.getState()).toMatchObject({ phase: 'idle', leaving: false });
  });

  it('goes back to the public room page after leaving a public room', async () => {
    fakeApi({
      'GET /rooms': () => ({ body: [wireRoom('room-5', { joined: true })] }),
      'POST /rooms/room-5/leave': () => ({
        body: { room: wireRoom('room-5'), balance: 100 },
      }),
    });
    const router = waitIn('room-5');
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and get 10 coins back' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms/room-5'));
  });

  it('stays in the room and says why when leaving is refused', async () => {
    fakeApi({
      'GET /rooms': () => ({ body: [wireRoom('room-5', { joined: true })] }),
      'POST /rooms/room-5/leave': () => failure(409, 'room_locked'),
    });
    waitIn('room-5');
    fireEvent.click(await screen.findByRole('button', { name: 'Leave and get 10 coins back' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('room is full');
    expect(useGame.getState()).toMatchObject({ phase: 'waiting', leaving: false });
  });

  it('cannot be left once the room is full', async () => {
    fakeApi({
      'GET /rooms': () => ({ body: [wireRoom('room-5', { joined: true, seats_taken: 5 })] }),
    });
    waitIn('room-5', 5, 5);
    expect(await screen.findByRole('button', { name: /Leave and get/ })).toBeDisabled();
    expect(screen.getByText('The room is full. The game starts soon.')).toBeInTheDocument();
  });

  it('works for a room size that is not 5, 10, 20, 50 or 100', async () => {
    fakeApi({
      ...members,
      'GET /rooms': () => ({ body: [friends({ size: 7, seats_taken: 3 })] }),
    });
    waitIn('room-p', 3, 7);
    expect(await screen.findByText('7-player room')).toBeInTheDocument();
    expect(screen.getByText('4 more needed')).toBeInTheDocument();
  });
});
