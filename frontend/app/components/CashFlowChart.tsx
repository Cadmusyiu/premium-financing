"use client";

import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ExitYearRow } from "../lib/types";

const fmtCompactUsd = (n: number) =>
  "$" + n.toLocaleString("en-US", { notation: "compact", maximumFractionDigits: 2 });
const fmtPct = (n: number) => `${n.toFixed(1)}%`;

function ChartCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <h3 className="mb-3 font-semibold text-slate-800">{title}</h3>
      <div style={{ width: "100%", height: 260 }}>{children}</div>
    </div>
  );
}

export default function ReturnCharts({
  rows,
  downPayment,
}: {
  rows: ExitYearRow[];
  downPayment: number;
}) {
  const valueData = rows.map((r) => ({
    year: r.year,
    policy: Math.round(r.policy_value_usd),
    cost: Math.round(downPayment + r.cumulative_installments_usd),
  }));

  const irrData = rows.map((r) => ({
    year: r.year,
    client: r.client_irr_pct,
    insurance: r.insurance_irr_pct,
  }));

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
      <ChartCard title="Policy Value vs Total Cash Outlay (USD)">
        <ResponsiveContainer>
          <LineChart data={valueData} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="year" tick={{ fontSize: 11 }} />
            <YAxis tickFormatter={fmtCompactUsd} tick={{ fontSize: 11 }} width={56} />
            <Tooltip formatter={(v: number) => fmtCompactUsd(v)} labelFormatter={(y) => `Year ${y}`} />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <Line type="monotone" dataKey="policy" name="Policy Value" stroke="#0f9d58" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="cost" name="Cumulative Outlay" stroke="#d93025" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>

      <ChartCard title="Client (Leveraged) IRR vs Insurance IRR">
        <ResponsiveContainer>
          <LineChart data={irrData} margin={{ top: 5, right: 10, bottom: 5, left: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="year" tick={{ fontSize: 11 }} />
            <YAxis tickFormatter={fmtPct} tick={{ fontSize: 11 }} width={48} />
            <Tooltip
              formatter={(v: number) => (v === null ? "—" : `${v.toFixed(2)}%`)}
              labelFormatter={(y) => `Exit Year ${y}`}
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            <ReferenceLine y={0} stroke="#94a3b8" />
            <Line type="monotone" dataKey="client" name="Client IRR" stroke="#1b3a68" strokeWidth={2} dot={false} connectNulls />
            <Line type="monotone" dataKey="insurance" name="Insurance IRR" stroke="#f59e0b" strokeWidth={2} strokeDasharray="5 4" dot={false} connectNulls />
          </LineChart>
        </ResponsiveContainer>
      </ChartCard>
    </div>
  );
}
