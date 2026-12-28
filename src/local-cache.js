const CACHE_DB_NAME = 'brian_finance_local_cache_v1';
const CACHE_DB_VERSION = 1;
const SNAPSHOT_STORE = 'snapshots';
const LAST_USER_KEY = 'finance_last_user_v1';

let dbPromise = null;

function openCacheDb() {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  if (dbPromise) return dbPromise;

  dbPromise = new Promise(resolve => {
    try {
      const req = indexedDB.open(CACHE_DB_NAME, CACHE_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(SNAPSHOT_STORE)) {
          db.createObjectStore(SNAPSHOT_STORE, { keyPath: 'uid' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        console.warn('Local cache IndexedDB open failed:', req.error);
        resolve(null);
      };
    } catch (err) {
      console.warn('Local cache IndexedDB unavailable:', err);
      resolve(null);
    }
  });

  return dbPromise;
}

export function getLastCachedUser() {
  try {
    const raw = localStorage.getItem(LAST_USER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.uid === 'string' && parsed.uid.trim()) {
      return {
        uid: parsed.uid.trim(),
        displayName: typeof parsed.displayName === 'string' ? parsed.displayName : '',
        email: typeof parsed.email === 'string' ? parsed.email : '',
        photoURL: typeof parsed.photoURL === 'string' ? parsed.photoURL : ''
      };
    }
  } catch {}
  return null;
}

export function saveLastCachedUser(user) {
  try {
    if (!user || !user.uid) {
      localStorage.removeItem(LAST_USER_KEY);
      return;
    }
    localStorage.setItem(
      LAST_USER_KEY,
      JSON.stringify({
        uid: String(user.uid),
        displayName: String(user.displayName || ''),
        email: String(user.email || ''),
        photoURL: String(user.photoURL || '')
      })
    );
  } catch {}
}

export async function loadLocalSnapshot(uid) {
  if (!uid) return null;
  const db = await openCacheDb();
  if (!db) return null;

  return new Promise(resolve => {
    try {
      const tx = db.transaction(SNAPSHOT_STORE, 'readonly');
      const store = tx.objectStore(SNAPSHOT_STORE);
      const req = store.get(uid);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveLocalSnapshot(uid, snapshot) {
  if (!uid || !snapshot) return false;
  const db = await openCacheDb();
  if (!db) return false;

  const record = {
    uid,
    displayName: String(snapshot.displayName || ''),
    hasSetDisplayName: Boolean(snapshot.hasSetDisplayName),
    brandIcon: String(snapshot.brandIcon || ''),
    budget: typeof snapshot.budget === 'number' && !isNaN(snapshot.budget) ? snapshot.budget : 10000,
    customCategories: Array.isArray(snapshot.customCategories) ? snapshot.customCategories : [],
    hiddenCategories: Array.isArray(snapshot.hiddenCategories) ? snapshot.hiddenCategories : [],
    categoryIcons: snapshot.categoryIcons && typeof snapshot.categoryIcons === 'object' ? snapshot.categoryIcons : {},
    transactions: Array.isArray(snapshot.transactions) ? snapshot.transactions : [],
    recurring: Array.isArray(snapshot.recurring) ? snapshot.recurring : [],
    lastSyncedAt: snapshot.lastSyncedAt || null,
    pendingLocalChanges: Boolean(snapshot.pendingLocalChanges),
    savedAt: new Date().toISOString()
  };

  return new Promise(resolve => {
    try {
      const tx = db.transaction(SNAPSHOT_STORE, 'readwrite');
      tx.objectStore(SNAPSHOT_STORE).put(record);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function clearLocalSnapshot(uid) {
  if (!uid) return false;
  const db = await openCacheDb();
  if (!db) return false;

  return new Promise(resolve => {
    try {
      const tx = db.transaction(SNAPSHOT_STORE, 'readwrite');
      tx.objectStore(SNAPSHOT_STORE).delete(uid);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}
