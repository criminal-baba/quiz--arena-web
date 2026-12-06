import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { failure, fakeApi } from '../test/fakeApi';
import { api } from '.';
import { ApiError, isFinal, newKey, setCsrfToken } from './client';

describe('API client', () => {
  beforeEach(() => setCsrfToken(null));
  afterEach(() => vi.unstubAllGlobals());

  it('sends the CSRF token and the retry key when joining', async () => {
    const { calls } = fakeApi({ 'POST /rooms/room-5/join': () => ({ body: {} }) });
    await api.joinRoom('room-5', 'key-12345678');
    const join = calls.find((call) => call.method === 'POST')!;
    expect(join.headers).toMatchObject({
      'X-CSRF-Token': 'token-1',
      'Idempotency-Key': 'key-12345678',
    });
  });

  it('fetches a new CSRF token once when the old one is refused', async () => {
    let issued = 0;
    const seen: string[] = [];
    fakeApi({
      'GET /auth/csrf': () => ({ body: { csrf_token: `token-${++issued}` } }),
      'POST /auth/logout': (call) => {
        seen.push(call.headers['X-CSRF-Token']!);
        return seen.length === 1 ? failure(403, 'csrf_failed') : { status: 204 };
      },
    });
    await api.logout();
    expect(seen).toEqual(['token-1', 'token-2']);
  });

  it('uses the token returned by signing in', async () => {
    const { calls } = fakeApi({
      'POST /auth/login': () => ({
        body: {
          user: { display_name: 'Shuvo', phone: '+880', email: null },
          csrf_token: 'after-login',
        },
      }),
      'POST /auth/logout': () => ({ status: 204 }),
    });
    await api.login('01712345678', 'password-123');
    await api.logout();
    expect(calls.at(-1)!.headers['X-CSRF-Token']).toBe('after-login');
  });

  it('treats a signed-out visitor as no player', async () => {
    fakeApi({ 'GET /me': () => failure(401, 'not_authenticated') });
    await expect(api.me()).resolves.toBeNull();
  });

  it('keeps the server error code, and reports an unreachable server', async () => {
    fakeApi({ 'GET /rooms': () => failure(429, 'rate_limited') });
    await expect(api.listRooms()).rejects.toMatchObject({ status: 429, code: 'rate_limited' });
    vi.stubGlobal('fetch', () => Promise.reject(new TypeError('offline')));
    await expect(api.listRooms()).rejects.toMatchObject({ status: 0, code: 'network' });
  });

  it('keeps the same retry key only when the outcome is unknown', () => {
    expect(isFinal(new ApiError(409, 'room_not_open'))).toBe(true);
    expect(isFinal(new ApiError(0, 'network'))).toBe(false);
    expect(isFinal(new ApiError(503, 'service_unavailable'))).toBe(false);
    expect(newKey()).toMatch(/^[0-9a-f]{32}$/);
    expect(newKey()).not.toBe(newKey());
  });
});
