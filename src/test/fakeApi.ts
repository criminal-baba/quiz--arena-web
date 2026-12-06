import { vi } from 'vitest';

export interface Call {
  method: string;
  path: string;
  headers: Record<string, string>;
  body: unknown;
}

type Reply = { status?: number; body?: unknown };
type Route = (call: Call) => Reply;

const failure = (status: number, code: string): Reply => ({
  status,
  body: { error: { code, message: code } },
});

const rooms = [5, 10].map((size) => ({
  id: `room-${size}`,
  size,
  status: 'open',
  entry_fee: 10,
  seats_taken: 3,
  winner_places: size === 5 ? 2 : 4,
  expires_at: null,
  has_bots: false,
  joined: false,
}));

const user = { display_name: 'Shuvo', phone: '+8801712345678', email: null };

const defaults: Record<string, Route> = {
  'GET /me': () => ({ body: user }),
  'GET /auth/csrf': () => ({ body: { csrf_token: 'token-1' } }),
  'GET /rooms': () => ({ body: rooms }),
  'GET /me/coins': () => ({
    body: {
      balance: 100,
      entries: [
        {
          sequence: 1,
          amount: 100,
          kind: 'signup_grant',
          room_size: null,
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
      next_before: null,
    },
  }),
  'GET /me/history': () => ({ body: { items: [] } }),
  'GET /notices': () => ({
    body: { maintenance: { on: false, message_en: null, message_bn: null }, announcements: [] },
  }),
};

export const signedOut: Record<string, Route> = {
  'GET /me': () => failure(401, 'not_authenticated'),
};

export function fakeApi(overrides: Record<string, Route> = {}) {
  const routes = { ...defaults, ...overrides };
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (input: string, init: RequestInit = {}) => {
    const call: Call = {
      method: init.method ?? 'GET',
      path: new URL(input).pathname,
      headers: (init.headers ?? {}) as Record<string, string>,
      body: init.body ? JSON.parse(String(init.body)) : undefined,
    };
    calls.push(call);
    const route = routes[`${call.method} ${call.path}`];
    const { status = 200, body } = route ? route(call) : failure(404, 'not_found');
    return new Response(status === 204 ? null : JSON.stringify(body), { status });
  });
  return { calls, failure };
}

export { failure };
