import {
  normalizeLocalhostForAuth,
  signInWithGooglePopup,
  signOutUser,
  subscribeAuth,
  checkFirestoreConnectivity,
  subscribeUserData,
  isCloudNetworkEnabled,
  setLocalWriteListener,
  resumeCloudNetwork,
  pauseCloudNetwork,
  flushPendingWrites,
  saveUserProfile,
  createTransaction,
  updateTransaction,
  removeTransaction,
  createRecurringRule,
  updateRecurringRule,
  removeRecurringRule,
  batchAddTransactions,
  batchDeleteDocs,
  batchUpdateCategoryMappings,
  batchReplaceAllUserData
} from './firebase-client.js';
import {
  getLastCachedUser,
  saveLastCachedUser,
  loadLocalSnapshot,
  saveLocalSnapshot,
  clearLocalSnapshot
} from './local-cache.js';
import {
  getSavedLangPref,
  saveLangPref,
  resolveActiveLang,
  getIntlLocale,
  translate
} from './i18n.js';

const THEME_STORAGE_KEY = 'finance_theme_pref_v1';
const FONT_SIZE_STORAGE_KEY = 'finance_font_size_v1';
const SUPPORTED_FONT_SIZES = ['small', 'medium', 'large', 'xlarge'];
const SYNC_MODE_STORAGE_KEY = 'finance_sync_mode_v1';
const SUPPORTED_SYNC_MODES = ['manual', 'auto'];
const BRAND_ICON_CACHE_KEY = 'finance_brand_icon_v1';

const PIE_COLORS = [
  '#22c55e', '#38bdf8', '#f59e0b', '#f43f5e',
  '#c084fc', '#2dd4bf', '#fb923c', '#94a3b8'
];

const CAT_TYPE_SEP = '::';
const CAT_SUB_SEP = ' > ';

const DEFAULT_CATEGORY_TREE = {
  expense: [
    { name: 'Food & Drinks', icon: '🍽️', subs: ['Dining Out', 'Coffee & Drinks', 'Groceries'] },
    { name: 'Transport', icon: '🚇', subs: ['Public Transit', 'Taxi & Ride-Hailing', 'Fuel & Parking'] },
    { name: 'Shopping', icon: '🛍️', subs: ['Daily Essentials', 'Clothing & Accessories', 'Electronics'] },
    { name: 'Entertainment', icon: '🎮', subs: ['Games & Media', 'Travel & Leisure', 'Sports & Fitness'] },
    { name: 'Housing & Bills', icon: '🏠', subs: ['Rent & Mortgage', 'Utilities', 'Internet & Mobile'] },
    { name: 'Subscriptions', icon: '📱', subs: ['Streaming', 'Cloud & Software', 'Memberships'] },
    { name: 'Other', icon: '📌', subs: ['Healthcare', 'Gifts & Social', 'Miscellaneous'] }
  ],
  income: [
    { name: 'Salary / Income', icon: '💰', subs: ['Monthly Salary', 'Bonus & Dividends', 'Overtime & Allowance'] },
    { name: 'Investment', icon: '📈', subs: ['Dividends', 'Capital Gains', 'Interest'] },
    { name: 'Side Income', icon: '💼', subs: ['Freelance', 'Resale', 'Cashback & Rewards'] },
    { name: 'Other Income', icon: '🎁', subs: ['Gifts & Red Packets', 'Refunds & Subsidies', 'Miscellaneous Income'] }
  ]
};

const LEGACY_ZH_SUB_TO_EN = {
  '餐飲': 'Dining Out',
  '飲料咖啡': 'Coffee & Drinks',
  '超市食材': 'Groceries',
  '大眾運輸': 'Public Transit',
  '計程車': 'Taxi & Ride-Hailing',
  '油資停車': 'Fuel & Parking',
  '日用品': 'Daily Essentials',
  '服飾配件': 'Clothing & Accessories',
  '3C家電': 'Electronics',
  '影音遊戲': 'Games & Media',
  '旅遊休閒': 'Travel & Leisure',
  '運動健身': 'Sports & Fitness',
  '房租房貸': 'Rent & Mortgage',
  '水電瓦斯': 'Utilities',
  '網路電信': 'Internet & Mobile',
  '影音串流': 'Streaming',
  '雲端軟體': 'Cloud & Software',
  '會員費': 'Memberships',
  '醫療保健': 'Healthcare',
  '人情禮金': 'Gifts & Social',
  '雜項支出': 'Miscellaneous',
  '月薪': 'Monthly Salary',
  '獎金分紅': 'Bonus & Dividends',
  '加班津貼': 'Overtime & Allowance',
  '股息配息': 'Dividends',
  '資本利得': 'Capital Gains',
  '利息收入': 'Interest',
  '兼職接案': 'Freelance',
  '二手拍賣': 'Resale',
  '現金回饋': 'Cashback & Rewards',
  '紅包禮金': 'Gifts & Red Packets',
  '退款補助': 'Refunds & Subsidies',
  '其他收入': 'Miscellaneous Income'
};

const AUTO_ICON_RULES = {
  expense: [
    { icon: '☕', keywords: ['咖啡', '茶', '飲', '奶茶', '手搖', '酒', 'coffee', 'cafe', 'tea', 'drink', 'bar'] },
    { icon: '🍽️', keywords: ['餐', '食', '吃', '飯', '麵', '早', '午', '晚', '宵夜', '美食', '外食', '外賣', 'food', 'dining', 'lunch', 'dinner', 'breakfast', 'meal'] },
    { icon: '🛒', keywords: ['超市', '買菜', '雜貨', '生鮮', '市場', 'grocery', 'supermarket', 'market'] },
    { icon: '✈️', keywords: ['旅遊', '旅行', '旅', '機票', '出國', '酒店', '飯店', '住宿', 'travel', 'flight', 'hotel', 'trip'] },
    { icon: '⛽', keywords: ['油', '加油', '停車', '過路', '汽車', '養車', 'fuel', 'gas', 'parking', 'car'] },
    { icon: '🚕', keywords: ['的士', '計程車', 'uber', 'taxi', 'grab'] },
    { icon: '🚇', keywords: ['交通', '地鐵', '捷運', '巴士', '公車', '火車', '高鐵', '車', 'transport', 'mtr', 'bus', 'train', 'subway'] },
    { icon: '👕', keywords: ['衣', '服', '鞋', '包', '飾', '穿搭', 'cloth', 'fashion', 'shoe'] },
    { icon: '💄', keywords: ['化妝', '保養', '美容', '美髮', '理髮', '剪髮', '護膚', 'beauty', 'salon', 'cosmetic'] },
    { icon: '💻', keywords: ['3c', '數碼', '電腦', '手機', '家電', '電子', 'tech', 'gadget', 'apple', 'electronic'] },
    { icon: '🛍️', keywords: ['買', '購', '日用', '網購', '百貨', 'shop', 'shopping', 'amazon', 'taobao'] },
    { icon: '🏥', keywords: ['醫', '藥', '病', '牙', '健檢', '診所', '健康', '保健', 'medical', 'health', 'doctor', 'dental', 'pharmacy'] },
    { icon: '🛡️', keywords: ['保險', '保費', 'insurance'] },
    { icon: '🐾', keywords: ['寵', '貓', '狗', '毛孩', 'pet', 'cat', 'dog', 'vet'] },
    { icon: '🏋️', keywords: ['運動', '健身', '球', '瑜珈', '游泳', 'gym', 'sport', 'fitness'] },
    { icon: '🎬', keywords: ['電影', '戲', '演唱', '展覽', 'movie', 'cinema', 'concert', 'music'] },
    { icon: '🎮', keywords: ['娛', '玩', '遊戲', '電玩', '休閒', 'game', 'entertainment', 'fun'] },
    { icon: '💡', keywords: ['水電', '電費', '水費', '煤氣', '瓦斯', '電信', '寬頻', '網路', '電話費', 'bill', 'utility', 'electric', 'wifi', 'internet'] },
    { icon: '🏠', keywords: ['住', '房', '租', '按揭', '房貸', '管理費', '家具', '家品', 'home', 'house', 'rent', 'housing'] },
    { icon: '📱', keywords: ['訂', '串流', '雲端', '會員', 'netflix', 'spotify', 'icloud', 'sub', 'subscription'] },
    { icon: '📚', keywords: ['學', '書', '課', '教育', '補習', '進修', '文具', 'study', 'book', 'course', 'education'] },
    { icon: '🎁', keywords: ['禮', '紅包', '利是', '人情', '捐', '送禮', '孝親', 'gift', 'charity', 'donate'] },
    { icon: '👨‍👩‍👧', keywords: ['家', '育兒', '寶寶', '小孩', '孩子', '爸媽', '家用', 'family', 'baby', 'kid'] },
    { icon: '🧾', keywords: ['稅', '手續費', '罰', '費用', '銀行', 'tax', 'fee', 'bank'] }
  ],
  income: [
    { icon: '💰', keywords: ['薪', '人工', '工資', '糧', '月薪', 'salary', 'wage', 'payroll', 'pay'] },
    { icon: '🏆', keywords: ['獎', '花紅', '分紅', '雙糧', '津貼', '加班', 'bonus', 'allowance', 'award'] },
    { icon: '📈', keywords: ['股', '息', '基金', '債', '幣', '投資', '利息', '定存', '配息', 'crypto', 'stock', 'dividend', 'invest', 'interest'] },
    { icon: '🏘️', keywords: ['租', '收租', '房租', 'rent', 'rental'] },
    { icon: '💼', keywords: ['兼職', '接案', '副業', '外快', '專案', '顧問', 'freelance', 'side', 'part-time', 'business'] },
    { icon: '🏷️', keywords: ['賣', '拍賣', '二手', '轉售', 'sell', 'sale', 'resale'] },
    { icon: '💳', keywords: ['退', '補', '回饋', '回贈', '返現', '現金', '補助', 'refund', 'cashback', 'rebate'] },
    { icon: '🧧', keywords: ['紅包', '利是', '禮金', '禮物', '壓歲', 'gift', 'packet'] }
  ]
};

const ICON_PRESETS = {
  expense: [
    '🍽️', '☕', '🛒', '🚇', '🚕', '⛽', '🛍️', '👕',
    '💄', '💻', '🏠', '💡', '📱', '🎮', '🎬', '✈️',
    '🏋️', '🏥', '🛡️', '🐾', '📚', '🎁', '👨‍👩‍👧', '🧾'
  ],
  income: [
    '💰', '💵', '🏆', '📈', '🏦', '🏘️', '💼', '💻',
    '🏷️', '💳', '🧧', '🎁', '🪙', '💎', '✨', '📊'
  ]
};

function getCachedBrandIcon() {
  try {
    const raw = localStorage.getItem(BRAND_ICON_CACHE_KEY) || '';
    return isSafeImageIconDataUrl(raw) ? raw : '';
  } catch {
    return '';
  }
}

function saveCachedBrandIcon(dataUrl) {
  try {
    if (isSafeImageIconDataUrl(dataUrl)) {
      localStorage.setItem(BRAND_ICON_CACHE_KEY, dataUrl);
    } else {
      localStorage.removeItem(BRAND_ICON_CACHE_KEY);
    }
  } catch {}
}

function createDefaultState() {
  return {
    displayName: '',
    hasSetDisplayName: false,
    brandIcon: getCachedBrandIcon(),
    budget: 10000,
    transactions: [],
    recurring: [],
    customCategories: [],
    hiddenCategories: [],
    categoryIcons: {}
  };
}

let state = createDefaultState();
let currentUser = null;
let unsubscribeUserData = null;
let recurringLoaded = false;
let onboardedUids = new Set();
let postingRecurringKeys = new Set();

let themePref = getSavedThemePref();
let fontSizePref = getSavedFontSizePref();
let syncModePref = getSavedSyncModePref();
let langPref = getSavedLangPref();
let activeLang = resolveActiveLang(langPref);

let authResolved = false;
let hydratedCacheUid = null;
let lastSyncedAt = null;
let isManualSyncing = false;
let activeBulkOp = false;
let hasPendingLocalWrites = false;
let pauseNetworkTimer = null;
let localSnapshotSaveTimer = null;

function createEmptyStreamSyncState() {
  return {
    profile: { received: false, fromCache: true, hasPendingWrites: false },
    transactions: { received: false, fromCache: true, hasPendingWrites: false },
    recurring: { received: false, fromCache: true, hasPendingWrites: false }
  };
}

let streamSyncState = createEmptyStreamSyncState();

let viewDate = new Date();
let annualYear = viewDate.getFullYear();
let statsMode = 'year'; // 'month' | 'year'
let listTab = 'date';
let rightFilter = 'all'; // 'all' | 'expense' | 'income'
let centerView = 'dashboard'; // 'dashboard' | 'recurring' | 'chart' | 'annual' | 'export' | 'import'

let selectedCategoriesForDelete = { tx: new Set(), rec: new Set() };
let defaultCatDetailsOpen = { tx: false, rec: false };
let categoryCreatorLevel = { tx: 'main', rec: 'main' }; // 'main' | 'sub'
let lastSelectedTxCategory = {
  expense: { main: 'Food & Drinks', sub: '' },
  income: { main: 'Salary / Income', sub: '' }
};
let lastSelectedRecCategory = {
  expense: { main: 'Housing & Bills', sub: '' },
  income: { main: 'Salary / Income', sub: '' }
};
let editingTxId = null;
let editingRecId = null;
let editingIconTarget = null; // { type, main, key, draftValue, draftIsAuto }
let pendingImportKind = 'auto';

// ===== 外觀主題與多國語言 =====
function tr(key, vars) {
  return translate(activeLang, key, vars);
}

function getSavedThemePref() {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'dark' || val === 'light' || val === 'system') return val;
  } catch {}
  return 'system';
}

function resolveEffectiveTheme(pref) {
  const p = pref || themePref || 'system';
  if (p === 'light') return 'light';
  if (p === 'dark') return 'dark';
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
}

function applyTheme(pref) {
  const safe = (pref === 'dark' || pref === 'light' || pref === 'system') ? pref : 'system';
  themePref = safe;
  const effective = resolveEffectiveTheme(safe);
  document.documentElement.setAttribute('data-theme', effective);

  const meta = document.getElementById('themeColorMeta') || document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.setAttribute('content', effective === 'light' ? '#fcfaf5' : '#121418');
  }

  document.getElementById('themeBtnSystem')?.classList.toggle('active', safe === 'system');
  document.getElementById('themeBtnDark')?.classList.toggle('active', safe === 'dark');
  document.getElementById('themeBtnLight')?.classList.toggle('active', safe === 'light');
}

function setThemePreference(pref) {
  const safe = (pref === 'dark' || pref === 'light' || pref === 'system') ? pref : 'system';
  try {
    localStorage.setItem(THEME_STORAGE_KEY, safe);
  } catch {}
  applyTheme(safe);
  render();
}

function getSavedFontSizePref() {
  try {
    const val = localStorage.getItem(FONT_SIZE_STORAGE_KEY);
    if (val && SUPPORTED_FONT_SIZES.includes(val)) return val;
  } catch {}
  return 'medium';
}

function applyFontSize(pref) {
  const safe = SUPPORTED_FONT_SIZES.includes(pref) ? pref : 'medium';
  fontSizePref = safe;
  document.documentElement.setAttribute('data-font-size', safe);

  document.getElementById('fontSizeBtnSmall')?.classList.toggle('active', safe === 'small');
  document.getElementById('fontSizeBtnMedium')?.classList.toggle('active', safe === 'medium');
  document.getElementById('fontSizeBtnLarge')?.classList.toggle('active', safe === 'large');
  document.getElementById('fontSizeBtnXlarge')?.classList.toggle('active', safe === 'xlarge');
}

function setFontSizePreference(pref) {
  const safe = SUPPORTED_FONT_SIZES.includes(pref) ? pref : 'medium';
  try {
    localStorage.setItem(FONT_SIZE_STORAGE_KEY, safe);
  } catch {}
  applyFontSize(safe);
}

// ===== 本機快取與雲端同步管理 =====
function getSavedSyncModePref() {
  try {
    const val = localStorage.getItem(SYNC_MODE_STORAGE_KEY);
    if (val === 'auto') return 'auto';
    if (val === 'manual' || val === 'on-open') return 'manual';
  } catch {}
  return 'manual';
}

function formatSyncClock(iso) {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

function hasAnyPendingStreamWrites() {
  return Boolean(
    streamSyncState.profile.hasPendingWrites ||
    streamSyncState.transactions.hasPendingWrites ||
    streamSyncState.recurring.hasPendingWrites
  );
}

function areAllStreamsSyncedFromServer() {
  const s = streamSyncState;
  return Boolean(
    s.profile.received && !s.profile.fromCache && !s.profile.hasPendingWrites &&
    s.transactions.received && !s.transactions.fromCache && !s.transactions.hasPendingWrites &&
    s.recurring.received && !s.recurring.fromCache && !s.recurring.hasPendingWrites
  );
}

function cancelScheduledNetworkPause() {
  if (pauseNetworkTimer) {
    clearTimeout(pauseNetworkTimer);
    pauseNetworkTimer = null;
  }
}

function applySyncModeUI() {
  const safe = SUPPORTED_SYNC_MODES.includes(syncModePref) ? syncModePref : 'manual';
  document.getElementById('syncModeBtnManual')?.classList.toggle('active', safe === 'manual');
  document.getElementById('syncModeBtnAuto')?.classList.toggle('active', safe === 'auto');
  const hintEl = document.getElementById('syncModeHint');
  if (hintEl) {
    hintEl.textContent = tr(safe === 'auto' ? 'syncModeHintAuto' : 'syncModeHintManual');
  }
}

function updateSyncStatusUI() {
  const textEl = document.getElementById('syncStatusText');
  const miniBtn = document.getElementById('btnSyncNowMini');
  const moreBtn = document.getElementById('btnSyncNowMore');
  const summaryEl = document.getElementById('syncCacheSummary');

  const txCount = Array.isArray(state.transactions) ? state.transactions.length : 0;
  if (summaryEl) {
    summaryEl.textContent = tr('syncCacheSummary', { count: txCount.toLocaleString() });
  }

  const online = navigator.onLine;
  const pending = hasPendingLocalWrites || hasAnyPendingStreamWrites();
  const syncing = isManualSyncing || (Boolean(currentUser) && online && isCloudNetworkEnabled() && !areAllStreamsSyncedFromServer());

  if (textEl) {
    textEl.classList.remove('is-synced', 'is-syncing', 'is-pending', 'is-offline');
    if (!online) {
      textEl.textContent = pending ? tr('syncStatusPending') : tr('syncStatusOffline');
      textEl.classList.add(pending ? 'is-pending' : 'is-offline');
    } else if (syncing) {
      textEl.textContent = tr('syncStatusSyncing');
      textEl.classList.add('is-syncing');
    } else if (pending) {
      textEl.textContent = tr('syncStatusPending');
      textEl.classList.add('is-pending');
    } else if (lastSyncedAt) {
      const clock = formatSyncClock(lastSyncedAt);
      textEl.textContent = (!isCloudNetworkEnabled() && syncModePref === 'manual')
        ? tr('syncStatusManualReady', { time: clock })
        : tr('syncStatusSynced', { time: clock });
      textEl.classList.add('is-synced');
    } else {
      textEl.textContent = tr('syncStatusCache');
    }
  }

  const disableSync = isManualSyncing || (!currentUser && !hydratedCacheUid);
  if (miniBtn) {
    miniBtn.disabled = disableSync;
    miniBtn.classList.toggle('has-pending', pending && !syncing);
  }
  if (moreBtn) {
    moreBtn.disabled = disableSync;
  }
}

function scheduleLocalSnapshotSave(uidOverride) {
  const uid = uidOverride || currentUser?.uid;
  if (!uid) return;
  if (localSnapshotSaveTimer) clearTimeout(localSnapshotSaveTimer);
  localSnapshotSaveTimer = setTimeout(() => {
    localSnapshotSaveTimer = null;
    if (!currentUser || currentUser.uid !== uid) return;
    void saveLocalSnapshot(uid, {
      ...state,
      lastSyncedAt,
      pendingLocalChanges: hasPendingLocalWrites || hasAnyPendingStreamWrites()
    });
  }, 180);
}

function applyLocalSnapshotToState(snap) {
  if (!snap || typeof snap !== 'object') return false;
  state.displayName = typeof snap.displayName === 'string' ? snap.displayName : '';
  state.hasSetDisplayName = Boolean(snap.hasSetDisplayName);
  const cachedIcon = isSafeImageIconDataUrl(snap.brandIcon) ? snap.brandIcon : '';
  state.brandIcon = cachedIcon || getCachedBrandIcon();
  state.budget = typeof snap.budget === 'number' && !isNaN(snap.budget) ? snap.budget : 10000;
  state.transactions = Array.isArray(snap.transactions) ? snap.transactions : [];
  state.recurring = Array.isArray(snap.recurring) ? snap.recurring : [];
  state.customCategories = normalizeCustomCategories(
    snap.customCategories,
    state.transactions,
    state.recurring
  );
  state.hiddenCategories = normalizeHiddenCategories(snap.hiddenCategories);
  state.categoryIcons = normalizeCategoryIcons(snap.categoryIcons);
  lastSyncedAt = snap.lastSyncedAt || null;
  hasPendingLocalWrites = Boolean(snap.pendingLocalChanges);
  return true;
}

async function hydrateFromLocalCacheEarly() {
  const cachedUser = getLastCachedUser();
  if (!cachedUser?.uid) return;
  const snap = await loadLocalSnapshot(cachedUser.uid);
  if (!snap || authResolved) return;

  hydratedCacheUid = cachedUser.uid;
  applyLocalSnapshotToState(snap);
  updateAuthUI(cachedUser);
  applyBrandName(state.displayName);
  renderCategoryControls();
  render();
  updateSyncStatusUI();
}

function maybeScheduleNetworkPause() {
  cancelScheduledNetworkPause();
  if (syncModePref !== 'manual' || !currentUser || activeBulkOp || isManualSyncing) return;
  pauseNetworkTimer = setTimeout(async () => {
    pauseNetworkTimer = null;
    if (
      syncModePref !== 'manual' ||
      !currentUser ||
      activeBulkOp ||
      isManualSyncing ||
      postingRecurringKeys.size > 0 ||
      hasPendingLocalWrites ||
      hasAnyPendingStreamWrites()
    ) {
      return;
    }
    await pauseCloudNetwork();
    updateSyncStatusUI();
  }, 1500);
}

function evaluateCloudSyncCompletion() {
  if (!currentUser) {
    updateSyncStatusUI();
    return;
  }
  if (hasAnyPendingStreamWrites()) {
    hasPendingLocalWrites = true;
    scheduleLocalSnapshotSave(currentUser.uid);
    updateSyncStatusUI();
    return;
  }
  if (areAllStreamsSyncedFromServer()) {
    hasPendingLocalWrites = false;
    lastSyncedAt = new Date().toISOString();
    scheduleLocalSnapshotSave(currentUser.uid);
    updateSyncStatusUI();
    if (syncModePref === 'manual' && isCloudNetworkEnabled() && !activeBulkOp && !isManualSyncing) {
      maybeScheduleNetworkPause();
    }
    return;
  }
  updateSyncStatusUI();
}

async function setSyncModePreference(pref) {
  const safe = SUPPORTED_SYNC_MODES.includes(pref) ? pref : 'manual';
  syncModePref = safe;
  try {
    localStorage.setItem(SYNC_MODE_STORAGE_KEY, safe);
  } catch {}
  applySyncModeUI();

  if (!currentUser) {
    updateSyncStatusUI();
    return;
  }

  if (safe === 'auto') {
    cancelScheduledNetworkPause();
    if (navigator.onLine) {
      await syncCloudNow({ silent: true });
    } else {
      updateSyncStatusUI();
    }
  } else {
    cancelScheduledNetworkPause();
    if (isCloudNetworkEnabled() && !activeBulkOp && !isManualSyncing) {
      await pauseCloudNetwork();
    }
    updateSyncStatusUI();
  }
}

async function syncCloudNow(options = {}) {
  const { silent = false } = options;
  if (!currentUser) {
    if (!silent) {
      showPwaToast('請先登入 Google 帳號以同步雲端資料');
    }
    return false;
  }
  if (!navigator.onLine) {
    updateSyncStatusUI();
    if (!silent) showPwaToast(tr('syncOfflineToast'));
    return false;
  }
  if (isManualSyncing) return false;

  cancelScheduledNetworkPause();
  isManualSyncing = true;
  updateSyncStatusUI();

  try {
    await resumeCloudNetwork();
    const flushed = await flushPendingWrites(12000);
    const reachedServer = await checkFirestoreConnectivity(currentUser.uid);
    if (flushed && reachedServer) {
      hasPendingLocalWrites = false;
      lastSyncedAt = new Date().toISOString();
      await saveLocalSnapshot(currentUser.uid, {
        ...state,
        lastSyncedAt,
        pendingLocalChanges: false
      });
      if (!silent) showPwaToast(tr('syncSuccessToast'));
      return true;
    }
    if (!silent) showPwaToast(tr('syncOfflineToast'));
    return false;
  } catch (err) {
    console.error('Manual cloud sync failed:', err);
    if (!silent) showPwaToast('同步雲端失敗，資料已安全保存在本機快取');
    return false;
  } finally {
    isManualSyncing = false;
    updateSyncStatusUI();
    if (syncModePref === 'manual' && !hasPendingLocalWrites && !hasAnyPendingStreamWrites()) {
      maybeScheduleNetworkPause();
    }
  }
}

async function withCloudNetworkForBulkOp(fn) {
  if (!navigator.onLine) {
    alert('此大量資料操作需要網路連線才能安全同步至雲端，請連線後再試。');
    return { skipped: true };
  }
  cancelScheduledNetworkPause();
  activeBulkOp = true;
  updateSyncStatusUI();
  try {
    await resumeCloudNetwork();
    const result = await fn();
    await flushPendingWrites(15000);
    hasPendingLocalWrites = false;
    lastSyncedAt = new Date().toISOString();
    if (currentUser) {
      await saveLocalSnapshot(currentUser.uid, {
        ...state,
        lastSyncedAt,
        pendingLocalChanges: false
      });
    }
    return { skipped: false, result };
  } finally {
    activeBulkOp = false;
    updateSyncStatusUI();
    if (syncModePref === 'manual') {
      maybeScheduleNetworkPause();
    }
  }
}

function applyStaticTranslations() {
  document.documentElement.lang = activeLang;
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.getAttribute('data-i18n');
    if (key) el.textContent = tr(key);
  });
  document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
    const key = el.getAttribute('data-i18n-placeholder');
    if (key) el.setAttribute('placeholder', tr(key));
  });
  const langSelect = document.getElementById('langSelect');
  if (langSelect) {
    langSelect.value = langPref;
  }
  applySyncModeUI();
  updateSyncStatusUI();
}

