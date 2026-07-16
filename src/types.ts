export type Plan = 'Starter' | 'Growth' | 'Scale' | 'Enterprise';
export type NpsCategory = 'promoter' | 'passive' | 'detractor';
export type Sentiment = 'positive' | 'neutral' | 'negative';
export type RiskBand = 'Low' | 'Medium' | 'High';

export interface Merchant {
  id: string;
  name: string;
  plan: Plan;
  mrr: number; // monthly recurring revenue, INR
  tenureMonths: number;

  // Engagement
  lastLoginDays: number;
  logins30d: number;
  activeUsers: number;
  seats: number;

  // Support health
  ticketsOpen: number;
  avgTicketAgeDays: number;
  csat: number; // 1.0 - 5.0

  // Value realization
  featureAdoptionPct: number; // 0 - 100

  // Explicit intent / billing
  paymentFailed: boolean;
  npsCategory: NpsCategory;
  supportSentiment: Sentiment;
}

/** The identifiers for each churn signal group. */
export type SignalKey =
  | 'loginRecency'
  | 'engagement'
  | 'supportHealth'
  | 'payment'
  | 'adoption'
  | 'sentiment';

export interface SignalContribution {
  key: SignalKey;
  label: string;
  points: number; // points this signal contributed
  max: number; // max possible points for this signal
  detail: string; // human-readable "why"
}

export interface RiskAssessment {
  score: number; // 0 - 100
  band: RiskBand;
  contributions: SignalContribution[];
  dominant: SignalContribution | null; // top non-zero driver
}

export interface Recommendation {
  action: string;
  rationale: string;
  driver: SignalKey | 'none';
}
