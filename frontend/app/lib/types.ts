export interface FinancingInput {
  total_premium_usd: number; // notional premium (drives the cash value table)
  loan_ltv_pct: number; // 0.90 == max loan is 90% of day-1 cash value
  day1_cash_value_usd: number; // guaranteed day-1 cash value (loan collateral basis)
  loan_term_years: number;
  flat_rate_annual: number; // 0.035 == 3.5%
  premium_discount_pct: number; // 0.05 == 5% discount on the single premium
  cash_value_by_year: number[]; // total policy value at end of each policy year (yr 1..N)
  exit_year?: number | null;
}

export interface ExitYearRow {
  year: number;
  policy_value_usd: number;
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
  total_interest_usd: number;
  total_repayment_usd: number;
  monthly_installment_usd: number;
  exit_year: number;
  policy_value_usd: number;
  insurance_irr_pct: number | null;
  total_invested_usd: number;
  net_profit_usd: number;
  client_irr_pct: number | null;
  client_roi_pct: number;
  break_even_year: number | null;
  warnings: string[];
}

export interface Illustration {
  summary: Summary;
  exit_analysis: ExitYearRow[];
}
