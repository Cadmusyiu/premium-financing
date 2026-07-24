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
    flat_rate_annual: float = Field(0.035, ge=0, description="Loan flat rate, e.g. 0.035")
    premium_discount_pct: float = Field(0.0, ge=0, lt=1, description="Discount on premium, e.g. 0.05")
    cash_value_by_year: List[float] = Field(
        default_factory=lambda: list(LEGEND_POWER_SUPREME_TOTAL),
        description="Policy total cash value at end of each policy year (year 1..N)",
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

    def to_engine_input(self) -> FinancingInput:
        return FinancingInput(
            total_premium_usd=self.total_premium_usd,
            loan_ltv_pct=self.loan_ltv_pct,
            day1_cash_value_usd=self.day1_cash_value_usd,
            loan_term_years=self.loan_term_years,
            flat_rate_annual=self.flat_rate_annual,
            premium_discount_pct=self.premium_discount_pct,
            cash_value_by_year=self.cash_value_by_year,
        )


class ExitYearRowOut(BaseModel):
    year: int
    policy_value_usd: float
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
    total_interest_usd: float
    total_repayment_usd: float
    monthly_installment_usd: float
    exit_year: int
    policy_value_usd: float
    insurance_irr_pct: Optional[float]
    total_invested_usd: float
    net_profit_usd: float
    client_irr_pct: Optional[float]
    client_roi_pct: float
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
