import type { DataState } from "@/lib/types";

export interface DemoStep {
  title: string;
  hint: string;
  route: (s: DataState) => string;
  action?: "receive-sarah";
}

const sarahVisit = (s: DataState) => s.appointments.find((a) => a.enquiryId === "enq-sarah" && a.type === "Site visit" && a.status !== "Cancelled");
const sarahQuote = (s: DataState) => [...s.quotations].reverse().find((q) => q.enquiryId === "enq-sarah");

export const DEMO_STEPS: DemoStep[] = [
  { title: "Business dashboard", hint: "Live KPIs, pipeline value and the action centre — every figure is calculated from the records.", route: () => "/dashboard" },
  { title: "Receive a new customer enquiry", hint: "Simulate Sarah Mitchell's website enquiry arriving in the central inbox. The acknowledgement and team notification happen automatically (see the enquiry's activity and Notifications).", route: () => "/enquiries", action: "receive-sarah" },
  { title: "Run AI qualification", hint: "Open the enquiry and click “Run AI Assessment” — OpenAI reviews it live (allow a few seconds).", route: () => "/enquiries/enq-sarah" },
  { title: "Identify missing information", hint: "Budget, address, timeline, ownership, photographs and the structural question are flagged.", route: () => "/enquiries/enq-sarah" },
  { title: "Generate a customer response", hint: "Review or edit the drafted message, choose Email or WhatsApp, then Send.", route: () => "/enquiries/enq-sarah" },
  { title: "Simulate the customer reply", hint: "Click “Simulate Customer Reply” — the demo customer replies and OpenAI extracts the details into the enquiry.", route: () => "/enquiries/enq-sarah" },
  { title: "Reassess the enquiry", hint: "Run the assessment again — the score rises and a structural assessment is still flagged.", route: () => "/enquiries/enq-sarah" },
  { title: "Allocate the department", hint: "Approve qualification. Primary: Residential Renovations · Support: Architectural & Assessment.", route: () => "/enquiries/enq-sarah" },
  { title: "Assign a project manager", hint: "Review the workload-aware recommendation and approve (or change) the project manager.", route: () => "/enquiries/enq-sarah" },
  { title: "Schedule a qualified site visit", hint: "Click “Book Site Visit” — availability, conflicts and the checklist are shown.", route: () => "/enquiries/enq-sarah" },
  { title: "Prevent an unnecessary site visit", hint: "Michael Adams: run the assessment, then try to book a visit — a qualification warning appears.", route: () => "/enquiries/enq-michael" },
  { title: "Create a draft quotation", hint: "Complete Sarah's site visit (use “Write up findings with AI”), then “Prepare Quotation” and “AI Draft Quotation”.", route: (s) => (sarahVisit(s) ? `/site-visits/${sarahVisit(s)!.id}` : "/site-visits") },
  { title: "Simulate quotation acceptance", hint: "Submit for approval → Approve → Send → Simulate customer acceptance.", route: (s) => (sarahQuote(s) ? `/quotations/${sarahQuote(s)!.id}` : "/quotations") },
  { title: "Create an active project", hint: "Convert the accepted quotation into a project — customer, scope, documents and budget transfer.", route: (s) => (sarahQuote(s) ? `/quotations/${sarahQuote(s)!.id}` : "/pipeline") },
  { title: "Show management reporting", hint: "Reports and finance update automatically from the same records, including the new project.", route: () => "/reports" },
  { title: "AI receptionist", hint: "Start a call: the OpenAI receptionist talks to a role-played caller (or to you), then summarises and logs it. Saving creates a telephone enquiry, and the team is notified automatically.", route: () => "/receptionist" },
];
