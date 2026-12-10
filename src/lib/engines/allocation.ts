// Allocation helpers: workload calculation and candidate ranking from live records.
// Live department/PM recommendations come from the OpenAI qualification task; this ranking orders the candidate list and seeds history.
import type { DataState, Employee, Enquiry, ID, ServiceType } from "@/lib/types";
import { SERVICE_DEPARTMENT, SUBURBS } from "@/lib/data/reference";

const SKILL_HINTS: Partial<Record<ServiceType, string[]>> = {
  "Kitchen Renovation": ["Kitchens", "Open-plan conversions", "Cabinetry"],
  "Bathroom Renovation": ["Bathrooms", "Waterproofing", "Tiling"],
  "Full Residential Renovation": ["Whole-home renovations", "Structural alterations", "Kitchens"],
  "Commercial Renovation": ["Office fit-outs", "Retail fit-outs", "Hospitality"],
  "General Construction": ["New builds", "Structural alterations"],
  "Building Alterations": ["Structural alterations", "Extensions"],
  "Property Maintenance": ["Maintenance contracts", "Repairs"],
  Plumbing: ["Plumbing", "Geysers"],
  Carpentry: ["Cabinetry", "Joinery"],
  Painting: ["Painting", "Coatings"],
  Waterproofing: ["Waterproofing", "Roofing"],
  Flooring: ["Flooring", "Tiling"],
  "Architectural Design": ["Structural assessment", "Plans & approvals"],
};

export function areaOf(suburb?: string) {
  return SUBURBS.find((s) => s.name.toLowerCase() === suburb?.toLowerCase())?.area;
}

/** Recommend the primary and (optional) supporting department for an enquiry. */
export function recommendDepartments(e: Pick<Enquiry, "service" | "message" | "structural" | "plans">): {
  primary: ID;
  supporting?: ID;
  reasons: string[];
} {
  const primary = SERVICE_DEPARTMENT[e.service];
  const reasons = [`"${e.service}" is delivered by this department.`];
  const text = e.message.toLowerCase();
  let supporting: ID | undefined;
  const structuralWork = /\b(wall|structural|load[- ]bearing|extension|open[- ]plan|knock)\b/.test(text);
  if (structuralWork && e.structural !== "No" && primary !== "dep-arc") {
    supporting = "dep-arc";
    reasons.push("Wall removal / structural change mentioned — structural assessment required.");
  } else if (e.service === "Bathroom Renovation") {
    supporting = "dep-plb";
    reasons.push("Bathroom work typically requires plumbing support.");
  } else if (e.service === "Full Residential Renovation") {
    supporting = "dep-arc";
    reasons.push("Whole-home scope usually requires plans and an architectural assessment.");
  } else if (e.service === "Commercial Renovation" && /\bkitchen|restaurant\b/.test(text)) {
    supporting = "dep-plb";
    reasons.push("Commercial kitchen work requires plumbing support.");
  }
  return { primary, supporting, reasons };
}

export interface Workload {
  enquiries: number;
  projects: number;
  visits: number;
  tasks: number;
  units: number;
  pct: number;
}

export function workloadOf(state: Pick<DataState, "enquiries" | "projects" | "appointments" | "tasks">, emp: Employee, now = new Date()): Workload {
  const enquiries = state.enquiries.filter(
    (e) => e.assignedPmId === emp.id && !e.archived && e.stage !== "Won" && e.stage !== "Lost",
  ).length;
  const projects = state.projects.filter(
    (p) => (p.pmId === emp.id || p.teamIds.includes(emp.id)) && p.status !== "Completed",
  ).length;
  const weekAhead = now.getTime() + 7 * 864e5;
  const visits = state.appointments.filter(
    (a) => a.employeeIds.includes(emp.id) && a.status !== "Cancelled" && a.status !== "Completed" && new Date(a.start).getTime() >= now.getTime() && new Date(a.start).getTime() <= weekAhead,
  ).length;
  const tasks = state.tasks.filter((t) => t.assigneeId === emp.id && t.status !== "Done").length;
  const units = emp.appRole === "team" ? tasks * 0.5 + projects : enquiries + projects * 2;
  const pct = Math.min(150, Math.round((units / Math.max(1, emp.capacity)) * 100));
  return { enquiries, projects, visits, tasks, units, pct };
}

export interface PmCandidate {
  employee: Employee;
  score: number;
  workload: Workload;
  reasons: string[];
}

export function recommendProjectManager(
  state: Pick<DataState, "employees" | "enquiries" | "projects" | "appointments" | "tasks">,
  enquiry: Pick<Enquiry, "service" | "suburb" | "id">,
  departmentId: ID,
): PmCandidate[] {
  const pms = state.employees.filter((e) => e.appRole === "pm");
  const area = areaOf(enquiry.suburb);
  const hints = SKILL_HINTS[enquiry.service] ?? [];
  const out = pms.map((emp) => {
    const reasons: string[] = [];
    let score = 0;
    if (emp.departmentId === departmentId) {
      score += 40;
      reasons.push("Leads projects in the recommended department");
    } else {
      score += 5;
    }
    const skillHits = emp.skills.filter((s) => hints.includes(s));
    if (skillHits.length) {
      score += Math.min(20, skillHits.length * 10);
      reasons.push(`Specialises in ${skillHits.join(" & ").toLowerCase()}`);
    }
    if (area && emp.areas.includes(area)) {
      score += 15;
      reasons.push(`Covers the ${area} area`);
    }
    const workload = workloadOf(state, emp);
    const headroom = Math.max(0, 100 - workload.pct);
    score += Math.round(headroom * 0.2);
    reasons.push(`Current workload ${workload.pct}% (${workload.enquiries} enquiries, ${workload.projects} projects)`);
    if (emp.availability === "Available") score += 5;
    else if (emp.availability === "Limited") score -= 5;
    else {
      score -= 40;
      reasons.push(`Currently ${emp.availability.toLowerCase()}`);
    }
    return { employee: emp, score, workload, reasons };
  });
  return out.sort((a, b) => b.score - a.score);
}
