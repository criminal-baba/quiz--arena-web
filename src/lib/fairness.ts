const prefix = 'quiz-arena-fairness:';

export function savedCode(roomId: string): string | null {
  try {
    return localStorage.getItem(prefix + roomId);
  } catch {
    return null;
  }
}

export function rememberCode(roomId: string, code: string) {
  try {
    if (!localStorage.getItem(prefix + roomId)) {
      localStorage.setItem(prefix + roomId, code);
    }
  } catch {
    void 0;
  }
}
