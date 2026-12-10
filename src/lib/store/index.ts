"use client";
// Central application store. All modules read and write through here so every
// calculation (dashboards, workloads, finance, reports) stays consistent.
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { immer } from "zustand/middleware/immer";
import type {
  Activity, AppNotification, AppRole, Appointment, Assessment, Automation, CallRecord, CatalogueItem, ChangeOrder,
  Channel, Customer, DataState, DemoState, Department, Employee, EntityRef, Enquiry, Expense, ID,
  Integration, Milestone, PipelineStage, Project, QualificationStatus, Quotation, QuotationStatus, SessionState,
  Settings, Snag, Task,
} from "@/lib/types";
import { buildSeed, DEMO_USERS, makeMichael, makeSarah, MILESTONE_NAMES, SCHEMA_VERSION, att } from "@/lib/data/seed";
import { stageForStatus } from "@/lib/engines/qualification";
import type { Extracted } from "@/lib/engines/extraction";
import { simulateCustomerReply } from "@/lib/engines/communications";
import { quoteTotals } from "@/lib/engines/quotation";
import { SERVICE_VALUE } from "@/lib/data/reference";
import { uid } from "@/lib/utils";

export type NewEnquiryInput = {
  customerId?: ID;
  customer?: Pick<Customer, "name" | "email" | "phone" | "type"> & Partial<Pick<Customer, "company" | "address" | "suburb">>;
} & Pick<Enquiry, "source" | "service" | "message" | "priority"> &
  Partial<Pick<Enquiry, "suburb" | "address" | "propertyType" | "budgetMin" | "budgetMax" | "startDate" | "ownership" | "photos" | "plans" | "scope" | "estimatedValue">>;

interface Actions {
  // session & demo
  login: (role?: AppRole, remember?: boolean) => void;
  logout: () => void;
  switchRole: (role: AppRole) => void;
  startDemo: () => void;
  setDemoStep: (step: number) => void;
  setDemoHidden: (hidden: boolean) => void;
  exitDemo: () => void;
  resetScenario: (opts?: { includeSarah?: boolean }) => void;
  receiveSarah: () => ID;
  loadSecondaryScenario: () => void;
  resetAll: () => void;
  clearActivity: () => void;
  // enquiries
  createEnquiry: (input: NewEnquiryInput) => ID;
  updateEnquiry: (id: ID, patch: Partial<Enquiry>, logText?: string) => void;
  archiveEnquiry: (id: ID, archived: boolean) => void;
  addEnquiryNote: (id: ID, text: string) => void;
  markEnquiryRead: (id: ID) => void;
  /** Record an AI assessment (produced via OpenAI) against an enquiry. */
  applyAssessment: (id: ID, ev: Omit<Assessment, "id" | "at" | "runById">) => Assessment | undefined;
  overrideQualification: (id: ID, status: QualificationStatus, reason: string) => void;
  approveQualification: (id: ID) => void;
  assignEnquiry: (id: ID, a: { departmentId: ID; supportingDepartmentId?: ID; pmId: ID; overrideReason?: string }) => void;
  moveStage: (id: ID, stage: PipelineStage, extra?: { lostReason?: string }) => void;
  // communications
  sendMessage: (m: { customerId: ID; enquiryId?: ID; projectId?: ID; channel: Channel; subject?: string; body: string; aiDrafted?: boolean; followUpDays?: number }) => ID;
  /** Demonstration only: add a simulated customer reply to the conversation. */
  receiveSimulatedReply: (enquiryId: ID) => { body: string; messageId: ID } | undefined;
  /** Apply fields extracted by AI from a customer message. */
  applyExtraction: (enquiryId: ID, fields: Extracted, extracted: string[], model: string) => void;
  simulateGenericReply: (customerId: ID, projectId?: ID) => void;
  markCommsRead: (ids: ID[]) => void;
  markCommsUnread: (ids: ID[]) => void;
  // appointments
  createAppointment: (a: Omit<Appointment, "id" | "createdAt" | "checklist"> & { checklist?: Appointment["checklist"] }) => ID;
  updateAppointment: (id: ID, patch: Partial<Appointment>, logText?: string) => void;
  completeSiteVisit: (id: ID, r: { findings: string; outcome: NonNullable<Appointment["outcome"]>; checklist: Appointment["checklist"] }) => void;
  // quotations
  createQuotation: (q: Omit<Quotation, "id" | "ref" | "createdAt" | "revisions" | "status" | "validUntil"> & { status?: QuotationStatus }) => ID;
  updateQuotation: (id: ID, patch: Partial<Quotation>, revisionNote?: string) => void;
  setQuoteStatus: (id: ID, status: QuotationStatus, note?: string) => void;
  followUpQuote: (id: ID) => void;
  // projects
  createProjectFromEnquiry: (enquiryId: ID) => ID | undefined;
  updateProject: (id: ID, patch: Partial<Project>, logText?: string) => void;
  toggleMilestone: (projectId: ID, milestoneId: ID) => void;
  upsertMilestone: (projectId: ID, m: Partial<Milestone> & { name: string; due: string }) => void;
  removeMilestone: (projectId: ID, milestoneId: ID) => void;
  upsertExpense: (projectId: ID, e: Partial<Expense> & Omit<Expense, "id">) => void;
  removeExpense: (projectId: ID, expenseId: ID) => void;
  addChangeOrder: (projectId: ID, c: Pick<ChangeOrder, "description" | "reason" | "amount" | "timelineDays">) => void;
  setChangeOrderStatus: (projectId: ID, coId: ID, status: ChangeOrder["status"]) => void;
  addSnag: (projectId: ID, s: Omit<Snag, "id" | "createdAt" | "status">) => void;
  setSnagStatus: (projectId: ID, snagId: ID, status: Snag["status"]) => void;
  addProjectPhoto: (projectId: ID, name: string) => void;
  // tasks
  createTask: (t: Omit<Task, "id" | "createdAt" | "status" | "checklist"> & Partial<Pick<Task, "status" | "checklist">>) => ID;
  updateTask: (id: ID, patch: Partial<Task>) => void;
  setTaskStatus: (id: ID, status: Task["status"]) => void;
  toggleTaskChecklist: (id: ID, itemId: ID) => void;
  // customers / team
  createCustomer: (c: Omit<Customer, "id" | "createdAt" | "notes" | "documents">) => ID;
  updateCustomer: (id: ID, patch: Partial<Customer>) => void;
  addCustomerNote: (id: ID, text: string) => void;
  upsertEmployee: (e: Partial<Employee> & Pick<Employee, "name" | "title" | "departmentId" | "appRole">) => ID;
  upsertDepartment: (d: Partial<Department> & Pick<Department, "name">) => ID;
  // notifications / automations / misc
  markNotificationRead: (id: ID) => void;
  markAllNotificationsRead: () => void;
  updateAutomation: (id: ID, patch: Partial<Automation>) => void;
  runAutomation: (id: ID) => string;
  createAutomation: (a: Pick<Automation, "name" | "description" | "trigger" | "conditions" | "action" | "channel" | "delayHours" | "requireApproval">) => ID;
  addCall: (c: Omit<CallRecord, "id">, createEnquiry?: NewEnquiryInput) => { callId: ID; enquiryId?: ID };
  updateIntegration: (id: ID, patch: Partial<Integration>) => void;
  updateSettings: (fn: (s: Settings) => void) => void;
  upsertCatalogueItem: (c: Partial<CatalogueItem> & Omit<CatalogueItem, "id">) => void;
  removeCatalogueItem: (id: ID) => void;
}

export type AppState = DataState & { session: SessionState; demo: DemoState } & Actions;

const now = () => new Date().toISOString();

