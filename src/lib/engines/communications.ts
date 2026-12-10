// Communications helpers: fill the business's saved message templates (no AI), choose a
// suitable message type, and provide the scripted replies of the demonstration customers.
// AI-written drafts come from OpenAI (/api/ai/draft-message). Nothing here sends real messages.
import type { Customer, Enquiry, MessageTemplate, Project, Quotation, Settings, Appointment } from "@/lib/types";
import { budgetLabel, fmtDate, fmtTime, rand } from "@/lib/utils";

export const SARAH_REPLY =
  "Hi, thanks for getting back to me so quickly. We're at 14 Sandpiper Crescent, Bloubergstrand — it's our family home (a freestanding house) and we own the property, so ownership is confirmed. Our budget is roughly R180,000 – R250,000 and we would ideally like to start in February 2027. I have photos of the kitchen and the wall which I can send through, but we don't currently have building plans. We're honestly not sure whether the wall is structural or not.\n\nKind regards,\nSarah";

export const MICHAEL_REPLY =
  "Hi. The house is at 8 Oak Avenue, Durbanville. Budget is around R700,000 – R900,000. It's a 4-bedroom house — we want to redo the kitchen, two bathrooms, new flooring throughout and repaint. I own the property. Would like to start in March 2027 and have it finished within 5 months. I can send photos but there are no plans.";

const GENERIC_SNIPPETS = {
  address: (e: Enquiry) => `The property is at ${Math.floor(e.ref.length * 3 + 7)} ${["Arum Street", "Kloof Road", "Park Lane", "Willow Road"][e.ref.charCodeAt(e.ref.length - 1) % 4]}, ${e.suburb ?? "Table View"}.`,
  budget: (e: Enquiry, s: Settings) => {
    const g = s.qualification.budgetGuidelines[e.service] ?? 50_000;
    const lo = Math.round((g * 1.3) / 5000) * 5000;
    return `Our budget is approximately R${lo.toLocaleString("en-US")} – R${Math.round(lo * 1.4).toLocaleString("en-US")}.`;
  },
  start: () => "We would like to start in March 2027 and have it completed within 8 weeks.",
  owner: () => "We own the property.",
  media: () => "I can send photos, but we don't have plans.",
  type: () => "It's a house.",
  scope: (e: Enquiry) => `Scope: ${e.service.toLowerCase()} including removal of existing finishes, new fittings and finishing to a good standard.`,
};

/** Simulate a customer replying with the information that was requested. */
export function simulateCustomerReply(e: Enquiry, c: Customer | undefined, settings: Settings): string {
  if (e.demo === "primary") return SARAH_REPLY;
  if (e.demo === "secondary") return MICHAEL_REPLY;
  const parts = ["Hi, thanks for your message."];
  if (!e.address) parts.push(GENERIC_SNIPPETS.address(e));
  if (!e.budgetMax && !e.budgetMin) parts.push(GENERIC_SNIPPETS.budget(e, settings));
  if (!e.startDate) parts.push(GENERIC_SNIPPETS.start());
  if (e.ownership !== "Confirmed") parts.push(GENERIC_SNIPPETS.owner());
  if (e.photos !== "Yes") parts.push(GENERIC_SNIPPETS.media());
  if (!e.propertyType && c?.type !== "Commercial") parts.push(GENERIC_SNIPPETS.type());
  if (!e.scope) parts.push(GENERIC_SNIPPETS.scope(e));
  parts.push(`Regards,\n${c?.name.split(" ")[0] ?? ""}`);
  return parts.join(" ");
}

export type DraftKind = MessageTemplate["kind"];

export interface DraftContext {
  customer?: Customer;
  enquiry?: Enquiry;
  project?: Project;
  quotation?: Quotation;
  appointment?: Appointment;
  settings: Settings;
  pmName?: string;
}

function fill(tpl: string, vars: Record<string, string>) {
  return tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? "");
}

