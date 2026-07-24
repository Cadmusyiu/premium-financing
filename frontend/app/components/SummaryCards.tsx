"use client";

import { Summary } from "../lib/types";
import { pct, signColor, usd } from "../lib/format";
import { useLang } from "../lib/i18n";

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

function Mini({ label, value, cls }: { label: string; value: string; cls: string }) {
  return (
    <div>
      <div className="text-[11px] font-medium uppercase tracking-wide text-amber-700/80">{label}</div>
      <div className={`mt-0.5 text-base font-semibold tabular-nums ${cls}`}>{value}</div>
    </div>
  );
}

export default function SummaryCards({
  s,
  worst,
  worstActive,
}: {
  s: Summary;
  worst: Summary | null;
  worstActive: boolean;
}) {
  const { t } = useLang();
  const irrClass =
    s.client_irr_pct === null ? "text-slate-300" : s.client_irr_pct >= 0 ? "text-positive" : "text-negative";

  return (
    <div>
      {s.warnings.length > 0 && (
        <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800">
          {s.warnings.map((w, i) => (
            <div key={i}>⚠ {t(w)}</div>
          ))}
        </div>
      )}

      {/* Worst-case (guaranteed-only) downside strip */}
      <div className="mb-3 rounded-xl border border-amber-300 bg-amber-50 p-3">
        <div className="mb-2 text-xs font-semibold uppercase tracking-wide text-amber-800">
          {t("worst_case_title")}
        </div>
        {worstActive && worst ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Mini label={t("worst_sub_irr")} value={pct(worst.client_irr_pct)} cls={signColor(worst.client_irr_pct)} />
            <Mini label={t("worst_sub_profit")} value={usd(worst.net_profit_usd)} cls={signColor(worst.net_profit_usd)} />
            <Mini label={t("worst_sub_leveraged")} value={pct(worst.client_leveraged_pct)} cls={signColor(worst.client_leveraged_pct)} />
            <Mini
              label={t("worst_sub_breakeven")}
              value={worst.break_even_year ? t("year_n", { n: worst.break_even_year }) : t("never")}
              cls={worst.break_even_year ? "text-positive" : "text-negative"}
            />
          </div>
        ) : (
          <p className="text-xs text-amber-700/80">{t("worst_case_note")}</p>
        )}
      </div>

      {/* Headline row: the client-facing return at the selected exit year */}
      <div className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Card
          label={t("client_irr_exit", { n: s.exit_year })}
          value={pct(s.client_irr_pct)}
          valueClass={irrClass}
          sub={t("annualized_mw")}
          highlight
        />
        <Card
          label={t("leveraged_return")}
          value={pct(s.client_leveraged_pct)}
          valueClass={signColor(s.client_leveraged_pct)}
          sub={t("leveraged_sub")}
        />
        <Card
          label={t("net_profit")}
          value={usd(s.net_profit_usd)}
          valueClass={signColor(s.net_profit_usd)}
          sub={t("roi_invested", {
            roi: pct(s.client_roi_pct),
            ann: pct(s.client_annualized_pct),
            inv: usd(s.total_invested_usd),
          })}
        />
        <Card
          label={t("ins_irr_unlev")}
          value={pct(s.insurance_irr_pct)}
          valueClass={signColor(s.insurance_irr_pct)}
          sub={t("policy_return_nofin")}
        />
        <Card
          label={t("breakeven_year")}
          value={s.break_even_year ? t("year_n", { n: s.break_even_year }) : t("never")}
          valueClass={s.break_even_year ? "text-positive" : "text-negative"}
          sub={t("net_profit_positive")}
        />
      </div>

      {/* Structure row — mirrors: notional − max loan − discount = net premium */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8">
        <Card label={t("notional_premium")} value={usd(s.total_premium_usd)} />
        <Card
          label={t("max_loan")}
          value={usd(s.loan_usd)}
          sub={t("ltv_of_cv", { p: pct(s.loan_ltv_pct * 100), v: usd(s.day1_cash_value_usd) })}
        />
        <Card
          label={t("premium_discount")}
          value={usd(s.total_premium_usd * s.premium_discount_pct)}
          sub={pct(s.premium_discount_pct * 100)}
        />
        <Card
          label={t("net_premium_cash")}
          value={usd(s.down_payment_usd)}
          sub={t("notional_minus")}
        />
        <Card
          label={t("total_interest")}
          value={usd(s.total_interest_usd)}
          sub={s.loan_structure === "balloon" ? t("reducing_bal_sub") : undefined}
        />
        {s.loan_structure === "balloon" ? (
          <>
            <Card
              label={t("annual_amort")}
              value={usd(s.annual_amort_usd)}
              sub={t("amort_sub", { p: pct(s.capital_amort_pct * 100) })}
            />
            <Card
              label={t("balloon_at", { t: s.loan_term_years })}
              value={usd(s.balloon_usd)}
              sub={t("yy_flat_r", { y: s.loan_term_years, r: pct(s.flat_rate_annual * 100) })}
            />
          </>
        ) : (
          <Card
            label={t("monthly_installment")}
            value={usd(s.monthly_installment_usd)}
            sub={t("yy_flat_r", { y: s.loan_term_years, r: pct(s.flat_rate_annual * 100) })}
          />
        )}
        <Card
          label={t("policy_value_exit")}
          value={usd(s.policy_value_usd)}
          sub={t("g_ng", { g: usd(s.guaranteed_value_usd), ng: usd(s.non_guaranteed_value_usd) })}
        />
      </div>
    </div>
  );
}
