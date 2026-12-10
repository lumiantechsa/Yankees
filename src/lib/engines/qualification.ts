// Qualification scoring.
//
// Live assessments are produced by OpenAI (see /api/ai/qualify): the model judges every
// criterion, and `finaliseAssessment` below turns that judgement into a score, status and
// site-visit readiness using the business's configured weights, thresholds and rules.
//
// `evaluateEnquiry` is a rules-based generator used ONLY to create the historical
// demonstration records in the seed data. It is never used for live assessments.
import type { QualifyResult } from "@/lib/ai/types";
import type {
  Assessment,
  CriterionKey,
  CriterionResult,
  CriterionState,
  Customer,
  Department,
  Enquiry,
  QualificationStatus,
  Settings,
} from "@/lib/types";
import { CRITERIA } from "@/lib/data/reference";
import { recommendDepartments } from "@/lib/engines/allocation";
import { budgetLabel, rand } from "@/lib/utils";

const CREDIT: Record<CriterionState, number> = { met: 1, partial: 0.5, concern: 0.25, missing: 0 };

const STRUCTURAL_RE = /\b(remove (a|the) wall|wall removal|knock(ing)? (out|down)|load[- ]bearing|structural|open[- ]plan|extension)\b/i;
const RESIDENTIAL_HINT = /\b(our|my) (kitchen|bathroom|home|house|flat|apartment|lounge|living)\b|\bfamily\b/i;

const MISSING_PHRASES: Partial<Record<CriterionKey, string>> = {
  location: "your property location",
  budget: "approximate budget",
  propertyType: "the type of property",
  scope: "a short description of the work you would like done",
  startDate: "preferred start date",
  timeline: "when you would like the work completed",
  authority: "whether you own the property",
  media: "whether you have any existing photographs or building plans",
};

export interface EvalInput {
  enquiry: Enquiry;
  customer?: Customer;
  settings: Settings;
  departments: Department[];
}

function wantsVisitUrgently(msg: string) {
  return /\b(tomorrow|today|asap|urgent(ly)?|right away|this week)\b/i.test(msg);
}

