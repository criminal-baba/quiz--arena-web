import { beforeEach, describe, expect, it } from 'vitest';
import {
  clearReturn,
  formatInvite,
  inviteLink,
  isInviteCode,
  normalizeInvite,
  rememberReturn,
  savedReturn,
} from './invite';

describe('invite codes', () => {
  it('cleans what a person types', () => {
    expect(normalizeInvite(' abcd-ef23 ')).toBe('ABCDEF23');
    expect(formatInvite('ABCDEF23')).toBe('ABCD-EF23');
  });

  it('accepts only 8 characters without lookalikes', () => {
    expect(isInviteCode('ABCDEF23')).toBe(true);
    expect(isInviteCode('UVWXYZ89')).toBe(true);
    for (const bad of ['ABCDEFG', 'ABCDEFG23', 'abcdef23', 'ABCDEF20', 'ABCDEF21']) {
      expect(isInviteCode(bad)).toBe(false);
    }
    for (const lookalike of ['I', 'L', 'O']) {
      expect(isInviteCode(`ABCDEF2${lookalike}`)).toBe(false);
    }
  });

  it('builds a link to the join page', () => {
    expect(inviteLink('ABCDEF23')).toBe(`${window.location.origin}/join/ABCDEF23`);
  });
});

describe('return to an invite after logging in', () => {
  beforeEach(() => sessionStorage.clear());

  it('remembers an invite page and then forgets it', () => {
    rememberReturn('/join/ABCDEF23');
    expect(savedReturn()).toBe('/join/ABCDEF23');
    clearReturn();
    expect(savedReturn()).toBeNull();
  });

  it.each(['/coins', '/profile', '//evil.test', 'https://evil.test/join/ABCDEF23', '/join/abc'])(
    'does not remember %s',
    (path) => {
      rememberReturn(path);
      expect(savedReturn()).toBeNull();
    },
  );

  it('ignores a tampered saved value', () => {
    sessionStorage.setItem('quiz-arena-return', 'https://evil.test/');
    expect(savedReturn()).toBeNull();
  });
});
