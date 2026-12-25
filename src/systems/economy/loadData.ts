import { economy } from './EconomySystem';

export const DATASETS = ['currencies', 'energy', 'reserves', 'resource-scenarios', 'demographics'];

async function read(name: string) {
  const res = await fetch(`${import.meta.env.BASE_URL}data/${name}.json`);
  if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
  return res.json();
}

/** Starts every country from the bundled baselines. Returns the optional files that could not be loaded. */
export async function startFromData(): Promise<string[]> {
  economy.initializeReal(await read('baselines'));
  const missing: string[] = [];
  for (const name of DATASETS) {
    try { economy.importData(await read(name)); } catch { missing.push(name); }
  }
  return missing;
}