function applyLanguage(pref) {
  langPref = pref || getSavedLangPref();
  activeLang = resolveActiveLang(langPref);
  applyStaticTranslations();
  applyBrandName(state.displayName);
  syncTxModalModeUI(Boolean(editingTxId));
  syncRecFormModeUI();
  renderCategoryControls();
  render();
}

function setLanguagePreference(pref) {
  const saved = saveLangPref(pref);
  applyLanguage(saved);
}

// ===== 個人化名稱、左上角圖示與網頁標題 =====
function getNotebookTitle(rawName) {
  const clean = String(rawName ?? state.displayName ?? '').trim();
  return clean ? tr('notebookTitleWithName', { name: clean }) : tr('defaultNotebookTitle');
}

function renderBrandIconTarget(el, initial, title) {
  if (!el) return;
  const icon = isSafeImageIconDataUrl(state.brandIcon) ? state.brandIcon : '';
  if (icon) {
    el.innerHTML = `<img src="${icon}" alt="${escapeHtml(title)}" />`;
  } else {
    el.textContent = initial;
  }
}

function applyBrandName(rawName) {
  const clean = String(rawName ?? '').trim();
  const title = getNotebookTitle(clean);
  const chars = Array.from(clean);
  const initial = chars.length > 0 ? chars[0].toUpperCase() : tr('defaultBrandChar');

  const brandText = document.getElementById('brandText');
  const brandMark = document.getElementById('brandMark');
  const nameModalPreview = document.getElementById('nameModalBrandPreview');
  const resetBrandBtn = document.getElementById('btnResetBrandIcon');
  const metaTitle = document.getElementById('metaAppTitle');

  if (brandText) brandText.textContent = title;
  renderBrandIconTarget(brandMark, initial, title);
  renderBrandIconTarget(nameModalPreview, initial, title);
  if (resetBrandBtn) {
    resetBrandBtn.disabled = !isSafeImageIconDataUrl(state.brandIcon);
    resetBrandBtn.style.opacity = isSafeImageIconDataUrl(state.brandIcon) ? '1' : '0.45';
  }
  if (metaTitle) metaTitle.setAttribute('content', title);
  document.title = title;
}

function triggerBrandIconUpload() {
  const input = document.getElementById('brandIconFileInput');
  if (input) input.click();
}

async function handleBrandIconUpload(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;

  if (file.size > 5 * 1024 * 1024) {
    alert('Image file is too large (max 5MB).');
    return;
  }

  try {
    const dataUrl = await compressUploadedIconFile(file);
    state.brandIcon = dataUrl;
    saveCachedBrandIcon(dataUrl);
    applyBrandName(state.displayName);
    if (currentUser) {
      await saveUserProfile(currentUser.uid, state);
    }
    showPwaToast(tr('uploadBrandIconBtn'));
  } catch (err) {
    alert(err?.message || 'Failed to upload image.');
  }
}

async function resetBrandIcon() {
  state.brandIcon = '';
  saveCachedBrandIcon('');
  applyBrandName(state.displayName);
  if (currentUser) {
    await saveUserProfile(currentUser.uid, state);
  }
  showPwaToast(tr('resetBrandIconBtn'));
}

function updateNamePreview() {
  const input = document.getElementById('userNameInput');
  const preview = document.getElementById('namePreviewText');
  if (!preview) return;
  const val = String(input?.value || '').trim();
  preview.textContent = getNotebookTitle(val);
}

function openNameModal(isOnboarding = false) {
  const modal = document.getElementById('nameModal');
  const titleEl = document.getElementById('nameModalTitle');
  const descEl = document.getElementById('nameModalDesc');
  const input = document.getElementById('userNameInput');
  if (!modal || !input) return;

  if (titleEl) {
    titleEl.textContent = isOnboarding ? tr('nameModalWelcome') : tr('nameModalTitle');
  }
  if (descEl) {
    descEl.textContent = isOnboarding ? tr('nameModalDescWelcome') : tr('nameModalDescEdit');
  }

  input.value = state.displayName || (currentUser?.displayName || '').trim();
  applyBrandName(state.displayName);
  updateNamePreview();
  modal.classList.add('open');
  setTimeout(() => input.focus(), 60);
}

function closeNameModal() {
  const modal = document.getElementById('nameModal');
  if (modal) modal.classList.remove('open');
}

function handleNameBackdropClick(e) {
  if (e.target.id === 'nameModal') closeNameModal();
}

// ===== Google 帳號登入與 Auth UI =====
function showAuthFallbackBanner(customMessage) {
  const banner = document.getElementById('authFallbackBanner');
  const link = document.getElementById('authFallbackLink');
  const msg = document.getElementById('authFallbackMsg');
  if (!banner || !link) return;

  const standaloneUrl = new URL(window.location.href);
  if (standaloneUrl.hostname === '127.0.0.1') {
    standaloneUrl.hostname = 'localhost';
  }
  link.href = standaloneUrl.toString();
  if (msg && customMessage) {
    msg.textContent = customMessage;
  }
  banner.classList.remove('view-hidden');
}

function hideAuthFallbackBanner() {
  const banner = document.getElementById('authFallbackBanner');
  if (banner) banner.classList.add('view-hidden');
}

function updateAuthUI(user) {
  const signedOutView = document.getElementById('authSignedOutView');
  const signedInView = document.getElementById('authSignedInView');
  const avatarImg = document.getElementById('authAvatarImg');
  const avatarFallback = document.getElementById('authAvatarFallback');
  const userNameEl = document.getElementById('authUserName');
  const userEmailEl = document.getElementById('authUserEmail');

  if (!signedOutView || !signedInView) return;

  if (!user) {
    signedOutView.classList.remove('view-hidden');
    signedInView.classList.add('view-hidden');
    if (window.self !== window.top) {
      showAuthFallbackBanner('若內嵌視窗阻擋了 Google 登入彈窗，請改用新分頁開啟進行登入：');
    }
    return;
  }

  signedOutView.classList.add('view-hidden');
  signedInView.classList.remove('view-hidden');
  hideAuthFallbackBanner();

  const labelName = state.displayName || user.displayName || 'Google 使用者';
  if (userNameEl) userNameEl.textContent = labelName;
  if (userEmailEl) userEmailEl.textContent = user.email || '';

  if (user.photoURL && avatarImg && avatarFallback) {
    avatarImg.src = user.photoURL;
    avatarImg.classList.remove('view-hidden');
    avatarFallback.classList.add('view-hidden');
  } else if (avatarImg && avatarFallback) {
    avatarImg.classList.add('view-hidden');
    avatarFallback.classList.remove('view-hidden');
    avatarFallback.textContent = Array.from(labelName)[0]?.toUpperCase() || 'U';
  }
}

async function handleGoogleSignIn() {
  const btn = document.getElementById('btnGoogleSignIn');
  if (btn) btn.disabled = true;
  try {
    const user = await signInWithGooglePopup();
    if (user) {
      currentUser = user;
      hideAuthFallbackBanner();
      showPwaToast(`已登入 Google 帳號：${user.email || user.displayName || ''}`);
    }
    return user;
  } catch (err) {
    const code = err?.code || '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/unauthorized-domain'
    ) {
      const reason = code === 'auth/unauthorized-domain'
        ? '目前網域尚在授權生效中（約需 60 秒）或未在授權清單，請重新整理或於瀏覽器新分頁開啟登入：'
        : 'Google 登入彈窗被阻擋或已關閉，請允許彈窗或於瀏覽器新分頁開啟登入：';
      showAuthFallbackBanner(reason);
      showPwaToast('請改用新分頁或允許彈窗以完成 Google 登入', { duration: 6000 });
    } else {
      console.error('Google Sign-In failed:', err);
      showPwaToast('Google 登入失敗，請稍後再試');
    }
    return null;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function handleGoogleSignOut() {
  const uidToClear = currentUser?.uid || hydratedCacheUid;
  try {
    if (currentUser && (hasPendingLocalWrites || hasAnyPendingStreamWrites()) && navigator.onLine) {
      showPwaToast('登出前正在備份尚未同步的本機資料...', { sticky: true });
      await syncCloudNow({ silent: true });
      hidePwaToast();
    }
    cancelScheduledNetworkPause();
    await resumeCloudNetwork();
    await signOutUser();
    if (uidToClear) {
      await clearLocalSnapshot(uidToClear);
    }
    saveLastCachedUser(null);
    hydratedCacheUid = null;
    lastSyncedAt = null;
    hasPendingLocalWrites = false;
    showPwaToast('已登出 Google 帳號');
  } catch (err) {
    hidePwaToast();
    console.error('Sign out failed:', err);
    showPwaToast('登出失敗，請稍後再試');
  }
}

async function ensureSignedIn() {
  if (currentUser) return currentUser;
  showPwaToast('請先使用 Google 帳號登入以儲存資料');
  return await handleGoogleSignIn();
}

// ===== 分類正規化與主／子分類管理（支出／收入獨立） =====
function normalizeCatType(type) {
  return type === 'income' ? 'income' : 'expense';
}

function getCatTypeLabel(type) {
  return normalizeCatType(type) === 'income' ? tr('incomeLabel') : tr('expensesLabel');
}

function sanitizeCategorySegment(raw) {
  return String(raw || '')
    .replace(/::/g, '：')
    .replace(/>/g, '／')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 36);
}

function translateSubToEnglish(sub) {
  const clean = sanitizeCategorySegment(sub);
  if (!clean) return '';
  return LEGACY_ZH_SUB_TO_EN[clean] || clean;
}

function buildCategoryPath(main, sub) {
  const cleanMain = sanitizeCategorySegment(main);
  const cleanSub = sanitizeCategorySegment(sub);
  if (!cleanMain) return '';
  return (cleanSub ? `${cleanMain}${CAT_SUB_SEP}${cleanSub}` : cleanMain).slice(0, 80);
}

function splitCategoryPath(rawPath) {
  const raw = String(rawPath || '').trim();
  if (!raw) return { main: '', sub: '' };
  const idx = raw.indexOf(CAT_SUB_SEP);
  if (idx === -1) {
    return { main: raw, sub: '' };
  }
  const main = raw.slice(0, idx).trim();
  const sub = raw.slice(idx + CAT_SUB_SEP.length).trim();
  return { main, sub };
}

function makeTypedCategoryKey(type, main, sub = '') {
  const t = normalizeCatType(type);
  const path = buildCategoryPath(main, sub);
  return path ? `${t}${CAT_TYPE_SEP}${path}` : '';
}

function parseTypedCategoryKey(rawKey) {
  const str = String(rawKey || '').trim();
  if (!str) return null;
  if (str.startsWith(`expense${CAT_TYPE_SEP}`)) {
    const { main, sub } = splitCategoryPath(str.slice(7 + CAT_TYPE_SEP.length));
    return main ? { type: 'expense', main, sub, isLegacy: false } : null;
  }
  if (str.startsWith(`income${CAT_TYPE_SEP}`)) {
    const { main, sub } = splitCategoryPath(str.slice(6 + CAT_TYPE_SEP.length));
    return main ? { type: 'income', main, sub, isLegacy: false } : null;
  }
  const { main, sub } = splitCategoryPath(str);
  return main ? { type: null, main, sub, isLegacy: true } : null;
}

function findDefaultMain(type, mainName) {
  const t = normalizeCatType(type);
  const needle = String(mainName || '').trim().toLowerCase();
  return (DEFAULT_CATEGORY_TREE[t] || []).find(c => c.name.toLowerCase() === needle) || null;
}

function findDefaultSub(type, mainName, subName) {
  const mainDef = findDefaultMain(type, mainName);
  if (!mainDef) return null;
  const needle = String(subName || '').trim().toLowerCase();
  return (mainDef.subs || []).find(s => s.toLowerCase() === needle) || null;
}

function inferLegacyCategoryType(mainName, transactions) {
  const needle = String(mainName || '').trim().toLowerCase();
  if (findDefaultMain('income', needle) && !findDefaultMain('expense', needle)) return 'income';
  if (findDefaultMain('expense', needle)) return 'expense';
  let sawIncome = false;
  let sawExpense = false;
  (transactions || []).forEach(t => {
    if (!t || !t.category) return;
    const { main } = splitCategoryPath(t.category);
    if (main.toLowerCase() === needle) {
      if (t.type === 'income') sawIncome = true;
      else sawExpense = true;
    }
  });
  if (sawIncome && !sawExpense) return 'income';
  return 'expense';
}

function normalizeCustomCategories(rawList, transactions, recurring) {
  const seen = new Set();
  const result = [];

  const registerEntry = (type, rawMain, rawSub) => {
    const t = normalizeCatType(type);
    const cleanMain = sanitizeCategorySegment(rawMain);
    const cleanSub = translateSubToEnglish(rawSub);
    if (!cleanMain) return;

    const defMain = findDefaultMain(t, cleanMain);
    const canonicalMain = defMain ? defMain.name : cleanMain;

    if (!defMain) {
      const mainKey = makeTypedCategoryKey(t, canonicalMain, '');
      const mainKeyLower = mainKey.toLowerCase();
      if (!seen.has(mainKeyLower)) {
        seen.add(mainKeyLower);
        result.push(mainKey);
      }
    }

    if (cleanSub) {
      const defSub = findDefaultSub(t, canonicalMain, cleanSub);
      if (!defSub) {
        const subKey = makeTypedCategoryKey(t, canonicalMain, cleanSub);
        const subKeyLower = subKey.toLowerCase();
        if (!seen.has(subKeyLower)) {
          seen.add(subKeyLower);
          result.push(subKey);
        }
      }
    }
  };

  if (Array.isArray(rawList)) {
    rawList.forEach(item => {
      const parsed = parseTypedCategoryKey(item);
      if (!parsed) return;
      const resolvedType = parsed.type || inferLegacyCategoryType(parsed.main, transactions);
      registerEntry(resolvedType, parsed.main, parsed.sub);
    });
  }

  if (Array.isArray(transactions)) {
    transactions.forEach(tx => {
      if (!tx || !tx.category) return;
      const { main, sub } = splitCategoryPath(tx.category);
      registerEntry(tx.type === 'income' ? 'income' : 'expense', main, sub);
    });
  }

  if (Array.isArray(recurring)) {
    recurring.forEach(r => {
      if (!r || !r.category) return;
      const { main, sub } = splitCategoryPath(r.category);
      registerEntry(r.type === 'income' ? 'income' : 'expense', main, sub);
    });
  }

  return result.slice(0, 300);
}

function normalizeHiddenCategories(rawList) {
  if (!Array.isArray(rawList)) return [];
  const seen = new Set();
  const result = [];

  rawList.forEach(item => {
    const parsed = parseTypedCategoryKey(item);
    if (!parsed) return;

    const candidateTypes = parsed.type ? [parsed.type] : ['income', 'expense'];
    for (const t of candidateTypes) {
      const defMain = findDefaultMain(t, parsed.main);
      if (!defMain) continue;
      if (!parsed.sub) {
        const key = makeTypedCategoryKey(t, defMain.name, '');
        if (!seen.has(key)) {
          seen.add(key);
          result.push(key);
        }
        break;
      } else {
        const mappedSub = translateSubToEnglish(parsed.sub);
        const defSub = findDefaultSub(t, defMain.name, mappedSub);
        if (defSub) {
          const key = makeTypedCategoryKey(t, defMain.name, defSub);
          if (!seen.has(key)) {
            seen.add(key);
            result.push(key);
          }
          break;
        }
      }
    }
  });

  return result.slice(0, 100);
}

function isSafeImageIconDataUrl(val) {
  return typeof val === 'string'
    && val.length <= 12000
    && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(val);
}

function normalizeCategoryIcons(rawMap) {
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return {};
  const result = {};
  let count = 0;
  for (const [rawKey, rawVal] of Object.entries(rawMap)) {
    if (count >= 100) break;
    const parsed = parseTypedCategoryKey(rawKey);
    if (!parsed || !parsed.main || parsed.sub) continue;
    const t = parsed.type || 'expense';
    const defMain = findDefaultMain(t, parsed.main);
    const canonicalMain = defMain ? defMain.name : parsed.main;
    const canonicalKey = makeTypedCategoryKey(t, canonicalMain, '');
    const val = String(rawVal || '').trim();
    if (!val) continue;
    if (isSafeImageIconDataUrl(val) || (!val.startsWith('data:') && val.length <= 16)) {
      result[canonicalKey] = val;
      count++;
    }
  }
  return result;
}

function extractLeadingEmoji(str) {
  const m = String(str || '').trim().match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/u);
  return m ? m[1] : '';
}

function inferCategoryIcon(mainName, type) {
  const t = normalizeCatType(type);
  const name = String(mainName || '').trim();
  const leading = extractLeadingEmoji(name);
  if (leading) return leading;

  const defMain = findDefaultMain(t, name);
  if (defMain && defMain.icon) return defMain.icon;

  const lower = name.toLowerCase();
  const rules = [
    ...(AUTO_ICON_RULES[t] || []),
    ...(AUTO_ICON_RULES[t === 'income' ? 'expense' : 'income'] || [])
  ];
  for (const rule of rules) {
    if (rule.keywords.some(kw => lower.includes(kw))) {
      return rule.icon;
    }
  }
  return t === 'income' ? '💵' : '🏷️';
}

function getStoredMainIcon(type, mainName) {
  const t = normalizeCatType(type);
  const defMain = findDefaultMain(t, mainName);
  const canonicalMain = defMain ? defMain.name : String(mainName || '').trim();
  const key = makeTypedCategoryKey(t, canonicalMain, '');
  const map = state.categoryIcons || {};
  if (map[key]) return map[key];
  const lowerKey = key.toLowerCase();
  for (const [k, v] of Object.entries(map)) {
    if (k.toLowerCase() === lowerKey && v) return v;
  }
  return '';
}

function getResolvedMainIcon(type, mainName) {
  const stored = getStoredMainIcon(type, mainName);
  if (stored) {
    if (isSafeImageIconDataUrl(stored)) {
      return { value: stored, isImage: true, isCustom: true };
    }
    return { value: stored, isImage: false, isCustom: true };
  }
  return { value: inferCategoryIcon(mainName, type), isImage: false, isCustom: false };
}

function renderMainCatIconHtml(type, mainName) {
  const resolved = getResolvedMainIcon(type, mainName);
  if (resolved.isImage) {
    return `<span class="cat-icon-inline is-img"><img src="${resolved.value}" alt="" /></span>`;
  }
  return `<span class="cat-icon-inline">${escapeHtml(resolved.value)}</span>`;
}

function updateMainIconPreviewButton(btnId, type, mainName) {
  const btn = document.getElementById(btnId);
  if (!btn) return;
  const resolved = getResolvedMainIcon(type, mainName);
  if (resolved.isImage) {
    btn.innerHTML = `<img src="${resolved.value}" alt="${escapeHtml(mainName)}" />`;
  } else {
    btn.textContent = resolved.value;
  }
  btn.title = `${mainName || tr('mainCategory')}`;
}

function formatCategoryOptionLabel(name, type = 'expense') {
  const resolved = getResolvedMainIcon(type, name);
  if (resolved.isImage) return `🖼️ ${name}`;
  if (extractLeadingEmoji(name)) return name;
  return `${resolved.value} ${name}`;
}

function renderCategoryDisplayHtml(categoryPath, type = 'expense') {
  const { main, sub } = splitCategoryPath(categoryPath);
  const safeMain = main || (type === 'income' ? 'Other Income' : 'Other');
  const displaySub = translateSubToEnglish(sub);
  const iconHtml = renderMainCatIconHtml(type, safeMain);
  if (!displaySub) return `${iconHtml}${escapeHtml(safeMain)}`;
  return `${iconHtml}${escapeHtml(safeMain)}<span class="tx-cat-sep">›</span><span class="tx-subcat-pill">${escapeHtml(displaySub)}</span>`;
}

// ===== 主分類圖示設定與上傳 Modal =====
function openIconModalForScope(scope) {
  const type = getScopeCategoryType(scope);
  const main = getSelectedMainForScope(scope);
  if (!main) return;
  openIconModalForKey(makeTypedCategoryKey(type, main, ''));
}

function openIconModalForKey(typedKey) {
  const parsed = parseTypedCategoryKey(typedKey);
  if (!parsed || !parsed.main) return;
  const type = parsed.type || 'expense';
  const defMain = findDefaultMain(type, parsed.main);
  const canonicalMain = defMain ? defMain.name : parsed.main;
  const key = makeTypedCategoryKey(type, canonicalMain, '');
  const resolved = getResolvedMainIcon(type, canonicalMain);

  editingIconTarget = {
    type,
    main: canonicalMain,
    key,
    draftValue: resolved.value,
    draftIsAuto: !resolved.isCustom
  };

  const emojiInput = document.getElementById('iconCustomEmojiInput');
  if (emojiInput) {
    emojiInput.value = !resolved.isImage ? resolved.value : '';
  }

  renderIconModalUI();
  document.getElementById('iconModal')?.classList.add('open');
}