/** Generate an AI-style draft from the configured templates and record context. */
export function draftFromTemplate(kind: DraftKind, ctx: DraftContext): string {
  const tpl = ctx.settings.comms.templates.find((t) => t.kind === kind);
  const first = ctx.customer?.name.split(" ")[0] ?? "there";
  const e = ctx.enquiry;
  const milestone = ctx.project?.milestones.filter((m) => m.done).slice(-1)[0];
  const nextMilestone = ctx.project?.milestones.find((m) => !m.done);
  const vars: Record<string, string> = {
    first,
    company: ctx.settings.company.name,
    service: (e?.service ?? ctx.project?.name ?? "project").toLowerCase(),
    suburb: e?.suburb ?? ctx.project?.suburb ?? "",
    budget: e ? budgetLabel(e.budgetMin, e.budgetMax) : "",
    pm: ctx.pmName ?? "your project manager",
    date: ctx.appointment ? fmtDate(ctx.appointment.start) : "",
    time: ctx.appointment ? fmtTime(ctx.appointment.start) : "",
    address: ctx.appointment?.location ?? e?.address ?? "",
    quoteRef: ctx.quotation?.ref ?? "",
    quoteTotal: ctx.quotation ? rand(quoteTotalQuick(ctx.quotation, ctx.settings.finance.vatRate)) : "",
    validUntil: ctx.quotation ? fmtDate(ctx.quotation.validUntil) : "",
    project: ctx.project?.name ?? "",
    milestone: milestone?.name ?? "the latest milestone",
    next: nextMilestone?.name ?? "final handover",
    signature: ctx.settings.comms.signature,
  };
  if (!tpl) return `Dear ${first},\n\n\n\n${ctx.settings.comms.signature}`;
  return fill(tpl.body, vars);
}

function quoteTotalQuick(q: Quotation, vatRate: number) {
  const sell = q.lines.reduce((a, l) => a + l.qty * l.unitPrice, 0);
  const net = sell * (1 + q.markupPct / 100) * (1 - q.discountPct / 100);
  return q.includeVat ? net * (1 + vatRate / 100) : net;
}

/** Choose the most suitable draft for a record automatically ("AI Draft Response"). */
export function suggestDraftKind(ctx: DraftContext): DraftKind {
  if (ctx.quotation && ["Sent", "Viewed"].includes(ctx.quotation.status)) return "quote-follow-up";
  if (ctx.project) return ctx.project.status === "Completed" ? "completion" : "progress-update";
  if (ctx.appointment) return "visit-confirmation";
  const e = ctx.enquiry;
  if (e) {
    const last = e.assessments[e.assessments.length - 1];
    if (last && last.missing.length) return "missing-info";
    if (e.stage === "Site visit scheduled") return "visit-confirmation";
    if (e.stage === "Quotation sent" || e.stage === "Negotiation") return "quote-follow-up";
    if (e.stage === "New enquiry") return "acknowledgement";
  }
  return "acknowledgement";
}

export const DEFAULT_TEMPLATES: MessageTemplate[] = [
  {
    id: "tpl-ack",
    name: "Initial enquiry acknowledgement",
    kind: "acknowledgement",
    body: "Dear {{first}},\n\nThank you for contacting {{company}} about your {{service}}. We have received your enquiry and a member of our team will review it shortly. We aim to respond to all enquiries within one business day.\n\n{{signature}}",
  },
  {
    id: "tpl-missing",
    name: "Request for missing information",
    kind: "missing-info",
    body: "Dear {{first}},\n\nThank you for contacting {{company}} regarding your {{service}}. To help us allocate the appropriate team and prepare for your project, could you please confirm your property address, approximate budget, preferred start date and whether you have any existing photographs or building plans?\n\n{{signature}}",
  },
  {
    id: "tpl-visit",
    name: "Site visit confirmation",
    kind: "visit-confirmation",
    body: "Dear {{first}},\n\nThis is to confirm your site visit with {{pm}} on {{date}} at {{time}} at {{address}}. The visit usually takes 45–60 minutes. Please ensure access to all areas included in the work.\n\n{{signature}}",
  },
  {
    id: "tpl-quote",
    name: "Quotation follow-up",
    kind: "quote-follow-up",
    body: "Dear {{first}},\n\nWe hope you have had a chance to review quotation {{quoteRef}} ({{quoteTotal}}), which remains valid until {{validUntil}}. Please let us know if you have any questions or would like to discuss any part of the scope.\n\n{{signature}}",
  },
  {
    id: "tpl-progress",
    name: "Project progress update",
    kind: "progress-update",
    body: "Dear {{first}},\n\nA quick update on {{project}}: we have completed {{milestone}} and the team is now moving on to {{next}}. Everything remains on track, and {{pm}} will keep you informed of the next steps.\n\n{{signature}}",
  },
  {
    id: "tpl-complete",
    name: "Project completion notification",
    kind: "completion",
    body: "Dear {{first}},\n\nWe are pleased to let you know that {{project}} has been completed. Thank you for choosing {{company}}. {{pm}} will be in touch to arrange the final handover and walk-through.\n\n{{signature}}",
  },
];