export function evaluateEnquiry({ enquiry: e, customer, settings, departments }: EvalInput): Omit<Assessment, "id" | "at" | "runById"> {
  const w = settings.qualification.weights;
  const msg = e.message ?? "";
  const results: CriterionResult[] = [];
  const add = (key: CriterionKey, state: CriterionState, detail: string, credit?: number) => {
    const meta = CRITERIA.find((c) => c.key === key)!;
    const weight = w[key] ?? 0;
    results.push({ key, label: meta.label, state, detail, weight, earned: weight * (credit ?? CREDIT[state]) });
  };

  // 1 — service
  add("service", "met", `${e.service} identified from the enquiry.`);

  // 2 — location
  if (e.address && /\d/.test(e.address)) add("location", "met", `${e.address}${e.suburb ? `, ${e.suburb}` : ""}.`);
  else if (e.suburb) add("location", "partial", `Suburb known (${e.suburb}) — full street address outstanding.`);
  else add("location", "missing", "No property address provided.");

  // 3 — service area
  const inArea = e.suburb && settings.company.serviceAreas.some((a) => a.toLowerCase() === e.suburb!.toLowerCase());
  if (!e.suburb) add("serviceArea", "missing", "Cannot confirm service area without a location.");
  else if (inArea) add("serviceArea", "met", `${e.suburb} is inside the configured service area.`);
  else add("serviceArea", "concern", `${e.suburb} is outside the standard service area — manual review recommended.`);

  // 4 — budget
  const guideline = settings.qualification.budgetGuidelines[e.service];
  const bMax = e.budgetMax ?? e.budgetMin;
  let budgetSevere = false;
  if (!bMax) add("budget", "missing", "No budget indication provided.");
  else if (guideline && bMax < guideline * 0.6) {
    budgetSevere = bMax < guideline * 0.5;
    add("budget", "concern", `Budget ${budgetLabel(e.budgetMin, e.budgetMax)} is below the typical minimum of ${rand(guideline)} for this service.`);
  } else add("budget", "met", `Budget ${budgetLabel(e.budgetMin, e.budgetMax)} aligns with typical ${e.service.toLowerCase()} values.`);

  // 5 — property type
  if (e.propertyType) add("propertyType", "met", `${e.propertyType}.`);
  else if (customer?.type === "Commercial") add("propertyType", "partial", "Commercial client — specific property type not confirmed.");
  else if (RESIDENTIAL_HINT.test(msg)) add("propertyType", "partial", "Residential property implied by the message — type not confirmed.");
  else add("propertyType", "missing", "Property type not provided.");

  // 6 — scope
  const vagueScope = /\b(whole|entire) (house|home|place)\b|\bgive me a price\b/i.test(msg) && !e.scope;
  if (e.scope && e.scope.length > 50) add("scope", "met", e.scope);
  else if (vagueScope) add("scope", "missing", "Scope not defined — a whole-property renovation needs a room-by-room breakdown.");
  else if (e.scope || msg.split(/\s+/).length > 18) add("scope", "partial", e.scope ?? "Scope described in general terms — detailed requirements to be confirmed.");
  else add("scope", "missing", "Very little detail about the work required.");

  // 7 — start date
  if (e.startDate) add("startDate", "met", `Preferred start: ${e.startDate}.`);
  else add("startDate", "missing", wantsVisitUrgently(msg) ? "Customer requested an urgent visit but has no project start date." : "No preferred start date provided.");

  // 8 — completion timeline
  if (e.completionTimeline) add("timeline", "met", `Completion expectation: ${e.completionTimeline}.`);
  else if (e.startDate) add("timeline", "partial", "Start date known — completion expectation to be agreed at site assessment.");
  else add("timeline", "missing", "No completion timeline.");

  // 9 — readiness
  const ready = Boolean(e.startDate && bMax);
  if (ready) add("readiness", "met", "Budget and start date confirmed — customer is ready to proceed.");
  else if (/\b(quote|price|start|asap|soon)\b/i.test(msg)) add("readiness", "partial", wantsVisitUrgently(msg) ? "Customer is keen for a visit, but the project itself is not yet defined." : "Customer intends to obtain a quotation; commitment not yet confirmed.");
  else add("readiness", "missing", "Customer readiness unclear.");

  // 10 — authority
  if (e.ownership === "Confirmed") add("authority", "met", "Property ownership / decision-making authority confirmed.");
  else if (e.ownership === "Tenant" || e.ownership === "Agent") add("authority", "concern", `Customer is a ${e.ownership.toLowerCase()} — owner consent required before work can be approved.`);
  else add("authority", "missing", "Ownership or decision-making authority not confirmed.");

  // 11 — media
  if (e.photos === "Yes" && e.plans === "Yes") add("media", "met", "Photographs and building plans available.");
  else if (e.photos === "Yes" || e.plans === "Yes") add("media", "partial", `${e.photos === "Yes" ? "Photographs available" : "Plans available"}; ${e.plans === "Yes" ? "no photographs yet" : "building plans not available"}.`);
  else add("media", "missing", "No photographs or plans received.");

  // 12 — site assessment needs
  const structuralMentioned = STRUCTURAL_RE.test(msg) || e.structural === "Yes";
  if (structuralMentioned && e.structural !== "No" && e.structural !== "N/A") {
    add("siteAssessment", "concern", e.structural === "Yes" ? "Load-bearing wall confirmed — structural engineer required." : "Structural status of the wall is unknown — structural assessment required on site.", 0.5);
  } else if (e.service === "Full Residential Renovation" || e.service === "General Construction") {
    add("siteAssessment", "partial", "Extensive scope — multi-trade site assessment required.");
  } else add("siteAssessment", "met", "Standard site assessment; no specialist assessment identified.");

  // 13 — department
  const dep = recommendDepartments(e);
  const depName = departments.find((d) => d.id === dep.primary)?.name ?? "—";
  add("department", "met", `${depName}${dep.supporting ? ` with support from ${departments.find((d) => d.id === dep.supporting)?.name}` : ""}.`);

  // ── Score
  const total = results.reduce((a, r) => a + r.weight, 0) || 1;
  const earned = results.reduce((a, r) => a + r.earned, 0);
  const score = Math.round((earned / total) * 100);

  const q = settings.qualification;
  const outOfArea = results.find((r) => r.key === "serviceArea")?.state === "concern";
  let status: QualificationStatus;
  if (e.status === "Qualified") status = "Qualified";
  else if ((outOfArea && q.restrictToServiceAreas) || budgetSevere) status = "Potentially unsuitable";
  else if (score >= q.qualifiedThreshold) status = "Ready for qualification approval";
  else if (score >= q.reviewThreshold) status = "Requires manual review";
  else status = "Awaiting information";

  const missingR = results.filter((r) => r.state === "missing");
  const partialR = results.filter((r) => r.state === "partial");
  const concernR = results.filter((r) => r.state === "concern");
  const provided = results.filter((r) => r.state === "met" || r.state === "partial").map((r) => `${r.label}: ${r.detail}`);
  const missing = [...missingR.map((r) => r.label)];
  if (e.address === undefined && e.suburb && !missing.includes("Project location")) missing.push("Full street address");
  if (e.plans !== "Yes" && e.photos === "Yes") missing.push("Building plans");
  if (e.photos !== "Yes" && e.plans === "Yes") missing.push("Photographs");
  const concerns = concernR.map((r) => r.detail);

  const hasBudget = Boolean(bMax);
  const authOk = e.ownership === "Confirmed";
  const siteVisitReady =
    score >= q.siteVisitMinScore && (!q.requireBudgetForVisit || hasBudget) && (!q.requireAuthorityForVisit || authOk);

  // ── Narrative
  const first = customer?.name.split(" ")[0] ?? "there";
  const where = e.suburb ? ` in ${e.suburb}` : "";
  const summaryParts = [
    `${customer?.name ?? "The customer"} is requesting ${articleFor(e.service)} ${e.service.toLowerCase()}${where}.`,
  ];
  if (structuralMentioned) summaryParts.push("The work includes a possible wall removal to create an open-plan space.");
  if (e.scope) summaryParts.push(`Scope: ${e.scope}`);
  summaryParts.push(hasBudget ? `Budget ${budgetLabel(e.budgetMin, e.budgetMax)}.` : "No budget has been indicated.");
  if (e.startDate) summaryParts.push(`Preferred start ${e.startDate}.`);
  if (wantsVisitUrgently(msg) && !e.startDate) summaryParts.push("The customer has asked for an immediate site visit.");
  const summary = summaryParts.join(" ");

  const structuralOpen = concernR.some((r) => r.key === "siteAssessment");
  let recommendedAction: string;
  if (status === "Qualified") recommendedAction = "Qualified — proceed with site assessment and quotation.";
  else if (status === "Potentially unsuitable") recommendedAction = "Manual review required: confirm suitability with the customer before committing resources. Do not reject without staff review.";
  else if (status === "Ready for qualification approval")
    recommendedAction = `Approve qualification, allocate to ${depName}${structuralOpen ? " and include a structural assessment at the site visit" : ""}, then schedule a site visit.`;
  else if (status === "Requires manual review")
    recommendedAction = `Staff review: confirm ${missingR.slice(0, 2).map((r) => r.label.toLowerCase()).join(" and ") || "outstanding details"} before booking a site visit.`;
  else recommendedAction = "Request the missing information from the customer before scheduling a site visit.";

  const asks = results
    .filter((r) => (r.state === "missing" || (r.key === "location" && r.state === "partial")) && MISSING_PHRASES[r.key])
    .filter((r) => !(r.key === "timeline" && !e.startDate))
    .map((r) => (r.key === "location" && r.state === "partial" ? "your full street address" : MISSING_PHRASES[r.key]!));
  // keep the media question last so the sentence reads naturally
  asks.sort((a, b) => Number(a.startsWith("whether you have")) - Number(b.startsWith("whether you have")));
  if (structuralMentioned && e.structural === undefined) asks.push("if known, whether the wall is load-bearing");

  let draftMessage: string;
  if (asks.length) {
    draftMessage = `Dear ${first},\n\nThank you for contacting ${settings.company.name} regarding your ${e.service.toLowerCase()}. To help us allocate the appropriate team and prepare for your project, could you please confirm ${joinList(asks)}?\n\nOnce we have these details, we will arrange for the right project manager to contact you.\n\n${settings.comms.signature}`;
  } else {
    draftMessage = `Dear ${first},\n\nThank you for providing the additional information about your ${e.service.toLowerCase()}. We have everything we need for our preliminary review. A project manager from our ${depName} team will be in touch to arrange a site assessment${structuralOpen ? ", which will include a structural assessment of the wall" : ""}.\n\n${settings.comms.signature}`;
  }

  const met = results.filter((r) => r.state === "met").length;
  const explanation =
    `Score ${score}/100 — ${met} of ${results.length} criteria fully satisfied, ${partialR.length} partially satisfied, ${concernR.length} flagged and ${missingR.length} missing.` +
    (missingR.length ? ` The largest gaps are ${missingR.sort((a, b) => b.weight - a.weight).slice(0, 3).map((r) => r.label.toLowerCase()).join(", ")}.` : "") +
    (status === "Ready for qualification approval"
      ? ` The enquiry has sufficient preliminary information for staff review${structuralOpen ? ", but a structural assessment is still required" : ""}.`
      : "") +
    " This is a recommendation only — staff make the final qualification decision.";

  return {
    score,
    status,
    summary,
    provided,
    missing,
    concerns,
    criteria: results,
    explanation,
    recommendedDepartmentId: dep.primary,
    supportingDepartmentId: dep.supporting,
    recommendedAction,
    draftMessage,
    siteVisitReady,
  };
}

