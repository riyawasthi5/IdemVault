import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  Database,
  ExternalLink,
  Info,
  RefreshCw,
  Server,
  ShieldCheck,
  UserPlus,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import AccountPicker from '../components/AccountPicker';
import CopyButton from '../components/CopyButton';
import ErrorAlert from '../components/ErrorAlert';
import { BalanceSkeleton } from '../components/Skeleton';
import StatusBadge from '../components/StatusBadge';
import { useVault } from '../context/VaultContext';
import { SWAGGER_URL } from '../services/api';
import { formatAmount, formatTimestamp, truncateId } from '../utils/format';

function UnavailableStatCard({ title, icon: Icon, reason }) {
  return (
    <div className="vault-card p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium uppercase tracking-wider text-slate-400">{title}</span>
        <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-obsidian-950/70 text-slate-500">
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="font-mono text-2xl font-semibold text-slate-500">—</span>
        <span className="rounded-md border border-slate-700/80 bg-slate-800/60 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-slate-400">
          Unavailable
        </span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-slate-500">{reason}</p>
    </div>
  );
}

export default function Dashboard() {
  const {
    savedAccounts,
    activeAccountId,
    activeBalance,
    balanceLoading,
    balanceError,
    backendHealth,
    sessionReceipts,
    refreshActiveBalance,
    refreshHealth,
  } = useVault();

  // Only plot REAL non-replay session submissions made during this browser session.
  const uniqueSessionExecutions = sessionReceipts.filter((r) => !r.isReplay);
  const chartData = [...uniqueSessionExecutions]
    .slice(0, 12)
    .reverse()
    .map((item, idx) => ({
      label: `#${idx + 1}`,
      amount: Number(item.amount) || 0,
      type: item.type,
      status: item.status,
      debit: item.type === 'DEBIT' ? Number(item.amount) || 0 : 0,
      credit: item.type === 'CREDIT' ? Number(item.amount) || 0 : 0,
    }));

  const hasSufficientSessionChartData = chartData.length >= 2;

  return (
    <div className="space-y-6">
      {/* Backend Offline Notice */}
      {backendHealth.status === 'offline' && backendHealth.error && (
        <ErrorAlert
          error={backendHealth.error}
          onRetry={refreshHealth}
          retryLabel="Recheck Backend"
        />
      )}

      {/* Hero Account Balance & Quick Actions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="vault-card relative overflow-hidden p-6 lg:col-span-2">
          <div className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-blue-500/10 blur-3xl" />

          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
                <Wallet className="h-3.5 w-3.5 text-cyan-400" />
                <span>Total Account Balance</span>
                {activeBalance?.syncedAt && (
                  <span className="font-normal normal-case tracking-normal text-slate-500">
                    · Synced {formatTimestamp(activeBalance.syncedAt)}
                  </span>
                )}
              </div>

              {balanceLoading ? (
                <div className="mt-4">
                  <BalanceSkeleton />
                </div>
              ) : activeBalance ? (
                <div className="mt-3">
                  <div className="flex flex-wrap items-baseline gap-3">
                    <span className="font-mono text-4xl font-bold tracking-tight tabular-nums text-white sm:text-5xl">
                      {formatAmount(activeBalance.balance)}
                    </span>
                    <span className="text-xs font-medium text-slate-400">
                      ledger units <span className="text-slate-600">(DECIMAL(19,0))</span>
                    </span>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-slate-300">
                    <span className="font-medium text-white">{activeBalance.name}</span>
                    <span className="text-slate-600">•</span>
                    <span className="font-mono text-xs text-slate-400 break-all">
                      {activeBalance.accountId}
                    </span>
                    <CopyButton
                      value={activeBalance.accountId}
                      label="Account UUID copied"
                      size="xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="mt-4">
                  <div className="text-lg font-semibold text-slate-200">
                    No active account selected
                  </div>
                  <p className="mt-1 max-w-lg text-sm text-slate-400">
                    The backend does not expose an account-listing endpoint. Create a new ledger
                    account or load an existing account UUID to view its live committed balance.
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2.5">
                    <Link to="/accounts/new" className="vault-btn-primary">
                      <UserPlus className="h-4 w-4" />
                      Create Account
                    </Link>
                    <Link to="/balance" className="vault-btn-secondary">
                      <Wallet className="h-4 w-4" />
                      Look Up Account UUID
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {activeAccountId && (
              <button
                type="button"
                onClick={() => refreshActiveBalance(activeAccountId)}
                disabled={balanceLoading}
                className="vault-btn-secondary shrink-0 px-3 py-2 text-xs"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${balanceLoading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            )}
          </div>

          {balanceError && (
            <div className="mt-4">
              <ErrorAlert
                error={balanceError}
                onRetry={() => refreshActiveBalance(activeAccountId)}
              />
            </div>
          )}

          {savedAccounts.length > 0 && (
            <div className="relative mt-5 border-t border-slate-800/80 pt-4">
              <AccountPicker
                accounts={savedAccounts}
                selectedId={activeAccountId}
                onSelect={(id) => refreshActiveBalance(id)}
                label="Quick Switch (Locally Saved Accounts)"
              />
            </div>
          )}
        </div>

        {/* Quick Actions Card */}
        <div className="vault-card flex flex-col justify-between p-6">
          <div>
            <h2 className="text-sm font-semibold text-white">Quick Actions</h2>
            <p className="mt-1 text-xs text-slate-400">
              Execute real clearing operations against Spring Boot.
            </p>
            <div className="mt-4 space-y-2.5">
              <Link
                to="/payments?type=DEBIT"
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950/70 px-4 py-3 text-sm font-medium text-slate-100 transition hover:border-blue-500/40 hover:bg-obsidian-850"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                  Send Payment (Debit)
                </span>
                <ArrowRight className="h-4 w-4 text-slate-500" />
              </Link>

              <Link
                to="/payments?type=CREDIT"
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950/70 px-4 py-3 text-sm font-medium text-slate-100 transition hover:border-emerald-500/40 hover:bg-obsidian-850"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
                    <ArrowDownLeft className="h-4 w-4" />
                  </span>
                  Add Credit
                </span>
                <ArrowRight className="h-4 w-4 text-slate-500" />
              </Link>

              <Link
                to="/accounts/new"
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-obsidian-950/70 px-4 py-3 text-sm font-medium text-slate-100 transition hover:border-cyan-500/40 hover:bg-obsidian-850"
              >
                <span className="flex items-center gap-3">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
                    <UserPlus className="h-4 w-4" />
                  </span>
                  Create Account
                </span>
                <ArrowRight className="h-4 w-4 text-slate-500" />
              </Link>
            </div>
          </div>

          <div className="mt-5 flex items-center gap-2 rounded-xl border border-blue-500/20 bg-blue-500/5 px-3 py-2 text-[11px] text-blue-200/90">
            <ShieldCheck className="h-4 w-4 shrink-0 text-cyan-400" />
            <span>Every mutation requires a unique Redis-backed Idempotency-Key.</span>
          </div>
        </div>
      </div>

      {/* Honest Backend Aggregate Metric Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <UnavailableStatCard
          title="Successful Transactions"
          icon={CheckCircle2}
          reason="Backend does not expose a transaction count or history endpoint. No figures are fabricated."
        />
        <UnavailableStatCard
          title="Failed Transactions"
          icon={XCircle}
          reason="Insufficient-fund declines are not persisted to a queryable server-side history API."
        />
        <UnavailableStatCard
          title="Debit / Credit Overview"
          icon={Activity}
          reason="Server-wide debit and credit aggregates are unavailable from the current 3-endpoint API."
        />
      </div>

      {/* Activity Chart / Recent Activity (strictly honest) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="vault-card p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Transaction Activity</h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {hasSufficientSessionChartData
                  ? 'Plotted strictly from real POST /transactions responses in this browser session.'
                  : 'No chart rendered without real transaction records.'}
              </p>
            </div>
            {hasSufficientSessionChartData && (
              <span className="vault-badge border-violet-500/30 bg-violet-500/10 text-violet-300">
                Session Only · Not Server History
              </span>
            )}
          </div>

          {hasSufficientSessionChartData ? (
            <div className="mt-5 h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" vertical={false} />
                  <XAxis
                    dataKey="label"
                    stroke="#64748b"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(148, 163, 184, 0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '0.75rem',
                      fontSize: '12px',
                      color: '#f8fafc',
                    }}
                  />
                  <Bar dataKey="credit" name="CREDIT" fill="#10b981" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="debit" name="DEBIT" fill="#3b82f6" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="mt-5 flex min-h-[220px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-obsidian-950/50 px-6 py-10 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-800 bg-obsidian-900 text-slate-500">
                <BarChart3 className="h-5 w-5" />
              </div>
              <h3 className="mt-3 text-sm font-semibold text-slate-200">
                Server Activity Data Unavailable
              </h3>
              <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-400">
                The IdemVault backend currently exposes only account creation, balance lookup, and
                transaction execution. Because no history API exists, IdemVault never displays fake
                chart data. Execute 2+ real payments in this session to view local session telemetry.
              </p>
              <Link to="/payments" className="mt-4 vault-btn-secondary px-3.5 py-2 text-xs">
                Go to Payments
              </Link>
            </div>
          )}
        </div>

        {/* Live Backend API Surface */}
        <div className="vault-card flex flex-col p-6">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-white">Live API Surface</h2>
            <Server className="h-4 w-4 text-slate-500" />
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Endpoints discovered via SpringDoc OpenAPI.
          </p>

          <div className="mt-4 space-y-2.5">
            <div className="vault-card-subtle flex items-center justify-between gap-2 px-3 py-2.5">
              <span className="font-mono text-[11px] font-semibold text-emerald-400">POST</span>
              <span className="flex-1 font-mono text-xs text-slate-200">/accounts</span>
              <span className="text-[10px] text-slate-500">201</span>
            </div>
            <div className="vault-card-subtle flex items-center justify-between gap-2 px-3 py-2.5">
              <span className="font-mono text-[11px] font-semibold text-cyan-400">GET</span>
              <span className="flex-1 font-mono text-xs text-slate-200">/accounts/&#123;id&#125;/balance</span>
              <span className="text-[10px] text-slate-500">200</span>
            </div>
            <div className="vault-card-subtle flex items-center justify-between gap-2 px-3 py-2.5">
              <span className="font-mono text-[11px] font-semibold text-emerald-400">POST</span>
              <span className="flex-1 font-mono text-xs text-slate-200">/transactions</span>
              <span className="text-[10px] text-slate-500">201 / 200</span>
            </div>
            <div className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-slate-800 bg-obsidian-950/40 px-3 py-2.5 opacity-70">
              <span className="font-mono text-[11px] font-semibold text-slate-500">GET</span>
              <span className="flex-1 font-mono text-xs text-slate-500 line-through">/transactions</span>
              <span className="text-[10px] text-amber-400/80">Not exposed</span>
            </div>
          </div>

          <div className="mt-4 flex items-start gap-2 rounded-xl border border-slate-800 bg-obsidian-950/60 p-3 text-[11px] leading-relaxed text-slate-400">
            <Database className="mt-0.5 h-3.5 w-3.5 shrink-0 text-violet-400" />
            <span>
              PostgreSQL 15 (<code className="font-mono text-slate-300">FOR NO KEY UPDATE</code>) +
              Redis 7 (<code className="font-mono text-slate-300">TTL 24h</code>).
            </span>
          </div>

          <a
            href={SWAGGER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-auto pt-4 inline-flex items-center justify-center gap-1.5 text-xs font-medium text-blue-400 transition hover:text-blue-300"
          >
            Inspect OpenAPI in Swagger UI
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>
      </div>

      {/* Recent Activity Section */}
      <div className="vault-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-6 py-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent Transaction Activity</h2>
            <p className="text-xs text-slate-400">
              {sessionReceipts.length > 0
                ? 'Showing only real responses received in this browser tab (not full server history).'
                : 'No backend transaction-history endpoint is available.'}
            </p>
          </div>
          <Link
            to="/transactions"
            className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 transition hover:text-blue-300"
          >
            API Details
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {sessionReceipts.length === 0 ? (
          <div className="flex items-start gap-3 px-6 py-6 text-sm text-slate-400">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
            <p className="leading-relaxed">
              The Spring Boot backend stores immutable records in the{' '}
              <code className="font-mono text-slate-300">transaction</code> and{' '}
              <code className="font-mono text-slate-300">entry</code> tables, but does not expose a
              read endpoint to list them. Once you submit payments during this session, their real
              returned receipts will appear here (marked as session-only).
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-800/80 bg-obsidian-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-6 py-3 font-medium">Time</th>
                  <th className="px-4 py-3 font-medium">Account</th>
                  <th className="px-4 py-3 font-medium">Type</th>
                  <th className="px-4 py-3 font-medium text-right">Amount</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">HTTP / Replay</th>
                  <th className="px-6 py-3 font-medium text-right">New Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {sessionReceipts.slice(0, 8).map((r, i) => (
                  <tr key={`${r.idempotencyKey}-${i}`} className="transition hover:bg-slate-800/30">
                    <td className="px-6 py-3 font-mono text-slate-400">
                      {formatTimestamp(r.timestamp)}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-300">
                      {truncateId(r.accountId, 8, 4)}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          r.type === 'CREDIT' ? 'text-emerald-400' : 'text-blue-400'
                        }`}
                      >
                        {r.type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-white">
                      {formatAmount(r.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} size="sm" />
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-slate-300">{r.httpStatus}</span>
                      {r.isReplay ? (
                        <span className="ml-1.5 text-cyan-400">Replay</span>
                      ) : (
                        <span className="ml-1.5 text-slate-500">Initial</span>
                      )}
                    </td>
                    <td className="px-6 py-3 text-right font-mono tabular-nums text-slate-200">
                      {formatAmount(r.newBalance)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
