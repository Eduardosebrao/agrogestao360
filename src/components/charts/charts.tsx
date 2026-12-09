"use client";
import {
  ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, PieChart, Pie, Cell, Legend, ReferenceLine,
} from "recharts";
import { formatNumber, formatMonth } from "@/lib/format";

export const CHART_COLORS = ["var(--chart-1)", "var(--chart-2)", "var(--chart-3)", "var(--chart-4)", "var(--chart-5)", "var(--chart-6)", "oklch(0.7 0.05 160)", "oklch(0.5 0.1 120)"];

const axis = { fontSize: 12, fill: "var(--muted-foreground)" };
const tooltipStyle = { borderRadius: 8, border: "1px solid var(--border)", fontSize: 13, boxShadow: "0 4px 12px rgb(0 0 0 / 0.08)" };

export function NoChartData({ height = 260, text = "Sem dados suficientes para o gráfico no período." }: { height?: number; text?: string }) {
  return <div className="flex items-center justify-center rounded-lg border border-dashed text-sm text-muted-foreground" style={{ height }}>{text}</div>;
}

/** Evolução de peso médio por mês. */
export function WeightEvolutionChart({ data, height = 280 }: { data: { month: string; avg_weight_kg: number; weighings?: number }[]; height?: number }) {
  if (!data.length) return <NoChartData height={height} />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="month" tickFormatter={formatMonth} tick={axis} tickLine={false} axisLine={false} />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => formatNumber(v)} domain={["auto", "auto"]} />
        <Tooltip contentStyle={tooltipStyle} labelFormatter={(l) => formatMonth(String(l))}
          formatter={(v, n) => [n === "avg_weight_kg" ? `${formatNumber(v, 1, 1)} kg` : formatNumber(v), n === "avg_weight_kg" ? "Peso médio" : "Pesagens"]} />
        <Line isAnimationActive={false} type="monotone" dataKey="avg_weight_kg" stroke="var(--chart-1)" strokeWidth={2.5} dot={{ r: 3 }} activeDot={{ r: 5 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

/** Pesagens individuais de um animal ao longo do tempo. */
export function AnimalWeightChart({ data, height = 260, target }: { data: { date: string; label: string; weight: number }[]; height?: number; target?: number | null }) {
  if (data.length < 1) return <NoChartData height={height} text="Nenhuma pesagem registrada." />;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="label" tick={axis} tickLine={false} axisLine={false} />
        <YAxis tick={axis} tickLine={false} axisLine={false} width={48} domain={["auto", "auto"]} />
        <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${formatNumber(v, 1, 1)} kg`, "Peso"]} />
        {target ? <ReferenceLine y={target} stroke="var(--chart-4)" strokeDasharray="4 4" label={{ value: "Peso alvo", fontSize: 11, fill: "var(--muted-foreground)" }} /> : null}
        <Line isAnimationActive={false} type="monotone" dataKey="weight" stroke="var(--chart-1)" strokeWidth={2.5} dot={{ r: 4 }} />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function SimpleBarChart({
  data, dataKey, nameKey = "name", height = 260, unit = "", color = "var(--chart-1)", horizontal = false, decimals = 0,
}: {
  data: Record<string, unknown>[]; dataKey: string; nameKey?: string; height?: number; unit?: string; color?: string; horizontal?: boolean; decimals?: number;
}) {
  if (!data.length) return <NoChartData height={height} />;
  const fmt = (v: unknown) => `${formatNumber(v, 0, decimals)}${unit}`;
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} layout={horizontal ? "vertical" : "horizontal"} margin={{ top: 10, right: 16, left: horizontal ? 8 : 0, bottom: 0 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={horizontal} horizontal={!horizontal} />
        {horizontal ? (
          <>
            <XAxis type="number" tick={axis} tickLine={false} axisLine={false} tickFormatter={(v) => formatNumber(v)} />
            <YAxis type="category" dataKey={nameKey} tick={axis} tickLine={false} axisLine={false} width={130} />
          </>
        ) : (
          <>
            <XAxis dataKey={nameKey} tick={axis} tickLine={false} axisLine={false} interval={0} />
            <YAxis tick={axis} tickLine={false} axisLine={false} width={48} tickFormatter={(v) => formatNumber(v)} />
          </>
        )}
        <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--muted)" }} formatter={(v) => [fmt(v), ""]} separator="" />
        <Bar isAnimationActive={false} dataKey={dataKey} fill={color} radius={horizontal ? [0, 4, 4, 0] : [4, 4, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function DonutChart({ data, height = 260 }: { data: { name: string; total: number }[]; height?: number }) {
  if (!data.length) return <NoChartData height={height} />;
  const sum = data.reduce((a, b) => a + Number(b.total), 0);
  return (
    <ResponsiveContainer width="100%" height={height}>
      <PieChart>
        <Pie isAnimationActive={false} data={data} dataKey="total" nameKey="name" innerRadius="55%" outerRadius="85%" paddingAngle={2} strokeWidth={0}>
          {data.map((_, i) => <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />)}
        </Pie>
        <Tooltip contentStyle={tooltipStyle} formatter={(v, n) => [`${formatNumber(v)} (${formatNumber((Number(v) / sum) * 100, 0, 1)}%)`, n]} />
        <Legend verticalAlign="bottom" iconType="circle" wrapperStyle={{ fontSize: 12 }} />
      </PieChart>
    </ResponsiveContainer>
  );
}
