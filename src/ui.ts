import type { RiskBand } from './types';

export const BAND_STYLES: Record<
  RiskBand,
  { badge: string; bar: string; dot: string; text: string }
> = {
  High: {
    badge: 'bg-rose-100 text-rose-700 ring-1 ring-inset ring-rose-200',
    bar: 'bg-rose-500',
    dot: 'bg-rose-500',
    text: 'text-rose-600',
  },
  Medium: {
    badge: 'bg-amber-100 text-amber-700 ring-1 ring-inset ring-amber-200',
    bar: 'bg-amber-500',
    dot: 'bg-amber-500',
    text: 'text-amber-600',
  },
  Low: {
    badge: 'bg-emerald-100 text-emerald-700 ring-1 ring-inset ring-emerald-200',
    bar: 'bg-emerald-500',
    dot: 'bg-emerald-500',
    text: 'text-emerald-600',
  },
};

export const currency = (n: number) =>
  n.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  });
