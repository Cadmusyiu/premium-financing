"use client";

import { useEffect, useMemo, useState } from "react";
import InputForm from "./components/InputForm";
import SummaryCards from "./components/SummaryCards";
import ExitAnalysisTable from "./components/AmortizationTable";
import ReturnCharts from "./components/CashFlowChart";
import ComparisonView from "./components/ComparisonView";
import { buildIllustration, LEGEND_POWER_SUPREME_TOTAL, LEGEND_POWER_SUPREME_GUARANTEED } from "./lib/engine";
import { FinancingInput } from "./lib/types";
import { LangProvider, useLang, Lang } from "./lib/i18n";

const DEFAULT_INPUT: FinancingInput = {
  total_premium_usd: 1_000_000,
  loan_ltv_pct: 0.9,
  day1_cash_value_usd: 830_000,
  loan_term_years: 10,
  flat_rate_annual: 0.035,
  premium_discount_pct: 0,
  loan_structure: "amortizing",
  capital_amort_pct: 0.05,
  cash_value_by_year: [...LEGEND_POWER_SUPREME_TOTAL],
  // Real Legend Power Supreme guaranteed figures (illustration 24 Nov 2025).
  guaranteed_cash_value_by_year: [...LEGEND_POWER_SUPREME_GUARANTEED],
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

function LangToggle() {
  const { lang, setLang, t } = useLang();
  const langs: Lang[] = ["en", "zh"];
  return (
    <div className="flex rounded-lg bg-navy-800 p-1">
      {langs.map((l) => (
        <button
          key={l}
          onClick={() => setLang(l)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition ${
            lang === l ? "bg-white text-navy-900" : "text-slate-300 hover:text-white"
          }`}
        >
          {l === "en" ? t("lang_en") : t("lang_zh")}
        </button>
      ))}
    </div>
  );
}

function Dashboard() {
  const { t } = useLang();
  const [input, setInput] = useState<FinancingInput>(DEFAULT_INPUT);
  const [tab, setTab] = useState<"single" | "compare">("single");
  const debounced = useDebounced(input, 300);

  const illustration = useMemo(() => buildIllustration(debounced), [debounced]);
  // exit_analysis includes the year-0 baseline row; real policy years exclude it
  const realYears = illustration.exit_analysis.length - 1;

  // Worst case = rerun the whole illustration on guaranteed cash values only.
  // Only meaningful when a distinct guaranteed table (same length) is supplied.
  const worst = useMemo(() => {
    const g = debounced.guaranteed_cash_value_by_year;
    const total = debounced.cash_value_by_year;
    if (!g || g.length !== total.length) return null;
    if (!g.some((v, i) => v !== total[i])) return null;
    return buildIllustration({ ...debounced, cash_value_by_year: g }).summary;
  }, [debounced]);
  const worstActive = worst !== null;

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
      <header className="bg-navy-900 px-4 py-4 shadow-md sm:px-6">
        <div className="mx-auto flex max-w-[1500px] flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-lg font-bold text-white sm:text-xl">{t("app_title")}</h1>
            <p className="text-xs text-slate-300 sm:text-sm">{t("app_subtitle")}</p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-navy-800 p-1">
              {(["single", "compare"] as const).map((tb) => (
                <button
                  key={tb}
                  onClick={() => setTab(tb)}
                  className={`rounded-md px-4 py-1.5 text-sm font-medium transition ${
                    tab === tb ? "bg-white text-navy-900" : "text-slate-300 hover:text-white"
                  }`}
                >
                  {tb === "single" ? t("tab_single") : t("tab_compare")}
                </button>
              ))}
            </div>
            <LangToggle />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[320px_1fr]">
          <aside>
            <InputForm value={input} onChange={onChange} />
          </aside>

          <section className="space-y-6">
            {tab === "single" ? (
              <>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-sm font-medium text-slate-600">{t("exit_at")}</span>
                  <select
                    className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold text-navy-900"
                    value={illustration.summary.exit_year}
                    onChange={(e) => setExitYear(Number(e.target.value))}
                  >
                    {Array.from({ length: realYears }, (_, i) => i + 1).map((y) => (
                      <option key={y} value={y}>
                        {t("year_n", { n: y })}
                      </option>
                    ))}
                  </select>
                </div>

                <SummaryCards s={illustration.summary} worst={worst} worstActive={worstActive} />
                <ReturnCharts rows={illustration.exit_analysis} />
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

      <footer className="px-4 py-4 text-center sm:px-6">
        <p className="text-xs text-slate-400">{t("footer")}</p>
        <div className="mt-2 text-xs">
          <span className="text-slate-400">{t("footer_powered")} </span>
          <span className="font-bold tracking-[0.2em] text-navy-700">CADAI</span>
        </div>
      </footer>
    </div>
  );
}

export default function Page() {
  return (
    <LangProvider>
      <Dashboard />
    </LangProvider>
  );
}
