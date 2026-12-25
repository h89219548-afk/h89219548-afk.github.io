import type { DatasetRegistry } from './registry';
import { GeoValidationError, type GeoRepository } from './repository';

/** Lazy async loading with request de-duplication and least-recently-used eviction. */
export class GeoDataLoader {
  /** Insertion order is usage order (oldest first). */
  private readonly cache = new Map<string, string[]>();
  private readonly inFlight = new Map<string, Promise<void>>();
  /** Datasets required by a load in progress; they must not be evicted. */
  private readonly pinned = new Map<string, number>();

  constructor(
    private readonly registry: DatasetRegistry,
    private readonly repository: GeoRepository,
    private readonly maxDatasets = 8,
    private readonly now: () => string = () => new Date().toISOString(),
  ) {}

  async load(id: string): Promise<void> {
    this.assertAcyclic(id);
    const cached = this.cache.get(id);
    if (cached) {
      this.cache.delete(id);
      this.cache.set(id, cached);
      return;
    }
    let pending = this.inFlight.get(id);
    if (!pending) {
      pending = this.run(id).finally(() => this.inFlight.delete(id));
      this.inFlight.set(id, pending);
    }
    return pending;
  }

  isCached(id: string): boolean { return this.cache.has(id); }

  private async run(id: string): Promise<void> {
    const { fetch, adapter, requires = [], source, version } = this.registry.get(id);
    requires.forEach((dep) => this.pin(dep, 1));
    try {
      this.registry.setState(id, { loading: 'loading', error: undefined });
      if (!fetch) throw new Error(`Dataset not available: ${id}`);
      for (const dep of requires) await this.load(dep);
      const raw = await fetch();
      const importedAt = this.now();
      const entities = adapter.normalize(raw, {
        source: source.name, sourceVersion: version, license: source.license, importedAt,
      });
      this.repository.addAll(entities);
      this.cache.set(id, entities.map((e) => e.id));
      this.registry.setState(id, { loading: 'loaded', validation: 'valid', importedAt });
      this.evict(id);
    } catch (error) {
      this.registry.setState(id, {
        loading: 'error',
        ...(error instanceof GeoValidationError && { validation: 'invalid' }),
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    } finally {
      requires.forEach((dep) => this.pin(dep, -1));
    }
  }

  /** Checked up front so that concurrent loads cannot wait on each other forever. */
  private assertAcyclic(id: string, path: readonly string[] = []): void {
    if (path.includes(id)) throw new Error(`Circular dataset dependency: ${id}`);
    let requires: readonly string[];
    try {
      requires = this.registry.get(id).requires ?? [];
    } catch (error) {
      if (path.length) return; // reported by the load of the parent dataset
      throw error;
    }
    requires.forEach((dep) => this.assertAcyclic(dep, [...path, id]));
  }

  private pin(id: string, delta: number): void {
    this.pinned.set(id, (this.pinned.get(id) ?? 0) + delta);
  }

  /** May stay above the limit when everything left is still needed. */
  private evict(keep: string): void {
    while (this.cache.size > this.maxDatasets) {
      const victim = [...this.cache.keys()].find(
        (id) => id !== keep && !this.pinned.get(id) &&
          ![...this.cache.keys()].some((other) => this.registry.get(other).requires?.includes(id)),
      );
      if (!victim) return;
      this.repository.remove(this.cache.get(victim)!);
      this.cache.delete(victim);
      this.registry.setState(victim, { loading: 'idle' });
    }
  }
}
