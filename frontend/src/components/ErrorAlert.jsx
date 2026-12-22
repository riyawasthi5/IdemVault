import { AlertTriangle, WifiOff, XCircle } from 'lucide-react';

export default function ErrorAlert({ error, onRetry, retryLabel = 'Retry' }) {
  if (!error) return null;

  const isWarning = error.isUncertainOutcome || error.isNetworkError;
  const Icon = error.isNetworkError ? WifiOff : error.isUncertainOutcome ? AlertTriangle : XCircle;
  const containerClass = isWarning
    ? 'border-amber-500/30 bg-amber-500/10 text-amber-100'
    : 'border-rose-500/30 bg-rose-500/10 text-rose-100';
  const iconClass = isWarning ? 'text-amber-400' : 'text-rose-400';

  return (
    <div
      role="alert"
      className={`rounded-xl border p-4 ${containerClass}`}
    >
      <div className="flex items-start gap-3">
        <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${iconClass}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm font-semibold">{error.title || 'Request Error'}</h4>
            {error.status ? (
              <span className="rounded-md bg-black/30 px-1.5 py-0.5 font-mono text-[11px]">
                HTTP {error.status}
              </span>
            ) : error.code ? (
              <span className="rounded-md bg-black/30 px-1.5 py-0.5 font-mono text-[11px]">
                {error.code}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-sm leading-relaxed text-slate-200/90">{error.message}</p>
          {error.isCorsLikely && (
            <p className="mt-2 rounded-lg border border-amber-400/20 bg-black/25 px-3 py-2 text-xs text-amber-200/90">
              Tip: Use <code className="font-mono text-amber-100">VITE_API_BASE_URL=/api</code> with
              the Vite dev proxy, or enable Spring Boot CORS for{' '}
              <code className="font-mono text-amber-100">Idempotency-Key</code>.
            </p>
          )}
          {onRetry && (
            <div className="mt-3">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-white/15"
              >
                {retryLabel}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
