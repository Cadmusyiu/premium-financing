"use client";

import { LEGEND_POWER_SUPREME_TOTAL } from "../lib/engine";
import { FinancingInput } from "../lib/types";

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

export default function InputForm({ value, onChange }: Props) {
  const num = (v: string) => (v === "" ? 0 : Number(v));

  const tableText = value.cash_value_by_year.join("\n");
  const parseTable = (text: string) => {
    const nums = text
      .split(/\n+/)
      .map((line) => line.trim())
      .filter((line) => line.length > 0)
      .map((line) => Number(line.replace(/[$,]/g, "")))
      .filter((n) => !Number.isNaN(n) && s_ok(n));
    if (nums.length > 0) onChange({ cash_value_by_year: nums });
  };

  return (
    <div className="rounded-xl bg-navy-900 p-5 shadow-lg">
      <h2 className="mb-4 text-lg font-semibold text-white">Scenario Inputs</h2>

      <Field label="Total Premium (USD)">
        <input
          type="number"
          className={inputCls}
          value={value.total_premium_usd}
          min={0}
          step={10000}
          onChange={(e) => onChange({ total_premium_usd: num(e.target.value) })}
        />
      </Field>

      <Field label="Max Loan LTV (%)" hint="Max loan = this % of the day-1 cash value.">
        <input
          type="number"
          className={inputCls}
          value={+(value.loan_ltv_pct * 100).toFixed(4)}
          min={1}
          max={100}
          step={1}
          onChange={(e) => onChange({ loan_ltv_pct: num(e.target.value) / 100 })}
        />
      </Field>

      <Field label="Day-1 Cash Value (USD)" hint="Loan collateral basis — usually the Year-1 guaranteed value.">
        <input
          type="number"
          className={inputCls}
          value={value.day1_cash_value_usd}
          min={0}
          step={10000}
          onChange={(e) => onChange({ day1_cash_value_usd: num(e.target.value) })}
        />
      </Field>

      <Field label="Loan Term (years)" hint="Amortization term of the bank loan.">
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

      <Field label="Loan Flat Rate (annual %)" hint="Flat rate — interest on full loan amount.">
        <input
          type="number"
          className={inputCls}
          value={+(value.flat_rate_annual * 100).toFixed(4)}
          min={0}
          step={0.1}
          onChange={(e) => onChange({ flat_rate_annual: num(e.target.value) / 100 })}
        />
      </Field>

      <Field label="Premium Discount (%)" hint="Discount on the single premium — you pay less, policy value unchanged.">
        <input
          type="number"
          className={inputCls}
          value={+(value.premium_discount_pct * 100).toFixed(4)}
          min={0}
          max={99}
          step={0.5}
          onChange={(e) => onChange({ premium_discount_pct: num(e.target.value) / 100 })}
        />
      </Field>

      <details className="mt-2 rounded-md border border-slate-700 bg-navy-800/50 p-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-200">
          Policy Cash Value Table ({value.cash_value_by_year.length} yrs)
        </summary>
        <p className="mt-2 text-xs text-slate-400">
          Total surrender value at end of each policy year (year 1 first). One value per line.
        </p>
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
          Reset to Legend Power Supreme
        </button>
      </details>
    </div>
  );
}

// guard used above (kept out of JSX for clarity)
function s_ok(n: number): boolean {
  return n >= 0;
}
