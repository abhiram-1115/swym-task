# Retention Radar — Merchant Churn-Risk Dashboard

A dashboard that flags merchants at risk of churning and recommends a concrete
next step for each one. Built for the CX AI-Proficiency build round.

**Live demo:** _add your GitHub Pages URL here after the first deploy_

## What it does

- Scores every merchant 0–100 for churn risk using a **transparent weighted
  heuristic** (no black-box ML — there is no historical data to train on).
- Shows the **per-signal breakdown** so every score is explainable.
- Recommends a **deterministic next step** based on the dominant risk driver,
  with a priority override for hard signals (e.g. failed payment).
- Lets the CX team **edit account state**; changes persist to `localStorage`.

See [`SPEC.md`](./SPEC.md) for the full first-pass design: merchant record shape,
churn signals + weights + rationale, persistence model, and recommendation logic.

## Churn signals (weights sum to 100)

| Signal | Max pts | Why it predicts churn |
|--------|--------:|-----------------------|
| Login recency | 25 | Product has left the customer's workflow |
| Engagement depth | 20 | Weak habit / low seat utilization |
| Support health | 20 | Unresolved pain + low CSAT |
| Payment failure | 15 | Concrete near-term churn event |
| Feature adoption | 10 | Shallow value realization |
| Sentiment / NPS | 10 | Customer stating intent directly |

Bands: **Low 0–39 · Medium 40–69 · High 70–100**

## Tech

Vite + React + TypeScript + Tailwind. Scoring/recommendation are pure functions
with unit tests. Fully static — deploys to GitHub Pages.

## Local development

```bash
npm install
npm run dev      # local dev server
npm test         # run the scoring/recommendation unit tests
npm run build    # type-check + production build to dist/
```

## Deploy (GitHub Pages)

1. Push this repo to GitHub with the default branch `main`.
2. In the repo: **Settings → Pages → Build and deployment → Source = GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) builds and publishes on
   every push to `main`.
