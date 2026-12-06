import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from '../api/client';
import { useGame } from '../game/store';
import i18n from '../i18n';
import { failure, fakeApi, signedOut } from '../test/fakeApi';
import { openRoute, stubSocket } from '../test/render';
import { hex, wireRoom } from '../test/wire';

const user = { display_name: 'Shuvo', phone: '+8801712345678', email: null };

const invite = {
  room_id: 'room-x',
  host_name: 'Hana Host',
  size: 4,
  winner_places: 1,
  entry_fee: 10,
  seats_taken: 2,
  expires_at: null,
  fairness_code: hex('e'),
  joined: false,
};

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('invite links and the lobby', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    sessionStorage.clear();
    stubSocket();
    useGame.getState().reset();
    await i18n.changeLanguage('en');
  });

  afterEach(() => vi.unstubAllGlobals());

  it('sends a signed-out visitor to log in and remembers the invite page', async () => {
    fakeApi({
      ...signedOut,
      'GET /rooms/invites/ABCDEF23': () => failure(401, 'not_authenticated'),
    });
    const router = openRoute('/join/ABCDEF23');
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(sessionStorage.getItem('quiz-arena-return')).toBe('/join/ABCDEF23');
  });

  it.each(['/coins', '/history', '/custom', '/rooms'])(
    'does not remember %s for after login',
    async (path) => {
      fakeApi({
        ...signedOut,
        'GET /rooms': () => failure(401, 'not_authenticated'),
        'GET /me/coins': () => failure(401, 'not_authenticated'),
        'GET /me/history': () => failure(401, 'not_authenticated'),
      });
      const router = openRoute(path);
      await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
      expect(sessionStorage.getItem('quiz-arena-return')).toBeNull();
    },
  );

  it('opens the invite after the visitor logs in', async () => {
    let signedIn = false;
    fakeApi({
      'GET /me': () => (signedIn ? { body: user } : failure(401, 'not_authenticated')),
      'GET /rooms/invites/ABCDEF23': () =>
        signedIn ? { body: invite } : failure(401, 'not_authenticated'),
      'POST /auth/login': () => {
        signedIn = true;
        return { body: { user, csrf_token: 'next' } };
      },
    });
    const router = openRoute('/join/ABCDEF23');
    await screen.findByRole('heading', { level: 1, name: 'Welcome back' });
    type('Phone number', '01712345678');
    type('Password', 'password-123');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'You are invited' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/join/ABCDEF23');
    await waitFor(() => expect(sessionStorage.getItem('quiz-arena-return')).toBeNull());
  });

  it('goes to the rooms after login when there is no saved invite', async () => {
    let signedIn = false;
    fakeApi({
      'GET /me': () => (signedIn ? { body: user } : failure(401, 'not_authenticated')),
      'POST /auth/login': () => {
        signedIn = true;
        return { body: { user, csrf_token: 'next' } };
      },
    });
    const router = openRoute('/login');
    await screen.findByRole('heading', { level: 1, name: 'Welcome back' });
    type('Phone number', '01712345678');
    type('Password', 'password-123');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms'));
  });

  it('ignores a saved return page that is not an invite link', async () => {
    sessionStorage.setItem('quiz-arena-return', 'https://evil.test/');
    let signedIn = false;
    fakeApi({
      'GET /me': () => (signedIn ? { body: user } : failure(401, 'not_authenticated')),
      'POST /auth/login': () => {
        signedIn = true;
        return { body: { user, csrf_token: 'next' } };
      },
    });
    const router = openRoute('/login');
    await screen.findByRole('heading', { level: 1, name: 'Welcome back' });
    type('Phone number', '01712345678');
    type('Password', 'password-123');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/rooms'));
  });

  it('links the lobby to friends rooms and labels the player own friends room', async () => {
    fakeApi({
      'GET /rooms': () => ({
        body: [
          wireRoom('room-5'),
          wireRoom('room-p', { joined: true, is_private: true, invite_code: 'ABCDEF23', size: 3 }),
        ],
      }),
    });
    openRoute('/rooms');
    expect(await screen.findByRole('link', { name: 'Play with friends' })).toHaveAttribute(
      'href',
      '/custom',
    );
    expect(screen.getByText('Friends room')).toBeInTheDocument();
    expect(screen.getByText('3 players')).toBeInTheDocument();
  });

  it('shows the friends room note and a way back on its page', async () => {
    fakeApi({
      'GET /rooms': () => ({
        body: [wireRoom('room-p', { joined: true, is_private: true, invite_code: 'ABCDEF23' })],
      }),
    });
    openRoute('/rooms/room-p');
    expect(await screen.findByRole('link', { name: 'Go back to your room' })).toHaveAttribute(
      'href',
      '/play/room-p',
    );
    expect(screen.getByText(/5 minutes after it is created/)).toBeInTheDocument();
  });
});
