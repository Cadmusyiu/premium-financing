"""Unit + integration tests for the premium financing engine (USD model)."""

from __future__ import annotations

import pytest

from amortization import build_exit_analysis, build_illustration
from calculations import (
    LEGEND_POWER_SUPREME_TOTAL,
    FinancingInput,
    compute_loan_figures,
    insurance_irr,
    irr,
    outstanding_principal,
)

TOL = 1e-6

SAMPLE = FinancingInput(
    total_premium_usd=1_000_000,
    loan_ltv_pct=0.90,
    day1_cash_value_usd=830_000,
    loan_term_years=10,
    flat_rate_annual=0.035,
    cash_value_by_year=list(LEGEND_POWER_SUPREME_TOTAL),
)


# --------------------------------------------------------------------------- #
# Loan figures — loan = 90% of the 830k day-1 cash value = 747k
# --------------------------------------------------------------------------- #
def test_loan_figures():
    loan = compute_loan_figures(SAMPLE)
    assert loan.net_premium_paid_usd == pytest.approx(1_000_000)  # no discount
    assert loan.loan_usd == pytest.approx(747_000)                # 0.90 × 830,000
    assert loan.down_payment_usd == pytest.approx(253_000)        # 1,000,000 − 747,000
    assert loan.down_payment_pct == pytest.approx(0.253)
    assert loan.total_interest_usd == pytest.approx(261_450)      # 747,000 × 3.5% × 10
    assert loan.total_repayment_usd == pytest.approx(1_008_450)
    assert loan.monthly_installment_usd == pytest.approx(1_008_450 / 120)
    assert loan.monthly_principal_usd == pytest.approx(747_000 / 120)
    assert loan.loan_term_months == 120


def test_outstanding_principal():
    loan = compute_loan_figures(SAMPLE)
    assert outstanding_principal(loan, 0) == pytest.approx(747_000)
    assert outstanding_principal(loan, 12) == pytest.approx(747_000 - (747_000 / 120) * 12)
    assert outstanding_principal(loan, 120) == pytest.approx(0.0, abs=1e-6)
    assert outstanding_principal(loan, 240) == pytest.approx(0.0)  # past term -> 0


# --------------------------------------------------------------------------- #
# Insurance standalone IRR from the cash value table
# --------------------------------------------------------------------------- #
def test_insurance_irr_matches_table():
    # Year 1 is a loss; Year 20 ~ 4.7% p.a. (150.6% cumulative).
    assert insurance_irr(1_000_000, 833_000, 1) == pytest.approx(-0.167, abs=1e-3)
    assert insurance_irr(1_000_000, 2_505_520, 20) == pytest.approx(0.04699, abs=1e-4)


# --------------------------------------------------------------------------- #
# Exit-year analysis (leveraged)
# --------------------------------------------------------------------------- #
def test_year_zero_baseline():
    # Row 0 is inception: value == net premium paid, no return, no installments.
    ill = build_illustration(SAMPLE)
    r0 = ill.exit_analysis[0]
    assert r0.year == 0
    assert r0.policy_value_usd == pytest.approx(830_000)  # day-1 guaranteed cash value
    assert r0.loan_balance_usd == pytest.approx(747_000)
    assert r0.net_equity_usd == pytest.approx(83_000)     # 830,000 − 747,000
    assert r0.cumulative_installments_usd == pytest.approx(0.0)
    # day-1 surrender (830k) is below the down payment paid, so an immediate exit loses
    assert r0.net_profit_usd == pytest.approx(830_000 - 747_000 - 253_000)  # -170,000
    assert r0.insurance_irr_pct is None
    assert r0.client_irr_pct is None