function renderIconModalUI() {
  if (!editingIconTarget) return;
  const { type, main, draftValue, draftIsAuto } = editingIconTarget;
  const previewEl = document.getElementById('iconModalPreview');
  const nameEl = document.getElementById('iconModalCatName');
  const modeEl = document.getElementById('iconModalModeText');
  const gridEl = document.getElementById('iconEmojiGrid');

  const isImg = isSafeImageIconDataUrl(draftValue);
  if (previewEl) {
    if (isImg) {
      previewEl.innerHTML = `<img src="${draftValue}" alt="${escapeHtml(main)}" />`;
    } else {
      previewEl.textContent = draftValue || inferCategoryIcon(main, type);
    }
  }
  if (nameEl) {
    nameEl.textContent = `${getCatTypeLabel(type)}主分類：${main}`;
  }
  if (modeEl) {
    if (draftIsAuto) {
      modeEl.textContent = `目前模式：自動配對（依分類名稱推薦 ${inferCategoryIcon(main, type)}）`;
    } else if (isImg) {
      modeEl.textContent = '目前模式：自訂上傳圖片（64×64 壓縮儲存）';
    } else {
      modeEl.textContent = `目前模式：自訂 Emoji（${draftValue}）`;
    }
  }
  if (gridEl) {
    const presets = ICON_PRESETS[type] || ICON_PRESETS.expense;
    gridEl.innerHTML = presets.map(em => {
      const safe = encodeURIComponent(em);
      const active = !isImg && draftValue === em;
      return `<button type="button" class="icon-emoji-opt ${active ? 'active' : ''}" onclick="selectEmojiInModal(decodeURIComponent('${safe}'))">${escapeHtml(em)}</button>`;
    }).join('');
  }
}

function selectEmojiInModal(emoji) {
  if (!editingIconTarget) return;
  const clean = String(emoji || '').trim().slice(0, 16);
  if (!clean) return;
  editingIconTarget.draftValue = clean;
  editingIconTarget.draftIsAuto = false;
  const input = document.getElementById('iconCustomEmojiInput');
  if (input) input.value = clean;
  renderIconModalUI();
}

function previewCustomEmojiInModal(rawVal) {
  if (!editingIconTarget) return;
  const clean = String(rawVal || '').trim().slice(0, 16);
  if (!clean) {
    editingIconTarget.draftValue = inferCategoryIcon(editingIconTarget.main, editingIconTarget.type);
    editingIconTarget.draftIsAuto = true;
  } else {
    editingIconTarget.draftValue = clean;
    editingIconTarget.draftIsAuto = false;
  }
  renderIconModalUI();
}

function applyAutoIconInModal() {
  if (!editingIconTarget) return;
  const autoIcon = inferCategoryIcon(editingIconTarget.main, editingIconTarget.type);
  editingIconTarget.draftValue = autoIcon;
  editingIconTarget.draftIsAuto = true;
  const input = document.getElementById('iconCustomEmojiInput');
  if (input) input.value = autoIcon;
  renderIconModalUI();
  showPwaToast(`已依「${editingIconTarget.main}」自動配對圖示 ${autoIcon}`);
}

function triggerCategoryIconUpload() {
  const input = document.getElementById('catIconFileInput');
  if (input) input.click();
}

function compressUploadedIconFile(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('讀取圖片檔案失敗'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('無法解析圖片格式，請改用 PNG、JPG 或 WebP 圖片'));
      img.onload = () => {
        const size = 64;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('瀏覽器不支援圖片處理'));
          return;
        }

        // 置中裁切為正方形
        const minSide = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
        const sx = Math.max(0, ((img.naturalWidth || img.width) - minSide) / 2);
        const sy = Math.max(0, ((img.naturalHeight || img.height) - minSide) / 2);
        ctx.clearRect(0, 0, size, size);
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

        // 優先壓縮為 WebP，確保小於 11.5KB；退回 JPEG / PNG
        const candidates = [
          () => canvas.toDataURL('image/webp', 0.82),
          () => canvas.toDataURL('image/webp', 0.6),
          () => canvas.toDataURL('image/jpeg', 0.8),
          () => canvas.toDataURL('image/jpeg', 0.6),
          () => canvas.toDataURL('image/png')
        ];
        for (const makeUrl of candidates) {
          try {
            const url = makeUrl();
            if (isSafeImageIconDataUrl(url) && url.length <= 11500) {
              resolve(url);
              return;
            }
          } catch {}
        }
        reject(new Error('圖片壓縮後仍過大，請選擇較簡潔的小圖示圖片'));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}

async function handleCategoryIconUpload(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file || !editingIconTarget) return;

  if (file.size > 5 * 1024 * 1024) {
    alert('圖片檔案過大（上限 5MB），請選擇較小的圖片。');
    return;
  }

  try {
    const dataUrl = await compressUploadedIconFile(file);
    editingIconTarget.draftValue = dataUrl;
    editingIconTarget.draftIsAuto = false;
    const input = document.getElementById('iconCustomEmojiInput');
    if (input) input.value = '';
    renderIconModalUI();
    showPwaToast('圖片已裁切並預覽，按「儲存圖示」即可套用');
  } catch (err) {
    alert(err?.message || '上傳圖片失敗，請重試。');
  }
}

async function saveCategoryIconFromModal() {
  if (!editingIconTarget) return;
  const user = await ensureSignedIn();
  if (!user) return;

  const { key, main, draftValue, draftIsAuto } = editingIconTarget;
  const nextIcons = { ...(state.categoryIcons || {}) };

  if (draftIsAuto || !draftValue) {
    delete nextIcons[key];
  } else {
    if (!nextIcons[key] && Object.keys(nextIcons).length >= 100) {
      alert('自訂圖示數量已達上限（100 個）。');
      return;
    }
    nextIcons[key] = draftValue;
  }

  state.categoryIcons = nextIcons;
  await saveUserProfile(user.uid, state);
  closeIconModal();
  renderCategoryControls();
  render();
  showPwaToast(draftIsAuto ? `「${main}」已套用自動配對圖示` : `已更新「${main}」圖示`);
}

async function resetCategoryIconFromModal() {
  if (!editingIconTarget) return;
  editingIconTarget.draftValue = inferCategoryIcon(editingIconTarget.main, editingIconTarget.type);
  editingIconTarget.draftIsAuto = true;
  await saveCategoryIconFromModal();
}

function closeIconModal() {
  editingIconTarget = null;
  document.getElementById('iconModal')?.classList.remove('open');
}

function handleIconBackdropClick(e) {
  if (e.target.id === 'iconModal') closeIconModal();
}

function getVisibleDefaultMains(type) {
  const t = normalizeCatType(type);
  const hidden = new Set(state.hiddenCategories || []);
  return (DEFAULT_CATEGORY_TREE[t] || []).filter(c => !hidden.has(makeTypedCategoryKey(t, c.name, '')));
}

function getCustomMains(type) {
  const t = normalizeCatType(type);
  const result = [];
  const seen = new Set();
  (state.customCategories || []).forEach(raw => {
    const parsed = parseTypedCategoryKey(raw);
    if (!parsed || parsed.type !== t || parsed.sub) return;
    if (findDefaultMain(t, parsed.main)) return;
    const lower = parsed.main.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      result.push(parsed.main);
    }
  });
  return result;
}

function getMainCategoryOptions(type) {
  const t = normalizeCatType(type);
  const base = getVisibleDefaultMains(t).map(c => ({
    name: c.name,
    label: formatCategoryOptionLabel(c.name, t),
    isDefault: true
  }));
  const customs = getCustomMains(t).map(name => ({
    name,
    label: formatCategoryOptionLabel(name, t),
    isDefault: false
  }));
  const combined = [...base, ...customs];
  if (combined.length > 0) return combined;
  const fallback = DEFAULT_CATEGORY_TREE[t][0];
  return [{ name: fallback.name, label: formatCategoryOptionLabel(fallback.name, t), isDefault: true }];
}

function getVisibleDefaultSubs(type, mainName) {
  const t = normalizeCatType(type);
  const defMain = findDefaultMain(t, mainName);
  if (!defMain) return [];
  const hidden = new Set(state.hiddenCategories || []);
  return (defMain.subs || []).filter(sub => !hidden.has(makeTypedCategoryKey(t, defMain.name, sub)));
}

function getCustomSubs(type, mainName) {
  const t = normalizeCatType(type);
  const mainLower = String(mainName || '').trim().toLowerCase();
  if (!mainLower) return [];
  const result = [];
  const seen = new Set();
  (state.customCategories || []).forEach(raw => {
    const parsed = parseTypedCategoryKey(raw);
    if (!parsed || parsed.type !== t || !parsed.sub) return;
    if (parsed.main.toLowerCase() !== mainLower) return;
    const mappedSub = translateSubToEnglish(parsed.sub);
    if (!mappedSub) return;
    if (findDefaultSub(t, parsed.main, mappedSub)) return;
    const subLower = mappedSub.toLowerCase();
    if (!seen.has(subLower)) {
      seen.add(subLower);
      result.push(mappedSub);
    }
  });
  return result;
}

function getSubCategoryOptions(type, mainName) {
  const base = getVisibleDefaultSubs(type, mainName).map(name => ({ name, isDefault: true }));
  const customs = getCustomSubs(type, mainName).map(name => ({ name, isDefault: false }));
  return [...base, ...customs];
}

function getScopeCategoryType(scope) {
  if (scope === 'rec') {
    return document.getElementById('recType')?.value === 'income' ? 'income' : 'expense';
  }
  return document.getElementById('type')?.value === 'income' ? 'income' : 'expense';
}

function getSelectedMainForScope(scope) {
  const el = document.getElementById(scope === 'rec' ? 'recCategoryMain' : 'categoryMain');
  return el ? el.value : '';
}

function renderCategoryManageArea(scope) {
  const container = document.getElementById(scope === 'rec' ? 'recCatManageArea' : 'txCatManageArea');
  if (!container) return;

  const type = getScopeCategoryType(scope);
  const typeLabel = getCatTypeLabel(type);
  const level = categoryCreatorLevel[scope] || 'main';
  const currentMain = getSelectedMainForScope(scope);

  // 更新切換標籤與輸入提示
  const btnMain = document.getElementById(scope === 'rec' ? 'recCatLevelMain' : 'txCatLevelMain');
  const btnSub = document.getElementById(scope === 'rec' ? 'recCatLevelSub' : 'txCatLevelSub');
  const ctxEl = document.getElementById(scope === 'rec' ? 'recCatCreatorContext' : 'txCatCreatorContext');
  const inputEl = document.getElementById(scope === 'rec' ? 'recNewCategoryInput' : 'txNewCategoryInput');

  if (btnMain) btnMain.classList.toggle('active', level === 'main');
  if (btnSub) btnSub.classList.toggle('active', level === 'sub');

  if (ctxEl) {
    ctxEl.innerHTML = level === 'main'
      ? `目前管理：<strong>${typeLabel}主分類</strong>`
      : `所屬主分類：<strong>${escapeHtml(currentMain || '未選擇')}</strong>（${typeLabel}子分類）`;
  }
  if (inputEl) {
    if (level === 'main') {
      inputEl.placeholder = type === 'income'
        ? '輸入新收入主分類（如：股息、接案、租金）'
        : '輸入新支出主分類（如：醫療、寵物、健身）';
    } else {
      inputEl.placeholder = `輸入「${currentMain || '主分類'}」的新子分類名稱`;
    }
  }

  let customItems = [];
  let visibleDefaults = [];
  let totalDefaultsCount = 0;
  let hiddenInScopeCount = 0;

  if (level === 'main') {
    customItems = getCustomMains(type).map(name => ({
      key: makeTypedCategoryKey(type, name, ''),
      labelHtml: `${renderMainCatIconHtml(type, name)}${escapeHtml(name)}`,
      isMain: true
    }));
    const allDefaults = DEFAULT_CATEGORY_TREE[type] || [];
    totalDefaultsCount = allDefaults.length;
    visibleDefaults = getVisibleDefaultMains(type).map(c => ({
      key: makeTypedCategoryKey(type, c.name, ''),
      labelHtml: `${renderMainCatIconHtml(type, c.name)}${escapeHtml(c.name)}`,
      isMain: true
    }));
    hiddenInScopeCount = totalDefaultsCount - visibleDefaults.length;
  } else {
    customItems = getCustomSubs(type, currentMain).map(sub => ({
      key: makeTypedCategoryKey(type, currentMain, sub),
      labelHtml: `↳ ${escapeHtml(sub)}`,
      isMain: false
    }));
    const defMain = findDefaultMain(type, currentMain);
    totalDefaultsCount = defMain ? (defMain.subs || []).length : 0;
    visibleDefaults = getVisibleDefaultSubs(type, currentMain).map(sub => ({
      key: makeTypedCategoryKey(type, defMain.name, sub),
      labelHtml: `↳ ${escapeHtml(sub)}`,
      isMain: false
    }));
    hiddenInScopeCount = totalDefaultsCount - visibleDefaults.length;
  }

  const validKeys = new Set([
    ...customItems.map(i => i.key),
    ...visibleDefaults.map(i => i.key)
  ]);
  const selectedSet = selectedCategoriesForDelete[scope];
  Array.from(selectedSet).forEach(k => {
    if (!validKeys.has(k)) selectedSet.delete(k);
  });

  const selectedCount = selectedSet.size;
  const selectableNow = defaultCatDetailsOpen[scope]
    ? [...customItems.map(i => i.key), ...visibleDefaults.map(i => i.key)]
    : customItems.map(i => i.key);
  const allSelected = selectableNow.length > 0 && selectableNow.every(k => selectedSet.has(k));

  const customEmptyHint = level === 'main'
    ? `尚未建立自訂${typeLabel}主分類，輸入名稱後按「加入」即可自動配對圖示並使用。`
    : `「${escapeHtml(currentMain)}」尚未建立自訂子分類，輸入名稱後按「加入」即可新增。`;

  const customChipsHtml = customItems.length === 0
    ? `<span style="font-size:0.7rem; color:var(--text-mute);">${customEmptyHint}</span>`
    : customItems.map(item => {
        const safeAttr = encodeURIComponent(item.key);
        const checked = selectedSet.has(item.key);
        return `
          <span class="cat-chip ${checked ? 'selected' : ''}">
            <label class="cat-chip-label">
              <input type="checkbox" class="cat-chip-check" ${checked ? 'checked' : ''} onchange="toggleCategorySelectForDelete('${scope}', decodeURIComponent('${safeAttr}'), this.checked)" />
              <span>${item.labelHtml}</span>
            </label>
            ${item.isMain ? `<button type="button" class="cat-chip-btn" title="更換或上傳圖示" onclick="openIconModalForKey(decodeURIComponent('${safeAttr}'))">🎨</button>` : ''}
            <button type="button" class="cat-chip-btn" title="重新命名" onclick="renameCustomCategory(decodeURIComponent('${safeAttr}'))">✎</button>
            <button type="button" class="cat-chip-btn del" title="刪除" onclick="deleteSingleCategory(decodeURIComponent('${safeAttr}'))">✕</button>
          </span>
        `;
      }).join('');

  const defaultSectionHtml = totalDefaultsCount === 0
    ? ''
    : `
      <details class="cat-default-details" ${defaultCatDetailsOpen[scope] ? 'open' : ''} ontoggle="handleDefaultDetailsToggle('${scope}', this.open)">
        <summary>
          <span>${defaultCatDetailsOpen[scope] ? '▾' : '▸'} 管理／刪除內建${level === 'main' ? `${typeLabel}主分類` : '子分類'}（${visibleDefaults.length}/${totalDefaultsCount}）</span>
          ${hiddenInScopeCount > 0 ? `<button type="button" class="cat-restore-btn" onclick="event.preventDefault(); event.stopPropagation(); restoreDefaultCategories('${scope}');">還原預設</button>` : ''}
        </summary>
        <div class="cat-chips">
          ${visibleDefaults.length === 0
            ? '<span style="font-size:0.7rem; color:var(--text-mute);">此區內建分類已全部隱藏，可點右上「還原預設」恢復。</span>'
            : visibleDefaults.map(item => {
                const safeAttr = encodeURIComponent(item.key);
                const checked = selectedSet.has(item.key);
                return `
                  <span class="cat-chip ${checked ? 'selected' : ''}">
                    <label class="cat-chip-label">
                      <input type="checkbox" class="cat-chip-check" ${checked ? 'checked' : ''} onchange="toggleCategorySelectForDelete('${scope}', decodeURIComponent('${safeAttr}'), this.checked)" />
                      <span>${item.labelHtml}</span>
                    </label>
                    ${item.isMain ? `<button type="button" class="cat-chip-btn" title="更換或上傳圖示" onclick="openIconModalForKey(decodeURIComponent('${safeAttr}'))">🎨</button>` : ''}
                    <button type="button" class="cat-chip-btn del" title="隱藏此內建分類" onclick="deleteSingleCategory(decodeURIComponent('${safeAttr}'))">✕</button>
                  </span>
                `;
              }).join('')}
        </div>
      </details>
    `;

  container.innerHTML = `
    <div class="cat-manage-bar">
      <span>勾選要刪除的${level === 'main' ? `${typeLabel}主分類` : '子分類'}</span>
      <div class="cat-manage-actions">
        ${selectableNow.length > 0 ? `<button type="button" class="cat-select-all-btn" onclick="toggleSelectAllCategories('${scope}')">${allSelected ? '取消全選' : '全選'}</button>` : ''}
        <button type="button" class="cat-del-selected-btn" ${selectedCount === 0 ? 'disabled' : ''} onclick="deleteSelectedCategories('${scope}')">刪除所選${selectedCount > 0 ? ` (${selectedCount})` : ''}</button>
      </div>
    </div>
    <div class="cat-chips">${customChipsHtml}</div>
    ${defaultSectionHtml}
  `;
}

function handleDefaultDetailsToggle(scope, isOpen) {
  if (defaultCatDetailsOpen[scope] === isOpen) return;
  defaultCatDetailsOpen[scope] = isOpen;
  renderCategoryManageArea(scope);
}

function toggleCategorySelectForDelete(scope, typedKey, isChecked) {
  if (isChecked) selectedCategoriesForDelete[scope].add(typedKey);
  else selectedCategoriesForDelete[scope].delete(typedKey);
  renderCategoryManageArea(scope);
}

function toggleSelectAllCategories(scope) {
  const type = getScopeCategoryType(scope);
  const level = categoryCreatorLevel[scope] || 'main';
  const currentMain = getSelectedMainForScope(scope);

  let customKeys = [];
  let defaultKeys = [];
  if (level === 'main') {
    customKeys = getCustomMains(type).map(name => makeTypedCategoryKey(type, name, ''));
    defaultKeys = getVisibleDefaultMains(type).map(c => makeTypedCategoryKey(type, c.name, ''));
  } else {
    customKeys = getCustomSubs(type, currentMain).map(sub => makeTypedCategoryKey(type, currentMain, sub));
    const defMain = findDefaultMain(type, currentMain);
    defaultKeys = defMain
      ? getVisibleDefaultSubs(type, currentMain).map(sub => makeTypedCategoryKey(type, defMain.name, sub))
      : [];
  }

  const targets = defaultCatDetailsOpen[scope] ? [...customKeys, ...defaultKeys] : [...customKeys];
  const selectedSet = selectedCategoriesForDelete[scope];
  const allSelected = targets.length > 0 && targets.every(k => selectedSet.has(k));

  if (allSelected) {
    targets.forEach(k => selectedSet.delete(k));
  } else {
    targets.forEach(k => selectedSet.add(k));
  }
  renderCategoryManageArea(scope);
}

function populateSubCategorySelect(selectEl, type, mainName, preferredSub, ensureSub = false) {
  if (!selectEl) return;
  const subs = getSubCategoryOptions(type, mainName);
  const rawPrev = preferredSub !== undefined ? preferredSub : selectEl.value;
  const prevSub = translateSubToEnglish(rawPrev);
  const optList = [...subs];
  if (ensureSub && prevSub && !optList.some(s => s.name === prevSub)) {
    optList.push({ name: prevSub, isDefault: false });
  }
  selectEl.innerHTML = [
    `<option value="">${escapeHtml(tr('noSubOption'))}</option>`,
    ...optList.map(s => `<option value="${escapeHtml(s.name)}">${escapeHtml(s.name)}</option>`)
  ].join('');
  if (prevSub && optList.some(s => s.name === prevSub)) {
    selectEl.value = prevSub;
  } else {
    selectEl.value = '';
  }
}

function renderCategoryControls(preferred) {
  const opts = (preferred && typeof preferred === 'object') ? preferred : {};

  // 1. 新增／修改紀錄 Modal（依目前支出／收入類型獨立切換）
  const txType = getScopeCategoryType('tx');
  const scopeBadge = document.getElementById('txCatScopeBadge');
  if (scopeBadge) {
    scopeBadge.textContent = txType === 'income' ? tr('incomeCategory') : tr('expenseCategory');
    scopeBadge.className = `cat-scope-badge ${txType}`;
  }

  const txMainSelect = document.getElementById('categoryMain');
  const txSubSelect = document.getElementById('categorySub');
  if (txMainSelect) {
    const mainOpts = [...getMainCategoryOptions(txType)];
    const saved = lastSelectedTxCategory[txType] || {};
    const prevMain = opts.txMain !== undefined ? opts.txMain : (txMainSelect.value || saved.main);
    if (opts.ensureTxCategory && prevMain && !mainOpts.some(o => o.name === prevMain)) {
      mainOpts.push({ name: prevMain, label: formatCategoryOptionLabel(prevMain, txType), isDefault: false });
    }
    txMainSelect.innerHTML = mainOpts
      .map(o => `<option value="${escapeHtml(o.name)}">${escapeHtml(o.label)}</option>`)
      .join('');
    if (prevMain && mainOpts.some(o => o.name === prevMain)) {
      txMainSelect.value = prevMain;
    } else if (mainOpts.length > 0) {
      txMainSelect.value = mainOpts[0].name;
    }

    const desiredSub = opts.txSub !== undefined
      ? opts.txSub
      : (txMainSelect.value === prevMain ? (txSubSelect?.value ?? saved.sub ?? '') : '');
    populateSubCategorySelect(txSubSelect, txType, txMainSelect.value, desiredSub, Boolean(opts.ensureTxCategory));
    updateMainIconPreviewButton('txMainIconBtn', txType, txMainSelect.value);
    if (!editingTxId) {
      lastSelectedTxCategory[txType] = {
        main: txMainSelect.value,
        sub: txSubSelect ? txSubSelect.value : ''
      };
    }
  }

  // 2. 每月定期收支（依目前定期支出／定期收入切換獨立分類）
  const recType = getScopeCategoryType('rec');
  const recBadge = document.getElementById('recCatScopeBadge');
  if (recBadge) {
    recBadge.textContent = recType === 'income' ? tr('incomeCategory') : tr('expenseCategory');
    recBadge.className = `cat-scope-badge ${recType}`;
  }

  const recMainSelect = document.getElementById('recCategoryMain');
  const recSubSelect = document.getElementById('recCategorySub');
  if (recMainSelect) {
    const mainOpts = [...getMainCategoryOptions(recType)];
    const savedRec = lastSelectedRecCategory[recType] || {};
    const prevMain = opts.recMain !== undefined ? opts.recMain : (recMainSelect.value || savedRec.main);
    if (opts.ensureRecCategory && prevMain && !mainOpts.some(o => o.name === prevMain)) {
      mainOpts.push({ name: prevMain, label: formatCategoryOptionLabel(prevMain, recType), isDefault: false });
    }
    recMainSelect.innerHTML = mainOpts
      .map(o => `<option value="${escapeHtml(o.name)}">${escapeHtml(o.label)}</option>`)
      .join('');
    if (prevMain && mainOpts.some(o => o.name === prevMain)) {
      recMainSelect.value = prevMain;
    } else if (mainOpts.length > 0) {
      recMainSelect.value = mainOpts[0].name;
    }

    const desiredSub = opts.recSub !== undefined
      ? opts.recSub
      : (recMainSelect.value === prevMain ? (recSubSelect?.value ?? savedRec.sub ?? '') : '');
    populateSubCategorySelect(recSubSelect, recType, recMainSelect.value, desiredSub, Boolean(opts.ensureRecCategory));
    updateMainIconPreviewButton('recMainIconBtn', recType, recMainSelect.value);
    if (!editingRecId) {
      lastSelectedRecCategory[recType] = {
        main: recMainSelect.value,
        sub: recSubSelect ? recSubSelect.value : ''
      };
    }
  }

  renderCategoryManageArea('tx');
  renderCategoryManageArea('rec');
}

