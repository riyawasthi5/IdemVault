import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  RefreshCw,
  Search,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';
import AccountPicker from '../components/AccountPicker';
import CopyButton from '../components/CopyButton';
import ErrorAlert from '../components/ErrorAlert';
import { BalanceSkeleton } from '../components/Skeleton';
import { useVault } from '../context/VaultContext';
import { getAccountBalance } from '../services/api';
import { formatAmount, formatTimestamp, isValidUuid } from '../utils/format';

export default function Balance() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { savedAccounts, activeAccountId, upsertSavedAccount } = useVault();

  const initialId = searchParams.get('accountId') || activeAccountId || '';
  const [inputId, setInputId] = useState(initialId);
  const [fieldError, setFieldError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [snapshot, setSnapshot] = useState(null);

  const fetchBalance = async (targetId, { silent = false } = {}) => {
    const trimmed = (targetId ?? inputId).trim();
    if (!trimmed) {
      setFieldError('Enter an account UUID to look up its balance.');
      return;
    }
    if (!isValidUuid(trimmed)) {
      setFieldError('Invalid UUID format. Expected 36-character UUID.');
      return;
    }

    setFieldError(null);
    setApiError(null);
    setLoading(true);
    try {
      const res = await getAccountBalance(trimmed);
      const syncedAt = new Date().toISOString();
      setSnapshot({
        ...res.data,
        httpStatus: res.httpStatus,
        latencyMs: res.latencyMs,
        syncedAt,
      });
      upsertSavedAccount(res.data, { setActive: true });
      setSearchParams({ accountId: res.data.accountId }, { replace: true });
      if (!silent) toast.success('Committed balance fetched');
    } catch (err) {
      setApiError(err);
      setSnapshot(null);
      if (!silent) toast.error(err.title || 'Failed to fetch balance');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const qpId = searchParams.get('accountId') || activeAccountId;
    if (qpId && isValidUuid(qpId)) {
      setInputId(qpId);
      fetchBalance(qpId, { silent: true });
    }
    // Load initial balance only on mount or when query param changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = (e) => {
    e.preventDefault();
    fetchBalance(inputId);
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* Lookup Form */}
      <div className="vault-card p-6">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
            <Wallet className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-white">Query Account Balance</h2>
            <p className="text-xs text-slate-400">
              Non-locking MVCC read via{' '}
              <code className="font-mono text-slate-300">GET /accounts/&#123;id&#125;/balance</code>.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="mt-5">
          <label htmlFor="balance-account-id" className="vault-label">
            Account UUID
          </label>
          <div className="flex flex-col gap-2.5 sm:flex-row">
            <input
              id="balance-account-id"
              type="text"
              value={inputId}
              onChange={(e) => {
                setInputId(e.target.value);
                if (fieldError) setFieldError(null);
              }}
              placeholder="550e8400-e29b-41d4-a716-446655440000"
              disabled={loading}
              className="vault-input flex-1 font-mono text-xs sm:text-sm"
              aria-invalid={Boolean(fieldError)}
            />
            <button type="submit" disabled={loading} className="vault-btn-primary shrink-0 px-5">
              <Search className="h-4 w-4" />
              {loading ? 'Fetching...' : 'Fetch Balance'}
            </button>
          </div>
          {fieldError && <p className="mt-1.5 text-xs text-rose-400">{fieldError}</p>}

          <AccountPicker
            accounts={savedAccounts}
            selectedId={inputId}
            onSelect={(id) => {
              setInputId(id);
              fetchBalance(id);
            }}
          />
        </form>
      </div>

      {/* Error State */}
      {apiError && (
        <ErrorAlert
          error={apiError}
          onRetry={() => fetchBalance(inputId)}
          retryLabel="Retry Lookup"
        />
      )}

      {/* Loading Skeleton */}
      {loading && (
        <div className="vault-card p-6">
          <BalanceSkeleton />
        </div>
      )}

      {/* Balance Snapshot Card */}
      {!loading && snapshot && (
        <div className="vault-card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-obsidian-950/60 px-6 py-4">
            <div>
              <div className="text-xs font-medium uppercase tracking-wider text-slate-400">
                Committed Balance Snapshot
              </div>
              <div className="mt-0.5 text-sm font-semibold text-white">{snapshot.name}</div>
            </div>
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-slate-700/80 bg-obsidian-900 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                HTTP {snapshot.httpStatus} · {snapshot.latencyMs} ms
              </span>
              <button
                type="button"
                onClick={() => fetchBalance(snapshot.accountId)}
                disabled={loading}
                className="vault-btn-secondary px-3 py-1.5 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>

          <div className="space-y-6 p-6">
            <div>
              <div className="text-xs text-slate-400">Current Balance</div>
              <div className="mt-2 flex flex-wrap items-baseline gap-3">
                <span className="font-mono text-5xl font-bold tracking-tight tabular-nums text-white">
                  {formatAmount(snapshot.balance)}
                </span>
                <span className="text-xs text-slate-500">ledger units</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-obsidian-950/80 p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                  Account ID
                </span>
                <CopyButton value={snapshot.accountId} label="Account UUID copied" size="xs" />
              </div>
              <div className="mt-1.5 break-all font-mono text-sm text-cyan-300">
                {snapshot.accountId}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800/80 pt-4">
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                Last refreshed {formatTimestamp(snapshot.syncedAt)}
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to={`/payments?accountId=${encodeURIComponent(snapshot.accountId)}&type=DEBIT`}
                  className="vault-btn-secondary px-3 py-2 text-xs"
                >
                  <ArrowUpRight className="h-3.5 w-3.5 text-rose-400" />
                  Debit Account
                </Link>
                <Link
                  to={`/payments?accountId=${encodeURIComponent(snapshot.accountId)}&type=CREDIT`}
                  className="vault-btn-primary px-3 py-2 text-xs"
                >
                  <ArrowDownLeft className="h-3.5 w-3.5" />
                  Credit Account
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Initial Empty State */}
      {!loading && !snapshot && !apiError && (
        <div className="vault-card flex flex-col items-center justify-center px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-800 bg-obsidian-950 text-slate-500">
            <Wallet className="h-5 w-5" />
          </div>
          <h3 className="mt-4 text-sm font-semibold text-slate-200">No Account Loaded</h3>
          <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
            Paste an existing account UUID above or create a new account to query its real balance
            directly from PostgreSQL.
          </p>
          <Link to="/accounts/new" className="mt-4 vault-btn-secondary text-xs">
            Create New Account
          </Link>
        </div>
      )}
    </div>
  );
}
