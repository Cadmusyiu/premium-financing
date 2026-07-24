# Premium Financing Illustration Tool

> 📊 **Live dashboard**: https://cadmusyiu.github.io/premium-financing/

Web dashboard for illustrating the **leveraged return** of buying an accumulation
income plan (e.g. **Legend Power Supreme**) with a bank loan (premium financing).

All figures are **USD**. The plan pays no monthly income; instead its cash /
surrender value grows year by year. The client funds the premium with a down
payment + a bank loan, services the loan installments from their own pocket, and
at the chosen exit year surrenders the policy — repaying any outstanding loan and
keeping the rest.

## Features

- **Per-exit-year analysis** — every metric is computed for each possible surrender year (1..N); click a row (or use the selector) to set the exit year.
- **Five return lenses** — from the honest money-weighted IRR to the leveraged multiple on equity (see below).
- **Guaranteed vs non-guaranteed split** — the real Legend Power Supreme illustration (dated **2025-11-24**) is wired in by default, so non-guaranteed is shown explicitly instead of reading 0.
- **Worst-case (guaranteed-only) view** — reruns the whole illustration on guaranteed cash values and surfaces the downside at the selected exit year.
- **Two loan structures** — flat-rate amortizing, or partial + balloon (reducing-balance interest + lump sum at term end).
- **Single + Compare** — one scenario, or two loan terms side by side.
- **EN / 中文**, responsive (desktop / tablet / mobile).

## The five return figures

At any exit year the dashboard reports the policy's own unleveraged **Insurance
IRR** = (policy value ÷ net premium)^(1/n) − 1 alongside five client-facing lenses:

- **Client IRR** — money-weighted IRR of the client's actual cash flows (−down payment at t0, −monthly installments while the loan runs, +surrender proceeds at exit). Time-aware, nets everything. **The honest headline return.**
- **Net Profit** — surrender proceeds − down payment − installments paid. Absolute $.
- **Total Return** — net profit ÷ total cash invested (down payment + installments). Cumulative growth on all capital deployed.
- **Ann. Return (CAGR)** — (surrender proceeds ÷ total invested)^(1/n) − 1. The same growth as Total Return, expressed per annum.
- **Leveraged Return R(L)** — ((surrender proceeds − installments) ÷ down payment)^(1/n) − 1. Annualized multiple on the **initial equity only** (not every dollar deployed), so it reads higher than the CAGR — that gap *is* the leverage effect on the down payment.

## Worst case (guaranteed-only)

The headline returns depend heavily on **non-guaranteed** projected value. The
dashboard reruns the entire illustration using only the **guaranteed** cash values
and shows the downside at the selected exit year (Legend Power Supreme, no
discount, exit Year 20):

| Metric | Base (total) | Worst (guaranteed-only) |
|---|---|---|
| Policy value | $2,505,520 | $1,021,520 |
| Net profit | +$1,244,070 | **−$239,930** |
| Client IRR | +4.33% | **−1.32%** |
| Leveraged R(L) | +9.30% | **−13.77%** |
| Break-even | Year 5 | **Never** |

If only the guaranteed value materializes, the client never recovers the down
payment + installments within 20 years. The gap between the two columns is the
non-guaranteed risk the client is being paid to take.

## Model (all USD)

```
notional premium P              = single premium (drives the cash value table)
net premium paid                = P × (1 − premium_discount_pct)   ← client's actual cash cost
loan                            = min(loan_ltv_pct × day1_cash_value, net premium paid)
down payment                    = net premium paid − loan          ← the residual (derived)
total interest (flat)           = loan × flat_rate × loan_term_years
monthly installment             = (loan + total interest) / (loan_term_years × 12)

The bank lends up to LTV% (default 90%) of the DAY-1 cash value (the collateral,
e.g. the Year-1 guaranteed value of 830,000 — below the 833,000 total because
non-guaranteed is excluded). The down payment is whatever the loan doesn't cover,
and the premium discount reduces only the client's cash, so it comes straight off
the down payment.

Example: loan = 90% × 830,000 = 747,000. Down payment = 1,000,000 − 747,000 =
253,000; with a 5% premium discount = 950,000 − 747,000 = 203,000.

Year 0 (inception): policy value = day-1 cash value (the loan collateral basis,
e.g. 830,000). It anchors the charts and the exit table; IRR is n/a at year 0.

for each exit year n (1..N):
  policy value                  = cash_value_table[n]         (total = guaranteed + non-guaranteed)
  loan balance                  = remaining principal after 12n payments (0 after term)
  surrender proceeds            = policy value − loan balance
  total invested                = down payment + installments paid to date
  net profit                    = surrender proceeds − total invested
  insurance IRR (annual)        = (policy value / net premium paid)^(1/n) − 1
  client IRR (annual)           = money-weighted IRR of:
                                    −down payment at t0,
                                    −installment each month while the loan runs,
                                    +surrender proceeds at month 12n
  total return                  = net profit / total invested
  ann. return (CAGR)            = (surrender proceeds / total invested)^(1/n) − 1
  leveraged return R(L)         = ((surrender proceeds − installments) / down payment)^(1/n) − 1
```

