"use client";

import { useMemo, useState } from "react";
import { buildIllustration } from "../lib/engine";
import { FinancingInput } from "../lib/types";
import { pct, signColor, usd } from "../lib/format";

const TERMS = [5, 10, 15, 20];

function Picker({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm text-slate-600">
      {label}
      <select
        className="rounded-md border border-slate-300 bg-white px-2 py-1"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      >
        {TERMS.map((t) => (
          <option key={t} value={t}>
            {t}y
          </option>
        ))}
      </select>
    </label>
  );
}

function Row({ label, a, b, better }: { label: string; a: string; b: string; better?: "a" | "b" | null }) {
  const cell = (txt: string, side: "a" | "b") =>
    better === side ? (
      <td className="px-3 py-2 font-semibold text-positive">{txt}</td>
    ) : (
      <td className="px-3 py-2 text-slate-700">{txt}</td>
    );
  return (
    <tr className="border-b border-slate-100">
      <td className="px-3 py-2 text-slate-500">{label}</td>
      {cell(a, "a")}
      {cell(b, "b")}
    </tr>
  );
}

export default function ComparisonView({ base }: { base: FinancingInput }) {
  const [termA, setTermA] = useState(10);
  const [termB, setTermB] = useState(15);

  const A = useMemo(() => buildIllustration({ ...base, loan_term_years: termA }).summary, [base, termA]);
  const B = useMemo(() => buildIllustration({ ...base, loan_term_years: termB }).summary, [base, termB]);

  const cmp = (x: number | null, y: number | null): "a" | "b" | null => {
    if (x === null || y === null || x === y) return null;
    return x > y ? "a" : "b";
  };
  const irrBetter = cmp(A.client_irr_pct, B.client_irr_pct);
  const profitBetter = cmp(A.net_profit_usd, B.net_profit_usd);

  return (
    <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="mb-4 flex flex-wrap items-center gap-6">
        <h3 className="font-semibold text-slate-800">Loan-Term Comparison</h3>
        <Picker label="Scenario A" value={termA} onChange={setTermA} />
        <Picker label="Scenario B" value={termB} onChange={setTermB} />
        <span className="text-xs text-slate-400">evaluated at exit Year {A.exit_year}</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-slate-400">
              <th className="px-3 py-2 font-medium">Metric</th>
              <th className="px-3 py-2 font-medium">A · {termA}y loan</th>
              <th className="px-3 py-2 font-medium">B · {termB}y loan</th>
            </tr>
          </thead>
          <tbody>
            <Row label="Loan Amount" a={usd(A.loan_usd)} b={usd(B.loan_usd)} />
            <Row label="Total Interest" a={usd(A.total_interest_usd)} b={usd(B.total_interest_usd)} />
            <Row label="Monthly Installment" a={usd(A.monthly_installment_usd)} b={usd(B.monthly_installment_usd)} />
            <Row label="Policy Value @ Exit" a={usd(A.policy_value_usd)} b={usd(B.policy_value_usd)} />
            <Row label="Net Profit" a={usd(A.net_profit_usd)} b={usd(B.net_profit_usd)} better={profitBetter} />
            <Row label="Client IRR" a={pct(A.client_irr_pct)} b={pct(B.client_irr_pct)} better={irrBetter} />
            <Row label="ROI (growth on capital)" a={pct(A.client_roi_pct)} b={pct(B.client_roi_pct)} />
            <Row
              label="Break-even Year"
              a={A.break_even_year ? `Year ${A.break_even_year}` : "Never"}
              b={B.break_even_year ? `Year ${B.break_even_year}` : "Never"}
            />
          </tbody>
        </table>
      </div>

      <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
        {irrBetter === null ? (
          <span className="text-slate-600">Both terms produce the same client IRR.</span>
        ) : (
          <span className={signColor(1)}>
            ✓ Scenario {irrBetter === "a" ? `A (${termA}y loan)` : `B (${termB}y loan)`} gives the
            higher client IRR:{" "}
            <strong>{pct(Math.max(A.client_irr_pct ?? -99, B.client_irr_pct ?? -99))}</strong>{" "}
            vs {pct(Math.min(A.client_irr_pct ?? -99, B.client_irr_pct ?? -99))}.
          </span>
        )}
      </div>
    </div>
  );
}
