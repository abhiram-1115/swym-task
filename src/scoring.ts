import type {
  Merchant,
  RiskAssessment,
  RiskBand,
  SignalContribution,
  SignalKey,
} from './types';

/** Max points each signal group can contribute. Sums to 100. */
export const SIGNAL_WEIGHTS: Record<SignalKey, number> = {
  loginRecency: 25,
  engagement: 20,
  supportHealth: 20,
  payment: 15,
  adoption: 10,
  sentiment: 10,
};

const SIGNAL_LABELS: Record<SignalKey, string> = {
  loginRecency: 'Login recency',
  engagement: 'Engagement depth',
  supportHealth: 'Support health',
  payment: 'Payment failure',
  adoption: 'Feature adoption',
  sentiment: 'Sentiment / NPS',
};

const clamp = (n: number, min: number, max: number) =>
  Math.max(min, Math.min(max, n));

/**
 * Coerce a possibly-missing numeric field into a safe number.
 * Guards against null/undefined/NaN so a bad record never produces a NaN score.
 */
const num = (v: unknown, fallback = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** Linear ramp: 0 at `start`, `maxPts` at `end` (or beyond). */
const ramp = (value: number, start: number, end: number, maxPts: number) => {
  if (end === start) return value >= end ? maxPts : 0;
  const t = clamp((value - start) / (end - start), 0, 1);
  return t * maxPts;
};

function scoreLoginRecency(m: Merchant): SignalContribution {
  const max = SIGNAL_WEIGHTS.loginRecency;
  const days = num(m.lastLoginDays);
  // 0 days idle -> 0 pts, ~30+ days idle -> full points.
  const points = Math.round(ramp(days, 3, 30, max));
  return {
    key: 'loginRecency',
    label: SIGNAL_LABELS.loginRecency,
    points: clamp(points, 0, max),
    max,
    detail: `Last login ${days} day(s) ago.`,
  };
}

function scoreEngagement(m: Merchant): SignalContribution {
  const max = SIGNAL_WEIGHTS.engagement;
  const logins = num(m.logins30d);
  const seats = Math.max(1, num(m.seats, 1));
  const utilization = clamp(num(m.activeUsers) / seats, 0, 1);

  // Half the weight from login frequency, half from seat utilization.
  // Few logins in 30d -> more points. 20+ logins is healthy.
  const freqPts = ramp(20 - clamp(logins, 0, 20), 0, 20, max / 2);
  // Low utilization -> more points. 100% utilization is healthy.
  const utilPts = (1 - utilization) * (max / 2);
  const points = Math.round(clamp(freqPts + utilPts, 0, max));
  return {
    key: 'engagement',
    label: SIGNAL_LABELS.engagement,
    points,
    max,
    detail: `${logins} login(s)/30d, ${Math.round(
      utilization * 100,
    )}% seat utilization (${num(m.activeUsers)}/${seats}).`,
  };
}

function scoreSupportHealth(m: Merchant): SignalContribution {
  const max = SIGNAL_WEIGHTS.supportHealth;
  const open = num(m.ticketsOpen);
  const age = num(m.avgTicketAgeDays);
  const csat = num(m.csat, 5);

  let pts = 0;
  pts += ramp(open, 0, 5, 7); // up to 7 pts for volume of open tickets
  pts += ramp(age, 2, 14, 6); // up to 6 pts for stale tickets
  pts += ramp(5 - csat, 0.5, 2.5, 7); // up to 7 pts for low CSAT (below ~4.5)
  const points = Math.round(clamp(pts, 0, max));
  return {
    key: 'supportHealth',
    label: SIGNAL_LABELS.supportHealth,
    points,
    max,
    detail: `${open} open ticket(s), avg age ${age}d, CSAT ${csat.toFixed(1)}.`,
  };
}

function scorePayment(m: Merchant): SignalContribution {
  const max = SIGNAL_WEIGHTS.payment;
  const points = m.paymentFailed ? max : 0;
  return {
    key: 'payment',
    label: SIGNAL_LABELS.payment,
    points,
    max,
    detail: m.paymentFailed
      ? 'Most recent payment failed.'
      : 'Payments current.',
  };
}

function scoreAdoption(m: Merchant): SignalContribution {
  const max = SIGNAL_WEIGHTS.adoption;
  const adoption = clamp(num(m.featureAdoptionPct, 100), 0, 100);
  // Below 50% starts adding points; ~20% or lower is close to full.
  const points = Math.round(ramp(50 - adoption, 0, 30, max));
  return {
    key: 'adoption',
    label: SIGNAL_LABELS.adoption,
    points: clamp(points, 0, max),
    max,
    detail: `${adoption}% of core features adopted.`,
  };
}

function scoreSentiment(m: Merchant): SignalContribution {
  const max = SIGNAL_WEIGHTS.sentiment;
  let pts = 0;
  if (m.npsCategory === 'detractor') pts += 5;
  else if (m.npsCategory === 'passive') pts += 2;
  if (m.supportSentiment === 'negative') pts += 5;
  else if (m.supportSentiment === 'neutral') pts += 2;
  const points = clamp(pts, 0, max);
  return {
    key: 'sentiment',
    label: SIGNAL_LABELS.sentiment,
    points,
    max,
    detail: `NPS: ${m.npsCategory}, support tone: ${m.supportSentiment}.`,
  };
}

export function bandForScore(score: number): RiskBand {
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
}

/**
 * Pure function: given a merchant, produce a 0-100 churn-risk score, a band,
 * and a per-signal breakdown so the number is never a black box.
 */
export function scoreMerchant(m: Merchant): RiskAssessment {
  const contributions: SignalContribution[] = [
    scoreLoginRecency(m),
    scoreEngagement(m),
    scoreSupportHealth(m),
    scorePayment(m),
    scoreAdoption(m),
    scoreSentiment(m),
  ];

  const rawScore = contributions.reduce((sum, c) => sum + c.points, 0);
  const score = clamp(Math.round(rawScore), 0, 100);

  const sorted = [...contributions].sort((a, b) => b.points - a.points);
  const dominant = sorted[0] && sorted[0].points > 0 ? sorted[0] : null;

  return {
    score,
    band: bandForScore(score),
    contributions,
    dominant,
  };
}
