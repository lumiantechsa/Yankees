"use client";
import * as React from "react";
import Link from "next/link";
import { Globe, Mail, MessageCircle, Phone, PenLine, Users, Search, Inbox, ImageIcon, FileText, Ruler, Sparkles, Bot, Cog } from "lucide-react";
import type { Activity, Attachment, EnquirySource, ID } from "@/lib/types";
import { useApp } from "@/lib/store";
import { cn, fmtDateTime, fmtRelative, initials } from "@/lib/utils";
import { branding } from "@/config/branding";
import { Input } from "@/components/ui/primitives";
import { useAIStatus } from "@/lib/ai/client";

// ── Status badge
const TONES = {
  slate: "bg-slate-100 text-slate-700 ring-slate-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  sky: "bg-sky-50 text-sky-700 ring-sky-200",
  amber: "bg-amber-50 text-amber-800 ring-amber-200",
  orange: "bg-orange-50 text-orange-700 ring-orange-200",
  green: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  red: "bg-red-50 text-red-700 ring-red-200",
  violet: "bg-violet-50 text-violet-700 ring-violet-200",
  teal: "bg-teal-50 text-teal-700 ring-teal-200",
  navy: "bg-brand/8 text-brand ring-brand/20",
} as const;
export type Tone = keyof typeof TONES;

const STATUS_TONE: Record<string, Tone> = {
  // qualification
  "New enquiry": "blue",
  "Awaiting information": "amber",
  "Requires manual review": "orange",
  "Ready for qualification approval": "teal",
  Qualified: "green",
  "Potentially unsuitable": "red",
  // pipeline
  "Under review": "orange",
  "Assigned to project manager": "sky",
  "Site visit scheduled": "violet",
  "Site assessment completed": "violet",
  "Quotation preparation": "navy",
  "Quotation sent": "navy",
  Negotiation: "amber",
  Won: "green",
  Lost: "slate",
  // quotes
  Draft: "slate",
  "Awaiting internal approval": "amber",
  Approved: "teal",
  Sent: "blue",
  Viewed: "violet",
  Accepted: "green",
  Declined: "red",
  Expired: "slate",
  // projects
  Planning: "slate",
  "Awaiting commencement": "sky",
  "In progress": "blue",
  "On hold": "amber",
  "Awaiting inspection": "violet",
  Snagging: "orange",
  Completed: "green",
  // tasks & appointments
  "To do": "slate",
  Blocked: "red",
  Done: "green",
  Scheduled: "blue",
  Tentative: "amber",
  Confirmed: "teal",
  Cancelled: "slate",
  // priorities
  Low: "slate",
  Medium: "sky",
  High: "orange",
  Urgent: "red",
  // misc
  Pending: "amber",
  Rejected: "red",
  Open: "orange",
  Resolved: "teal",
  Paid: "green",
  Outstanding: "amber",
  Overdue: "red",
  Available: "green",
  Limited: "amber",
  Unavailable: "red",
  "On leave": "slate",
  Simulated: "violet",
  "Not connected": "slate",
  Planned: "sky",
  Success: "green",
  Skipped: "slate",
  Failed: "red",
};

export function Badge({ children, tone = "slate", className, dot }: { children: React.ReactNode; tone?: Tone; className?: string; dot?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded px-1.5 py-0.5 text-[11px] font-medium ring-1 ring-inset", TONES[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current opacity-70" />}
      {children}
    </span>
  );
}

export function StatusBadge({ status, className }: { status: string; className?: string }) {
  return (
    <Badge tone={STATUS_TONE[status] ?? "slate"} className={className} dot>
      {status}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: string }) {
  return <Badge tone={STATUS_TONE[priority] ?? "slate"}>{priority}</Badge>;
}

