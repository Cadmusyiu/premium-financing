"""Pydantic request/response models + validation."""

from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field, field_validator

from amortization import Illustration
from calculations import LEGEND_POWER_SUPREME_TOTAL, FinancingInput


class CalculateRequest(BaseModel):
    total_premium_usd: float = Field(..., gt=0, description="Notional single premium in USD")
    loan_ltv_pct: float = Field(0.90, gt=0, le=1, description="Max loan as fraction of day-1 cash value")
    day1_cash_value_usd: float = Field(830_000, ge=0, description="Guaranteed day-1 cash value (loan collateral)")
    loan_term_years: int = Field(10, ge=1, le=30)
    flat_rate_annual: float = Field(0.035, ge=0, description="Loan rate (flat, or reducing-balance in balloon mode)")
    premium_discount_pct: float = Field(0.0, ge=0, lt=1, description="Discount on premium, e.g. 0.05")
    loan_structure: str = Field("amortizing", description='"amortizing" | "balloon"')
    capital_amort_pct: float = Field(0.05, ge=0, le=1, description="Balloon mode: yearly principal as fraction of loan")
    cash_value_by_year: List[float] = Field(
        default_factory=lambda: list(LEGEND_POWER_SUPREME_TOTAL),
        description="Policy total cash value at end of each policy year (year 1..N)",
    )
    guaranteed_cash_value_by_year: Optional[List[float]] = Field(
        None, description="Guaranteed portion per year; non-guaranteed = total − guaranteed",
    )
    exit_year: Optional[int] = Field(None, ge=1, description="Surrender year to summarize")

    @field_validator("cash_value_by_year")
    @classmethod
    def _non_empty_non_negative(cls, v: List[float]) -> List[float]:
        if not v:
            raise ValueError("cash_value_by_year must have at least one year")
        if any(x < 0 for x in v):
            raise ValueError("cash_value_by_year values must be non-negative")
        return v

    @field_validator("loan_structure")
    @classmethod
    def _valid_structure(cls, v: str) -> str:
        if v not in ("amortizing", "balloon"):
            raise ValueError('loan_structure must be "amortizing" or "balloon"')
        return v

    def to_engine_input(self) -> FinancingInput:
        return FinancingInput(
            total_premium_usd=self.total_premium_usd,
            loan_ltv_pct=self.loan_ltv_pct,
            day1_cash_value_usd=self.day1_cash_value_usd,
            loan_term_years=self.loan_term_years,
            flat_rate_annual=self.flat_rate_annual,
            premium_discount_pct=self.premium_discount_pct,
            loan_structure=self.loan_structure,
            capital_amort_pct=self.capital_amort_pct,
            cash_value_by_year=self.cash_value_by_year,
            guaranteed_cash_value_by_year=self.guaranteed_cash_value_by_year,
        )


class ExitYearRowOut(BaseModel):
    year: int
    policy_value_usd: float
    guaranteed_value_usd: float
    non_guaranteed_value_usd: float
    insurance_irr_pct: Optional[float]
    loan_balance_usd: float
    cumulative_interest_usd: float
    cumulative_installments_usd: float
    net_equity_usd: float
    surrender_proceeds_usd: float
    total_invested_usd: float
    net_profit_usd: float
    client_irr_pct: Optional[float]
    client_roi_pct: float
    client_annualized_pct: Optional[float]
    client_leveraged_pct: Optional[float]


class SummaryOut(BaseModel):
    currency: str
    total_premium_usd: float
    premium_discount_pct: float
    net_premium_paid_usd: float
    down_payment_usd: float
    down_payment_pct: float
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
    warnings: List[str]


class CalculateResponse(BaseModel):
    summary: SummaryOut
    exit_analysis: List[ExitYearRowOut]

    @classmethod
    def from_illustration(cls, ill: Illustration) -> "CalculateResponse":
        return cls(
            summary=SummaryOut(**ill.summary.__dict__),
            exit_analysis=[ExitYearRowOut(**r.__dict__) for r in ill.exit_analysis],
        )
