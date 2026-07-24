# Premium Financing Illustration Tool

Web dashboard for illustrating the **leveraged return** of buying an accumulation
income plan (e.g. **Legend Power Supreme**) with a bank loan (premium financing).

All figures are **USD**. The plan pays no monthly income; instead its cash /
surrender value grows year by year. The client funds the premium with a down
payment + a flat-rate amortizing loan, services the loan installments from their
own pocket, and at the chosen exit year surrenders the policy — repaying any
outstanding loan and keeping the rest.

The tool shows, **for every possible exit year**:
- the policy's own (unleveraged) **Insurance IRR**,
- the outstanding loan balance and cumulative interest,
- **Net Profit**, **Client (leveraged) IRR**, and **ROI on the down payment**,
- the **break-even year**.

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

Year 0 (inception): policy value = net premium paid (guaranteed, zero non-guaranteed,
zero return). It anchors the charts and the exit table; IRR is n/a at year 0.

for each exit year n (1..N):
  policy value                  = cash_value_table[n]         (surrender value)
  loan balance                  = remaining principal after 12n payments (0 after term)
  surrender proceeds            = policy value − loan balance
  net profit                    = surrender proceeds − down payment − installments paid
  insurance IRR (annual)        = (policy value / net premium paid)^(1/n) − 1
  client IRR (annual)           = money-weighted IRR of:
                                    −down payment at t0,
                                    −installment each month while the loan runs,
                                    +surrender proceeds at month 12n
  client ROI (leveraged)        = total cash value / down payment  (gross leverage
                                    multiple — does NOT net the loan/installments)
```

**Three return figures, three purposes:**
- **Client IRR** — money-weighted, time-aware, nets everything. The honest return.
- **Net Profit** — surrender proceeds − down payment − installments paid. Absolute $.
- **Leveraged ROI** — total cash value ÷ down payment. A gross "multiple on equity"
  for the client pitch; it ignores the outstanding loan and installments, so read
  it alongside Net Profit / IRR, not on its own.

> **Note on the numbers:** ROI (on the down payment) can look huge (e.g. 600%+)
> because it ignores the installment cash the client also pays in. The **Client
> IRR** is the honest, time- and cash-weighted figure — use it as the headline.
> When the loan's effective cost exceeds the policy IRR (flat 3.5% ≈ reducing
> ~6%), leverage is *negative carry* and the client IRR sits **below** the
> insurance IRR; the tool flags this.

## Structure

```
premium-financing/
├── backend/            # FastAPI + pure-Python engine (canonical, unit-tested)
│   ├── calculations.py # loan figures, IRR solver, insurance IRR, cash value table
│   ├── amortization.py # per-exit-year leveraged analysis + summary
│   ├── models.py       # Pydantic request/response + validation
│   ├── main.py         # POST /calculate, GET /health
│   ├── test_calculations.py / test_api.py   # 16 tests
│   └── requirements.txt
└── frontend/           # Next.js 14 (App Router) + Tailwind + Recharts
    └── app/
        ├── page.tsx            # dashboard (Single / Compare, exit-year selector)
        ├── lib/engine.ts       # TS mirror of the Python engine (instant updates)
        └── components/         # InputForm, SummaryCards, ExitAnalysisTable,
                                #   ReturnCharts, ComparisonView
```

The default cash value table is the **Legend Power Supreme** single-premium
USD 1,000,000 illustration (years 1–20). It is editable in the UI (or via the
`cash_value_by_year` API field), so any plan's illustration can be pasted in.

## Backend

```bash
cd backend
python3 -m venv venv && source venv/bin/activate
pip install -r requirements.txt
pytest -q                       # 16 tests
uvicorn main:app --reload       # http://localhost:8000  (docs at /docs)
```

## Frontend

```bash
cd frontend
npm install
npm run dev                     # http://localhost:3000
```

Default computes client-side via `lib/engine.ts` (instant, 300ms-debounced, no
backend needed). To route through the FastAPI backend:
`NEXT_PUBLIC_USE_API=true npm run dev`.

## Sample (Legend Power Supreme, verified — tool == hand calc)

Premium 1,000,000 · LTV 90% · day-1 CV 830,000 · 10y flat 3.5% · exit Year 20:

| Metric | No discount | 5% premium discount |
|---|---|---|
| Loan = 90% × 830,000 | $747,000 | $747,000 |
| Net premium paid | $1,000,000 | $950,000 |
| Down payment | $253,000 | **$203,000** |
| Total interest | $261,450 | $261,450 |
| Monthly installment | $8,403.75 | $8,403.75 |
| Net profit @ Y20 | $1,244,070 | **$1,294,070** |
| Insurance IRR (Y20) | 4.70% | **4.97%** |
| Client leveraged IRR (Y20) | 4.33% | **4.64%** |
| Leveraged ROI (cash value ÷ down) | 9.9× | **12.3×** |
| Break-even year | Year 5 | **Year 3** |

The loan is fixed at 90% of the day-1 cash value; the premium discount comes out of
the down payment, shrinking the client's equity while the policy value is unchanged —
lifting every return figure and pulling break-even earlier.
```
