import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged
} from 'firebase/auth';
import {
  initializeFirestore,
  getFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  CACHE_SIZE_UNLIMITED,
  enableNetwork,
  disableNetwork,
  waitForPendingWrites,
  doc,
  collection,
  query,
  where,
  getDocFromServer,
  setDoc,
  updateDoc,
  deleteDoc,
  writeBatch,
  onSnapshot
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

let dbInstance;
let persistentCacheEnabled = false;
try {
  dbInstance = initializeFirestore(
    app,
    {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
        cacheSizeBytes: CACHE_SIZE_UNLIMITED
      })
    },
    firebaseConfig.firestoreDatabaseId
  );
  persistentCacheEnabled = true;
} catch (err) {
  console.warn('Persistent Firestore cache unavailable, falling back to default:', err);
  dbInstance = getFirestore(app, firebaseConfig.firestoreDatabaseId);
}

export const db = dbInstance;

let cloudNetworkEnabled = true;
let localWriteListener = null;

export function isPersistentCacheEnabled() {
  return persistentCacheEnabled;
}

export function isCloudNetworkEnabled() {
  return cloudNetworkEnabled;
}

export function setLocalWriteListener(fn) {
  localWriteListener = typeof fn === 'function' ? fn : null;
}

export async function resumeCloudNetwork() {
  if (cloudNetworkEnabled) return;
  try {
    await enableNetwork(db);
    cloudNetworkEnabled = true;
  } catch (err) {
    console.warn('Failed to enable Firestore network:', err);
    throw err;
  }
}

export async function pauseCloudNetwork() {
  if (!cloudNetworkEnabled) return;
  try {
    await disableNetwork(db);
    cloudNetworkEnabled = false;
  } catch (err) {
    console.warn('Failed to disable Firestore network:', err);
  }
}

