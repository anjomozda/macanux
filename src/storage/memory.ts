import type { Storage, StoreName, WriteBatch } from './types.ts';

/** Storage without a database: tests, and browsers that deny IndexedDB. */
export class MemoryStorage implements Storage {
  readonly problem = 'This browser does not let me save anything.';
  readonly #stores: Record<StoreName, Map<string, unknown>> = {
    kv: new Map(),
    inodes: new Map(),
  };

  async get<T>(store: StoreName, key: string): Promise<T | undefined> {
    return structuredClone(this.#stores[store].get(key)) as T | undefined;
  }

  async all<T>(store: StoreName): Promise<T[]> {
    return [...this.#stores[store].values()].map((value) => structuredClone(value) as T);
  }

  async write(store: StoreName, batch: WriteBatch): Promise<void> {
    for (const key of batch.remove ?? []) this.#stores[store].delete(key);
    for (const [key, value] of batch.put ?? [])
      this.#stores[store].set(key, structuredClone(value));
  }

  async clear(store: StoreName): Promise<void> {
    this.#stores[store].clear();
  }
}
