import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Info,
  KeyRound,
  Loader2,
  Lock,
  PlusCircle,
  RefreshCw,
  Send,
  ShieldCheck,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useSearchParams } from 'react-router-dom';
import AccountPicker from '../components/AccountPicker';
import ConfirmModal from '../components/ConfirmModal';
import CopyButton from '../components/CopyButton';
import ErrorAlert from '../components/ErrorAlert';
import PaymentResultCard from '../components/PaymentResultCard';
import { useVault } from '../context/VaultContext';
import { processTransaction } from '../services/api';
import {
  formatAmount,
  generateIdempotencyKey,
  hasFractionalPart,
  isValidUuid,
} from '../utils/format';

/**
 * Payment / Transfer Page
 *
 * Critical Idempotency Guarantees:
 * 1. Exactly one Idempotency-Key is generated per new payment instruction.
 * 2. Retrying after a network failure, timeout, or 5xx ALWAYS reuses the exact same key.
 * 3. Editing payload fields is locked once an instruction has been attempted (or outcome uncertain),
 *    so the user never silently mismatches payload and key.
 * 4. A fresh key is generated ONLY when the user explicitly clicks "Start New Payment".
 * 5. Never assumes success until the backend confirms business status === "COMPLETED".
 */
export default function Payments() {
  const [searchParams] = useSearchParams();
  const { savedAccounts, activeAccountId, recordSessionReceipt } = useVault();

  const initialType =
    searchParams.get('type')?.toUpperCase() === 'CREDIT' ? 'CREDIT' : 'DEBIT';
  const initialAccountId =
    searchParams.get('accountId') || activeAccountId || '';

  const [accountId, setAccountId] = useState(initialAccountId);
  const [amount, setAmount] = useState('');
  const [type, setType] = useState(initialType);

  // One key per instruction; NEVER auto-rotated on retry.
  const [idempotencyKey, setIdempotencyKey] = useState(() => generateIdempotencyKey());

  // Instruction lifecycle: 'DRAFT' | 'PROCESSING' | 'UNCERTAIN' | 'SETTLED'
  const [phase, setPhase] = useState('DRAFT');
  const [result, setResult] = useState(null);
  const [apiError, setApiError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);

  // Synchronous ref guard to prevent rapid double-clicks before React re-renders.
  const inFlightRef = useRef(false);

  // Sync query params only when user navigates cleanly in DRAFT state with no entered amount
  useEffect(() => {
    const qpType = searchParams.get('type')?.toUpperCase();
    const qpAcc = searchParams.get('accountId');
    if (phase === 'DRAFT') {
      if (qpType === 'DEBIT' || qpType === 'CREDIT') setType(qpType);
      if (qpAcc) setAccountId(qpAcc);
    }
  }, [searchParams, phase]);

  const isLocked = phase === 'PROCESSING' || phase === 'UNCERTAIN' || phase === 'SETTLED';
  const isProcessing = phase === 'PROCESSING';

  const validate = () => {
    const errors = {};
    if (!accountId.trim()) {
      errors.accountId = 'Account UUID is required.';
    } else if (!isValidUuid(accountId)) {
      errors.accountId = 'Enter a valid UUID (e.g. 550e8400-e29b-41d4-a716-446655440000).';
    }

    if (amount === '' || amount === null) {
      errors.amount = 'Amount is required.';
    } else {
      const num = Number(amount);
      if (Number.isNaN(num)) {
        errors.amount = 'Enter a valid numeric amount.';
      } else if (num < 0.01) {
        errors.amount = 'Amount must be at least 0.01.';
      }
    }

    if (type !== 'DEBIT' && type !== 'CREDIT') {
      errors.type = 'Select DEBIT or CREDIT.';
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const executePayment = async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setConfirmOpen(false);
    setApiError(null);
    setPhase('PROCESSING');

    try {
      const res = await processTransaction({
        accountId: accountId.trim(),
        amount: Number(amount),
        type,
        idempotencyKey,
      });

      setResult(res);
      setPhase('SETTLED');

      const bizStatus = String(res.data?.status || 'UNKNOWN').toUpperCase();

      recordSessionReceipt({
        idempotencyKey,
        accountId: accountId.trim(),
        amount: Number(amount),
        type,
        status: bizStatus,
        transactionId: res.data?.transactionId || null,
        newBalance: res.data?.newBalance,
        message: res.data?.message || null,
        httpStatus: res.httpStatus,
        isReplay: res.isReplay,
        timestamp: res.timestamp,
      });

      if (bizStatus === 'COMPLETED') {
        toast.success(
          res.isReplay
            ? 'Idempotent replay returned (HTTP 200) — balance unchanged'
            : `${type} completed (HTTP ${res.httpStatus})`
        );
      } else if (bizStatus === 'FAILED') {
        toast.error(
          `Payment failed: ${res.data?.message || 'Declined by backend'} (HTTP ${res.httpStatus})`
        );
      } else {
        toast(`Status: ${bizStatus} (HTTP ${res.httpStatus})`);
      }
    } catch (err) {
      setApiError(err);
      if (err.isUncertainOutcome) {
        // CRITICAL: keep the exact same idempotency key so the retry is deduplicated.
        setPhase('UNCERTAIN');
        toast.error('Outcome uncertain — retry with the SAME Idempotency-Key');
      } else {
        // Deterministic client/validation rejection (e.g. 400). Allow fixing fields while keeping key.
        setPhase('DRAFT');
        toast.error(err.title || 'Payment request rejected');
      }
    } finally {
      inFlightRef.current = false;
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (inFlightRef.current || isProcessing) return;

    if (!validate()) return;

    // Require explicit confirmation before initiating a DEBIT instruction
    if (type === 'DEBIT' && phase === 'DRAFT') {
      setConfirmOpen(true);
      return;
    }

    executePayment();
  };

  const handleStartNewPayment = () => {
    if (inFlightRef.current) return;
    setResult(null);
    setApiError(null);
    setFieldErrors({});
    setAmount('');
    setIdempotencyKey(generateIdempotencyKey());
    setPhase('DRAFT');
    toast.success('New Idempotency-Key generated for next payment');
  };

  const keyStateBadge =
    phase === 'PROCESSING'
      ? { label: 'In-Flight (Locked)', cls: 'border-amber-500/30 bg-amber-500/10 text-amber-300' }
      : phase === 'UNCERTAIN'
        ? {
            label: 'Preserved for Safe Retry',
            cls: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
          }
        : phase === 'SETTLED'
          ? {
              label: result?.isReplay ? 'Bound (Replayed)' : 'Bound (Cached 24h)',
              cls: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
            }
          : { label: 'Ready (Unused)', cls: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300' };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Payment Form */}
        <div className="vault-card p-6 lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-white">New Payment Instruction</h2>
              <p className="text-xs text-slate-400">
                Calls <code className="font-mono text-slate-300">POST /transactions</code> with
                mandatory <code className="font-mono text-cyan-300">Idempotency-Key</code> header.
              </p>
            </div>
            {isLocked && (
              <span className="vault-badge border-slate-700 bg-obsidian-950 text-slate-300">
                <Lock className="h-3 w-3 text-amber-400" />
                Locked to Key
              </span>
            )}
          </div>

          <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
            {/* Transaction Type Selector */}
            <div>
              <span className="vault-label">Transaction Type</span>
              <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Transaction type">
                <button
                  type="button"
                  role="radio"
                  aria-checked={type === 'DEBIT'}
                  disabled={isLocked}
                  onClick={() => setType('DEBIT')}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                    type === 'DEBIT'
                      ? 'border-rose-500/60 bg-rose-500/10 text-white shadow-sm'
                      : 'border-slate-800 bg-obsidian-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      type === 'DEBIT' ? 'bg-rose-500/20 text-rose-400' : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">DEBIT</span>
                    <span className="block text-[11px] text-slate-400">Withdraw / Pay out</span>
                  </span>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={type === 'CREDIT'}
                  disabled={isLocked}
                  onClick={() => setType('CREDIT')}
                  className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition ${
                    type === 'CREDIT'
                      ? 'border-emerald-500/60 bg-emerald-500/10 text-white shadow-sm'
                      : 'border-slate-800 bg-obsidian-950/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  } disabled:cursor-not-allowed disabled:opacity-60`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                      type === 'CREDIT'
                        ? 'bg-emerald-500/20 text-emerald-400'
                        : 'bg-slate-800 text-slate-500'
                    }`}
                  >
                    <ArrowDownLeft className="h-4 w-4" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold">CREDIT</span>
                    <span className="block text-[11px] text-slate-400">Deposit / Add funds</span>
                  </span>
                </button>
              </div>
            </div>

            {/* Account UUID */}
            <div>
              <label htmlFor="payment-account-id" className="vault-label">
                Account UUID
              </label>
              <input
                id="payment-account-id"
                type="text"
                value={accountId}
                onChange={(e) => {
                  setAccountId(e.target.value);
                  if (fieldErrors.accountId) {
                    setFieldErrors((p) => ({ ...p, accountId: undefined }));
                  }
                }}
                placeholder="550e8400-e29b-41d4-a716-446655440000"
                disabled={isLocked}
                className="vault-input font-mono text-xs sm:text-sm"
                aria-invalid={Boolean(fieldErrors.accountId)}
              />
              {fieldErrors.accountId && (
                <p className="mt-1.5 text-xs text-rose-400">{fieldErrors.accountId}</p>
              )}
              {!isLocked && (
                <AccountPicker
                  accounts={savedAccounts}
                  selectedId={accountId}
                  onSelect={(id) => {
                    setAccountId(id);
                    if (fieldErrors.accountId) {
                      setFieldErrors((p) => ({ ...p, accountId: undefined }));
                    }
                  }}
                />
              )}
            </div>

            {/* Amount */}
            <div>
              <label htmlFor="payment-amount" className="vault-label">
                Amount
              </label>
              <input
                id="payment-amount"
                type="number"
                step="any"
                min="0.01"
                value={amount}
                onChange={(e) => {
                  setAmount(e.target.value);
                  if (fieldErrors.amount) setFieldErrors((p) => ({ ...p, amount: undefined }));
                }}
                placeholder="100"
                disabled={isLocked}
                className="vault-input font-mono text-base tabular-nums"
                aria-invalid={Boolean(fieldErrors.amount)}
              />
              {fieldErrors.amount ? (
                <p className="mt-1.5 text-xs text-rose-400">{fieldErrors.amount}</p>
              ) : (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-slate-400">
                  <Info className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                  <span>
                    Backend validates <code className="font-mono text-slate-300">&gt;= 0.01</code>;
                    PostgreSQL stores <code className="font-mono text-slate-300">DECIMAL(19, 0)</code>.
                  </span>
                </p>
              )}
              {hasFractionalPart(amount) && !fieldErrors.amount && (
                <p className="mt-1.5 text-xs text-amber-300">
                  Warning: Fractional cents may be truncated/rounded by the database column type.
                </p>
              )}
            </div>

            {/* Idempotency-Key Display */}
            <div className="rounded-xl border border-slate-700/70 bg-obsidian-950/90 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-300">
                  <KeyRound className="h-3.5 w-3.5 text-cyan-400" />
                  Idempotency-Key Header
                </span>
                <span className={`vault-badge ${keyStateBadge.cls}`}>{keyStateBadge.label}</span>
              </div>

              <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-slate-800 bg-obsidian-900/90 px-3 py-2">
                <code className="min-w-0 flex-1 break-all font-mono text-xs text-cyan-300">
                  {idempotencyKey}
                </code>
                <CopyButton value={idempotencyKey} label="Idempotency-Key copied" size="xs" />
              </div>

              <p className="mt-2 text-[11px] leading-relaxed text-slate-400">
                {phase === 'UNCERTAIN'
                  ? 'Outcome was uncertain. Retrying MUST reuse this exact key so Redis deduplicates any already-committed posting.'
                  : phase === 'SETTLED'
                    ? 'This key is bound to the instruction above for 24h in Redis. Use "Replay Same Key" to verify idempotency, or "Start New Payment" to generate a fresh key.'
                    : 'Generated once for this payment instruction. It will never rotate automatically on network retries.'}
              </p>
            </div>

            {/* Uncertain Outcome Warning */}
            {phase === 'UNCERTAIN' && (
              <div className="flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-100">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
                <div>
                  <div className="font-semibold text-amber-200">
                    Outcome Uncertain — Do Not Create a New Key
                  </div>
                  <p className="mt-1">
                    The request failed before returning a confirmed settlement envelope. The ledger
                    may already have committed this {type} of {formatAmount(amount)}. Retry with
                    the preserved <code className="font-mono text-white">Idempotency-Key</code> so
                    Redis returns the original receipt instead of charging twice.
                  </p>
                </div>
              </div>
            )}

            {apiError && (
              <ErrorAlert
                error={apiError}
                onRetry={phase === 'UNCERTAIN' ? executePayment : undefined}
                retryLabel="Retry Safely (Same Key)"
              />
            )}

            {/* Submit / Retry Actions */}
            <div className="flex flex-wrap gap-3 pt-1">
              {phase === 'DRAFT' && (
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="vault-btn-primary flex-1 py-3"
                >
                  <Send className="h-4 w-4" />
                  {type === 'DEBIT' ? 'Review & Send Debit' : 'Submit Credit'}
                </button>
              )}

              {phase === 'PROCESSING' && (
                <button type="button" disabled className="vault-btn-primary flex-1 py-3">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Processing Payment...
                </button>
              )}

              {phase === 'UNCERTAIN' && (
                <>
                  <button
                    type="button"
                    onClick={executePayment}
                    disabled={isProcessing}
                    className="vault-btn-primary flex-1 bg-amber-600 py-3 hover:bg-amber-500 focus:ring-amber-500/40"
                  >
                    <RefreshCw className="h-4 w-4" />
                    Retry Safely (Same Key)
                  </button>
                  <button
                    type="button"
                    onClick={handleStartNewPayment}
                    className="vault-btn-secondary py-3"
                  >
                    <PlusCircle className="h-4 w-4" />
                    New Key
                  </button>
                </>
              )}

              {phase === 'SETTLED' && (
                <>
                  <button
                    type="button"
                    onClick={executePayment}
                    disabled={isProcessing}
                    className="vault-btn-secondary flex-1 py-3"
                  >
                    <RefreshCw className="h-4 w-4 text-cyan-400" />
                    Replay Same Key
                  </button>
                  <button
                    type="button"
                    onClick={handleStartNewPayment}
                    className="vault-btn-primary flex-1 py-3"
                  >
                    <PlusCircle className="h-4 w-4" />
                    Start New Payment
                  </button>
                </>
              )}
            </div>
          </form>
        </div>

        {/* Result & Idempotency Guide Column */}
        <div className="space-y-6 lg:col-span-2">
          {phase === 'PROCESSING' || result ? (
            <PaymentResultCard
              status={phase === 'PROCESSING' ? 'PROCESSING' : result?.data?.status}
              result={result}
              idempotencyKey={idempotencyKey}
              accountId={accountId}
              instructionType={type}
              amount={amount}
              onReplaySameKey={executePayment}
              onStartNewPayment={handleStartNewPayment}
              isBusy={isProcessing}
            />
          ) : (
            <div className="vault-card p-6">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <ShieldCheck className="h-5 w-5 text-cyan-400" />
                How Idempotency Works Here
              </div>
              <ol className="mt-4 space-y-3.5 text-xs leading-relaxed text-slate-300">
                <li className="flex gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-blue-500/40 bg-blue-500/15 font-mono text-[10px] font-semibold text-blue-300">
                    1
                  </span>
                  <span>
                    <strong className="text-white">First submission:</strong> Redis cache misses,
                    PostgreSQL locks the account row (<code className="font-mono">FOR NO KEY UPDATE</code>),
                    updates balance, saves the receipt in Redis (TTL 24h), and returns{' '}
                    <code className="font-mono text-violet-300">HTTP 201 Created</code>.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-cyan-500/40 bg-cyan-500/15 font-mono text-[10px] font-semibold text-cyan-300">
                    2
                  </span>
                  <span>
                    <strong className="text-white">Duplicate / Replay:</strong> Re-sending the same{' '}
                    <code className="font-mono">Idempotency-Key</code> hits Redis immediately and
                    returns <code className="font-mono text-cyan-300">HTTP 200 OK</code> with the
                    exact original receipt — zero second balance mutation.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-rose-500/40 bg-rose-500/15 font-mono text-[10px] font-semibold text-rose-300">
                    3
                  </span>
                  <span>
                    <strong className="text-white">Insufficient funds:</strong> Backend returns{' '}
                    <code className="font-mono">HTTP 201</code> with business status{' '}
                    <code className="font-mono text-rose-300">FAILED</code>. The UI clearly marks
                    this as a failed payment.
                  </span>
                </li>
              </ol>
            </div>
          )}

          {/* Backend Note */}
          <div className="vault-card-subtle p-4 text-xs leading-relaxed text-slate-400">
            <div className="flex items-center gap-2 font-medium text-slate-200">
              <Info className="h-3.5 w-3.5 text-blue-400" />
              Backend Contract Note
            </div>
            <p className="mt-1.5">
              Business declines (<code className="font-mono text-rose-300">FAILED</code>) are also
              cached in Redis under the supplied key. Click{' '}
              <strong className="text-slate-200">Start New Payment</strong> before trying a smaller
              amount after an insufficient-funds response.
            </p>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for DEBIT */}
      <ConfirmModal
        open={confirmOpen}
        title="Confirm Debit Payment"
        accountId={accountId}
        amount={amount}
        type={type}
        idempotencyKey={idempotencyKey}
        submitting={isProcessing}
        onConfirm={executePayment}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
}