def test_exit_year_20():
    ill = build_illustration(SAMPLE, exit_year=20)
    r = ill.exit_analysis[20]  # rows indexed by policy year (row 0 == year 0)
    assert r.year == 20
    assert r.policy_value_usd == pytest.approx(2_505_520)
    assert r.loan_balance_usd == pytest.approx(0.0, abs=1e-6)
    assert r.cumulative_installments_usd == pytest.approx(1_008_450)
    assert r.surrender_proceeds_usd == pytest.approx(2_505_520)
    # net profit = proceeds - down payment - installments paid
    assert r.total_invested_usd == pytest.approx(253_000 + 1_008_450)          # 1,261,450
    assert r.net_profit_usd == pytest.approx(2_505_520 - 253_000 - 1_008_450)  # 1,244,070
    # leveraged ROI = net profit / total cash invested (growth on capital)
    assert r.client_roi_pct == pytest.approx((1_244_070 / 1_261_450) * 100.0)   # 98.62%
    assert r.client_irr_pct is not None and r.client_irr_pct > 0


def test_exit_before_loan_paid_repays_balance():
    # Exit at year 5: loan (10y) not fully amortized -> balance repaid at surrender.
    loan = compute_loan_figures(SAMPLE)
    rows = build_exit_analysis(SAMPLE, loan)
    r = rows[5]  # year 5 (row index == policy year)
    assert r.year == 5
    expected_balance = outstanding_principal(loan, 60)
    assert r.loan_balance_usd == pytest.approx(expected_balance)
    assert r.surrender_proceeds_usd == pytest.approx(1_171_650 - expected_balance)
    assert r.cumulative_installments_usd == pytest.approx(loan.monthly_installment_usd * 60)


def test_break_even_year_detected():
    ill = build_illustration(SAMPLE)
    be = ill.summary.break_even_year
    assert be is not None and 1 <= be <= 20
    # profit is negative before break-even and non-negative at/after it
    rows = ill.exit_analysis  # indexed by policy year
    assert rows[be].net_profit_usd >= 0
    if be > 1:
        assert rows[be - 1].net_profit_usd < 0


def test_default_summary_uses_last_year():
    ill = build_illustration(SAMPLE)
    assert ill.summary.exit_year == 20
    assert ill.summary.currency == "USD"
    assert ill.summary.policy_value_usd == pytest.approx(2_505_520)


# --------------------------------------------------------------------------- #
# IRR solver sanity
# --------------------------------------------------------------------------- #
def test_irr_solver_basic():
    # -100 now, +110 next period -> 10%
    assert irr([-100, 110]) == pytest.approx(0.10, abs=1e-4)
    # outflows early, larger inflow at the end -> a real root exists
    assert irr([-100, -10, 125]) is not None


def test_irr_none_when_no_sign_change():
    assert irr([-100, -50, -20]) is None  # never any inflow


# --------------------------------------------------------------------------- #
# Edge cases
# --------------------------------------------------------------------------- #
def test_zero_flat_rate():
    inp = FinancingInput(total_premium_usd=1_000_000, flat_rate_annual=0.0,
                         loan_term_years=10)
    ill = build_illustration(inp)
    assert ill.loan.total_interest_usd == pytest.approx(0)
    assert ill.loan.monthly_installment_usd == pytest.approx(747_000 / 120)
    assert any("interest-free" in w.lower() for w in ill.summary.warnings)


def test_custom_cash_value_table_length():
    inp = FinancingInput(total_premium_usd=100_000, loan_term_years=5,
                         day1_cash_value_usd=90_000,
                         cash_value_by_year=[90_000, 105_000, 120_000])
    ill = build_illustration(inp)
    assert len(ill.exit_analysis) == 4  # year 0 + 3 policy years
    assert ill.summary.exit_year == 3  # default = last available year
    assert ill.loan.loan_usd == pytest.approx(81_000)  # 0.90 × 90,000


def test_premium_discount_boosts_returns():
    base = build_illustration(SAMPLE, exit_year=20).summary
    disc = build_illustration(
        FinancingInput(
            total_premium_usd=1_000_000, loan_ltv_pct=0.90, day1_cash_value_usd=830_000,
            loan_term_years=10, flat_rate_annual=0.035, premium_discount_pct=0.05,
            cash_value_by_year=list(LEGEND_POWER_SUPREME_TOTAL),
        ),
        exit_year=20,
    ).summary
    # 5% discount comes entirely out of the down payment; loan stays at 90% × day-1 CV.
    assert disc.net_premium_paid_usd == pytest.approx(950_000)
    assert disc.loan_usd == pytest.approx(747_000)      # 0.90 × 830,000, unchanged
    assert disc.down_payment_usd == pytest.approx(203_000)  # 950,000 − 747,000
    # cheaper cost basis -> higher net profit and higher IRR than no discount
    assert disc.net_profit_usd > base.net_profit_usd
    assert disc.client_irr_pct > base.client_irr_pct
    assert disc.insurance_irr_pct > base.insurance_irr_pct


