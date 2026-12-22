import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  ArrowLeftRight,
  ExternalLink,
  History,
  LayoutDashboard,
  Menu,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Wallet,
  X,
} from 'lucide-react';
import { useVault } from '../context/VaultContext';
import { API_BASE_URL, SWAGGER_URL } from '../services/api';
import { truncateId } from '../utils/format';

const NAV_ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/accounts/new', label: 'Create Account', icon: UserPlus },
  { to: '/payments', label: 'Payments', icon: ArrowLeftRight },
  { to: '/balance', label: 'Account Balance', icon: Wallet },
  { to: '/transactions', label: 'Transactions', icon: History },
];

const PAGE_META = {
  '/': { title: 'Dashboard', subtitle: 'Ledger overview & live gateway connectivity' },
  '/accounts/new': { title: 'Create Account', subtitle: 'Provision a new PostgreSQL ledger account tuple' },
  '/payments': { title: 'Payments & Transfers', subtitle: 'Idempotent DEBIT / CREDIT clearing with Redis deduplication' },
  '/balance': { title: 'Account Balance', subtitle: 'Point-in-time MVCC balance snapshot lookup' },
  '/transactions': { title: 'Transaction History', subtitle: 'Server-side ledger audit endpoint status' },
};

function SidebarContent({ onNavigate }) {
  const { backendHealth, refreshHealth } = useVault();

  return (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-blue-500/30 bg-gradient-to-br from-blue-500/20 via-cyan-500/10 to-violet-500/20 text-cyan-300 shadow-glow">
          <ShieldCheck className="h-5 w-5" />
        </div>
        <div>
          <div className="text-sm font-bold tracking-tight text-white">IdemVault</div>
          <div className="text-[11px] font-medium text-slate-400">Payment Gateway</div>
        </div>
      </div>

      {/* Navigation */}
      <nav aria-label="Main navigation" className="mt-2 flex-1 space-y-1 px-3">
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all ${
                isActive
                  ? 'border border-blue-500/30 bg-blue-500/15 text-white shadow-sm'
                  : 'border border-transparent text-slate-400 hover:bg-slate-800/60 hover:text-slate-100'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <Icon className={`h-4 w-4 ${isActive ? 'text-cyan-400' : 'text-slate-500'}`} />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Footer Gateway Info */}
      <div className="space-y-3 border-t border-slate-800/80 p-4">
        <div className="rounded-xl border border-slate-800 bg-obsidian-950/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Gateway Status
            </span>
            <button
              type="button"
              onClick={refreshHealth}
              disabled={backendHealth.status === 'checking'}
              aria-label="Refresh backend status"
              className="rounded p-1 text-slate-400 transition hover:bg-slate-800 hover:text-white disabled:opacity-40"
            >
              <RefreshCw
                className={`h-3 w-3 ${backendHealth.status === 'checking' ? 'animate-spin' : ''}`}
              />
            </button>
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span
              className={`h-2 w-2 rounded-full ${
                backendHealth.status === 'online'
                  ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.7)]'
                  : backendHealth.status === 'checking'
                    ? 'animate-pulse bg-amber-400'
                    : 'bg-rose-400'
              }`}
            />
            <span className="text-xs font-medium text-slate-200">
              {backendHealth.status === 'online'
                ? `Connected (${backendHealth.latencyMs ?? 0} ms)`
                : backendHealth.status === 'checking'
                  ? 'Checking...'
                  : 'Offline / Unreachable'}
            </span>
          </div>
          <div className="mt-1.5 truncate font-mono text-[10px] text-slate-500">
            API: {API_BASE_URL}
          </div>
        </div>

        <a
          href={SWAGGER_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-obsidian-850/60 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
        >
          <span>Swagger API Docs</span>
          <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
        </a>
      </div>
    </div>
  );
}

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { activeAccountId, activeBalance, backendHealth } = useVault();

  const meta = PAGE_META[location.pathname] || {
    title: 'IdemVault',
    subtitle: 'Idempotent Payment Gateway',
  };

  return (
    <div className="flex min-h-screen bg-transparent text-slate-100">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800/80 bg-obsidian-900/90 backdrop-blur-md lg:sticky lg:top-0 lg:block lg:h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative h-full w-72 max-w-[85vw] border-r border-slate-800 bg-obsidian-900 shadow-2xl">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation menu"
              className="absolute right-3 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
            <SidebarContent onNavigate={() => setMobileOpen(false)} />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-800/80 bg-obsidian-950/75 px-4 py-3.5 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-slate-800 bg-obsidian-900 p-2 text-slate-300 hover:bg-obsidian-800 hover:text-white lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-semibold text-white sm:text-lg">
                {meta.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-400 sm:block">{meta.subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {activeAccountId && (
              <NavLink
                to={`/balance?accountId=${encodeURIComponent(activeAccountId)}`}
                className="hidden items-center gap-2 rounded-full border border-slate-800 bg-obsidian-900/90 px-3 py-1.5 text-xs transition hover:border-slate-700 sm:inline-flex"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />
                <span className="max-w-[110px] truncate text-slate-300">
                  {activeBalance?.name || 'Active'}
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {truncateId(activeAccountId, 6, 4)}
                </span>
              </NavLink>
            )}
            <span
              className={`vault-badge ${
                backendHealth.status === 'online'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : backendHealth.status === 'checking'
                    ? 'border-amber-500/30 bg-amber-500/10 text-amber-300'
                    : 'border-rose-500/30 bg-rose-500/10 text-rose-300'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  backendHealth.status === 'online'
                    ? 'bg-emerald-400'
                    : backendHealth.status === 'checking'
                      ? 'animate-pulse bg-amber-400'
                      : 'bg-rose-400'
                }`}
              />
              <span className="hidden sm:inline">
                {backendHealth.status === 'online'
                  ? 'API Online'
                  : backendHealth.status === 'checking'
                    ? 'Checking'
                    : 'API Offline'}
              </span>
            </span>
          </div>
        </header>

        {/* Page Outlet */}
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