function syncRecFormModeUI() {
  const recType = getScopeCategoryType('rec');
  const isEditing = Boolean(editingRecId);
  const editingItem = isEditing ? (state.recurring || []).find(r => r.id === editingRecId) : null;

  const banner = document.getElementById('recEditBanner');
  const bannerText = document.getElementById('recEditBannerText');
  const cancelBtn = document.getElementById('recCancelEditBtn');
  const nameInput = document.getElementById('recName');
  const dayLabel = document.getElementById('recDayLabel');
  const submitBtn = document.getElementById('recSubmitBtn');

  if (banner) banner.classList.toggle('view-hidden', !isEditing);
  if (bannerText && isEditing) {
    bannerText.textContent = tr('recEditingBanner', { name: editingItem?.name || nameInput?.value || '' });
  }
  if (cancelBtn) cancelBtn.classList.toggle('view-hidden', !isEditing);

  if (nameInput) {
    nameInput.placeholder = recType === 'income' ? tr('recNamePlaceholderInc') : tr('recNamePlaceholderExp');
  }
  if (dayLabel) {
    dayLabel.textContent = recType === 'income' ? tr('recDayLabelInc') : tr('recDayLabelExp');
  }
  if (submitBtn) {
    if (isEditing) {
      submitBtn.textContent = recType === 'income' ? tr('recUpdateInc') : tr('recUpdateExp');
    } else {
      submitBtn.textContent = recType === 'income' ? tr('recSubmitInc') : tr('recSubmitExp');
    }
    submitBtn.className = recType === 'income' ? 'btn-dark-primary' : 'btn-dark-blue';
  }
}

function startEditRec(recId) {
  const item = (state.recurring || []).find(r => r.id === recId);
  if (!item) return;

  editingRecId = item.id;
  toggleCategoryCreator('rec', false);

  const recType = item.type === 'income' ? 'income' : 'expense';
  const typeInput = document.getElementById('recType');
  if (typeInput) typeInput.value = recType;
  document.getElementById('recOptExpense')?.classList.toggle('active', recType === 'expense');
  document.getElementById('recOptIncome')?.classList.toggle('active', recType === 'income');

  const { main, sub } = splitCategoryPath(item.category || (recType === 'income' ? 'Other Income' : 'Other'));
  selectedCategoriesForDelete.rec.clear();
  renderCategoryControls({
    recMain: main || (recType === 'income' ? 'Other Income' : 'Other'),
    recSub: translateSubToEnglish(sub) || '',
    ensureRecCategory: true
  });

  const nameEl = document.getElementById('recName');
  const amtEl = document.getElementById('recAmount');
  const dayEl = document.getElementById('recDay');
  if (nameEl) nameEl.value = item.name || '';
  if (amtEl) amtEl.value = String(item.amount ?? '');
  if (dayEl) dayEl.value = String(item.dayOfMonth ?? 1);

  syncRecFormModeUI();
  render();
  scrollCenterPaneTop();
  setTimeout(() => nameEl?.focus(), 60);
}

function cancelEditRec(skipRender = false) {
  const wasEditing = Boolean(editingRecId);
  editingRecId = null;
  const nameEl = document.getElementById('recName');
  const amtEl = document.getElementById('recAmount');
  const dayEl = document.getElementById('recDay');
  if (wasEditing) {
    if (nameEl) nameEl.value = '';
    if (amtEl) amtEl.value = '';
    if (dayEl) dayEl.value = '1';
  }
  syncRecFormModeUI();
  if (wasEditing && !skipRender) {
    render();
  }
}

function setRecurringType(type) {
  const nextType = normalizeCatType(type);
  const typeInput = document.getElementById('recType');
  const prevType = normalizeCatType(typeInput?.value);
  const mainEl = document.getElementById('recCategoryMain');
  const subEl = document.getElementById('recCategorySub');
  if (!editingRecId && mainEl && mainEl.value && prevType !== nextType) {
    lastSelectedRecCategory[prevType] = {
      main: mainEl.value,
      sub: subEl ? subEl.value : ''
    };
  }

  if (typeInput) typeInput.value = nextType;
  document.getElementById('recOptExpense')?.classList.toggle('active', nextType === 'expense');
  document.getElementById('recOptIncome')?.classList.toggle('active', nextType === 'income');

  syncRecFormModeUI();

  selectedCategoriesForDelete.rec.clear();
  const saved = lastSelectedRecCategory[nextType] || {};
  renderCategoryControls({
    recMain: saved.main,
    recSub: saved.sub
  });
}

function onMainCategoryChange(scope) {
  const type = getScopeCategoryType(scope);
  const mainSelect = document.getElementById(scope === 'rec' ? 'recCategoryMain' : 'categoryMain');
  const subSelect = document.getElementById(scope === 'rec' ? 'recCategorySub' : 'categorySub');
  if (!mainSelect) return;

  populateSubCategorySelect(subSelect, type, mainSelect.value, '');
  updateMainIconPreviewButton(scope === 'rec' ? 'recMainIconBtn' : 'txMainIconBtn', type, mainSelect.value);
  if (scope === 'tx' && !editingTxId) {
    lastSelectedTxCategory[type] = { main: mainSelect.value, sub: '' };
  } else if (scope === 'rec') {
    lastSelectedRecCategory[type] = { main: mainSelect.value, sub: '' };
  }
  selectedCategoriesForDelete[scope].clear();
  renderCategoryManageArea(scope);
}

function setCategoryCreatorLevel(scope, level) {
  categoryCreatorLevel[scope] = level === 'sub' ? 'sub' : 'main';
  selectedCategoriesForDelete[scope].clear();
  renderCategoryManageArea(scope);
  const input = document.getElementById(scope === 'rec' ? 'recNewCategoryInput' : 'txNewCategoryInput');
  if (input) setTimeout(() => input.focus(), 30);
}

function toggleCategoryCreator(scope, forceOpen, targetLevel) {
  const box = document.getElementById(scope === 'rec' ? 'recCatCreator' : 'txCatCreator');
  const input = document.getElementById(scope === 'rec' ? 'recNewCategoryInput' : 'txNewCategoryInput');
  if (!box) return;

  const isCurrentlyOpen = !box.classList.contains('view-hidden');
  let shouldOpen;
  if (typeof forceOpen === 'boolean') {
    shouldOpen = forceOpen;
  } else if (targetLevel && isCurrentlyOpen && categoryCreatorLevel[scope] !== targetLevel) {
    shouldOpen = true;
  } else {
    shouldOpen = !isCurrentlyOpen;
  }

  if (targetLevel) {
    categoryCreatorLevel[scope] = targetLevel === 'sub' ? 'sub' : 'main';
  }

  box.classList.toggle('view-hidden', !shouldOpen);
  if (!shouldOpen) {
    selectedCategoriesForDelete[scope].clear();
    return;
  }
  selectedCategoriesForDelete[scope].clear();
  renderCategoryManageArea(scope);
  if (input) {
    setTimeout(() => input.focus(), 30);
  }
}

function handleCategoryInputKeydown(event, scope) {
  if (event.key === 'Enter') {
    event.preventDefault();
    addCustomCategory(scope);
  } else if (event.key === 'Escape') {
    event.preventDefault();
    toggleCategoryCreator(scope, false);
  }
}

async function addCustomCategory(scope) {
  const input = document.getElementById(scope === 'rec' ? 'recNewCategoryInput' : 'txNewCategoryInput');
  if (!input) return;
  const name = sanitizeCategorySegment(input.value);
  if (!name) {
    input.focus();
    return;
  }

  const user = await ensureSignedIn();
  if (!user) return;

  const type = getScopeCategoryType(scope);
  const typeLabel = getCatTypeLabel(type);
  const level = categoryCreatorLevel[scope] || 'main';

  if (level === 'main') {
    const defMatch = findDefaultMain(type, name);
    if (defMatch) {
      const defKey = makeTypedCategoryKey(type, defMatch.name, '');
      const wasHidden = (state.hiddenCategories || []).includes(defKey);
      if (wasHidden) {
        state.hiddenCategories = state.hiddenCategories.filter(k => k !== defKey);
        await saveUserProfile(user.uid, state);
      }
      renderCategoryControls(scope === 'tx' ? { txMain: defMatch.name, txSub: '' } : { recMain: defMatch.name, recSub: '' });
      input.value = '';
      showPwaToast(wasHidden ? `已還原並選取${typeLabel}主分類「${defMatch.name}」` : `${typeLabel}主分類「${defMatch.name}」已存在，已為你選取`);
      return;
    }

    const existingCustom = getCustomMains(type).find(m => m.toLowerCase() === name.toLowerCase());
    if (existingCustom) {
      renderCategoryControls(scope === 'tx' ? { txMain: existingCustom, txSub: '' } : { recMain: existingCustom, recSub: '' });
      input.value = '';
      showPwaToast(`${typeLabel}主分類「${existingCustom}」已存在，已為你選取`);
      return;
    }

    if (!Array.isArray(state.customCategories)) state.customCategories = [];
    if (state.customCategories.length >= 300) {
      alert('自訂分類數量已達上限（300 個）。');
      return;
    }
    const newKey = makeTypedCategoryKey(type, name, '');
    state.customCategories = [...state.customCategories, newKey];
    await saveUserProfile(user.uid, state);
    renderCategoryControls(scope === 'tx' ? { txMain: name, txSub: '' } : { recMain: name, recSub: '' });
    input.value = '';
    const autoIcon = inferCategoryIcon(name, type);
    showPwaToast(`已新增${typeLabel}主分類 ${autoIcon} ${name}（已自動配對圖示）`);
    return;
  }

  // level === 'sub'
  const currentMain = getSelectedMainForScope(scope);
  if (!currentMain) {
    alert('請先選擇一個主分類。');
    return;
  }

  const defSubMatch = findDefaultSub(type, currentMain, name);
  if (defSubMatch) {
    const defMain = findDefaultMain(type, currentMain);
    const defSubKey = makeTypedCategoryKey(type, defMain.name, defSubMatch);
    const wasHidden = (state.hiddenCategories || []).includes(defSubKey);
    if (wasHidden) {
      state.hiddenCategories = state.hiddenCategories.filter(k => k !== defSubKey);
      await saveUserProfile(user.uid, state);
    }
    renderCategoryControls(scope === 'tx'
      ? { txMain: defMain.name, txSub: defSubMatch }
      : { recMain: defMain.name, recSub: defSubMatch });
    input.value = '';
    showPwaToast(wasHidden ? `已還原並選取子分類「${defSubMatch}」` : `子分類「${defSubMatch}」已存在，已為你選取`);
    return;
  }

  const existingSub = getCustomSubs(type, currentMain).find(s => s.toLowerCase() === name.toLowerCase());
  if (existingSub) {
    renderCategoryControls(scope === 'tx'
      ? { txMain: currentMain, txSub: existingSub }
      : { recMain: currentMain, recSub: existingSub });
    input.value = '';
    showPwaToast(`子分類「${existingSub}」已存在，已為你選取`);
    return;
  }

  if (!Array.isArray(state.customCategories)) state.customCategories = [];
  if (state.customCategories.length >= 300) {
    alert('自訂分類數量已達上限（300 個）。');
    return;
  }
  const newSubKey = makeTypedCategoryKey(type, currentMain, name);
  state.customCategories = [...state.customCategories, newSubKey];
  await saveUserProfile(user.uid, state);
  renderCategoryControls(scope === 'tx'
    ? { txMain: currentMain, txSub: name }
    : { recMain: currentMain, recSub: name });
  input.value = '';
  showPwaToast(`已在「${currentMain}」下新增子分類「${name}」`);
}

async function renameCustomCategory(typedKey) {
  const parsed = parseTypedCategoryKey(typedKey);
  if (!parsed || !parsed.type) return;

  const { type, main: oldMain, sub: oldSub } = parsed;
  const typeLabel = getCatTypeLabel(type);
  const isSub = Boolean(oldSub);

  const nextRaw = prompt(isSub ? `請輸入「${oldMain}」的新子分類名稱：` : `請輸入新的${typeLabel}主分類名稱：`, isSub ? oldSub : oldMain);
  if (nextRaw === null) return;
  const newSegment = sanitizeCategorySegment(nextRaw);
  if (!newSegment || newSegment === (isSub ? oldSub : oldMain)) return;

  if (!isSub) {
    const conflict = [
      ...(DEFAULT_CATEGORY_TREE[type] || []).map(c => c.name),
      ...getCustomMains(type).filter(m => m !== oldMain)
    ].some(m => m.toLowerCase() === newSegment.toLowerCase());
    if (conflict) {
      alert(`${typeLabel}主分類「${newSegment}」已存在，請使用其他名稱。`);
      return;
    }

    const user = await ensureSignedIn();
    if (!user) return;

    // 同步更名 customCategories 裡的主分類與底下所有子分類
    state.customCategories = (state.customCategories || []).map(k => {
      const p = parseTypedCategoryKey(k);
      if (p && p.type === type && p.main === oldMain) {
        return makeTypedCategoryKey(type, newSegment, p.sub);
      }
      return k;
    });

    const newKey = makeTypedCategoryKey(type, newSegment, '');
    // 若使用者曾手動設定圖示（上傳圖片或自訂 Emoji），則搬移至新鍵；否則自動依新名稱配對圖示
    if (state.categoryIcons && state.categoryIcons[typedKey]) {
      const nextIcons = { ...state.categoryIcons };
      nextIcons[newKey] = nextIcons[typedKey];
      delete nextIcons[typedKey];
      state.categoryIcons = nextIcons;
    }

    const txUpdates = [];
    state.transactions.forEach(t => {
      if ((t.type === 'income' ? 'income' : 'expense') !== type) return;
      const sp = splitCategoryPath(t.category);
      if (sp.main === oldMain) {
        const nextCat = buildCategoryPath(newSegment, sp.sub);
        t.category = nextCat;
        txUpdates.push({ id: t.id, category: nextCat });
      }
    });

    const recUpdates = [];
    state.recurring.forEach(r => {
      if ((r.type === 'income' ? 'income' : 'expense') !== type) return;
      const sp = splitCategoryPath(r.category);
      if (sp.main === oldMain) {
        const nextCat = buildCategoryPath(newSegment, sp.sub);
        r.category = nextCat;
        recUpdates.push({ id: r.id, category: nextCat });
      }
    });

    ['tx', 'rec'].forEach(s => {
      if (selectedCategoriesForDelete[s].has(typedKey)) {
        selectedCategoriesForDelete[s].delete(typedKey);
        selectedCategoriesForDelete[s].add(newKey);
      }
    });

    const txMainEl = document.getElementById('categoryMain');
    const recMainEl = document.getElementById('recCategoryMain');
    const preferred = {};
    if (txMainEl && getScopeCategoryType('tx') === type && txMainEl.value === oldMain) {
      preferred.txMain = newSegment;
      preferred.txSub = document.getElementById('categorySub')?.value || '';
    }
    if (recMainEl && getScopeCategoryType('rec') === type && recMainEl.value === oldMain) {
      preferred.recMain = newSegment;
      preferred.recSub = document.getElementById('recCategorySub')?.value || '';
    }

    await saveUserProfile(user.uid, state);
    if (txUpdates.length > 0 || recUpdates.length > 0) {
      await batchUpdateCategoryMappings(txUpdates, recUpdates);
    }
    renderCategoryControls(preferred);
    render();
    showPwaToast(`已將主分類重新命名為「${newSegment}」`);
    return;
  }

  // 更名子分類
  const defMain = findDefaultMain(type, oldMain);
  const conflict = [
    ...(defMain ? defMain.subs : []),
    ...getCustomSubs(type, oldMain).filter(s => s !== oldSub)
  ].some(s => s.toLowerCase() === newSegment.toLowerCase());
  if (conflict) {
    alert(`「${oldMain}」下已存在子分類「${newSegment}」，請使用其他名稱。`);
    return;
  }

  const user = await ensureSignedIn();
  if (!user) return;

  const oldPath = buildCategoryPath(oldMain, oldSub);
  const newPath = buildCategoryPath(oldMain, newSegment);
  const newKey = makeTypedCategoryKey(type, oldMain, newSegment);

  state.customCategories = (state.customCategories || []).map(k => (k === typedKey ? newKey : k));

  const txUpdates = [];
  state.transactions.forEach(t => {
    if ((t.type === 'income' ? 'income' : 'expense') === type && t.category === oldPath) {
      t.category = newPath;
      txUpdates.push({ id: t.id, category: newPath });
    }
  });

  const recUpdates = [];
  state.recurring.forEach(r => {
    if ((r.type === 'income' ? 'income' : 'expense') === type && r.category === oldPath) {
      r.category = newPath;
      recUpdates.push({ id: r.id, category: newPath });
    }
  });

  ['tx', 'rec'].forEach(s => {
    if (selectedCategoriesForDelete[s].has(typedKey)) {
      selectedCategoriesForDelete[s].delete(typedKey);
      selectedCategoriesForDelete[s].add(newKey);
    }
  });

  const preferred = {};
  if (getScopeCategoryType('tx') === type && document.getElementById('categoryMain')?.value === oldMain && document.getElementById('categorySub')?.value === oldSub) {
    preferred.txMain = oldMain;
    preferred.txSub = newSegment;
  }
  if (getScopeCategoryType('rec') === type && document.getElementById('recCategoryMain')?.value === oldMain && document.getElementById('recCategorySub')?.value === oldSub) {
    preferred.recMain = oldMain;
    preferred.recSub = newSegment;
  }

  await saveUserProfile(user.uid, state);
  if (txUpdates.length > 0 || recUpdates.length > 0) {
    await batchUpdateCategoryMappings(txUpdates, recUpdates);
  }
  renderCategoryControls(preferred);
  render();
  showPwaToast(`已將子分類重新命名為「${newSegment}」`);
}

async function applyDeleteCategories(typedKeys) {
  const removeSet = new Set(typedKeys);
  if (removeSet.size === 0) return false;

  const parsedRemovals = Array.from(removeSet).map(parseTypedCategoryKey).filter(Boolean);
  const removedCustomMainPairs = new Set(
    parsedRemovals.filter(p => p.type && !p.sub).map(p => `${p.type}::${p.main.toLowerCase()}`)
  );

  const nextCustom = (state.customCategories || []).filter(k => {
    if (removeSet.has(k)) return false;
    const p = parseTypedCategoryKey(k);
    if (p && p.type && removedCustomMainPairs.has(`${p.type}::${p.main.toLowerCase()}`)) {
      return false;
    }
    return true;
  });

  const nextHiddenSet = new Set(state.hiddenCategories || []);
  parsedRemovals.forEach(p => {
    if (!p.type) return;
    const defMain = findDefaultMain(p.type, p.main);
    if (!defMain) return;
    if (!p.sub) {
      nextHiddenSet.add(makeTypedCategoryKey(p.type, defMain.name, ''));
    } else {
      const defSub = findDefaultSub(p.type, defMain.name, p.sub);
      if (defSub) {
        nextHiddenSet.add(makeTypedCategoryKey(p.type, defMain.name, defSub));
      }
    }
  });

  // 確保支出與收入至少各有 1 個可用主分類
  for (const t of ['expense', 'income']) {
    const remDefaultMains = (DEFAULT_CATEGORY_TREE[t] || []).filter(
      c => !nextHiddenSet.has(makeTypedCategoryKey(t, c.name, ''))
    ).length;
    const remCustomMains = nextCustom.filter(k => {
      const p = parseTypedCategoryKey(k);
      return p && p.type === t && !p.sub;
    }).length;
    if (remDefaultMains + remCustomMains < 1) {
      alert(`${getCatTypeLabel(t)}至少需保留一個主分類，無法將主分類全部刪除。`);
      return false;
    }
  }

  const user = await ensureSignedIn();
  if (!user) return false;

  state.customCategories = nextCustom;
  state.hiddenCategories = Array.from(nextHiddenSet).slice(0, 100);
  removeSet.forEach(k => {
    selectedCategoriesForDelete.tx.delete(k);
    selectedCategoriesForDelete.rec.delete(k);
  });

  await saveUserProfile(user.uid, state);
  renderCategoryControls();
  return true;
}

function formatReadableKey(typedKey) {
  const p = parseTypedCategoryKey(typedKey);
  if (!p) return typedKey;
  return p.sub ? `${p.main} › ${p.sub}` : p.main;
}

async function deleteSingleCategory(typedKey) {
  const label = formatReadableKey(typedKey);
  if (!confirm(`確定刪除分類「${label}」嗎？（已建立的歷史紀錄會保留原本的分類名稱）`)) return;
  if (await applyDeleteCategories([typedKey])) {
    showPwaToast(`已刪除分類「${label}」`);
  }
}

async function deleteSelectedCategories(scope) {
  const keys = Array.from(selectedCategoriesForDelete[scope]);
  if (keys.length === 0) return;
  const labels = keys.map(formatReadableKey);
  const preview = labels.length <= 3 ? `「${labels.join('、')}」` : `所選的 ${labels.length} 個分類`;
  if (!confirm(`確定刪除 ${preview} 嗎？（已建立的歷史紀錄會保留原本的分類名稱）`)) return;
  if (await applyDeleteCategories(keys)) {
    showPwaToast(`已刪除 ${keys.length} 個分類`);
  }
}

async function restoreDefaultCategories(scope) {
  const user = await ensureSignedIn();
  if (!user) return;

  if (!scope) {
    state.hiddenCategories = [];
  } else {
    const type = getScopeCategoryType(scope);
    const level = categoryCreatorLevel[scope] || 'main';
    const currentMain = getSelectedMainForScope(scope);
    state.hiddenCategories = (state.hiddenCategories || []).filter(k => {
      const p = parseTypedCategoryKey(k);
      if (!p || p.type !== type) return true;
      if (level === 'main') return Boolean(p.sub);
      return !(p.sub && p.main.toLowerCase() === currentMain.toLowerCase());
    });
  }

  await saveUserProfile(user.uid, state);
  renderCategoryControls();
  showPwaToast('已還原內建分類');
}

