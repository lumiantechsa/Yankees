"use client";
// AI actions: gather the relevant live records from the store, send them to the
// server-side AI endpoint (which calls OpenAI), and apply the validated result.
import { useApp } from "@/lib/store";
import type { Appointment, CatalogueItem, Enquiry, MessageTemplate, QuoteLine } from "@/lib/types";
import { CRITERIA, SUBURBS } from "@/lib/data/reference";
import { finaliseAssessment } from "@/lib/engines/qualification";
import { recommendProjectManager, workloadOf } from "@/lib/engines/allocation";
import { lineFromItem } from "@/lib/engines/quotation";
import { budgetVariance, dashboardMetrics, isBehindSchedule, isOpenEnquiry, projectFinancials, projectProgress, quoteNet } from "@/lib/engines/metrics";
import type { Extracted } from "@/lib/engines/extraction";
import { fmtDate, uid } from "@/lib/utils";
import { callAI } from "./client";
import type { AssistantResult, CallSummaryResult, CallerTurnResult, DraftMessageResult, ExtractResult, QualifyResult, QuoteResult, ReceptionistTurnResult, TranscriptLine, VisitFindingsResult } from "./types";

const S = () => useApp.getState();
const today = () => fmtDate(new Date());
const clip = (t: string | undefined, n: number) => (t && t.length > n ? `${t.slice(0, n)}…` : t);
const nameOf = (id?: string) => (id ? S().employees.find((e) => e.id === id)?.name : undefined);
const customerName = (id?: string) => (id ? S().customers.find((c) => c.id === id)?.name : undefined);

function enquiryFacts(e: Enquiry) {
  return {
    ref: e.ref,
    source: e.source,
    service: e.service,
    receivedAt: fmtDate(e.receivedAt),
    originalMessage: e.message,
    address: e.address ?? null,
    suburb: e.suburb ?? null,
    propertyType: e.propertyType ?? null,
    budgetMin: e.budgetMin ?? null,
    budgetMax: e.budgetMax ?? null,
    scope: e.scope ?? null,
    preferredStart: e.startDate ?? null,
    completionTimeline: e.completionTimeline ?? null,
    ownership: e.ownership ?? null,
    photographs: e.photos ?? null,
    buildingPlans: e.plans ?? null,
    wallLoadBearing: e.structural ?? null,
    status: e.status,
    stage: e.stage,
    priority: e.priority,
    attachments: e.attachments.map((a) => `${a.kind}: ${a.name}`),
    staffNotes: e.notes.slice(0, 5).map((n) => n.text),
  };
}

function conversation(filter: (m: { enquiryId?: string; projectId?: string; customerId: string }) => boolean, limit = 12) {
  return S()
    .communications.filter(filter)
    .sort((a, b) => a.at.localeCompare(b.at))
    .slice(-limit)
    .map((m) => ({ when: fmtDate(m.at), from: m.direction === "in" ? "customer" : m.direction === "internal" ? "internal note" : "company", channel: m.channel, text: clip(m.body, 1500) }));
}

// ── Qualification ──────────────────────────────────────────────────────────
export async function runQualification(enquiryId: string) {
  const s = S();
  const e = s.enquiries.find((x) => x.id === enquiryId);
  if (!e) throw new Error("Enquiry not found");
  const customer = s.customers.find((c) => c.id === e.customerId);
  const candidates = recommendProjectManager(s, e, s.departments[0]?.id ?? "").map((c) => ({
    id: c.employee.id,
    name: c.employee.name,
    departmentId: c.employee.departmentId,
    skills: c.employee.skills,
    areas: c.employee.areas,
    availability: c.employee.availability,
    workloadPct: c.workload.pct,
    openEnquiries: c.workload.enquiries,
    activeProjects: c.workload.projects,
    siteVisitsNext7Days: c.workload.visits,
  }));
  const suburbArea = SUBURBS.find((x) => x.name.toLowerCase() === e.suburb?.toLowerCase())?.area ?? null;
  const q = s.settings.qualification;
  const { data, model } = await callAI<QualifyResult>("qualify", {
    today: today(),
    company: { name: s.settings.company.name, serviceAreas: s.settings.company.serviceAreas, restrictToServiceAreas: q.restrictToServiceAreas, enquirySuburbArea: suburbArea },
    criteria: CRITERIA.map((c) => ({ key: c.key, label: c.label, description: c.description, weight: q.weights[c.key] })),
    budgetGuideline: q.budgetGuidelines[e.service] ? { service: e.service, typicalMinimum: q.budgetGuidelines[e.service] } : null,
    questions: q.questions.map((x) => x.text),
    departments: s.departments.map((d) => ({ id: d.id, name: d.name, description: d.description, services: d.services })),
    pmCandidates: candidates,
    customer: customer ? { name: customer.name, type: customer.type, company: customer.company ?? null, suburb: customer.suburb || null, previousProjects: s.projects.filter((p) => p.customerId === customer.id).length } : null,
    enquiry: enquiryFacts(e),
    conversation: conversation((m) => m.enquiryId === e.id),
    signature: s.settings.comms.signature,
  });
  const fresh = S().enquiries.find((x) => x.id === enquiryId)!;
  const ev = finaliseAssessment(data, fresh, s.settings, s.departments, model);
  return S().applyAssessment(enquiryId, ev);
}

