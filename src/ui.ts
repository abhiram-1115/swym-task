import type { RiskBand } from './types';

/**
 * Risk bands map to shadcn's semantic badge variants only. High risk is the
 * only band that uses an accent color (destructive/red); Medium and Low stay
 * neutral so severity reads through the label and score, not a color scale.
 */
export const BAND_VARIANT: Record<RiskBand, 'destructive' | 'secondary' | 'outline'> = {
  High: 'destructive',
  Medium: 'secondary',
  Low: 'outline',
};

/** Neutral progress-bar fill per band. No color scale beyond the destructive accent. */
export const BAND_BAR: Record<RiskBand, string> = {
  High: 'bg-destructive',
  Medium: 'bg-foreground/60',
  Low: 'bg-foreground/30',
};

export const rupee = (n: number) =>
  n.toLocaleString('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  });