// ── Source icon
const SOURCE_ICON: Record<EnquirySource, React.ElementType> = { Website: Globe, Email: Mail, WhatsApp: MessageCircle, Telephone: Phone, Manual: PenLine, Referral: Users };
export function SourceLabel({ source, className }: { source: EnquirySource; className?: string }) {
  const Icon = SOURCE_ICON[source];
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-slate-600", className)}>
      <Icon className={cn("size-3.5", source === "WhatsApp" ? "text-emerald-600" : "text-slate-400")} />
      {source}
    </span>
  );
}

// ── Avatars
export function Avatar({ name, color, size = "sm", className }: { name: string; color?: string; size?: "xs" | "sm" | "md" | "lg"; className?: string }) {
  const s = { xs: "size-5 text-[9px]", sm: "size-7 text-[11px]", md: "size-9 text-xs", lg: "size-12 text-sm" }[size];
  return (
    <span className={cn("inline-flex shrink-0 select-none items-center justify-center rounded-full font-semibold text-white ring-2 ring-white", s, className)} style={{ background: color ?? "#64748b" }} title={name}>
      {initials(name)}
    </span>
  );
}

export function EmployeeAvatar({ id, size = "sm", withName, className, sub }: { id?: ID; size?: "xs" | "sm" | "md" | "lg"; withName?: boolean; className?: string; sub?: React.ReactNode }) {
  const emp = useApp((s) => s.employees.find((e) => e.id === id));
  if (!emp) return <span className="text-xs text-slate-400">Unassigned</span>;
  if (!withName) return <Avatar name={emp.name} color={emp.avatarColor} size={size} className={className} />;
  return (
    <span className={cn("inline-flex min-w-0 items-center gap-2", className)}>
      <Avatar name={emp.name} color={emp.avatarColor} size={size} />
      <span className="min-w-0">
        <span className="block truncate text-sm text-slate-800">{emp.name}</span>
        {sub && <span className="block truncate text-[11px] text-muted">{sub === true ? emp.title : sub}</span>}
      </span>
    </span>
  );
}

// ── Page header
export function PageHeader({ title, description, actions, className }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-5 flex flex-wrap items-end justify-between gap-3", className)}>
      <div className="min-w-0">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function SectionTitle({ children, action, className }: { children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("mb-2 flex items-center justify-between gap-2", className)}>
      <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{children}</h4>
      {action}
    </div>
  );
}