// ── Customer reply → AI extraction ─────────────────────────────────────────
export async function receiveReplyAndExtract(enquiryId: string) {
  const r = S().receiveSimulatedReply(enquiryId);
  if (!r) throw new Error("Enquiry not found");
  const e = S().enquiries.find((x) => x.id === enquiryId)!;
  const { data, model } = await callAI<ExtractResult>("extract", {
    text: r.body,
    suburbs: [...S().settings.company.serviceAreas],
    known: { service: e.service, suburb: e.suburb ?? null, address: e.address ?? null },
  });
  const fields: Extracted = {};
  const keys = ["address", "suburb", "propertyType", "budgetMin", "budgetMax", "scope", "startDate", "completionTimeline", "ownership", "photos", "plans", "structural"] as const;
  for (const k of keys) {
    const v = data[k];
    if (v !== null && v !== undefined && v !== "") (fields as Record<string, unknown>)[k] = v;
  }
  if (fields.budgetMin && fields.budgetMax && fields.budgetMin > fields.budgetMax) [fields.budgetMin, fields.budgetMax] = [fields.budgetMax, fields.budgetMin];
  S().applyExtraction(enquiryId, fields, data.extracted, model);
  return { extracted: data.extracted, model, messageId: r.messageId };
}

// ── Customer messages ──────────────────────────────────────────────────────
export async function draftCustomerMessage(opts: {
  purpose: string;
  kind?: MessageTemplate["kind"];
  channel: string;
  customerId: string;
  enquiryId?: string;
  projectId?: string;
}) {
  const s = S();
  const customer = s.customers.find((c) => c.id === opts.customerId);
  const enquiry = s.enquiries.find((e) => e.id === opts.enquiryId);
  const project = s.projects.find((p) => p.id === opts.projectId);
  const quotation = [...s.quotations].reverse().find((q) => (opts.enquiryId && q.enquiryId === opts.enquiryId) || (opts.projectId && q.projectId === opts.projectId));
  const appointment = s.appointments.find((a) => ((opts.enquiryId && a.enquiryId === opts.enquiryId) || (opts.projectId && a.projectId === opts.projectId)) && ["Scheduled", "Confirmed", "Tentative"].includes(a.status) && new Date(a.start) > new Date());
  const latest = enquiry?.assessments[enquiry.assessments.length - 1];
  const nextMilestone = project?.milestones.find((m) => !m.done);
  const template = opts.kind ? s.settings.comms.templates.find((t) => t.kind === opts.kind) : undefined;
  const { data, model } = await callAI<DraftMessageResult>("draft-message", {
    purpose: opts.purpose,
    channel: opts.channel,
    template: template ? { name: template.name, body: template.body } : null,
    signature: s.settings.comms.signature,
    context: {
      today: today(),
      company: { name: s.settings.company.name, phone: s.settings.company.phone, email: s.settings.company.email, hours: s.settings.company.hours },
      customer: customer ? { name: customer.name, firstName: customer.name.split(" ")[0], type: customer.type } : null,
      enquiry: enquiry ? { ...enquiryFacts(enquiry), missingInformation: latest?.missing ?? [], projectManager: nameOf(enquiry.assignedPmId) ?? null } : null,
      project: project ? { name: project.name, status: project.status, progressPct: projectProgress(project, s.tasks), projectManager: nameOf(project.pmId), nextMilestone: nextMilestone ? `${nextMilestone.name} (due ${fmtDate(nextMilestone.due)})` : null, completedMilestones: project.milestones.filter((m) => m.done).map((m) => m.name), endDate: fmtDate(project.endDate) } : null,
      quotation: quotation ? { ref: quotation.ref, title: quotation.title, status: quotation.status, totalInclVat: Math.round(quoteNet(quotation, s.settings.finance.vatRate) * (quotation.includeVat ? 1 + s.settings.finance.vatRate / 100 : 1)), validUntil: fmtDate(quotation.validUntil) } : null,
      upcomingAppointment: appointment ? { type: appointment.type, date: fmtDate(appointment.start), time: new Date(appointment.start).toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" }), address: appointment.location, with: appointment.employeeIds.map(nameOf).filter(Boolean) } : null,
      recentMessages: conversation((m) => m.customerId === opts.customerId && (!opts.enquiryId || m.enquiryId === opts.enquiryId) && (!opts.projectId || m.projectId === opts.projectId), 6),
    },
  });
  return { ...data, model };
}

// ── Quotation draft ────────────────────────────────────────────────────────
export async function draftQuotation(enquiry: Enquiry, catalogue: CatalogueItem[]) {
  const s = S();
  const visit = s.appointments.filter((a) => a.enquiryId === enquiry.id && a.type === "Site visit").sort((a, b) => b.start.localeCompare(a.start))[0];
  const { data, model } = await callAI<QuoteResult>("quote", {
    enquiry: { ...enquiryFacts(enquiry), customer: customerName(enquiry.customerId) ?? null },
    siteVisit: visit ? { date: fmtDate(visit.start), status: visit.status, findings: visit.findings ?? null, outcome: visit.outcome ?? null, checklist: visit.checklist.map((c) => `${c.done ? "[x]" : "[ ]"} ${c.label}`) } : null,
    catalogue: catalogue.map((c) => ({ id: c.id, name: c.name, description: c.description, unit: c.unit, sellPrice: c.sellPrice, category: c.category })),
  });
  const lines: QuoteLine[] = [];
  for (const l of data.lines) {
    const item = catalogue.find((c) => c.id === l.catalogueId);
    const qty = Math.round(Number(l.quantity) * 100) / 100;
    if (item && qty > 0) lines.push(lineFromItem(item, qty));
  }
  for (const c of data.customLines) {
    if (!(c.quantity > 0) || !(c.unitPrice >= 0)) continue;
    lines.push({ id: uid("ql"), description: `${c.description} (AI estimate — verify)`, category: c.category, unit: c.unit || "item", qty: Math.round(c.quantity * 100) / 100, unitCost: Math.max(0, Math.round(c.unitCost)), unitPrice: Math.round(c.unitPrice), taxable: true });
  }
  return { lines, title: data.title, notes: data.notes, summary: data.summary, model };
}

// ── Business assistant ─────────────────────────────────────────────────────
export function businessSnapshot() {
  const s = S();
  const now = new Date();
  const role = s.session.role;
  const perms = s.settings.permissions[role];
  const fin = perms.viewFinance;
  const vat = s.settings.finance.vatRate;
  const m = dashboardMetrics(s, now);
  const days = (d?: string) => (d ? Math.floor((now.getTime() - new Date(d).getTime()) / 864e5) : null);
  const money = (n: number) => (fin ? Math.round(n) : undefined);

  const enquiries = s.enquiries
    .filter((e) => !e.archived)
    .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
    .map((e) => ({
      id: e.id,
      ref: e.ref,
      customer: customerName(e.customerId),
      service: e.service,
      suburb: e.suburb,
      source: e.source,
      received: fmtDate(e.receivedAt),
      status: e.status,
      stage: e.stage,
      score: e.score,
      estValue: e.estimatedValue,
      pm: nameOf(e.assignedPmId),
      lastContactDaysAgo: days(e.lastCommunicationAt),
      nextAction: e.nextAction,
      nextActionDue: e.nextActionDue ? fmtDate(e.nextActionDue) : undefined,
      overdue: e.nextActionDue ? new Date(e.nextActionDue) < now && isOpenEnquiry(e) : undefined,
      lostReason: e.lostReason,
    }));
  const projects = s.projects.map((p) => {
    const f = projectFinancials(p);
    const v = budgetVariance(p, s.tasks);
    return {
      id: p.id,
      ref: p.ref,
      name: p.name,
      customer: customerName(p.customerId),
      status: p.status,
      pm: nameOf(p.pmId),
      progressPct: projectProgress(p, s.tasks),
      start: fmtDate(p.startDate),
      end: fmtDate(p.endDate),
      behindSchedule: isBehindSchedule(p, now),
      overBudget: v.overBudget,
      openSnags: p.snags.filter((x) => x.status !== "Approved").length,
      pendingChangeOrders: p.changeOrders.filter((c) => c.status === "Pending").length,
      contractValue: money(f.value),
      actualCost: money(f.actual),
      estCost: money(f.estCost),
      marginPct: fin ? Math.round(f.marginPct) : undefined,
      invoiced: money(f.invoiced),
      outstanding: money(f.outstanding),
      invoices: fin ? p.invoices.map((i) => ({ ref: i.ref, amount: i.amount, issued: fmtDate(i.issuedAt), status: i.status })) : undefined,
    };
  });
  const quotations = s.quotations.map((q) => ({ id: q.id, ref: q.ref, customer: customerName(q.customerId), title: q.title, status: q.status, created: fmtDate(q.createdAt), validUntil: fmtDate(q.validUntil), valueExclVat: money(quoteNet(q, vat)), preparedBy: nameOf(q.preparedById) }));
  const visits = s.appointments
    .filter((a) => Math.abs(new Date(a.start).getTime() - now.getTime()) < 45 * 864e5)
    .map((a) => ({ id: a.id, type: a.type, title: a.title, date: fmtDate(a.start), time: new Date(a.start).toLocaleTimeString("en-ZA", { hour: "2-digit", minute: "2-digit" }), status: a.status, staff: a.employeeIds.map(nameOf), location: a.location }));
  const tasks = s.tasks
    .filter((t) => t.status !== "Done")
    .map((t) => ({ id: t.id, title: t.title, assignee: nameOf(t.assigneeId), due: fmtDate(t.dueDate), overdue: new Date(t.dueDate) < now, priority: t.priority, status: t.status, project: t.projectId ? s.projects.find((p) => p.id === t.projectId)?.name : undefined }));
  const staff = s.employees.map((e) => {
    const w = workloadOf(s, e, now);
    return { id: e.id, name: e.name, title: e.title, department: s.departments.find((d) => d.id === e.departmentId)?.name, availability: e.availability, skills: e.skills, areas: e.areas, workloadPct: w.pct, openEnquiries: w.enquiries, activeProjects: w.projects, openTasks: w.tasks, visitsNext7Days: w.visits };
  });
  const customers = s.customers.map((c) => ({ id: c.id, name: c.name, type: c.type, suburb: c.suburb }));
  return {
    financeAllowed: fin,
    snapshot: {
      companyName: s.settings.company.name,
      headlineMetrics: {
        enquiriesLast30Days: m.totalEnquiries,
        qualifiedLast30Days: m.qualified,
        awaitingReview: m.awaitingReview,
        awaitingCustomerInfo: m.awaitingInfo,
        upcomingSiteVisits: m.upcomingVisits,
        quotesAwaitingApproval: m.quotesAwaitingApproval,
        quotesAwaitingCustomer: m.quotesAwaitingCustomer,
        activeProjects: m.activeProjects,
        openPipelineValue: m.pipelineValue,
        quoteAcceptanceRatePct: Math.round(m.acceptanceRate),
        avgFirstResponseHours: Math.round(m.avgResponseHrs * 10) / 10,
        confirmedWorkValue: money(m.confirmedValue),
      },
      monthlyHistory: fin ? s.history.map((h) => ({ month: h.month.slice(0, 7), enquiries: h.enquiries, qualified: h.qualified, won: h.won, revenue: h.revenue })) : undefined,
      enquiries,
      projects,
      quotations,
      appointments: visits,
      openTasks: tasks,
      staff,
      customers,
      departments: s.departments.map((d) => ({ id: d.id, name: d.name })),
    },
  };
}

export async function askAssistant(question: string, history: { role: "user" | "assistant"; text: string }[]) {
  const snap = businessSnapshot();
  const roleLabel = { director: "Managing Director", admin: "Office Administrator", pm: "Project Manager", team: "Team Member" }[S().session.role];
  const { data, model } = await callAI<AssistantResult>("assistant", {
    today: today(),
    role: roleLabel,
    financeAllowed: snap.financeAllowed,
    snapshot: snap.snapshot,
    history: history.slice(-8).map((h) => ({ role: h.role, text: clip(h.text, 1500) })),
    question,
  });
  return { ...data, model, links: resolveLinks(data.links) };
}

const PAGE_RE = /^\/[a-z-]+(\/[a-z0-9-]+)?(\?[a-z=&-]+)?$/i;
function resolveLinks(links: AssistantResult["links"]) {
  const s = S();
  const out: { href: string; label: string; meta?: string }[] = [];
  for (const l of links.slice(0, 8)) {
    let href: string | null = null;
    if (l.type === "enquiry" && s.enquiries.some((e) => e.id === l.id)) href = `/enquiries/${l.id}`;
    else if (l.type === "customer" && s.customers.some((c) => c.id === l.id)) href = `/customers/${l.id}`;
    else if (l.type === "project" && s.projects.some((p) => p.id === l.id)) href = `/projects/${l.id}`;
    else if (l.type === "quotation" && s.quotations.some((q) => q.id === l.id)) href = `/quotations/${l.id}`;
    else if (l.type === "visit" && s.appointments.some((a) => a.id === l.id)) href = s.appointments.find((a) => a.id === l.id)?.type === "Site visit" ? `/site-visits/${l.id}` : `/calendar`;
    else if (l.type === "task" && s.tasks.some((t) => t.id === l.id)) href = `/tasks`;
    else if (l.type === "employee" && s.employees.some((e) => e.id === l.id)) href = `/team?employee=${l.id}`;
    else if (l.type === "page" && PAGE_RE.test(l.id)) href = l.id;
    if (href && !out.some((o) => o.href === href)) out.push({ href, label: l.label, meta: l.meta || undefined });
  }
  return out;
}

// ── AI receptionist ────────────────────────────────────────────────────────
function receptionistCompany() {
  const s = S();
  return { name: s.settings.company.name, phone: s.settings.company.phone, hours: s.settings.company.hours, serviceAreas: s.settings.company.serviceAreas, services: Array.from(new Set(s.departments.flatMap((d) => d.services))) };
}

export async function receptionistReply(transcript: TranscriptLine[]) {
  const { data, model } = await callAI<ReceptionistTurnResult>("receptionist", { company: receptionistCompany(), transcript });
  return { ...data, model };
}

export async function simulatedCallerLine(persona: Record<string, unknown>, transcript: TranscriptLine[]) {
  const { data } = await callAI<CallerTurnResult>("receptionist-caller", { persona, transcript });
  return data;
}

export async function summariseCall(transcript: TranscriptLine[], phone: string) {
  const { data, model } = await callAI<CallSummaryResult>("call-summary", { transcript, phone, serviceAreas: S().settings.company.serviceAreas });
  return { ...data, model };
}

// ── Site visit findings ────────────────────────────────────────────────────
export async function draftVisitFindings(a: Appointment, checklist: { label: string; done: boolean }[], notes: string) {
  const e = a.enquiryId ? S().enquiries.find((x) => x.id === a.enquiryId) : undefined;
  const { data, model } = await callAI<VisitFindingsResult>("visit-findings", {
    enquiry: e ? enquiryFacts(e) : null,
    visit: { title: a.title, date: fmtDate(a.start), location: a.location, bookingNotes: a.notes, checklist: checklist.map((c) => `${c.done ? "[x]" : "[ ]"} ${c.label}`) },
    notes,
  });
  return { ...data, model };
}
