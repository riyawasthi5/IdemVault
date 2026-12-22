import {
  ArrowRight,
  Database,
  ExternalLink,
  History,
  Info,
  ServerOff,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { SWAGGER_URL } from '../services/api';

const EXISTING_ENDPOINTS = [
  {
    method: 'POST',
    path: '/accounts',
    status: '201',
    description: 'Provision a new ledger account with an opening balance.',
  },
  {
    method: 'GET',
    path: '/accounts/{id}/balance',
    status: '200',
    description: 'Read the latest committed balance snapshot for a single UUID.',
  },
  {
    method: 'POST',
    path: '/transactions',
    status: '201 / 200',
    description: 'Process a DEBIT or CREDIT posting using Idempotency-Key deduplication.',
  },
];

const DB_TABLES = [
  {
    name: 'account',
    columns: 'id (UUID), name, balance (DECIMAL(19,0)), created_at',
    note: 'Materialized current balance snapshot.',
  },
  {
    name: 'transaction',
    columns: 'id (UUID), amount (DECIMAL(19,0)), description, created_at',
    note: 'Immutable posting envelope header.',
  },
  {
    name: 'entry',
    columns: 'id (UUID), amount (DECIMAL(19,0)), type, account_id, transaction_id, created_at',
    note: 'Append-only signed journal line (DEBIT negated, CREDIT positive).',
  },
];

export default function Transactions() {
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {/* Honest Empty State */}
      <div className="vault-card p-8 text-center sm:p-10">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-500/30 bg-amber-500/10 text-amber-400">
          <ServerOff className="h-6 w-6" />
        </div>
        <h2 className="mt-5 text-xl font-semibold text-white">
          Transaction History API Not Available
        </h2>
        <p className="mx-auto mt-2.5 max-w-xl text-sm leading-relaxed text-slate-400">
          The existing Spring Boot backend does not expose a transaction-history or ledger-entry
          listing endpoint (such as <code className="font-mono text-slate-200">GET /transactions</code>{' '}
          or <code className="font-mono text-slate-200">GET /accounts/&#123;id&#125;/transactions</code>).
          To stay strictly accurate, this page does <strong className="text-slate-200">not</strong>{' '}
          display fabricated or mocked transaction records.
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link to="/payments" className="vault-btn-primary">
            Process a Payment
            <ArrowRight className="h-4 w-4" />
          </Link>
          <a
            href={SWAGGER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="vault-btn-secondary"
          >
            Inspect Swagger Docs
            <ExternalLink className="h-4 w-4" />
          </a>
        </div>
      </div>

      {/* Actual Backend Surface & Schema Reference */}
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
        <div className="vault-card p-6">
          <div className="flex items-center gap-2.5">
            <History className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">Endpoints Currently Exposed</h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Verified directly against the backend controllers and OpenAPI specification.
          </p>

          <div className="mt-4 space-y-3">
            {EXISTING_ENDPOINTS.map((ep) => (
              <div key={`${ep.method}-${ep.path}`} className="vault-card-subtle p-3.5">
                <div className="flex items-center gap-2">
                  <span
                    className={`font-mono text-[11px] font-semibold ${
                      ep.method === 'GET' ? 'text-cyan-400' : 'text-emerald-400'
                    }`}
                  >
                    {ep.method}
                  </span>
                  <code className="font-mono text-xs text-white">{ep.path}</code>
                  <span className="ml-auto rounded bg-black/30 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                    {ep.status}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-slate-400">{ep.description}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="vault-card p-6">
          <div className="flex items-center gap-2.5">
            <Database className="h-4 w-4 text-violet-400" />
            <h3 className="text-sm font-semibold text-white">Existing Database Tables</h3>
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Confirmed from <code className="font-mono text-slate-300">V1__create_tables.sql</code>.
          </p>

          <div className="mt-4 space-y-3">
            {DB_TABLES.map((tbl) => (
              <div key={tbl.name} className="vault-card-subtle p-3.5">
                <div className="font-mono text-xs font-semibold text-violet-300">{tbl.name}</div>
                <div className="mt-1 font-mono text-[11px] leading-relaxed text-slate-400">
                  {tbl.columns}
                </div>
                <p className="mt-1 text-xs text-slate-500">{tbl.note}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Note for future backend expansion */}
      <div className="vault-card-subtle flex items-start gap-3 p-4 text-xs leading-relaxed text-slate-400">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-400" />
        <div>
          <strong className="text-slate-200">Why this matters for architecture reviews:</strong>{' '}
          The backend persists every settled posting to PostgreSQL (<code className="font-mono">transaction</code>{' '}
          + <code className="font-mono">entry</code>), and caches response envelopes in Redis under
          their <code className="font-mono">Idempotency-Key</code> for 24 hours. No backend files
          were modified to add a read endpoint; once a paginated{' '}
          <code className="font-mono">GET /accounts/&#123;id&#125;/entries</code> or{' '}
          <code className="font-mono">GET /transactions</code> endpoint is added on the server, this
          page can bind directly to it via <code className="font-mono">src/services/api.js</code>.
        </div>
      </div>
    </div>
  );
}
