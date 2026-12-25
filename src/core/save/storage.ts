export interface SaveStorage {
  get(key: string): Promise<string | undefined>;
  put(key: string, value: string): Promise<void>;
  delete(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

export class MemoryStorage implements SaveStorage {
  readonly data = new Map<string, string>();
  async get(key: string) { return this.data.get(key); }
  async put(key: string, value: string) { this.data.set(key, value); }
  async delete(key: string) { this.data.delete(key); }
  async keys() { return [...this.data.keys()]; }
}

/** Each write is one transaction: it commits completely or not at all. */
export class IndexedDbStorage implements SaveStorage {
  private db?: Promise<IDBDatabase>;

  private open() {
    this.db ??= new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open('world-dominion', 1);
      request.onupgradeneeded = () => request.result.createObjectStore('saves');
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    }).catch((error) => { this.db = undefined; throw error; });
    return this.db;
  }

  private async run<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest): Promise<T> {
    const db = await this.open();
    return new Promise<T>((resolve, reject) => {
      const tx = db.transaction('saves', mode);
      const request = action(tx.objectStore('saves'));
      tx.oncomplete = () => resolve(request.result as T);
      tx.onabort = tx.onerror = () => reject(tx.error ?? new Error('Storage failed'));
    });
  }

  get(key: string) { return this.run<string | undefined>('readonly', (s) => s.get(key)); }
  async put(key: string, value: string) { await this.run('readwrite', (s) => s.put(value, key)); }
  async delete(key: string) { await this.run('readwrite', (s) => s.delete(key)); }
  keys() { return this.run<string[]>('readonly', (s) => s.getAllKeys()); }
}
