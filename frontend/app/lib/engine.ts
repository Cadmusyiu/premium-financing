// Client-side illustration engine.
// MIRRORS backend/calculations.py + amortization.py (USD leveraged accumulation
// model). The Python engine remains the canonical, unit-tested source of truth.

import { FinancingInput, Illustration, ExitYearRow, Summary } from "./types";

// Legend Power Supreme, single premium USD 1,000,000 — total cash value by year.
export const LEGEND_POWER_SUPREME_TOTAL = [
  833_000, 1_001_010, 1_039_030, 1_083_240, 1_171_650, 1_225_270, 1_281_090,
  1_339_120, 1_400_360, 1_494_820, 1_569_500, 1_648_400, 1_730_850, 1_817_360,
  1_907_940, 2_009_570, 2_120_250, 2_238_970, 2_367_730, 2_505_520,
];

function npv(cashflows: number[], rate: number): number {
  let acc = 0;
  for (let i = 0; i < cashflows.length; i++) acc += cashflows[i] / (1 + rate) ** i;
  return acc;
}

// Per-period IRR via bisection; null when no sign change (loss beyond the floor).
function irr(cashflows: number[]): number | null {
  let low = -0.8;
  let high = 1.0;
  let fLow = npv(cashflows, low);
  let fHigh = npv(cashflows, high);
  let it = 0;
  while (fLow * fHigh > 0 && high < 100 && it < 80) {
    high *= 2;
    fHigh = npv(cashflows, high);
    it++;
  }
  if (fLow * fHigh > 0) return null;
  for (let k = 0; k < 200; k++) {
    const mid = (low + high) / 2;
    const fMid = npv(cashflows, mid);
    if (Math.abs(fMid) < 1e-7) return mid;
    if (fLow * fMid < 0) {
      high = mid;
      fHigh = fMid;
    } else {
      low = mid;
      fLow = fMid;
    }
  }
  return (low + high) / 2;
}

const annualizeMonthly = (m: number | null) => (m === null ? null : (1 + m) ** 12 - 1);

function insuranceIrr(premium: number, cashValue: number, year: number): number | null {
  if (premium <= 0 || year <= 0) return null;
  const ratio = cashValue / premium;
  if (ratio <= 0) return null;
  return ratio ** (1 / year) - 1;
}