// ===== 日期與格式化工具 =====
function fmt(num) {
  return '$' + Number(num || 0).toLocaleString('en-HK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function getMonthPrefix(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function getMonthTitle(d) {
  return d.toLocaleString(getIntlLocale(activeLang), { month: 'long', year: 'numeric' });
}

function getLastDayOfMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

function shiftMonth(delta) {
  viewDate = new Date(viewDate.getFullYear(), viewDate.getMonth() + delta, 1);
  annualYear = viewDate.getFullYear();
  render();
}

function shiftYear(delta) {
  annualYear += delta;
  render();
}

function setStatsMode(mode) {
  statsMode = mode === 'month' ? 'month' : 'year';
  render();
}

function shiftStatsPeriod(delta) {
  if (statsMode === 'month') {
    shiftMonth(delta);
  } else {
    shiftYear(delta);
  }
}

let periodPickerMode = 'month'; // 'month' | 'year'
let periodPickerDraftYear = new Date().getFullYear();

function getPeriodPickerMonthLabel(m) {
  if (activeLang === 'en') {
    return new Date(2026, m - 1, 1).toLocaleDateString('en-US', { month: 'short' });
  }
  return tr('periodPickerMonthUnit', { m });
}

function getPeriodPickerYearRange(centerYear) {
  const nowYear = new Date().getFullYear();
  let minY = nowYear - 5;
  let maxY = nowYear + 1;
  (state.transactions || []).forEach(t => {
    if (typeof t?.date === 'string' && /^\d{4}-/.test(t.date)) {
      const y = parseInt(t.date.slice(0, 4), 10);
      if (y >= 1970 && y <= 2100) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  });
  if (centerYear < minY) minY = centerYear - 2;
  if (centerYear > maxY) maxY = centerYear + 1;
  const years = [];
  for (let y = maxY; y >= minY; y--) years.push(y);
  return years;
}

function renderPeriodPickerModal() {
  const isYearOnly = periodPickerMode === 'year';
  const now = new Date();
  const realYear = now.getFullYear();
  const realMonth = now.getMonth() + 1;
  const curSelYear = viewDate.getFullYear();
  const curSelMonth = viewDate.getMonth() + 1;

  const titleEl = document.getElementById('periodPickerTitle');
  if (titleEl) {
    titleEl.textContent = tr(isYearOnly ? 'periodPickerTitleYear' : 'periodPickerTitleMonth');
  }
  const headingEl = document.getElementById('periodPickerYearHeading');
  if (headingEl) {
    headingEl.textContent = tr('periodPickerYearHeading', { year: periodPickerDraftYear });
  }

  document.getElementById('periodPickerMonthSection')?.classList.toggle('view-hidden', isYearOnly);
  document.getElementById('periodPickerApplyYearBtn')?.classList.toggle('view-hidden', !isYearOnly);

  const yearGrid = document.getElementById('periodPickerYearGrid');
  if (yearGrid) {
    const years = getPeriodPickerYearRange(periodPickerDraftYear);
    yearGrid.innerHTML = years.map(y => {
      const active = y === periodPickerDraftYear;
      const dot = y === realYear ? '<span class="period-today-dot"></span>' : '';
      return `<button type="button" class="period-year-chip ${active ? 'active' : ''}" onclick="selectPeriodPickerYear(${y})">${y}${dot}</button>`;
    }).join('');
  }

  const monthGrid = document.getElementById('periodPickerMonthGrid');
  if (monthGrid && !isYearOnly) {
    monthGrid.innerHTML = Array.from({ length: 12 }, (_, idx) => {
      const m = idx + 1;
      const active = periodPickerDraftYear === curSelYear && m === curSelMonth;
      const dot = periodPickerDraftYear === realYear && m === realMonth ? '<span class="period-today-dot"></span>' : '';
      return `<button type="button" class="period-month-cell ${active ? 'active' : ''}" onclick="selectPeriodPickerMonth(${m})">${escapeHtml(getPeriodPickerMonthLabel(m))}${dot}</button>`;
    }).join('');
  }
}

function openPeriodPicker(source = 'month') {
  periodPickerMode = (source === 'stats' && statsMode === 'year') ? 'year' : 'month';
  periodPickerDraftYear = periodPickerMode === 'year' ? annualYear : viewDate.getFullYear();
  renderPeriodPickerModal();
  document.getElementById('periodPickerModal')?.classList.add('open');
}

function closePeriodPicker() {
  document.getElementById('periodPickerModal')?.classList.remove('open');
}

function handlePeriodPickerBackdrop(e) {
  if (e.target.id === 'periodPickerModal') closePeriodPicker();
}

function stepPeriodPickerYear(delta) {
  periodPickerDraftYear = Math.max(1970, Math.min(2100, periodPickerDraftYear + delta));
  renderPeriodPickerModal();
}

function selectPeriodPickerYear(y) {
  periodPickerDraftYear = y;
  if (periodPickerMode === 'year') {
    annualYear = y;
    render();
    closePeriodPicker();
  } else {
    renderPeriodPickerModal();
  }
}

function selectPeriodPickerMonth(m) {
  viewDate = new Date(periodPickerDraftYear, m - 1, 1);
  annualYear = periodPickerDraftYear;
  render();
  closePeriodPicker();
}

function confirmPeriodPickerYear() {
  annualYear = periodPickerDraftYear;
  render();
  closePeriodPicker();
}

function jumpPeriodToToday() {
  const now = new Date();
  viewDate = new Date(now.getFullYear(), now.getMonth(), 1);
  annualYear = now.getFullYear();
  render();
  closePeriodPicker();
}

function setListTab(tab) {
  listTab = tab;
  document.getElementById('tabByDate').classList.toggle('active', tab === 'date');
  document.getElementById('tabByCategory').classList.toggle('active', tab === 'category');
  render();
}

function updateCenterView() {
  document.getElementById('mainDashboardView').classList.toggle('view-hidden', centerView !== 'dashboard');
  document.getElementById('budgetPageView')?.classList.toggle('view-hidden', centerView !== 'budget');
  document.getElementById('recurringPageView').classList.toggle('view-hidden', centerView !== 'recurring');
  document.getElementById('chartPageView').classList.toggle('view-hidden', centerView !== 'chart');
  document.getElementById('annualPageView').classList.toggle('view-hidden', centerView !== 'annual');
  document.getElementById('exportPageView').classList.toggle('view-hidden', centerView !== 'export');
  document.getElementById('importPageView').classList.toggle('view-hidden', centerView !== 'import');
}

let mobilePane = 'center'; // 'center' | 'entries'

function syncMobileNavState() {
  const isMobileOverview = mobilePane === 'center' && centerView === 'dashboard';
  if (document.body) {
    document.body.dataset.mobilePane = mobilePane;
    document.body.dataset.mobileView = isMobileOverview
      ? 'overview'
      : (mobilePane === 'entries' ? 'entries' : centerView);
  }
  const btnOverview = document.getElementById('mbNavOverview');
  const btnEntries = document.getElementById('mbNavEntries');
  const btnAnnual = document.getElementById('mbNavAnnual');
  const btnMore = document.getElementById('mbNavMore');

  if (btnOverview) btnOverview.classList.toggle('active', mobilePane === 'center' && centerView === 'dashboard');
  if (btnEntries) btnEntries.classList.toggle('active', mobilePane === 'entries');
  if (btnAnnual) btnAnnual.classList.toggle('active', mobilePane === 'center' && centerView === 'annual');
  if (btnMore) {
    btnMore.classList.toggle(
      'active',
      mobilePane === 'center' && ['budget', 'recurring', 'chart', 'export', 'import'].includes(centerView)
    );
  }
}

function openMobileTab(tab) {
  closeMoreSheet();
  if (tab === 'more') {
    openMoreSheet();
    return;
  }
  if (tab === 'entries') {
    mobilePane = 'entries';
    syncMobileNavState();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  mobilePane = 'center';
  if (tab === 'annual') {
    focusSection('annual');
  } else {
    focusSection('overview');
  }
}

function setQuickFilter(filter) {
  rightFilter = filter;
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
  if (filter === 'expense') document.getElementById('navExpenses')?.classList.add('active');
  else if (filter === 'income') document.getElementById('navIncomes')?.classList.add('active');
  else document.getElementById('navOverview')?.classList.add('active');
  render();
}

function openMoreSheet() {
  const sheet = document.getElementById('mobileMoreSheet');
  if (sheet) sheet.classList.add('open');
}

function closeMoreSheet() {
  const sheet = document.getElementById('mobileMoreSheet');
  if (sheet) sheet.classList.remove('open');
}

function handleMoreBackdropClick(e) {
  if (e.target.id === 'mobileMoreSheet') closeMoreSheet();
}

function runMoreAction(action) {
  closeMoreSheet();
  if (action === 'budget') {
    editBudget();
  } else if (action === 'name') {
    openNameModal(false);
  } else if (action === 'install') {
    handleInstallPwa();
  } else if (['recurring', 'chart', 'export', 'import'].includes(action)) {
    mobilePane = 'center';
    focusSection(action);
  }
}

function scrollCenterPaneTop() {
  const center = document.querySelector('.center-pane');
  if (center && window.innerWidth > 1100) {
    center.scrollTo({ top: 0, behavior: 'smooth' });
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function focusSection(target) {
  document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));

  if (target === 'budget') {
    mobilePane = 'center';
    centerView = 'budget';
    document.getElementById('navBudgets')?.classList.add('active');
    const budgetInput = document.getElementById('budgetAmountInput');
    if (budgetInput) budgetInput.value = String(state.budget ?? 0);
    updateCenterView();
    syncMobileNavState();
    render();
    scrollCenterPaneTop();
    return;
  }

  if (target === 'recurring') {
    mobilePane = 'center';
    centerView = 'recurring';
    document.getElementById('navPlanning').classList.add('active');
    updateCenterView();
    syncMobileNavState();
    renderCategoryControls();
    render();
    scrollCenterPaneTop();
    return;
  }

  if (target === 'chart') {
    mobilePane = 'center';
    centerView = 'chart';
    document.getElementById('navChart').classList.add('active');
    updateCenterView();
    syncMobileNavState();
    render();
    scrollCenterPaneTop();
    return;
  }

  if (target === 'annual') {
    mobilePane = 'center';
    centerView = 'annual';
    document.getElementById('navAnnual').classList.add('active');
    updateCenterView();
    syncMobileNavState();
    render();
    scrollCenterPaneTop();
    return;
  }

  if (target === 'export') {
    mobilePane = 'center';
    centerView = 'export';
    document.getElementById('navExport').classList.add('active');
    updateCenterView();
    syncMobileNavState();
    scrollCenterPaneTop();
    return;
  }

  if (target === 'import') {
    mobilePane = 'center';
    centerView = 'import';
    document.getElementById('navImport').classList.add('active');
    updateCenterView();
    syncMobileNavState();
    updateDataManageButtons();
    scrollCenterPaneTop();
    return;
  }

  centerView = 'dashboard';
  updateCenterView();

  if (target === 'overview') {
    mobilePane = 'center';
    document.getElementById('navOverview').classList.add('active');
    rightFilter = 'all';
    syncMobileNavState();
    render();
    scrollCenterPaneTop();
  } else if (target === 'expenses') {
    if (window.innerWidth <= 768) mobilePane = 'entries';
    document.getElementById('navExpenses').classList.add('active');
    rightFilter = 'expense';
    syncMobileNavState();
    render();
    if (window.innerWidth > 1100) {
      document.getElementById('txScroll')?.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (window.innerWidth > 768) {
      document.getElementById('txScroll')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  } else if (target === 'incomes') {
    if (window.innerWidth <= 768) mobilePane = 'entries';
    document.getElementById('navIncomes').classList.add('active');
    rightFilter = 'income';
    syncMobileNavState();
    render();
    if (window.innerWidth > 1100) {
      document.getElementById('txScroll')?.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (window.innerWidth > 768) {
      document.getElementById('txScroll')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }
}

function syncTxModalModeUI(isEdit) {
  const titleEl = document.getElementById('txModalTitle');
  const submitBtn = document.getElementById('txSubmitBtn');
  const deleteBtn = document.getElementById('txEditDeleteBtn');
  if (titleEl) titleEl.textContent = isEdit ? tr('txModalEdit') : tr('txModalAdd');
  if (submitBtn) submitBtn.textContent = isEdit ? tr('updateRecord') : tr('saveRecord');
  if (deleteBtn) deleteBtn.classList.toggle('view-hidden', !isEdit);
}

function openModal(defaultType) {
  editingTxId = null;
  syncTxModalModeUI(false);
  toggleCategoryCreator('tx', false);
  const resolvedType = defaultType || (rightFilter === 'income' ? 'income' : 'expense');
  setModalType(resolvedType);
  document.getElementById('amount').value = '';
  document.getElementById('note').value = '';
  const now = new Date();
  const prefix = getMonthPrefix(viewDate);
  const todayPrefix = getMonthPrefix(now);
  document.getElementById('date').value = prefix === todayPrefix
    ? now.toISOString().slice(0, 10)
    : `${prefix}-01`;
  document.getElementById('txModal').classList.add('open');
  setTimeout(() => document.getElementById('amount').focus(), 60);
}

function openEditTxModal(txId) {
  const tx = (state.transactions || []).find(t => t.id === txId);
  if (!tx) return;

  editingTxId = tx.id;
  syncTxModalModeUI(true);
  toggleCategoryCreator('tx', false);

  const txType = normalizeCatType(tx.type);
  const typeInput = document.getElementById('type');
  if (typeInput) typeInput.value = txType;
  document.getElementById('optExpense')?.classList.toggle('active', txType === 'expense');
  document.getElementById('optIncome')?.classList.toggle('active', txType === 'income');

  const { main, sub } = splitCategoryPath(tx.category || (txType === 'income' ? 'Other Income' : 'Other'));
  selectedCategoriesForDelete.tx.clear();
  renderCategoryControls({
    txMain: main || (txType === 'income' ? 'Other Income' : 'Other'),
    txSub: translateSubToEnglish(sub) || '',
    ensureTxCategory: true
  });

  document.getElementById('amount').value = String(tx.amount ?? '');
  document.getElementById('date').value = tx.date || new Date().toISOString().slice(0, 10);
  document.getElementById('note').value = tx.note || '';
  document.getElementById('txModal').classList.add('open');
  setTimeout(() => document.getElementById('amount').focus(), 60);
}

async function deleteEditingTx() {
  if (!editingTxId) return;
  if (!confirm('確定要刪除這筆紀錄嗎？')) return;
  const targetId = editingTxId;
  const user = await ensureSignedIn();
  if (!user) return;
  await removeTransaction(targetId);
  closeModal();
  showPwaToast('已刪除紀錄');
}

function closeModal() {
  editingTxId = null;
  syncTxModalModeUI(false);
  toggleCategoryCreator('tx', false);
  document.getElementById('txModal').classList.remove('open');
}

function handleBackdropClick(e) {
  if (e.target.id === 'txModal') closeModal();
}

function setModalType(type) {
  const nextType = normalizeCatType(type);
  const typeInput = document.getElementById('type');
  const prevType = normalizeCatType(typeInput?.value);
  const mainEl = document.getElementById('categoryMain');
  const subEl = document.getElementById('categorySub');
  if (!editingTxId && mainEl && mainEl.value && prevType !== nextType) {
    lastSelectedTxCategory[prevType] = {
      main: mainEl.value,
      sub: subEl ? subEl.value : ''
    };
  }

  if (typeInput) typeInput.value = nextType;
  document.getElementById('optExpense')?.classList.toggle('active', nextType === 'expense');
  document.getElementById('optIncome')?.classList.toggle('active', nextType === 'income');

  selectedCategoriesForDelete.tx.clear();
  const saved = lastSelectedTxCategory[nextType] || {};
  renderCategoryControls({
    txMain: saved.main,
    txSub: saved.sub
  });
}

let lastBudgetPageMetrics = { expense: 0, income: 0 };

function editBudget() {
  focusSection('budget');
}

function selectBudgetPreset(amount) {
  const input = document.getElementById('budgetAmountInput');
  if (!input) return;
  input.value = String(amount);
  updateBudgetLivePreview();
}

function updateBudgetLivePreview() {
  const input = document.getElementById('budgetAmountInput');
  const previewEl = document.getElementById('budgetPreviewNote');
  const raw = input ? parseFloat(input.value) : NaN;
  const val = !isNaN(raw) && raw >= 0 ? raw : state.budget;

  document.querySelectorAll('#budgetPresetRow .budget-preset-chip').forEach(btn => {
    const presetVal = parseFloat(btn.getAttribute('data-preset'));
    btn.classList.toggle('active', !isNaN(raw) && Math.abs(raw - presetVal) < 0.001);
  });

  if (previewEl) {
    const { expense, income } = lastBudgetPageMetrics;
    const avail = val + income - expense;
    const pct = val > 0 ? Math.round((expense / val) * 100) : (expense > 0 ? 100 : 0);
    previewEl.textContent = tr('budgetPreviewLine', {
      avail: fmt(avail),
      pct
    });
  }
}

function renderBudgetPage({ monthTitle, monthPrefix, elapsedDays, remainingDays, expense, income, available, catEntries }) {
  lastBudgetPageMetrics = { expense, income };

  const monthLabelEl = document.getElementById('budgetMonthLabel');
  if (monthLabelEl) {
    monthLabelEl.textContent = monthTitle || monthPrefix;
  }

  const budgetVal = Number(state.budget) || 0;
  const usedPct = budgetVal > 0 ? Math.round((expense / budgetVal) * 100) : (expense > 0 ? 100 : 0);
  const meterPct = budgetVal > 0 ? Math.min((expense / budgetVal) * 100, 100) : (expense > 0 ? 100 : 0);
  const isOverBudget = budgetVal > 0 ? expense > budgetVal : expense > 0;
  const isWarnBudget = !isOverBudget && usedPct >= 80;

  const badgeEl = document.getElementById('budgetUsageBadge');
  if (badgeEl) {
    badgeEl.textContent = isOverBudget
      ? tr('budgetOverBadge', { pct: usedPct })
      : tr('budgetUsageBadge', { pct: usedPct });
    badgeEl.classList.toggle('over', isOverBudget);
  }

  const heroAvailEl = document.getElementById('budgetHeroAvail');
  if (heroAvailEl) {
    heroAvailEl.textContent = tr('leftToSpend', { amt: fmt(available) });
    heroAvailEl.classList.toggle('over', available < 0);
  }

  const meterFill = document.getElementById('budgetMeterFill');
  if (meterFill) {
    meterFill.style.width = `${meterPct}%`;
    meterFill.classList.toggle('empty', meterPct <= 0);
    meterFill.classList.toggle('warn', isWarnBudget);
    meterFill.classList.toggle('over', isOverBudget);
  }

  const perDaySpent = expense / Math.max(elapsedDays, 1);
  const perDayLeft = remainingDays > 0 ? Math.max(available, 0) / remainingDays : Math.max(available, 0);

  const heroSubEl = document.getElementById('budgetHeroSub');
  if (heroSubEl) {
    heroSubEl.textContent = tr('paceText', {
      spent: fmt(perDaySpent),
      left: fmt(perDayLeft)
    });
  }

  const capEl = document.getElementById('budgetKpiCap');
  if (capEl) capEl.textContent = fmt(budgetVal);

  const spentEl = document.getElementById('budgetKpiSpent');
  if (spentEl) spentEl.textContent = fmt(expense);

  const remainEl = document.getElementById('budgetKpiRemain');
  if (remainEl) {
    remainEl.textContent = fmt(available);
    remainEl.className = 'budget-kpi-val ' + (available < 0 ? 'neg' : 'pos');
  }

  const dailyEl = document.getElementById('budgetKpiDaily');
  if (dailyEl) dailyEl.textContent = fmt(perDayLeft);

  const dailySubEl = document.getElementById('budgetKpiDailySub');
  if (dailySubEl) {
    dailySubEl.textContent = tr('budgetDailySub', { spent: fmt(perDaySpent) });
  }

  const inputEl = document.getElementById('budgetAmountInput');
  if (inputEl && document.activeElement !== inputEl) {
    inputEl.value = String(budgetVal);
  }
  updateBudgetLivePreview();

  const catListEl = document.getElementById('budgetCategoryList');
  if (catListEl) {
    if (!catEntries || catEntries.length === 0) {
      catListEl.innerHTML = `<div class="empty-msg" style="padding:14px 8px;">${escapeHtml(tr('budgetCatEmpty'))}</div>`;
    } else {
      catListEl.innerHTML = catEntries.map(([cat, amt], idx) => {
        const shareOfBudget = budgetVal > 0 ? Math.round((amt / budgetVal) * 100) : 100;
        const barWidth = Math.min(Math.max(shareOfBudget, amt > 0 ? 3 : 0), 100);
        const color = PIE_COLORS[idx % PIE_COLORS.length];
        return `
          <div class="budget-cat-row">
            <div class="budget-cat-row-top">
              <span class="budget-cat-name">
                ${renderMainCatIconHtml('expense', cat)}
                <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(cat)}</span>
              </span>
              <span class="budget-cat-meta">
                <span class="budget-cat-amt">-${fmt(amt)}</span>
                <span class="budget-cat-pct">${escapeHtml(tr('budgetCatOfBudget', { pct: shareOfBudget }))}</span>
              </span>
            </div>
            <div class="budget-cat-bar-track">
              <div class="budget-cat-bar-fill" style="width:${barWidth}%; background:${color};"></div>
            </div>
          </div>
        `;
      }).join('');
    }
  }
}

function getLocalDateString(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getRecurringStartDateStr(item) {
  if (item && typeof item.createdAt === 'string' && item.createdAt.trim()) {
    const parsed = new Date(item.createdAt);
    if (!Number.isNaN(parsed.getTime())) {
      return getLocalDateString(parsed);
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(item.createdAt)) {
      return item.createdAt.slice(0, 10);
    }
  }
  return getLocalDateString(new Date());
}

function isRecurringApplicableForMonth(item, year, monthIdx, monthPrefix) {
  const dueDay = Math.min(Number(item?.dayOfMonth) || 1, getLastDayOfMonth(year, monthIdx));
  const dueDateStr = `${monthPrefix}-${String(dueDay).padStart(2, '0')}`;
  return dueDateStr >= getRecurringStartDateStr(item);
}

async function processRecurringForViewMonth() {
  if (!currentUser || !recurringLoaded) return;
  const now = new Date();
  const todayStr = getLocalDateString(now);
  const currentMonthPrefix = getMonthPrefix(now);
  const year = viewDate.getFullYear();
  const monthIdx = viewDate.getMonth();
  const monthPrefix = getMonthPrefix(viewDate);
  const lastDay = getLastDayOfMonth(year, monthIdx);

  // 僅處理「當月」的定期收支，絕不補入過去月份或未來月份
  if (monthPrefix !== currentMonthPrefix) return;

  const uid = currentUser.uid;

  for (const item of state.recurring) {
    const dueDay = Math.min(Number(item.dayOfMonth) || 1, lastDay);
    const dueDateStr = `${monthPrefix}-${String(dueDay).padStart(2, '0')}`;
    const startDateStr = getRecurringStartDateStr(item);

    // 當月內亦僅於規則建立當日及之後的到期日自動入帳，不回溯建立前日期
    if (dueDateStr < startDateStr || dueDateStr > todayStr) continue;

    const generatedList = Array.isArray(item.generatedMonths)
      ? [...item.generatedMonths]
      : (item.lastGeneratedMonth ? [item.lastGeneratedMonth] : []);
    const postKey = `${uid}:${item.id}:${monthPrefix}`;

    if (generatedList.includes(monthPrefix) || postingRecurringKeys.has(postKey)) continue;

    postingRecurringKeys.add(postKey);
    const nextGenerated = [...generatedList, monthPrefix];
    const recType = item.type === 'income' ? 'income' : 'expense';
    const expectedNote = `${item.name}（定期）`;

    // 防重複保護：若本月同日已存在相同定期紀錄，僅補齊 generatedMonths 不重複建立
    const alreadyExists = (state.transactions || []).some(
      t =>
        t.source === 'recurring' &&
        t.type === recType &&
        t.date === dueDateStr &&
        String(t.note || '').trim() === expectedNote
    );

    item.generatedMonths = nextGenerated;
    item.lastGeneratedMonth = monthPrefix;

    try {
      if (!alreadyExists) {
        await createTransaction(uid, {
          type: recType,
          amount: item.amount,
          category: item.category,
          date: dueDateStr,
          note: expectedNote,
          isRecurring: true,
          source: 'recurring'
        });
      }
      await updateRecurringRule(item.id, {
        generatedMonths: nextGenerated,
        lastGeneratedMonth: monthPrefix
      });
    } catch (err) {
      postingRecurringKeys.delete(postKey);
      console.error('Failed to auto-post recurring item:', err);
    }
  }
}

function parseNoteAndTags(rawNote) {
  const text = String(rawNote || '').trim();
  if (!text) return { tags: [], cleanNote: '' };
  const tags = [];
  const rest = [];
  text.split(/\s+/).forEach(tok => {
    if (/^#[^\s#]+$/.test(tok)) tags.push(tok);
    else rest.push(tok);
  });
  return { tags, cleanNote: rest.join(' ') };
}

function getThemePieHoleColor(canvasId) {
  const varName = canvasId === 'annualPieChart' ? '--bg-row' : '--bg-panel';
  try {
    const val = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
    if (val) return val;
  } catch {}
  return resolveEffectiveTheme() === 'light'
    ? (canvasId === 'annualPieChart' ? '#faf6ee' : '#ffffff')
    : (canvasId === 'annualPieChart' ? '#222630' : '#1c1f27');
}

function drawPieChart(catEntries, totalExpense, canvasId = 'pieChart', holeColor) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const isLight = resolveEffectiveTheme() === 'light';
  const resolvedHole = holeColor || getThemePieHoleColor(canvasId);

  if (!catEntries.length || totalExpense <= 0) {
    canvas.style.display = 'none';
    return;
  }

  const isNarrow = typeof window !== 'undefined' && window.innerWidth <= 768;
  const cssSize = isNarrow ? 200 : 220;
  const dpr = Math.max((typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1, 2);

  canvas.style.display = 'block';
  canvas.style.width = `${cssSize}px`;
  canvas.style.height = `${cssSize}px`;
  const targetPx = Math.round(cssSize * dpr);
  if (canvas.width !== targetPx || canvas.height !== targetPx) {
    canvas.width = targetPx;
    canvas.height = targetPx;
  }

  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, cssSize, cssSize);
  ctx.lineJoin = 'round';

  const cx = cssSize / 2;
  const cy = cssSize / 2;
  const outerR = cssSize / 2 - 8;
  const innerR = outerR * 0.62;
  const borderColor = isLight ? '#18181b' : '#3a3f4b';
  const labelColor = isLight ? '#18181b' : '#ffffff';
  const amountColor = isLight ? '#e11d48' : '#f43f5e';

  let startAngle = -Math.PI / 2;
  catEntries.forEach(([, amt], idx) => {
    const slice = (amt / totalExpense) * Math.PI * 2;
    if (slice <= 0) return;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, outerR, startAngle, startAngle + slice);
    ctx.closePath();
    ctx.fillStyle = PIE_COLORS[idx % PIE_COLORS.length];
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = resolvedHole;
    ctx.stroke();
    startAngle += slice;
  });

  // Crisp outer ring border
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.lineWidth = 2;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  // Spacious center donut hole
  ctx.beginPath();
  ctx.arc(cx, cy, innerR, 0, Math.PI * 2);
  ctx.fillStyle = resolvedHole;
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = borderColor;
  ctx.stroke();

  // Razor-sharp center typography with auto-fit width protection
  const maxTextWidth = innerR * 1.72;
  const fontStack = '-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang TC", "Noto Sans TC", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  const centerTitle = canvasId === 'annualPieChart' && statsMode === 'year'
    ? tr('yearTotalExpense')
    : tr('expensesLabel');
  ctx.fillStyle = labelColor;
  ctx.font = `800 13px ${fontStack}`;
  ctx.fillText(centerTitle, cx, cy - 18, maxTextWidth);

  const amtText = totalExpense >= 10000
    ? `$${Math.round(totalExpense).toLocaleString('en-US')}`
    : fmt(totalExpense);
  let amtSize = cssSize >= 210 ? 19 : 17;
  ctx.font = `900 ${amtSize}px ${fontStack}`;
  while (ctx.measureText(amtText).width > maxTextWidth && amtSize > 12) {
    amtSize -= 1;
    ctx.font = `900 ${amtSize}px ${fontStack}`;
  }
  ctx.fillStyle = amountColor;
  ctx.fillText(amtText, cx, cy + 4, maxTextWidth);

  ctx.fillStyle = labelColor;
  ctx.globalAlpha = isLight ? 0.72 : 0.88;
  ctx.font = `700 11px ${fontStack}`;
  ctx.fillText(tr('mainCatCount', { n: catEntries.length }), cx, cy + 25, maxTextWidth);
  ctx.globalAlpha = 1;
}

function renderAnnualView(now) {
  // 側邊欄「統計」始終顯示目前檢視年份的年度結餘
  const yearPrefix = `${annualYear}-`;
  const yearTx = state.transactions.filter(t => typeof t.date === 'string' && t.date.startsWith(yearPrefix));
  const yearIncome = yearTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const yearExpense = yearTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const yearNet = yearIncome - yearExpense;

  const sideAnnualNet = document.getElementById('sideAnnualNet');
  if (sideAnnualNet) {
    sideAnnualNet.textContent = `${yearNet < 0 ? '-' : ''}${fmt(Math.abs(yearNet))}`;
    sideAnnualNet.className = 'nav-amt ' + (yearNet < 0 ? 'neg' : 'pos');
  }

  const isMonthMode = statsMode === 'month';
  document.getElementById('statsModeMonth')?.classList.toggle('active', isMonthMode);
  document.getElementById('statsModeYear')?.classList.toggle('active', !isMonthMode);

  const periodLabelEl = document.getElementById('annualYearLabel');
  if (!periodLabelEl) return;

  const periodIconEl = document.getElementById('statsPeriodIcon');
  const incomeLabelEl = document.getElementById('statsIncomeLabel');
  const expenseLabelEl = document.getElementById('statsExpenseLabel');
  const netLabelEl = document.getElementById('statsNetLabel');
  const trendTitleEl = document.getElementById('statsTrendTitle');
  const catTitleEl = document.getElementById('statsCatTitle');

  let periodTx;
  let periodIncome;
  let periodExpense;
  let periodNet;
  let avgIncomeSub;
  let avgExpenseSub;
  let emptyPeriodText;
  let emptyCatText;
  let savingsLabel;
  let barsData = [];

  if (isMonthMode) {
    const monthPrefix = getMonthPrefix(viewDate);
    const monthTitle = getMonthTitle(viewDate);
    const daysInMonth = getLastDayOfMonth(viewDate.getFullYear(), viewDate.getMonth());
    const isCurrentMonth = monthPrefix === getMonthPrefix(now);
    const elapsedDays = isCurrentMonth ? Math.max(now.getDate(), 1) : daysInMonth;

    periodTx = state.transactions.filter(t => typeof t.date === 'string' && t.date.startsWith(monthPrefix));
    periodIncome = periodTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    periodExpense = periodTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    periodNet = periodIncome - periodExpense;

    if (periodIconEl) periodIconEl.textContent = '📅';
    periodLabelEl.textContent = tr('monthStatsTitle', { month: monthTitle });
    if (incomeLabelEl) incomeLabelEl.textContent = tr('monthTotalIncome');
    if (expenseLabelEl) expenseLabelEl.textContent = tr('monthTotalExpense');
    if (netLabelEl) netLabelEl.textContent = tr('monthNet');
    if (trendTitleEl) trendTitleEl.textContent = tr('trendTitleMonth');
    if (catTitleEl) catTitleEl.textContent = tr('catTitleMonth');

    avgIncomeSub = isCurrentMonth
      ? tr('dayAvgPartial', { n: elapsedDays, amt: fmt(periodIncome / elapsedDays) })
      : tr('dayAvgFull', { n: daysInMonth, amt: fmt(periodIncome / elapsedDays) });
    avgExpenseSub = isCurrentMonth
      ? tr('dayAvgPartial', { n: elapsedDays, amt: fmt(periodExpense / elapsedDays) })
      : tr('dayAvgFull', { n: daysInMonth, amt: fmt(periodExpense / elapsedDays) });
    emptyPeriodText = tr('ratioEmptyMonth');
    emptyCatText = tr('noExpenseCatPeriod', { period: monthTitle });
    savingsLabel = tr('monthSavingsRate');

    const weekRanges = [
      { start: 1, end: 7, label: '1–7' },
      { start: 8, end: 14, label: '8–14' },
      { start: 15, end: 21, label: '15–21' },
      { start: 22, end: 28, label: '22–28' }
    ];
    if (daysInMonth > 28) {
      weekRanges.push({ start: 29, end: daysInMonth, label: `29–${daysInMonth}` });
    }
    barsData = weekRanges.map(w => {
      let inc = 0;
      let exp = 0;
      periodTx.forEach(t => {
        const dayNum = parseInt(String(t.date || '').slice(8, 10), 10);
        if (dayNum >= w.start && dayNum <= w.end) {
          if (t.type === 'income') inc += t.amount;
          else if (t.type === 'expense') exp += t.amount;
        }
      });
      return {
        label: w.label,
        inc,
        exp,
        tip: `${monthPrefix} (${w.label}) | ${tr('incomeLabel')} ${fmt(inc)} | ${tr('expensesLabel')} ${fmt(exp)}`
      };
    });
  } else {
    periodTx = yearTx;
    periodIncome = yearIncome;
    periodExpense = yearExpense;
    periodNet = yearNet;

    if (periodIconEl) periodIconEl.textContent = '📆';
    periodLabelEl.textContent = tr('yearStatsTitle', { year: annualYear });
    if (incomeLabelEl) incomeLabelEl.textContent = tr('yearTotalIncome');
    if (expenseLabelEl) expenseLabelEl.textContent = tr('yearTotalExpense');
    if (netLabelEl) netLabelEl.textContent = tr('yearNet');
    if (trendTitleEl) trendTitleEl.textContent = tr('trendTitleYear');
    if (catTitleEl) catTitleEl.textContent = tr('catTitleYear');

    const monthsDiv = annualYear === now.getFullYear() ? Math.max(now.getMonth() + 1, 1) : 12;
    avgIncomeSub = annualYear === now.getFullYear()
      ? tr('monthAvgPartial', { n: monthsDiv, amt: fmt(periodIncome / monthsDiv) })
      : tr('monthAvgFull', { amt: fmt(periodIncome / monthsDiv) });
    avgExpenseSub = annualYear === now.getFullYear()
      ? tr('monthAvgPartial', { n: monthsDiv, amt: fmt(periodExpense / monthsDiv) })
      : tr('monthAvgFull', { amt: fmt(periodExpense / monthsDiv) });
    emptyPeriodText = tr('ratioEmptyYear');
    emptyCatText = tr('noExpenseCatPeriod', { period: String(annualYear) });
    savingsLabel = tr('yearSavingsRate');

    const monthlyInc = Array(12).fill(0);
    const monthlyExp = Array(12).fill(0);
    periodTx.forEach(t => {
      const m = parseInt(t.date.slice(5, 7), 10) - 1;
      if (m >= 0 && m < 12) {
        if (t.type === 'income') monthlyInc[m] += t.amount;
        else if (t.type === 'expense') monthlyExp[m] += t.amount;
      }
    });
    barsData = Array.from({ length: 12 }, (_, idx) => ({
      label: String(idx + 1),
      inc: monthlyInc[idx],
      exp: monthlyExp[idx],
      tip: `${annualYear}-${String(idx + 1).padStart(2, '0')} | ${tr('incomeLabel')} ${fmt(monthlyInc[idx])} | ${tr('expensesLabel')} ${fmt(monthlyExp[idx])}`
    }));
  }

  document.getElementById('annualIncome').textContent = fmt(periodIncome);
  document.getElementById('annualIncomeAvg').textContent = avgIncomeSub;

  document.getElementById('annualExpense').textContent = fmt(periodExpense);
  document.getElementById('annualExpenseAvg').textContent = avgExpenseSub;

  const netEl = document.getElementById('annualNet');
  netEl.textContent = `${periodNet < 0 ? '-' : '+'}${fmt(Math.abs(periodNet))}`;
  netEl.className = 'annual-kpi-val ' + (periodNet < 0 ? 'neg' : 'pos');
  document.getElementById('annualTxCount').textContent = tr('recordCount', { n: periodTx.length });

  const flowTotal = periodExpense + periodIncome;
  const expFlowPct = flowTotal > 0 ? (periodExpense / flowTotal) * 100 : 0;
  const incFlowPct = flowTotal > 0 ? (periodIncome / flowTotal) * 100 : 0;

  document.getElementById('annualExpenseShareBar').style.width = `${expFlowPct}%`;
  document.getElementById('annualIncomeShareBar').style.width = `${incFlowPct}%`;

  const headlineEl = document.getElementById('annualRatioHeadline');
  if (flowTotal <= 0) {
    headlineEl.textContent = emptyPeriodText;
  } else {
    headlineEl.textContent = tr('ratioHeadline', { exp: expFlowPct.toFixed(1), inc: incFlowPct.toFixed(1) });
  }

  const expToIncText = periodIncome > 0
    ? `${((periodExpense / periodIncome) * 100).toFixed(1)}%`
    : (periodExpense > 0 ? tr('noIncomeYet') : '0.0%');
  const expToIncClass = periodIncome > 0 && periodExpense > periodIncome ? 'neg' : 'blue';

  const savingsRate = periodIncome > 0 ? ((periodIncome - periodExpense) / periodIncome) * 100 : null;
  const savingsText = savingsRate === null ? '—' : `${savingsRate.toFixed(1)}%`;
  const savingsClass = savingsRate !== null && savingsRate < 0 ? 'neg' : 'pos';

  document.getElementById('annualRatioMetrics').innerHTML = `
    <div class="ratio-metric-box">
      <span>${escapeHtml(tr('expenseShareLabel'))}</span>
      <strong class="neg">${expFlowPct.toFixed(1)}%</strong>
    </div>
    <div class="ratio-metric-box">
      <span>${escapeHtml(tr('incomeShareLabel'))}</span>
      <strong class="pos">${incFlowPct.toFixed(1)}%</strong>
    </div>
    <div class="ratio-metric-box">
      <span>${escapeHtml(tr('expToIncRatio'))}</span>
      <strong class="${expToIncClass}">${escapeHtml(expToIncText)}</strong>
    </div>
    <div class="ratio-metric-box">
      <span>${escapeHtml(savingsLabel)}</span>
      <strong class="${savingsClass}">${savingsText}</strong>
    </div>
  `;

  const barsEl = document.getElementById('annualMonthlyBars');
  const maxBarVal = Math.max(...barsData.map(b => Math.max(b.inc, b.exp)), 1);
  if (barsEl) {
    barsEl.style.gridTemplateColumns = `repeat(${barsData.length}, minmax(0, 1fr))`;
    barsEl.innerHTML = barsData.map(b => {
      const incH = b.inc > 0 ? Math.max(Math.round((b.inc / maxBarVal) * 64), 3) : 2;
      const expH = b.exp > 0 ? Math.max(Math.round((b.exp / maxBarVal) * 64), 3) : 2;
      return `
        <div class="monthly-col" title="${escapeHtml(b.tip)}">
          <div class="monthly-pair">
            <div class="monthly-bar inc" style="height:${incH}px; opacity:${b.inc > 0 ? 1 : 0.2};"></div>
            <div class="monthly-bar exp" style="height:${expH}px; opacity:${b.exp > 0 ? 1 : 0.2};"></div>
          </div>
          <span class="monthly-lbl">${escapeHtml(b.label)}</span>
        </div>
      `;
    }).join('');
  }

  const { mainEntries: periodCatEntries, subMap: periodSubMap } = aggregateExpenseByMainAndSub(
    periodTx.filter(t => t.type === 'expense')
  );

  document.getElementById('annualCatTotalLabel').textContent =
    periodCatEntries.length > 0 ? tr('mainCatCount', { n: periodCatEntries.length }) : tr('noExpenseYet');

  drawPieChart(periodCatEntries, periodExpense, 'annualPieChart');

  const annualCatEl = document.getElementById('annualCategorySummary');
  if (periodCatEntries.length === 0) {
    annualCatEl.innerHTML = `<div class="empty-msg">${escapeHtml(emptyCatText)}</div>`;
  } else {
    annualCatEl.innerHTML = periodCatEntries.map(([mainCat, amt], idx) => {
      const pct = periodExpense > 0 ? (amt / periodExpense) * 100 : 0;
      const color = PIE_COLORS[idx % PIE_COLORS.length];
      const subBreakdownHtml = renderSubBreakdownHtml(periodSubMap[mainCat]);
      return `
        <div class="annual-cat-item">
          <div class="annual-cat-top">
            <span><span class="pie-dot" style="background:${color};"></span>${renderMainCatIconHtml('expense', mainCat)}<strong>${escapeHtml(mainCat)}</strong></span>
            <span style="font-variant-numeric:tabular-nums; font-weight:700;">${fmt(amt)} <span style="color:var(--text-mute);">(${pct.toFixed(1)}%)</span></span>
          </div>
          <div class="annual-cat-track">
            <div class="annual-cat-fill" style="width:${pct.toFixed(1)}%; background:${color};"></div>
          </div>
          ${subBreakdownHtml}
        </div>
      `;
    }).join('');
  }
}

function aggregateExpenseByMainAndSub(txList) {
  const mainTotals = {};
  const subMap = {};
  (txList || []).forEach(t => {
    const { main, sub } = splitCategoryPath(t.category);
    const mainKey = main || 'Other';
    const subKey = translateSubToEnglish(sub);
    mainTotals[mainKey] = (mainTotals[mainKey] || 0) + t.amount;
    if (subKey) {
      if (!subMap[mainKey]) subMap[mainKey] = {};
      subMap[mainKey][subKey] = (subMap[mainKey][subKey] || 0) + t.amount;
    }
  });
  const mainEntries = Object.entries(mainTotals).sort((a, b) => b[1] - a[1]);
  return { mainEntries, subMap };
}

function renderSubBreakdownHtml(subsObj) {
  if (!subsObj) return '';
  const entries = Object.entries(subsObj).sort((a, b) => b[1] - a[1]);
  if (entries.length === 0) return '';
  const parts = entries.map(([subName, subAmt]) => `${escapeHtml(translateSubToEnglish(subName))} ${fmt(subAmt)}`);
  return `<div class="cat-sub-breakdown">↳ ${parts.join(' · ')}</div>`;
}

function render() {
  void processRecurringForViewMonth();

  const now = new Date();
  renderAnnualView(now);
  updateDataManageButtons();

  const year = viewDate.getFullYear();
  const monthIdx = viewDate.getMonth();
  const monthPrefix = getMonthPrefix(viewDate);
  const isCurrentMonth = monthPrefix === getMonthPrefix(now);
  const daysInMonth = getLastDayOfMonth(year, monthIdx);
  const elapsedDays = isCurrentMonth ? Math.max(now.getDate(), 1) : daysInMonth;
  const remainingDays = isCurrentMonth ? Math.max(daysInMonth - now.getDate(), 0) : 0;

  const monthTitle = getMonthTitle(viewDate);
  document.getElementById('currentMonthLabel').textContent = monthTitle;
  const mobileMonthEl = document.getElementById('mobileMonthLabel');
  if (mobileMonthEl) mobileMonthEl.textContent = monthTitle;

  const pill = document.getElementById('monthFilterPill');
  if (rightFilter === 'expense') {
    pill.textContent = tr('pillExpense');
    pill.className = 'filter-pill expense';
  } else if (rightFilter === 'income') {
    pill.textContent = tr('pillIncome');
    pill.className = 'filter-pill income';
  } else {
    pill.textContent = tr('pillAll');
    pill.className = 'filter-pill';
  }

  document.getElementById('mFilterAll')?.classList.toggle('active', rightFilter === 'all');
  document.getElementById('mFilterExpense')?.classList.toggle('active', rightFilter === 'expense');
  document.getElementById('mFilterIncome')?.classList.toggle('active', rightFilter === 'income');

  document.getElementById('budgetCapText').textContent = tr('budgetCap', { amt: fmt(state.budget) });
  const mobileMoreBudgetSub = document.getElementById('mobileMoreBudgetSub');
  if (mobileMoreBudgetSub) mobileMoreBudgetSub.textContent = tr('moreBudgetSub', { amt: fmt(state.budget) });

  const monthTx = state.transactions.filter(t => typeof t.date === 'string' && t.date.startsWith(monthPrefix));
  const mobileQuickEntriesLabel = document.getElementById('mobileQuickEntriesLabel');
  if (mobileQuickEntriesLabel) {
    mobileQuickEntriesLabel.textContent = tr('viewMonthEntries', { count: monthTx.length });
  }
  syncMobileNavState();
  const expense = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const income = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const available = state.budget + income - expense;

  const sideRemain = document.getElementById('sideRemain');
  sideRemain.textContent = fmt(available);
  sideRemain.className = 'nav-amt ' + (available < 0 ? 'neg' : 'pos');

  document.getElementById('sideExpense').textContent = fmt(expense);
  document.getElementById('sideIncome').textContent = fmt(income);

  const pool = Math.max(state.budget + income, 1);
  const pctUsed = Math.min((expense / pool) * 100, 100);
  const sideBar = document.getElementById('sideBudgetBar');
  sideBar.style.width = `${pctUsed}%`;
  sideBar.classList.toggle('over', expense > state.budget + income);

  const heroEl = document.getElementById('heroRemaining');
  heroEl.textContent = tr('leftToSpend', { amt: fmt(available) });
  heroEl.classList.toggle('over', available < 0);

  const perDaySpent = expense / elapsedDays;
  const perDayLeft = remainingDays > 0 ? Math.max(available, 0) / remainingDays : Math.max(available, 0);
  document.getElementById('heroPace').textContent = tr('paceText', {
    spent: fmt(perDaySpent),
    left: fmt(perDayLeft)
  });

  document.getElementById('centerIncome').textContent = fmt(income);
  document.getElementById('centerExpense').textContent = fmt(expense);

  const currentMonthPrefix = getMonthPrefix(new Date());
  const isPastViewMonth = monthPrefix < currentMonthPrefix;
  const pendingRec = isPastViewMonth
    ? []
    : state.recurring.filter(r => {
        if (!isRecurringApplicableForMonth(r, year, monthIdx, monthPrefix)) return false;
        const list = Array.isArray(r.generatedMonths)
          ? r.generatedMonths
          : (r.lastGeneratedMonth ? [r.lastGeneratedMonth] : []);
        return !list.includes(monthPrefix);
      });
  const pendingExp = pendingRec.filter(r => r.type !== 'income');
  const pendingInc = pendingRec.filter(r => r.type === 'income');
  const pendingExpAmt = pendingExp.reduce((s, r) => s + r.amount, 0);
  const pendingIncAmt = pendingInc.reduce((s, r) => s + r.amount, 0);

  const pendingParts = [];
  if (pendingExpAmt > 0) pendingParts.push(`-${fmt(pendingExpAmt)}`);
  if (pendingIncAmt > 0) pendingParts.push(`+${fmt(pendingIncAmt)}`);
  document.getElementById('pendingRecLabel').textContent =
    pendingParts.length > 0 ? pendingParts.join(' · ') : tr('recAllDone');

  const usedPct = state.budget > 0 ? Math.round((expense / state.budget) * 100) : 0;
  const alertPendingParts = [];
  if (pendingExp.length > 0) alertPendingParts.push(`${pendingExp.length} ${tr('recTypeBadgeExp')} (${fmt(pendingExpAmt)})`);
  if (pendingInc.length > 0) alertPendingParts.push(`${pendingInc.length} ${tr('recTypeBadgeInc')} (${fmt(pendingIncAmt)})`);
  const pendingSentence = alertPendingParts.length > 0
    ? tr('alertPendingPrefix', { items: alertPendingParts.join(', ') })
    : tr('alertNoPending');
  const signInHint = !currentUser ? tr('alertSignInHint') : '';
  document.getElementById('alertBody').innerHTML = tr('budgetAlertHtml', {
    month: escapeHtml(monthPrefix),
    budget: escapeHtml(fmt(state.budget)),
    expense: escapeHtml(fmt(expense)),
    pct: usedPct,
    pending: escapeHtml(pendingSentence),
    signInHint: escapeHtml(signInHint)
  });

  const recListEl = document.getElementById('recList');
  if (recListEl) {
    const expenseRecs = [...state.recurring]
      .filter(r => r.type !== 'income')
      .sort((a, b) => a.dayOfMonth - b.dayOfMonth);
    const incomeRecs = [...state.recurring]
      .filter(r => r.type === 'income')
      .sort((a, b) => a.dayOfMonth - b.dayOfMonth);

    const renderRecGroup = (items, recType) => {
      const isInc = recType === 'income';
      const groupTitle = isInc ? tr('recGroupIncomeTitle') : tr('recGroupExpenseTitle');
      const emptyLabel = isInc ? tr('recGroupEmptyInc') : tr('recGroupEmptyExp');
      const groupTotal = items.reduce((s, r) => s + Number(r.amount || 0), 0);
      const totalText = `${isInc ? '+' : '-'}${fmt(groupTotal)}`;

      const rowsHtml = items.length === 0
        ? `<div class="empty-msg" style="padding:14px 8px;">${escapeHtml(emptyLabel)}</div>`
        : items.map(r => {
            const list = Array.isArray(r.generatedMonths)
              ? r.generatedMonths
              : (r.lastGeneratedMonth ? [r.lastGeneratedMonth] : []);
            const done = list.includes(monthPrefix);
            const applicable = isRecurringApplicableForMonth(r, year, monthIdx, monthPrefix);
            const startDateStr = getRecurringStartDateStr(r);
            const badge = done
              ? `<span class="badge-status badge-ok">${escapeHtml(tr('recPosted'))}</span>`
              : (isPastViewMonth
                ? `<span class="badge-status badge-neutral">${escapeHtml(tr('recPastMonthSkip'))}</span>`
                : (!applicable
                  ? `<span class="badge-status badge-neutral">${escapeHtml(tr('recBeforeStart'))}</span>`
                  : `<span class="badge-status badge-wait">${escapeHtml(tr('recMonthlyDay', { day: r.dayOfMonth }))}</span>`));
            const safeId = encodeURIComponent(r.id);
            const isEditingRow = editingRecId === r.id;
            return `
              <div class="rec-row ${isEditingRow ? 'editing' : ''}" onclick="startEditRec(decodeURIComponent('${safeId}'))" title="${escapeHtml(tr('editBtn'))}">
                <div style="min-width:0; flex:1;">
                  <div style="font-weight:700;">${escapeHtml(r.name)} ${badge}</div>
                  <div style="font-size:0.72rem; color:var(--text-mute);">${renderCategoryDisplayHtml(r.category, recType)} · ${escapeHtml(tr('recEffectiveFrom', { date: startDateStr }))}</div>
                </div>
                <div class="rec-row-actions">
                  <span class="tx-val ${recType}">${isInc ? '+' : '-'}${fmt(r.amount)}</span>
                  <button type="button" class="mini-edit" onclick="event.stopPropagation(); startEditRec(decodeURIComponent('${safeId}'))">${escapeHtml(tr('editBtn'))}</button>
                  <button type="button" class="mini-del" onclick="event.stopPropagation(); deleteRec(decodeURIComponent('${safeId}'))">${escapeHtml(tr('deleteBtn'))}</button>
                </div>
              </div>
            `;
          }).join('');

      return `
        <div class="rec-group-card ${recType}" id="${isInc ? 'recIncomeGroup' : 'recExpenseGroup'}">
          <div class="rec-group-head">
            <span class="rec-group-title">
              <span class="rec-group-dot ${recType}"></span>
              <span>${escapeHtml(groupTitle)}</span>
              <span class="rec-group-count">(${escapeHtml(tr('recItemCount', { n: items.length }))})</span>
            </span>
            <span class="rec-group-total ${recType}">${totalText}</span>
          </div>
          ${rowsHtml}
        </div>
      `;
    };

    recListEl.innerHTML = `
      <div class="rec-sections">
        ${renderRecGroup(expenseRecs, 'expense')}
        ${renderRecGroup(incomeRecs, 'income')}
      </div>
    `;
  }

  const { mainEntries: catEntries, subMap: monthSubMap } = aggregateExpenseByMainAndSub(
    monthTx.filter(t => t.type === 'expense')
  );
  renderBudgetPage({
    monthTitle,
    monthPrefix,
    elapsedDays,
    remainingDays,
    expense,
    income,
    available,
    catEntries
  });
  drawPieChart(catEntries, expense);

  const catSummaryEl = document.getElementById('categorySummary');
  if (catEntries.length === 0) {
    catSummaryEl.innerHTML = `<div class="empty-msg">${escapeHtml(tr('monthChartEmpty'))}</div>`;
  } else {
    catSummaryEl.innerHTML = catEntries.map(([mainCat, amt], idx) => {
      const pct = expense > 0 ? ((amt / expense) * 100).toFixed(1) : '0.0';
      const color = PIE_COLORS[idx % PIE_COLORS.length];
      const subBreakdownHtml = renderSubBreakdownHtml(monthSubMap[mainCat]);
      return `
        <div>
          <div class="pie-row">
            <span><span class="pie-dot" style="background:${color};"></span>${renderMainCatIconHtml('expense', mainCat)}<strong>${escapeHtml(mainCat)}</strong></span>
            <span style="font-variant-numeric:tabular-nums; font-weight:700;">${fmt(amt)} <span style="color:var(--text-mute);">(${pct}%)</span></span>
          </div>
          ${subBreakdownHtml}
        </div>
      `;
    }).join('');
  }

  const q = (document.getElementById('searchInput').value || '').trim().toLowerCase();
  const filtered = monthTx.filter(t => {
    if (rightFilter === 'expense' && t.type !== 'expense') return false;
    if (rightFilter === 'income' && t.type !== 'income') return false;
    if (!q) return true;
    const { main, sub } = splitCategoryPath(t.category);
    const searchableCat = `${main} ${translateSubToEnglish(sub)} ${String(t.category || '')}`.toLowerCase();
    return searchableCat.includes(q) || (t.note && t.note.toLowerCase().includes(q));
  });

  const scrollEl = document.getElementById('txScroll');
  if (filtered.length === 0) {
    const emptyMsg = rightFilter === 'expense'
      ? tr('emptyExpenseMonth')
      : (rightFilter === 'income' ? tr('emptyIncomeMonth') : tr('emptyAllMonth'));
    scrollEl.innerHTML = `<div class="empty-msg">${escapeHtml(emptyMsg)}</div>`;
    return;
  }

  if (listTab === 'date') {
    const groups = {};
    filtered.forEach(t => {
      if (!groups[t.date]) groups[t.date] = [];
      groups[t.date].push(t);
    });
    const dates = Object.keys(groups).sort((a, b) => b.localeCompare(a));

    scrollEl.innerHTML = dates.map(d => {
      const items = [...groups[d]].sort(compareByCreatedAtDesc);
      const dayNet = items.reduce((s, it) => s + (it.type === 'expense' ? -it.amount : it.amount), 0);
      const dayLabel = formatDayLabel(d, now);
      const rowsHtml = items.map(t => renderTxRow(t)).join('');
      return `
        <div class="day-group-head">
          <span>${escapeHtml(dayLabel)}</span>
          <span>${fmt(Math.abs(dayNet))}</span>
        </div>
        ${rowsHtml}
      `;
    }).join('');
  } else {
    const byCat = {};
    filtered.forEach(t => {
      const { main } = splitCategoryPath(t.category);
      const mainKey = main || (t.type === 'income' ? 'Other Income' : 'Other');
      if (!byCat[mainKey]) byCat[mainKey] = [];
      byCat[mainKey].push(t);
    });
    const cats = Object.keys(byCat).sort((a, b) => {
      const sumA = byCat[a].reduce((s, x) => s + x.amount, 0);
      const sumB = byCat[b].reduce((s, x) => s + x.amount, 0);
      return sumB - sumA;
    });

    scrollEl.innerHTML = cats.map(c => {
      const items = [...byCat[c]].sort(compareByCreatedAtDesc);
      const sum = items.reduce((s, x) => s + (x.type === 'expense' ? -x.amount : x.amount), 0);
      const groupType = items.every(x => x.type === 'income') ? 'income' : 'expense';
      return `
        <div class="day-group-head">
          <span>${renderMainCatIconHtml(groupType, c)}${escapeHtml(c)}</span>
          <span>${fmt(Math.abs(sum))}</span>
        </div>
        ${items.map(t => renderTxRow(t)).join('')}
      `;
    }).join('');
  }
}

function getCreatedAtMs(t) {
  if (t && typeof t.createdAt === 'string' && t.createdAt) {
    const ms = Date.parse(t.createdAt);
    if (!isNaN(ms)) return ms;
  }
  return 0;
}

function compareByCreatedAtDesc(a, b) {
  const diff = getCreatedAtMs(b) - getCreatedAtMs(a);
  if (diff !== 0) return diff;
  const dateDiff = String(b?.date || '').localeCompare(String(a?.date || ''));
  if (dateDiff !== 0) return dateDiff;
  return String(b?.id || '').localeCompare(String(a?.id || ''));
}

function formatDayLabel(dateStr, now) {
  const todayStr = now.toISOString().slice(0, 10);
  if (dateStr === todayStr) return tr('todayLabel');
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString(getIntlLocale(activeLang), { weekday: 'short', day: 'numeric', month: 'short' });
}

function renderTxRow(t) {
  const { tags, cleanNote } = parseNoteAndTags(t.note);
  const tagSpans = tags.map(tag => `<span class="tag-pill">${escapeHtml(tag)}</span>`).join('');
  const recSpan = t.isRecurring ? `<span class="rec-pill">${escapeHtml(tr('recBadge'))}</span>` : '';
  const subItems = [];
  if (cleanNote) subItems.push(escapeHtml(cleanNote));
  if (listTab === 'category') subItems.push(escapeHtml(t.date));
  const safeId = encodeURIComponent(t.id);

  return `
    <div class="tx-row" onclick="openEditTxModal(decodeURIComponent('${safeId}'))" title="${escapeHtml(tr('txModalEdit'))}">
      <div>
        <div class="tx-cat">${renderCategoryDisplayHtml(t.category, t.type)}</div>
        ${(subItems.length || tagSpans || recSpan) ? `
          <div class="tx-note-line">
            ${subItems.length ? `<span>${subItems.join(' · ')}</span>` : ''}
            ${tagSpans}
            ${recSpan}
          </div>
        ` : ''}
      </div>
      <div class="tx-right">
        <span class="tx-val ${t.type}">${t.type === 'expense' ? '-' : '+'}${fmt(t.amount)}</span>
        <button type="button" class="edit-x" onclick="event.stopPropagation(); openEditTxModal(decodeURIComponent('${safeId}'))" title="${escapeHtml(tr('txModalEdit'))}" aria-label="${escapeHtml(tr('txModalEdit'))}">✎</button>
        <button type="button" class="del-x" onclick="event.stopPropagation(); deleteTx(decodeURIComponent('${safeId}'))" title="${escapeHtml(tr('deleteBtn'))}" aria-label="${escapeHtml(tr('deleteBtn'))}">✕</button>
      </div>
    </div>
  `;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[m]));
}

async function deleteTx(id) {
  const user = await ensureSignedIn();
  if (!user) return;
  await removeTransaction(id);
}

async function deleteRec(id) {
  if (!confirm('確定刪除此定期項目嗎？（已入帳的歷史紀錄會保留）')) return;
  const user = await ensureSignedIn();
  if (!user) return;
  if (editingRecId === id) {
    cancelEditRec(true);
  }
  await removeRecurringRule(id);
}

// ===== 匯出／匯入 (JSON & CSV) 與資料清理 =====
function exportBackup() {
  const payload = {
    app: getNotebookTitle(),
    version: 2,
    exportedAt: new Date().toISOString(),
    data: state
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `finance-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildTransactionsCsv(transactions) {
  const headers = ['date', 'type', 'category', 'subcategory', 'amount', 'note', 'isRecurring'];
  const sorted = [...(transactions || [])].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const lines = [headers.join(',')];
  sorted.forEach(t => {
    const { main, sub } = splitCategoryPath(t.category || (t.type === 'income' ? 'Other Income' : 'Other'));
    const row = [
      t.date || '',
      t.type || 'expense',
      main || (t.type === 'income' ? 'Other Income' : 'Other'),
      translateSubToEnglish(sub) || '',
      Number(t.amount || 0).toFixed(2),
      t.note || '',
      t.isRecurring ? 'true' : 'false'
    ];
    lines.push(row.map(escapeCsvCell).join(','));
  });
  return '\uFEFF' + lines.join('\r\n');
}

function exportCsv() {
  const csvText = buildTransactionsCsv(state.transactions);
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `finance-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showPwaToast(`已匯出 ${state.transactions.length} 筆收支明細 (.csv)`);
}

function parseCsvText(rawText) {
  const text = String(rawText || '').replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field);
        field = '';
      } else if (ch === '\r' || ch === '\n') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field);
        if (row.some(cell => cell.trim() !== '')) rows.push(row);
        row = [];
        field = '';
      } else {
        field += ch;
      }
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some(cell => cell.trim() !== '')) rows.push(row);
  }
  return rows;
}

