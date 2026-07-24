"use client";

import { useMemo, useState } from "react";
import { buildIllustration } from "../lib/engine";
import { FinancingInput } from "../lib/types";
import { pct, signColor, usd } from "../lib/format";
import { useLang } from "../lib/i18n";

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
  const { t } = useLang();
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
  const leveragedBetter = cmp(A.client_leveraged_pct, B.client_leveraged_pct);

  return (
    <div className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2">
        <h3 className="font-semibold text-slate-800">{t("cmp_title")}</h3>
        <Picker label={t("scenario_a")} value={termA} onChange={setTermA} />
        <Picker label={t("scenario_b")} value={termB} onChange={setTermB} />
        <span className="text-xs text-slate-400">{t("evaluated_exit", { n: A.exit_year })}</span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 text-slate-400">
              <th className="px-3 py-2 font-medium">{t("th_metric")}</th>
              <th className="px-3 py-2 font-medium">{t("col_a_loan", { t: termA })}</th>
              <th className="px-3 py-2 font-medium">{t("col_b_loan", { t: termB })}</th>
            </tr>
          </thead>
          <tbody>
            <Row label={t("row_loan_amount")} a={usd(A.loan_usd)} b={usd(B.loan_usd)} />
            <Row label={t("total_interest")} a={usd(A.total_interest_usd)} b={usd(B.total_interest_usd)} />
            <Row label={t("monthly_installment")} a={usd(A.monthly_installment_usd)} b={usd(B.monthly_installment_usd)} />
            <Row label={t("policy_value_exit")} a={usd(A.policy_value_usd)} b={usd(B.policy_value_usd)} />
            <Row label={t("net_profit")} a={usd(A.net_profit_usd)} b={usd(B.net_profit_usd)} better={profitBetter} />
            <Row label={t("th_client_irr")} a={pct(A.client_irr_pct)} b={pct(B.client_irr_pct)} better={irrBetter} />
            <Row label={t("row_leveraged")} a={pct(A.client_leveraged_pct)} b={pct(B.client_leveraged_pct)} better={leveragedBetter} />
            <Row label={t("row_roi_growth")} a={pct(A.client_roi_pct)} b={pct(B.client_roi_pct)} />
            <Row
              label={t("breakeven_year")}
              a={A.break_even_year ? t("year_n", { n: A.break_even_year }) : t("never")}
              b={B.break_even_year ? t("year_n", { n: B.break_even_year }) : t("never")}
            />
          </tbody>
        </table>
      </div>

      <div className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
        {irrBetter === null ? (
          <span className="text-slate-600">{t("cmp_same_irr")}</span>
        ) : (
          <span className={signColor(1)}>
            {t("cmp_better", {
              s: irrBetter === "a" ? t("scenario_label_a", { t: termA }) : t("scenario_label_b", { t: termB }),
              hi: pct(Math.max(A.client_irr_pct ?? -99, B.client_irr_pct ?? -99)),
              lo: pct(Math.min(A.client_irr_pct ?? -99, B.client_irr_pct ?? -99)),
            })}
          </span>
        )}
      </div>
    </div>
  );
}
