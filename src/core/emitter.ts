export type Listener<T> = (payload: T) => void;

/** A small typed event emitter. A listener that throws never stops the others. */
export class Emitter<Events extends object> {
  readonly #listeners = new Map<keyof Events, Set<Listener<never>>>();
  readonly #any = new Set<(type: keyof Events, payload: unknown) => void>();

  on<K extends keyof Events>(type: K, listener: Listener<Events[K]>): () => void {
    let set = this.#listeners.get(type);
    if (!set) this.#listeners.set(type, (set = new Set()));
    set.add(listener);
    return () => set.delete(listener);
  }

  onAny(listener: (type: keyof Events, payload: unknown) => void): () => void {
    this.#any.add(listener);
    return () => this.#any.delete(listener);
  }

  emit<K extends keyof Events>(type: K, payload: Events[K]): void {
    for (const listener of [...(this.#listeners.get(type) ?? [])]) {
      this.#guard(() => (listener as Listener<Events[K]>)(payload));
    }
    for (const listener of [...this.#any]) this.#guard(() => listener(type, payload));
  }

  #guard(run: () => void): void {
    try {
      run();
    } catch (error) {
      console.error('[macanux] event listener failed', error);
    }
  }
}
