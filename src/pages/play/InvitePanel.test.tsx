import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from '../../api/client';
import type { Room } from '../../data/types';
import i18n from '../../i18n';
import { failure, fakeApi } from '../../test/fakeApi';
import { openRoute } from '../../test/render';
import { InvitePanel } from './InvitePanel';

const room = (changes: Partial<Room> = {}): Room => ({
  id: 'room-p',
  size: 5,
  status: 'open',
  joined: 2,
  winners: 2,
  entryFee: 10,
  mine: true,
  fairnessCode: 'f'.repeat(64),
  isPrivate: true,
  isHost: true,
  inviteCode: 'ABCDEF23',
  expiresAt: Date.now() + 240_000,
  ...changes,
});

const members = {
  'GET /rooms/room-p/members': () => ({
    body: {
      players: [
        { entry_id: 'e1', display_name: 'Hana Host', is_you: true, is_host: true },
        { entry_id: 'e2', display_name: 'Fahim Friend', is_you: false, is_host: false },
      ],
    },
  }),
};

function show(current: Room, joined = current.joined) {
  openRoute('/panel', [
    { path: '/panel', element: <InvitePanel room={current} joined={joined} /> },
    { path: '*', element: <p>elsewhere</p> },
  ]);
}

describe('invite panel', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    await i18n.changeLanguage('en');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(navigator, 'share');
  });

  it('shows the code, the link, the time left and everyone who joined', async () => {
    fakeApi(members);
    show(room());
    expect(await screen.findByText('Fahim Friend')).toBeInTheDocument();
    expect(screen.getByText('ABCD-EF23')).toBeInTheDocument();
    expect(screen.getByText(`${window.location.origin}/join/ABCDEF23`)).toBeInTheDocument();
    expect(screen.getByText(/^Room closes in [34]:\d\d$/)).toBeInTheDocument();
    expect(screen.getByText('Host · You')).toBeInTheDocument();
  });

  it('lets only the host remove other players', async () => {
    fakeApi(members);
    show(room());
    await screen.findByText('Fahim Friend');
    expect(screen.getByRole('button', { name: 'Remove Fahim Friend' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: 'Remove Hana Host' })).not.toBeInTheDocument();
  });

  it('shows no remove buttons to a friend', async () => {
    fakeApi(members);
    show(room({ isHost: false }));
    await screen.findByText('Fahim Friend');
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
  });

  it('removes a player with a retry key and asks for the list again', async () => {
    let lists = 0;
    const { calls } = fakeApi({
      'GET /rooms/room-p/members': () => {
        lists += 1;
        return members['GET /rooms/room-p/members']();
      },
      'POST /rooms/room-p/members/e2/remove': () => ({ body: {} }),
    });
    show(room());
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Fahim Friend' }));
    await waitFor(() => expect(lists).toBeGreaterThan(1));
    const post = calls.find((call) => call.path.endsWith('/remove'))!;
    expect(post.headers['Idempotency-Key']).toMatch(/^[0-9a-f]{32}$/);
  });

  it('shows why a player could not be removed', async () => {
    fakeApi({
      ...members,
      'POST /rooms/room-p/members/e2/remove': () => failure(409, 'room_locked'),
    });
    show(room());
    fireEvent.click(await screen.findByRole('button', { name: 'Remove Fahim Friend' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('room is full');
  });

  it('stops offering the invite and removal once the room is full', async () => {
    fakeApi(members);
    show(room({ joined: 5 }), 5);
    await waitFor(() => expect(screen.queryByText('ABCD-EF23')).not.toBeInTheDocument());
    expect(screen.queryByText(/Room closes in/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Remove/ })).not.toBeInTheDocument();
  });

  it('says when the player list did not load', async () => {
    fakeApi({ 'GET /rooms/room-p/members': () => failure(503, 'service_unavailable') });
    show(room());
    expect(await screen.findByText('The player list did not load.')).toBeInTheDocument();
  });

  it('copies the link when sharing is not available', async () => {
    fakeApi(members);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    show(room());
    fireEvent.click(await screen.findByRole('button', { name: 'Share invite link' }));
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/join/ABCDEF23`);
  });

  it('tells the player when the link could not be copied', async () => {
    fakeApi(members);
    const writeText = vi.fn().mockRejectedValue(new Error('blocked'));
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    show(room());
    fireEvent.click(await screen.findByRole('button', { name: 'Share invite link' }));
    expect(await screen.findByText(/Could not copy/)).toBeInTheDocument();
  });

  it('uses the phone share sheet when there is one', async () => {
    fakeApi(members);
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'share', { value: share, configurable: true });
    show(room());
    fireEvent.click(await screen.findByRole('button', { name: 'Share invite link' }));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(share.mock.calls[0]![0]).toMatchObject({
      url: `${window.location.origin}/join/ABCDEF23`,
    });
    expect(within(document.body).queryByText('Link copied')).not.toBeInTheDocument();
  });
});
