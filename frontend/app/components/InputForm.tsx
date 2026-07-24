"use client";

import { useEffect, useRef, useState } from "react";
import { LEGEND_POWER_SUPREME_TOTAL, LEGEND_POWER_SUPREME_GUARANTEED } from "../lib/engine";
import { FinancingInput } from "../lib/types";
import { useLang } from "../lib/i18n";

interface Props {
  value: FinancingInput;
  onChange: (patch: Partial<FinancingInput>) => void;
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="mb-4 block">
      <span className="block text-sm font-medium text-slate-200">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-slate-400">{hint}</span>}
    </label>
  );
}

const inputCls =
  "mt-1 w-full rounded-md border border-slate-600 bg-navy-800 px-3 py-2 text-sm text-white " +
  "focus:border-sky-400 focus:outline-none focus:ring-1 focus:ring-sky-400";

/**
 * Text-backed numeric input. Keeps a local string so the field can be fully
 * cleared / selected-and-typed-over (a plain `type=number` bound to a number
 * snaps a "0" back in the instant you delete the last digit). Emits the parsed
 * number upward; re-syncs from the prop only while unfocused.
 */
function NumberField({
  value,
  onValue,
  placeholder,
}: {
  value: number;
  onValue: (n: number) => void;
  placeholder?: string;
}) {
  const [text, setText] = useState(String(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(String(value));
  }, [value]);

  return (
    <input
      type="text"
      inputMode="decimal"
      className={inputCls}
      value={text}
      placeholder={placeholder}
      onFocus={(e) => {
        focused.current = true;
        e.target.select();
      }}
      onBlur={() => {
        focused.current = false;
        setText(String(value));
      }}
      onChange={(e) => {
        const raw = e.target.value;
        // allow empty and partial entries like "" or "12."
        if (raw === "" || /^[0-9]*\.?[0-9]*$/.test(raw)) {
          setText(raw);
          onValue(raw === "" || raw === "." ? 0 : Number(raw));
        }
      }}
    />
  );
}

export default function InputForm({ value, onChange }: Props) {
  const { t } = useLang();
  const isBalloon = (value.loan_structure ?? "amortizing") === "balloon";

  const parseNums = (text: string) =>
    text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => Number(line.replace(/[$,]/g, "")))
      .filter((n) => !Number.isNaN(n) && n >= 0);

  const tableText = value.cash_value_by_year.join("\n");
  const parseTable = (text: string) => {
    const nums = parseNums(text);
    if (nums.length > 0) onChange({ cash_value_by_year: nums });
  };

  const guaranteedList = value.guaranteed_cash_value_by_year ?? value.cash_value_by_year;
  const guaranteedText = guaranteedList.join("\n");
  const parseGuaranteed = (text: string) => {
    const nums = parseNums(text);
    if (nums.length > 0) onChange({ guaranteed_cash_value_by_year: nums });
  };

  return (
    <div className="rounded-xl bg-navy-900 p-5 shadow-lg">
      <h2 className="mb-4 text-lg font-semibold text-white">{t("inputs_title")}</h2>

      <Field label={t("total_premium")}>
        <NumberField
          value={value.total_premium_usd}
          onValue={(n) => onChange({ total_premium_usd: n })}
        />
      </Field>

      <Field label={t("max_ltv")} hint={t("max_ltv_hint")}>
        <NumberField
          value={+(value.loan_ltv_pct * 100).toFixed(4)}
          onValue={(n) => onChange({ loan_ltv_pct: n / 100 })}
        />
      </Field>

      <Field label={t("day1_cv")} hint={t("day1_cv_hint")}>
        <NumberField
          value={value.day1_cash_value_usd}
          onValue={(n) => onChange({ day1_cash_value_usd: n })}
        />
      </Field>

      <Field label={t("loan_term")} hint={t("loan_term_hint")}>
        <select
          className={inputCls}
          value={value.loan_term_years}
          onChange={(e) => onChange({ loan_term_years: Number(e.target.value) })}
        >
          {[5, 10, 15, 20].map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>
      </Field>

      <Field label={t("loan_structure")}>
        <select
          className={inputCls}
          value={value.loan_structure ?? "amortizing"}
          onChange={(e) => onChange({ loan_structure: e.target.value as FinancingInput["loan_structure"] })}
        >
          <option value="amortizing">{t("structure_amortizing")}</option>
          <option value="balloon">{t("structure_balloon")}</option>
        </select>
      </Field>

      {isBalloon && (
        <Field label={t("capital_amort")} hint={t("capital_amort_hint")}>
          <NumberField
            value={+((value.capital_amort_pct ?? 0.05) * 100).toFixed(4)}
            onValue={(n) => onChange({ capital_amort_pct: n / 100 })}
          />
        </Field>
      )}

      <Field label={t("flat_rate")} hint={isBalloon ? t("flat_rate_hint_balloon") : t("flat_rate_hint")}>
        <NumberField
          value={+(value.flat_rate_annual * 100).toFixed(4)}
          onValue={(n) => onChange({ flat_rate_annual: n / 100 })}
        />
      </Field>

      <Field label={t("discount")} hint={t("discount_hint")}>
        <NumberField
          value={+(value.premium_discount_pct * 100).toFixed(4)}
          onValue={(n) => onChange({ premium_discount_pct: n / 100 })}
        />
      </Field>

      <details className="mt-2 rounded-md border border-slate-700 bg-navy-800/50 p-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-200">
          {t("cv_table", { n: value.cash_value_by_year.length })}
        </summary>
        <p className="mt-2 text-xs text-slate-400">{t("cv_table_hint")}</p>
        <textarea
          className={`${inputCls} h-40 font-mono`}
          value={tableText}
          onChange={(e) => parseTable(e.target.value)}
        />
        <button
          type="button"
          className="mt-2 rounded-md bg-navy-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-navy-800"
          onClick={() => onChange({ cash_value_by_year: [...LEGEND_POWER_SUPREME_TOTAL] })}
        >
          {t("reset_table")}
        </button>
      </details>

      <details className="mt-2 rounded-md border border-slate-700 bg-navy-800/50 p-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-200">
          {t("guaranteed_table", { n: guaranteedList.length })}
        </summary>
        <p className="mt-2 text-xs text-slate-400">{t("guaranteed_table_hint")}</p>
        <textarea
          className={`${inputCls} h-40 font-mono`}
          value={guaranteedText}
          onChange={(e) => parseGuaranteed(e.target.value)}
        />
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-md bg-navy-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-navy-800"
            onClick={() => onChange({ guaranteed_cash_value_by_year: [...LEGEND_POWER_SUPREME_GUARANTEED] })}
          >
            {t("reset_guaranteed_legend")}
          </button>
          <button
            type="button"
            className="rounded-md bg-navy-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-navy-800"
            onClick={() => onChange({ guaranteed_cash_value_by_year: [...value.cash_value_by_year] })}
          >
            {t("reset_guaranteed")}
          </button>
        </div>
      </details>
    </div>
  );
}
