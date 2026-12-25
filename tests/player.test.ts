import { expect, test } from 'vitest';
import { ActiveCountryManager, CountrySelectionManager } from '../src/core/player/CountryControl';
import { Engine } from '../src/core/engine/Engine';
import { GeoRepository } from '../src/geography';

const setup = () => {
  const repo = new GeoRepository();
  repo.addAll(['AAA', 'BBB'].map((k) => ({ id: `country:${k}`, type: 'country' as const, names: { en: k } })));
  const engine = new Engine({ logSink: () => {} });
  return { repo, engine, active: new ActiveCountryManager(repo, engine.state, engine.events) };
};

test('inspection does not change control; switching emits events', () => {
  const { repo, engine, active } = setup();
  const seen: string[] = [];
  engine.events.on('player:country-selected', (e) => seen.push(e.countryId));
  engine.events.on('player:country-changed', (e) => seen.push(e.countryId));
  new CountrySelectionManager(repo).select('country:AAA');
  expect(active.countryId).toBe(null);
  active.take('country:AAA');
  active.take('country:BBB');
  expect(seen).toEqual(['country:AAA', 'country:BBB']);
  expect(() => active.take('country:ZZZ')).toThrow();
  expect(active.countryId).toBe('country:BBB');
});

test('save round-trip and invalid restore', () => {
  const { active } = setup();
  active.take('country:AAA');
  const saved = active.serialize();
  active.clear();
  active.restore(saved);
  expect(active.countryId).toBe('country:AAA');
  expect(() => active.restore(saved.replace('country:AAA', 'country:ZZZ'))).toThrow();
  expect(active.countryId).toBe('country:AAA');
});
