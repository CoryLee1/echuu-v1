import { clear, createStore, del, entries, get, keys, set, type UseStore } from 'idb-keyval';

export type IDBStoreName = 'stickers' | 'fonts' | 'projects' | 'thumbnails';

const STORE_REGISTRY: Record<IDBStoreName, UseStore> = {
  stickers: createStore('oshi-stage', 'stickers'),
  fonts: createStore('oshi-stage', 'fonts'),
  projects: createStore('oshi-stage', 'projects'),
  thumbnails: createStore('oshi-stage', 'thumbnails'),
};

export function idbGet<T>(store: IDBStoreName, key: string): Promise<T | undefined> {
  return get(key, STORE_REGISTRY[store]);
}

export function idbSet<T>(store: IDBStoreName, key: string, value: T): Promise<void> {
  return set(key, value, STORE_REGISTRY[store]);
}

export function idbDelete(store: IDBStoreName, key: string): Promise<void> {
  return del(key, STORE_REGISTRY[store]);
}

export function idbKeys(store: IDBStoreName): Promise<string[]> {
  return keys(STORE_REGISTRY[store]).then((list) => list.map(String));
}

export async function idbAll<T>(store: IDBStoreName): Promise<Array<{ key: string; value: T }>> {
  const list = await entries<string, T>(STORE_REGISTRY[store]);
  return list.map(([key, value]) => ({ key: String(key), value }));
}

export function idbClear(store: IDBStoreName): Promise<void> {
  return clear(STORE_REGISTRY[store]);
}

export async function sha256Hex(buffer: ArrayBuffer): Promise<string> {
  if (typeof crypto === 'undefined' || !crypto.subtle) {
    let hash = 5381;
    const bytes = new Uint8Array(buffer);
    for (let i = 0; i < bytes.length; i += 1) hash = (hash * 33) ^ bytes[i];
    return (hash >>> 0).toString(16);
  }
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}
