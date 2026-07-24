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
// Guaranteed portion of the surrender value per policy year (Legend Power Supreme
// illustration, 24 Nov 2025). Non-guaranteed = total − guaranteed.
export const LEGEND_POWER_SUPREME_GUARANTEED = [
  830_000, 861_010, 874_030, 887_240, 900_650, 914_270, 928_090,
  942_120, 956_360, 970_820, 985_500, 1_000_400, 1_002_850, 1_005_360,
  1_007_940, 1_010_570, 1_013_250, 1_015_970, 1_018_730, 1_021_520,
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
  const rate = inp.flat_rate_annual;
  const termYears = inp.loan_term_years;
  const termMonths = Math.round(termYears * 12);
  const structure = inp.loan_structure ?? "amortizing";
  const capitalAmortPct = inp.capital_amort_pct ?? 0.05;

  // ---- Loan repayment schedule --------------------------------------------
  // Both modes expose, for any exit year Y: the outstanding balance settled at
  // exit, the cumulative interest, and the cumulative cash paid to the bank.

  // Flat-rate amortizing (monthly, equal installments to zero over the term).
  const totalInterestFlat = loan * rate * termYears;
  const monthlyInstallment = structure === "amortizing" ? (loan + totalInterestFlat) / termMonths : 0;
  const monthlyPrincipal = loan / termMonths;
  const monthlyInterestFlat = totalInterestFlat / termMonths;
  const outstandingFlat = (month: number) =>
    Math.max(loan - monthlyPrincipal * Math.min(month, termMonths), 0);

  // Partial + balloon (annual): repay capitalAmortPct × loan each year on a
  // reducing balance, then settle the remaining balance as a lump sum at term end.
  const annualAmort = capitalAmortPct * loan; // scheduled yearly principal
  const balYear: number[] = [loan]; // outstanding after year k's scheduled payment (index 0..termYears)
  const cumIntYear: number[] = [0]; // cumulative interest through year k
  const cumPrinYear: number[] = [0]; // cumulative principal paid from pocket through year k
  const annualPay: number[] = [0]; // cash paid to the bank in year k (k >= 1)
  for (let k = 1; k <= termYears; k++) {
    const bStart = balYear[k - 1];
    const interestK = bStart * rate; // reducing-balance interest on the year's opening balance
    const principalK = k < termYears ? Math.min(annualAmort, bStart) : bStart; // final year = balloon
    balYear[k] = bStart - principalK;
    cumIntYear[k] = cumIntYear[k - 1] + interestK;
    cumPrinYear[k] = cumPrinYear[k - 1] + principalK;
    annualPay[k] = interestK + principalK;
  }
  const balloon = termYears >= 1 ? balYear[termYears - 1] : 0; // lump repaid in the final year
  const totalInterest = structure === "amortizing" ? totalInterestFlat : cumIntYear[termYears];
  const totalRepayment = loan + totalInterest;

  // Year 0 (inception) = the guaranteed day-1 cash value; years 1..N from the table.
  const policyValues = [inp.day1_cash_value_usd, ...table];
  // Guaranteed portion per year (defaults to the total table until real guaranteed
  // figures are supplied, in which case non-guaranteed reads 0). Non-guaranteed
  // = total − guaranteed.
  const guaranteedTable =
    inp.guaranteed_cash_value_by_year && inp.guaranteed_cash_value_by_year.length
      ? inp.guaranteed_cash_value_by_year
      : table;

  const rows: ExitYearRow[] = [];
  policyValues.forEach((policyValue, year) => {
    let loanBalance: number;
    let cumInstallments: number;
    let cumInterest: number;

    if (structure === "balloon") {
      const kEff = Math.min(year, termYears);
      loanBalance = balYear[kEff]; // 0 once the term (and its balloon) has passed
      cumInterest = cumIntYear[kEff];
      cumInstallments = cumIntYear[kEff] + cumPrinYear[kEff];
    } else {
      const months = year * 12;
      loanBalance = outstandingFlat(months);
      cumInterest = monthlyInterestFlat * Math.min(months, termMonths);
      cumInstallments = monthlyInstallment * Math.min(months, termMonths);
    }

    const surrenderProceeds = policyValue - loanBalance;
    const totalInvested = downPayment + cumInstallments;
    const netProfit = surrenderProceeds - totalInvested;

    let insIrr: number | null = null;
    let clientIrr: number | null = null;
    if (year >= 1) {
      insIrr = insuranceIrr(netPremium, policyValue, year);
      if (structure === "balloon") {
        // annual cash flows -> annual IRR directly (payments land at year ends)
        const kEff = Math.min(year, termYears);
        const cf = new Array(year + 1).fill(0);
        cf[0] = -downPayment;
        for (let k = 1; k <= kEff; k++) cf[k] -= annualPay[k];
        cf[year] += surrenderProceeds;
        clientIrr = irr(cf);
      } else {
        // client monthly cash flows: -down at m0, -installment while loan runs, +proceeds at exit
        const months = year * 12;
        const cf = new Array(months + 1).fill(0);
        cf[0] = -downPayment;
        for (let m = 1; m <= months; m++) if (m <= termMonths) cf[m] -= monthlyInstallment;
        cf[months] += surrenderProceeds;
        clientIrr = annualizeMonthly(irr(cf));
      }
    }

    // Annualized return (CAGR): geometric per-annum rate that grows the total
    // invested capital into the surrender proceeds. Unlike the money-weighted
    // IRR it assumes the capital is deployed up front, so it reads lower when
    // installments are paid gradually — a complementary, simpler "% per year".
    let clientAnnualized: number | null = null;
    if (year >= 1 && totalInvested > 0) {
      const growthMultiple = surrenderProceeds / totalInvested;
      if (growthMultiple > 0) clientAnnualized = (growthMultiple ** (1 / year) - 1) * 100;
    }

    // Leveraged return on equity R(L): annualized multiple of the net cash the
    // client walks away with — surrender proceeds minus the installments they
    // serviced — over the INITIAL down payment only. Because the denominator is
    // just the upfront equity (not every dollar deployed), it reads higher than
    // the CAGR / money-weighted IRR: that gap IS the leverage effect on equity.
    let clientLeveraged: number | null = null;
    if (year >= 1 && downPayment > 0) {
      const netInflow = surrenderProceeds - cumInstallments; // cash kept after servicing the loan
      if (netInflow > 0) clientLeveraged = (netInflow / downPayment) ** (1 / year) - 1;
    }

    const guaranteedValue = year === 0 ? inp.day1_cash_value_usd : guaranteedTable[year - 1] ?? policyValue;
    const nonGuaranteedValue = policyValue - guaranteedValue;

    rows.push({
      year,
      policy_value_usd: policyValue,
      guaranteed_value_usd: guaranteedValue,
      non_guaranteed_value_usd: nonGuaranteedValue,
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
      client_annualized_pct: clientAnnualized,
      client_leveraged_pct: pctOrNull(clientLeveraged),
    });
  });

  const exitYear = Math.max(1, Math.min(inp.exit_year ?? nYears, nYears));
  const r = rows[exitYear]; // rows indexed by policy year (row 0 == year 0)
  const realYears = rows.filter((row) => row.year >= 1);
  const breakEven = realYears.find((row) => row.net_profit_usd >= 0)?.year ?? null;

  // Warnings are emitted as translation keys (see lib/i18n.ts); the UI localizes them.
  const warnings: string[] = [];
  if (downPayment <= 0) warnings.push("warn_no_equity");
  if (realYears.every((row) => row.net_profit_usd < 0)) warnings.push("warn_never_positive");
  if (inp.loan_ltv_pct > 0.9) warnings.push("warn_high_ltv");
  if (inp.flat_rate_annual === 0) warnings.push("warn_interest_free");
  if (
    r.insurance_irr_pct !== null &&
    r.client_irr_pct !== null &&
    r.client_irr_pct < r.insurance_irr_pct
  ) {
    warnings.push("warn_negative_carry");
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
    loan_structure: structure,
    capital_amort_pct: capitalAmortPct,
    annual_amort_usd: annualAmort,
    balloon_usd: balloon,
    total_interest_usd: totalInterest,
    total_repayment_usd: totalRepayment,
    monthly_installment_usd: monthlyInstallment,
    exit_year: exitYear,
    policy_value_usd: r.policy_value_usd,
    guaranteed_value_usd: r.guaranteed_value_usd,
    non_guaranteed_value_usd: r.non_guaranteed_value_usd,
    insurance_irr_pct: r.insurance_irr_pct,
    total_invested_usd: r.total_invested_usd,
    net_profit_usd: r.net_profit_usd,
    client_irr_pct: r.client_irr_pct,
    client_roi_pct: r.client_roi_pct,
    client_annualized_pct: r.client_annualized_pct,
    client_leveraged_pct: r.client_leveraged_pct,
    break_even_year: breakEven,
    warnings,
  };

  return { summary, exit_analysis: rows };
}

const pctOrNull = (x: number | null) => (x === null ? null : x * 100);
