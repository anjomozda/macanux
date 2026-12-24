import type { Storage, StoreName, WriteBatch } from './types.ts';

const DATABASE = 'macanux';
const VERSION = 1;

const settled = <T>(request: IDBRequest<T>): Promise<T> =>
  new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'));
  });

const completed = (transaction: IDBTransaction): Promise<void> =>
  new Promise((resolve, reject) => {
    const fail = () => reject(transaction.error ?? new Error('IndexedDB transaction failed'));
    transaction.oncomplete = () => resolve();
    transaction.onerror = fail;
    transaction.onabort = fail;
  });

export class IndexedDbStorage implements Storage {
  readonly durable = true;
  readonly #db: IDBDatabase;

  private constructor(db: IDBDatabase) {
    this.#db = db;
    // Lets a newer version of the app in another tab upgrade the database.
    db.onversionchange = () => db.close();
  }

  static async open(factory: IDBFactory = indexedDB): Promise<IndexedDbStorage> {
    const request = factory.open(DATABASE, VERSION);
    request.onupgradeneeded = () => {
      for (const name of ['kv', 'inodes'] satisfies StoreName[]) {
        if (!request.result.objectStoreNames.contains(name)) request.result.createObjectStore(name);
      }
    };
    return new IndexedDbStorage(await settled(request));
  }

  async get<T>(store: StoreName, key: string): Promise<T | undefined> {
    return settled(this.#db.transaction(store).objectStore(store).get(key)) as Promise<
      T | undefined
    >;
  }

  async all<T>(store: StoreName): Promise<T[]> {
    return settled(this.#db.transaction(store).objectStore(store).getAll()) as Promise<T[]>;
  }

  async write(store: StoreName, batch: WriteBatch): Promise<void> {
    const transaction = this.#db.transaction(store, 'readwrite');
    const objects = transaction.objectStore(store);
    for (const key of batch.remove ?? []) objects.delete(key);
    for (const [key, value] of batch.put ?? []) objects.put(value, key);
    await completed(transaction);
  }

  async clear(store: StoreName): Promise<void> {
    const transaction = this.#db.transaction(store, 'readwrite');
    transaction.objectStore(store).clear();
    await completed(transaction);
  }
}
