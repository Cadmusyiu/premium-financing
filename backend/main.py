"""FastAPI entry point for the premium financing illustration tool."""

from __future__ import annotations

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from amortization import build_illustration
from models import CalculateRequest, CalculateResponse

app = FastAPI(title="Premium Financing Illustration API", version="2.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}


@app.post("/calculate", response_model=CalculateResponse)
def calculate(req: CalculateRequest) -> CalculateResponse:
    ill = build_illustration(req.to_engine_input(), exit_year=req.exit_year)
    return CalculateResponse.from_illustration(ill)
