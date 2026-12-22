import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Info,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatAmount, httpStatusLabel } from '../utils/format';
import CopyButton from './CopyButton';
import StatusBadge from './StatusBadge';

export default function PaymentResultCard({
  status, // 'PROCESSING' | 'COMPLETED' | 'FAILED' | null
  result,
  idempotencyKey,
  accountId,
  instructionType,
  amount,
  onReplaySameKey,
  onStartNewPayment,
  isBusy,
}) {
  if (!status && !result) return null;

  const isProcessing = status === 'PROCESSING';
  const bizStatus = isProcessing ? 'PROCESSING' : String(result?.data?.status || 'UNKNOWN').toUpperCase();
  const isCompleted = bizStatus === 'COMPLETED';
  const isFailed = bizStatus === 'FAILED';
  const isReplay = Boolean(result?.isReplay);
  const httpStatus = result?.httpStatus;
  const httpFailedMismatch = !isProcessing && httpStatus >= 200 && httpStatus < 300 && isFailed;

  const borderAccent = isProcessing
    ? 'border-amber-500/35'
    : isCompleted
      ? 'border-emerald-500/35'
      : 'border-rose-500/35';

  const headerBg = isProcessing
    ? 'bg-amber-500/10'
    : isCompleted
      ? 'bg-emerald-500/10'
      : 'bg-rose-500/10';

  const HeaderIcon = isProcessing ? Clock : isCompleted ? CheckCircle2 : XCircle;
  const iconColor = isProcessing ? 'text-amber-400' : isCompleted ? 'text-emerald-400' : 'text-rose-400';

  return (
    <div className={`vault-card overflow-hidden border ${borderAccent}`}>
      <div className={`flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-5 py-4 ${headerBg}`}>
        <div className="flex items-center gap-3">
          <HeaderIcon className={`h-5 w-5 ${iconColor} ${isProcessing ? 'animate-pulse' : ''}`} />
          <div>
            <h3 className="text-sm font-semibold text-white">
              {isProcessing
                ? 'Processing Ledger Instruction'
                : isCompleted
                  ? isReplay
                    ? 'Payment Confirmed (Idempotent Replay)'
                    : 'Payment Completed'
                  : isReplay
                    ? 'Payment Failed (Cached Decline Replayed)'
                    : 'Payment Failed'}
            </h3>
            <p className="text-xs text-slate-300">
              {isProcessing
                ? 'Awaiting authoritative outcome from Spring Boot clearing core...'
                : isReplay
                  ? 'Redis intercepted the duplicate Idempotency-Key; PostgreSQL balance was not mutated again.'
                  : 'First-seen instruction evaluated under PostgreSQL tuple lock and cached in Redis.'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusBadge status={bizStatus} size="lg" />
          {!isProcessing && (
            <StatusBadge status={isReplay ? 'REPLAY' : 'INITIAL'} size="sm" />
          )}
        </div>
      </div>

      <div className="space-y-4 p-5">
        {/* Explicit HTTP vs Business Status clarification */}
        {!isProcessing && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="vault-card-subtle p-3.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                HTTP Transport Status
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span className="font-mono text-base font-semibold text-white">{httpStatus}</span>
                <span className="text-xs text-slate-300">{httpStatusLabel(httpStatus)}</span>
              </div>
            </div>
            <div className="vault-card-subtle p-3.5">
              <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
                Business Transaction Status
              </div>
              <div className="mt-1.5 flex items-center gap-2">
                <span
                  className={`font-mono text-base font-semibold ${
                    isCompleted ? 'text-emerald-400' : isFailed ? 'text-rose-400' : 'text-amber-400'
                  }`}
                >
                  {bizStatus}
                </span>
                {result?.latencyMs != null && (
                  <span className="ml-auto font-mono text-xs text-slate-400">
                    {result.latencyMs} ms
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {httpFailedMismatch && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3.5 text-xs leading-relaxed text-rose-100">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            <div>
              <strong className="font-semibold text-rose-200">
                Transport vs. Business Outcome Notice:
              </strong>{' '}
              The backend returned <code className="font-mono text-white">HTTP {httpStatus}</code>{' '}
              because it evaluated and cached the instruction envelope in Redis,{' '}
              <strong>not</strong> because the payment succeeded. The business outcome is{' '}
              <code className="font-mono text-rose-300">FAILED</code> — no ledger debit was posted.
            </div>
          </div>
        )}

        {/* Result Details Grid */}
        <div className="space-y-3 rounded-xl border border-slate-800/80 bg-obsidian-950/70 p-4 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-slate-400">Transaction ID</span>
            {isProcessing ? (
              <span className="font-mono text-xs text-amber-300">Pending...</span>
            ) : result?.data?.transactionId ? (
              <div className="flex items-center gap-2">
                <span className="break-all font-mono text-xs text-slate-100">
                  {result.data.transactionId}
                </span>
                <CopyButton value={result.data.transactionId} label="Transaction ID copied" size="xs" />
              </div>
            ) : (
              <span className="font-mono text-xs text-slate-500">null (no journal row emitted)</span>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
            <span className="text-slate-400">Updated Balance</span>
            <span className="font-mono text-lg font-semibold tabular-nums text-white">
              {isProcessing ? '—' : formatAmount(result?.data?.newBalance)}
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-3">
            <span className="text-slate-400">Instruction</span>
            <span className="font-mono text-xs text-slate-200">
              {instructionType} · {formatAmount(amount, { maxDecimals: 4 })}
            </span>
          </div>

          <div className="border-t border-slate-800/70 pt-3">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="text-xs uppercase tracking-wider text-slate-500">Idempotency-Key</span>
              <CopyButton value={idempotencyKey} label="Idempotency-Key copied" size="xs" />
            </div>
            <div className="break-all font-mono text-xs text-cyan-300">{idempotencyKey}</div>
          </div>

          {!isProcessing && result?.data?.message && (
            <div className="border-t border-slate-800/70 pt-3">
              <div className="text-xs uppercase tracking-wider text-slate-500">Backend Message</div>
              <div className="mt-1 rounded-lg border border-rose-500/20 bg-rose-500/10 px-3 py-2 font-mono text-xs text-rose-200">
                {result.data.message}
              </div>
            </div>
          )}
        </div>

        {/* Actions */}
        {!isProcessing && (
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={onReplaySameKey}
              disabled={isBusy}
              className="vault-btn-secondary"
              title="Re-send the exact same request with the same Idempotency-Key to verify Redis deduplication"
            >
              <RefreshCw className="h-4 w-4 text-cyan-400" />
              Replay Same Key
            </button>
            <button
              type="button"
              onClick={onStartNewPayment}
              disabled={isBusy}
              className="vault-btn-primary"
            >
              <PlusCircle className="h-4 w-4" />
              Start New Payment
            </button>
            <Link
              to={`/balance?accountId=${encodeURIComponent(accountId || '')}`}
              className="ml-auto inline-flex items-center gap-1.5 text-xs font-medium text-blue-400 transition hover:text-blue-300"
            >
              Verify Live Balance
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {isCompleted && !isProcessing && (
          <div className="flex items-center gap-2 text-[11px] text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            Try clicking <strong className="text-slate-200">Replay Same Key</strong> to watch the
            backend return <code className="font-mono text-cyan-300">HTTP 200 OK</code> without
            changing the balance again.
          </div>
        )}
      </div>
    </div>
  );
}
