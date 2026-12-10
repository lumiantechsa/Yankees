// Reporting & financial calculations — all derived from the live store records.
import type { DataState, Enquiry, Project, Quotation, Task } from "@/lib/types";
import { quoteTotals } from "@/lib/engines/quotation";
import { sum } from "@/lib/utils";

const DAY = 864e5;

export function projectProgress(p: Project, tasks: Task[]): number {
  const pt = tasks.filter((t) => t.projectId === p.id);
  const total = p.milestones.length + pt.length;
  if (p.status === "Completed") return 100;
  if (total === 0) return 0;
  // milestones carry double weight relative to individual tasks
  const done = p.milestones.filter((m) => m.done).length * 2 + pt.filter((t) => t.status === "Done").length;
  return Math.round((done / (p.milestones.length * 2 + pt.length)) * 100);
}

export function projectFinancials(p: Project) {
  const approvedCO = sum(p.changeOrders.filter((c) => c.status === "Approved"), (c) => c.amount);
  const value = p.contractValue + approvedCO;
  const estCost = p.estMaterials + p.estLabour;
  const paid = sum(p.expenses.filter((e) => e.status === "Paid"), (e) => e.amount);
  const committed = sum(p.expenses.filter((e) => e.status === "Committed"), (e) => e.amount);
  const actual = paid + committed;
  const remaining = estCost - actual;
  const estProfit = value - estCost;
  const invoiced = sum(p.invoices, (i) => i.amount);
  const outstanding = sum(p.invoices.filter((i) => i.status !== "Paid"), (i) => i.amount);
  return { approvedCO, value, estCost, paid, committed, actual, remaining, estProfit, marginPct: value ? (estProfit / value) * 100 : 0, invoiced, outstanding };
}

/** Variance of actual spend vs. budget expected at the current progress. Positive = overspend. */
export function budgetVariance(p: Project, tasks: Task[]) {
  const f = projectFinancials(p);
  const progress = projectProgress(p, tasks) / 100;
  const expected = f.estCost * progress;
  const variance = f.actual - expected;
  return { expected, variance, variancePct: expected ? (variance / expected) * 100 : 0, overBudget: f.actual > f.estCost || (expected > 0 && variance / expected > 0.08) };
}

export function isBehindSchedule(p: Project, now = new Date()) {
  if (p.status === "Completed") return false;
  if (new Date(p.endDate) < now) return true;
  return p.milestones.some((m) => !m.done && new Date(m.due).getTime() < now.getTime() - 3 * DAY);
}

export const isOpenEnquiry = (e: Enquiry) => !e.archived && e.stage !== "Won" && e.stage !== "Lost";
export const isOverdue = (e: Enquiry, now = new Date()) => isOpenEnquiry(e) && Boolean(e.nextActionDue) && new Date(e.nextActionDue!) < now;

export function quoteNet(q: Quotation, vatRate: number) {
  return quoteTotals(q, vatRate).net;
}

