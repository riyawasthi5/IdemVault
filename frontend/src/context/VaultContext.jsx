import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { checkBackendHealth, getAccountBalance } from '../services/api';
import {
  loadActiveAccountId,
  loadSavedAccounts,
  loadSessionReceipts,
  saveAccounts,
  saveActiveAccountId,
  saveSessionReceipts,
} from '../utils/storage';

const VaultContext = createContext(null);

export function VaultProvider({ children }) {
  const [savedAccounts, setSavedAccounts] = useState(() => loadSavedAccounts());
  const [activeAccountId, setActiveAccountIdState] = useState(() => loadActiveAccountId());
  const [activeBalance, setActiveBalance] = useState(null);
  const [balanceLoading, setBalanceLoading] = useState(false);
  const [balanceError, setBalanceError] = useState(null);

  // Session-only receipts actually returned by POST /transactions in this browser tab.
  // Never presented as authoritative server-side transaction history.
  const [sessionReceipts, setSessionReceipts] = useState(() => loadSessionReceipts());

  const [backendHealth, setBackendHealth] = useState({
    status: 'checking', // 'checking' | 'online' | 'offline'
    latencyMs: null,
    paths: [],
    error: null,
    checkedAt: null,
  });

  useEffect(() => {
    saveAccounts(savedAccounts);
  }, [savedAccounts]);

  useEffect(() => {
    saveActiveAccountId(activeAccountId);
  }, [activeAccountId]);

  useEffect(() => {
    saveSessionReceipts(sessionReceipts);
  }, [sessionReceipts]);

  const refreshHealth = useCallback(async () => {
    setBackendHealth((prev) => ({ ...prev, status: 'checking' }));
    const result = await checkBackendHealth();
    setBackendHealth({
      status: result.online ? 'online' : 'offline',
      latencyMs: result.latencyMs,
      paths: result.paths,
      error: result.error || null,
      checkedAt: result.checkedAt,
    });
    return result;
  }, []);

  // Upsert a real account returned by POST /accounts or GET /accounts/{id}/balance
  const upsertSavedAccount = useCallback((accountDto, { setActive = true } = {}) => {
    if (!accountDto?.accountId) return;
    const entry = {
      accountId: accountDto.accountId,
      name: accountDto.name || 'Unnamed Account',
      lastKnownBalance: accountDto.balance,
      lastSyncedAt: new Date().toISOString(),
    };
    setSavedAccounts((prev) => {
      const exists = prev.some((a) => a.accountId === entry.accountId);
      if (exists) {
        return prev.map((a) => (a.accountId === entry.accountId ? { ...a, ...entry } : a));
      }
      return [entry, ...prev];
    });
    if (setActive) {
      setActiveAccountIdState(entry.accountId);
      setActiveBalance({ ...accountDto, syncedAt: entry.lastSyncedAt });
      setBalanceError(null);
    }
  }, []);

  const removeSavedAccount = useCallback((accountId) => {
    setSavedAccounts((prev) => prev.filter((a) => a.accountId !== accountId));
    setActiveAccountIdState((prevId) => {
      if (prevId === accountId) {
        setActiveBalance(null);
        setBalanceError(null);
        return '';
      }
      return prevId;
    });
  }, []);

  const setActiveAccountId = useCallback((id) => {
    setActiveAccountIdState(id || '');
    if (!id) {
      setActiveBalance(null);
      setBalanceError(null);
    }
  }, []);

  const refreshActiveBalance = useCallback(
    async (explicitId) => {
      const targetId = (explicitId ?? activeAccountId)?.trim();
      if (!targetId) {
        setActiveBalance(null);
        setBalanceError(null);
        return null;
      }
      setBalanceLoading(true);
      setBalanceError(null);
      try {
        const res = await getAccountBalance(targetId);
        const syncedAt = new Date().toISOString();
        setActiveBalance({ ...res.data, syncedAt, latencyMs: res.latencyMs });
        setActiveAccountIdState(res.data.accountId);
        setSavedAccounts((prev) => {
          const entry = {
            accountId: res.data.accountId,
            name: res.data.name || 'Unnamed Account',
            lastKnownBalance: res.data.balance,
            lastSyncedAt: syncedAt,
          };
          const exists = prev.some((a) => a.accountId === entry.accountId);
          return exists
            ? prev.map((a) => (a.accountId === entry.accountId ? { ...a, ...entry } : a))
            : [entry, ...prev];
        });
        return res;
      } catch (err) {
        setBalanceError(err);
        return null;
      } finally {
        setBalanceLoading(false);
      }
    },
    [activeAccountId]
  );

  const recordSessionReceipt = useCallback((receipt) => {
    setSessionReceipts((prev) => [receipt, ...prev].slice(0, 50));
    if (receipt?.accountId && receipt?.newBalance !== undefined && receipt?.newBalance !== null) {
      const syncedAt = receipt.timestamp || new Date().toISOString();
      setSavedAccounts((prev) =>
        prev.map((a) =>
          a.accountId === receipt.accountId
            ? { ...a, lastKnownBalance: receipt.newBalance, lastSyncedAt: syncedAt }
            : a
        )
      );
      setActiveBalance((prev) =>
        prev && prev.accountId === receipt.accountId
          ? { ...prev, balance: receipt.newBalance, syncedAt }
          : prev
      );
    }
  }, []);

  const clearSessionReceipts = useCallback(() => {
    setSessionReceipts([]);
  }, []);

  useEffect(() => {
    refreshHealth();
  }, [refreshHealth]);

  useEffect(() => {
    if (activeAccountId && !activeBalance) {
      refreshActiveBalance(activeAccountId);
    }
    // Intentionally run once on mount to hydrate active account balance from live backend
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = {
    savedAccounts,
    activeAccountId,
    activeBalance,
    balanceLoading,
    balanceError,
    backendHealth,
    sessionReceipts,
    refreshHealth,
    upsertSavedAccount,
    removeSavedAccount,
    setActiveAccountId,
    refreshActiveBalance,
    recordSessionReceipt,
    clearSessionReceipts,
  };

  return <VaultContext.Provider value={value}>{children}</VaultContext.Provider>;
}

export function useVault() {
  const ctx = useContext(VaultContext);
  if (!ctx) throw new Error('useVault must be used within a VaultProvider');
  return ctx;
}