export function buildIllustration(inp: FinancingInput): Illustration {
  const table = inp.cash_value_by_year;
  const nYears = table.length;

  // Loan = min(LTV × day-1 cash value, net premium). The premium discount only
  // reduces the client's cash, so the down payment is whatever the loan doesn't cover.
  const netPremium = inp.total_premium_usd * (1 - inp.premium_discount_pct);
  const loan = Math.min(inp.loan_ltv_pct * inp.day1_cash_value_usd, netPremium);
  const downPayment = netPremium - loan;
  const downPaymentPct = inp.total_premium_usd ? downPayment / inp.total_premium_usd : 0;
  const totalInterest = loan * inp.flat_rate_annual * inp.loan_term_years;
  const totalRepayment = loan + totalInterest;
  const termMonths = Math.round(inp.loan_term_years * 12);
  const monthlyInstallment = totalRepayment / termMonths;
  const monthlyPrincipal = loan / termMonths;
  const monthlyInterest = totalInterest / termMonths;

  const outstanding = (month: number) =>
    Math.max(loan - monthlyPrincipal * Math.min(month, termMonths), 0);

  // Year 0 (inception) = the guaranteed day-1 cash value; years 1..N from the table.
  const policyValues = [inp.day1_cash_value_usd, ...table];

  const rows: ExitYearRow[] = [];
  policyValues.forEach((policyValue, year) => {
    const months = year * 12;
    const loanBalance = outstanding(months);
    const cumInstallments = monthlyInstallment * Math.min(months, termMonths);
    const cumInterest = monthlyInterest * Math.min(months, termMonths);

    const surrenderProceeds = policyValue - loanBalance;
    const totalInvested = downPayment + cumInstallments;
    const netProfit = surrenderProceeds - totalInvested;

    let insIrr: number | null = null;
    let clientIrr: number | null = null;
    if (year >= 1) {
      insIrr = insuranceIrr(netPremium, policyValue, year);
      // client monthly cash flows: -down at m0, -installment while loan runs, +proceeds at exit
      const cf = new Array(months + 1).fill(0);
      cf[0] = -downPayment;
      for (let m = 1; m <= months; m++) if (m <= termMonths) cf[m] -= monthlyInstallment;
      cf[months] += surrenderProceeds;
      clientIrr = annualizeMonthly(irr(cf));
    }

    rows.push({
      year,
      policy_value_usd: policyValue,
      insurance_irr_pct: pctOrNull(insIrr),
      loan_balance_usd: loanBalance,
      cumulative_interest_usd: cumInterest,
      cumulative_installments_usd: cumInstallments,
      net_equity_usd: policyValue - loanBalance,
      surrender_proceeds_usd: surrenderProceeds,
      total_invested_usd: totalInvested,
      net_profit_usd: netProfit,
      client_irr_pct: pctOrNull(clientIrr),
      // Leveraged ROI = growth on capital = net profit / total cash invested
      client_roi_pct: totalInvested > 0 ? (netProfit / totalInvested) * 100 : 0,
    });
  });

  const exitYear = Math.max(1, Math.min(inp.exit_year ?? nYears, nYears));
  const r = rows[exitYear]; // rows indexed by policy year (row 0 == year 0)
  const realYears = rows.filter((row) => row.year >= 1);
  const breakEven = realYears.find((row) => row.net_profit_usd >= 0)?.year ?? null;

  const warnings: string[] = [];
  if (downPayment <= 0) {
    warnings.push(
      "The loan covers the entire discounted premium — no client equity required. Verify the LTV / day-1 cash value with the lending manager."
    );
  }
  if (realYears.every((row) => row.net_profit_usd < 0)) {
    warnings.push("Client never reaches a positive net profit within the illustrated years.");
  }
  if (inp.loan_ltv_pct > 0.9) {
    warnings.push("Loan LTV exceeds 90% of the day-1 cash value — verify with lending manager.");
  }
  if (inp.flat_rate_annual === 0) {
    warnings.push("Loan flat rate is 0% — interest-free scenario.");
  }
  if (
    r.insurance_irr_pct !== null &&
    r.client_irr_pct !== null &&
    r.client_irr_pct < r.insurance_irr_pct
  ) {
    warnings.push(
      "Leverage is dragging returns down — the loan cost exceeds the policy IRR at this exit year (negative carry)."
    );
  }

  const summary: Summary = {
    currency: "USD",
    total_premium_usd: inp.total_premium_usd,
    premium_discount_pct: inp.premium_discount_pct,
    net_premium_paid_usd: netPremium,
    down_payment_usd: downPayment,
    down_payment_pct: downPaymentPct,
    loan_usd: loan,
    loan_ltv_pct: inp.loan_ltv_pct,
    day1_cash_value_usd: inp.day1_cash_value_usd,
    loan_term_years: inp.loan_term_years,
    flat_rate_annual: inp.flat_rate_annual,
    total_interest_usd: totalInterest,
    total_repayment_usd: totalRepayment,
    monthly_installment_usd: monthlyInstallment,
    exit_year: exitYear,
    policy_value_usd: r.policy_value_usd,
    insurance_irr_pct: r.insurance_irr_pct,
    total_invested_usd: r.total_invested_usd,
    net_profit_usd: r.net_profit_usd,
    client_irr_pct: r.client_irr_pct,
    client_roi_pct: r.client_roi_pct,
    break_even_year: breakEven,
    warnings,
  };

  return { summary, exit_analysis: rows };
}

const pctOrNull = (x: number | null) => (x === null ? null : x * 100);
