export type LoanStructure = "amortizing" | "balloon";

export interface FinancingInput {
  total_premium_usd: number; // notional premium (drives the cash value table)
  loan_ltv_pct: number; // 0.90 == max loan is 90% of day-1 cash value
  day1_cash_value_usd: number; // guaranteed day-1 cash value (loan collateral basis)
  loan_term_years: number;
  flat_rate_annual: number; // 0.035 == 3.5% (flat rate, or reducing-balance rate in balloon mode)
  premium_discount_pct: number; // 0.05 == 5% discount on the single premium
  cash_value_by_year: number[]; // total policy value at end of each policy year (yr 1..N)
  guaranteed_cash_value_by_year?: number[]; // guaranteed portion per year; non-guaranteed = total − guaranteed
  // "amortizing": flat-rate, fully amortizing over the term (equal monthly installments).
  // "balloon": pay capital_amort_pct of the loan each year (reducing-balance interest),
  //            then repay the whole outstanding balance as a lump sum at term end.
  loan_structure?: LoanStructure;
  capital_amort_pct?: number; // 0.05 == repay 5% of the original loan principal per year (balloon mode)
  exit_year?: number | null;
}

export interface ExitYearRow {
  year: number;
  policy_value_usd: number;
  guaranteed_value_usd: number;
  non_guaranteed_value_usd: number;
  insurance_irr_pct: number | null;
  loan_balance_usd: number;
  cumulative_interest_usd: number;
  cumulative_installments_usd: number;
  net_equity_usd: number;
  surrender_proceeds_usd: number;
  total_invested_usd: number;
  net_profit_usd: number;
  client_irr_pct: number | null;
  client_roi_pct: number;
  client_annualized_pct: number | null; // CAGR of the total return on invested capital
  client_leveraged_pct: number | null; // R(L): annualized multiple on the down payment (equity)
}

export interface Summary {
  currency: string;
  total_premium_usd: number;
  premium_discount_pct: number;
  net_premium_paid_usd: number;
  down_payment_usd: number;
  down_payment_pct: number;
  loan_usd: number;
  loan_ltv_pct: number;
  day1_cash_value_usd: number;
  loan_term_years: number;
  flat_rate_annual: number;
  loan_structure: LoanStructure;
  capital_amort_pct: number;
  annual_amort_usd: number; // balloon mode: capital_amort_pct × loan (yearly principal)
  balloon_usd: number; // balloon mode: lump sum repaid at term end
  total_interest_usd: number;
  total_repayment_usd: number;
  monthly_installment_usd: number; // amortizing mode only (0 in balloon mode)
  exit_year: number;
  policy_value_usd: number;
  guaranteed_value_usd: number;
  non_guaranteed_value_usd: number;
  insurance_irr_pct: number | null;
  total_invested_usd: number;
  net_profit_usd: number;
  client_irr_pct: number | null;
  client_roi_pct: number;
  client_annualized_pct: number | null; // CAGR of the total return on invested capital
  client_leveraged_pct: number | null; // R(L): annualized multiple on the down payment (equity)
  break_even_year: number | null;
  warnings: string[];
}

export interface Illustration {
  summary: Summary;
  exit_analysis: ExitYearRow[];
}
