import { QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setCsrfToken } from '../api/client';
import i18n from '../i18n';
import { failure, fakeApi, signedOut } from '../test/fakeApi';
import { createQueryClient } from './queryClient';
import { routes } from './routes';

function open(path: string | { pathname: string; state: object }) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={createQueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return router;
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('pages', () => {
  beforeEach(async () => {
    setCsrfToken(null);
    await i18n.changeLanguage('en');
  });

  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ['/login', 'Welcome back'],
    ['/register', 'Create your account'],
    ['/forgot', 'Reset your password'],
    ['/rooms', 'Choose your room'],
    ['/history', 'Your games'],
    ['/coins', '100 coins'],
    ['/profile', 'Shuvo'],
  ])('opens %s', async (path, title) => {
    fakeApi();
    open(path);
    expect(await heading(title)).toBeInTheDocument();
  });

  it.each([
    ['/verify', '/register'],
    ['/reset', '/forgot'],
    ['/play', '/rooms'],
  ])('sends %s without a started step to %s', async (path, target) => {
    fakeApi();
    const router = open(path);
    await vi.waitFor(() => expect(router.state.location.pathname).toBe(target));
  });

  it.each(['/rooms', '/history', '/coins', '/profile', '/play/room-5'])(
    'asks a signed-out visitor to log in before %s',
    async (path) => {
      fakeApi({
        ...signedOut,
        'GET /rooms': () => failure(401, 'not_authenticated'),
        'GET /me/coins': () => failure(401, 'not_authenticated'),
      });
      const router = open(path);
      await vi.waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    },
  );

  it('explains what is wrong in a login form and sends nothing', async () => {
    const { calls } = fakeApi(signedOut);
    open('/login');
    fireEvent.click(await screen.findByRole('button', { name: 'Log in' }));
    expect(screen.getByText('Enter your password.')).toBeInTheDocument();
    expect(screen.getByLabelText('Phone number')).toHaveAttribute('aria-invalid', 'true');
    expect(calls.filter((call) => call.method === 'POST')).toEqual([]);
  });

  it('shows why the server refused a login', async () => {
    fakeApi({ ...signedOut, 'POST /auth/login': () => failure(401, 'invalid_credentials') });
    open('/login');
    await heading('Welcome back');
    type('Phone number', '01712345678');
    type('Password', 'wrong-password');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(
      await screen.findByText('The phone number or password is not correct.'),
    ).toBeInTheDocument();
  });

  it('logs in and opens the rooms', async () => {
    let signedIn = false;
    const user = { display_name: 'Shuvo', phone: '+8801712345678', email: null };
    const { calls } = fakeApi({
      'GET /me': () => (signedIn ? { body: user } : failure(401, 'not_authenticated')),
      'POST /auth/login': () => {
        signedIn = true;
        return { body: { user, csrf_token: 'next' } };
      },
    });
    open('/login');
    await heading('Welcome back');
    type('Phone number', ' 01712345678 ');
    type('Password', 'password-123');
    fireEvent.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await heading('Choose your room')).toBeInTheDocument();
    expect(calls.find((call) => call.path === '/auth/login')!.body).toEqual({
      phone: '01712345678',
      password: 'password-123',
    });
  });

  it('registers, verifies the code and returns to log in', async () => {
    const { calls } = fakeApi({
      ...signedOut,
      'POST /auth/register': () => ({ status: 202, body: { registration_id: 'reg-1' } }),
      'POST /auth/otp/verify': () => ({ status: 201, body: {} }),
    });
    open('/register');
    await heading('Create your account');
    type('Display name', 'Shuvo');
    type('Phone number', '01712345678');
    type('Password', 'password-123');
    fireEvent.click(screen.getByRole('button', { name: 'Send code' }));
    await heading('Enter your code');
    type('6-digit code', '123456');
    fireEvent.click(screen.getByRole('button', { name: 'Verify and create account' }));
    expect(await screen.findByText('Account created. Log in to play.')).toBeInTheDocument();
    expect(calls.find((call) => call.path === '/auth/register')!.body).toMatchObject({
      email: null,
    });
    expect(calls.find((call) => call.path === '/auth/otp/verify')!.body).toEqual({
      registration_id: 'reg-1',
      code: '123456',
    });
  });

  it('shows a join error from the server', async () => {
    fakeApi({ 'POST /rooms/room-5/join': () => failure(409, 'not_enough_questions') });
    open('/rooms/room-5');
    fireEvent.click(await screen.findByRole('button', { name: 'Join for 10 coins' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('not enough questions');
  });

  it('offers a retry when the rooms do not load', async () => {
    fakeApi({ 'GET /rooms': () => failure(503, 'service_unavailable') });
    open('/rooms');
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });

  it('switches to Bangla', async () => {
    fakeApi();
    open('/profile');
    fireEvent.click(await screen.findByRole('button', { name: 'বাংলা' }));
    expect(await screen.findByRole('heading', { name: 'ভাষা' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('bn');
  });
});
