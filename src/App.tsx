import { useMemo, useState } from 'react';
import type { Merchant, RiskBand } from './types';
import { scoreMerchant } from './scoring';
import { recommend } from './recommend';
import { loadMerchants, resetMerchants, saveMerchants } from './storage';
import { BAND_STYLES, currency } from './ui';
import { RiskBadge } from './components/RiskBadge';
import { MerchantDrawer } from './components/MerchantDrawer';

type SortKey = 'score' | 'name' | 'mrr';
type BandFilter = RiskBand | 'All';

interface Row {
  merchant: Merchant;
  score: number;
  band: RiskBand;
  action: string;
}

export default function App() {
  const [merchants, setMerchants] = useState<Merchant[]>(() => loadMerchants());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [bandFilter, setBandFilter] = useState<BandFilter>('All');
  const [sortKey, setSortKey] = useState<SortKey>('score');

  const rows: Row[] = useMemo(
    () =>
      merchants.map((m) => {
        const a = scoreMerchant(m);
        return {
          merchant: m,
          score: a.score,
          band: a.band,
          action: recommend(a).action,
        };
      }),
    [merchants],
  );

  const kpis = useMemo(() => {
    const high = rows.filter((r) => r.band === 'High');
    const medium = rows.filter((r) => r.band === 'Medium');
    const atRiskMrr = [...high, ...medium].reduce(
      (sum, r) => sum + r.merchant.mrr,
      0,
    );
    return {
      total: rows.length,
      high: high.length,
      medium: medium.length,
      low: rows.filter((r) => r.band === 'Low').length,
      atRiskMrr,
    };
  }, [rows]);

  const visibleRows = useMemo(() => {
    let out = rows;
    if (bandFilter !== 'All') out = out.filter((r) => r.band === bandFilter);
    if (query.trim()) {
      const q = query.toLowerCase();
      out = out.filter((r) => r.merchant.name.toLowerCase().includes(q));
    }
    return [...out].sort((a, b) => {
      if (sortKey === 'name') return a.merchant.name.localeCompare(b.merchant.name);
      if (sortKey === 'mrr') return b.merchant.mrr - a.merchant.mrr;
      return b.score - a.score;
    });
  }, [rows, bandFilter, query, sortKey]);

  const selected = merchants.find((m) => m.id === selectedId) ?? null;

  const handleSave = (updated: Merchant) => {
    const next = merchants.map((m) => (m.id === updated.id ? updated : m));
    setMerchants(next);
    saveMerchants(next);
  };

  const handleReset = () => {
    const seed = resetMerchants();
    setMerchants(seed);
    setSelectedId(null);
  };

  return (
    <div className="min-h-full">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M3 12a9 9 0 1 0 18 0 9 9 0 0 0-18 0Z" />
                  <path d="M12 12 12 3M12 12l6 3" strokeLinecap="round" />
                </svg>
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                Retention Radar
              </h1>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              Merchants at risk of churning, with a recommended next step for each.
            </p>
          </div>
          <button
            onClick={handleReset}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Reset to seed data
          </button>
        </header>

        {/* KPI cards */}
        <section className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <KpiCard label="Merchants" value={String(kpis.total)} tone="slate" />
          <KpiCard label="High risk" value={String(kpis.high)} tone="rose" />
          <KpiCard label="Medium risk" value={String(kpis.medium)} tone="amber" />
          <KpiCard label="At-risk MRR" value={currency(kpis.atRiskMrr)} tone="indigo" />
        </section>

        {/* Controls */}
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <input
            type="search"
            placeholder="Search merchants…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full max-w-xs rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
          <div className="flex items-center gap-1 rounded-lg border border-slate-300 bg-white p-1">
            {(['All', 'High', 'Medium', 'Low'] as BandFilter[]).map((b) => (
              <button
                key={b}
                onClick={() => setBandFilter(b)}
                className={`rounded-md px-3 py-1 text-sm font-medium transition ${
                  bandFilter === b
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {b}
              </button>
            ))}
          </div>
          <label className="ml-auto flex items-center gap-2 text-sm text-slate-500">
            Sort by
            <select
              value={sortKey}
              onChange={(e) => setSortKey(e.target.value as SortKey)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none"
            >
              <option value="score">Risk score</option>
              <option value="mrr">MRR</option>
              <option value="name">Name</option>
            </select>
          </label>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr className="text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3">Merchant</th>
                <th className="px-4 py-3">Risk</th>
                <th className="px-4 py-3 hidden sm:table-cell">Score</th>
                <th className="px-4 py-3 hidden md:table-cell">MRR</th>
                <th className="px-4 py-3">Recommended next step</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleRows.map((r) => (
                <tr
                  key={r.merchant.id}
                  onClick={() => setSelectedId(r.merchant.id)}
                  className="cursor-pointer transition hover:bg-slate-50"
                >
                  <td className="px-4 py-3">
                    <div className="font-medium text-slate-900">{r.merchant.name}</div>
                    <div className="text-xs text-slate-400">
                      {r.merchant.plan} · {r.merchant.tenureMonths} mo
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <RiskBadge band={r.band} />
                  </td>
                  <td className="px-4 py-3 hidden sm:table-cell">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${BAND_STYLES[r.band].bar}`}
                          style={{ width: `${r.score}%` }}
                        />
                      </div>
                      <span className="tabular-nums text-sm text-slate-600">{r.score}</span>
                    </div>
                  </td>
                  <td className="px-4 py-3 hidden md:table-cell tabular-nums text-sm text-slate-600">
                    {currency(r.merchant.mrr)}
                  </td>
                  <td className="px-4 py-3 max-w-xs text-sm text-slate-600">
                    {r.action}
                  </td>
                </tr>
              ))}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-sm text-slate-400">
                    No merchants match your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <p className="mt-4 text-center text-xs text-slate-400">
          Scores are a transparent weighted heuristic — click any merchant to see
          the full breakdown. Edits persist to your browser (localStorage).
        </p>
      </div>

      <MerchantDrawer
        merchant={selected}
        onClose={() => setSelectedId(null)}
        onSave={handleSave}
      />
    </div>
  );
}

function KpiCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone: 'slate' | 'rose' | 'amber' | 'indigo';
}) {
  const tones: Record<string, string> = {
    slate: 'text-slate-900',
    rose: 'text-rose-600',
    amber: 'text-amber-600',
    indigo: 'text-indigo-600',
  };
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="text-xs font-medium uppercase tracking-wide text-slate-400">
        {label}
      </div>
      <div className={`mt-1 text-2xl font-bold ${tones[tone]}`}>{value}</div>
    </div>
  );
}
