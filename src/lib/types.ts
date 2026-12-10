// ───────────────────────────────────────────────────────────────────────────
// Domain model for the Yankees Projects Operations Portal (demonstration).
// All entities have stable string ids and reference each other by id.
// ───────────────────────────────────────────────────────────────────────────

export type ID = string;
export type ISODate = string;

export type AppRole = "director" | "admin" | "pm" | "team";

export type ServiceType =
  | "Kitchen Renovation"
  | "Bathroom Renovation"
  | "Full Residential Renovation"
  | "Commercial Renovation"
  | "General Construction"
  | "Building Alterations"
  | "Property Maintenance"
  | "Plumbing"
  | "Carpentry"
  | "Painting"
  | "Waterproofing"
  | "Flooring"
  | "Architectural Design";

export type EnquirySource = "Website" | "Email" | "WhatsApp" | "Telephone" | "Manual" | "Referral";

export type QualificationStatus =
  | "New enquiry"
  | "Awaiting information"
  | "Requires manual review"
  | "Ready for qualification approval"
  | "Qualified"
  | "Potentially unsuitable";

export const PIPELINE_STAGES = [
  "New enquiry",
  "Awaiting information",
  "Under review",
  "Qualified",
  "Assigned to project manager",
  "Site visit scheduled",
  "Site assessment completed",
  "Quotation preparation",
  "Quotation sent",
  "Negotiation",
  "Won",
  "Lost",
] as const;
export type PipelineStage = (typeof PIPELINE_STAGES)[number];

export type Priority = "Low" | "Medium" | "High" | "Urgent";
export type PropertyType = "House" | "Apartment" | "Townhouse" | "Office" | "Retail" | "Industrial" | "Restaurant";
export type Ownership = "Confirmed" | "Tenant" | "Agent" | "Unknown";
export type TriState = "Yes" | "No" | "Unknown";

export interface Department {
  id: ID;
  name: string;
  description: string;
  services: ServiceType[];
  color: string;
  headId?: ID;
}

export interface Employee {
  id: ID;
  name: string;
  title: string;
  appRole: AppRole;
  departmentId: ID;
  email: string;
  phone: string;
  skills: string[];
  areas: string[];
  availability: "Available" | "Limited" | "Unavailable" | "On leave";
  capacity: number; // maximum concurrent active assignments (enquiries + projects)
  avatarColor: string;
}

export interface Note {
  id: ID;
  at: ISODate;
  authorId: ID;
  text: string;
}

export interface Attachment {
  id: ID;
  name: string;
  kind: "photo" | "plan" | "document";
  addedAt: ISODate;
  /** Display tint for the simulated thumbnail. */
  tint: string;
}

export interface Customer {
  id: ID;
  name: string;
  email: string;
  phone: string;
  address: string;
  suburb: string;
  type: "Residential" | "Commercial";
  company?: string;
  createdAt: ISODate;
  notes: Note[];
  documents: Attachment[];
}

export type CriterionKey =
  | "service"
  | "location"
  | "serviceArea"
  | "budget"
  | "propertyType"
  | "scope"
  | "startDate"
  | "timeline"
  | "readiness"
  | "authority"
  | "media"
  | "siteAssessment"
  | "department";

export type CriterionState = "met" | "partial" | "missing" | "concern";

export interface CriterionResult {
  key: CriterionKey;
  label: string;
  state: CriterionState;
  detail: string;
  weight: number;
  earned: number;
}

export interface Assessment {
  id: ID;
  at: ISODate;
  runById: ID;
  score: number;
  status: QualificationStatus;
  summary: string;
  provided: string[];
  missing: string[];
  concerns: string[];
  criteria: CriterionResult[];
  explanation: string;
  recommendedDepartmentId?: ID;
  supportingDepartmentId?: ID;
  recommendedAction: string;
  draftMessage: string;
  siteVisitReady: boolean;
  /** Set when the assessment was generated live by an AI model (e.g. the OpenAI model id). Seed history has none. */
  model?: string;
  recommendedPmId?: ID;
  allocationReasons?: string[];
  pmReasons?: string[];
}