export async function flushPendingWrites(timeoutMs = 15000) {
  const waitPromise = waitForPendingWrites(db);
  if (!timeoutMs || timeoutMs <= 0) {
    await waitPromise;
    return true;
  }
  let timer = null;
  try {
    const timedOut = await Promise.race([
      waitPromise.then(() => false),
      new Promise(resolve => {
        timer = setTimeout(() => resolve(true), timeoutMs);
      })
    ]);
    return !timedOut;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export const OperationType = {
  CREATE: 'create',
  UPDATE: 'update',
  DELETE: 'delete',
  LIST: 'list',
  GET: 'get',
  WRITE: 'write'
};

export function handleFirestoreError(error, operationType, path) {
  const u = auth.currentUser;
  const errInfo = {
    error: error instanceof Error ? error.message : String(error),
    operationType,
    path,
    authInfo: {
      userId: u?.uid ?? null,
      email: u?.email ?? null,
      emailVerified: u?.emailVerified ?? null,
      isAnonymous: u?.isAnonymous ?? null,
      tenantId: u?.tenantId ?? null,
      providerInfo: u?.providerData?.map(p => ({
        providerId: p.providerId,
        email: p.email
      })) || []
    }
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Local-first commit: Firestore persists to IndexedDB immediately;
// when offline, paused (on-open sync mode), or on slow network (>1.2s),
// resolve immediately so UI never blocks, while tracking cloud ACK in background.
async function commitLocalFirst(writePromise, operationType, path, returnValue) {
  const isOnline = typeof navigator === 'undefined' ? true : navigator.onLine;
  const expectImmediateCloud = cloudNetworkEnabled && isOnline;

  let settled = false;
  const tracked = writePromise.then(
    () => {
      settled = true;
      localWriteListener?.({ status: 'synced', operationType, path });
      return returnValue;
    },
    err => {
      settled = true;
      localWriteListener?.({ status: 'error', operationType, path, error: err });
      handleFirestoreError(err, operationType, path);
    }
  );

  if (!expectImmediateCloud) {
    localWriteListener?.({ status: 'queued', operationType, path });
    tracked.catch(() => {});
    return returnValue;
  }

  let timer = null;
  try {
    const result = await Promise.race([
      tracked.then(val => ({ kind: 'done', val })),
      new Promise(resolve => {
        timer = setTimeout(() => resolve({ kind: 'queued' }), 1200);
      })
    ]);
    if (result.kind === 'queued' && !settled) {
      localWriteListener?.({ status: 'queued', operationType, path });
      tracked.catch(() => {});
      return returnValue;
    }
    return result.val;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export function normalizeLocalhostForAuth() {
  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
    window.location.replace(standaloneUrl.toString());
    return { redirected: true, standaloneUrl: standaloneUrl.toString() };
  }
  return { redirected: false, standaloneUrl: standaloneUrl.toString() };
}

export async function signInWithGooglePopup() {
  const { redirected } = normalizeLocalhostForAuth();
  if (redirected) return null;
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutUser() {
  await signOut(auth);
}

export function subscribeAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

export async function checkFirestoreConnectivity(uid) {
  if (!cloudNetworkEnabled || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, 'users', uid));
    return true;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('the client is offline')) {
      console.warn('Firestore connectivity check: client currently offline; using local cache.');
    }
    return false;
  }
}

export function subscribeUserData(uid, handlers) {
  const unsubs = [];

  const profileRef = doc(db, 'users', uid);
  unsubs.push(
    onSnapshot(
      profileRef,
      { includeMetadataChanges: true },
      snap => {
        const meta = {
          fromCache: Boolean(snap.metadata?.fromCache),
          hasPendingWrites: Boolean(snap.metadata?.hasPendingWrites)
        };
        handlers.onProfile(snap.exists() ? snap.data() : null, meta);
      },
      err => {
        handlers.onError?.(err);
        handleFirestoreError(err, OperationType.GET, `users/${uid}`);
      }
    )
  );

  const txQuery = query(collection(db, 'transactions'), where('ownerId', '==', uid));
  unsubs.push(
    onSnapshot(
      txQuery,
      { includeMetadataChanges: true },
      snap => {
        const meta = {
          fromCache: Boolean(snap.metadata?.fromCache),
          hasPendingWrites: Boolean(snap.metadata?.hasPendingWrites)
        };
        const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        handlers.onTransactions(items, meta);
      },
      err => {
        handlers.onError?.(err);
        handleFirestoreError(err, OperationType.LIST, 'transactions');
      }
    )
  );

  const recQuery = query(collection(db, 'recurringRules'), where('ownerId', '==', uid));
  unsubs.push(
    onSnapshot(
      recQuery,
      { includeMetadataChanges: true },
      snap => {
        const meta = {
          fromCache: Boolean(snap.metadata?.fromCache),
          hasPendingWrites: Boolean(snap.metadata?.hasPendingWrites)
        };
        const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        handlers.onRecurring(items, meta);
      },
      err => {
        handlers.onError?.(err);
        handleFirestoreError(err, OperationType.LIST, 'recurringRules');
      }
    )
  );

  return () => {
    unsubs.forEach(fn => {
      try {
        fn();
      } catch {}
    });
  };
}

function sanitizeCategoryIconsMap(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const result = {};
  let count = 0;
  for (const [k, v] of Object.entries(raw)) {
    if (count >= 100) break;
    const key = String(k || '').trim().slice(0, 90);
    const val = String(v || '').trim();
    if (!key || !val) continue;
    const isSafeDataImg = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(val) && val.length <= 12000;
    const isShortEmoji = !val.startsWith('data:') && val.length <= 16;
    if (isSafeDataImg || isShortEmoji) {
      result[key] = val;
      count++;
    }
  }
  return result;
}

function sanitizeBrandIcon(raw) {
  const val = String(raw || '').trim();
  if (!val) return '';
  if (/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(val) && val.length <= 12000) {
    return val;
  }
  return '';
}

export async function saveUserProfile(uid, profile) {
  const payload = {
    ownerId: uid,
    displayName: String(profile.displayName || '').trim().slice(0, 40),
    hasSetDisplayName: Boolean(profile.hasSetDisplayName),
    budget: typeof profile.budget === 'number' && !isNaN(profile.budget) && profile.budget >= 0 ? profile.budget : 10000,
    customCategories: Array.isArray(profile.customCategories) ? profile.customCategories.slice(0, 300) : [],
    hiddenCategories: Array.isArray(profile.hiddenCategories) ? profile.hiddenCategories.slice(0, 100) : [],
    categoryIcons: sanitizeCategoryIconsMap(profile.categoryIcons),
    brandIcon: sanitizeBrandIcon(profile.brandIcon),
    updatedAt: new Date().toISOString()
  };
  return commitLocalFirst(
    setDoc(doc(db, 'users', uid), payload),
    OperationType.WRITE,
    `users/${uid}`
  );
}

export async function createTransaction(uid, tx) {
  const payload = {
    ownerId: uid,
    type: tx.type === 'income' ? 'income' : 'expense',
    amount: Number(tx.amount),
    category: String(tx.category || (tx.type === 'income' ? 'Other Income' : 'Other')).trim().slice(0, 80),
    date: String(tx.date || '').trim(),
    note: String(tx.note || '').trim().slice(0, 300),
    isRecurring: Boolean(tx.isRecurring),
    source: tx.source === 'csv' || tx.source === 'recurring' ? tx.source : 'manual',
    createdAt: new Date().toISOString()
  };
  const ref = doc(collection(db, 'transactions'));
  return commitLocalFirst(
    setDoc(ref, payload),
    OperationType.CREATE,
    `transactions/${ref.id}`,
    ref.id
  );
}

export async function updateTransaction(txId, tx) {
  const payload = {
    type: tx.type === 'income' ? 'income' : 'expense',
    amount: Number(tx.amount),
    category: String(tx.category || (tx.type === 'income' ? 'Other Income' : 'Other')).trim().slice(0, 80),
    date: String(tx.date || '').trim(),
    note: String(tx.note || '').trim().slice(0, 300)
  };
  return commitLocalFirst(
    updateDoc(doc(db, 'transactions', txId), payload),
    OperationType.UPDATE,
    `transactions/${txId}`
  );
}

export async function removeTransaction(txId) {
  return commitLocalFirst(
    deleteDoc(doc(db, 'transactions', txId)),
    OperationType.DELETE,
    `transactions/${txId}`
  );
}

export async function createRecurringRule(uid, rule) {
  const recType = rule.type === 'income' ? 'income' : 'expense';
  const payload = {
    ownerId: uid,
    type: recType,
    name: String(rule.name || '').trim().slice(0, 80),
    amount: Number(rule.amount),
    category: String(rule.category || (recType === 'income' ? 'Other Income' : 'Other')).trim().slice(0, 80),
    dayOfMonth: parseInt(rule.dayOfMonth, 10),
    generatedMonths: Array.isArray(rule.generatedMonths) ? rule.generatedMonths.slice(0, 240) : [],
    lastGeneratedMonth: String(rule.lastGeneratedMonth || '').slice(0, 7),
    createdAt: new Date().toISOString()
  };
  const ref = doc(collection(db, 'recurringRules'));
  return commitLocalFirst(
    setDoc(ref, payload),
    OperationType.CREATE,
    `recurringRules/${ref.id}`,
    ref.id
  );
}

export async function updateRecurringRule(ruleId, updates) {
  return commitLocalFirst(
    updateDoc(doc(db, 'recurringRules', ruleId), updates),
    OperationType.UPDATE,
    `recurringRules/${ruleId}`
  );
}

export async function removeRecurringRule(ruleId) {
  return commitLocalFirst(
    deleteDoc(doc(db, 'recurringRules', ruleId)),
    OperationType.DELETE,
    `recurringRules/${ruleId}`
  );
}

const BATCH_LIMIT = 400;

export async function batchAddTransactions(uid, items, onProgress) {
  const baseMs = Date.now();
  const total = items.length;
  for (let start = 0; start < total; start += BATCH_LIMIT) {
    const chunk = items.slice(start, start + BATCH_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach((tx, idx) => {
      const ref = doc(collection(db, 'transactions'));
      batch.set(ref, {
        ownerId: uid,
        type: tx.type === 'income' ? 'income' : 'expense',
        amount: Number(tx.amount),
        category: String(tx.category || (tx.type === 'income' ? 'Other Income' : 'Other')).trim().slice(0, 80),
        date: String(tx.date || '').trim(),
        note: String(tx.note || '').trim().slice(0, 300),
        isRecurring: Boolean(tx.isRecurring),
        source: tx.source === 'csv' || tx.source === 'recurring' ? tx.source : 'manual',
        createdAt: tx.createdAt || new Date(baseMs + start + idx).toISOString()
      });
    });
    try {
      await batch.commit();
      if (typeof onProgress === 'function') {
        onProgress(Math.min(start + chunk.length, total), total);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'transactions');
    }
  }
}

export async function batchDeleteDocs(collectionName, ids, onProgress) {
  const total = ids.length;
  for (let start = 0; start < total; start += BATCH_LIMIT) {
    const chunk = ids.slice(start, start + BATCH_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach(id => {
      batch.delete(doc(db, collectionName, id));
    });
    try {
      await batch.commit();
      if (typeof onProgress === 'function') {
        onProgress(Math.min(start + chunk.length, total), total);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, collectionName);
    }
  }
}

export async function batchUpdateCategoryMappings(txUpdates, recUpdates) {
  const ops = [
    ...(txUpdates || []).map(u => ({ col: 'transactions', id: u.id, category: String(u.category || 'Other').trim().slice(0, 80) })),
    ...(recUpdates || []).map(u => ({ col: 'recurringRules', id: u.id, category: String(u.category || 'Other').trim().slice(0, 80) }))
  ];
  for (let start = 0; start < ops.length; start += BATCH_LIMIT) {
    const chunk = ops.slice(start, start + BATCH_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach(op => {
      batch.update(doc(db, op.col, op.id), { category: op.category });
    });
    await commitLocalFirst(batch.commit(), OperationType.UPDATE, 'transactions');
  }
}

export async function batchRenameCategory(txIds, recIds, newName) {
  await batchUpdateCategoryMappings(
    (txIds || []).map(id => ({ id, category: newName })),
    (recIds || []).map(id => ({ id, category: newName }))
  );
}

export async function batchReplaceAllUserData(uid, existingTxIds, existingRecIds, nextProfile, nextTransactions, nextRecurring) {
  if (existingTxIds.length > 0) {
    await batchDeleteDocs('transactions', existingTxIds);
  }
  if (existingRecIds.length > 0) {
    await batchDeleteDocs('recurringRules', existingRecIds);
  }
  await saveUserProfile(uid, nextProfile);
  if (nextTransactions.length > 0) {
    await batchAddTransactions(uid, nextTransactions);
  }
  const nowIso = new Date().toISOString();
  for (let start = 0; start < nextRecurring.length; start += BATCH_LIMIT) {
    const chunk = nextRecurring.slice(start, start + BATCH_LIMIT);
    const batch = writeBatch(db);
    chunk.forEach(r => {
      const ref = doc(collection(db, 'recurringRules'));
      const recType = r.type === 'income' ? 'income' : 'expense';
      batch.set(ref, {
        ownerId: uid,
        type: recType,
        name: String(r.name || '').trim().slice(0, 80),
        amount: Number(r.amount),
        category: String(r.category || (recType === 'income' ? 'Other Income' : 'Other')).trim().slice(0, 80),
        dayOfMonth: parseInt(r.dayOfMonth, 10),
        generatedMonths: Array.isArray(r.generatedMonths) ? r.generatedMonths.slice(0, 240) : [],
        lastGeneratedMonth: String(r.lastGeneratedMonth || '').slice(0, 7),
        createdAt: r.createdAt || nowIso
      });
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'recurringRules');
    }
  }
}
