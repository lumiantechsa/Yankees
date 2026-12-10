// Shared request/response shapes for the AI endpoints (safe to import on client and server).
import type { CallRecord, CatalogueCategory, CriterionKey, CriterionState, Ownership, PropertyType, ServiceType, TriState } from "@/lib/types";

export const AI_TASKS = ["qualify", "extract", "draft-message", "quote", "assistant", "receptionist", "receptionist-caller", "call-summary", "visit-findings"] as const;
export type AITask = (typeof AI_TASKS)[number];

export const CRITERION_KEYS: CriterionKey[] = ["service", "location", "serviceArea", "budget", "propertyType", "scope", "startDate", "timeline", "readiness", "authority", "media", "siteAssessment", "department"];
export const CRITERION_STATES: CriterionState[] = ["met", "partial", "missing", "concern"];
export const OWNERSHIP_VALUES: Ownership[] = ["Confirmed", "Tenant", "Agent", "Unknown"];
export const TRI_VALUES: TriState[] = ["Yes", "No", "Unknown"];
export const CATALOGUE_CATEGORIES: (CatalogueCategory | "Custom")[] = ["Labour", "Demolition", "Electrical", "Plumbing", "Carpentry", "Flooring", "Painting", "Waterproofing", "Building materials", "Kitchen cabinetry", "Site preparation", "Transport", "Equipment hire", "Custom"];
export const CALL_OUTCOMES: CallRecord["outcome"][] = ["Enquiry created", "Callback requested", "Information provided", "Existing customer", "Not suitable"];
export const VISIT_OUTCOMES = ["Proceed to quotation", "Further information required", "Not proceeding"] as const;
export const ASSISTANT_LINK_TYPES = ["enquiry", "customer", "project", "quotation", "visit", "task", "employee", "page"] as const;

// ── Qualification ────────────────────────────────────────────────
export interface QualifyResult {
  criteria: { key: CriterionKey; state: CriterionState; detail: string }[];
  summary: string;
  provided: string[];
  missing: string[];
  concerns: string[];
  outsideServiceArea: boolean;
  budgetSeverelyBelowGuideline: boolean;
  structuralAssessmentRequired: boolean;
  recommendedDepartmentId: string;
  supportingDepartmentId: string | null;
  allocationReasons: string[];
  recommendedPmId: string | null;
  pmReasons: string[];
  recommendedAction: string;
  explanation: string;
  draftMessage: string;
}

// ── Extraction ───────────────────────────────────────────────────
export interface ExtractResult {
  address: string | null;
  suburb: string | null;
  propertyType: PropertyType | null;
  budgetMin: number | null;
  budgetMax: number | null;
  scope: string | null;
  startDate: string | null;
  completionTimeline: string | null;
  ownership: Ownership | null;
  photos: TriState | null;
  plans: TriState | null;
  structural: TriState | "N/A" | null;
  extracted: string[];
}

// ── Messages ─────────────────────────────────────────────────────
export interface DraftMessageResult {
  subject: string | null;
  body: string;
}

// ── Quotation ────────────────────────────────────────────────────
export interface QuoteResult {
  title: string;
  lines: { catalogueId: string; quantity: number; reason: string }[];
  customLines: { description: string; category: CatalogueCategory | "Custom"; unit: string; quantity: number; unitPrice: number; unitCost: number; reason: string }[];
  notes: string;
  summary: string;
}

// ── Assistant ────────────────────────────────────────────────────
export interface AssistantResult {
  answer: string;
  links: { type: (typeof ASSISTANT_LINK_TYPES)[number]; id: string; label: string; meta: string }[];
  basis: string;
  followUps: string[];
}

// ── Receptionist ─────────────────────────────────────────────────
export type TranscriptLine = { speaker: "AI" | "Caller"; text: string };

export interface ReceptionistTurnResult {
  reply: string;
  endCall: boolean;
}

export interface CallerTurnResult {
  line: string;
  hangUp: boolean;
}

export interface CallSummaryResult {
  callerName: string;
  service: ServiceType | null;
  suburb: string | null;
  outcome: CallRecord["outcome"];
  summary: string;
  recommendedAction: string;
  captured: { label: string; value: string }[];
  enquiry: {
    message: string;
    customerType: "Residential" | "Commercial";
    email: string | null;
    propertyType: PropertyType | null;
    budgetMin: number | null;
    budgetMax: number | null;
    startDate: string | null;
    ownership: Ownership | null;
    photos: TriState | null;
  };
}

// ── Site visit ───────────────────────────────────────────────────
export interface VisitFindingsResult {
  findings: string;
  recommendedOutcome: (typeof VISIT_OUTCOMES)[number];
  followUps: string[];
}

export interface AIResponse<T> {
  data: T;
  model: string;
}
