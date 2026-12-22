import { useEffect } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { formatAmount } from '../utils/format';

export default function ConfirmModal({
  open,
  title,
  accountId,
  amount,
  type,
  idempotencyKey,
  submitting = false,
  onConfirm,
  onCancel,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !submitting) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, submitting, onCancel]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-obsidian-950/80 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700/80 bg-obsidian-900 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div>
              <h3 id="confirm-modal-title" className="text-base font-semibold text-white">
                {title || 'Confirm Debit Instruction'}
              </h3>
              <p className="text-xs text-slate-400">
                Review details before posting to the ledger.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            aria-label="Close confirmation dialog"
            className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-3 rounded-xl border border-slate-800 bg-obsidian-950/80 p-4 text-sm">
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Instruction Type</span>
            <span className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2 py-0.5 font-mono text-xs font-semibold text-rose-300">
              {type}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="text-slate-400">Amount</span>
            <span className="font-mono text-base font-semibold tabular-nums text-white">
              {formatAmount(amount, { maxDecimals: 4 })}
            </span>
          </div>
          <div className="border-t border-slate-800/80 pt-3">
            <div className="text-xs uppercase tracking-wider text-slate-500">Account UUID</div>
            <div className="mt-1 break-all font-mono text-xs text-slate-200">{accountId}</div>
          </div>
          <div className="border-t border-slate-800/80 pt-3">
            <div className="text-xs uppercase tracking-wider text-slate-500">Idempotency-Key</div>
            <div className="mt-1 break-all font-mono text-xs text-cyan-300">{idempotencyKey}</div>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-slate-400">
          This key will be preserved if a network error occurs, preventing duplicate ledger debits
          on retry.
        </p>

        <div className="mt-6 flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="vault-btn-secondary"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={submitting}
            className="vault-btn-danger"
          >
            {submitting ? 'Submitting...' : `Confirm ${type}`}
          </button>
        </div>
      </div>
    </div>
  );
}
