import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  IndianRupee,
  Radar,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { Merchant, RiskBand } from './types';
import { scoreMerchant } from './scoring';
import { recommend } from './recommend';
import { loadMerchants, resetMerchants, saveMerchants } from './storage';
import { BAND_BAR, rupee } from './ui';
import { RiskBadge } from './components/RiskBadge';
import { MerchantDrawer } from './components/MerchantDrawer';
import { Card, CardContent, CardHeader, CardTitle } from './components/ui/card';
import { Button } from './components/ui/button';
import { Input } from './components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from './components/ui/table';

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
  const [justReset, setJustReset] = useState(false);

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
    // Clear filters too, otherwise an active search/band filter can make the
    // reset look like a no-op even though the underlying data did change.
    setQuery('');
    setBandFilter('All');
    setSortKey('score');
    setJustReset(true);
  };

  useEffect(() => {
    if (!justReset) return;
    const t = setTimeout(() => setJustReset(false), 1600);
    return () => clearTimeout(t);
  }, [justReset]);

  return (
    <div className="min-h-full">
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Radar className="h-5 w-5" />
              </span>
              <h1 className="text-2xl font-extrabold tracking-tight text-foreground">
                Retention Radar
              </h1>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">
              Merchants at risk of churning, with a recommended next step for each.
            </p>
          </div>
          <Button variant="outline" onClick={handleReset}>
            {justReset ? (
              <>
                <Check className="h-4 w-4" />
                Reset
              </>
            ) : (
              <>
                <RotateCcw className="h-4 w-4" />
                Reset to seed data
              </>
            )}
          </Button>
        </header>

        <section className="mb-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <KpiCard label="Merchants" value={String(kpis.total)} icon={Users} />
          <KpiCard label="High risk" value={String(kpis.high)} icon={AlertTriangle} accent />
          <KpiCard label="Medium risk" value={String(kpis.medium)} icon={ShieldCheck} />
          <KpiCard label="At-risk MRR" value={rupee(kpis.atRiskMrr)} icon={IndianRupee} />
        </section>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search merchants"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="pl-8"
            />
          </div>
          <div className="flex items-center gap-1 rounded-md border border-input bg-background p-1">
            {(['All', 'High', 'Medium', 'Low'] as BandFilter[]).map((b) => (
              <Button
                key={b}
                size="sm"
                variant={bandFilter === b ? 'default' : 'ghost'}
                onClick={() => setBandFilter(b)}
              >
                {b}
              </Button>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-2 text-sm text-muted-foreground">
            Sort by
            <Select value={sortKey} onValueChange={(v) => setSortKey(v as SortKey)}>
              <SelectTrigger className="w-36">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="score">Risk score</SelectItem>
                <SelectItem value="mrr">MRR</SelectItem>
                <SelectItem value="name">Name</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <Card className="overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Merchant</TableHead>
                <TableHead>Risk</TableHead>
                <TableHead className="hidden sm:table-cell">Score</TableHead>
                <TableHead className="hidden md:table-cell">MRR</TableHead>
                <TableHead>Recommended next step</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleRows.map((r) => (
                <TableRow
                  key={r.merchant.id}
                  onClick={() => setSelectedId(r.merchant.id)}
                  className="cursor-pointer"
                >
                  <TableCell>
                    <div className="font-medium text-foreground">{r.merchant.name}</div>
                    <div className="text-xs text-muted-foreground">
                      {r.merchant.plan}, {r.merchant.tenureMonths} mo
                    </div>
                  </TableCell>
                  <TableCell>
                    <RiskBadge band={r.band} />
                  </TableCell>
                  <TableCell className="hidden sm:table-cell">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-muted">
                        <div
                          className={`h-full rounded-full ${BAND_BAR[r.band]}`}
                          style={{ width: `${r.score}%` }}
                        />
                      </div>
                      <span className="tabular-nums text-sm text-muted-foreground">
                        {r.score}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell tabular-nums text-sm text-muted-foreground">
                    {rupee(r.merchant.mrr)}
                  </TableCell>
                  <TableCell className="max-w-xs text-sm text-muted-foreground">
                    {r.action}
                  </TableCell>
                </TableRow>
              ))}
              {visibleRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                    No merchants match your filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        <p className="mt-4 text-center text-xs text-muted-foreground">
          Scores are a transparent weighted heuristic. Click any merchant to see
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
  icon: Icon,
  accent = false,
}: {
  label: string;
  value: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: boolean;
}) {
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0 pb-0">
        <CardTitle>{label}</CardTitle>
        <Icon className={`h-4 w-4 ${accent ? 'text-destructive' : 'text-muted-foreground'}`} />
      </CardHeader>
      <CardContent className="pt-1">
        <div className={`text-2xl font-bold ${accent ? 'text-destructive' : 'text-foreground'}`}>
          {value}
        </div>
      </CardContent>
    </Card>
  );
}