"use client";

import { ExitYearRow } from "../lib/types";
import { pct, signColor, usd } from "../lib/format";

const headers = [
  "Exit Yr",
  "Policy Value",
  "Ins. IRR",
  "Loan Balance",
  "Cum. Interest",
  "Net Equity",
  "Net Profit",
  "Client IRR",
  "ROI",
];

export default function ExitAnalysisTable({
  rows,
  selectedYear,
  onSelect,
}: {
  rows: ExitYearRow[];
  selectedYear: number;
  onSelect: (year: number) => void;
}) {
  return (
    <div className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
        <h3 className="font-semibold text-slate-800">Return by Exit Year</h3>
        <span className="text-xs text-slate-400">click a row to set the exit year</span>
      </div>
      <div className="table-scroll max-h-[460px] overflow-auto">
        <table className="w-full border-collapse text-right text-sm">
          <thead className="sticky top-0 bg-navy-900 text-white">
            <tr>
              {headers.map((h) => (
                <th key={h} className="whitespace-nowrap px-3 py-2 font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const selected = r.year === selectedYear;
              return (
                <tr
                  key={r.year}
                  onClick={() => onSelect(r.year)}
                  className={`cursor-pointer transition ${
                    selected
                      ? "bg-sky-100 ring-1 ring-inset ring-sky-400"
                      : r.net_profit_usd >= 0
                      ? "bg-green-50/60 hover:bg-green-100/60"
                      : "bg-red-50/60 hover:bg-red-100/60"
                  }`}
                >
                  <td className="px-3 py-1.5 text-center font-semibold text-slate-700">
                    {r.year}
                  </td>
                  <td className="px-3 py-1.5 tabular-nums text-slate-600">
                    {usd(r.policy_value_usd)}
                  </td>
                  <td className={`px-3 py-1.5 tabular-nums ${signColor(r.insurance_irr_pct)}`}>
                    {pct(r.insurance_irr_pct)}
                  </td>
                  <td className="px-3 py-1.5 tabular-nums text-slate-600">
                    {usd(r.loan_balance_usd)}
                  </td>
                  <td className="px-3 py-1.5 tabular-nums text-slate-600">
                    {usd(r.cumulative_interest_usd)}
                  </td>
                  <td className="px-3 py-1.5 tabular-nums text-slate-600">
                    {usd(r.net_equity_usd)}
                  </td>
                  <td className={`px-3 py-1.5 tabular-nums font-medium ${signColor(r.net_profit_usd)}`}>
                    {usd(r.net_profit_usd)}
                  </td>
                  <td className={`px-3 py-1.5 tabular-nums font-medium ${signColor(r.client_irr_pct)}`}>
                    {pct(r.client_irr_pct)}
                  </td>
                  <td className={`px-3 py-1.5 tabular-nums ${signColor(r.client_roi_pct)}`}>
                    {pct(r.client_roi_pct)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
