"use client";
// Shared chart conventions (Recharts). Categorical palette validated for CVD separation;
// several light hues are below 3:1 on white, so charts using them ship legends with values.
import * as React from "react";
import { Bar, BarChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipContentProps } from "recharts";
import { cn, rand, randCompact } from "@/lib/utils";

export const SERIES = ["#2c6cb0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
export const SEQ = ["#dbe7f5", "#a9c6e8", "#6f9fd6", "#2c6cb0", "#1d4e85", "#14284b"];
export const STATUS = { good: "#059669", warn: "#d97706", bad: "#dc2626", neutral: "#94a3b8" };

export const axisProps = {
  tick: { fill: "#64748b", fontSize: 11 },
  tickLine: false,
  axisLine: false,
} as const;

export const gridProps = { stroke: "#eef1f5", vertical: false } as const;

export function ChartTooltip({ active, payload, label, money, suffix }: Partial<TooltipContentProps<number, string>> & { money?: boolean; suffix?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-md border border-border bg-white px-2.5 py-2 text-xs shadow-lg">
      {label !== undefined && <p className="mb-1 font-medium text-slate-800">{String(label)}</p>}
      {payload.map((p, i) => (
        <p key={i} className="flex items-center gap-2 text-slate-600">
          <span className="size-2 rounded-sm" style={{ background: (p.color as string) ?? (p.payload as { fill?: string })?.fill }} />
          <span>{p.name}</span>
          <span className="tabular ml-auto pl-3 font-medium text-slate-900">
            {money ? rand(Number(p.value)) : Number(p.value).toLocaleString("en-US")}
            {suffix}
          </span>
        </p>
      ))}
    </div>
  );
}

export function moneyTick(v: number) {
  return randCompact(v);
}

export function Legend({ items, className }: { items: { label: string; color: string; value?: React.ReactNode }[]; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-600", className)}>
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm" style={{ background: i.color }} />
          {i.label}
          {i.value !== undefined && <span className="tabular font-medium text-slate-900">{i.value}</span>}
        </li>
      ))}
    </ul>
  );
}

/** Donut with an adjacent legend (labels + values) — identity never relies on colour alone. */
export function Donut({ data, height = 180, centerLabel, centerValue, onSelect }: { data: { name: string; value: number }[]; height?: number; centerLabel?: string; centerValue?: React.ReactNode; onSelect?: (name: string) => void }) {
  const total = data.reduce((a, d) => a + d.value, 0);
  return (
    <div className="flex items-center gap-4">
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={data} dataKey="value" nameKey="name" innerRadius="64%" outerRadius="100%" paddingAngle={1.5} stroke="#fff" strokeWidth={2} isAnimationActive={false} onClick={(d) => onSelect?.(String((d as { name?: string }).name))} className={onSelect ? "cursor-pointer" : ""}>
              {data.map((_, i) => (
                <Cell key={i} fill={SERIES[i % SERIES.length]} />
              ))}
            </Pie>
            <Tooltip content={<ChartTooltip />} />
          </PieChart>
        </ResponsiveContainer>
        {centerValue !== undefined && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="tabular text-lg font-semibold text-slate-900">{centerValue}</span>
            {centerLabel && <span className="text-[10px] uppercase tracking-wide text-muted">{centerLabel}</span>}
          </div>
        )}
      </div>
      <ul className="min-w-0 flex-1 space-y-1.5 text-xs">
        {data.map((d, i) => (
          <li key={d.name} className={cn("flex items-center gap-2", onSelect && "cursor-pointer hover:text-slate-900")} onClick={() => onSelect?.(d.name)}>
            <span className="size-2.5 shrink-0 rounded-sm" style={{ background: SERIES[i % SERIES.length] }} />
            <span className="truncate text-slate-600">{d.name}</span>
            <span className="tabular ml-auto font-medium text-slate-900">{d.value}</span>
            <span className="tabular w-9 text-right text-slate-400">{total ? Math.round((d.value / total) * 100) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Horizontal bar list — compact magnitude comparison with labels and values. */
export function HBarList({ data, money, color = SERIES[0], onSelect, max }: { data: { name: string; value: number; sub?: string }[]; money?: boolean; color?: string; onSelect?: (name: string) => void; max?: number }) {
  const m = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <ul className="space-y-2">
      {data.map((d) => (
        <li key={d.name} className={cn("group text-xs", onSelect && "cursor-pointer")} onClick={() => onSelect?.(d.name)}>
          <div className="mb-1 flex items-center justify-between gap-2">
            <span className="truncate text-slate-700 group-hover:text-slate-900">{d.name}</span>
            <span className="tabular shrink-0 font-medium text-slate-900">
              {money ? rand(d.value) : d.value}
              {d.sub && <span className="ml-1 font-normal text-slate-400">{d.sub}</span>}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-100">
            <div className="h-full rounded-full transition-all" style={{ width: `${Math.max(2, (d.value / m) * 100)}%`, background: color }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export function SimpleBars({ data, dataKey, nameKey = "name", height = 200, money, color = SERIES[0], suffix }: { data: Record<string, string | number>[]; dataKey: string; nameKey?: string; height?: number; money?: boolean; color?: string; suffix?: string }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }} barCategoryGap="28%">
        <CartesianGrid {...gridProps} />
        <XAxis dataKey={nameKey} {...axisProps} interval={0} />
        <YAxis {...axisProps} tickFormatter={money ? moneyTick : undefined} width={money ? 56 : 32} allowDecimals={false} />
        <Tooltip cursor={{ fill: "#f1f5f9" }} content={<ChartTooltip money={money} suffix={suffix} />} />
        <Bar dataKey={dataKey} name={dataKey} fill={color} radius={[4, 4, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}