export interface QualificationOverride {
  at: ISODate;
  byId: ID;
  fromStatus: QualificationStatus;
  toStatus: QualificationStatus;
  reason: string;
}

export interface Enquiry {
  id: ID;
  ref: string;
  customerId: ID;
  source: EnquirySource;
  service: ServiceType;
  message: string;
  receivedAt: ISODate;
  // captured project information (any may be missing)
  address?: string;
  suburb?: string;
  propertyType?: PropertyType;
  budgetMin?: number;
  budgetMax?: number;
  scope?: string;
  startDate?: string; // human readable e.g. "February 2027"
  completionTimeline?: string;
  ownership?: Ownership;
  photos?: TriState;
  plans?: TriState;
  structural?: TriState | "N/A";
  estimatedValue: number;
  // workflow
  status: QualificationStatus;
  stage: PipelineStage;
  priority: Priority;
  score?: number;
  assessments: Assessment[];
  overrides: QualificationOverride[];
  departmentId?: ID;
  supportingDepartmentId?: ID;
  assignedPmId?: ID;
  nextAction: string;
  nextActionDue?: ISODate;
  lastActivityAt: ISODate;
  lastCommunicationAt?: ISODate;
  firstResponseAt?: ISODate;
  qualifiedAt?: ISODate;
  archived: boolean;
  lostReason?: string;
  notes: Note[];
  attachments: Attachment[];
  projectId?: ID;
  unread?: boolean;
  demo?: "primary" | "secondary";
}

export type Channel = "Email" | "WhatsApp" | "Phone" | "Internal";

export interface Communication {
  id: ID;
  customerId: ID;
  enquiryId?: ID;
  projectId?: ID;
  channel: Channel;
  direction: "in" | "out" | "internal";
  subject?: string;
  body: string;
  at: ISODate;
  read: boolean;
  status: "sent" | "received" | "draft" | "logged";
  aiDrafted?: boolean;
  authorId?: ID;
  followUpAt?: ISODate;
}

export type AppointmentType =
  | "Site visit"
  | "Customer consultation"
  | "Internal meeting"
  | "Quotation deadline"
  | "Project milestone"
  | "Project inspection"
  | "Follow-up reminder";

export interface ChecklistItem {
  id: ID;
  label: string;
  done: boolean;
}

export interface Appointment {
  id: ID;
  type: AppointmentType;
  title: string;
  start: ISODate;
  end: ISODate;
  employeeIds: ID[];
  customerId?: ID;
  enquiryId?: ID;
  projectId?: ID;
  location: string;
  notes: string;
  status: "Scheduled" | "Tentative" | "Confirmed" | "Completed" | "Cancelled";
  checklist: ChecklistItem[];
  findings?: string;
  outcome?: "Proceed to quotation" | "Further information required" | "Not proceeding";
  overrideReason?: string;
  createdAt: ISODate;
}

export type CatalogueCategory =
  | "Labour"
  | "Demolition"
  | "Electrical"
  | "Plumbing"
  | "Carpentry"
  | "Flooring"
  | "Painting"
  | "Waterproofing"
  | "Building materials"
  | "Kitchen cabinetry"
  | "Site preparation"
  | "Transport"
  | "Equipment hire";

export interface CatalogueItem {
  id: ID;
  name: string;
  description: string;
  unit: string;
  unitCost: number;
  sellPrice: number;
  category: CatalogueCategory;
  supplier: string;
  taxable: boolean;
}

export interface QuoteLine {
  id: ID;
  itemId?: ID;
  description: string;
  category: CatalogueCategory | "Custom";
  unit: string;
  qty: number;
  unitCost: number;
  unitPrice: number;
  taxable: boolean;
}

