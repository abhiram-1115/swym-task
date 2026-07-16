import { useEffect, useState } from 'react';
import type { Merchant } from '../types';
import { scoreMerchant } from '../scoring';
import { recommend } from '../recommend';
import { BAND_STYLES, currency } from '../ui';
import { RiskBadge } from './RiskBadge';

interface Props {
  merchant: Merchant | null;
  onClose: () => void;
  onSave: (m: Merchant) => void;
}

/** Numeric fields the CX team can adjust to reflect the latest account state. */
const EDITABLE_FIELDS: { key: keyof Merchant; label: string; step?: number }[] =
  [
    { key: 'lastLoginDays', label: 'Days since last login' },
    { key: 'logins30d', label: 'Logins (30d)' },
    { key: 'activeUsers', label: 'Active users' },
    { key: 'seats', label: 'Seats' },
    { key: 'ticketsOpen', label: 'Open tickets' },
    { key: 'avgTicketAgeDays', label: 'Avg ticket age (days)' },
    { key: 'csat', label: 'CSAT (1-5)', step: 0.1 },
    { key: 'featureAdoptionPct', label: 'Feature adoption %' },
  ];

export function MerchantDrawer({ merchant, onClose, onSave }: Props) {
  const [draft, setDraft] = useState<Merchant | null>(merchant);
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    setDraft(merchant);
    setEditing(false);
  }, [merchant]);

  if (!merchant || !draft) return null;

  // Live preview: score reflects unsaved edits immediately.
  const assessment = scoreMerchant(draft);
  const rec = recommend(assessment);
  const bandStyle = BAND_STYLES[assessment.band];

  const setField = (key: keyof Merchant, value: number) =>
    setDraft((d) => (d ? { ...d, [key]: value } : d));

  const togglePayment = () =>
    setDraft((d) => (d ? { ...d, paymentFailed: !d.paymentFailed } : d));

  return (
    <div className="fixed inset-0 z-40 flex justify-end" role="dialog" aria-modal="true">
      <div
        className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col overflow-y-auto bg-white shadow-2xl">
        <header className="sticky top-0 flex items-start justify-between border-b border-slate-200 bg-white/95 px-6 py-4 backdrop-blur">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{draft.name}</h2>
            <p className="text-sm text-slate-500">
              {draft.plan} · {currency(draft.mrr)}/mo · {draft.tenureMonths} mo tenure
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Close"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6 6 18M6 6l12 12" strokeLinecap="round" />
            </svg>
          </button>
        </header>

        <div className="flex-1 space-y-6 px-6 py-5">
          {/* Score summary */}
          <section className="rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-slate-500">Churn risk score</span>
              <RiskBadge band={assessment.band} />
            </div>
            <div className="mt-1 flex items-baseline gap-1">
              <span className={`text-4xl font-extrabold ${bandStyle.text}`}>
                {assessment.score}
              </span>
              <span className="text-sm text-slate-400">/ 100</span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full rounded-full ${bandStyle.bar}`}
                style={{ width: `${assessment.score}%` }}
              />
            </div>
          </section>

          {/* Recommended next step */}
          <section className="rounded-xl border border-indigo-200 bg-indigo-50 p-4">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-indigo-500">
              Recommended next step
            </h3>
            <p className="mt-1.5 font-semibold text-slate-900">{rec.action}</p>
            <p className="mt-1 text-sm text-slate-600">{rec.rationale}</p>
          </section>

          {/* Signal breakdown */}
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">
              Why this score
            </h3>
            <ul className="space-y-3">
              {assessment.contributions.map((c) => {
                const pct = c.max ? (c.points / c.max) * 100 : 0;
                const isDominant = assessment.dominant?.key === c.key && c.points > 0;
                return (
                  <li key={c.key}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-slate-700">
                        {c.label}
                        {isDominant && (
                          <span className="ml-2 rounded bg-slate-900 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                            Top driver
                          </span>
                        )}
                      </span>
                      <span className="tabular-nums text-slate-500">
                        {c.points}/{c.max}
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          pct > 66 ? 'bg-rose-400' : pct > 33 ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{c.detail}</p>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Edit account state */}
          <section className="rounded-xl border border-slate-200 p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Account state
              </h3>
              <button
                onClick={() => setEditing((e) => !e)}
                className="text-sm font-medium text-indigo-600 hover:text-indigo-700"
              >
                {editing ? 'Cancel' : 'Edit'}
              </button>
            </div>

            {editing ? (
              <div className="mt-3 grid grid-cols-2 gap-3">
                {EDITABLE_FIELDS.map((f) => (
                  <label key={String(f.key)} className="text-xs text-slate-500">
                    {f.label}
                    <input
                      type="number"
                      step={f.step ?? 1}
                      value={draft[f.key] as number}
                      onChange={(e) =>
                        setField(f.key, Number(e.target.value))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 px-2 py-1.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </label>
                ))}
                <label className="col-span-2 mt-1 flex items-center gap-2 text-sm text-slate-600">
                  <input
                    type="checkbox"
                    checked={draft.paymentFailed}
                    onChange={togglePayment}
                    className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  Payment failed
                </label>
                <button
                  onClick={() => {
                    onSave(draft);
                    setEditing(false);
                  }}
                  className="col-span-2 mt-1 rounded-lg bg-indigo-600 px-3 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Save changes
                </button>
              </div>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                Adjust engagement, support, and billing values to see the risk
                score and recommendation update. Changes are saved to your browser.
              </p>
            )}
          </section>
        </div>
      </aside>
    </div>
  );
}
