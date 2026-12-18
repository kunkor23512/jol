// IndexedDB орамы. IndexedDB — браузердің ішіндегі шағын дерек базасы, тек осы телефонда сақталады.
// Әр қосымшаның өз базасы бар (kun-db, qor-db). "meta" қоймасы баптау, PIN, схема нұсқасын сақтайды.

export function uid() {
  // Кездейсоқ бірегей идентификатор
  if (crypto.randomUUID) return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}

const req2p = (r) => new Promise((res, rej) => {
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});

/**
 * Базаны ашу.
 * @param {string} name базаның аты
 * @param {number} version схема нұсқасы (өзгерсе, migrate шақырылады)
 * @param {(db: IDBDatabase, oldVersion: number) => void} migrate қоймаларды жасау/жаңарту
 */
export async function openDB(name, version, migrate) {
  if (!('indexedDB' in globalThis)) throw new Error('Бұл браузерде IndexedDB жоқ — деректерді сақтау мүмкін емес.');
  const r = indexedDB.open(name, version);
  r.onupgradeneeded = (e) => {
    const db = r.result;
    if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'key' });
    migrate(db, e.oldVersion);
  };
  r.onblocked = () => console.warn('База басқа бетте ашық тұр');
  const db = await req2p(r);
  return new DB(db, version);
}

export class DB {
  constructor(idb, version) {
    this.idb = idb;
    this.version = version;
  }
  _store(name, mode = 'readonly') {
    return this.idb.transaction(name, mode).objectStore(name);
  }
  get(store, key) { return req2p(this._store(store).get(key)); }
  all(store) { return req2p(this._store(store).getAll()); }
  async put(store, value) { await req2p(this._store(store, 'readwrite').put(value)); return value; }
  del(store, key) { return req2p(this._store(store, 'readwrite').delete(key)); }
  clear(store) { return req2p(this._store(store, 'readwrite').clear()); }
  storeNames() { return Array.from(this.idb.objectStoreNames); }

  // Бірнеше жазбаны бір транзакцияда сақтау
  putMany(store, values) {
    return new Promise((res, rej) => {
      const tx = this.idb.transaction(store, 'readwrite');
      const s = tx.objectStore(store);
      values.forEach((v) => s.put(v));
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error);
    });
  }

  // meta қоймасындағы мән
  async getMeta(key, fallback = null) {
    const r = await this.get('meta', key);
    return r ? r.value : fallback;
  }
  setMeta(key, value) { return this.put('meta', { key, value }); }
}

// Браузерден деректерді "тұрақты" сақтауды сұрау (орын тарылса, өшірмеуі үшін)
export async function requestPersist() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      if (await navigator.storage.persisted()) return true;
      return await navigator.storage.persist();
    }
  } catch (_) { /* қолдамаса, жай өтеміз */ }
  return false;
}