export type QuotationStatus =
  | "Draft"
  | "Awaiting internal approval"
  | "Approved"
  | "Sent"
  | "Viewed"
  | "Accepted"
  | "Declined"
  | "Expired";

export interface QuotationRevision {
  at: ISODate;
  byId: ID;
  note: string;
  total: number;
  status: QuotationStatus;
}

export interface Quotation {
  id: ID;
  ref: string;
  enquiryId?: ID;
  customerId: ID;
  title: string;
  siteAddress: string;
  preparedById: ID;
  lines: QuoteLine[];
  markupPct: number;
  discountPct: number;
  includeVat: boolean;
  notes: string;
  terms: string;
  status: QuotationStatus;
  createdAt: ISODate;
  validUntil: ISODate;
  sentAt?: ISODate;
  viewedAt?: ISODate;
  decidedAt?: ISODate;
  lastFollowUpAt?: ISODate;
  revisions: QuotationRevision[];
  aiDrafted: boolean;
  projectId?: ID;
}

export type ProjectStatus =
  | "Planning"
  | "Awaiting commencement"
  | "In progress"
  | "On hold"
  | "Awaiting inspection"
  | "Snagging"
  | "Completed";

export interface Milestone {
  id: ID;
  name: string;
  due: ISODate;
  done: boolean;
  completedAt?: ISODate;
}

export interface Expense {
  id: ID;
  at: ISODate;
  category: "Materials" | "Labour" | "Subcontractor" | "Equipment" | "Transport" | "Other";
  description: string;
  amount: number;
  status: "Paid" | "Committed";
}

export interface ChangeOrder {
  id: ID;
  ref: string;
  description: string;
  reason: string;
  amount: number;
  timelineDays: number;
  status: "Pending" | "Approved" | "Rejected";
  createdAt: ISODate;
  createdById: ID;
}

export interface Snag {
  id: ID;
  description: string;
  location: string;
  assigneeId: ID;
  due: ISODate;
  status: "Open" | "Resolved" | "Approved";
  photo: boolean;
  createdAt: ISODate;
}

export interface Invoice {
  id: ID;
  ref: string;
  amount: number;
  issuedAt: ISODate;
  dueAt: ISODate;
  status: "Paid" | "Outstanding" | "Overdue";
}

export interface Project {
  id: ID;
  ref: string;
  name: string;
  customerId: ID;
  enquiryId?: ID;
  quotationId?: ID;
  location: string;
  suburb: string;
  pmId: ID;
  departmentId: ID;
  teamIds: ID[];
  scope: string;
  contractValue: number;
  estMaterials: number;
  estLabour: number;
  startDate: ISODate;
  endDate: ISODate;
  status: ProjectStatus;
  milestones: Milestone[];
  expenses: Expense[];
  changeOrders: ChangeOrder[];
  snags: Snag[];
  documents: Attachment[];
  photos: Attachment[];
  invoices: Invoice[];
  createdAt: ISODate;
  completedAt?: ISODate;
  siteAssessment?: string;
}

export type TaskStatus = "To do" | "In progress" | "Blocked" | "Done";

export interface Task {
  id: ID;
  title: string;
  description: string;
  assigneeId: ID;
  projectId?: ID;
  enquiryId?: ID;
  departmentId: ID;
  priority: Priority;
  dueDate: ISODate;
  status: TaskStatus;
  checklist: ChecklistItem[];
  createdAt: ISODate;
  completedAt?: ISODate;
}

export type EntityType = "enquiry" | "customer" | "quotation" | "project" | "appointment" | "task" | "automation" | "system" | "employee";

export interface EntityRef {
  type: EntityType;
  id: ID;
}

export interface Activity {
  id: ID;
  at: ISODate;
  actorId: ID | "system" | "ai";
  text: string;
  refs: EntityRef[];
  kind: "create" | "update" | "status" | "ai" | "comms" | "assign" | "schedule" | "finance" | "automation" | "note";
}

