const INVITE_PATTERN = /^[A-HJKMNP-Z2-9]{8}$/;
const RETURN_PATTERN = /^\/join\/[A-HJKMNP-Z2-9]{8}$/;
const RETURN_KEY = 'quiz-arena-return';

export function normalizeInvite(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

export function isInviteCode(value: string) {
  return INVITE_PATTERN.test(value);
}

export function formatInvite(code: string) {
  return `${code.slice(0, 4)}-${code.slice(4)}`;
}

export function inviteLink(code: string) {
  return `${window.location.origin}/join/${code}`;
}

export function rememberReturn(path: string) {
  if (!RETURN_PATTERN.test(path)) {
    return;
  }
  try {
    sessionStorage.setItem(RETURN_KEY, path);
  } catch {
    void 0;
  }
}

export function savedReturn(): string | null {
  try {
    const path = sessionStorage.getItem(RETURN_KEY);
    return path && RETURN_PATTERN.test(path) ? path : null;
  } catch {
    return null;
  }
}

export function clearReturn() {
  try {
    sessionStorage.removeItem(RETURN_KEY);
  } catch {
    void 0;
  }
}