function initialSession(): SessionState {
  return { loggedIn: false, role: "admin", userId: DEMO_USERS.admin, remember: false };
}

function freshData(): DataState {
  return buildSeed(new Date());
}

type Draft = AppState;

function logTo(s: Draft, text: string, refs: EntityRef[], kind: Activity["kind"], actor?: Activity["actorId"]) {
  s.activities.unshift({ id: uid("act"), at: now(), actorId: actor ?? s.session.userId, text, refs, kind });
  if (s.activities.length > 1500) s.activities.length = 1500;
}

function notifyTo(s: Draft, n: Omit<AppNotification, "id" | "at" | "read">) {
  if (s.settings.comms.notify[n.kind] === false) return;
  s.notifications.unshift({ id: uid("ntf"), at: now(), read: false, ...n });
  if (s.notifications.length > 200) s.notifications.length = 200;
}

function automationRan(s: Draft, key: string, detail: string) {
  const a = s.automations.find((x) => x.key === key);
  if (!a || !a.enabled) return false;
  a.runCount += 1;
  a.lastRunAt = now();
  a.history.unshift({ id: uid("run"), at: now(), result: "Success", detail });
  if (a.history.length > 30) a.history.length = 30;
  return true;
}

function nextRef(s: Draft, kind: "enquiry" | "quotation" | "project") {
  const n = s.counters[kind]++;
  if (kind === "enquiry") return `ENQ-2026-${String(n).padStart(4, "0")}`;
  if (kind === "quotation") return `Q-2026-${n}`;
  return `PRJ-2026-${String(n).padStart(3, "0")}`;
}

function parseStart(start?: string): Date {
  const d = new Date();
  if (!start) return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 21);
  const m = start.match(/(January|February|March|April|May|June|July|August|September|October|November|December)\s*(20\d\d)?/i);
  if (m) {
    const month = new Date(`${m[1]} 1, 2000`).getMonth();
    const year = m[2] ? Number(m[2]) : month < d.getMonth() ? d.getFullYear() + 1 : d.getFullYear();
    return new Date(year, month, /early/i.test(start) ? 1 : /late/i.test(start) ? 20 : 1);
  }
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 14);
}

/** Remove every record linked to a scenario customer. */
function purgeCustomer(s: Draft, customerId: ID) {
  const enqIds = new Set(s.enquiries.filter((e) => e.customerId === customerId).map((e) => e.id));
  const prjIds = new Set(s.projects.filter((p) => p.customerId === customerId).map((p) => p.id));
  const quoIds = new Set(s.quotations.filter((q) => q.customerId === customerId).map((q) => q.id));
  const aptIds = new Set(s.appointments.filter((a) => a.customerId === customerId || (a.enquiryId && enqIds.has(a.enquiryId))).map((a) => a.id));
  s.enquiries = s.enquiries.filter((e) => !enqIds.has(e.id));
  s.projects = s.projects.filter((p) => !prjIds.has(p.id));
  s.quotations = s.quotations.filter((q) => !quoIds.has(q.id));
  s.appointments = s.appointments.filter((a) => !aptIds.has(a.id));
  s.communications = s.communications.filter((c) => c.customerId !== customerId);
  s.tasks = s.tasks.filter((t) => !(t.enquiryId && enqIds.has(t.enquiryId)) && !(t.projectId && prjIds.has(t.projectId)));
  s.customers = s.customers.filter((c) => c.id !== customerId);
  const linked = (refs: EntityRef[]) => refs.some((r) => r.id === customerId || enqIds.has(r.id) || prjIds.has(r.id) || quoIds.has(r.id) || aptIds.has(r.id));
  s.activities = s.activities.filter((a) => !linked(a.refs));
  s.notifications = s.notifications.filter((n) => ![...enqIds, ...prjIds, ...quoIds, ...aptIds].some((id) => n.href?.includes(id)));
}

/**
 * localStorage wrapper that discards unreadable data. If the saved JSON is
 * corrupt, the entry is removed and the app starts from a fresh seed instead
 * of failing to load.
 */
const safeLocalStorage = {
  getItem: (name: string) => {
    if (typeof window === "undefined") return null;
    const raw = window.localStorage.getItem(name);
    if (raw === null) return null;
    try {
      JSON.parse(raw);
      return raw;
    } catch {
      window.localStorage.removeItem(name);
      return null;
    }
  },
  setItem: (name: string, value: string) => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      // Storage full or unavailable — keep working in memory.
    }
  },
  removeItem: (name: string) => window.localStorage.removeItem(name),
};

