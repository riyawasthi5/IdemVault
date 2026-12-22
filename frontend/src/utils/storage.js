const STORAGE_KEYS = {
  SAVED_ACCOUNTS: 'idemvault.savedAccounts.v1',
  ACTIVE_ACCOUNT_ID: 'idemvault.activeAccountId.v1',
  SESSION_RECEIPTS: 'idemvault.sessionReceipts.v1',
};

function safeRead(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota or private-browsing storage restrictions
  }
}

function safeReadSession(key, fallback) {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function safeWriteSession(key, value) {
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage restrictions
  }
}

export function loadSavedAccounts() {
  const accounts = safeRead(STORAGE_KEYS.SAVED_ACCOUNTS, []);
  return Array.isArray(accounts) ? accounts : [];
}

export function saveAccounts(accounts) {
  safeWrite(STORAGE_KEYS.SAVED_ACCOUNTS, accounts);
}

export function loadActiveAccountId() {
  return safeRead(STORAGE_KEYS.ACTIVE_ACCOUNT_ID, '');
}

export function saveActiveAccountId(id) {
  safeWrite(STORAGE_KEYS.ACTIVE_ACCOUNT_ID, id || '');
}

/**
 * Session-only log of actual POST /transactions responses received in this browser tab.
 * Explicitly NOT presented as server-side transaction history.
 */
export function loadSessionReceipts() {
  const receipts = safeReadSession(STORAGE_KEYS.SESSION_RECEIPTS, []);
  return Array.isArray(receipts) ? receipts : [];
}

export function saveSessionReceipts(receipts) {
  safeWriteSession(STORAGE_KEYS.SESSION_RECEIPTS, receipts);
}
