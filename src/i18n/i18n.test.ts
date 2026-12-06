import { describe, expect, it } from 'vitest';
import bn from './bn.json';
import en from './en.json';

function entries(value: object, prefix = ''): [string, string][] {
  return Object.entries(value).flatMap(([key, child]) =>
    typeof child === 'string'
      ? [[`${prefix}${key}`, child] as [string, string]]
      : entries(child as object, `${prefix}${key}.`),
  );
}

const placeholders = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort();

describe('translations', () => {
  const english = new Map(entries(en));
  const bangla = new Map(entries(bn));

  it('have the same keys in both languages', () => {
    expect([...bangla.keys()].sort()).toEqual([...english.keys()].sort());
  });

  it('use the same placeholders in both languages', () => {
    for (const [key, text] of english) {
      expect(placeholders(bangla.get(key) ?? ''), key).toEqual(placeholders(text));
    }
  });
});
