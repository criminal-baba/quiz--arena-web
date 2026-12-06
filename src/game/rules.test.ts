import { describe, expect, it } from 'vitest';
import { CUSTOM_MAX_PLAYERS, CUSTOM_MIN_PLAYERS, maxWinners } from './rules';

describe('winner limit', () => {
  it.each([
    [5, 2],
    [10, 4],
    [20, 8],
    [50, 24],
    [100, 48],
  ])('keeps the public limit for %i players', (size, winners) => {
    expect(maxWinners(size)).toBe(winners);
  });

  it.each([
    [2, 1],
    [3, 1],
    [4, 1],
    [6, 2],
    [7, 2],
    [8, 3],
    [9, 3],
    [13, 5],
    [49, 19],
  ])('gives %i players at most %i winners', (size, winners) => {
    expect(maxWinners(size)).toBe(winners);
  });

  it('never allows nobody or too many winners for any custom size', () => {
    for (let size = CUSTOM_MIN_PLAYERS; size <= CUSTOM_MAX_PLAYERS; size += 1) {
      const limit = maxWinners(size);
      expect(limit).toBeGreaterThanOrEqual(1);
      expect(limit).toBeLessThanOrEqual(size >= 50 ? size * 0.48 + 0.999 : size * 0.4 + 0.999);
      expect(limit).toBeLessThan(size);
    }
  });
});
