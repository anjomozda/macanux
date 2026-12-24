import { IndexedDbStorage } from './indexeddb.ts';
import { MemoryStorage } from './memory.ts';
import type { Storage } from './types.ts';

export type { Storage, StoreName, WriteBatch } from './types.ts';
export { IndexedDbStorage, MemoryStorage };

/** Opens the database, or falls back to memory when the browser does not allow one. */
export async function openStorage(): Promise<Storage> {
  try {
    return await IndexedDbStorage.open();
  } catch (error) {
    console.warn('[macanux] no database available, nothing will be saved', error);
    return new MemoryStorage();
  }
}
