// Rules-based "AI Business Assistant". It answers questions by querying the live store records;
// it is not connected to any language model. Every answer lists the records it used.
import type { DataState } from "@/lib/types";
import { isOverdue, isOpenEnquiry, isBehindSchedule, budgetVariance, projectFinancials, monthlySeries } from "@/lib/engines/metrics";
import { workloadOf } from "@/lib/engines/allocation";
import { quoteTotals } from "@/lib/engines/quotation";
import { fmtDate, rand, randCompact, pct } from "@/lib/utils";

export interface AssistantLink {
  label: string;
  href: string;
  meta?: string;
}
export interface AssistantAnswer {
  text: string;
  links: AssistantLink[];
  basis: string;
  intent: string;
}

export const SUGGESTED_QUESTIONS = [
  "Which enquiries are overdue for follow-up?",
  "What is the value of the open pipeline?",
  "Which projects are behind schedule or over budget?",
  "Which quotations are awaiting approval?",
  "Who has capacity for a new kitchen project?",
  "What site visits are booked this week?",
  "Which enquiries are waiting on customer information?",
  "Where are our enquiries coming from?",
  "How much revenue have we invoiced this month?",
  "Summarise Sarah Mitchell",
];

const has = (q: string, ...words: string[]) => words.some((w) => q.includes(w));