## Structure

```
premium-financing/
├── backend/            # FastAPI + pure-Python engine (canonical, unit-tested)
│   ├── calculations.py # loan figures, IRR solver, insurance IRR, cash value tables
│   ├── amortization.py # per-exit-year leveraged analysis + summary + worst-case
│   ├── models.py       # Pydantic request/response + validation
│   ├── main.py         # POST /calculate, GET /health
│   ├── test_calculations.py / test_api.py   # 27 tests
│   └── requirements.txt
└── frontend/           # Next.js 14 (App Router) + Tailwind + Recharts
    └── app/
        ├── page.tsx            # dashboard (Single / Compare, exit-year selector, worst-case)
        ├── lib/engine.ts       # TS mirror of the Python engine (instant updates)
        └── components/         # InputForm, SummaryCards, ExitAnalysisTable,
                                #   ReturnCharts, ComparisonView
```

The default cash value tables (total + guaranteed) are the **Legend Power Supreme**
single-premium USD 1,000,000 illustration (2025-11-24, years 1–20). Both are
editable in the UI (or via the `cash_value_by_year` / `guaranteed_cash_value_by_year`
API fields), so any plan's illustration can be pasted in.

## Backend

```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
pytest -q                       # 27 tests
uvicorn main:app --reload       # http://localhost:8000  (docs at /docs)
```

## Frontend

```bash
cd frontend
npm install
npm run dev                     # http://localhost:3000
```

Default computes client-side via `lib/engine.ts` (instant, 300ms-debounced, no
backend needed). To build the static GitHub Pages export:
`GITHUB_PAGES=true npm run build` (emits `frontend/out/`).

## Sample (Legend Power Supreme, verified — tool == engine)

Premium 1,000,000 · LTV 90% · day-1 CV 830,000 · 10y flat 3.5% · exit Year 20:

| Metric | No discount | 5% premium discount |
|---|---|---|
| Loan = 90% × 830,000 | $747,000 | $747,000 |
| Down payment | $253,000 | **$203,000** |
| Net profit @ Y20 | $1,244,070 | **$1,294,070** |
| Insurance IRR (Y20) | 4.70% | **4.97%** |
| Client IRR (Y20) | 4.33% | **4.64%** |
| Total return (net profit ÷ invested) | 98.6% | **106.8%** |
| Ann. return / CAGR | 3.49% | **3.70%** |
| Leveraged R(L) (on down payment) | 9.30% | **10.51%** |
| Break-even year | Year 5 | **Year 3** |

The loan is fixed at 90% of the day-1 cash value; the premium discount comes out of
the down payment, shrinking the client's equity while the policy value is unchanged —
lifting every return figure and pulling break-even earlier.

## Changelog

- **Real guaranteed data + worst-case live** — wired in the actual Legend Power Supreme guaranteed table (2025-11-24); the worst-case (guaranteed-only) view is now active by default, disclosing the downside.
- **Leveraged Return R(L)** — added the annualized multiple on initial equity; policy-value chart reworked to **Total vs Guaranteed** (the old "cumulative outlay" line removed); ROI renamed **Total Return**.
- **Annualized return (CAGR)** — added alongside the money-weighted Client IRR.
- **Balloon loan structure** — partial + lump-sum repayment option; Python engine kept in sync.
- **中文 + RWD** — Simplified-Chinese toggle and responsive layout; numeric-input fix.
- **Initial dashboard** — Single + Compare views, exit-year analysis, warnings.
