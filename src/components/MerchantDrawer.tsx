import { useEffect, useState } from 'react';
import { Lightbulb, Pencil, Save, X } from 'lucide-react';
import type { Merchant } from '../types';
import { scoreMerchant } from '../scoring';
import { recommend } from '../recommend';
import { BAND_BAR, rupee } from '../ui';
import { RiskBadge } from './RiskBadge';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from './ui/sheet';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Checkbox } from './ui/checkbox';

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

  const assessment = draft ? scoreMerchant(draft) : null;
  const rec = assessment ? recommend(assessment) : null;

  const setField = (key: keyof Merchant, value: number) =>
    setDraft((d) => (d ? { ...d, [key]: value } : d));

  return (
    <Sheet open={!!merchant} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="overflow-y-auto p-0">
        {draft && assessment && rec && (
          <>
            <SheetHeader>
              <SheetTitle>{draft.name}</SheetTitle>
              <SheetDescription>
                {draft.plan}, {rupee(draft.mrr)}/mo, {draft.tenureMonths} mo tenure
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-5 px-6 py-5">
              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">
                      Churn risk score
                    </span>
                    <RiskBadge band={assessment.band} />
                  </div>
                  <div className="mt-1 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-foreground">
                      {assessment.score}
                    </span>
                    <span className="text-sm text-muted-foreground">/ 100</span>
                  </div>
                  <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full rounded-full ${BAND_BAR[assessment.band]}`}
                      style={{ width: `${assessment.score}%` }}
                    />
                  </div>
                </CardContent>
              </Card>

              <Card className="border-primary/20 bg-secondary/40">
                <CardContent className="flex gap-3 pt-4">
                  <Lightbulb className="mt-0.5 h-5 w-5 shrink-0 text-foreground" />
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Recommended next step
                    </h3>
                    <p className="mt-1 font-semibold text-foreground">{rec.action}</p>
                    <p className="mt-1 text-sm text-muted-foreground">{rec.rationale}</p>
                  </div>
                </CardContent>
              </Card>

              <section>
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Why this score
                </h3>
                <ul className="space-y-3">
                  {assessment.contributions.map((c) => {
                    const pct = c.max ? (c.points / c.max) * 100 : 0;
                    const isDominant =
                      assessment.dominant?.key === c.key && c.points > 0;
                    return (
                      <li key={c.key}>
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-medium text-foreground">
                            {c.label}
                            {isDominant && (
                              <span className="ml-2 rounded bg-foreground px-1.5 py-0.5 text-[10px] font-semibold uppercase text-background">
                                Top driver
                              </span>
                            )}
                          </span>
                          <span className="tabular-nums text-muted-foreground">
                            {c.points}/{c.max}
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full rounded-full bg-foreground/70"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-xs text-muted-foreground">{c.detail}</p>
                      </li>
                    );
                  })}
                </ul>
              </section>

              <Card>
                <CardContent className="pt-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                      Account state
                    </h3>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setEditing((e) => !e)}
                    >
                      {editing ? (
                        <>
                          <X className="h-3.5 w-3.5" /> Cancel
                        </>
                      ) : (
                        <>
                          <Pencil className="h-3.5 w-3.5" /> Edit
                        </>
                      )}
                    </Button>
                  </div>

                  {editing ? (
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      {EDITABLE_FIELDS.map((f) => (
                        <label
                          key={String(f.key)}
                          className="text-xs text-muted-foreground"
                        >
                          {f.label}
                          <Input
                            type="number"
                            step={f.step ?? 1}
                            value={draft[f.key] as number}
                            onChange={(e) => setField(f.key, Number(e.target.value))}
                            className="mt-1"
                          />
                        </label>
                      ))}
                      <label className="col-span-2 mt-1 flex items-center gap-2 text-sm text-foreground">
                        <Checkbox
                          checked={draft.paymentFailed}
                          onCheckedChange={(checked) =>
                            setDraft((d) =>
                              d ? { ...d, paymentFailed: checked === true } : d,
                            )
                          }
                        />
                        Payment failed
                      </label>
                      <Button
                        onClick={() => {
                          onSave(draft);
                          setEditing(false);
                        }}
                        className="col-span-2 mt-1"
                      >
                        <Save className="h-4 w-4" /> Save changes
                      </Button>
                    </div>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">
                      Adjust engagement, support, and billing values to see the
                      risk score and recommendation update. Changes are saved to
                      your browser.
                    </p>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
