"""
Core financial engine for premium financing on an ACCUMULATION income plan
(e.g. Legend Power Supreme).

Model (all figures in USD):
  * Single premium P is paid to the insurer: down payment (client equity) +
    bank loan finance the premium.
  * The loan is FLAT-RATE AMORTIZING (monthly principal + interest). The plan
    itself pays no monthly income, so the client services the installment from
    their own pocket.
  * The policy's cash / surrender value grows year by year (the cash value
    table). If the client surrenders at the end of policy year n, they receive
    that year's total cash value, repay any outstanding loan principal, and keep
    the rest.
  * Returns are shown per possible exit year: the insurance's own IRR
    (unleveraged) and the client's leveraged IRR / ROI on the down payment.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import List, Optional


# --------------------------------------------------------------------------- #
# Default cash value table — Legend Power Supreme, single premium USD 1,000,000
# "total" = guaranteed + non-guaranteed surrender/maturity value at year end.
# --------------------------------------------------------------------------- #
LEGEND_POWER_SUPREME_TOTAL = [
    833_000, 1_001_010, 1_039_030, 1_083_240, 1_171_650,
    1_225_270, 1_281_090, 1_339_120, 1_400_360, 1_494_820,
    1_569_500, 1_648_400, 1_730_850, 1_817_360, 1_907_940,
    2_009_570, 2_120_250, 2_238_970, 2_367_730, 2_505_520,
]
LEGEND_POWER_SUPREME_PREMIUM = 1_000_000
# Guaranteed day-1 cash value — the bank's loan collateral basis (Year 1 guaranteed,
# which is below the Year 1 total of 833,000 because non-guaranteed is excluded).
LEGEND_POWER_SUPREME_DAY1_CV = 830_000


@dataclass
class FinancingInput:
    total_premium_usd: float                # notional premium (drives the cash value table)
    loan_ltv_pct: float = 0.90              # max loan as % of the day-1 cash value
    day1_cash_value_usd: float = 830_000    # guaranteed day-1 cash value (loan collateral basis)
    loan_term_years: int = 10               # amortization term of the loan
    flat_rate_annual: float = 0.035         # loan flat rate, e.g. 0.035 == 3.5% p.a.
    premium_discount_pct: float = 0.0       # discount on the single premium, e.g. 0.05 == 5%
    # Policy total cash value at end of each policy year (index 0 == year 1).
    # Year 0 (inception) is synthesized by the engine as the net premium paid.
    cash_value_by_year: List[float] = field(
        default_factory=lambda: list(LEGEND_POWER_SUPREME_TOTAL)
    )

    @property
    def loan_term_months(self) -> int:
        return int(round(self.loan_term_years * 12))

    @property
    def n_years(self) -> int:
        return len(self.cash_value_by_year)


# --------------------------------------------------------------------------- #
# Loan-level derived figures (flat rate amortizing, USD)
# --------------------------------------------------------------------------- #
@dataclass
class LoanFigures:
    net_premium_paid_usd: float             # premium actually paid after discount
    down_payment_usd: float
    down_payment_pct: float                 # derived: down payment / notional premium
    loan_usd: float
    total_interest_usd: float
    total_repayment_usd: float
    monthly_installment_usd: float
    monthly_principal_usd: float
    monthly_interest_usd: float
    loan_term_months: int


def compute_loan_figures(inp: FinancingInput) -> LoanFigures:
    # The bank lends up to LTV% of the DAY-1 cash value (the collateral), not a
    # fixed % of the premium. The premium discount reduces only the client's cash,
    # so the down payment is whatever the loan doesn't cover:
    #   loan             = min(LTV × day1 cash value, net premium paid)
    #   net premium paid = notional × (1 − discount)
    #   down payment     = net premium paid − loan
    net_premium_paid_usd = inp.total_premium_usd * (1.0 - inp.premium_discount_pct)
    loan_usd = min(inp.loan_ltv_pct * inp.day1_cash_value_usd, net_premium_paid_usd)
    down_payment_usd = net_premium_paid_usd - loan_usd
    down_payment_pct = down_payment_usd / inp.total_premium_usd if inp.total_premium_usd else 0.0

    total_interest_usd = loan_usd * inp.flat_rate_annual * inp.loan_term_years
    total_repayment_usd = loan_usd + total_interest_usd

    months = inp.loan_term_months
    return LoanFigures(
        net_premium_paid_usd=net_premium_paid_usd,
        down_payment_usd=down_payment_usd,
        down_payment_pct=down_payment_pct,
        loan_usd=loan_usd,
        total_interest_usd=total_interest_usd,
        total_repayment_usd=total_repayment_usd,
        monthly_installment_usd=total_repayment_usd / months,
        monthly_principal_usd=loan_usd / months,
        monthly_interest_usd=total_interest_usd / months,
        loan_term_months=months,
    )


def outstanding_principal(loan: LoanFigures, month: int) -> float:
    """Remaining loan principal after `month` monthly payments (>= 0)."""
    paid_months = min(month, loan.loan_term_months)
    bal = loan.loan_usd - loan.monthly_principal_usd * paid_months
    return max(bal, 0.0)


def installments_paid(loan: LoanFigures, month: int) -> float:
    """Total installment cash paid out by `month` (loan stops at term end)."""
    return loan.monthly_installment_usd * min(month, loan.loan_term_months)


# --------------------------------------------------------------------------- #
# IRR helpers
# --------------------------------------------------------------------------- #
def npv(cashflows: List[float], rate: float) -> float:
    return sum(cf / ((1.0 + rate) ** i) for i, cf in enumerate(cashflows))


def irr(cashflows: List[float], guess_high: float = 1.0) -> Optional[float]:
    """
    Per-period IRR via bisection. Returns None if no sign change (pure loss /
    pure gain with no root). Cash flow shape here is well-behaved (outflows
    early, one big inflow at exit) so the root is unique.
    """
    # Lower bound kept above -1 with margin so (1+rate)**months can't underflow
    # to 0 (which would divide-by-zero) even for a 30-year (360-month) horizon.
    low, high = -0.8, guess_high
    f_low = npv(cashflows, low)
    f_high = npv(cashflows, high)

    it = 0
    while f_low * f_high > 0 and high < 100.0 and it < 80:
        high *= 2.0
        f_high = npv(cashflows, high)
        it += 1
    if f_low * f_high > 0:
        return None

    for _ in range(200):
        mid = (low + high) / 2.0
        f_mid = npv(cashflows, mid)
        if abs(f_mid) < 1e-7:
            return mid
        if f_low * f_mid < 0:
            high, f_high = mid, f_mid
        else:
            low, f_low = mid, f_mid
    return (low + high) / 2.0


def annualize_monthly(monthly_rate: Optional[float]) -> Optional[float]:
    if monthly_rate is None:
        return None
    return (1.0 + monthly_rate) ** 12 - 1.0


def insurance_irr(premium: float, cash_value: float, year: int) -> Optional[float]:
    """Standalone annual IRR of the policy if surrendered at end of `year`."""
    if premium <= 0 or year <= 0:
        return None
    ratio = cash_value / premium
    if ratio <= 0:
        return None
    return ratio ** (1.0 / year) - 1.0