// ── Empty state
export function EmptyState({ icon: Icon = Inbox, title, description, action, className }: { icon?: React.ElementType; title: string; description?: string; action?: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex flex-col items-center justify-center px-6 py-10 text-center", className)}>
      <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <Icon className="size-5" />
      </div>
      <p className="text-sm font-medium text-slate-800">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-muted">{description}</p>}
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}

// ── Search input
export function SearchInput({ value, onChange, placeholder = "Search…", className }: { value: string; onChange: (v: string) => void; placeholder?: string; className?: string }) {
  return (
    <div className={cn("relative", className)}>
      <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className="pl-8" aria-label={placeholder} />
    </div>
  );
}

// ── Score ring
export function ScoreRing({ score, size = 64, stroke = 6, className, label = true }: { score?: number; size?: number; stroke?: number; className?: string; label?: boolean }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const v = score ?? 0;
  const color = score === undefined ? "#cbd5e1" : v >= 75 ? "#059669" : v >= 50 ? "#d97706" : "#dc2626";
  return (
    <div className={cn("relative inline-flex shrink-0 items-center justify-center", className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} stroke="#eef1f5" strokeWidth={stroke} fill="none" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeDasharray={c} strokeDashoffset={c - (c * v) / 100} strokeLinecap="round" style={{ transition: "stroke-dashoffset 700ms ease" }} />
      </svg>
      {label && (
        <span className="absolute text-center leading-none">
          <span className="tabular block font-semibold text-slate-900" style={{ fontSize: size * 0.28 }} data-testid="score-value">
            {score ?? "—"}
          </span>
        </span>
      )}
    </div>
  );
}

export function ScorePill({ score }: { score?: number }) {
  if (score === undefined) return <span className="text-xs text-slate-400">Not assessed</span>;
  const tone = score >= 75 ? "text-emerald-700 bg-emerald-50 ring-emerald-200" : score >= 50 ? "text-amber-800 bg-amber-50 ring-amber-200" : "text-red-700 bg-red-50 ring-red-200";
  return <span className={cn("tabular inline-flex min-w-9 justify-center rounded px-1.5 py-0.5 text-xs font-semibold ring-1 ring-inset", tone)}>{score}</span>;
}

// ── Activity timeline
export function ActivityTimeline({ items, empty = "No activity recorded yet.", limit }: { items: Activity[]; empty?: string; limit?: number }) {
  const employees = useApp((s) => s.employees);
  const list = limit ? items.slice(0, limit) : items;
  if (!list.length) return <p className="py-4 text-center text-xs text-muted">{empty}</p>;
  return (
    <ol className="relative space-y-3 pl-5 before:absolute before:bottom-1 before:left-[7px] before:top-1 before:w-px before:bg-border">
      {list.map((a) => {
        const emp = employees.find((e) => e.id === a.actorId);
        const actor = a.actorId === "ai" ? "AI assistant" : a.actorId === "system" ? "System" : (emp?.name ?? "—");
        const Icon = a.actorId === "ai" ? Sparkles : a.actorId === "system" ? (a.kind === "automation" ? Cog : Bot) : null;
        return (
          <li key={a.id} className="relative">
            <span className={cn("absolute -left-5 top-0.5 flex size-[15px] items-center justify-center rounded-full ring-4 ring-surface", a.actorId === "ai" ? "bg-accent-brand" : a.kind === "status" ? "bg-emerald-500" : a.kind === "automation" ? "bg-violet-500" : "bg-slate-300")}>
              {Icon && <Icon className="size-2.5 text-white" />}
            </span>
            <p className="text-[13px] leading-snug text-slate-800">{a.text}</p>
            <p className="mt-0.5 text-[11px] text-muted" title={fmtDateTime(a.at)}>
              {actor} · {fmtRelative(a.at)}
            </p>
          </li>
        );
      })}
    </ol>
  );
}

// ── Attachment thumbnails (simulated photographs / documents)
export function AttachmentGrid({ items, className }: { items: Attachment[]; className?: string }) {
  if (!items.length) return <p className="text-xs text-muted">No files received.</p>;
  return (
    <div className={cn("grid grid-cols-3 gap-2 sm:grid-cols-4", className)}>
      {items.map((a) => (
        <div key={a.id} className="group overflow-hidden rounded-md border border-border bg-surface">
          <div className="relative flex aspect-[4/3] items-center justify-center" style={{ background: a.kind === "photo" ? `linear-gradient(135deg, ${a.tint}, #e2e8f0)` : "#f1f5f9" }}>
            {a.kind === "photo" ? <ImageIcon className="size-5 text-white/90" /> : a.kind === "plan" ? <Ruler className="size-5 text-slate-400" /> : <FileText className="size-5 text-slate-400" />}
            {a.kind === "photo" && <span className="absolute bottom-1 left-1 rounded bg-black/30 px-1 text-[9px] text-white">Simulated</span>}
          </div>
          <p className="truncate px-1.5 py-1 text-[11px] text-slate-600" title={a.name}>
            {a.name}
          </p>
        </div>
      ))}
    </div>
  );
}

// ── KPI tile
export function Kpi({ label, value, sub, href, icon: Icon, tone, testId }: { label: string; value: React.ReactNode; sub?: React.ReactNode; href?: string; icon?: React.ElementType; tone?: "warn" | "good" | "bad"; testId?: string }) {
  const inner = (
    <div className={cn("group h-full rounded-lg border border-border bg-surface px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)] transition-colors", href && "hover:border-slate-300 hover:bg-slate-50/50")} data-testid={testId}>
      <div className="flex items-start justify-between gap-2">
        <p className="line-clamp-2 text-xs font-medium leading-snug text-muted" title={label}>{label}</p>
        {Icon && <Icon className="size-4 shrink-0 text-slate-300 group-hover:text-slate-400" />}
      </div>
      <p className={cn("tabular mt-1.5 text-[22px] font-semibold leading-none tracking-tight text-slate-900", tone === "warn" && "text-amber-700", tone === "bad" && "text-red-700", tone === "good" && "text-emerald-700")}>{value}</p>
      {sub && <p className="mt-1.5 truncate text-[11px] text-muted">{sub}</p>}
    </div>
  );
  return href ? (
    <Link href={href} className="block h-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/30 rounded-lg">
      {inner}
    </Link>
  ) : (
    inner
  );
}

// ── Brand marks
export function BrandLogo({ variant = "dark", compact, className }: { variant?: "dark" | "light"; compact?: boolean; className?: string }) {
  const light = variant === "light";
  if (branding.logo.src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={branding.logo.src} alt={branding.company.name} className={cn("h-8 w-auto", className)} />;
  }
  return (
    <div className={cn("flex items-center gap-2.5", className)} aria-label={`${branding.company.name} (temporary brand treatment)`}>
      <span className={cn("flex size-8 shrink-0 items-center justify-center rounded-md text-[13px] font-bold tracking-tight", light ? "bg-white text-brand" : "bg-brand text-white")}>
        {branding.logo.monogram}
      </span>
      {!compact && (
        <span className="leading-none">
          <span className={cn("block text-[13px] font-bold uppercase tracking-[0.14em]", light ? "text-white" : "text-brand")}>{branding.company.name}</span>
          <span className={cn("mt-1 block text-[10px] font-medium uppercase tracking-[0.18em]", light ? "text-white/55" : "text-slate-500")}>{branding.company.appName}</span>
        </span>
      )}
    </div>
  );
}

export function LuminaMark({ className, light }: { className?: string; light?: boolean }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 text-[11px]", light ? "text-white/60" : "text-slate-500", className)}>
      <svg viewBox="0 0 16 16" className="size-3" aria-hidden>
        <path d="M8 1 L10 6 L15 8 L10 10 L8 15 L6 10 L1 8 L6 6 Z" fill={branding.developer.gold} />
      </svg>
      <span>
        Powered by <span className="font-semibold" style={{ color: branding.developer.gold }}>Lumina Tech</span>
      </span>
    </span>
  );
}

export function InfoRow({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-start justify-between gap-4 py-1.5 text-sm", className)}>
      <span className="shrink-0 text-muted">{label}</span>
      <span className="min-w-0 text-right text-slate-800">{value ?? "—"}</span>
    </div>
  );
}

export function DemoTag({ className, children = "Simulated" }: { className?: string; children?: React.ReactNode }) {
  return <span className={cn("inline-flex items-center rounded border border-dashed border-violet-300 bg-violet-50/60 px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-violet-700", className)}>{children}</span>;
}

/**
 * Shows which AI powers a feature: the live OpenAI model when the server has
 * OPENAI_API_KEY configured, or a clear "not configured" warning.
 */
export function AIBadge({ model, className }: { model?: string; className?: string }) {
  const { loading, configured, model: live } = useAIStatus();
  if (loading && !model) return null;
  if (!configured && !model)
    return (
      <span className={cn("inline-flex items-center gap-1 rounded border border-amber-300 bg-amber-50 px-1.5 py-px text-[10px] font-medium uppercase tracking-wide text-amber-800", className)} title="Set OPENAI_API_KEY on the server to enable AI features" data-testid="ai-badge" data-state="off">
        AI not configured
      </span>
    );
  return (
    <span className={cn("inline-flex items-center gap-1 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-px text-[10px] font-medium tracking-wide text-emerald-800", className)} title="Generated by OpenAI on the server" data-testid="ai-badge" data-state="on">
      <Sparkles className="size-2.5" /> OpenAI · {model ?? live}
    </span>
  );
}
