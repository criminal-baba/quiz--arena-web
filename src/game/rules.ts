export const QUESTION_COUNT = 15;
export const QUESTION_MS = 5000;
export const ENTRY_FEE = 10;
export const CUSTOM_MIN_PLAYERS = 2;
export const CUSTOM_MAX_PLAYERS = 100;

export function maxWinners(size: number) {
  return Math.max(1, Math.floor((size * (size >= 50 ? 48 : 40)) / 100));
}
