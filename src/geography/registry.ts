import type { SourceAdapter } from './adapters/types';

export interface DatasetDescriptor {
  id: string;
  version?: string;
  source: { name: string; license?: string; url?: string };
  /** Zoom detail level, 0 = coarsest. */
  detail: number;
  /** "world", a country id, or another partition key. */
  partition: string;
  /** Datasets that must be loaded first. */
  requires?: readonly string[];
  adapter: SourceAdapter;
  /** Omit when the data is not available yet. */
  fetch?: () => Promise<unknown>;
}

export interface DatasetState {
  available: boolean;
  loading: 'idle' | 'loading' | 'loaded' | 'error';
  validation: 'unvalidated' | 'valid' | 'invalid';
  importedAt?: string;
  error?: string;
}

export class DatasetRegistry {
  private readonly items = new Map<string, { descriptor: DatasetDescriptor; state: DatasetState }>();
  private readonly listeners = new Set<(id: string, state: DatasetState) => void>();

  register(descriptor: DatasetDescriptor): void {
    const { id, source, detail } = descriptor;
    if (!id.trim() || !source.name.trim() || !Number.isInteger(detail) || detail < 0) throw new Error(`Invalid dataset: ${id}`);
    if (this.items.has(id)) throw new Error(`Dataset already registered: ${id}`);
    this.items.set(id, { descriptor, state: { available: !!descriptor.fetch, loading: 'idle', validation: 'unvalidated' } });
  }

  get(id: string): DatasetDescriptor { return this.item(id).descriptor; }
  stateOf(id: string): Readonly<DatasetState> { return this.item(id).state; }

  find(filter: { partition?: string; maxDetail?: number } = {}): DatasetDescriptor[] {
    return [...this.items.values()]
      .map((i) => i.descriptor)
      .filter((d) => (filter.partition === undefined || d.partition === filter.partition) && d.detail <= (filter.maxDetail ?? Infinity));
  }

  setState(id: string, patch: Partial<DatasetState>): void {
    const item = this.item(id);
    item.state = { ...item.state, ...patch };
    this.listeners.forEach((listener) => listener(id, item.state));
  }

  subscribe(listener: (id: string, state: DatasetState) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  private item(id: string) {
    const item = this.items.get(id);
    if (!item) throw new Error(`Unknown dataset: ${id}`);
    return item;
  }
}