def test_leveraged_roi_is_growth_on_total_invested():
    ill = build_illustration(SAMPLE, exit_year=20)
    r = ill.exit_analysis[20]
    assert r.client_roi_pct == pytest.approx(
        (r.net_profit_usd / r.total_invested_usd) * 100.0
    )


def test_annualized_return_is_cagr_and_below_irr():
    ill = build_illustration(SAMPLE, exit_year=20)
    r = ill.exit_analysis[20]
    # CAGR that grows total invested into the surrender proceeds
    expected = ((r.surrender_proceeds_usd / r.total_invested_usd) ** (1.0 / 20) - 1.0) * 100.0
    assert r.client_annualized_pct == pytest.approx(expected)
    assert r.client_annualized_pct == pytest.approx(3.49, abs=1e-2)
    # money-weighted IRR sits above the lump-sum CAGR (installments paid gradually)
    assert r.client_irr_pct > r.client_annualized_pct
    # year-0 baseline has no annualized figure
    assert ill.exit_analysis[0].client_annualized_pct is None
    # summary carries the selected exit year's figure
    assert ill.summary.client_annualized_pct == pytest.approx(expected)


def test_leveraged_return_is_annualized_multiple_on_down_payment():
    ill = build_illustration(SAMPLE, exit_year=20)
    r = ill.exit_analysis[20]
    # R(L) = ((surrender proceeds − installments serviced) / down payment)^(1/n) − 1
    net_inflow = r.surrender_proceeds_usd - r.cumulative_installments_usd
    expected = ((net_inflow / 253_000) ** (1.0 / 20) - 1.0) * 100.0
    assert r.client_leveraged_pct == pytest.approx(expected)
    assert r.client_leveraged_pct == pytest.approx(9.30, abs=1e-2)
    # leverage effect: return on the small down payment reads above the CAGR on
    # all capital deployed (denominator is equity only, not total invested).
    assert r.client_leveraged_pct > r.client_annualized_pct
    # year-0 baseline has no leveraged figure
    assert ill.exit_analysis[0].client_leveraged_pct is None
    # summary carries the selected exit year's figure
    assert ill.summary.client_leveraged_pct == pytest.approx(expected)


def test_guaranteed_non_guaranteed_split():
    guaranteed = [g * 0.6 for g in LEGEND_POWER_SUPREME_TOTAL]  # pretend 60% is guaranteed
    inp = FinancingInput(
        total_premium_usd=1_000_000,
        cash_value_by_year=list(LEGEND_POWER_SUPREME_TOTAL),
        guaranteed_cash_value_by_year=guaranteed,
    )
    ill = build_illustration(inp, exit_year=20)
    r = ill.exit_analysis[20]
    assert r.guaranteed_value_usd == pytest.approx(2_505_520 * 0.6)
    assert r.non_guaranteed_value_usd == pytest.approx(2_505_520 * 0.4)
    # guaranteed + non-guaranteed always reconstructs the total policy value
    assert r.guaranteed_value_usd + r.non_guaranteed_value_usd == pytest.approx(r.policy_value_usd)
    # summary carries the exit-year split
    assert ill.summary.guaranteed_value_usd == pytest.approx(2_505_520 * 0.6)


def test_guaranteed_defaults_to_total_zero_non_guaranteed():
    # No guaranteed table supplied -> non-guaranteed reads 0 (placeholder behaviour).
    ill = build_illustration(SAMPLE, exit_year=20)
    r = ill.exit_analysis[20]
    assert r.guaranteed_value_usd == pytest.approx(2_505_520)
    assert r.non_guaranteed_value_usd == pytest.approx(0.0)


