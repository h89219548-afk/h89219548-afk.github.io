import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { GeoRepository } from '../src/geography';
import { loadCountries, loadDivisions, searchCountries } from '../src/geography/countryData';

const fetcher = async (url: string) => ({ ok: true, status: 200, json: async () => JSON.parse(readFileSync(`public${url}`, 'utf8')) });

test('real data passes repository validation, search and hierarchy', async () => {
  const repo = new GeoRepository();
  await loadCountries(repo, fetcher);
  await loadCountries(repo, fetcher);
  for (const file of readdirSync('public/data/divisions')) await loadDivisions(repo, file.slice(0, 2), fetcher);
  expect(searchCountries(repo, 'iq')[0]?.id).toBe('country:IRQ');
  expect(searchCountries(repo, 'ira').some((c) => c.id === 'country:IRQ')).toBe(true);
  expect(repo.view('division').byParent('country:IRQ').length > 0).toBe(true);
});

test('a missing division file means zero divisions', async () => {
  const repo = new GeoRepository();
  await loadDivisions(repo, 'AQ', async () => ({ ok: false, status: 404, json: async () => null }));
  expect(repo.size).toBe(0);
});
