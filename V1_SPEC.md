# v1 Spec — Retention Radar (Merchant Churn-Risk Dashboard)

> This is the **v1 / first-pass** framing, written before the build. Decisions here
> are my genuine opening position. Where the build later changes an assumption, that
> change shows up in the transcript (and any v2 notes), not by quietly editing this doc.

## 1. Problem framing

Build a dashboard that flags merchants at risk of churning and recommends a next
step for each. Everything is undefined: the merchant record, which signals indicate
churn risk, and what a "next step" is. No dataset is provided.

Three constraints shape every decision:

1. **Static hosting (GitHub Pages).** No backend, no database, no server secrets.
2. **No historical data.** We cannot train an ML model honestly — there is nothing to
   train on. Anyone claiming a trained model here is bluffing.
3. **"Recommends a next step" must be explainable.** A black-box score that says
   "high risk, call them" is not useful to a CX team.

These push us toward a **transparent, weighted heuristic score** plus a
**deterministic, rule-based recommendation engine**. Both are fully explainable and
need no secrets — the right engineering call for the constraints, not a fallback.

## 2. Merchant record shape

A merchant is a B2B SaaS / commerce account. Fields are chosen so each one has a
plausible causal link to churn (see §3).

```ts
interface Merchant {
  id: string;
  name: string;
  plan: 'Starter' | 'Growth' | 'Scale' | 'Enterprise';
  mrr: number;              // monthly recurring revenue, USD
  tenureMonths: number;     // how long they've been a customer

  // Engagement
  lastLoginDays: number;    // days since any user last logged in
  logins30d: number;        // total logins in last 30 days
  activeUsers: number;      // users active in last 30 days
  seats: number;            // seats paid for

  // Support health
  ticketsOpen: number;      // currently open support tickets
  avgTicketAgeDays: number; // avg age of open tickets
  csat: number;             // 1.0–5.0 customer satisfaction

  // Value realization
  featureAdoptionPct: number; // 0–100, % of core features used

  // Explicit intent / billing
  paymentFailed: boolean;
  npsCategory: 'promoter' | 'passive' | 'detractor';
  supportSentiment: 'positive' | 'neutral' | 'negative';
}
```

## 3. Churn signals, weights, and *why they matter*

Risk is scored **0–100** (higher = more likely to churn). Each signal contributes up
to a capped number of points based on severity; the total is clamped to [0, 100].
Weights encode a hypothesis about what drives churn — this is the heart of the spec.

| # | Signal | Max pts | Hypothesis (why it predicts churn) |
|---|--------|--------:|------------------------------------|
| 1 | **Login recency** (`lastLoginDays`) | 25 | If nobody logs in, the product has left the customer's workflow. Strongest *leading* indicator of silent churn. |
| 2 | **Engagement depth** (`logins30d`, `activeUsers / seats`) | 20 | Declining frequency and low seat utilization mean a weak habit — value isn't embedded in the team. |
| 3 | **Support health** (`ticketsOpen`, `avgTicketAgeDays`, `csat`) | 20 | Unresolved pain plus low satisfaction is accumulating frustration that converts to cancellation. |
| 4 | **Payment failure** (`paymentFailed`) | 15 | A failed payment is a concrete, *near-term* churn event, not just a risk signal. |
| 5 | **Feature adoption** (`featureAdoptionPct`) | 10 | Low adoption = shallow value realization; the account never became sticky. |
| 6 | **Sentiment / NPS** (`npsCategory`, `supportSentiment`) | 10 | Detractors and negative tone are the customer *telling us* their intent. |

**Scoring detail (per signal, illustrative):**

- Login recency: `0d→0pts`, ramps to full 25 by ~30 days idle.
- Engagement: fewer logins and low `activeUsers/seats` ratio add points.
- Support: open tickets + stale tickets + `csat < 3.5` each add points.
- Payment: `paymentFailed` → full 15.
- Adoption: `< 50%` starts adding points, `< 20%` ~full.
- Sentiment: detractor / negative add points.

**Risk bands:** `Low 0–39`, `Medium 40–69`, `High 70–100`.

Every merchant's score comes with a **per-signal breakdown** (points contributed by
each factor) so the number is never a black box.

## 4. Recommendation engine (deterministic)

1. Compute the per-signal contributions.
2. Identify the **dominant driver** (highest-contributing signal).
3. Map driver → a concrete CX playbook next step, with a one-line rationale.

Examples:

| Dominant driver | Recommended next step |
|-----------------|------------------------|
| Payment failure | Trigger dunning + billing outreach within 24h. |
| Login recency | CSM re-onboarding call; send an ROI recap of what they're missing. |
| Support health | Escalate open tickets to a manager; proactive follow-up call. |
| Engagement depth | Run an enablement session; identify a new internal champion. |
| Feature adoption | Targeted feature tutorial for the highest-value unused feature. |
| Sentiment / NPS | Executive check-in to rebuild the relationship; capture concerns. |
| (none — healthy)  | Monitor; no action needed this cycle. |

## 5. Persistence

GitHub Pages is static, so "persistence" is deliberately client-side:

- **Seed data**: a bundled `merchants.json` (~12 merchants spanning all bands + edge
  cases) ships with the app.
- **User edits** (editing a merchant, adding one): written to **`localStorage`**.
- **Reset to seed**: a button clears `localStorage` and reloads the seed.
- Corrupted / empty `localStorage` falls back to seed gracefully.

This is the honest answer to "how do you persist" under a static host — chosen on
purpose, documented, not stumbled into.

## 6. Tech stack

- **Vite + React + TypeScript + Tailwind CSS** — fast, clean, deploys to GitHub Pages
  with a correct `base` path via a GitHub Actions workflow.
- Scoring/recommendation are **pure functions** with **unit tests** — the logic is the
  product, so it must be verifiable independently of the UI.

## 7. Edge cases to verify (not ship-and-hope)

- Brand-new merchant (`tenureMonths = 0`) shouldn't be flagged High on recency alone.
- Missing / null fields → safe defaults, never `NaN`.
- Fully healthy merchant → Low band, "monitor" recommendation.
- Payment failed but otherwise healthy → still surfaced (hard signal).
- Score clamped to [0, 100]; band thresholds correct at boundaries (39/40, 69/70).
- Empty / corrupted `localStorage` → falls back to seed.
