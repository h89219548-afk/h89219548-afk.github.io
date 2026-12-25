import { expect, test } from 'vitest';
import { TerritorySystem } from '../src/systems/territory/TerritorySystem';

test('annex, release and save round trip', () => {
  const t = new TerritorySystem();
  expect(t.annex('b', 'a')).toBe(true);
  expect(t.annex('a', 'b')).toBe(false);
  expect(t.annex('a', 'c')).toBe(true);
  expect(t.ownerOf('b')).toBe('c');
  const copy = new TerritorySystem();
  copy.loadState(JSON.parse(JSON.stringify(t.saveState())));
  expect(copy.ownerOf('a')).toBe('c');
  expect(copy.release('a')).toBe(true);
  expect(copy.ownerOf('a')).toBe('a');
  expect(() => copy.loadState({ version: 2 })).toThrow();
});