export interface AppNotification {
  id: ID;
  at: ISODate;
  title: string;
  body: string;
  kind: "enquiry" | "qualification" | "assignment" | "visit" | "quotation" | "task" | "milestone" | "automation" | "system";
  href?: string;
  read: boolean;
  forRoles?: AppRole[];
}

export interface AutomationRun {
  id: ID;
  at: ISODate;
  result: "Success" | "Skipped" | "Failed";
  detail: string;
}

export interface Automation {
  id: ID;
  key: string;
  name: string;
  description: string;
  trigger: string;
  conditions: string[];
  action: string;
  channel: "Email" | "WhatsApp" | "In-app" | "Internal";
  delayHours: number;
  requireApproval: boolean;
  enabled: boolean;
  lastRunAt?: ISODate;
  runCount: number;
  history: AutomationRun[];
}

export interface CallRecord {
  id: ID;
  callerName: string;
  phone: string;
  at: ISODate;
  durationSec: number;
  outcome: "Enquiry created" | "Callback requested" | "Information provided" | "Existing customer" | "Not suitable";
  service?: ServiceType;
  suburb?: string;
  transcript: { speaker: "AI" | "Caller"; text: string }[];
  summary: string;
  recommendedAction: string;
  enquiryId?: ID;
}

export interface Integration {
  id: ID;
  name: string;
  category: "Enquiry capture" | "Messaging" | "Email" | "Calendar" | "Accounting" | "Documents" | "Telephony";
  description: string;
  benefits: string[];
  status: "Not connected" | "Simulated" | "Planned";
  config: Record<string, string>;
}

export interface MessageTemplate {
  id: ID;
  name: string;
  kind: "acknowledgement" | "missing-info" | "visit-confirmation" | "quote-follow-up" | "progress-update" | "completion" | "custom";
  body: string;
}

export interface Settings {
  company: {
    name: string;
    phone: string;
    email: string;
    address: string;
    hours: string;
    serviceAreas: string[];
    primaryColor: string;
    accentColor: string;
  };
  qualification: {
    weights: Record<CriterionKey, number>;
    qualifiedThreshold: number;
    reviewThreshold: number;
    siteVisitMinScore: number;
    requireAuthorityForVisit: boolean;
    requireBudgetForVisit: boolean;
    restrictToServiceAreas: boolean;
    budgetGuidelines: Partial<Record<ServiceType, number>>;
    questions: { id: ID; text: string; required: boolean }[];
  };
  comms: {
    signature: string;
    followUpDays: number;
    quoteFollowUpDays: number;
    templates: MessageTemplate[];
    notify: Record<AppNotification["kind"], boolean>;
  };
  finance: {
    currency: string;
    vatRate: number;
    defaultMarkup: number;
    quoteValidityDays: number;
    defaultTerms: string;
  };
  permissions: Record<AppRole, { modules: string[]; approveQuotes: boolean; assign: boolean; viewFinance: boolean; admin: boolean }>;
  demo: { guidance: boolean };
}

export interface DemoState {
  active: boolean;
  step: number;
  hidden: boolean;
}

export interface SessionState {
  loggedIn: boolean;
  role: AppRole;
  userId: ID;
  remember: boolean;
}

export interface DataState {
  seededAt: ISODate;
  departments: Department[];
  employees: Employee[];
  customers: Customer[];
  enquiries: Enquiry[];
  communications: Communication[];
  appointments: Appointment[];
  catalogue: CatalogueItem[];
  quotations: Quotation[];
  projects: Project[];
  tasks: Task[];
  activities: Activity[];
  notifications: AppNotification[];
  automations: Automation[];
  calls: CallRecord[];
  integrations: Integration[];
  settings: Settings;
  /** Monthly history (before the live dataset) used for trend charts. */
  history: { month: string; enquiries: number; qualified: number; won: number; revenue: number; quotes: number; accepted: number }[];
  counters: { enquiry: number; quotation: number; project: number; changeOrder: number };
}