export function dashboardMetrics(s: DataState, now = new Date()) {
  const vat = s.settings.finance.vatRate;
  const live = s.enquiries.filter((e) => !e.archived);
  const last30 = live.filter((e) => now.getTime() - new Date(e.receivedAt).getTime() < 30 * DAY);
  const qualifiedStages = ["Qualified", "Assigned to project manager", "Site visit scheduled", "Site assessment completed", "Quotation preparation", "Quotation sent", "Negotiation", "Won"];
  const qualified = last30.filter((e) => e.status === "Qualified" || qualifiedStages.includes(e.stage));
  const awaitingReview = live.filter((e) => e.stage === "New enquiry" || (e.stage === "Under review" && e.status !== "Qualified"));
  const awaitingInfo = live.filter((e) => e.status === "Awaiting information" && isOpenEnquiry(e));
  const upcomingVisits = s.appointments.filter((a) => a.type === "Site visit" && ["Scheduled", "Confirmed", "Tentative"].includes(a.status) && new Date(a.start) >= now);
  const quotesAwaitingApproval = s.quotations.filter((q) => q.status === "Awaiting internal approval" || q.status === "Draft");
  const quotesAwaitingCustomer = s.quotations.filter((q) => ["Sent", "Viewed", "Approved"].includes(q.status));
  const activeProjects = s.projects.filter((p) => p.status !== "Completed");
  const openPipeline = live.filter(isOpenEnquiry);
  const pipelineValue = sum(openPipeline, (e) => e.estimatedValue);
  const confirmedValue = sum(activeProjects, (p) => projectFinancials(p).value) + sum(s.enquiries.filter((e) => e.stage === "Won" && !e.projectId), (e) => e.estimatedValue);
  const responded = last30.filter((e) => e.firstResponseAt);
  const avgResponseHrs = responded.length ? sum(responded, (e) => (new Date(e.firstResponseAt!).getTime() - new Date(e.receivedAt).getTime()) / 36e5) / responded.length : 0;
  const assessed = last30.filter((e) => e.assessments.length);
  const avgQualMins = assessed.length ? sum(assessed, (e) => (new Date(e.assessments[0].at).getTime() - new Date(e.receivedAt).getTime()) / 6e4) / assessed.length : 0;
  const accepted = s.quotations.filter((q) => q.status === "Accepted");
  const decided = s.quotations.filter((q) => ["Accepted", "Declined", "Expired"].includes(q.status));
  return {
    vat,
    totalEnquiries: last30.length,
    qualified: qualified.length,
    awaitingReview: awaitingReview.length,
    awaitingInfo: awaitingInfo.length,
    upcomingVisits: upcomingVisits.length,
    quotesAwaitingApproval: quotesAwaitingApproval.length,
    quotesAwaitingCustomer: quotesAwaitingCustomer.length,
    activeProjects: activeProjects.length,
    pipelineValue,
    confirmedValue,
    avgResponseHrs,
    avgQualMins,
    acceptanceRate: decided.length ? (accepted.length / decided.length) * 100 : 0,
  };
}

export function monthKey(d: string | Date) {
  const x = new Date(d);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`;
}

/** Monthly series combining historical baseline with live records for recent months. */
export function monthlySeries(s: DataState, now = new Date()) {
  const months: { key: string; label: string; enquiries: number; qualified: number; won: number; revenue: number; quotes: number; accepted: number }[] = [];
  for (const h of s.history) {
    const d = new Date(h.month);
    months.push({ key: monthKey(d), label: d.toLocaleString("en-ZA", { month: "short" }), enquiries: h.enquiries, qualified: h.qualified, won: h.won, revenue: h.revenue, quotes: h.quotes, accepted: h.accepted });
  }
  const cur = new Date(now.getFullYear(), now.getMonth(), 1);
  months.push({ key: monthKey(cur), label: cur.toLocaleString("en-ZA", { month: "short" }), enquiries: 0, qualified: 0, won: 0, revenue: 0, quotes: 0, accepted: 0 });
  const byKey = new Map(months.map((m) => [m.key, m]));
  // live records override the most recent months (live data only covers ~3 months)
  // Historical months use the baseline; the current month (to date) is calculated from live records.
  const liveMonths = months.filter((m) => m.key === monthKey(cur));
  for (const m of liveMonths) m.label = `${m.label} (MTD)`;
  for (const m of liveMonths) Object.assign(m, { enquiries: 0, qualified: 0, won: 0, quotes: 0, accepted: 0 });
  for (const e of s.enquiries) {
    const m = byKey.get(monthKey(e.receivedAt));
    if (!m || !liveMonths.includes(m)) continue;
    m.enquiries++;
    if (e.status === "Qualified") m.qualified++;
  }
  for (const q of s.quotations) {
    const m = byKey.get(monthKey(q.createdAt));
    if (m && liveMonths.includes(m)) m.quotes++;
    if (q.status === "Accepted" && q.decidedAt) {
      const d = byKey.get(monthKey(q.decidedAt));
      if (d && liveMonths.includes(d)) {
        d.accepted++;
        d.won++;
      }
    }
  }
  // revenue: invoices issued in live months
  for (const m of liveMonths) m.revenue = 0;
  for (const p of s.projects)
    for (const i of p.invoices) {
      const m = byKey.get(monthKey(i.issuedAt));
      if (m && liveMonths.includes(m)) m.revenue += i.amount;
    }
  return months;
}