function makeValidatedIsoDate(y, m, d) {
  if (y < 1900 || y > 2100 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function normalizeCsvDate(raw) {
  const str = String(raw || '').trim();
  if (!str) return null;

  // YYYY-MM-DD / YYYY/MM/DD / YYYY.MM.DD
  let m = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) {
    return makeValidatedIsoDate(parseInt(m[1], 10), parseInt(m[2], 10), parseInt(m[3], 10));
  }

  // DD/MM/YYYY / DD-MM-YYYY / DD.MM.YYYY (fallback to MM/DD/YYYY if second segment > 12)
  m = str.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
  if (m) {
    const first = parseInt(m[1], 10);
    const second = parseInt(m[2], 10);
    const year = parseInt(m[3], 10);
    if (second > 12 && first <= 12) {
      return makeValidatedIsoDate(year, first, second);
    }
    return makeValidatedIsoDate(year, second, first);
  }

  return null;
}

function parseCsvAmount(raw) {
  const cleaned = String(raw ?? '').replace(/[^\d.+-]/g, '');
  if (!cleaned) return NaN;
  return parseFloat(cleaned);
}

function parseTransactionsFromCsv(csvText) {
  const rows = parseCsvText(csvText);
  if (rows.length < 2) {
    throw new Error('CSV 檔案至少需要標題列與一筆資料。');
  }

  const headerRow = rows[0].map(h => h.trim().toLowerCase());
  const findCol = aliases => headerRow.findIndex(h => aliases.includes(h));

  const dateIdx = findCol(['date', '日期', '交易日期']);
  const typeIdx = findCol(['type', '類型', '收支', '收支類型', '類別型態']);
  const catIdx = findCol(['category', 'maincategory', 'main_category', '分類', '主分類', '類別', '項目分類']);
  const subCatIdx = findCol(['subcategory', 'sub_category', 'sub', 'tags', 'tag', '子分類', '次分類', '細項', '標籤']);
  const amtIdx = findCol(['amount', '金額', '款項']);
  const expAmtIdx = findCol(['expense amount', 'expense', '支出金額']);
  const incAmtIdx = findCol(['income amount', 'income', '收入金額']);
  const noteIdx = findCol(['note', 'notes', 'description', 'memo', '備註', '標籤與備註', '說明', '摘要']);
  const recIdx = findCol(['isrecurring', 'recurring', '定期', '是否定期']);

  const hasDualAmtCols = expAmtIdx !== -1 || incAmtIdx !== -1;
  if (dateIdx === -1 || (amtIdx === -1 && !hasDualAmtCols)) {
    throw new Error('CSV 缺少必要欄位（請確認包含 date/日期 與 amount/金額 或 Expense amount / Income amount 欄位）。');
  }

  const imported = [];
  let skipped = 0;

  for (let i = 1; i < rows.length; i++) {
    const cols = rows[i];
    const date = normalizeCsvDate(cols[dateIdx]);
    if (!date) {
      skipped++;
      continue;
    }

    let type = 'expense';
    let amount = 0;

    if (amtIdx !== -1) {
      const parsedAmt = parseCsvAmount(cols[amtIdx]);
      if (isNaN(parsedAmt) || parsedAmt === 0) {
        skipped++;
        continue;
      }
      const rawType = typeIdx >= 0 ? String(cols[typeIdx] ?? '').trim().toLowerCase() : '';
      if (['income', 'inc', 'in', '收入', '+'].includes(rawType)) {
        type = 'income';
      } else if (['expense', 'exp', 'out', '支出', '-'].includes(rawType)) {
        type = 'expense';
      } else if (parsedAmt < 0) {
        type = 'expense';
      } else if (typeIdx === -1) {
        type = 'income';
      } else {
        type = 'expense';
      }
      amount = Math.abs(parsedAmt);
    } else {
      const expAmt = expAmtIdx !== -1 ? parseCsvAmount(cols[expAmtIdx]) : NaN;
      const incAmt = incAmtIdx !== -1 ? parseCsvAmount(cols[incAmtIdx]) : NaN;
      const validExp = !isNaN(expAmt) && Math.abs(expAmt) > 0 ? Math.abs(expAmt) : 0;
      const validInc = !isNaN(incAmt) && Math.abs(incAmt) > 0 ? Math.abs(incAmt) : 0;
      if (validInc > 0) {
        type = 'income';
        amount = validInc;
      } else if (validExp > 0) {
        type = 'expense';
        amount = validExp;
      } else {
        skipped++;
        continue;
      }
    }

    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000000) {
      skipped++;
      continue;
    }

    const categoryRaw = catIdx >= 0 ? String(cols[catIdx] ?? '').trim() : '';
    const subRaw = subCatIdx >= 0 ? String(cols[subCatIdx] ?? '').trim() : '';
    const parsedCat = splitCategoryPath(categoryRaw);
    const mainPart = sanitizeCategorySegment(parsedCat.main) || (type === 'income' ? 'Other Income' : 'Other');
    const subPart = translateSubToEnglish(subRaw || parsedCat.sub);
    const category = buildCategoryPath(mainPart, subPart);
    const note = noteIdx >= 0 ? String(cols[noteIdx] ?? '').trim().slice(0, 300) : '';
    const recVal = recIdx >= 0 ? String(cols[recIdx] ?? '').trim().toLowerCase() : '';
    const isRecurring = ['true', '1', 'yes', 'y', '是', '定期'].includes(recVal);

    imported.push({
      type,
      amount,
      category,
      date,
      note,
      isRecurring,
      source: 'csv'
    });
  }

  if (imported.length === 0) {
    throw new Error('找不到有效的收支紀錄列，請檢查日期與金額格式。');
  }

  return { imported, skipped };
}

