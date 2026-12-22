import { formatAmount, truncateId } from '../utils/format';

export default function AccountPicker({ accounts, selectedId, onSelect, label = 'Saved in this browser' }) {
  if (!accounts || accounts.length === 0) return null;

  return (
    <div className="mt-2">
      <div className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-500">
        {label}
      </div>
      <div className="flex flex-wrap gap-2">
        {accounts.map((acc) => {
          const active = acc.accountId === selectedId;
          return (
            <button
              key={acc.accountId}
              type="button"
              onClick={() => onSelect(acc.accountId)}
              className={`group inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                active
                  ? 'border-blue-500/60 bg-blue-500/15 text-blue-100'
                  : 'border-slate-800 bg-obsidian-950/70 text-slate-300 hover:border-slate-700 hover:bg-obsidian-850 hover:text-white'
              }`}
            >
              <span className="max-w-[120px] truncate font-medium">{acc.name}</span>
              <span className="font-mono text-[10px] text-slate-400">
                {truncateId(acc.accountId, 6, 4)}
              </span>
              {acc.lastKnownBalance !== undefined && acc.lastKnownBalance !== null && (
                <span className="rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-cyan-300">
                  {formatAmount(acc.lastKnownBalance)}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