def test_high_ltv_warns():
    inp = FinancingInput(total_premium_usd=1_000_000, loan_ltv_pct=0.95,
                         day1_cash_value_usd=830_000)
    ill = build_illustration(inp)
    assert any("LTV" in w for w in ill.summary.warnings)


def test_balloon_schedule_and_totals():
    # loan 747,000, 3.5%, 10y term, 5%/yr amortization on a reducing balance.
    inp = FinancingInput(
        total_premium_usd=1_000_000, loan_ltv_pct=0.90, day1_cash_value_usd=830_000,
        loan_term_years=10, flat_rate_annual=0.035, loan_structure="balloon",
        capital_amort_pct=0.05, cash_value_by_year=list(LEGEND_POWER_SUPREME_TOTAL),
    )
    loan = compute_loan_figures(inp)
    assert loan.loan_usd == pytest.approx(747_000)
    assert loan.annual_amort_usd == pytest.approx(37_350)          # 5% × 747,000
    assert loan.balloon_usd == pytest.approx(410_850)              # 747,000 − 9×37,350
    # reducing-balance interest = rate × Σ opening balances (years 1..10)
    assert loan.total_interest_usd == pytest.approx(202_623.75)
    assert outstanding_principal(loan, 12) == pytest.approx(709_650)   # after year 1
    assert outstanding_principal(loan, 60) == pytest.approx(560_250)   # after year 5
    assert outstanding_principal(loan, 120) == pytest.approx(0.0)      # balloon settled
    assert outstanding_principal(loan, 240) == pytest.approx(0.0)      # past term


def test_balloon_exit_year_before_and_after_term():
    inp = FinancingInput(
        total_premium_usd=1_000_000, loan_structure="balloon", capital_amort_pct=0.05,
    )
    ill = build_illustration(inp, exit_year=20)
    rows = ill.exit_analysis
    # Exit Y5 (loan still running): outstanding netted at surrender, no double-count.
    r5 = rows[5]
    assert r5.loan_balance_usd == pytest.approx(560_250)
    # principal paid from pocket (5×37,350) + netted balance == full loan
    assert 5 * 37_350 + r5.loan_balance_usd == pytest.approx(747_000)
    # Exit Y10 (== term): balloon settled, nothing outstanding.
    r10 = rows[10]
    assert r10.loan_balance_usd == pytest.approx(0.0)
    assert r10.net_profit_usd == pytest.approx(1_494_820 - 253_000 - (202_623.75 + 747_000))
    # Exit Y20 (> term): loan long gone; proceeds are the full policy value.
    r20 = rows[20]
    assert r20.loan_balance_usd == pytest.approx(0.0)
    assert r20.net_profit_usd == pytest.approx(2_505_520 - 253_000 - (202_623.75 + 747_000))
    assert r20.client_irr_pct is not None and r20.client_irr_pct > 0


def test_balloon_cheaper_interest_than_flat():
    base = FinancingInput(total_premium_usd=1_000_000)  # amortizing default
    balloon = FinancingInput(total_premium_usd=1_000_000, loan_structure="balloon",
                             capital_amort_pct=0.05)
    a = build_illustration(base, exit_year=10).summary
    b = build_illustration(balloon, exit_year=10).summary
    # reducing-balance interest is below flat-rate interest on the same loan/term
    assert b.total_interest_usd < a.total_interest_usd
    assert b.monthly_installment_usd == pytest.approx(0.0)
    assert b.balloon_usd == pytest.approx(410_850)


def test_discount_can_zero_out_down_payment():
    # If the loan already covers the whole discounted premium, down payment is 0.
    inp = FinancingInput(total_premium_usd=1_000_000, loan_ltv_pct=0.90,
                         day1_cash_value_usd=1_060_000, premium_discount_pct=0.05)
    # loan = min(0.9 × 1,060,000 = 954,000, net premium 950,000) = 950,000
    ill = build_illustration(inp)
    assert ill.loan.loan_usd == pytest.approx(950_000)
    assert ill.loan.down_payment_usd == pytest.approx(0.0)
    assert any("no client equity" in w for w in ill.summary.warnings)
