"""
Illustration assembly: per-exit-year leveraged return analysis for premium
financing on an accumulation plan.

For each possible surrender year the client could exit, we compute:
  * policy value (from the cash value table)
  * the insurance's own (unleveraged) IRR
  * outstanding loan balance & cumulative interest / installments paid
  * net equity  = policy value - outstanding loan
  * net profit  = surrender proceeds - down payment - installments paid
  * client leveraged IRR (money-weighted on the down payment + installments)
  * client simple ROI = net profit / down payment
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List, Optional

from calculations import (
    FinancingInput,
    LoanFigures,
    annualize_monthly,
    compute_loan_figures,
    installments_paid,
    insurance_irr,
    irr,
    outstanding_principal,
)


@dataclass
class ExitYearRow:
    year: int
    policy_value_usd: float
    guaranteed_value_usd: float
    non_guaranteed_value_usd: float
    insurance_irr_pct: Optional[float]
    loan_balance_usd: float
    cumulative_interest_usd: float
    cumulative_installments_usd: float
    net_equity_usd: float          # policy value - loan balance
    surrender_proceeds_usd: float  # policy value - loan balance (cash to client at exit)
    total_invested_usd: float      # down payment + installments paid to date
    net_profit_usd: float          # proceeds - down payment - installments paid
    client_irr_pct: Optional[float]
    client_roi_pct: float          # net profit / total invested (growth on capital)
    client_annualized_pct: Optional[float]  # CAGR of the total return on invested capital
    client_leveraged_pct: Optional[float]   # R(L): annualized multiple on the down payment (equity)


@dataclass
class SummaryMetrics:
    currency: str
    total_premium_usd: float
    premium_discount_pct: float
    net_premium_paid_usd: float
    down_payment_usd: float
    down_payment_pct: float          # derived: down payment / notional premium
    loan_usd: float
    loan_ltv_pct: float
    day1_cash_value_usd: float
    loan_term_years: int
    flat_rate_annual: float
    loan_structure: str
    capital_amort_pct: float
    annual_amort_usd: float
    balloon_usd: float
    total_interest_usd: float
    total_repayment_usd: float
    monthly_installment_usd: float
    # everything below is evaluated at the selected exit year
    exit_year: int
    policy_value_usd: float
    guaranteed_value_usd: float
    non_guaranteed_value_usd: float
    insurance_irr_pct: Optional[float]
    total_invested_usd: float
    net_profit_usd: float
    client_irr_pct: Optional[float]
    client_roi_pct: float
    client_annualized_pct: Optional[float]
    client_leveraged_pct: Optional[float]
    break_even_year: Optional[int]
    warnings: List[str] = field(default_factory=list)


@dataclass
class Illustration:
    loan: LoanFigures
    summary: SummaryMetrics
    exit_analysis: List[ExitYearRow]


def _client_cashflows(inp: FinancingInput, loan: LoanFigures,
                      exit_year: int, surrender_proceeds: float) -> List[float]:
    """Monthly client cash flows up to the exit month (month 0 = down payment)."""
    months = exit_year * 12
    cf = [0.0] * (months + 1)
    cf[0] = -loan.down_payment_usd
    for m in range(1, months + 1):
        if m <= loan.loan_term_months:
            cf[m] -= loan.monthly_installment_usd
    cf[months] += surrender_proceeds
    return cf


def _client_cashflows_annual(loan: LoanFigures, exit_year: int,
                             surrender_proceeds: float) -> List[float]:
    """Annual client cash flows for the balloon structure (year 0 = down payment)."""
    term_years = loan.loan_term_months // 12
    k_eff = min(exit_year, term_years)
    cf = [0.0] * (exit_year + 1)
    cf[0] = -loan.down_payment_usd
    for k in range(1, k_eff + 1):
        cf[k] -= loan.annual_pay[k]
    cf[exit_year] += surrender_proceeds
    return cf


def build_exit_analysis(inp: FinancingInput, loan: LoanFigures) -> List[ExitYearRow]:
    # Year 0 (inception) = the guaranteed day-1 cash value (zero non-guaranteed).
    # Years 1..N come from the illustration cash value table.
    policy_values = [inp.day1_cash_value_usd] + list(inp.cash_value_by_year)
    # Guaranteed portion per year; non-guaranteed = total − guaranteed.
    guaranteed_table = inp.guaranteed_cash_value_by_year or inp.cash_value_by_year
    is_balloon = loan.loan_structure == "balloon"
    term_years = loan.loan_term_months // 12

    rows: List[ExitYearRow] = []
    for year, policy_value in enumerate(policy_values):
        if year == 0:
            guaranteed_value = inp.day1_cash_value_usd
        elif year - 1 < len(guaranteed_table):
            guaranteed_value = guaranteed_table[year - 1]
        else:
            guaranteed_value = policy_value
        non_guaranteed_value = policy_value - guaranteed_value
        months = year * 12
        loan_balance = outstanding_principal(loan, months)
        cum_installments = installments_paid(loan, months)
        if is_balloon:
            cum_interest = loan.cum_int_year[min(year, term_years)]
        else:
            # flat-rate spreads interest evenly across the term
            cum_interest = loan.monthly_interest_usd * min(months, loan.loan_term_months)

        surrender_proceeds = policy_value - loan_balance
        total_invested = loan.down_payment_usd + cum_installments
        net_profit = surrender_proceeds - total_invested

        # Annualized return (CAGR): per-annum rate that compounds the total invested
        # capital into the surrender proceeds. Complements the money-weighted IRR
        # (which weights installment timing); reads lower for staged installments.
        client_annualized = None
        if year >= 1 and total_invested > 0:
            growth_multiple = surrender_proceeds / total_invested
            if growth_multiple > 0:
                client_annualized = (growth_multiple ** (1.0 / year) - 1.0) * 100.0

        # Leveraged return on equity R(L): annualized multiple of the net cash the
        # client walks away with (surrender proceeds − installments serviced) over
        # the initial down payment only — the leverage effect on upfront equity.
        client_leveraged = None
        if year >= 1 and loan.down_payment_usd > 0:
            net_inflow = surrender_proceeds - cum_installments
            if net_inflow > 0:
                client_leveraged = (net_inflow / loan.down_payment_usd) ** (1.0 / year) - 1.0

        if year == 0:
            ins_irr = None
            client_irr = None
        elif is_balloon:
            ins_irr = insurance_irr(loan.net_premium_paid_usd, policy_value, year)
            # annual cash flows -> annual IRR directly (no monthly annualization)
            client_irr = irr(_client_cashflows_annual(loan, year, surrender_proceeds))
        else:
            ins_irr = insurance_irr(loan.net_premium_paid_usd, policy_value, year)
            client_irr = annualize_monthly(irr(_client_cashflows(inp, loan, year, surrender_proceeds)))

        rows.append(
            ExitYearRow(
                year=year,
                policy_value_usd=policy_value,
                guaranteed_value_usd=guaranteed_value,
                non_guaranteed_value_usd=non_guaranteed_value,
                insurance_irr_pct=_pct(ins_irr),
                loan_balance_usd=loan_balance,
                cumulative_interest_usd=cum_interest,
                cumulative_installments_usd=cum_installments,
                net_equity_usd=policy_value - loan_balance,
                surrender_proceeds_usd=surrender_proceeds,
                total_invested_usd=total_invested,
                net_profit_usd=net_profit,
                client_irr_pct=_pct(client_irr),
                # Leveraged ROI = growth on capital = net profit / total cash invested
                # (down payment + all installments paid to date).
                client_roi_pct=(net_profit / total_invested) * 100.0
                if total_invested > 0
                else 0.0,
                client_annualized_pct=client_annualized,
                client_leveraged_pct=_pct(client_leveraged),
            )
        )
    return rows


def _pct(x: Optional[float]) -> Optional[float]:
    return None if x is None else x * 100.0


def build_summary(inp: FinancingInput, loan: LoanFigures,
                  rows: List[ExitYearRow], exit_year: int) -> SummaryMetrics:
    exit_year = max(1, min(exit_year, inp.n_years))
    r = rows[exit_year]  # rows are indexed by policy year (row 0 == year 0)

    # break-even among real policy years (skip the trivial year-0 baseline)
    real_years = [row for row in rows if row.year >= 1]
    break_even = next((row.year for row in real_years if row.net_profit_usd >= 0), None)

    warnings: List[str] = []
    if loan.down_payment_usd <= 0:
        warnings.append(
            "The loan covers the entire discounted premium — no client equity required. "
            "Verify the LTV / day-1 cash value with the lending manager."
        )
    if all(row.net_profit_usd < 0 for row in real_years):
        warnings.append(
            "Client never reaches a positive net profit within the illustrated years."
        )
    if inp.loan_ltv_pct > 0.90:
        warnings.append(
            "Loan LTV exceeds 90% of the day-1 cash value — verify with lending manager."
        )
    if inp.flat_rate_annual == 0:
        warnings.append("Loan flat rate is 0% — interest-free scenario.")
    if r.insurance_irr_pct is not None and r.client_irr_pct is not None \
            and r.client_irr_pct < r.insurance_irr_pct:
        warnings.append(
            "Leverage is dragging returns down — the loan cost exceeds the policy IRR "
            "at this exit year (negative carry)."
        )

    return SummaryMetrics(
        currency="USD",
        total_premium_usd=inp.total_premium_usd,
        premium_discount_pct=inp.premium_discount_pct,
        net_premium_paid_usd=loan.net_premium_paid_usd,
        down_payment_usd=loan.down_payment_usd,
        down_payment_pct=loan.down_payment_pct,
        loan_usd=loan.loan_usd,
        loan_ltv_pct=inp.loan_ltv_pct,
        day1_cash_value_usd=inp.day1_cash_value_usd,
        loan_term_years=inp.loan_term_years,
        flat_rate_annual=inp.flat_rate_annual,
        loan_structure=loan.loan_structure,
        capital_amort_pct=loan.capital_amort_pct,
        annual_amort_usd=loan.annual_amort_usd,
        balloon_usd=loan.balloon_usd,
        total_interest_usd=loan.total_interest_usd,
        total_repayment_usd=loan.total_repayment_usd,
        monthly_installment_usd=loan.monthly_installment_usd,
        exit_year=exit_year,
        policy_value_usd=r.policy_value_usd,
        guaranteed_value_usd=r.guaranteed_value_usd,
        non_guaranteed_value_usd=r.non_guaranteed_value_usd,
        insurance_irr_pct=r.insurance_irr_pct,
        total_invested_usd=r.total_invested_usd,
        net_profit_usd=r.net_profit_usd,
        client_irr_pct=r.client_irr_pct,
        client_roi_pct=r.client_roi_pct,
        client_annualized_pct=r.client_annualized_pct,
        client_leveraged_pct=r.client_leveraged_pct,
        break_even_year=break_even,
        warnings=warnings,
    )


def build_illustration(inp: FinancingInput, exit_year: Optional[int] = None) -> Illustration:
    loan = compute_loan_figures(inp)
    rows = build_exit_analysis(inp, loan)
    if exit_year is None:
        exit_year = inp.n_years
    summary = build_summary(inp, loan, rows, exit_year)
    return Illustration(loan=loan, summary=summary, exit_analysis=rows)
