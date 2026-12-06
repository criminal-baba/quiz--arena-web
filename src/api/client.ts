export const API_URL = String(import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(
  /\/$/,
  '',
);

const TIMEOUT_MS = 15000;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public retryAfter: number | null = null,
  ) {
    super(code);
  }
}

let csrfToken: string | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

async function send(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${API_URL}${path}`, {
      ...init,
      credentials: 'include',
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch {
    throw new ApiError(0, 'network');
  }
}

async function toError(response: Response) {
  const retryAfter = Number(response.headers.get('Retry-After')) || null;
  try {
    const body = (await response.json()) as { error?: { code?: string } };
    return new ApiError(response.status, body.error?.code ?? 'generic', retryAfter);
  } catch {
    return new ApiError(response.status, 'generic', retryAfter);
  }
}

async function read<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw await toError(response);
  }
  return (response.status === 204 ? undefined : await response.json()) as T;
}

export async function get<T>(path: string): Promise<T> {
  return read<T>(await send(path, {}));
}

async function loadCsrfToken() {
  const { csrf_token } = await get<{ csrf_token: string }>('/auth/csrf');
  csrfToken = csrf_token;
  return csrf_token;
}

export async function post<T>(path: string, body?: object, key?: string): Promise<T> {
  const attempt = async () => {
    const headers: Record<string, string> = {
      'X-CSRF-Token': csrfToken ?? (await loadCsrfToken()),
    };
    if (body) {
      headers['Content-Type'] = 'application/json';
    }
    if (key) {
      headers['Idempotency-Key'] = key;
    }
    return read<T>(
      await send(path, { method: 'POST', headers, body: body ? JSON.stringify(body) : undefined }),
    );
  };
  try {
    return await attempt();
  } catch (error) {
    if (error instanceof ApiError && error.code === 'csrf_failed') {
      csrfToken = null;
      return attempt();
    }
    throw error;
  }
}

export function newKey() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');
}

export function isFinal(error: unknown) {
  return error instanceof ApiError && error.status >= 400 && error.status < 500;
}
