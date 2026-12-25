export const SAVE_SCHEMA = 2;
export const POLITICS_VERSION = 2;
type Raw = Record<string, unknown>;

/** Each step upgrades exactly one version and never edits its input. */
export const politicsMigrations: Record<number, (old: Raw) => Raw> = {
  // 1 → 2: regional governments gained their own budget account.
  1: old => {
    const states = structuredClone(old.states ?? {}) as Record<string, { regions?: Array<{ government?: Raw }> }>;
    for (const s of Object.values(states)) for (const r of s?.regions ?? []) if (r.government) r.government.budget ??= { localRate: 0.02, spendingRate: 1, revenue: 0, transfer: 0, spending: 0, balance: 0, debt: 0 };
    return { ...old, version: 2, states };
  },
};

export function migrate(raw: Raw, key: 'schema' | 'version', target: number, steps: Record<number, (old: Raw) => Raw>): Raw {
  let data = raw;
  while (typeof data[key] === 'number' && (data[key] as number) < target) {
    const step = steps[data[key] as number];
    if (!step) break;
    const next = step(data);
    if (!((next[key] as number) > (data[key] as number))) throw new Error('Migration did not advance');
    data = next;
  }
  return data;
}

export const saveMigrations: Record<number, (old: Raw) => Raw> = {
  // 1 → 2: versioned system payloads.
  1: old => {
    const systems = { ...(old.systems as Raw | undefined) };
    if (systems.politics) systems.politics = migrate(systems.politics as Raw, 'version', POLITICS_VERSION, politicsMigrations);
    return { ...old, schema: 2, systems: old.systems ? systems : old.systems };
  },
};
