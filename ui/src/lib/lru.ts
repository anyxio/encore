// Tiny LRU on top of Map's insertion order: get() moves its key to the end,
// set() evicts the oldest entries past `max`. Framework-agnostic; used by the
// browser-side caches of sentences and word entries (lib/flow/api.ts,
// lib/wordLookup.ts). A value of undefined is not storable — cache `null`
// for "looked up, not found".

export class LruMap<K, V> extends Map<K, V> {
  readonly max: number;

  constructor(max: number) {
    super();
    this.max = Math.max(1, max);
  }

  override get(key: K): V | undefined {
    const value = super.get(key);
    if (value !== undefined) {
      super.delete(key); // re-insert: the key just used becomes the most recent
      super.set(key, value);
    }
    return value;
  }

  override set(key: K, value: V): this {
    super.delete(key);
    super.set(key, value);
    for (const oldest of super.keys()) {
      if (super.size <= this.max) break;
      super.delete(oldest);
    }
    return this;
  }
}
