"use client";

import { useEffect, useMemo, useState } from "react";
import InputForm from "./components/InputForm";
import SummaryCards from "./components/SummaryCards";
import ExitAnalysisTable from "./components/AmortizationTable";
import ReturnCharts from "./components/CashFlowChart";
import ComparisonView from "./components/ComparisonView";
import { buildIllustration, LEGEND_POWER_SUPREME_TOTAL } from "./lib/engine";
import { FinancingInput } from "./lib/types";

const DEFAULT_INPUT: FinancingInput = {
  total_premium_usd: 1_000_000,
  loan_ltv_pct: 0.9,
  day1_cash_value_usd: 830_000,
  loan_term_years: 10,
  flat_rate_annual: 0.035,
  premium_discount_pct: 0,
  cash_value_by_year: [...LEGEND_POWER_SUPREME_TOTAL],
  exit_year: 20,
};

function useDebounced<T>(value: T, delay = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(id);
  }, [value, delay]);
  return debounced;
}

export default function Page() {
  const [input, setInput] = useState<FinancingInput>(DEFAULT_INPUT);
  const [tab, setTab] = useState<"single" | "compare">("single");
  const debounced = useDebounced(input, 300);

  const illustration = useMemo(() => buildIllustration(debounced), [debounced]);
  // exit_analysis includes the year-0 baseline row; real policy years exclude it
  const realYears = illustration.exit_analysis.length - 1;

  const onChange = (patch: Partial<FinancingInput>) =>
    setInput((prev) => {
      const next = { ...prev, ...patch };
      // keep exit_year within the (possibly changed) table length
      const len = next.cash_value_by_year.length;
      if ((next.exit_year ?? len) > len) next.exit_year = len;
      return next;
    });

  const setExitYear = (year: number) => setInput((prev) => ({ ...prev, exit_year: year }));

  return (
    <div className="min-h-screen">
      <header className="bg-navy-900 px-6 py-4 shadow-md">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-white">Premium Financing Illustration</h1>
            <p className="text-sm text-slate-300">
              Legend Power Supreme · USD · leveraged accumulation return analysis
            </p>
          </div>
          <div className="flex rounded-lg bg-navy-800 p-1">
            {(["single", "compare"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                className={`rounded-md px-4 py-1.5 text-sm font-medium capitalize transition ${
                  tab === t ? "bg-white text-navy-900" : "text-slate-300 hover:text-white"
                }`}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-6 py-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
          <aside>
            <InputForm value={input} onChange={onChange} />
          </aside>

          <section className="space-y-6">
            {tab === "single" ? (
              <>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-medium text-slate-600">Surrender / exit at end of year</span>
                  <select
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-navy-900"
                    value={illustration.summary.exit_year}
                    onChange={(e) => setExitYear(Number(e.target.value))}
                  >
                    {Array.from({ length: realYears }, (_, i) => i + 1).map((y) => (
                      <option key={y} value={y}>
                        Year {y}
                      </option>
                    ))}
                  </select>
                </div>

                <SummaryCards s={illustration.summary} />
                <ReturnCharts
                  rows={illustration.exit_analysis}
                  downPayment={illustration.summary.down_payment_usd}
                />
                <ExitAnalysisTable
                  rows={illustration.exit_analysis}
                  selectedYear={illustration.summary.exit_year}
                  onSelect={setExitYear}
                />
              </>
            ) : (
              <ComparisonView base={debounced} />
            )}
          </section>
        </div>
      </main>

      <footer className="px-6 py-4 text-center text-xs text-slate-400">
        Flat-rate amortizing loan · surrender value per illustration · figures for illustration
        only, not a lending offer or guaranteed return.
      </footer>
    </div>
  );
}
