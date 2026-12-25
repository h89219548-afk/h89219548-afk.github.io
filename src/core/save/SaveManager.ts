import type { Engine } from '../engine/Engine';
import type { ActiveCountryManager } from '../player/CountryControl';
import type { ClockSnapshot } from '../time/GameClock';
import { isValidDate } from '../time/calendar';
import type { SaveStorage } from './storage';
import { migrate, SAVE_SCHEMA, saveMigrations } from './migrations';

export const SCHEMA = SAVE_SCHEMA;

export interface SaveData {
  schema: number; id: string; name: string; gameVersion: string; createdAt: string; modifiedAt: string;
  clock: ClockSnapshot; player: string; selectedCountryId: string | null; systems: Record<string, unknown>;
}
export type SaveInfo = { id: string; data?: SaveData; error?: string };
export type Migrations = Record<number, (old: Record<string, unknown>) => Record<string, unknown>>;

export class SaveManager {
  private queue: Promise<unknown> = Promise.resolve();
  /** Supplies the inspected country at save time. */
  getSelected: () => string | null = () => null;

  constructor(
    private readonly storage: SaveStorage, private readonly engine: Engine, private readonly active: ActiveCountryManager,
    private readonly gameVersion: string, private readonly migrations: Migrations = {},
  ) {}

  /** Rejects corrupted or unknown data; never returns a partly valid save. */
  parse(text: string | undefined): SaveData {
    if (!text) throw new Error('Save not found');
    let raw = JSON.parse(text) as Record<string, unknown>;
    raw = migrate(raw, 'schema', SCHEMA, { ...saveMigrations, ...this.migrations });
    if (raw.schema !== SCHEMA) throw new Error(`Incompatible save version: ${raw.schema}`);
    const s = raw as unknown as SaveData;
    if (![s.id, s.name, s.player, s.createdAt, s.modifiedAt].every((v) => typeof v === 'string') || !isValidDate(s.clock?.date) ||
      !Number.isInteger(s.clock.day) || s.clock.day < 0 || !s.systems) throw new Error('Corrupted save');
    return s;
  }

  /** Writes are serialised, and the previous valid copy is kept as a backup. */
  private write<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task);
    this.queue = result.catch(() => {});
    return result;
  }

  private async put(data: SaveData, previous?: string) {
    if (previous) await this.storage.put(`bak:${data.id}`, previous);
    await this.storage.put(data.id, JSON.stringify(data));
  }

  save(name: string, id = `save-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, selectedCountryId: string | null = this.getSelected()) {
    return this.write(async () => {
      const previous = await this.storage.get(id);
      let old: SaveData | undefined;
      try { old = this.parse(previous); } catch { old = undefined; }
      const now = new Date().toISOString();
      const data: SaveData = {
        schema: SCHEMA, id, name: name.trim() || 'حفظ', gameVersion: this.gameVersion, createdAt: old?.createdAt ?? now, modifiedAt: now,
        clock: { ...this.engine.state.getState().clock }, player: this.active.serialize(), selectedCountryId,
        systems: this.engine.systems.saveStates(),
      };
      await this.put(data, old && previous);
      this.engine.events.emit('game:saved', { id });
      return data;
    });
  }

  /** All or nothing: on failure the running game is put back as it was. */
  async load(id: string): Promise<{ data: SaveData; recovered: boolean }> {
    await this.queue;
    let data: SaveData;
    let recovered = false;
    try {
      data = this.parse(await this.storage.get(id));
    } catch (error) {
      const backup = await this.storage.get(`bak:${id}`);
      if (!backup) throw error;
      data = this.parse(backup);
      recovered = true;
    }
    const before = { clock: { ...this.engine.state.getState().clock }, player: this.active.serialize(), systems: this.engine.systems.saveStates() };
    try {
      this.active.restore(data.player);
      this.engine.systems.loadStates(data.systems);
      this.engine.restoreClock(data.clock);
    } catch (error) {
      this.active.restore(before.player);
      this.engine.systems.loadStates(before.systems);
      this.engine.restoreClock(before.clock);
      throw error;
    }
    this.engine.events.emit('game:loaded', { id });
    return { data, recovered };
  }

  async list(): Promise<SaveInfo[]> {
    const ids = (await this.storage.keys()).filter((k) => !k.startsWith('bak:'));
    return Promise.all(ids.map(async (id) => {
      try { return { id, data: this.parse(await this.storage.get(id)) }; }
      catch (error) { return { id, error: String(error) }; }
    }));
  }

  rename(id: string, name: string) {
    return this.write(async () => {
      const previous = await this.storage.get(id);
      const data = this.parse(previous);
      await this.put({ ...data, name: name.trim() || data.name, modifiedAt: new Date().toISOString() }, previous);
    });
  }

  delete(id: string) {
    return this.write(async () => { await this.storage.delete(id); await this.storage.delete(`bak:${id}`); });
  }

  async autosave(): Promise<boolean> {
    try {
      await this.save('حفظ تلقائي', 'autosave');
      this.engine.events.emit('game:autosaved', {});
      return true;
    } catch (error) {
      this.engine.events.emit('game:autosave-failed', { message: String(error) });
      return false;
    }
  }
}
