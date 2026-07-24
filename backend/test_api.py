"""Integration tests hitting the FastAPI endpoints."""

from __future__ import annotations

from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_health():
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def test_calculate_default_table():
    # No cash_value_by_year -> defaults to Legend Power Supreme.
    payload = {
        "total_premium_usd": 1_000_000,
        "loan_ltv_pct": 0.90,
        "day1_cash_value_usd": 830_000,
        "loan_term_years": 10,
        "flat_rate_annual": 0.035,
        "exit_year": 20,
    }
    r = client.post("/calculate", json=payload)
    assert r.status_code == 200
    data = r.json()
    assert data["summary"]["currency"] == "USD"
    assert len(data["exit_analysis"]) == 21  # year 0 + years 1..20
    assert data["exit_analysis"][0]["year"] == 0
    s = data["summary"]
    assert abs(s["net_premium_paid_usd"] - 1_000_000) < 1e-3
    assert abs(s["loan_usd"] - 747_000) < 1e-3           # 0.90 × 830,000
    assert abs(s["down_payment_usd"] - 253_000) < 1e-3
    assert abs(s["net_profit_usd"] - 1_244_070) < 1e-3
    assert s["client_irr_pct"] is not None


def test_calculate_rejects_bad_ltv():
    r = client.post("/calculate", json={"total_premium_usd": 1000, "loan_ltv_pct": 1.5})
    assert r.status_code == 422


def test_calculate_rejects_empty_table():
    r = client.post(
        "/calculate",
        json={"total_premium_usd": 1000, "cash_value_by_year": []},
    )
    assert r.status_code == 422