export function answerQuestion(question: string, s: DataState, now = new Date()): AssistantAnswer {
  const q = question.toLowerCase().trim();
  const cust = (id: string) => s.customers.find((c) => c.id === id)?.name ?? "Unknown";
  const emp = (id?: string) => s.employees.find((e) => e.id === id)?.name ?? "Unassigned";
  const open = s.enquiries.filter(isOpenEnquiry);

  // Customer summary: "summarise <name>" or a question containing a customer's full name
  const named = s.customers.find((c) => q.includes(c.name.toLowerCase()));
  if (named) {
    const enq = s.enquiries.filter((e) => e.customerId === named.id);
    const quotes = s.quotations.filter((x) => x.customerId === named.id);
    const projects = s.projects.filter((p) => p.customerId === named.id);
    const latest = enq.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))[0];
    const a = latest?.assessments.at(-1);
    const parts = [
      `${named.name} is a ${named.type.toLowerCase()} customer in ${named.suburb} (customer since ${fmtDate(named.createdAt)}).`,
      latest ? `Latest enquiry ${latest.ref} — ${latest.service} — is at stage “${latest.stage}” with status “${latest.status}”${a ? ` and a qualification score of ${a.score}/100` : ""}.` : "No enquiries on record.",
      latest ? `Next action: ${latest.nextAction}${latest.nextActionDue ? ` (due ${fmtDate(latest.nextActionDue)})` : ""}. Project manager: ${emp(latest.assignedPmId)}.` : "",
      a && a.missing.length ? `Still outstanding: ${a.missing.join(", ")}.` : "",
      quotes.length ? `${quotes.length} quotation(s), latest ${quotes.at(-1)!.ref} (${quotes.at(-1)!.status}, ${rand(quoteTotals(quotes.at(-1)!, s.settings.finance.vatRate).total)}).` : "",
      projects.length ? `${projects.length} project(s): ${projects.map((p) => `${p.ref} (${p.status})`).join(", ")}.` : "",
    ].filter(Boolean);
    return {
      intent: "customer",
      text: parts.join(" "),
      links: [{ label: named.name, href: `/customers/${named.id}`, meta: "Customer profile" }, ...enq.slice(0, 3).map((e) => ({ label: `${e.ref} · ${e.service}`, href: `/enquiries/${e.id}`, meta: e.stage })), ...projects.map((p) => ({ label: `${p.ref} · ${p.name}`, href: `/projects/${p.id}`, meta: p.status }))],
      basis: `${enq.length} enquiries, ${quotes.length} quotations, ${projects.length} projects`,
    };
  }

  if (has(q, "overdue", "follow up", "follow-up", "late")) {
    if (has(q, "project", "task")) {
      const tasks = s.tasks.filter((t) => t.status !== "Done" && new Date(t.dueDate) < now).sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      return {
        intent: "overdue-tasks",
        text: tasks.length ? `There are ${tasks.length} overdue tasks. The oldest is “${tasks[0].title}” (${emp(tasks[0].assigneeId)}, due ${fmtDate(tasks[0].dueDate)}).` : "No tasks are overdue.",
        links: tasks.slice(0, 8).map((t) => ({ label: t.title, href: t.projectId ? `/projects/${t.projectId}?tab=tasks` : "/tasks?view=overdue", meta: `${emp(t.assigneeId)} · due ${fmtDate(t.dueDate)}` })),
        basis: `${s.tasks.length} tasks`,
      };
    }
    const od = open.filter((e) => isOverdue(e, now)).sort((a, b) => (a.nextActionDue ?? "").localeCompare(b.nextActionDue ?? ""));
    const value = od.reduce((a, e) => a + e.estimatedValue, 0);
    return {
      intent: "overdue",
      text: od.length
        ? `${od.length} open enquiries are overdue for their next action, representing ${randCompact(value)} in potential work. ${od.filter((e) => e.status === "Awaiting information").length} are waiting on customer information and need a follow-up message. The most overdue is ${od[0].ref} for ${cust(od[0].customerId)}.`
        : "No enquiries are overdue — all next actions are on schedule.",
      links: od.slice(0, 8).map((e) => ({ label: `${e.ref} · ${cust(e.customerId)}`, href: `/enquiries/${e.id}`, meta: `${e.nextAction} · due ${fmtDate(e.nextActionDue)}` })),
      basis: `${open.length} open enquiries`,
    };
  }

  if (has(q, "behind", "over budget", "at risk", "problem", "attention")) {
    const active = s.projects.filter((p) => p.status !== "Completed");
    const behind = active.filter((p) => isBehindSchedule(p, now));
    const over = active.filter((p) => budgetVariance(p, s.tasks).overBudget);
    const list = Array.from(new Set([...behind, ...over]));
    return {
      intent: "projects-risk",
      text: list.length ? `${behind.length} of ${active.length} active projects are behind schedule and ${over.length} are running over budget. ${list.length} project(s) need attention.` : `All ${active.length} active projects are on schedule and within budget.`,
      links: list.slice(0, 8).map((p) => ({ label: `${p.ref} · ${p.name}`, href: `/projects/${p.id}`, meta: [behind.includes(p) ? "Behind schedule" : "", over.includes(p) ? "Over budget" : ""].filter(Boolean).join(" · ") })),
      basis: `${active.length} active projects`,
    };
  }

  if (has(q, "approval", "approve")) {
    const qs = s.quotations.filter((x) => x.status === "Awaiting internal approval");
    return {
      intent: "approvals",
      text: qs.length ? `${qs.length} quotation(s) are awaiting internal approval, worth ${randCompact(qs.reduce((a, x) => a + quoteTotals(x, s.settings.finance.vatRate).total, 0))} in total (incl. VAT).` : "No quotations are awaiting approval.",
      links: qs.map((x) => ({ label: `${x.ref} · ${cust(x.customerId)}`, href: `/quotations/${x.id}`, meta: rand(quoteTotals(x, s.settings.finance.vatRate).total) })),
      basis: `${s.quotations.length} quotations`,
    };
  }

  if (has(q, "quotation", "quote")) {
    const outstanding = s.quotations.filter((x) => ["Sent", "Viewed"].includes(x.status));
    const decided = s.quotations.filter((x) => ["Accepted", "Declined", "Expired"].includes(x.status));
    const acc = s.quotations.filter((x) => x.status === "Accepted");
    return {
      intent: "quotes",
      text: `${outstanding.length} quotations are with customers awaiting a decision (${randCompact(outstanding.reduce((a, x) => a + quoteTotals(x, s.settings.finance.vatRate).total, 0))}). The acceptance rate is ${pct(acc.length, decided.length)}% across ${decided.length} decided quotations.`,
      links: outstanding.slice(0, 8).map((x) => ({ label: `${x.ref} · ${cust(x.customerId)}`, href: `/quotations/${x.id}`, meta: `${x.status} · sent ${fmtDate(x.sentAt)}` })),
      basis: `${s.quotations.length} quotations`,
    };
  }

  if (has(q, "capacity", "available", "workload", "who can", "busy", "free")) {
    const pms = s.employees.filter((e) => e.appRole === "pm").map((e) => ({ e, w: workloadOf(s, e, now) })).sort((a, b) => a.w.pct - b.w.pct);
    const kitchen = has(q, "kitchen");
    const pool = kitchen ? pms.filter((x) => x.e.skills.some((sk) => /kitchen/i.test(sk))) : pms;
    const best = pool.find((x) => x.e.availability === "Available") ?? pool[0];
    return {
      intent: "capacity",
      text: `${best ? `${best.e.name} has the most capacity${kitchen ? " among kitchen specialists" : ""} at ${best.w.pct}% workload (${best.w.enquiries} enquiries, ${best.w.projects} projects).` : ""} ${pms.filter((x) => x.w.pct > 100).map((x) => x.e.name).join(", ") || "Nobody"} ${pms.filter((x) => x.w.pct > 100).length === 1 ? "is" : "are"} over capacity.`,
      links: pool.map((x) => ({ label: x.e.name, href: `/team?employee=${x.e.id}`, meta: `${x.w.pct}% · ${x.e.availability}` })),
      basis: `${pms.length} project managers`,
    };
  }

  if (has(q, "site visit", "visits", "this week", "schedule")) {
    const week = s.appointments.filter((a) => a.type === "Site visit" && a.status !== "Cancelled" && new Date(a.start) >= now && new Date(a.start).getTime() < now.getTime() + 7 * 864e5).sort((a, b) => a.start.localeCompare(b.start));
    return {
      intent: "visits",
      text: week.length ? `${week.length} site visits are booked in the next 7 days. ${week.filter((a) => a.status === "Tentative").length} are tentative pending qualification.` : "No site visits are booked in the next 7 days.",
      links: week.map((a) => ({ label: a.title, href: `/site-visits/${a.id}`, meta: `${fmtDate(a.start)} · ${emp(a.employeeIds[0])} · ${a.status}` })),
      basis: `${s.appointments.length} appointments`,
    };
  }

  if (has(q, "missing", "waiting on", "awaiting information", "customer information")) {
    const aw = open.filter((e) => e.status === "Awaiting information");
    return {
      intent: "awaiting-info",
      text: `${aw.length} enquiries are waiting on information from the customer. Most commonly missing: ${topMissing(aw)}.`,
      links: aw.slice(0, 8).map((e) => ({ label: `${e.ref} · ${cust(e.customerId)}`, href: `/enquiries/${e.id}`, meta: e.assessments.at(-1)?.missing.slice(0, 2).join(", ") })),
      basis: `${open.length} open enquiries`,
    };
  }

  if (has(q, "source", "coming from", "channel", "marketing")) {
    const recent = s.enquiries.filter((e) => now.getTime() - new Date(e.receivedAt).getTime() < 90 * 864e5);
    const counts = new Map<string, { n: number; won: number }>();
    for (const e of recent) {
      const c = counts.get(e.source) ?? { n: 0, won: 0 };
      c.n++;
      if (e.stage === "Won") c.won++;
      counts.set(e.source, c);
    }
    const ranked = Array.from(counts.entries()).sort((a, b) => b[1].n - a[1].n);
    return {
      intent: "sources",
      text: `Over the last 90 days: ${ranked.map(([k, v]) => `${k} ${v.n} (${pct(v.n, recent.length)}%)`).join(", ")}. ${ranked[0]?.[0]} is the largest channel.`,
      links: ranked.map(([k, v]) => ({ label: k, href: `/enquiries?source=${encodeURIComponent(k)}&view=all`, meta: `${v.n} enquiries · ${v.won} won` })),
      basis: `${recent.length} enquiries (90 days)`,
    };
  }

  if (has(q, "revenue", "invoice", "income", "cash", "month")) {
    const series = monthlySeries(s, now);
    const cur = series.at(-1)!;
    const outstanding = s.projects.flatMap((p) => p.invoices).filter((i) => i.status !== "Paid");
    return {
      intent: "revenue",
      text: `Invoiced this month to date: ${rand(cur.revenue)}. Over the last ${series.length} months: ${randCompact(series.reduce((a, m) => a + m.revenue, 0))}. ${outstanding.length} invoices (${randCompact(outstanding.reduce((a, i) => a + i.amount, 0))}) are unpaid.`,
      links: [{ label: "Financial overview", href: "/finance" }, { label: "Reports and analytics", href: "/reports" }],
      basis: `${s.projects.length} projects and their invoices`,
    };
  }

  if (has(q, "pipeline", "value", "worth", "forecast")) {
    const byStage = new Map<string, number>();
    for (const e of open) byStage.set(e.stage, (byStage.get(e.stage) ?? 0) + e.estimatedValue);
    const total = open.reduce((a, e) => a + e.estimatedValue, 0);
    const active = s.projects.filter((p) => p.status !== "Completed");
    return {
      intent: "pipeline",
      text: `The open pipeline holds ${open.length} opportunities worth ${randCompact(total)}. Largest stage: ${Array.from(byStage.entries()).sort((a, b) => b[1] - a[1])[0]?.[0]}. Confirmed work in active projects: ${randCompact(active.reduce((a, p) => a + projectFinancials(p).value, 0))}.`,
      links: Array.from(byStage.entries()).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, v]) => ({ label: k, href: "/pipeline", meta: randCompact(v) })),
      basis: `${open.length} open enquiries, ${active.length} active projects`,
    };
  }

  if (has(q, "win", "conversion", "convert", "lost")) {
    const won = s.enquiries.filter((e) => e.stage === "Won").length;
    const lost = s.enquiries.filter((e) => e.stage === "Lost");
    const reasons = new Map<string, number>();
    for (const e of lost) reasons.set(e.lostReason ?? "Not specified", (reasons.get(e.lostReason ?? "Not specified") ?? 0) + 1);
    const top = Array.from(reasons.entries()).sort((a, b) => b[1] - a[1])[0];
    return {
      intent: "conversion",
      text: `Win rate is ${pct(won, won + lost.length)}% (${won} won, ${lost.length} lost).${top ? ` The most common lost reason is “${top[0]}” (${top[1]}).` : ""}`,
      links: [{ label: "Lead pipeline", href: "/pipeline" }, { label: "Reports", href: "/reports" }],
      basis: `${s.enquiries.length} enquiries`,
    };
  }

  return {
    intent: "help",
    text: "I can answer questions about enquiries, follow-ups, qualification, site visits, quotations, projects, workload, revenue and individual customers. Try one of the suggested questions.",
    links: [],
    basis: "—",
  };
}

function topMissing(list: DataState["enquiries"]) {
  const m = new Map<string, number>();
  for (const e of list) for (const x of e.assessments.at(-1)?.missing ?? []) m.set(x, (m.get(x) ?? 0) + 1);
  return (
    Array.from(m.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([k]) => k.toLowerCase())
      .join(", ") || "none"
  );
}