function triggerImportBackup(kind) {
  pendingImportKind = kind || 'auto';
  const input = document.getElementById('importFileInput');
  if (kind === 'csv') {
    input.setAttribute('accept', '.csv,text/csv');
  } else if (kind === 'json') {
    input.setAttribute('accept', '.json,application/json');
  } else {
    input.setAttribute('accept', '.json,.csv,application/json,text/csv');
  }
  input.click();
}

function handleImportFile(event) {
  const file = event.target.files && event.target.files[0];
  event.target.value = '';
  if (!file) return;

  const fileName = (file.name || '').toLowerCase();
  const isCsvFile = pendingImportKind === 'csv' || fileName.endsWith('.csv') || file.type === 'text/csv';

  const reader = new FileReader();
  reader.onload = async e => {
    const text = String(e.target.result || '');

    if (isCsvFile) {
      try {
        const { imported, skipped } = parseTransactionsFromCsv(text);
        const user = await ensureSignedIn();
        if (!user) return;

        const modeEl = document.getElementById('csvImportMode');
        const mode = modeEl ? modeEl.value : 'append';
        const modeDesc = mode === 'replace'
          ? `覆蓋目前所有的 ${state.transactions.length} 筆收支明細`
          : '附加至現有收支明細';
        const skipHint = skipped > 0 ? `（將略過 ${skipped} 列格式不符或金額為 0 的資料）` : '';

        if (!confirm(`即將匯入 ${imported.length} 筆 CSV 紀錄並${modeDesc}${skipHint}，確定要繼續嗎？`)) return;

        const bulkRes = await withCloudNetworkForBulkOp(async () => {
          if (mode === 'replace' && state.transactions.length > 0) {
            showPwaToast(`正在清除舊明細（0 / ${state.transactions.length}）...`, { sticky: true });
            await batchDeleteDocs('transactions', state.transactions.map(t => t.id), (done, total) => {
              showPwaToast(`正在清除舊明細（${done} / ${total}）...`, { sticky: true });
            });
          }
          showPwaToast(`正在匯入 CSV（0 / ${imported.length}）...`, { sticky: true });
          await batchAddTransactions(user.uid, imported, (done, total) => {
            showPwaToast(`正在匯入 CSV（${done} / ${total}）...`, { sticky: true });
          });

          const nextCustom = normalizeCustomCategories(state.customCategories, imported, state.recurring);
          if (nextCustom.length !== state.customCategories.length) {
            state.customCategories = nextCustom;
            await saveUserProfile(user.uid, state);
          }
        });
        if (bulkRes.skipped) return;
        hidePwaToast();
        showPwaToast(`CSV 匯入完成：共 ${imported.length} 筆紀錄`);
        alert(`CSV 匯入成功！共匯入 ${imported.length} 筆紀錄${skipped > 0 ? `（略過 ${skipped} 筆無效列）` : ''}。`);
      } catch (err) {
        hidePwaToast();
        alert(`匯入 CSV 失敗：${err.message || '請確認檔案格式是否正確。'}`);
      }
      return;
    }

    try {
      const parsed = JSON.parse(text);
      const candidate = (parsed && typeof parsed === 'object' && parsed.data && typeof parsed.data === 'object')
        ? parsed.data
        : parsed;

      if (!candidate || !Array.isArray(candidate.transactions)) {
        alert('備份檔案格式不正確，無法匯入。');
        return;
      }

      const user = await ensureSignedIn();
      if (!user) return;

      if (!confirm('匯入 JSON 備份會覆蓋目前帳號的所有記帳資料，確定要繼續嗎？')) return;

      const importedRecurring = Array.isArray(candidate.recurring) ? candidate.recurring : [];
      const importedBrandIcon = isSafeImageIconDataUrl(candidate.brandIcon)
        ? candidate.brandIcon
        : (isSafeImageIconDataUrl(state.brandIcon) ? state.brandIcon : '');
      const nextProfile = {
        displayName: typeof candidate.displayName === 'string' && candidate.displayName.trim()
          ? candidate.displayName.trim()
          : state.displayName,
        hasSetDisplayName: Boolean(
          (typeof candidate.displayName === 'string' && candidate.displayName.trim()) || state.hasSetDisplayName
        ),
        brandIcon: importedBrandIcon,
        budget: typeof candidate.budget === 'number' && !isNaN(candidate.budget) ? candidate.budget : 10000,
        customCategories: normalizeCustomCategories(
          candidate.customCategories,
          candidate.transactions,
          importedRecurring
        ),
        hiddenCategories: normalizeHiddenCategories(candidate.hiddenCategories),
        categoryIcons: normalizeCategoryIcons(candidate.categoryIcons)
      };

      const bulkRes = await withCloudNetworkForBulkOp(async () => {
        await batchReplaceAllUserData(
          user.uid,
          state.transactions.map(t => t.id),
          state.recurring.map(r => r.id),
          nextProfile,
          candidate.transactions,
          importedRecurring
        );
      });
      if (bulkRes.skipped) return;
      selectedCategoriesForDelete.tx.clear();
      selectedCategoriesForDelete.rec.clear();
      alert('JSON 備份匯入成功！');
    } catch (err) {
      alert('讀取備份檔失敗，請確認是否為有效的 JSON 或 CSV 檔案。');
    }
  };
  reader.readAsText(file);
}

function isCsvImportedTx(t) {
  if (!t || typeof t !== 'object') return false;
  return t.source === 'csv' || String(t.id || '').startsWith('csv_');
}

