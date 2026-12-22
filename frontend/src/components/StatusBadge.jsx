import { CheckCircle2, Clock, Layers, RefreshCw, XCircle } from 'lucide-react';

const CONFIG = {
  COMPLETED: {
    classes: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
    dot: 'bg-emerald-400',
    icon: CheckCircle2,
    label: 'COMPLETED',
  },
  FAILED: {
    classes: 'border-rose-500/30 bg-rose-500/10 text-rose-300',
    dot: 'bg-rose-400',
    icon: XCircle,
    label: 'FAILED',
  },
  PROCESSING: {
    classes: 'border-amber-500/30 bg-amber-500/10 text-amber-300',
    dot: 'bg-amber-400 animate-pulse',
    icon: Clock,
    label: 'PROCESSING',
  },
  REPLAY: {
    classes: 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
    dot: 'bg-cyan-400',
    icon: RefreshCw,
    label: 'REPLAY HIT',
  },
  INITIAL: {
    classes: 'border-violet-500/30 bg-violet-500/10 text-violet-300',
    dot: 'bg-violet-400',
    icon: Layers,
    label: 'INITIAL EXECUTION',
  },
};

export default function StatusBadge({ status, label, showIcon = true, size = 'sm' }) {
  const normalized = String(status || '').toUpperCase();
  const cfg = CONFIG[normalized] || {
    classes: 'border-slate-700 bg-slate-800/80 text-slate-300',
    dot: 'bg-slate-400',
    icon: Clock,
    label: normalized || 'UNKNOWN',
  };
  const Icon = cfg.icon;
  const sizeClasses = size === 'lg' ? 'px-3 py-1 text-xs font-semibold tracking-wide' : 'px-2.5 py-0.5 text-[11px] font-medium';

  return (
    <span className={`vault-badge ${cfg.classes} ${sizeClasses}`}>
      {showIcon ? <Icon className="h-3.5 w-3.5 shrink-0" /> : <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`} />}
      {label || cfg.label}
    </span>
  );
}
