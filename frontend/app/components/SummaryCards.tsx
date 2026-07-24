"use client";

import { Summary } from "../lib/types";
import { pct, signColor, usd } from "../lib/format";

function Card({
  label,
  value,
  valueClass = "text-slate-900",
  sub,
  highlight = false,
}: {
  label: string;
  value: string;
  valueClass?: string;
  sub?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`rounded-xl p-4 shadow-sm ring-1 ${
        highlight ? "bg-navy-900 ring-navy-700" : "bg-white ring-slate-200"
      }`}
    >
      <div
        className={`text-xs font-medium uppercase tracking-wide ${
          highlight ? "text-slate-300" : "text-slate-500"
        }`}
      >
        {label}
      </div>
      <div className={`mt-1 text-xl font-semibold ${highlight ? "" : valueClass}`}>
        <span className={highlight ? valueClass : ""}>{value}</span>
      </div>
      {sub && (
        <div className={`mt-0.5 text-xs ${highlight ? "text-slate-400" : "text-slate-400"}`}>
          {sub}
        </div>
      )}
    </div>
  );
}

export default function SummaryCards({ s }: { s: Summary }) {
  const irrClass = s.client_irr_pct === null ? "text-slate-300" : s.client_irr_pct >= 0 ? "text-positive" : "text-negative";

  return (
    <div>
      {s.warnings.length > 0 && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          {s.warnings.map((w, i) => (
            <div key={i}>⚠ {w}</div>
          ))}
        </div>
      )}

      {/* Headline row: the client-facing return at the selected exit year */}
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Card
          label={`Client IRR · exit Y${s.exit_year}`}
          value={pct(s.client_irr_pct)}
          valueClass={irrClass}
          sub="annualized, on down payment"
          highlight
        />
        <Card
          label="Net Profit"
          value={usd(s.net_profit_usd)}
          valueClass={signColor(s.net_profit_usd)}
          sub={`Leveraged ROI ${(s.client_roi_pct / 100).toFixed(1)}× (cash value ÷ down payment)`}
        />
        <Card
          label="Insurance IRR (unleveraged)"
          value={pct(s.insurance_irr_pct)}
          valueClass={signColor(s.insurance_irr_pct)}
          sub="policy return without financing"
        />
        <Card
          label="Break-even Year"
          value={s.break_even_year ? `Year ${s.break_even_year}` : "Never"}
          valueClass={s.break_even_year ? "text-positive" : "text-negative"}
          sub="net profit turns positive"
        />
      </div>

      {/* Structure row */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7">
        <Card
          label="Notional Premium"
          value={usd(s.total_premium_usd)}
          sub={s.premium_discount_pct > 0 ? `less ${pct(s.premium_discount_pct * 100)} discount` : undefined}
        />
        <Card
          label="Net Premium Paid"
          value={usd(s.net_premium_paid_usd)}
          sub="after discount"
        />
        <Card
          label="Down Payment"
          value={usd(s.down_payment_usd)}
          sub={`${pct(s.down_payment_pct * 100)} of notional`}
        />
        <Card
          label="Loan Amount"
          value={usd(s.loan_usd)}
          sub={`${pct(s.loan_ltv_pct * 100)} × ${usd(s.day1_cash_value_usd)} day-1 CV`}
        />
        <Card label="Total Interest" value={usd(s.total_interest_usd)} />
        <Card
          label="Monthly Installment"
          value={usd(s.monthly_installment_usd)}
          sub={`${s.loan_term_years}y · flat ${pct(s.flat_rate_annual * 100)}`}
        />
        <Card label="Policy Value @ Exit" value={usd(s.policy_value_usd)} />
      </div>
    </div>
  );
}
