import type { Storage, StoreName } from './types.ts';

/**
 * Shows what is stored and forgets every change. A second browser tab gets this one, because
 * two machines writing to the same disk would undo each other's work.
 */
export class ReadOnlyStorage implements Storage {
  readonly durable = false;
  readonly #source: Storage;

  constructor(source: Storage) {
    this.#source = source;
  }

  get<T>(store: StoreName, key: string): Promise<T | undefined> {
    return this.#source.get(store, key);
  }

  all<T>(store: StoreName): Promise<T[]> {
    return this.#source.all(store);
  }

  async write(): Promise<void> {}

  async clear(): Promise<void> {}
}