function updateDataManageButtons() {
  const btnCsv = document.getElementById('btnRemoveCsvData');
  const btnAll = document.getElementById('btnClearAllData');
  const csvCount = (state.transactions || []).filter(isCsvImportedTx).length;
  const totalTx = (state.transactions || []).length;

  if (btnCsv) {
    btnCsv.textContent = tr('removeCsvBtn', { n: csvCount });
    btnCsv.disabled = csvCount === 0;
  }
  if (btnAll) {
    btnAll.textContent = tr('clearAllBtn', { n: totalTx });
  }
}

async function removeCsvImportedData() {
  const csvItems = (state.transactions || []).filter(isCsvImportedTx);
  if (csvItems.length === 0) {
    alert('目前沒有可移除的 CSV 匯入紀錄。');
    return;
  }
  if (!confirm(`確定要移除 ${csvItems.length} 筆透過 CSV 匯入的紀錄嗎？（手動新增的紀錄與定期支出設定將會保留）`)) return;

  const user = await ensureSignedIn();
  if (!user) return;

  const bulkRes = await withCloudNetworkForBulkOp(async () => {
    await batchDeleteDocs('transactions', csvItems.map(t => t.id));
  });
  if (bulkRes.skipped) return;
  showPwaToast(`已移除 ${csvItems.length} 筆 CSV 匯入紀錄`);
  alert(`已成功移除 ${csvItems.length} 筆 CSV 匯入紀錄！`);
}

async function clearAllLocalData() {
  const txIds = (state.transactions || []).map(t => t.id);
  const recIds = (state.recurring || []).map(r => r.id);
  if (!confirm(`確定要清空所有記帳資料嗎？\n這將刪除 ${txIds.length} 筆收支紀錄、${recIds.length} 筆定期支出、自訂分類設定，並將月預算重置為 $10,000。\n（建議先至 Export backup 匯出 .json 備份）`)) {
    return;
  }

  const user = await ensureSignedIn();
  if (!user) return;

  const resetProfile = {
    displayName: state.displayName,
    hasSetDisplayName: state.hasSetDisplayName,
    brandIcon: isSafeImageIconDataUrl(state.brandIcon) ? state.brandIcon : '',
    budget: 10000,
    customCategories: [],
    hiddenCategories: [],
    categoryIcons: {}
  };

  const bulkRes = await withCloudNetworkForBulkOp(async () => {
    await batchReplaceAllUserData(user.uid, txIds, recIds, resetProfile, [], []);
  });
  if (bulkRes.skipped) return;
  selectedCategoriesForDelete.tx.clear();
  selectedCategoriesForDelete.rec.clear();
  showPwaToast('已清空所有記帳資料');
  alert('已清空所有記帳資料！');
}

// ===== PWA Toast、離線狀態、安裝與 Service Worker =====
let deferredInstallPrompt = null;
let pwaToastTimer = null;

function isStandaloneMode() {
  return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function isIosDevice() {
  const ua = window.navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isIosSafari() {
  const ua = window.navigator.userAgent || '';
  const isSafari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
  return isIosDevice() && isSafari;
}

function showPwaToast(message, options) {
  const toast = document.getElementById('pwaToast');
  if (!toast) return;
  if (pwaToastTimer) clearTimeout(pwaToastTimer);

  const opts = options || {};
  toast.innerHTML = '';

  const textSpan = document.createElement('span');
  textSpan.textContent = message;
  toast.appendChild(textSpan);

  if (opts.actionLabel && typeof opts.onAction === 'function') {
    const actionBtn = document.createElement('button');
    actionBtn.type = 'button';
    actionBtn.className = 'pwa-toast-btn';
    actionBtn.textContent = opts.actionLabel;
    actionBtn.addEventListener('click', () => {
      hidePwaToast();
      opts.onAction();
    });
    toast.appendChild(actionBtn);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'pwa-toast-close';
  closeBtn.setAttribute('aria-label', '關閉提示');
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', hidePwaToast);
  toast.appendChild(closeBtn);

  toast.classList.add('show');

  if (!opts.sticky) {
    pwaToastTimer = setTimeout(hidePwaToast, opts.duration || 4500);
  }
}

function hidePwaToast() {
  const toast = document.getElementById('pwaToast');
  if (toast) toast.classList.remove('show');
}

function updateOnlineStatus() {
  const badge = document.getElementById('offlineBadge');
  if (!badge) return;
  badge.classList.toggle('view-hidden', navigator.onLine);
}

async function handleInstallPwa() {
  const installBtn = document.getElementById('navInstallPwa');
  const mobileInstallBtn = document.getElementById('mobileMoreInstallBtn');
  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice && choice.outcome === 'accepted') {
      if (installBtn) installBtn.classList.add('view-hidden');
      if (mobileInstallBtn) mobileInstallBtn.classList.add('view-hidden');
    }
    deferredInstallPrompt = null;
    return;
  }

  if (isIosSafari()) {
    showPwaToast('請點擊 Safari 下方「分享」圖示，再選擇「加入主畫面」即可安裝。', { duration: 7000 });
  }
}

function promptSwUpdate(worker) {
  showPwaToast('有新版本的記帳本可用', {
    sticky: true,
    actionLabel: '立即更新',
    onAction: () => {
      worker.postMessage({ type: 'SKIP_WAITING' });
    }
  });
}

// ===== 表單送出與事件綁定 =====
document.getElementById('nameForm').addEventListener('submit', async e => {
  e.preventDefault();
  const input = document.getElementById('userNameInput');
  const rawName = String(input?.value || '').trim().slice(0, 40);
  if (!rawName) {
    input?.focus();
    return;
  }

  const user = await ensureSignedIn();
  if (!user) return;

  state.displayName = rawName;
  state.hasSetDisplayName = true;
  applyBrandName(rawName);
  updateAuthUI(user);
  closeNameModal();

  await saveUserProfile(user.uid, state);
  showPwaToast(`已將記帳本名稱設定為「${rawName}記帳本」`);
});

document.getElementById('txForm').addEventListener('submit', async e => {
  e.preventDefault();
  const type = normalizeCatType(document.getElementById('type').value);
  const amount = parseFloat(document.getElementById('amount').value);
  const mainCat = document.getElementById('categoryMain')?.value || (type === 'income' ? 'Salary / Income' : 'Other');
  const subCat = document.getElementById('categorySub')?.value || '';
  const category = buildCategoryPath(mainCat, subCat) || (type === 'income' ? 'Salary / Income' : 'Other');
  const date = document.getElementById('date').value;
  const note = document.getElementById('note').value.trim().slice(0, 300);

  if (isNaN(amount) || amount <= 0 || !date) return;

  const user = await ensureSignedIn();
  if (!user) return;

  if (editingTxId) {
    const targetId = editingTxId;
    await updateTransaction(targetId, {
      type,
      amount,
      category,
      date,
      note
    });
    closeModal();
    showPwaToast('已更新紀錄');
    return;
  }

  lastSelectedTxCategory[type] = { main: mainCat, sub: subCat };

  await createTransaction(user.uid, {
    type,
    amount,
    category,
    date,
    note,
    isRecurring: false,
    source: 'manual'
  });

  document.getElementById('amount').value = '';
  document.getElementById('note').value = '';
  closeModal();
});

document.getElementById('recForm').addEventListener('submit', async e => {
  e.preventDefault();
  const type = normalizeCatType(document.getElementById('recType')?.value);
  const name = document.getElementById('recName').value.trim().slice(0, 80);
  const amount = parseFloat(document.getElementById('recAmount').value);
  const mainCat = document.getElementById('recCategoryMain')?.value || (type === 'income' ? 'Salary / Income' : 'Other');
  const subCat = document.getElementById('recCategorySub')?.value || '';
  const category = buildCategoryPath(mainCat, subCat) || (type === 'income' ? 'Salary / Income' : 'Other');
  const dayOfMonth = parseInt(document.getElementById('recDay').value, 10);

  if (!name || isNaN(amount) || amount <= 0 || isNaN(dayOfMonth) || dayOfMonth < 1 || dayOfMonth > 31) return;

  const user = await ensureSignedIn();
  if (!user) return;

  if (editingRecId) {
    const targetId = editingRecId;
    await updateRecurringRule(targetId, {
      type,
      name,
      amount,
      category,
      dayOfMonth
    });
    cancelEditRec();
    showPwaToast(tr('recUpdatedToast', { name }));
    return;
  }

  lastSelectedRecCategory[type] = { main: mainCat, sub: subCat };

  await createRecurringRule(user.uid, {
    type,
    name,
    amount,
    category,
    dayOfMonth,
    generatedMonths: [],
    lastGeneratedMonth: ''
  });

  document.getElementById('recName').value = '';
  document.getElementById('recAmount').value = '';
  document.getElementById('recDay').value = '1';
  showPwaToast(type === 'income' ? `已新增每月定期收入「${name}」` : `已新增每月定期支出「${name}」`);
});

document.getElementById('budgetForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  const input = document.getElementById('budgetAmountInput');
  const val = parseFloat(input?.value);
  if (isNaN(val) || val < 0) {
    alert(tr('budgetInvalidAlert'));
    return;
  }
  const user = await ensureSignedIn();
  if (!user) return;
  state.budget = val;
  await saveUserProfile(user.uid, state);
  render();
  showPwaToast(tr('budgetSavedToast', { amt: fmt(val) }));
});

window.addEventListener('online', () => {
  updateOnlineStatus();
  updateSyncStatusUI();
  if (currentUser && syncModePref === 'auto') {
    showPwaToast('已恢復網路連線，正在同步備份至雲端...');
    void syncCloudNow({ silent: false });
  } else {
    showPwaToast('已恢復網路連線');
  }
});

window.addEventListener('offline', () => {
  updateOnlineStatus();
  updateSyncStatusUI();
  showPwaToast(tr('syncOfflineToast'));
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState !== 'visible') return;
  if (syncModePref !== 'auto') return;
  if (!currentUser || !navigator.onLine || activeBulkOp || isManualSyncing) return;
  const lastSyncMs = lastSyncedAt ? Date.parse(lastSyncedAt) : 0;
  const stale = !lastSyncMs || (Date.now() - lastSyncMs > 30000);
  if (hasPendingLocalWrites || hasAnyPendingStreamWrites() || stale) {
    void syncCloudNow({ silent: true });
  }
});

const installBtn = document.getElementById('navInstallPwa');
const installLabel = document.getElementById('installPwaLabel');
const mobileInstallBtn = document.getElementById('mobileMoreInstallBtn');
const mobileInstallLabel = document.getElementById('mobileMoreInstallLabel');

if (!isStandaloneMode() && isIosSafari()) {
  if (installBtn && installLabel) {
    installLabel.textContent = '加入主畫面';
    installBtn.classList.remove('view-hidden');
  }
  if (mobileInstallBtn && mobileInstallLabel) {
    mobileInstallLabel.textContent = '加入主畫面';
    mobileInstallBtn.classList.remove('view-hidden');
  }
}

window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (!isStandaloneMode()) {
    if (installBtn && installLabel) {
      installLabel.textContent = 'Install App';
      installBtn.classList.remove('view-hidden');
    }
    if (mobileInstallBtn && mobileInstallLabel) {
      mobileInstallLabel.textContent = '安裝至主畫面';
      mobileInstallBtn.classList.remove('view-hidden');
    }
  }
});

window.addEventListener('appinstalled', () => {
  deferredInstallPrompt = null;
  if (installBtn) installBtn.classList.add('view-hidden');
  if (mobileInstallBtn) mobileInstallBtn.classList.add('view-hidden');
  showPwaToast(`${getNotebookTitle()} 已安裝至主畫面！`);
});

window.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if (document.getElementById('iconModal')?.classList.contains('open')) {
      closeIconModal();
      return;
    }
    closeMoreSheet();
    closeModal();
  }
});

window.addEventListener('resize', () => {
  if (window.innerWidth > 768 && mobilePane === 'entries') {
    mobilePane = 'center';
  }
  syncMobileNavState();
});

if (window.matchMedia) {
  const colorSchemeQuery = window.matchMedia('(prefers-color-scheme: light)');
  const onColorSchemeChange = () => {
    if (themePref === 'system') {
      applyTheme('system');
      render();
    }
  };
  if (typeof colorSchemeQuery.addEventListener === 'function') {
    colorSchemeQuery.addEventListener('change', onColorSchemeChange);
  } else if (typeof colorSchemeQuery.addListener === 'function') {
    colorSchemeQuery.addListener(onColorSchemeChange);
  }
}

// 暴露 inline HTML 事件所需的全域函式
Object.assign(window, {
  focusSection,
  openMobileTab,
  setQuickFilter,
  openMoreSheet,
  closeMoreSheet,
  handleMoreBackdropClick,
  runMoreAction,
  setThemePreference,
  setFontSizePreference,
  setSyncModePreference,
  syncCloudNow,
  setLanguagePreference,
  triggerBrandIconUpload,
  handleBrandIconUpload,
  resetBrandIcon,
  shiftMonth,
  shiftYear,
  setStatsMode,
  shiftStatsPeriod,
  openPeriodPicker,
  closePeriodPicker,
  handlePeriodPickerBackdrop,
  stepPeriodPickerYear,
  selectPeriodPickerYear,
  selectPeriodPickerMonth,
  confirmPeriodPickerYear,
  jumpPeriodToToday,
  setRecurringType,
  startEditRec,
  cancelEditRec,
  setListTab,
  openModal,
  openEditTxModal,
  deleteEditingTx,
  closeModal,
  handleBackdropClick,
  setModalType,
  editBudget,
  selectBudgetPreset,
  updateBudgetLivePreview,
  deleteTx,
  deleteRec,
  exportBackup,
  exportCsv,
  triggerImportBackup,
  handleImportFile,
  removeCsvImportedData,
  clearAllLocalData,
  onMainCategoryChange,
  setCategoryCreatorLevel,
  toggleCategoryCreator,
  handleCategoryInputKeydown,
  addCustomCategory,
  renameCustomCategory,
  deleteSingleCategory,
  deleteSelectedCategories,
  toggleCategorySelectForDelete,
  toggleSelectAllCategories,
  handleDefaultDetailsToggle,
  restoreDefaultCategories,
  openIconModalForScope,
  openIconModalForKey,
  selectEmojiInModal,
  previewCustomEmojiInModal,
  applyAutoIconInModal,
  triggerCategoryIconUpload,
  handleCategoryIconUpload,
  saveCategoryIconFromModal,
  resetCategoryIconFromModal,
  closeIconModal,
  handleIconBackdropClick,
  handleInstallPwa,
  handleGoogleSignIn,
  handleGoogleSignOut,
  openNameModal,
  closeNameModal,
  handleNameBackdropClick,
  updateNamePreview,
  render
});

// ===== 啟動初始化 =====
const { redirected } = normalizeLocalhostForAuth();
if (!redirected) {
  if (document.body) {
    document.body.classList.toggle('ios-standalone', isStandaloneMode() && isIosDevice());
  }

  // 手機版防止雙擊放大（保留按鈕與輸入框的快速連點反應）
  (function preventMobileDoubleTapZoom() {
    let lastTouchEndAt = 0;
    const interactiveSelector = 'button, a, input, select, textarea, label, [role="button"]';
    document.addEventListener('touchend', event => {
      if (window.innerWidth > 768) return;
      if (event.touches.length > 0) return;
      const target = event.target;
      const isInteractive = target && target.closest && target.closest(interactiveSelector);
      const now = Date.now();
      if (!isInteractive && now - lastTouchEndAt <= 300) {
        event.preventDefault();
      }
      lastTouchEndAt = now;
    }, { passive: false });
    document.addEventListener('dblclick', event => {
      if (window.innerWidth > 768) return;
      const target = event.target;
      const isInteractive = target && target.closest && target.closest(interactiveSelector);
      if (!isInteractive) {
        event.preventDefault();
      }
    }, { passive: false });
  })();
  applyTheme(themePref);
  applyFontSize(fontSizePref);
  applyStaticTranslations();
  updateOnlineStatus();
  applyBrandName('');
  syncTxModalModeUI(false);
  setRecurringType('expense');
  renderCategoryControls();
  updateCenterView();
  syncMobileNavState();
  render();

  setLocalWriteListener(({ status }) => {
    if (status === 'queued') {
      hasPendingLocalWrites = true;
      scheduleLocalSnapshotSave(currentUser?.uid);
      updateSyncStatusUI();
    } else if (status === 'synced') {
      evaluateCloudSyncCompletion();
    } else if (status === 'error') {
      showPwaToast('同步變更至雲端時發生錯誤，請檢查連線後重試');
      updateSyncStatusUI();
    }
  });

  // 立即從本機 IndexedDB 快取載入上次資料，不等雲端與登入回應即可秒開顯示
  void hydrateFromLocalCacheEarly();

  // 處理 PWA 桌面捷徑參數 (?action= / ?view=)
  (function handlePwaLaunchParams() {
    const params = new URLSearchParams(window.location.search);
    const action = params.get('action');
    const view = params.get('view');

    if (action === 'add-expense') {
      openModal('expense');
    } else if (action === 'add-income') {
      openModal('income');
    } else if (view && ['overview', 'expenses', 'incomes', 'budget', 'recurring', 'chart', 'annual', 'export', 'import'].includes(view)) {
      focusSection(view);
    }

    if (action || view) {
      const cleanUrl = window.location.pathname + window.location.hash;
      window.history.replaceState({}, document.title, cleanUrl);
    }
  })();

  // 監聽 Google 登入狀態（手動同步模式下若已有本機快取則維持離線快取不自動連線）
  subscribeAuth(async user => {
    authResolved = true;
    cancelScheduledNetworkPause();
    if (unsubscribeUserData) {
      unsubscribeUserData();
      unsubscribeUserData = null;
    }
    recurringLoaded = false;
    postingRecurringKeys.clear();
    streamSyncState = createEmptyStreamSyncState();
    currentUser = user || null;
    updateAuthUI(currentUser);

    if (!currentUser) {
      saveLastCachedUser(null);
      hydratedCacheUid = null;
      lastSyncedAt = null;
      hasPendingLocalWrites = false;
      state = createDefaultState();
      cancelEditRec(true);
      selectedCategoriesForDelete.tx.clear();
      selectedCategoriesForDelete.rec.clear();
      applyBrandName('');
      renderCategoryControls();
      render();
      updateSyncStatusUI();
      void resumeCloudNetwork();
      return;
    }

    const uid = currentUser.uid;
    saveLastCachedUser(currentUser);

    // 若切換帳號或尚未預載本機快取，先從本機 IndexedDB 載入該帳號快照
    if (hydratedCacheUid !== uid) {
      const cachedSnap = await loadLocalSnapshot(uid);
      if (currentUser?.uid !== uid) return;
      if (cachedSnap) {
        hydratedCacheUid = uid;
        applyLocalSnapshotToState(cachedSnap);
        applyBrandName(state.displayName);
        updateAuthUI(currentUser);
        renderCategoryControls();
        render();
      }
    }

    const hasExistingCache = hydratedCacheUid === uid;
    if (syncModePref === 'manual' && hasExistingCache) {
      try {
        await pauseCloudNetwork();
      } catch {}
    } else if (navigator.onLine) {
      try {
        await resumeCloudNetwork();
      } catch {}
    }
    updateSyncStatusUI();

    unsubscribeUserData = subscribeUserData(uid, {
      onProfile: (profile, meta = { fromCache: false, hasPendingWrites: false }) => {
        const wasReceived = streamSyncState.profile.received;
        streamSyncState.profile = {
          received: true,
          fromCache: Boolean(meta.fromCache),
          hasPendingWrites: Boolean(meta.hasPendingWrites)
        };

        // 避免初次升級快取為空時短暫蓋掉已預載的本機快照
        if (meta.fromCache && !profile && !wasReceived && hydratedCacheUid === uid && state.hasSetDisplayName) {
          evaluateCloudSyncCompletion();
          return;
        }

        if (profile) {
          state.displayName = typeof profile.displayName === 'string' ? profile.displayName : '';
          state.hasSetDisplayName = Boolean(profile.hasSetDisplayName);
          const remoteIcon = isSafeImageIconDataUrl(profile.brandIcon) ? profile.brandIcon : '';
          state.brandIcon = remoteIcon || getCachedBrandIcon();
          saveCachedBrandIcon(state.brandIcon);
          state.budget = typeof profile.budget === 'number' && !isNaN(profile.budget) ? profile.budget : 10000;
          state.customCategories = normalizeCustomCategories(
            profile.customCategories,
            state.transactions,
            state.recurring
          );
          state.hiddenCategories = normalizeHiddenCategories(profile.hiddenCategories);
          state.categoryIcons = normalizeCategoryIcons(profile.categoryIcons);
        } else {
          state.displayName = '';
          state.hasSetDisplayName = false;
          state.brandIcon = getCachedBrandIcon();
          state.budget = 10000;
          state.customCategories = normalizeCustomCategories([], state.transactions, state.recurring);
          state.hiddenCategories = [];
          state.categoryIcons = {};
        }

        hydratedCacheUid = uid;
        scheduleLocalSnapshotSave(uid);
        applyBrandName(state.displayName);
        updateAuthUI(currentUser);
        renderCategoryControls();
        render();
        evaluateCloudSyncCompletion();

        if (!meta.fromCache && !state.hasSetDisplayName && !onboardedUids.has(uid)) {
          onboardedUids.add(uid);
          openNameModal(true);
        }
      },
      onTransactions: (items, meta = { fromCache: false, hasPendingWrites: false }) => {
        const wasReceived = streamSyncState.transactions.received;
        streamSyncState.transactions = {
          received: true,
          fromCache: Boolean(meta.fromCache),
          hasPendingWrites: Boolean(meta.hasPendingWrites)
        };

        if (meta.fromCache && items.length === 0 && !wasReceived && hydratedCacheUid === uid && state.transactions.length > 0) {
          evaluateCloudSyncCompletion();
          return;
        }

        state.transactions = items;
        hydratedCacheUid = uid;
        state.customCategories = normalizeCustomCategories(
          state.customCategories,
          state.transactions,
          state.recurring
        );
        scheduleLocalSnapshotSave(uid);
        renderCategoryControls();
        render();
        evaluateCloudSyncCompletion();
      },
      onRecurring: (items, meta = { fromCache: false, hasPendingWrites: false }) => {
        const wasReceived = streamSyncState.recurring.received;
        streamSyncState.recurring = {
          received: true,
          fromCache: Boolean(meta.fromCache),
          hasPendingWrites: Boolean(meta.hasPendingWrites)
        };

        if (meta.fromCache && items.length === 0 && !wasReceived && hydratedCacheUid === uid && state.recurring.length > 0) {
          evaluateCloudSyncCompletion();
          return;
        }

        state.recurring = items;
        hydratedCacheUid = uid;
        // 僅在確認已從雲端取得最新定期規則後才觸發自動入帳，避免離線快取重複入帳
        if (!meta.fromCache) {
          recurringLoaded = true;
        }
        state.customCategories = normalizeCustomCategories(
          state.customCategories,
          state.transactions,
          state.recurring
        );
        scheduleLocalSnapshotSave(uid);
        renderCategoryControls();
        render();
        evaluateCloudSyncCompletion();
      },
      onError: () => {
        updateSyncStatusUI();
        showPwaToast('同步資料時發生權限或連線錯誤，已保留本機快取資料');
      }
    });
  });

  // 註冊 Service Worker
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      const hadController = Boolean(navigator.serviceWorker.controller);

      navigator.serviceWorker.register('./sw.js', { scope: './' })
        .then(reg => {
          if (reg.waiting && hadController) {
            promptSwUpdate(reg.waiting);
          }

          reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                promptSwUpdate(newWorker);
              }
            });
          });
        })
        .catch(err => {
          console.warn('Service Worker registration failed:', err);
        });

      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (!hadController || refreshing) return;
        refreshing = true;
        window.location.reload();
      });
    });
  }
}
