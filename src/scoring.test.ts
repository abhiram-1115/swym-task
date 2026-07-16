import { describe, expect, it } from 'vitest';
import { bandForScore, scoreMerchant, SIGNAL_WEIGHTS } from './scoring';
import { recommend } from './recommend';
import { SEED_MERCHANTS } from './data/merchants';
import type { Merchant } from './types';

const seed = (id: string) => SEED_MERCHANTS.find((m) => m.id === id)!;

const base: Merchant = {
  id: 'test',
  name: 'Test',
  plan: 'Growth',
  mrr: 500,
  tenureMonths: 12,
  lastLoginDays: 1,
  logins30d: 40,
  activeUsers: 10,
  seats: 10,
  ticketsOpen: 0,
  avgTicketAgeDays: 0,
  csat: 4.8,
  featureAdoptionPct: 85,
  paymentFailed: false,
  npsCategory: 'promoter',
  supportSentiment: 'positive',
};

describe('signal weights', () => {
  it('sum to 100', () => {
    const total = Object.values(SIGNAL_WEIGHTS).reduce((a, b) => a + b, 0);
    expect(total).toBe(100);
  });
});

describe('bandForScore boundaries', () => {
  it('classifies boundary values correctly', () => {
    expect(bandForScore(0)).toBe('Low');
    expect(bandForScore(39)).toBe('Low');
    expect(bandForScore(40)).toBe('Medium');
    expect(bandForScore(69)).toBe('Medium');
    expect(bandForScore(70)).toBe('High');
    expect(bandForScore(100)).toBe('High');
  });
});

describe('scoreMerchant', () => {
  it('a fully healthy merchant is Low risk', () => {
    const a = scoreMerchant(base);
    expect(a.band).toBe('Low');
    expect(a.score).toBeLessThan(40);
  });

  it('always produces a score within [0, 100]', () => {
    const worst: Merchant = {
      ...base,
      lastLoginDays: 999,
      logins30d: 0,
      activeUsers: 0,
      seats: 50,
      ticketsOpen: 99,
      avgTicketAgeDays: 99,
      csat: 1,
      featureAdoptionPct: 0,
      paymentFailed: true,
      npsCategory: 'detractor',
      supportSentiment: 'negative',
    };
    const a = scoreMerchant(worst);
    expect(a.score).toBeGreaterThanOrEqual(0);
    expect(a.score).toBeLessThanOrEqual(100);
    expect(a.band).toBe('High');
  });

  it('never returns NaN for missing/garbage numeric fields', () => {
    const broken = {
      ...base,
      lastLoginDays: undefined,
      logins30d: null,
      csat: NaN,
      featureAdoptionPct: undefined,
    } as unknown as Merchant;
    const a = scoreMerchant(broken);
    expect(Number.isNaN(a.score)).toBe(false);
    expect(Number.isFinite(a.score)).toBe(true);
  });

  it('edge case: brand-new but engaged merchant is NOT High risk', () => {
    const newMerchant: Merchant = { ...base, tenureMonths: 0 };
    const a = scoreMerchant(newMerchant);
    expect(a.band).not.toBe('High');
  });

  it('edge case: healthy except failed payment still surfaces the payment signal', () => {
    const a = scoreMerchant({ ...base, paymentFailed: true });
    const payment = a.contributions.find((c) => c.key === 'payment');
    expect(payment?.points).toBe(SIGNAL_WEIGHTS.payment);
    expect(a.dominant?.key).toBe('payment');
  });
});

describe('recommend', () => {
  it('healthy merchant gets a monitor recommendation', () => {
    const rec = recommend(scoreMerchant(base));
    expect(rec.driver).toBe('none');
    expect(rec.action.toLowerCase()).toContain('monitor');
  });

  it('failed-payment merchant gets the billing playbook', () => {
    const rec = recommend(scoreMerchant({ ...base, paymentFailed: true }));
    expect(rec.driver).toBe('payment');
    expect(rec.action.toLowerCase()).toContain('dunning');
  });

  it('idle merchant gets the re-onboarding playbook', () => {
    const idle: Merchant = {
      ...base,
      lastLoginDays: 60,
      logins30d: 1,
      activeUsers: 1,
    };
    const rec = recommend(scoreMerchant(idle));
    expect(rec.driver).toBe('loginRecency');
  });
});

describe('seed data behaves as designed (SPEC §7)', () => {
  it('every seed merchant scores in [0,100] with a valid band', () => {
    for (const m of SEED_MERCHANTS) {
      const a = scoreMerchant(m);
      expect(a.score).toBeGreaterThanOrEqual(0);
      expect(a.score).toBeLessThanOrEqual(100);
      expect(['Low', 'Medium', 'High']).toContain(a.band);
    }
  });

  it('spans all three risk bands', () => {
    const bands = new Set(SEED_MERCHANTS.map((m) => scoreMerchant(m).band));
    expect(bands.has('Low')).toBe(true);
    expect(bands.has('Medium')).toBe(true);
    expect(bands.has('High')).toBe(true);
  });

  it('brand-new engaged merchant (m_012) is not High', () => {
    expect(scoreMerchant(seed('m_012')).band).not.toBe('High');
  });

  it('healthy-except-payment merchant (m_013) surfaces payment action', () => {
    const rec = recommend(scoreMerchant(seed('m_013')));
    expect(rec.driver).toBe('payment');
  });

  it('fully healthy merchant (m_014) is Low and monitored', () => {
    const a = scoreMerchant(seed('m_014'));
    expect(a.band).toBe('Low');
    expect(recommend(a).driver).toBe('none');
  });
});
