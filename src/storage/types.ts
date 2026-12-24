/** The object stores of the Macanux database. */
export type StoreName = 'kv' | 'inodes';

export interface WriteBatch {
  put?: Iterable<readonly [key: string, value: unknown]>;
  remove?: Iterable<string>;
}

/** Where everything that survives a reload is kept. */
export interface Storage {
  /** False when the browser refused a database and data only lives until the tab closes. */
  readonly durable: boolean;
  get<T>(store: StoreName, key: string): Promise<T | undefined>;
  all<T>(store: StoreName): Promise<T[]>;
  write(store: StoreName, batch: WriteBatch): Promise<void>;
  clear(store: StoreName): Promise<void>;
}
