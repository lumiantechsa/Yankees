import { describe, expect, it } from "vitest";
import { buildSeed } from "@/lib/data/seed";
import { evaluateEnquiry } from "@/lib/engines/qualification";
import { extractFields } from "@/lib/engines/extraction";
import { SARAH_REPLY, MICHAEL_REPLY } from "@/lib/engines/communications";
import { recommendProjectManager } from "@/lib/engines/allocation";
import { quoteTotals, aiDraftLines } from "@/lib/engines/quotation";

const state = buildSeed(new Date("2026-12-10T09:00:00+02:00"));
const sarah = () => state.enquiries.find((e) => e.id === "enq-sarah")!;
const ctx = (id: string) => {
  const e = state.enquiries.find((x) => x.id === id)!;
  return { enquiry: e, customer: state.customers.find((c) => c.id === e.customerId), settings: state.settings, departments: state.departments };
};

describe("seed dataset", () => {
  it("has the required volumes", () => {
    expect(state.enquiries.length).toBeGreaterThanOrEqual(80);
    expect(state.enquiries.length).toBeLessThanOrEqual(100);
    expect(state.customers.length).toBeGreaterThanOrEqual(50);
    expect(state.quotations.length).toBeGreaterThanOrEqual(20);
    expect(state.quotations.length).toBeLessThanOrEqual(30);
    const active = state.projects.filter((p) => p.status !== "Completed").length;
    expect(active).toBeGreaterThanOrEqual(12);
    expect(state.projects.length - active).toBeGreaterThanOrEqual(8);
    expect(state.employees.length).toBeGreaterThanOrEqual(12);
    expect(state.appointments.length).toBeGreaterThanOrEqual(25);
    expect(state.tasks.length).toBeGreaterThanOrEqual(50);
    expect(state.communications.length).toBeGreaterThanOrEqual(30);
    expect(state.calls.length).toBeGreaterThanOrEqual(15);
    expect(state.catalogue.length).toBeGreaterThanOrEqual(40);
    expect(state.automations.length).toBeGreaterThanOrEqual(8);
  });
  it("has referential integrity", () => {
    const ids = (a: { id: string }[]) => new Set(a.map((x) => x.id));
    const cus = ids(state.customers), emp = ids(state.employees), enq = ids(state.enquiries), prj = ids(state.projects), quo = ids(state.quotations);
    for (const e of state.enquiries) {
      expect(cus.has(e.customerId)).toBe(true);
      if (e.assignedPmId) expect(emp.has(e.assignedPmId)).toBe(true);
      if (e.projectId) expect(prj.has(e.projectId)).toBe(true);
    }
    for (const q of state.quotations) { expect(cus.has(q.customerId)).toBe(true); if (q.enquiryId) expect(enq.has(q.enquiryId)).toBe(true); }
    for (const p of state.projects) { expect(cus.has(p.customerId)).toBe(true); expect(emp.has(p.pmId)).toBe(true); if (p.quotationId) expect(quo.has(p.quotationId)).toBe(true); }
    for (const t of state.tasks) { expect(emp.has(t.assigneeId)).toBe(true); if (t.projectId) expect(prj.has(t.projectId)).toBe(true); }
    for (const a of state.appointments) for (const id of a.employeeIds) expect(emp.has(id)).toBe(true);
    const allIds = [state.enquiries, state.customers, state.quotations, state.projects, state.tasks, state.appointments, state.communications].flat().map((x) => x.id);
    expect(new Set(allIds).size).toBe(allIds.length);
  });
});

describe("primary scenario — Sarah Mitchell", () => {
  it("initial assessment finds missing info", () => {
    const a = evaluateEnquiry(ctx("enq-sarah"));
    expect(a.score).toBeLessThan(40);
    expect(a.missing).toEqual(expect.arrayContaining(["Customer budget", "Project location", "Expected start date", "Ownership / authority", "Photographs & plans"]));
    expect(a.siteVisitReady).toBe(false);
  });
  it("extracts reply fields", () => {
    const x = extractFields(SARAH_REPLY);
    expect(x.suburb).toBe("Bloubergstrand");
    expect(x.budgetMin).toBe(180000);
    expect(x.budgetMax).toBe(250000);
    expect(x.startDate).toBe("February 2027");
    expect(x.ownership).toBe("Confirmed");
    expect(x.photos).toBe("Yes");
    expect(x.plans).toBe("No");
    expect(x.structural).toBe("Unknown");
    expect(x.address).toBe("14 Sandpiper Crescent");
    expect(x.propertyType).toBe("House");
  });
  it("reassessment increases score and recommends departments", () => {
    const e = { ...sarah(), ...extractFields(SARAH_REPLY) };
    const a = evaluateEnquiry({ ...ctx("enq-sarah"), enquiry: e });
    expect(a.score).toBeGreaterThanOrEqual(75);
    expect(a.status).toBe("Ready for qualification approval");
    expect(a.recommendedDepartmentId).toBe("dep-res");
    expect(a.supportingDepartmentId).toBe("dep-arc");
    expect(a.explanation).toMatch(/structural assessment is still required/);
    const pms = recommendProjectManager(state, e, "dep-res");
    expect(pms[0].employee.id).toBe("emp-pm-daniel");
    const lines = aiDraftLines(e, state.catalogue);
    const t = quoteTotals({ lines, markupPct: 0, discountPct: 0, includeVat: true }, 15);
    expect(t.total).toBeGreaterThan(150000);
    expect(t.total).toBeLessThan(300000);
  });
});

describe("secondary scenario — Michael Adams", () => {
  it("is not site-visit ready", () => {
    const a = evaluateEnquiry(ctx("enq-michael"));
    expect(a.siteVisitReady).toBe(false);
    expect(a.missing).toEqual(expect.arrayContaining(["Customer budget", "Project scope", "Expected start date", "Ownership / authority"]));
  });
  it("reply extraction", () => {
    const x = extractFields(MICHAEL_REPLY);
    expect(x.budgetMin).toBe(700000);
    expect(x.ownership).toBe("Confirmed");
  });
});
