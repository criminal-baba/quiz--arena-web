import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from '../api/client';
import { createQueryClient } from '../app/queryClient';
import { routes } from '../app/routes';
import i18n from '../i18n';
import { failure, fakeApi, signedOut } from '../test/fakeApi';

function openLogin() {
  const router = createMemoryRouter(routes, { initialEntries: ['/login'] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });
const guestButton = () => screen.queryByRole('button', { name: 'Continue as guest' });

describe('guest login', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    await i18n.changeLanguage('en');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it('is hidden unless it is switched on', async () => {
    fakeApi(signedOut);
    openLogin();
    await heading('Welcome back');
    expect(guestButton()).not.toBeInTheDocument();
  });

  it('signs in with one tap and opens the rooms', async () => {
    vi.stubEnv('VITE_GUEST_LOGIN', 'true');
    let signedIn = false;
    const user = { display_name: 'Guest AB12CD', phone: 'guest-ab12cd34ef56', email: null };
    const { calls } = fakeApi({
      'GET /me': () => (signedIn ? { body: user } : failure(401, 'not_authenticated')),
      'POST /auth/guest': () => {
        signedIn = true;
        return { status: 201, body: { user, csrf_token: 'next' } };
      },
    });
    openLogin();
    await heading('Welcome back');
    fireEvent.click(guestButton()!);
    expect(await heading('Choose your room')).toBeInTheDocument();
    expect(calls.filter((call) => call.path === '/auth/guest')).toHaveLength(1);
  });

  it('stays on log in and explains when the server refuses', async () => {
    vi.stubEnv('VITE_GUEST_LOGIN', 'true');
    fakeApi({ ...signedOut, 'POST /auth/guest': () => failure(404, 'not_found') });
    const router = openLogin();
    await heading('Welcome back');
    fireEvent.click(guestButton()!);
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
    expect(guestButton()).toBeEnabled();
  });
});
