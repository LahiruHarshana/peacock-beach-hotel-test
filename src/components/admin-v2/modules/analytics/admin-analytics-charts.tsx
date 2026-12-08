"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

type SeriesPoint = { label: string; value: number };

export function AnalyticsTimeSeriesChart({
  title,
  data,
  valueLabel = "Count",
  emptyMessage = "No activity recorded in this period.",
}: {
  title: string;
  data: SeriesPoint[];
  valueLabel?: string;
  emptyMessage?: string;
}) {
  if (data.length === 0) {
    return <ChartShell title={title} empty={emptyMessage} />;
  }
  const chartData = data.map((row) => ({ name: row.label, value: row.value }));
  return (
    <ChartShell title={title}>
      <div className="h-64 w-full" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--admin-border)" strokeDasharray="4 4" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
            <Tooltip
              contentStyle={{
                background: "var(--admin-surface)",
                border: "1px solid var(--admin-border)",
                borderRadius: 8,
              }}
            />
            <Legend />
            <Line type="monotone" dataKey="value" name={valueLabel} stroke="var(--admin-accent)" strokeWidth={2} dot={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <AccessibleSeriesTable rows={data} valueLabel={valueLabel} />
    </ChartShell>
  );
}

export function AnalyticsBarChart({
  title,
  data,
  valueLabel = "Count",
  emptyMessage = "No data in this period.",
}: {
  title: string;
  data: SeriesPoint[];
  valueLabel?: string;
  emptyMessage?: string;
}) {
  if (data.length === 0) {
    return <ChartShell title={title} empty={emptyMessage} />;
  }
  const chartData = data.map((row) => ({ name: row.label, value: row.value }));
  return (
    <ChartShell title={title}>
      <div className="h-64 w-full" aria-hidden>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid stroke="var(--admin-border)" strokeDasharray="4 4" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={56} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
            <Tooltip
              contentStyle={{
                background: "var(--admin-surface)",
                border: "1px solid var(--admin-border)",
                borderRadius: 8,
              }}
            />
            <Legend />
            <Bar dataKey="value" name={valueLabel} fill="var(--admin-primary)" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
      <AccessibleSeriesTable rows={data} valueLabel={valueLabel} />
    </ChartShell>
  );
}

function ChartShell({ title, children, empty }: { title: string; children?: React.ReactNode; empty?: string }) {
  return (
    <section className="rounded-lg border border-[var(--admin-border)] p-4">
      <h3 className="mb-3 text-sm font-semibold">{title}</h3>
      {empty ? <p className="text-sm text-[var(--admin-text-secondary)]">{empty}</p> : children}
    </section>
  );
}

function AccessibleSeriesTable({ rows, valueLabel }: { rows: SeriesPoint[]; valueLabel: string }) {
  return (
    <table className="mt-3 w-full text-xs">
      <caption className="text-left text-xs text-[var(--admin-text-secondary)]">Tabular data for {valueLabel}</caption>
      <thead>
        <tr>
          <th scope="col" className="py-1 text-left">
            Period / category
          </th>
          <th scope="col" className="py-1 text-right">
            {valueLabel}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <td className="py-1">{row.label}</td>
            <td className="py-1 text-right">{row.value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}