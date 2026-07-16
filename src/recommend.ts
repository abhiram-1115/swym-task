import type { Recommendation, RiskAssessment, SignalKey } from './types';

/** Playbook: dominant churn driver -> concrete CX next step. */
const PLAYBOOK: Record<SignalKey, Omit<Recommendation, 'driver'>> = {
  payment: {
    action: 'Trigger dunning flow and have billing reach out within 24h.',
    rationale:
      'A failed payment is a near-term, concrete churn event — recover it before the account lapses.',
  },
  loginRecency: {
    action: 'Book a CSM re-onboarding call and send an ROI recap of what they are missing.',
    rationale:
      'The product has fallen out of their workflow; re-establish the habit before they forget the value.',
  },
  supportHealth: {
    action: 'Escalate open tickets to a support manager and schedule a proactive follow-up call.',
    rationale:
      'Unresolved pain and low CSAT are compounding frustration that converts to cancellation.',
  },
  engagement: {
    action: 'Run a team enablement session and identify a new internal champion.',
    rationale:
      'Low login frequency and seat utilization mean the value is not embedded across the team.',
  },
  adoption: {
    action: 'Send a targeted tutorial for the highest-value feature they have not adopted.',
    rationale:
      'Shallow feature adoption means the account never became sticky — deepen value realization.',
  },
  sentiment: {
    action: 'Set up an executive check-in to rebuild the relationship and capture concerns.',
    rationale:
      'Detractor NPS and negative tone are the customer telling us their intent directly.',
  },
};

/**
 * Signals that always warrant action regardless of the overall risk band,
 * because they are hard, time-critical churn events rather than soft leading
 * indicators. A failed payment lapses the account within days.
 */
const HARD_SIGNALS: SignalKey[] = ['payment'];

/**
 * Deterministic recommendation.
 *
 * Priority order:
 *  1. Any active HARD signal (e.g. failed payment) — surfaced even for an
 *     otherwise-Low-risk merchant, since it is the most time-critical next step.
 *  2. Otherwise, the dominant scoring driver, but only once risk is Medium+.
 *  3. Otherwise, "monitor".
 */
export function recommend(assessment: RiskAssessment): Recommendation {
  const hard = assessment.contributions.find(
    (c) => HARD_SIGNALS.includes(c.key) && c.points > 0,
  );
  if (hard) {
    return { ...PLAYBOOK[hard.key], driver: hard.key };
  }

  if (!assessment.dominant || assessment.band === 'Low') {
    return {
      action: 'Monitor — no intervention needed this cycle.',
      rationale: 'No signal is driving meaningful churn risk right now.',
      driver: 'none',
    };
  }
  const driver = assessment.dominant.key;
  return { ...PLAYBOOK[driver], driver };
}
