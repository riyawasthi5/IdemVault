import { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Info,
  Loader2,
  Trash2,
  UserPlus,
  Wallet,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import CopyButton from '../components/CopyButton';
import ErrorAlert from '../components/ErrorAlert';
import { useVault } from '../context/VaultContext';
import { createAccount } from '../services/api';
import { formatAmount, hasFractionalPart, truncateId } from '../utils/format';

export default function CreateAccount() {
  const { savedAccounts, upsertSavedAccount, removeSavedAccount, refreshActiveBalance } = useVault();

  const [name, setName] = useState('');
  const [initialBalance, setInitialBalance] = useState('1000');
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [apiError, setApiError] = useState(null);
  const [createdResult, setCreatedResult] = useState(null);

  const validate = () => {
    const errors = {};
    if (!name.trim()) {
      errors.name = 'Customer name is required.';
    } else if (name.trim().length > 255) {
      errors.name = 'Customer name must be 255 characters or fewer.';
    }

    if (initialBalance === '' || initialBalance === null) {
      errors.initialBalance = 'Initial balance is required.';
    } else {
      const num = Number(initialBalance);
      if (Number.isNaN(num)) {
        errors.initialBalance = 'Enter a valid numeric balance.';
      } else if (num < 0) {
        errors.initialBalance = 'Initial balance cannot be negative.';
      }
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setApiError(null);

    if (!validate()) return;

    setSubmitting(true);
    try {
      const result = await createAccount({
        name: name.trim(),
        initialBalance: Number(initialBalance),
      });

      setCreatedResult(result);
      upsertSavedAccount(result.data, { setActive: true });
      toast.success(`Account created for ${result.data.name}`);
      setName('');
      setInitialBalance('1000');
      setFieldErrors({});
    } catch (err) {
      setApiError(err);
      toast.error(err.title || 'Failed to create account');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
      {/* Form Column */}
      <div className="space-y-6 lg:col-span-3">
        <div className="vault-card p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 text-cyan-300">
              <UserPlus className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-white">Provision Ledger Account</h2>
              <p className="text-xs text-slate-400">
                Sends <code className="font-mono text-slate-300">POST /accounts</code> to create a
                new PostgreSQL account tuple.
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            <div>
              <label htmlFor="customer-name" className="vault-label">
                Customer Name
              </label>
              <input
                id="customer-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (fieldErrors.name) setFieldErrors((p) => ({ ...p, name: undefined }));
                }}
                placeholder="e.g. Test Customer"
                maxLength={255}
                disabled={submitting}
                className="vault-input"
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={fieldErrors.name ? 'customer-name-error' : undefined}
              />
              {fieldErrors.name && (
                <p id="customer-name-error" className="mt-1.5 text-xs text-rose-400">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="initial-balance" className="vault-label">
                Initial Balance
              </label>
              <input
                id="initial-balance"
                type="number"
                step="any"
                min="0"
                value={initialBalance}
                onChange={(e) => {
                  setInitialBalance(e.target.value);
                  if (fieldErrors.initialBalance) {
                    setFieldErrors((p) => ({ ...p, initialBalance: undefined }));
                  }
                }}
                placeholder="1000"
                disabled={submitting}
                className="vault-input font-mono tabular-nums"
                aria-invalid={Boolean(fieldErrors.initialBalance)}
                aria-describedby="initial-balance-help"
              />
              {fieldErrors.initialBalance ? (
                <p className="mt-1.5 text-xs text-rose-400">{fieldErrors.initialBalance}</p>
              ) : (
                <p
                  id="initial-balance-help"
                  className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400"
                >
                  <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span>
                    PostgreSQL schema stores whole-unit values (
                    <code className="font-mono text-slate-300">DECIMAL(19, 0)</code>).
                  </span>
                </p>
              )}
              {hasFractionalPart(initialBalance) && !fieldErrors.initialBalance && (
                <p className="mt-1.5 text-xs text-amber-300">
                  Note: Fractional decimals may be rounded or truncated by PostgreSQL{' '}
                  <code className="font-mono">DECIMAL(19, 0)</code>.
                </p>
              )}
            </div>

            {apiError && <ErrorAlert error={apiError} />}

            <button type="submit" disabled={submitting} className="vault-btn-primary w-full py-3">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Provisioning Account...
                </>
              ) : (
                <>
                  <UserPlus className="h-4 w-4" />
                  Create Account
                </>
              )}
            </button>
          </form>
        </div>

        {/* Success Result Card */}
        {createdResult && (
          <div className="vault-card overflow-hidden border border-emerald-500/35">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 bg-emerald-500/10 px-5 py-3.5">
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                <span className="text-sm font-semibold text-white">Account Created Successfully</span>
              </div>
              <span className="rounded-md bg-black/30 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                HTTP {createdResult.httpStatus} · {createdResult.latencyMs} ms
              </span>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  Account UUID
                </div>
                <div className="mt-1.5 flex items-center gap-2 rounded-xl border border-slate-800 bg-obsidian-950/80 px-3.5 py-2.5">
                  <span className="min-w-0 flex-1 break-all font-mono text-sm text-cyan-300">
                    {createdResult.data.accountId}
                  </span>
                  <CopyButton
                    value={createdResult.data.accountId}
                    label="Account UUID copied"
                    buttonText="Copy"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="vault-card-subtle p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">Holder</div>
                  <div className="mt-1 truncate text-sm font-medium text-white">
                    {createdResult.data.name}
                  </div>
                </div>
                <div className="vault-card-subtle p-3.5">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Opening Balance
                  </div>
                  <div className="mt-1 font-mono text-base font-semibold tabular-nums text-emerald-400">
                    {formatAmount(createdResult.data.balance)}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link
                  to={`/payments?accountId=${encodeURIComponent(createdResult.data.accountId)}`}
                  className="vault-btn-primary text-xs"
                >
                  Send Payment
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to={`/balance?accountId=${encodeURIComponent(createdResult.data.accountId)}`}
                  className="vault-btn-secondary text-xs"
                >
                  <Wallet className="h-3.5 w-3.5" />
                  Inspect Balance
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Locally Saved Accounts Column */}
      <div className="space-y-4 lg:col-span-2">
        <div className="vault-card p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-white">Saved Account UUIDs</h3>
            <span className="rounded-md border border-slate-800 bg-obsidian-950 px-2 py-0.5 font-mono text-[10px] text-slate-400">
              {savedAccounts.length}
            </span>
          </div>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Stored locally in this browser for quick selection because the backend has no{' '}
            <code className="font-mono text-slate-300">GET /accounts</code> endpoint.
          </p>

          {savedAccounts.length === 0 ? (
            <div className="mt-5 rounded-xl border border-dashed border-slate-800 bg-obsidian-950/50 px-4 py-8 text-center text-xs text-slate-500">
              Accounts you create or look up will appear here.
            </div>
          ) : (
            <div className="mt-4 space-y-2.5">
              {savedAccounts.map((acc) => (
                <div
                  key={acc.accountId}
                  className="vault-card-subtle space-y-2 p-3.5 transition hover:border-slate-700"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium text-white">{acc.name}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {truncateId(acc.accountId, 10, 6)}
                      </div>
                    </div>
                    <div className="text-right font-mono text-sm font-semibold tabular-nums text-cyan-300">
                      {formatAmount(acc.lastKnownBalance)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <CopyButton value={acc.accountId} label="Account UUID copied" size="xs" />
                    <Link
                      to={`/payments?accountId=${encodeURIComponent(acc.accountId)}`}
                      onClick={() => refreshActiveBalance(acc.accountId)}
                      className="rounded-lg border border-slate-700/80 bg-obsidian-900 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-blue-500/50 hover:text-white"
                    >
                      Use
                    </Link>
                    <button
                      type="button"
                      onClick={() => removeSavedAccount(acc.accountId)}
                      aria-label={`Remove ${acc.name} from local list`}
                      className="ml-auto rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