function articleFor(s: string) {
  return /^[aeiou]/i.test(s) ? "an" : "a";
}

export function joinList(items: string[]) {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

/** Map a fresh assessment to the pipeline stage it implies (never moves backwards past manual stages). */
export function stageForStatus(status: QualificationStatus, current: Enquiry["stage"]): Enquiry["stage"] {
  const early = ["New enquiry", "Awaiting information", "Under review"];
  if (!early.includes(current)) return current;
  if (status === "Awaiting information") return "Awaiting information";
  if (status === "Qualified") return "Qualified";
  return "Under review";
}

/**
 * Combine an AI qualification judgement with the configured weights, thresholds and
 * site-visit rules. The AI decides each criterion's state; the business's settings decide
 * how much each criterion counts and what score qualifies.
 */
export function finaliseAssessment(ai: QualifyResult, enquiry: Enquiry, settings: Settings, departments: Department[], model: string): Omit<Assessment, "id" | "at" | "runById"> {
  const w = settings.qualification.weights;
  const byKey = new Map(ai.criteria.map((c) => [c.key, c]));
  const criteria: CriterionResult[] = CRITERIA.map((meta) => {
    const c = byKey.get(meta.key);
    const state: CriterionState = c?.state ?? "missing";
    const weight = w[meta.key] ?? 0;
    const credit = meta.key === "siteAssessment" && state === "concern" ? 0.5 : CREDIT[state];
    return { key: meta.key, label: meta.label, state, detail: c?.detail || "Not assessed.", weight, earned: weight * credit };
  });
  const total = criteria.reduce((a, r) => a + r.weight, 0) || 1;
  const score = Math.round((criteria.reduce((a, r) => a + r.earned, 0) / total) * 100);

  const q = settings.qualification;
  let status: QualificationStatus;
  if (enquiry.status === "Qualified") status = "Qualified";
  else if ((ai.outsideServiceArea && q.restrictToServiceAreas) || ai.budgetSeverelyBelowGuideline) status = "Potentially unsuitable";
  else if (score >= q.qualifiedThreshold) status = "Ready for qualification approval";
  else if (score >= q.reviewThreshold) status = "Requires manual review";
  else status = "Awaiting information";

  const state = (k: CriterionKey) => criteria.find((c) => c.key === k)?.state;
  const hasBudget = Boolean(enquiry.budgetMax ?? enquiry.budgetMin) || state("budget") === "met";
  const authOk = enquiry.ownership === "Confirmed" || state("authority") === "met";
  const siteVisitReady = score >= q.siteVisitMinScore && (!q.requireBudgetForVisit || hasBudget) && (!q.requireAuthorityForVisit || authOk);

  const depIds = new Set(departments.map((d) => d.id));
  const met = criteria.filter((c) => c.state === "met").length;
  const counts = `Score ${score}/100 — ${met} of ${criteria.length} criteria fully satisfied, ${criteria.filter((c) => c.state === "partial").length} partial, ${criteria.filter((c) => c.state === "concern").length} flagged, ${criteria.filter((c) => c.state === "missing").length} missing.`;
  return {
    score,
    status,
    summary: ai.summary,
    provided: ai.provided,
    missing: ai.missing,
    concerns: ai.concerns,
    criteria,
    explanation: `${counts} ${ai.explanation} This is a recommendation only — staff make the final qualification decision.`,
    recommendedDepartmentId: depIds.has(ai.recommendedDepartmentId) ? ai.recommendedDepartmentId : undefined,
    supportingDepartmentId: ai.supportingDepartmentId && depIds.has(ai.supportingDepartmentId) && ai.supportingDepartmentId !== ai.recommendedDepartmentId ? ai.supportingDepartmentId : undefined,
    recommendedAction: ai.recommendedAction,
    draftMessage: ai.draftMessage,
    siteVisitReady,
    model,
    recommendedPmId: ai.recommendedPmId ?? undefined,
    allocationReasons: ai.allocationReasons,
    pmReasons: ai.pmReasons,
  };
}
