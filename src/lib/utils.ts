import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import { format, formatDistanceToNowStrict, isValid, parseISO } from "date-fns";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

let uidCounter = 0;
export function uid(prefix = "id"): string {
  uidCounter = (uidCounter + 1) % 1_000_000;
  return `${prefix}-${Date.now().toString(36)}${uidCounter.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** R 1,250,000 style formatting (South African rand). */
export function rand(value: number | undefined | null, cents = false): string {
  if (value === undefined || value === null || Number.isNaN(value)) return "—";
  const abs = Math.abs(value).toLocaleString("en-US", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
  return `${value < 0 ? "-" : ""}R ${abs}`;
}

/** Compact rand: R 4.85m, R 180k */
export function randCompact(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `R ${(value / 1_000_000).toFixed(2).replace(/\.?0+$/, "")}m`;
  if (Math.abs(value) >= 1_000) return `R ${Math.round(value / 1_000)}k`;
  return `R ${Math.round(value)}`;
}

export function toDate(d: string | Date | undefined): Date | null {
  if (!d) return null;
  const v = typeof d === "string" ? parseISO(d) : d;
  return isValid(v) ? v : null;
}

/** DD MMM YYYY */
export function fmtDate(d: string | Date | undefined): string {
  const v = toDate(d);
  return v ? format(v, "dd MMM yyyy") : "—";
}

export function fmtDateTime(d: string | Date | undefined): string {
  const v = toDate(d);
  return v ? format(v, "dd MMM yyyy, HH:mm") : "—";
}

export function fmtTime(d: string | Date | undefined): string {
  const v = toDate(d);
  return v ? format(v, "HH:mm") : "—";
}

export function fmtRelative(d: string | Date | undefined): string {
  const v = toDate(d);
  if (!v) return "—";
  const diff = Date.now() - v.getTime();
  if (diff >= 0 && diff < 60_000) return "just now";
  return formatDistanceToNowStrict(v, { addSuffix: true });
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function pct(n: number, d: number): number {
  return d === 0 ? 0 : Math.round((n / d) * 100);
}

export function sum<T>(arr: T[], fn: (t: T) => number): number {
  return arr.reduce((acc, t) => acc + (fn(t) || 0), 0);
}

export function groupCount<T>(arr: T[], key: (t: T) => string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of arr) {
    const k = key(t);
    out[k] = (out[k] ?? 0) + 1;
  }
  return out;
}

export function budgetLabel(min?: number, max?: number): string {
  if (!min && !max) return "Not provided";
  if (min && max && min !== max) return `${rand(min)} – ${rand(max)}`;
  return rand(min ?? max);
}

/** Deterministic PRNG (mulberry32) for reproducible demo data. */
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => Math.floor(next() * (max - min + 1)) + min,
    pick: <T,>(arr: readonly T[]): T => arr[Math.floor(next() * arr.length)],
    chance: (p: number) => next() < p,
  };
}

export function downloadCsv(filename: string, rows: (string | number | undefined | null)[][]) {
  const csv = rows
    .map((r) =>
      r
        .map((c) => {
          const s = c === undefined || c === null ? "" : String(c);
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(","),
    )
    .join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