export const useApp = create<AppState>()(
  persist(
    immer((set, get) => ({
      ...freshData(),
      session: initialSession(),
      demo: { active: false, step: 0, hidden: false },

      // ── Session & demo ───────────────────────────────────────────────
      login: (role = "admin", remember = false) =>
        set((s) => {
          s.session = { loggedIn: true, role, userId: DEMO_USERS[role], remember };
        }),
      logout: () =>
        set((s) => {
          s.session.loggedIn = false;
          s.demo.active = false;
        }),
      switchRole: (role) =>
        set((s) => {
          s.session.role = role;
          s.session.userId = DEMO_USERS[role];
        }),
      startDemo: () => {
        get().resetScenario({ includeSarah: false });
        set((s) => {
          s.demo = { active: true, step: 0, hidden: false };
          s.session.role = "admin";
          s.session.userId = DEMO_USERS.admin;
        });
      },
      setDemoStep: (step) => set((s) => void (s.demo.step = step)),
      setDemoHidden: (hidden) => set((s) => void (s.demo.hidden = hidden)),
      exitDemo: () => set((s) => void (s.demo = { active: false, step: 0, hidden: false })),
      resetScenario: (opts) =>
        set((s) => {
          purgeCustomer(s, "cus-sarah");
          purgeCustomer(s, "cus-michael");
          const d = new Date();
          const m = makeMichael(d);
          s.customers.push(m.customer);
          s.enquiries.push(m.enquiry);
          logTo(s, "Enquiry received via WhatsApp", [{ type: "enquiry", id: m.enquiry.id }, { type: "customer", id: m.customer.id }], "create", "system");
          if (opts?.includeSarah !== false) {
            const x = makeSarah(d);
            s.customers.push(x.customer);
            s.enquiries.push(x.enquiry);
            logTo(s, "Enquiry received via Website contact form", [{ type: "enquiry", id: x.enquiry.id }, { type: "customer", id: x.customer.id }], "create", "system");
          }
        }),
      receiveSarah: () => {
        set((s) => {
          purgeCustomer(s, "cus-sarah");
          const x = makeSarah(new Date());
          x.enquiry.receivedAt = x.customer.createdAt = x.enquiry.lastActivityAt = now();
          s.customers.push(x.customer);
          s.enquiries.push(x.enquiry);
          logTo(s, "Enquiry received via Website contact form", [{ type: "enquiry", id: x.enquiry.id }, { type: "customer", id: x.customer.id }], "create", "system");
          notifyTo(s, { title: "New website enquiry", body: "Sarah Mitchell — Kitchen Renovation", kind: "enquiry", href: "/enquiries/enq-sarah" });
          if (automationRan(s, "auto-ack", "Acknowledgement prepared for Sarah Mitchell (simulated — not sent)")) {
            logTo(s, "Automation: acknowledgement prepared (simulated)", [{ type: "enquiry", id: "enq-sarah" }], "automation", "system");
          }
        });
        return "enq-sarah";
      },
      loadSecondaryScenario: () =>
        set((s) => {
          purgeCustomer(s, "cus-michael");
          const m = makeMichael(new Date());
          s.customers.push(m.customer);
          s.enquiries.push(m.enquiry);
          logTo(s, "Enquiry received via WhatsApp", [{ type: "enquiry", id: m.enquiry.id }, { type: "customer", id: m.customer.id }], "create", "system");
        }),
      resetAll: () =>
        set((s) => {
          const fresh = freshData();
          Object.assign(s, fresh);
          s.demo = { active: false, step: 0, hidden: false };
        }),
      clearActivity: () =>
        set((s) => {
          s.activities = [];
          s.notifications = [];
        }),

      // ── Enquiries ────────────────────────────────────────────────────
      createEnquiry: (input) => {
        const id = uid("enq");
        set((s) => {
          let customerId = input.customerId;
          if (!customerId && input.customer) {
            customerId = uid("cus");
            s.customers.push({ id: customerId, address: "", suburb: input.suburb ?? "", ...input.customer, createdAt: now(), notes: [], documents: [] });
            logTo(s, "Customer record created", [{ type: "customer", id: customerId }], "create");
          }
          if (!customerId) throw new Error("Customer required");
          const [lo, hi] = SERVICE_VALUE[input.service];
          const e: Enquiry = {
            id,
            ref: nextRef(s, "enquiry"),
            customerId,
            source: input.source,
            service: input.service,
            message: input.message,
            receivedAt: now(),
            suburb: input.suburb,
            address: input.address,
            propertyType: input.propertyType,
            budgetMin: input.budgetMin,
            budgetMax: input.budgetMax,
            startDate: input.startDate,
            ownership: input.ownership,
            photos: input.photos,
            plans: input.plans,
            scope: input.scope,
            estimatedValue: input.estimatedValue ?? (input.budgetMin && input.budgetMax ? Math.round((input.budgetMin + input.budgetMax) / 2) : Math.round((lo + hi) / 2 / 5000) * 5000),
            status: "New enquiry",
            stage: "New enquiry",
            priority: input.priority,
            assessments: [],
            overrides: [],
            nextAction: "Run AI qualification assessment",
            lastActivityAt: now(),
            archived: false,
            notes: [],
            attachments: [],
            unread: true,
          };
          s.enquiries.push(e);
          logTo(s, `Enquiry ${e.ref} created (${e.source})`, [{ type: "enquiry", id }, { type: "customer", id: customerId }], "create");
          notifyTo(s, { title: `New ${e.source.toLowerCase()} enquiry`, body: `${s.customers.find((c) => c.id === customerId)?.name} — ${e.service}`, kind: "enquiry", href: `/enquiries/${id}` });
          if (automationRan(s, "auto-ack", `Acknowledgement prepared for ${e.ref} (simulated — not sent)`))
            logTo(s, "Automation: acknowledgement prepared (simulated)", [{ type: "enquiry", id }], "automation", "system");
        });
        return id;
      },
      updateEnquiry: (id, patch, logText) =>
        set((s) => {
          const e = s.enquiries.find((x) => x.id === id);
          if (!e) return;
          Object.assign(e, patch, { lastActivityAt: now() });
          logTo(s, logText ?? "Enquiry details updated", [{ type: "enquiry", id }, { type: "customer", id: e.customerId }], "update");
        }),
      archiveEnquiry: (id, archived) =>
        set((s) => {
          const e = s.enquiries.find((x) => x.id === id);
          if (!e) return;
          e.archived = archived;
          logTo(s, archived ? "Enquiry archived" : "Enquiry restored", [{ type: "enquiry", id }], "status");
        }),
      addEnquiryNote: (id, text) =>
        set((s) => {
          const e = s.enquiries.find((x) => x.id === id);
          if (!e) return;
          e.notes.unshift({ id: uid("note"), at: now(), authorId: s.session.userId, text });
          e.lastActivityAt = now();
          logTo(s, "Internal note added", [{ type: "enquiry", id }], "note");
        }),
      markEnquiryRead: (id) =>
        set((s) => {
          const e = s.enquiries.find((x) => x.id === id);
          if (e?.unread) e.unread = false;
        }),
      applyAssessment: (id, ev) => {
        let result: Assessment | undefined;
        set((s) => {
          const e = s.enquiries.find((x) => x.id === id);
          if (!e) return;
          const customer = s.customers.find((c) => c.id === e.customerId);
          const prev = e.score;
          const a: Assessment = { id: uid("asm"), at: now(), runById: s.session.userId, ...ev };
          e.assessments.push(a);
          e.score = a.score;
          e.status = a.status;
          e.stage = stageForStatus(a.status, e.stage);
          e.unread = false;
          e.lastActivityAt = now();
          if (!e.departmentId && a.status !== "Awaiting information") e.departmentId = a.recommendedDepartmentId;
          e.nextAction =
            a.status === "Ready for qualification approval" ? "Approve qualification and allocate project manager"
            : a.status === "Requires manual review" ? "Staff review of qualification"
            : a.status === "Potentially unsuitable" ? "Manual review — confirm suitability"
            : a.status === "Qualified" ? e.nextAction
            : "Request missing information from customer";
          logTo(s, `AI qualification assessment completed (${a.model ?? "AI"}) — score ${a.score}/100${prev !== undefined ? ` (previously ${prev})` : ""} · ${a.status}`, [{ type: "enquiry", id }], "ai", "ai");
          notifyTo(s, { title: "Qualification assessment completed", body: `${customer?.name} — ${a.score}/100 · ${a.status}`, kind: "qualification", href: `/enquiries/${id}` });
          if (a.missing.length && automationRan(s, "auto-missing", `Missing-information request drafted for ${e.ref}`)) {
            logTo(s, "Automation: missing-information request drafted for review", [{ type: "enquiry", id }], "automation", "system");
          }
          if (a.status === "Ready for qualification approval") automationRan(s, "auto-allocate", `Department & PM recommendation prepared for ${e.ref}`);
          result = JSON.parse(JSON.stringify(a));
        });
        return result;
      },
      overrideQualification: (id, status, reason) =>
        set((s) => {
          const e = s.enquiries.find((x) => x.id === id);
          if (!e) return;
          e.overrides.push({ at: now(), byId: s.session.userId, fromStatus: e.status, toStatus: status, reason });
          logTo(s, `Qualification overridden: ${e.status} → ${status}. Reason: ${reason}`, [{ type: "enquiry", id }], "status");
          e.status = status;
          if (status === "Qualified") {
            e.qualifiedAt = now();
            if (["New enquiry", "Awaiting information", "Under review"].includes(e.stage)) e.stage = "Qualified";
          } else e.stage = stageForStatus(status, e.stage === "Qualified" ? "Under review" : e.stage);
          e.lastActivityAt = now();
        }),
      approveQualification: (id) =>
        set((s) => {
          const e = s.enquiries.find((x) => x.id === id);
          if (!e) return;
          e.status = "Qualified";
          e.qualifiedAt = now();
          if (["New enquiry", "Awaiting information", "Under review"].includes(e.stage)) e.stage = "Qualified";
          e.nextAction = e.assignedPmId ? "Schedule site visit" : "Allocate project manager";
          e.lastActivityAt = now();
          logTo(s, "Qualification approved by staff", [{ type: "enquiry", id }], "status");
        }),
      assignEnquiry: (id, a) =>
        set((s) => {
          const e = s.enquiries.find((x) => x.id === id);
          if (!e) return;
          const pm = s.employees.find((x) => x.id === a.pmId);
          e.departmentId = a.departmentId;
          e.supportingDepartmentId = a.supportingDepartmentId;
          e.assignedPmId = a.pmId;
          const idx = (st: PipelineStage) => ["New enquiry", "Awaiting information", "Under review", "Qualified"].indexOf(st);
          if (idx(e.stage) >= 0) e.stage = "Assigned to project manager";
          e.nextAction = "Schedule site visit";
          e.lastActivityAt = now();
          const dep = s.departments.find((d) => d.id === a.departmentId)?.name;
          const sup = s.departments.find((d) => d.id === a.supportingDepartmentId)?.name;
          logTo(s, `Allocated to ${dep}${sup ? ` (support: ${sup})` : ""} — project manager ${pm?.name}${a.overrideReason ? `. Override reason: ${a.overrideReason}` : ""}`, [{ type: "enquiry", id }, { type: "employee", id: a.pmId }], "assign");
          notifyTo(s, { title: "Enquiry assigned", body: `${e.ref} assigned to ${pm?.name}`, kind: "assignment", href: `/enquiries/${id}` });
        }),
      moveStage: (id, stage, extra) =>
        set((s) => {
          const e = s.enquiries.find((x) => x.id === id);
          if (!e || e.stage === stage) return;
          const from = e.stage;
          e.stage = stage;
          e.lastActivityAt = now();
          if (stage === "Lost") {
            e.lostReason = extra?.lostReason ?? e.lostReason ?? "Not specified";
            e.nextAction = "Closed — lost";
          }
          if (stage === "Won") e.nextAction = e.projectId ? "Converted to project" : "Create project";
          if (stage === "Qualified" && e.status !== "Qualified") {
            e.status = "Qualified";
            e.qualifiedAt = now();
          }
          logTo(s, `Pipeline stage changed: ${from} → ${stage}${stage === "Lost" ? ` (${e.lostReason})` : ""}`, [{ type: "enquiry", id }], "status");
        }),

      // ── Communications ───────────────────────────────────────────────
      sendMessage: (m) => {
        const id = uid("msg");
        set((s) => {
          const internal = m.channel === "Internal";
          s.communications.unshift({
            id, customerId: m.customerId, enquiryId: m.enquiryId, projectId: m.projectId, channel: m.channel, direction: internal ? "internal" : "out", subject: m.subject, body: m.body, at: now(), read: true,
            status: internal ? "logged" : "sent", aiDrafted: m.aiDrafted, authorId: s.session.userId,
            followUpAt: m.followUpDays ? new Date(Date.now() + m.followUpDays * 864e5).toISOString() : undefined,
          });
          const refs: EntityRef[] = [{ type: "customer", id: m.customerId }];
          if (m.enquiryId) refs.push({ type: "enquiry", id: m.enquiryId });
          if (m.projectId) refs.push({ type: "project", id: m.projectId });
          logTo(s, internal ? "Internal note logged" : `${m.channel} message sent to customer (simulated)`, refs, "comms");
          const e = m.enquiryId ? s.enquiries.find((x) => x.id === m.enquiryId) : undefined;
          if (e && !internal) {
            e.lastCommunicationAt = now();
            e.firstResponseAt = e.firstResponseAt ?? now();
            e.lastActivityAt = now();
            if (e.status === "Awaiting information" || (e.status === "New enquiry" && e.assessments.length)) {
              if (e.stage === "New enquiry" || e.stage === "Under review") e.stage = "Awaiting information";
              e.status = "Awaiting information";
              e.nextAction = "Awaiting customer reply";
              e.nextActionDue = new Date(Date.now() + s.settings.comms.followUpDays * 864e5).toISOString();
            }
          }
          if (!internal) notifyTo(s, { title: "Message sent", body: `${m.channel} to ${s.customers.find((c) => c.id === m.customerId)?.name} (simulated)`, kind: "system", href: m.enquiryId ? `/enquiries/${m.enquiryId}` : m.projectId ? `/projects/${m.projectId}` : "/communications" });
        });
        return id;
      },
      receiveSimulatedReply: (enquiryId) => {
        let out: { body: string; messageId: ID } | undefined;
        set((s) => {
          const e = s.enquiries.find((x) => x.id === enquiryId);
          if (!e) return;
          const c = s.customers.find((x) => x.id === e.customerId);
          const lastOut = s.communications.find((m) => m.enquiryId === enquiryId && m.direction === "out");
          const body = simulateCustomerReply(e as Enquiry, c as Customer, s.settings as Settings);
          const messageId = uid("msg");
          s.communications.unshift({ id: messageId, customerId: e.customerId, enquiryId, channel: lastOut?.channel === "WhatsApp" ? "WhatsApp" : "Email", direction: "in", subject: lastOut?.subject ? `Re: ${lastOut.subject}` : undefined, body, at: now(), read: false, status: "received" });
          e.lastCommunicationAt = now();
          e.lastActivityAt = now();
          e.unread = true;
          logTo(s, "Customer reply received (simulated customer)", [{ type: "enquiry", id: enquiryId }, { type: "customer", id: e.customerId }], "comms", "system");
          notifyTo(s, { title: "Customer replied", body: `${c?.name} replied to your information request`, kind: "enquiry", href: `/enquiries/${enquiryId}` });
          out = { body, messageId };
        });
        return out;
      },
      applyExtraction: (enquiryId, x, extracted, model) =>
        set((s) => {
          const e = s.enquiries.find((x) => x.id === enquiryId);
          if (!e) return;
          const c = s.customers.find((x) => x.id === e.customerId);
          Object.assign(e, x);
          if (x.photos === "Yes" && !e.attachments.some((a) => a.kind === "photo")) {
            e.attachments.push(att(uid("att"), "site-photo-1.jpg", "photo", now(), 0), att(uid("att"), "site-photo-2.jpg", "photo", now(), 1), att(uid("att"), "site-photo-3.jpg", "photo", now(), 2));
          }
          if (c) {
            if (x.address && !c.address) c.address = x.address;
            if (x.suburb) c.suburb = x.suburb;
          }
          if (x.budgetMin && x.budgetMax) e.estimatedValue = Math.round((x.budgetMin + x.budgetMax) / 2);
          e.lastActivityAt = now();
          e.nextAction = "Customer replied — re-run qualification assessment";
          e.nextActionDue = undefined;
          logTo(s, `AI (${model}) extracted ${extracted.length} fields from the customer's reply: ${extracted.join("; ")}`, [{ type: "enquiry", id: enquiryId }], "ai", "ai");
        }),
      simulateGenericReply: (customerId, projectId) =>
        set((s) => {
          const c = s.customers.find((x) => x.id === customerId);
          const last = s.communications.find((m) => m.customerId === customerId && m.direction === "out");
          s.communications.unshift({ id: uid("msg"), customerId, projectId: projectId ?? last?.projectId, enquiryId: last?.enquiryId, channel: last?.channel === "WhatsApp" ? "WhatsApp" : "Email", direction: "in", body: `Thanks for the update — that all sounds good. ${c?.name.split(" ")[0] ?? ""}`, at: now(), read: false, status: "received" });
          logTo(s, "Customer reply received (simulated)", [{ type: "customer", id: customerId }], "comms", "system");
        }),
      markCommsRead: (ids) =>
        set((s) => {
          for (const m of s.communications) if (ids.includes(m.id)) m.read = true;
        }),
      markCommsUnread: (ids) =>
        set((s) => {
          for (const m of s.communications) if (ids.includes(m.id)) m.read = false;
        }),

      // ── Appointments ─────────────────────────────────────────────────
      createAppointment: (a) => {
        const id = uid("apt");
        set((s) => {
          const apt: Appointment = { checklist: [], ...a, id, createdAt: now() };
          s.appointments.push(apt);
          const refs: EntityRef[] = [{ type: "appointment", id }];
          if (a.enquiryId) refs.push({ type: "enquiry", id: a.enquiryId });
          if (a.projectId) refs.push({ type: "project", id: a.projectId });
          if (a.customerId) refs.push({ type: "customer", id: a.customerId });
          const when = new Date(a.start).toLocaleString("en-ZA", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });
          logTo(s, `${a.type} ${a.status === "Tentative" ? "saved as tentative" : "booked"} for ${when}${a.overrideReason ? ` — qualification override: ${a.overrideReason}` : ""}`, refs, "schedule");
          if (a.enquiryId && a.type === "Site visit") {
            const e = s.enquiries.find((x) => x.id === a.enquiryId);
            if (e && a.status !== "Tentative") {
              const order = ["New enquiry", "Awaiting information", "Under review", "Qualified", "Assigned to project manager"];
              if (order.includes(e.stage)) e.stage = "Site visit scheduled";
              e.nextAction = "Attend site visit";
              e.nextActionDue = a.start;
            } else if (e) e.nextAction = "Tentative site visit — confirm once qualified";
            if (e) e.lastActivityAt = now();
          }
          if (a.type === "Site visit") notifyTo(s, { title: a.status === "Tentative" ? "Tentative site visit saved" : "Site visit booked", body: `${a.title} · ${when}`, kind: "visit", href: `/site-visits/${id}` });
        });
        return id;
      },
      updateAppointment: (id, patch, logText) =>
        set((s) => {
          const a = s.appointments.find((x) => x.id === id);
          if (!a) return;
          Object.assign(a, patch);
          const refs: EntityRef[] = [{ type: "appointment", id }];
          if (a.enquiryId) refs.push({ type: "enquiry", id: a.enquiryId });
          if (a.projectId) refs.push({ type: "project", id: a.projectId });
          logTo(s, logText ?? `${a.type} updated`, refs, "schedule");
          if (patch.status === "Confirmed" && a.enquiryId) {
            const e = s.enquiries.find((x) => x.id === a.enquiryId);
            if (e && ["New enquiry", "Awaiting information", "Under review", "Qualified", "Assigned to project manager"].includes(e.stage)) e.stage = "Site visit scheduled";
          }
        }),
      completeSiteVisit: (id, r) =>
        set((s) => {
          const a = s.appointments.find((x) => x.id === id);
          if (!a) return;
          a.status = "Completed";
          a.findings = r.findings;
          a.outcome = r.outcome;
          a.checklist = r.checklist;
          const e = a.enquiryId ? s.enquiries.find((x) => x.id === a.enquiryId) : undefined;
          if (e) {
            if (r.outcome === "Proceed to quotation") {
              e.stage = "Site assessment completed";
              e.nextAction = "Prepare quotation";
            } else if (r.outcome === "Further information required") {
              e.nextAction = "Obtain further information from customer";
            } else {
              e.stage = "Lost";
              e.lostReason = "Not proceeding after site visit";
            }
            e.scope = e.scope ?? `${e.service}: ${r.findings}`;
            e.lastActivityAt = now();
          }
          logTo(s, `Site visit completed — ${r.outcome}`, [{ type: "appointment", id }, ...(e ? [{ type: "enquiry" as const, id: e.id }] : [])], "status");
          notifyTo(s, { title: "Site visit completed", body: `${a.title} — ${r.outcome}`, kind: "visit", href: e ? `/enquiries/${e.id}` : `/site-visits/${id}` });
        }),

      // ── Quotations ───────────────────────────────────────────────────
      createQuotation: (q) => {
        const id = uid("quo");
        set((s) => {
          const status = q.status ?? "Draft";
          const quote: Quotation = {
            ...q,
            id,
            ref: nextRef(s, "quotation"),
            status,
            createdAt: now(),
            validUntil: new Date(Date.now() + s.settings.finance.quoteValidityDays * 864e5).toISOString(),
            revisions: [],
          };
          quote.revisions.push({ at: now(), byId: s.session.userId, note: q.aiDrafted ? "AI draft generated from catalogue — requires staff review" : "Draft created", total: quoteTotals(quote, s.settings.finance.vatRate).total, status });
          s.quotations.push(quote);
          if (q.enquiryId) {
            const e = s.enquiries.find((x) => x.id === q.enquiryId);
            if (e && !["Quotation sent", "Negotiation", "Won", "Lost"].includes(e.stage)) {
              e.stage = "Quotation preparation";
              e.nextAction = "Finalise quotation for approval";
              e.lastActivityAt = now();
            }
          }
          logTo(s, `Quotation ${quote.ref} created${q.aiDrafted ? " (AI draft)" : ""}`, [{ type: "quotation", id }, { type: "customer", id: q.customerId }, ...(q.enquiryId ? [{ type: "enquiry" as const, id: q.enquiryId }] : [])], "create");
        });
        return id;
      },
      updateQuotation: (id, patch, revisionNote) =>
        set((s) => {
          const q = s.quotations.find((x) => x.id === id);
          if (!q) return;
          Object.assign(q, patch);
          if (revisionNote) {
            q.revisions.push({ at: now(), byId: s.session.userId, note: revisionNote, total: quoteTotals(q, s.settings.finance.vatRate).total, status: q.status });
            logTo(s, `Quotation ${q.ref}: ${revisionNote}`, [{ type: "quotation", id }], "update");
          }
          if (q.enquiryId) {
            const e = s.enquiries.find((x) => x.id === q.enquiryId);
            if (e && !["Won", "Lost"].includes(e.stage)) e.estimatedValue = Math.round(quoteTotals(q, s.settings.finance.vatRate).net);
          }
        }),
      setQuoteStatus: (id, status, note) =>
        set((s) => {
          const q = s.quotations.find((x) => x.id === id);
          if (!q) return;
          const t = quoteTotals(q, s.settings.finance.vatRate);
          q.status = status;
          if (status === "Sent") q.sentAt = now();
          if (status === "Viewed") q.viewedAt = now();
          if (status === "Accepted" || status === "Declined") q.decidedAt = now();
          const label: Record<QuotationStatus, string> = {
            Draft: "Returned to draft",
            "Awaiting internal approval": "Submitted for internal approval",
            Approved: "Approved internally",
            Sent: "Sent to customer (simulated)",
            Viewed: "Viewed by customer (simulated)",
            Accepted: "Accepted by customer (simulated)",
            Declined: "Declined by customer",
            Expired: "Marked as expired",
          };
          q.revisions.push({ at: now(), byId: s.session.userId, note: note ?? label[status], total: t.total, status });
          const refs: EntityRef[] = [{ type: "quotation", id }, { type: "customer", id: q.customerId }];
          if (q.enquiryId) refs.push({ type: "enquiry", id: q.enquiryId });
          logTo(s, `Quotation ${q.ref} — ${note ?? label[status]}`, refs, "status");
          const e = q.enquiryId ? s.enquiries.find((x) => x.id === q.enquiryId) : undefined;
          if (e) {
            e.lastActivityAt = now();
            e.estimatedValue = Math.round(t.net);
            if (status === "Sent" && !["Negotiation", "Won", "Lost"].includes(e.stage)) {
              e.stage = "Quotation sent";
              e.nextAction = "Follow up on quotation";
              e.nextActionDue = new Date(Date.now() + s.settings.comms.quoteFollowUpDays * 864e5).toISOString();
            }
            if (status === "Accepted") {
              e.stage = "Won";
              e.nextAction = e.projectId ? "Converted to project" : "Create project";
              e.nextActionDue = undefined;
            }
            if (status === "Declined") {
              e.stage = "Lost";
              e.lostReason = e.lostReason ?? "Quotation declined";
            }
          }
          if (status === "Awaiting internal approval") notifyTo(s, { title: "Quotation awaiting approval", body: `${q.ref} — ${q.title}`, kind: "quotation", href: `/quotations/${id}`, forRoles: ["director"] });
          if (status === "Approved") notifyTo(s, { title: "Quotation approved", body: `${q.ref} approved — ready to send`, kind: "quotation", href: `/quotations/${id}` });
          if (status === "Accepted") notifyTo(s, { title: "Quotation accepted", body: `${q.ref} accepted by ${s.customers.find((c) => c.id === q.customerId)?.name}`, kind: "quotation", href: `/quotations/${id}` });
        }),
      followUpQuote: (id) =>
        set((s) => {
          const q = s.quotations.find((x) => x.id === id);
          if (!q) return;
          q.lastFollowUpAt = now();
          const c = s.customers.find((x) => x.id === q.customerId);
          s.communications.unshift({ id: uid("msg"), customerId: q.customerId, enquiryId: q.enquiryId, channel: "Email", direction: "out", subject: `Quotation ${q.ref} — follow-up`, body: `Dear ${c?.name.split(" ")[0]},\n\nWe hope you have had a chance to review quotation ${q.ref}. Please let us know if you have any questions.\n\n${s.settings.comms.signature}`, at: now(), read: true, status: "sent", aiDrafted: true, authorId: s.session.userId });
          automationRan(s, "auto-quote-fu", `Follow-up prepared for ${q.ref}`);
          logTo(s, `Quotation ${q.ref} follow-up sent (simulated)`, [{ type: "quotation", id }, { type: "customer", id: q.customerId }], "comms");
        }),

      // ── Projects ─────────────────────────────────────────────────────
      createProjectFromEnquiry: (enquiryId) => {
        let pid: ID | undefined;
        set((s) => {
          const e = s.enquiries.find((x) => x.id === enquiryId);
          if (!e) return;
          if (e.projectId) {
            pid = e.projectId;
            return;
          }
          const c = s.customers.find((x) => x.id === e.customerId)!;
          const q = [...s.quotations].reverse().find((x) => x.enquiryId === enquiryId && x.status === "Accepted") ?? [...s.quotations].reverse().find((x) => x.enquiryId === enquiryId);
          const visit = s.appointments.find((a) => a.enquiryId === enquiryId && a.type === "Site visit" && a.status === "Completed");
          const t = q ? quoteTotals(q, s.settings.finance.vatRate) : undefined;
          const value = t ? Math.round(t.net) : e.estimatedValue;
          const labourCost = q ? q.lines.filter((l) => l.category === "Labour").reduce((a, l) => a + l.qty * l.unitCost, 0) : value * 0.26;
          const matCost = q ? q.lines.filter((l) => l.category !== "Labour").reduce((a, l) => a + l.qty * l.unitCost, 0) : value * 0.42;
          const start = parseStart(e.startDate);
          const durationDays = e.service === "Full Residential Renovation" ? 120 : e.service === "Kitchen Renovation" ? 42 : e.service === "Bathroom Renovation" ? 28 : 56;
          const end = new Date(start.getTime() + durationDays * 864e5);
          const id = uid("prj");
          const pm = e.assignedPmId ?? "emp-pm-daniel";
          const ms: Milestone[] = MILESTONE_NAMES.map((name, i) => ({
            id: uid("ms"),
            name,
            due: new Date(start.getTime() + ((end.getTime() - start.getTime()) * (i + 1)) / MILESTONE_NAMES.length).toISOString(),
            done: i === 0 && Boolean(visit),
            completedAt: i === 0 && visit ? now() : undefined,
          }));
          if (!/wall|structural/i.test(e.message)) {
            const si = ms.findIndex((m) => m.name === "Structural work");
            if (si >= 0) ms.splice(si, 1);
          }
          const p: Project = {
            id,
            ref: nextRef(s, "project"),
            name: `${e.service} — ${e.suburb ?? c.suburb}`,
            customerId: c.id,
            enquiryId,
            quotationId: q?.id,
            location: `${e.address ?? c.address}${e.suburb ? `, ${e.suburb}` : ""}`,
            suburb: e.suburb ?? c.suburb,
            pmId: pm,
            departmentId: e.departmentId ?? "dep-res",
            teamIds: s.employees.filter((x) => x.appRole === "team" && (x.departmentId === e.departmentId || x.departmentId === e.supportingDepartmentId)).map((x) => x.id).slice(0, 2).concat(e.supportingDepartmentId === "dep-arc" ? ["emp-pm-fatima"] : []),
            scope: e.scope ?? e.assessments[e.assessments.length - 1]?.summary ?? e.message,
            contractValue: value,
            estMaterials: Math.round(matCost),
            estLabour: Math.round(labourCost),
            startDate: start.toISOString(),
            endDate: end.toISOString(),
            status: "Planning",
            milestones: ms,
            expenses: [],
            changeOrders: [],
            snags: [],
            documents: [
              ...(q ? [att(uid("doc"), `Accepted quotation ${q.ref}.pdf`, "document", now(), 1)] : []),
              ...(visit ? [att(uid("doc"), "Site assessment report.pdf", "document", now(), 2)] : []),
              att(uid("doc"), `Enquiry ${e.ref} summary.pdf`, "document", now(), 3),
              ...e.attachments.filter((a) => a.kind !== "photo"),
            ],
            photos: e.attachments.filter((a) => a.kind === "photo").map((a) => ({ ...a, id: uid("ph") })),
            invoices: [],
            createdAt: now(),
            siteAssessment: visit?.findings,
          };
          s.projects.push(p);
          e.projectId = id;
          e.stage = "Won";
          e.nextAction = "Converted to project";
          if (q) q.projectId = id;
          for (const m of s.communications) if (m.enquiryId === enquiryId) m.projectId = id;
          const kick: [string, ID, number][] = [
            ["Confirm project start date with customer", pm, 2],
            ["Issue deposit invoice (40%)", "emp-admin", 1],
            ...(e.supportingDepartmentId === "dep-arc" ? ([["Book structural engineer inspection", "emp-pm-fatima", 5]] as [string, ID, number][]) : []),
            ["Place long-lead material orders", "emp-tm-chantal", 7],
          ];
          for (const [title, who, d] of kick) {
            s.tasks.push({ id: uid("tsk"), title, description: `${title} — ${p.name}`, assigneeId: who, projectId: id, departmentId: p.departmentId, priority: "High", dueDate: new Date(Date.now() + d * 864e5).toISOString(), status: "To do", checklist: [], createdAt: now() });
          }
          logTo(s, `Project ${p.ref} created from enquiry ${e.ref} — customer, scope, quotation, site assessment, communications and documents transferred`, [{ type: "project", id }, { type: "enquiry", id: enquiryId }, { type: "customer", id: c.id }, ...(q ? [{ type: "quotation" as const, id: q.id }] : [])], "create");
          notifyTo(s, { title: "Project created", body: `${p.ref} — ${p.name}`, kind: "milestone", href: `/projects/${id}` });
          pid = id;
        });
        return pid;
      },
      updateProject: (id, patch, logText) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === id);
          if (!p) return;
          Object.assign(p, patch);
          if (patch.status === "Completed") p.completedAt = now();
          logTo(s, logText ?? (patch.status ? `Project status changed to ${patch.status}` : "Project updated"), [{ type: "project", id }], patch.status ? "status" : "update");
        }),
      toggleMilestone: (projectId, milestoneId) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === projectId);
          const m = p?.milestones.find((x) => x.id === milestoneId);
          if (!p || !m) return;
          m.done = !m.done;
          m.completedAt = m.done ? now() : undefined;
          logTo(s, `Milestone "${m.name}" ${m.done ? "completed" : "reopened"}`, [{ type: "project", id: projectId }], "status");
          if (m.done) {
            notifyTo(s, { title: "Milestone completed", body: `${p.name} — ${m.name}`, kind: "milestone", href: `/projects/${projectId}` });
            if (automationRan(s, "auto-progress", `Progress update drafted for ${p.ref} (${m.name})`))
              logTo(s, "Automation: customer progress update drafted for review", [{ type: "project", id: projectId }], "automation", "system");
            if (p.status === "Planning" || p.status === "Awaiting commencement") p.status = "In progress";
          }
        }),
      upsertMilestone: (projectId, m) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === projectId);
          if (!p) return;
          const ex = m.id ? p.milestones.find((x) => x.id === m.id) : undefined;
          if (ex) Object.assign(ex, m);
          else p.milestones.push({ id: uid("ms"), done: false, ...m });
          p.milestones.sort((a, b) => a.due.localeCompare(b.due));
          logTo(s, `Milestone "${m.name}" ${ex ? "updated" : "added"}`, [{ type: "project", id: projectId }], "update");
        }),
      removeMilestone: (projectId, milestoneId) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === projectId);
          if (!p) return;
          p.milestones = p.milestones.filter((m) => m.id !== milestoneId);
        }),
      upsertExpense: (projectId, e) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === projectId);
          if (!p) return;
          const ex = e.id ? p.expenses.find((x) => x.id === e.id) : undefined;
          if (ex) Object.assign(ex, e);
          else p.expenses.unshift({ ...e, id: uid("exp") });
          logTo(s, `Expense ${ex ? "updated" : "recorded"}: ${e.description} (R ${Math.round(e.amount).toLocaleString("en-US")})`, [{ type: "project", id: projectId }], "finance");
        }),
      removeExpense: (projectId, expenseId) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === projectId);
          if (!p) return;
          p.expenses = p.expenses.filter((x) => x.id !== expenseId);
          logTo(s, "Expense removed", [{ type: "project", id: projectId }], "finance");
        }),
      addChangeOrder: (projectId, c) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === projectId);
          if (!p) return;
          const ref = `CO-${p.ref.slice(-3)}-${p.changeOrders.length + 1}`;
          p.changeOrders.push({ id: uid("co"), ref, ...c, status: "Pending", createdAt: now(), createdById: s.session.userId });
          logTo(s, `Change order ${ref} raised (R ${c.amount.toLocaleString("en-US")})`, [{ type: "project", id: projectId }], "finance");
        }),
      setChangeOrderStatus: (projectId, coId, status) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === projectId);
          const c = p?.changeOrders.find((x) => x.id === coId);
          if (!p || !c) return;
          c.status = status;
          if (status === "Approved" && c.timelineDays) p.endDate = new Date(new Date(p.endDate).getTime() + c.timelineDays * 864e5).toISOString();
          logTo(s, `Change order ${c.ref} ${status.toLowerCase()}${status === "Approved" ? ` — contract value increased by R ${c.amount.toLocaleString("en-US")}` : ""}`, [{ type: "project", id: projectId }], "finance");
        }),
      addSnag: (projectId, sn) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === projectId);
          if (!p) return;
          p.snags.push({ id: uid("snag"), ...sn, status: "Open", createdAt: now() });
          logTo(s, `Snag added: ${sn.description}`, [{ type: "project", id: projectId }], "update");
        }),
      setSnagStatus: (projectId, snagId, status) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === projectId);
          const sn = p?.snags.find((x) => x.id === snagId);
          if (!p || !sn) return;
          sn.status = status;
          logTo(s, `Snag "${sn.description}" marked ${status.toLowerCase()}`, [{ type: "project", id: projectId }], "status");
        }),
      addProjectPhoto: (projectId, name) =>
        set((s) => {
          const p = s.projects.find((x) => x.id === projectId);
          if (!p) return;
          p.photos.push(att(uid("ph"), name, "photo", now(), p.photos.length));
          logTo(s, `Progress photograph uploaded: ${name}`, [{ type: "project", id: projectId }], "update");
        }),

      // ── Tasks ────────────────────────────────────────────────────────
      createTask: (t) => {
        const id = uid("tsk");
        set((s) => {
          s.tasks.push({ status: "To do", checklist: [], ...t, id, createdAt: now() });
          const refs: EntityRef[] = [{ type: "task", id }];
          if (t.projectId) refs.push({ type: "project", id: t.projectId });
          if (t.enquiryId) refs.push({ type: "enquiry", id: t.enquiryId });
          logTo(s, `Task created: ${t.title} → ${s.employees.find((e) => e.id === t.assigneeId)?.name}`, refs, "create");
        });
        return id;
      },
      updateTask: (id, patch) =>
        set((s) => {
          const t = s.tasks.find((x) => x.id === id);
          if (!t) return;
          const prevAssignee = t.assigneeId;
          Object.assign(t, patch);
          const refs: EntityRef[] = [{ type: "task", id }, ...(t.projectId ? [{ type: "project" as const, id: t.projectId }] : [])];
          logTo(s, patch.assigneeId && patch.assigneeId !== prevAssignee ? `Task "${t.title}" reassigned to ${s.employees.find((e) => e.id === t.assigneeId)?.name}` : `Task "${t.title}" updated`, refs, "update");
        }),
      setTaskStatus: (id, status) =>
        set((s) => {
          const t = s.tasks.find((x) => x.id === id);
          if (!t || t.status === status) return;
          t.status = status;
          t.completedAt = status === "Done" ? now() : undefined;
          if (status === "Done") t.checklist.forEach((c) => (c.done = true));
          const refs: EntityRef[] = [{ type: "task", id }, ...(t.projectId ? [{ type: "project" as const, id: t.projectId }] : []), ...(t.enquiryId ? [{ type: "enquiry" as const, id: t.enquiryId }] : [])];
          logTo(s, status === "Done" ? `Task completed: ${t.title}` : `Task "${t.title}" moved to ${status}`, refs, "status");
        }),
      toggleTaskChecklist: (id, itemId) =>
        set((s) => {
          const t = s.tasks.find((x) => x.id === id);
          const c = t?.checklist.find((x) => x.id === itemId);
          if (c) c.done = !c.done;
        }),

      // ── Customers & team ─────────────────────────────────────────────
      createCustomer: (c) => {
        const id = uid("cus");
        set((s) => {
          s.customers.push({ ...c, id, createdAt: now(), notes: [], documents: [] });
          logTo(s, `Customer ${c.name} created`, [{ type: "customer", id }], "create");
        });
        return id;
      },
      updateCustomer: (id, patch) =>
        set((s) => {
          const c = s.customers.find((x) => x.id === id);
          if (!c) return;
          Object.assign(c, patch);
          logTo(s, "Customer details updated", [{ type: "customer", id }], "update");
        }),
      addCustomerNote: (id, text) =>
        set((s) => {
          const c = s.customers.find((x) => x.id === id);
          if (!c) return;
          c.notes.unshift({ id: uid("note"), at: now(), authorId: s.session.userId, text });
          logTo(s, "Internal note added", [{ type: "customer", id }], "note");
        }),
      upsertEmployee: (e) => {
        let id = e.id ?? "";
        set((s) => {
          const ex = e.id ? s.employees.find((x) => x.id === e.id) : undefined;
          if (ex) {
            Object.assign(ex, e);
            logTo(s, `Staff profile updated: ${ex.name}${e.availability ? ` (${e.availability})` : ""}`, [{ type: "employee", id: ex.id }], "update");
          } else {
            id = uid("emp");
            s.employees.push({ email: `${e.name.toLowerCase().replace(/[^a-z ]/g, "").split(" ").join(".")}@yankeesprojects.example`, phone: "+27 82 555 0199", skills: [], areas: [], availability: "Available", capacity: 10, avatarColor: "#5C6B7A", ...e, id });
            logTo(s, `Staff member added: ${e.name}`, [{ type: "employee", id }], "create");
          }
        });
        return id;
      },
      upsertDepartment: (d) => {
        let id = d.id ?? "";
        set((s) => {
          const ex = d.id ? s.departments.find((x) => x.id === d.id) : undefined;
          if (ex) Object.assign(ex, d);
          else {
            id = uid("dep");
            s.departments.push({ description: "", services: [], color: "#5C6B7A", ...d, id });
          }
          logTo(s, `Department ${ex ? "updated" : "created"}: ${d.name}`, [{ type: "system", id: id || d.id! }], "update");
        });
        return id;
      },

      // ── Notifications, automations, misc ─────────────────────────────
      markNotificationRead: (id) =>
        set((s) => {
          const n = s.notifications.find((x) => x.id === id);
          if (n) n.read = true;
        }),
      markAllNotificationsRead: () =>
        set((s) => {
          s.notifications.forEach((n) => (n.read = true));
        }),
      updateAutomation: (id, patch) =>
        set((s) => {
          const a = s.automations.find((x) => x.id === id);
          if (!a) return;
          Object.assign(a, patch);
          logTo(s, `Automation "${a.name}" ${patch.enabled === undefined ? "updated" : patch.enabled ? "enabled" : "disabled"}`, [{ type: "automation", id }], "automation");
        }),
      runAutomation: (id) => {
        let detail = "";
        set((s) => {
          const a = s.automations.find((x) => x.id === id);
          if (!a) return;
          const st = s as unknown as DataState;
          const n = new Date();
          switch (a.key) {
            case "auto-ack": {
              const e = st.enquiries.filter((x) => x.stage === "New enquiry" && !x.archived);
              detail = `Acknowledgement prepared for ${e.length} new enquiries (simulated — no messages sent)`;
              break;
            }
            case "auto-missing": {
              const e = st.enquiries.filter((x) => x.status === "Awaiting information" && !x.archived);
              detail = `Missing-information drafts prepared for ${e.length} enquiries, queued for staff review`;
              break;
            }
            case "auto-allocate": {
              const e = st.enquiries.filter((x) => (x.status === "Ready for qualification approval" || x.stage === "Qualified") && !x.assignedPmId);
              detail = `Department & PM recommendations prepared for ${e.length} enquiries`;
              break;
            }
            case "auto-visit-reminder": {
              const v = st.appointments.filter((x) => x.type === "Site visit" && ["Scheduled", "Confirmed"].includes(x.status) && new Date(x.start).getTime() - n.getTime() < 48 * 36e5 && new Date(x.start) > n);
              detail = `Reminders generated for ${v.length} upcoming site visits (simulated)`;
              break;
            }
            case "auto-quote-fu": {
              const q = st.quotations.filter((x) => ["Sent", "Viewed"].includes(x.status) && x.sentAt && n.getTime() - new Date(x.sentAt).getTime() > st.settings.comms.quoteFollowUpDays * 864e5);
              detail = `Follow-up drafts prepared for ${q.length} quotations awaiting response`;
              break;
            }
            case "auto-overdue": {
              const t = st.tasks.filter((x) => x.status !== "Done" && new Date(x.dueDate) < n);
              const people = new Set(t.map((x) => x.assigneeId));
              detail = `${t.length} overdue tasks — ${people.size} employees notified`;
              notifyTo(s, { title: "Overdue tasks", body: `${t.length} tasks are past their due date`, kind: "task", href: "/tasks?view=overdue" });
              break;
            }
            case "auto-progress": {
              const p = st.projects.filter((x) => x.status !== "Completed" && x.milestones.some((m) => m.done && m.completedAt && n.getTime() - new Date(m.completedAt).getTime() < 14 * 864e5));
              detail = `Progress updates drafted for ${p.length} projects with recent milestones`;
              break;
            }
            case "auto-report": {
              const open = st.enquiries.filter((x) => !["Won", "Lost"].includes(x.stage) && !x.archived);
              detail = `Management summary generated: ${open.length} open enquiries, ${st.projects.filter((x) => x.status !== "Completed").length} active projects`;
              break;
            }
            case "auto-unassigned": {
              const e = st.enquiries.filter((x) => !x.assignedPmId && !x.archived && !["Won", "Lost"].includes(x.stage));
              detail = `${e.length} unassigned enquiries escalated to office administrator`;
              break;
            }
            default: {
              const q = st.quotations.filter((x) => ["Sent", "Viewed", "Approved"].includes(x.status) && new Date(x.validUntil).getTime() - n.getTime() < 3 * 864e5);
              detail = `${q.length} quotations expiring within 3 days`;
            }
          }
          detail = `Test run: ${detail}`;
          a.runCount += 1;
          a.lastRunAt = now();
          a.history.unshift({ id: uid("run"), at: now(), result: "Success", detail });
          logTo(s, `Automation "${a.name}" — ${detail}`, [{ type: "automation", id }], "automation", "system");
          notifyTo(s, { title: "Automation executed", body: `${a.name} — test run completed`, kind: "automation", href: "/notifications" });
        });
        return detail;
      },
      createAutomation: (a) => {
        const id = uid("auto");
        set((s) => {
          s.automations.push({ ...a, id, key: id, enabled: false, runCount: 0, history: [] });
          logTo(s, `Automation created: ${a.name}`, [{ type: "automation", id }], "automation");
        });
        return id;
      },
      addCall: (c, createEnquiry) => {
        const callId = uid("call");
        let enquiryId: ID | undefined;
        if (createEnquiry) enquiryId = get().createEnquiry(createEnquiry);
        set((s) => {
          s.calls.unshift({ ...c, id: callId, enquiryId });
          logTo(s, `AI receptionist call recorded — ${c.callerName} (${c.outcome})`, [{ type: "system", id: callId }, ...(enquiryId ? [{ type: "enquiry" as const, id: enquiryId }] : [])], "comms", "ai");
        });
        return { callId, enquiryId };
      },
      updateIntegration: (id, patch) =>
        set((s) => {
          const i = s.integrations.find((x) => x.id === id);
          if (i) Object.assign(i, patch);
        }),
      updateSettings: (fn) =>
        set((s) => {
          fn(s.settings as Settings);
        }),
      upsertCatalogueItem: (c) =>
        set((s) => {
          const ex = c.id ? s.catalogue.find((x) => x.id === c.id) : undefined;
          if (ex) Object.assign(ex, c);
          else s.catalogue.push({ ...c, id: c.id ?? uid("cat") });
        }),
      removeCatalogueItem: (id) =>
        set((s) => {
          s.catalogue = s.catalogue.filter((x) => x.id !== id);
        }),
    })),
    {
      name: "yp-operations-portal",
      version: SCHEMA_VERSION,
      storage: createJSONStorage(() => safeLocalStorage),
      partialize: (s) => {
        const out: Record<string, unknown> = {};
        for (const [k, v] of Object.entries(s)) if (typeof v !== "function") out[k] = v;
        return out as Partial<AppState>;
      },
      migrate: () => {
        // Any schema change resets demo data to a fresh, valid seed.
        return { ...freshData(), session: initialSession(), demo: { active: false, step: 0, hidden: false } } as unknown as AppState;
      },
      merge: (persisted, current) => {
        const p = persisted as Partial<AppState> | undefined;
        const valid =
          p && Array.isArray(p.enquiries) && Array.isArray(p.customers) && Array.isArray(p.projects) && Array.isArray(p.quotations) && p.settings && p.session && p.counters;
        if (!valid) return current;
        return { ...current, ...p } as AppState;
      },
    },
  ),
);

/** Non-reactive access for event handlers. */
export const appState = () => useApp.getState();
