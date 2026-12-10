// Deterministic, interconnected fictional dataset for the demonstration.
// All people, companies and contact details are fictional (example.com domains, 555 numbers).
import type {
  Activity, AppNotification, Appointment, Assessment, Attachment, Automation, CallRecord, Communication, Customer,
  DataState, Department, Employee, Enquiry, EnquirySource, Expense, Integration, Invoice, Milestone, PipelineStage,
  Priority, Project, ProjectStatus, Quotation, QuotationStatus, ServiceType, Task,
} from "@/lib/types";
import { CATALOGUE } from "@/lib/data/catalogue";
import { LOST_REASONS, OUTLYING_SUBURBS, SERVICE_DEPARTMENT, SERVICE_VALUE, STREETS, SUBURBS } from "@/lib/data/reference";
import { defaultSettings, DEFAULT_TERMS } from "@/lib/data/settings";
import { evaluateEnquiry } from "@/lib/engines/qualification";
import { aiDraftLines, quoteTotals } from "@/lib/engines/quotation";
import { rng } from "@/lib/utils";

export const SCHEMA_VERSION = 3;

export const DEPARTMENTS: Department[] = [
  { id: "dep-res", name: "Residential Renovations", description: "Kitchens, bathrooms and whole-home renovations.", services: ["Kitchen Renovation", "Bathroom Renovation", "Full Residential Renovation"], color: "#2C6CB0", headId: "emp-pm-ayesha" },
  { id: "dep-com", name: "Commercial Renovations", description: "Office, retail and hospitality fit-outs.", services: ["Commercial Renovation"], color: "#0E7C86", headId: "emp-pm-grant" },
  { id: "dep-con", name: "General Construction", description: "New builds, extensions and building alterations.", services: ["General Construction", "Building Alterations"], color: "#7A5C2E", headId: "emp-pm-pieter" },
  { id: "dep-mnt", name: "Property Maintenance", description: "Planned and reactive maintenance for homes and portfolios.", services: ["Property Maintenance"], color: "#4F7A3A", headId: "emp-pm-lindiwe" },
  { id: "dep-plb", name: "Plumbing", description: "Plumbing installations, geysers and repairs.", services: ["Plumbing"], color: "#3A6EA5", headId: "emp-tm-kyle" },
  { id: "dep-crp", name: "Carpentry and Joinery", description: "Cabinetry, built-ins, doors and joinery.", services: ["Carpentry"], color: "#9A6A3A", headId: "emp-tm-ruan" },
  { id: "dep-pnt", name: "Painting and Waterproofing", description: "Interior and exterior painting, roofs and waterproofing.", services: ["Painting", "Waterproofing"], color: "#6A5A9A", headId: "emp-tm-bongani" },
  { id: "dep-flr", name: "Flooring", description: "Tiling, vinyl, timber and screeds.", services: ["Flooring"], color: "#8A4F5E", headId: "emp-tm-jason" },
  { id: "dep-arc", name: "Architectural Design and Assessment", description: "Plans, approvals and structural assessments.", services: ["Architectural Design"], color: "#5C6B7A", headId: "emp-pm-fatima" },
  { id: "dep-ops", name: "Management and Administration", description: "Management, office administration and estimating.", services: [], color: "#14284B", headId: "emp-md" },
];

const E = (o: Omit<Employee, "email" | "phone"> & { phone?: string }): Employee => ({
  email: `${o.name.toLowerCase().replace(/[^a-z ]/g, "").split(" ").join(".")}@yankeesprojects.example`,
  phone: o.phone ?? "+27 82 555 0000",
  ...o,
});

export const EMPLOYEES: Employee[] = [
  E({ id: "emp-md", name: "Richard Vermeulen", title: "Managing Director", appRole: "director", departmentId: "dep-ops", skills: ["Business development", "Commercial projects"], areas: [], availability: "Available", capacity: 10, avatarColor: "#14284B", phone: "+27 82 555 0101" }),
  E({ id: "emp-admin", name: "Nadia Jacobs", title: "Office Administrator", appRole: "admin", departmentId: "dep-ops", skills: ["Enquiry management", "Scheduling"], areas: [], availability: "Available", capacity: 10, avatarColor: "#8A4F5E", phone: "+27 82 555 0102" }),
  E({ id: "emp-admin2", name: "Thandi Mokoena", title: "Enquiries Coordinator", appRole: "admin", departmentId: "dep-ops", skills: ["Customer service", "Scheduling"], areas: [], availability: "Available", capacity: 10, avatarColor: "#4F7A3A", phone: "+27 82 555 0103" }),
  E({ id: "emp-pm-daniel", name: "Daniel van Wyk", title: "Senior Project Manager", appRole: "pm", departmentId: "dep-res", skills: ["Kitchens", "Open-plan conversions", "Structural alterations", "Whole-home renovations"], areas: ["Blaauwberg", "Northern Suburbs"], availability: "Available", capacity: 12, avatarColor: "#2C6CB0", phone: "+27 82 555 0111" }),
  E({ id: "emp-pm-ayesha", name: "Ayesha Khan", title: "Project Manager — Residential", appRole: "pm", departmentId: "dep-res", skills: ["Bathrooms", "Kitchens", "Tiling"], areas: ["Southern Suburbs", "Atlantic Seaboard", "City Bowl"], availability: "Available", capacity: 12, avatarColor: "#B4532A", phone: "+27 82 555 0112" }),
  E({ id: "emp-pm-marco", name: "Marco Rossi", title: "Project Manager — Residential", appRole: "pm", departmentId: "dep-res", skills: ["Whole-home renovations", "Kitchens"], areas: ["Atlantic Seaboard", "City Bowl"], availability: "Limited", capacity: 10, avatarColor: "#6A5A9A", phone: "+27 82 555 0113" }),
  E({ id: "emp-pm-pieter", name: "Pieter Botha", title: "Project Manager — Construction", appRole: "pm", departmentId: "dep-con", skills: ["New builds", "Structural alterations", "Extensions"], areas: ["Northern Suburbs", "Blaauwberg"], availability: "Available", capacity: 12, avatarColor: "#7A5C2E", phone: "+27 82 555 0114" }),
  E({ id: "emp-pm-grant", name: "Grant Williams", title: "Project Manager — Commercial", appRole: "pm", departmentId: "dep-com", skills: ["Office fit-outs", "Retail fit-outs", "Hospitality"], areas: ["City Bowl", "Blaauwberg", "Atlantic Seaboard"], availability: "Available", capacity: 12, avatarColor: "#0E7C86", phone: "+27 82 555 0115" }),
  E({ id: "emp-pm-lindiwe", name: "Lindiwe Dlamini", title: "Maintenance Manager", appRole: "pm", departmentId: "dep-mnt", skills: ["Maintenance contracts", "Repairs", "Waterproofing", "Painting", "Plumbing"], areas: ["Blaauwberg", "Northern Suburbs", "Southern Suburbs", "City Bowl", "Atlantic Seaboard"], availability: "Available", capacity: 14, avatarColor: "#4F7A3A", phone: "+27 82 555 0116" }),
  E({ id: "emp-pm-fatima", name: "Fatima Hendricks", title: "Architectural Technologist", appRole: "pm", departmentId: "dep-arc", skills: ["Structural assessment", "Plans & approvals"], areas: ["Blaauwberg", "Northern Suburbs", "Southern Suburbs", "City Bowl", "Atlantic Seaboard"], availability: "Available", capacity: 10, avatarColor: "#5C6B7A", phone: "+27 82 555 0117" }),
  E({ id: "emp-tm-sipho", name: "Sipho Ndlovu", title: "Site Supervisor", appRole: "team", departmentId: "dep-res", skills: ["Site supervision", "Building", "Tiling"], areas: [], availability: "Available", capacity: 8, avatarColor: "#3A6EA5", phone: "+27 82 555 0121" }),
  E({ id: "emp-tm-kyle", name: "Kyle Jacobs", title: "Plumbing Lead", appRole: "team", departmentId: "dep-plb", skills: ["Plumbing", "Geysers"], areas: [], availability: "Available", capacity: 8, avatarColor: "#2C6CB0", phone: "+27 82 555 0122" }),
  E({ id: "emp-tm-ruan", name: "Ruan Steyn", title: "Joinery Lead", appRole: "team", departmentId: "dep-crp", skills: ["Cabinetry", "Joinery"], areas: [], availability: "Limited", capacity: 8, avatarColor: "#9A6A3A", phone: "+27 82 555 0123" }),
  E({ id: "emp-tm-bongani", name: "Bongani Zulu", title: "Painting & Waterproofing Lead", appRole: "team", departmentId: "dep-pnt", skills: ["Painting", "Waterproofing"], areas: [], availability: "Available", capacity: 8, avatarColor: "#6A5A9A", phone: "+27 82 555 0124" }),
  E({ id: "emp-tm-jason", name: "Jason Petersen", title: "Flooring Specialist", appRole: "team", departmentId: "dep-flr", skills: ["Flooring", "Tiling"], areas: [], availability: "On leave", capacity: 8, avatarColor: "#8A4F5E", phone: "+27 82 555 0125" }),
  E({ id: "emp-tm-mandla", name: "Mandla Nkosi", title: "Electrical Coordinator", appRole: "team", departmentId: "dep-con", skills: ["Electrical", "Compliance"], areas: [], availability: "Available", capacity: 8, avatarColor: "#B8963E", phone: "+27 82 555 0126" }),
  E({ id: "emp-tm-chantal", name: "Chantal Meyer", title: "Estimator", appRole: "team", departmentId: "dep-ops", skills: ["Estimating", "Procurement"], areas: [], availability: "Available", capacity: 8, avatarColor: "#0E7C86", phone: "+27 82 555 0127" }),
];

export const DEMO_USERS = { director: "emp-md", admin: "emp-admin", pm: "emp-pm-daniel", team: "emp-tm-sipho" } as const;

const FIRST = ["Liam", "Emma", "Thabo", "Megan", "Ricardo", "Zanele", "Craig", "Nicole", "Sizwe", "Jessica", "Brandon", "Lerato", "Wesley", "Kayla", "Andile", "Tanya", "Mohammed", "Chloe", "Johan", "Naledi", "Ryan", "Bianca", "Siyabonga", "Leigh", "Gareth", "Palesa", "Dean", "Michelle", "Kagiso", "Carmen", "Shaun", "Nomvula", "Ethan", "Ilse", "Tristan", "Refilwe", "Marius", "Samantha", "Luthando", "Anke"];
const LAST = ["Botha", "Smith", "Nel", "Daniels", "Mahlangu", "Fourie", "October", "Pillay", "du Plessis", "Coetzee", "Morkel", "Govender", "Hartley", "Abrahams", "Mthembu", "Kruger", "Isaacs", "Venter", "Naidoo", "Lombard", "Erasmus", "Khumalo", "van der Merwe", "Davids", "Joubert", "Snyman", "Petersen", "Swart", "Cloete", "Marais"];
const COMPANIES = ["Harbourview Dental Studio", "Atlantic Coffee Co.", "Bayside Property Group", "Northgate Offices", "Ocean Grill Restaurant", "Seapoint Body Corporate", "Canal Walk Tenants Assoc.", "Kloof Street Studios"];

const MESSAGES: Record<ServiceType, string[]> = {
  "Kitchen Renovation": [
    "We'd like to redo our kitchen — new cupboards, countertops and tiling. Could you give us a quote?",
    "Looking for a quote to renovate a dated kitchen. We want to move the sink under the window and add an island.",
    "Hi, interested in a full kitchen remodel. Please contact me.",
  ],
  "Bathroom Renovation": [
    "Our main bathroom needs a complete makeover: new shower, vanity and tiles. When can someone quote?",
    "We need to convert a bath into a walk-in shower and retile the bathroom.",
    "Leaking shower and old tiles — want to redo the whole en-suite.",
  ],
  "Full Residential Renovation": [
    "We bought an older home and want to renovate most of it — kitchen, two bathrooms, floors and paint.",
    "Planning a major renovation of our family home including an open-plan living area.",
  ],
  "Commercial Renovation": [
    "We are relocating our offices and need a fit-out: partitions, ceilings, flooring and lighting.",
    "Our restaurant needs a refurbishment of the dining area and a new bar counter.",
    "Retail store refresh required before the festive season — painting, flooring and shopfitting.",
  ],
  "General Construction": [
    "Looking to build a double garage with a flat above it. Plans are being drawn.",
    "We need a contractor for a new boundary wall and paving.",
  ],
  "Building Alterations": [
    "We want to add a second storey bedroom suite above the garage.",
    "Looking to enclose our patio to create a sunroom extension.",
  ],
  "Property Maintenance": [
    "Our body corporate needs a maintenance contractor for 24 units — gutters, painting touch-ups and repairs.",
    "Several small repairs needed: cracked plaster, sticking doors and a leaking gutter.",
  ],
  Plumbing: ["Geyser burst this morning — need a replacement.", "Low water pressure throughout the house; need a plumber to investigate."],
  Carpentry: ["We need built-in cupboards in three bedrooms.", "Looking for a custom TV unit and bookshelves."],
  Painting: ["Exterior of our double-storey house needs repainting.", "Need interior painting for a 3-bedroom apartment before tenants move in."],
  Waterproofing: ["Our flat roof leaks every winter — need waterproofing.", "Damp coming through the walls of our garage."],
  Flooring: ["Want to replace carpets with vinyl plank flooring in the living areas.", "Looking for engineered wood flooring for about 80 m²."],
  "Architectural Design": ["Need plans drawn for an extension and submitted to the City.", "Require a structural assessment of cracks in a wall."],
};

const SERVICE_WEIGHTS: [ServiceType, number][] = [
  ["Kitchen Renovation", 14], ["Bathroom Renovation", 14], ["Full Residential Renovation", 7], ["Commercial Renovation", 8],
  ["General Construction", 4], ["Building Alterations", 5], ["Property Maintenance", 9], ["Plumbing", 7], ["Carpentry", 5],
  ["Painting", 8], ["Waterproofing", 7], ["Flooring", 5], ["Architectural Design", 3],
];

const SOURCE_WEIGHTS: [EnquirySource, number][] = [["Website", 34], ["WhatsApp", 22], ["Email", 18], ["Telephone", 14], ["Referral", 8], ["Manual", 4]];

const PM_BY_DEPT: Record<string, string[]> = {
  "dep-res": ["emp-pm-ayesha", "emp-pm-marco", "emp-pm-ayesha", "emp-pm-marco", "emp-pm-daniel"],
  "dep-com": ["emp-pm-grant"],
  "dep-con": ["emp-pm-pieter"],
  "dep-mnt": ["emp-pm-lindiwe"],
  "dep-plb": ["emp-pm-lindiwe"],
  "dep-crp": ["emp-pm-pieter", "emp-pm-lindiwe"],
  "dep-pnt": ["emp-pm-lindiwe"],
  "dep-flr": ["emp-pm-ayesha", "emp-pm-pieter"],
  "dep-arc": ["emp-pm-fatima"],
};

export const MILESTONE_NAMES = ["Initial assessment", "Design and planning", "Material procurement", "Site preparation", "Demolition", "Structural work", "Plumbing and electrical", "Installation", "Finishing", "Final inspection", "Handover"];

const TINTS = ["#C9B79C", "#A9B8C6", "#B7A99A", "#9FB0A3", "#C4B5A5", "#A3A9B8"];

export function att(id: string, name: string, kind: Attachment["kind"], addedAt: string, i = 0): Attachment {
  return { id, name, kind, addedAt, tint: TINTS[i % TINTS.length] };
}

function weighted<T>(r: ReturnType<typeof rng>, items: [T, number][]): T {
  const total = items.reduce((a, [, w]) => a + w, 0);
  let x = r.next() * total;
  for (const [v, w] of items) {
    x -= w;
    if (x <= 0) return v;
  }
  return items[items.length - 1][0];
}

/** Factory for the primary scenario customer and enquiry (Sarah Mitchell). */
export function makeSarah(now: Date): { customer: Customer; enquiry: Enquiry } {
  const at = new Date(now.getTime() - 4 * 60_000).toISOString();
  const customer: Customer = {
    id: "cus-sarah",
    name: "Sarah Mitchell",
    email: "sarah.mitchell@example.com",
    phone: "+27 82 555 0188",
    address: "",
    suburb: "",
    type: "Residential",
    createdAt: at,
    notes: [],
    documents: [],
  };
  const enquiry: Enquiry = {
    id: "enq-sarah",
    ref: "ENQ-2026-0187",
    customerId: customer.id,
    source: "Website",
    service: "Kitchen Renovation",
    message:
      "Hi, we are looking to renovate our kitchen and potentially remove a wall to create a more open-plan living area. Could someone please contact me to arrange a quote?",
    receivedAt: at,
    estimatedValue: 215_000,
    status: "New enquiry",
    stage: "New enquiry",
    priority: "High",
    assessments: [],
    overrides: [],
    nextAction: "Run AI qualification assessment",
    lastActivityAt: at,
    archived: false,
    notes: [],
    attachments: [],
    unread: true,
    demo: "primary",
  };
  return { customer, enquiry };
}

/** Factory for the secondary scenario (Michael Adams — insufficiently qualified). */
export function makeMichael(now: Date): { customer: Customer; enquiry: Enquiry } {
  const at = new Date(now.getTime() - 95 * 60_000).toISOString();
  const customer: Customer = {
    id: "cus-michael",
    name: "Michael Adams",
    email: "m.adams@example.net",
    phone: "+27 83 555 0142",
    address: "",
    suburb: "Durbanville",
    type: "Residential",
    createdAt: at,
    notes: [],
    documents: [],
  };
  const enquiry: Enquiry = {
    id: "enq-michael",
    ref: "ENQ-2026-0186",
    customerId: customer.id,
    source: "WhatsApp",
    service: "Full Residential Renovation",
    message: "Looking to renovate my whole house. Can someone come out tomorrow and give me a price?",
    receivedAt: at,
    suburb: "Durbanville",
    estimatedValue: 850_000,
    status: "New enquiry",
    stage: "New enquiry",
    priority: "Medium",
    assessments: [],
    overrides: [],
    nextAction: "Run AI qualification assessment",
    lastActivityAt: at,
    archived: false,
    notes: [],
    attachments: [],
    unread: true,
    demo: "secondary",
  };
  return { customer, enquiry };
}

export function buildSeed(nowInput = new Date()): DataState {
  const now = new Date(nowInput);
  const r = rng(20261210);
  const settings = defaultSettings();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const at = (days: number, h = 9, m = 0) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + days, h, m).toISOString();
  const bizHour = () => r.pick([7, 8, 9, 10, 11, 13, 14, 15, 16]);

  const activities: Activity[] = [];
  let actN = 0;
  const log = (a: Omit<Activity, "id">) => activities.push({ id: `act-s${++actN}`, ...a });

  // ── Customers
  const customers: Customer[] = [];
  const usedNames = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const commercial = i % 8 === 5 && i / 8 < COMPANIES.length;
    let name = `${r.pick(FIRST)} ${r.pick(LAST)}`;
    while (usedNames.has(name)) name = `${r.pick(FIRST)} ${r.pick(LAST)}`;
    usedNames.add(name);
    const suburb = i < 57 ? r.pick(SUBURBS).name : OUTLYING_SUBURBS[i - 57];
    const [fn, ...ln] = name.toLowerCase().split(" ");
    const created = at(-r.int(5, 420));
    customers.push({
      id: `cus-${String(i + 1).padStart(3, "0")}`,
      name,
      email: `${fn}.${ln.join("").replace(/\s/g, "")}@example.com`,
      phone: `+27 ${r.pick(["82", "83", "72", "71", "84", "61"])} 555 0${String(200 + i).padStart(3, "0")}`,
      address: `${r.int(2, 180)} ${r.pick(STREETS)}`,
      suburb,
      type: commercial ? "Commercial" : "Residential",
      company: commercial ? COMPANIES[Math.floor(i / 8)] : undefined,
      createdAt: created,
      notes: [],
      documents: [],
    });
  }

  // ── Enquiries by pipeline stage
  const plan: [PipelineStage, number, [number, number]][] = [
    ["New enquiry", 8, [0, 2]],
    ["Awaiting information", 15, [2, 14]],
    ["Under review", 9, [1, 10]],
    ["Qualified", 6, [3, 14]],
    ["Assigned to project manager", 7, [4, 18]],
    ["Site visit scheduled", 9, [5, 20]],
    ["Site assessment completed", 5, [8, 25]],
    ["Quotation preparation", 5, [10, 28]],
    ["Quotation sent", 8, [14, 40]],
    ["Negotiation", 4, [20, 45]],
    ["Won", 10, [25, 80]],
    ["Lost", 7, [18, 75]],
  ];
  const enquiries: Enquiry[] = [];
  let refN = 100;
  let ci = 0;
  const stageIndex = (s: PipelineStage) => plan.findIndex((p) => p[0] === s);
  const usedPm: Record<string, number> = {};

  for (const [stage, count, [dMin, dMax]] of plan) {
    for (let k = 0; k < count; k++) {
      const service = weighted(r, SERVICE_WEIGHTS);
      const customer = ci < customers.length ? customers[ci++] : r.pick(customers);
      const commercialSvc = service === "Commercial Renovation";
      if (commercialSvc && customer.type !== "Commercial") {
        customer.type = "Commercial";
        customer.company = customer.company ?? r.pick(COMPANIES);
      }
      const daysAgo = r.int(dMin, dMax);
      const receivedAt = at(-daysAgo, bizHour(), r.pick([5, 12, 24, 38, 47, 53]));
      const si = stageIndex(stage);
      const level = stage === "New enquiry" ? 0 : stage === "Awaiting information" ? 1 : stage === "Under review" ? 2 : 3;
      const [vMin, vMax] = SERVICE_VALUE[service];
      const value = Math.round((vMin + r.next() * (vMax - vMin)) / 5000) * 5000;
      const unsuitable = stage === "Under review" && k < 2;
      const suburb = unsuitable ? r.pick(OUTLYING_SUBURBS) : customer.suburb && !OUTLYING_SUBURBS.includes(customer.suburb) ? customer.suburb : r.pick(SUBURBS).name;
      const e: Enquiry = {
        id: `enq-${String(refN).padStart(4, "0")}`,
        ref: `ENQ-2026-${String(refN).padStart(4, "0")}`,
        customerId: customer.id,
        source: weighted(r, SOURCE_WEIGHTS),
        service,
        message: r.pick(MESSAGES[service]),
        receivedAt,
        estimatedValue: value,
        status: "New enquiry",
        stage,
        priority: weighted<Priority>(r, [["Low", 2], ["Medium", 5], ["High", 3], ["Urgent", service === "Plumbing" ? 3 : 0.5]]),
        assessments: [],
        overrides: [],
        nextAction: "",
        lastActivityAt: receivedAt,
        archived: false,
        notes: [],
        attachments: [],
      };
      refN++;
      if (level >= 1 && r.chance(level >= 2 ? 1 : 0.7)) e.suburb = suburb;
      if (level >= 2 || (level === 1 && r.chance(0.3))) {
        const b = level >= 2 && !(unsuitable && k === 1) ? value : value * 0.35;
        e.budgetMin = Math.round((b * 0.85) / 5000) * 5000;
        e.budgetMax = Math.round((b * 1.15) / 5000) * 5000;
      }
      if (level >= 2 || r.chance(0.35)) e.propertyType = customer.type === "Commercial" ? r.pick(["Office", "Retail", "Restaurant"] as const) : r.pick(["House", "House", "Apartment", "Townhouse"] as const);
      if (level >= 2 && (level >= 3 || r.chance(0.6))) e.address = customer.address;
      if (level >= 2 && (level >= 3 || r.chance(0.7))) e.startDate = r.pick(["January 2027", "February 2027", "March 2027", "Early 2027", "April 2027"]);
      if (level >= 3 && r.chance(0.6)) e.completionTimeline = r.pick(["within 6 weeks", "within 3 months", "by end of April 2027", "8 weeks"]);
      if (level >= 2 && (level >= 3 || r.chance(0.7))) e.ownership = customer.type === "Commercial" && r.chance(0.4) ? "Agent" : "Confirmed";
      if (level >= 3) e.ownership = "Confirmed";
      if (level >= 2 && (level >= 3 || r.chance(0.6))) e.photos = "Yes";
      if (level >= 3) e.plans = r.chance(0.45) ? "Yes" : "No";
      if (level >= 3) e.scope = `${service} — ${e.message.replace(/^(Hi,? )?/, "").slice(0, 120)}`;
      if (e.suburb) customer.suburb = customer.suburb || e.suburb;

      if (level >= 3 && stage !== "Lost") e.status = "Qualified";
      if (stage === "Lost" && k < 4) e.status = "Qualified";
      if (level >= 1) {
        const ev = evaluateEnquiry({ enquiry: e, customer, settings, departments: DEPARTMENTS });
        const asAt = new Date(new Date(receivedAt).getTime() + r.int(20, 240) * 60_000).toISOString();
        const a: Assessment = { id: `asm-${e.id}`, at: asAt, runById: r.pick(["emp-admin", "emp-admin2"]), ...ev };
        e.assessments = [a];
        e.score = a.score;
        e.status = ev.status;
        e.firstResponseAt = new Date(new Date(receivedAt).getTime() + r.int(25, 260) * 60_000).toISOString();
        e.departmentId = level >= 2 ? ev.recommendedDepartmentId : undefined;
        e.supportingDepartmentId = level >= 3 ? ev.supportingDepartmentId : undefined;
        if (level >= 3) e.qualifiedAt = new Date(new Date(receivedAt).getTime() + r.int(1, 3) * 864e5).toISOString();
        log({ at: receivedAt, actorId: "system", text: `Enquiry received via ${e.source}`, refs: [{ type: "enquiry", id: e.id }, { type: "customer", id: customer.id }], kind: "create" });
        log({ at: asAt, actorId: "ai", text: `AI qualification assessment completed — score ${a.score}/100 (${a.status})`, refs: [{ type: "enquiry", id: e.id }], kind: "ai" });
      } else {
        e.unread = k < 5;
        log({ at: receivedAt, actorId: "system", text: `Enquiry received via ${e.source}`, refs: [{ type: "enquiry", id: e.id }, { type: "customer", id: customer.id }], kind: "create" });
      }
      if (si >= stageIndex("Assigned to project manager")) {
        const dep = e.departmentId ?? SERVICE_DEPARTMENT[service];
        e.departmentId = dep;
        let pm = r.pick(PM_BY_DEPT[dep] ?? ["emp-pm-pieter"]);
        if (pm === "emp-pm-daniel" && (usedPm[pm] ?? 0) >= 2) pm = "emp-pm-ayesha";
        usedPm[pm] = (usedPm[pm] ?? 0) + 1;
        e.assignedPmId = pm;
        log({ at: e.qualifiedAt ?? receivedAt, actorId: "emp-admin", text: `Assigned to ${EMPLOYEES.find((x) => x.id === pm)!.name}`, refs: [{ type: "enquiry", id: e.id }, { type: "employee", id: pm }], kind: "assign" });
      }
      if (stage === "Lost") {
        e.lostReason = unsuitable ? "Outside service area" : r.pick(LOST_REASONS);
        e.nextAction = "Closed — lost";
      }
      if (e.photos === "Yes") {
        e.attachments = [att(`${e.id}-p1`, "site-photo-1.jpg", "photo", receivedAt, refN), att(`${e.id}-p2`, "site-photo-2.jpg", "photo", receivedAt, refN + 1)];
        if (e.plans === "Yes") e.attachments.push(att(`${e.id}-pl`, "existing-plans.pdf", "plan", receivedAt, refN + 2));
      }
      e.lastActivityAt = new Date(Math.min(now.getTime(), new Date(receivedAt).getTime() + r.int(1, Math.max(2, daysAgo)) * 864e5 * 0.6)).toISOString();
      if (stage === "Awaiting information") e.lastCommunicationAt = e.firstResponseAt;
      enquiries.push(e);
    }
  }

  // ── Scenario enquiries
  const michael = makeMichael(now);
  const sarah = makeSarah(now);
  customers.push(michael.customer, sarah.customer);
  enquiries.push(michael.enquiry, sarah.enquiry);
  log({ at: michael.enquiry.receivedAt, actorId: "system", text: "Enquiry received via WhatsApp", refs: [{ type: "enquiry", id: michael.enquiry.id }, { type: "customer", id: michael.customer.id }], kind: "create" });
  log({ at: sarah.enquiry.receivedAt, actorId: "system", text: "Enquiry received via Website contact form", refs: [{ type: "enquiry", id: sarah.enquiry.id }, { type: "customer", id: sarah.customer.id }], kind: "create" });

  // ── Quotations
  const quotations: Quotation[] = [];
  let qN = 140;
  const makeQuote = (e: Enquiry, status: QuotationStatus, createdDaysAgo: number) => {
    const c = customers.find((x) => x.id === e.customerId)!;
    const lines = aiDraftLines(e, CATALOGUE);
    const created = at(-createdDaysAgo, bizHour());
    const q: Quotation = {
      id: `quo-${qN}`,
      ref: `Q-2026-${qN}`,
      enquiryId: e.id,
      customerId: c.id,
      title: `${e.service} — ${e.suburb ?? c.suburb}`,
      siteAddress: `${e.address ?? c.address}, ${e.suburb ?? c.suburb}`,
      preparedById: e.assignedPmId ?? "emp-tm-chantal",
      lines,
      markupPct: 0,
      discountPct: status === "Accepted" && r.chance(0.3) ? 5 : 0,
      includeVat: true,
      notes: "Prices exclude any items not listed. Structural items subject to engineer's design.",
      terms: DEFAULT_TERMS,
      status,
      createdAt: created,
      validUntil: at(-createdDaysAgo + 30),
      revisions: [],
      aiDrafted: r.chance(0.6),
    };
    qN++;
    const total = () => quoteTotals(q, settings.finance.vatRate).total;
    q.revisions.push({ at: created, byId: q.preparedById, note: "Draft created", total: total(), status: "Draft" });
    if (status !== "Draft") q.revisions.push({ at: at(-createdDaysAgo + 1, 10), byId: q.preparedById, note: "Submitted for internal approval", total: total(), status: "Awaiting internal approval" });
    if (!["Draft", "Awaiting internal approval"].includes(status)) {
      q.revisions.push({ at: at(-createdDaysAgo + 1, 15), byId: "emp-md", note: "Approved", total: total(), status: "Approved" });
      if (status !== "Approved") {
        q.sentAt = at(-createdDaysAgo + 2, 9);
        q.revisions.push({ at: q.sentAt, byId: "emp-admin", note: "Sent to customer (simulated)", total: total(), status: "Sent" });
      }
    }
    if (["Viewed", "Accepted", "Declined"].includes(status)) q.viewedAt = at(-createdDaysAgo + 3, 19);
    if (status === "Accepted" || status === "Declined") {
      q.decidedAt = at(-createdDaysAgo + r.int(5, 9), 11);
      q.revisions.push({ at: q.decidedAt, byId: "emp-admin", note: status === "Accepted" ? "Customer accepted quotation" : "Customer declined quotation", total: total(), status });
    }
    if (status === "Expired") q.validUntil = at(-2);
    e.estimatedValue = Math.round(quoteTotals(q, settings.finance.vatRate).net);
    quotations.push(q);
    log({ at: created, actorId: q.preparedById, text: `Quotation ${q.ref} created`, refs: [{ type: "quotation", id: q.id }, { type: "enquiry", id: e.id }, { type: "customer", id: c.id }], kind: "create" });
    if (q.sentAt) log({ at: q.sentAt, actorId: "emp-admin", text: `Quotation ${q.ref} sent to customer`, refs: [{ type: "quotation", id: q.id }, { type: "enquiry", id: e.id }], kind: "status" });
    return q;
  };
  const byStage = (s: PipelineStage) => enquiries.filter((e) => e.stage === s && !e.demo);
  byStage("Quotation preparation").forEach((e, i) => makeQuote(e, i < 3 ? "Draft" : "Awaiting internal approval", r.int(1, 4)));
  byStage("Quotation sent").forEach((e, i) => makeQuote(e, i < 5 ? "Sent" : "Viewed", r.int(3, 12)));
  byStage("Negotiation").forEach((e, i) => makeQuote(e, i < 3 ? "Viewed" : "Expired", r.int(12, 34)));
  const wonQuotes = byStage("Won").map((e) => makeQuote(e, "Accepted", r.int(20, 60)));
  byStage("Lost").slice(0, 3).forEach((e) => makeQuote(e, "Declined", r.int(15, 50)));

  // ── Projects
  const projects: Project[] = [];
  const tasks: Task[] = [];
  let pN = 41;
  let tN = 1;
  let invN = 300;
  const mkMilestones = (start: Date, end: Date, doneCount: number): Milestone[] => {
    const span = end.getTime() - start.getTime();
    return MILESTONE_NAMES.map((name, i) => {
      const due = new Date(start.getTime() + (span * (i + 1)) / MILESTONE_NAMES.length).toISOString();
      const done = i < doneCount;
      return { id: `ms-${pN}-${i}`, name, due, done, completedAt: done ? due : undefined };
    });
  };
  const TEAM = ["emp-tm-sipho", "emp-tm-kyle", "emp-tm-ruan", "emp-tm-bongani", "emp-tm-mandla", "emp-tm-jason"];
  const activeStatuses: ProjectStatus[] = ["Planning", "Awaiting commencement", "In progress", "In progress", "In progress", "In progress", "In progress", "Snagging", "In progress", "On hold", "Awaiting inspection", "In progress", "Snagging", "Planning", "In progress"];
  const TASK_TEMPLATES = [
    ["Confirm material order with supplier", "Procurement"],
    ["Book structural engineer inspection", "Structural"],
    ["Install kitchen base units", "Installation"],
    ["Waterproof shower area", "Installation"],
    ["Electrical first fix", "Electrical"],
    ["Tile bathroom walls", "Finishing"],
    ["Paint ceilings and walls", "Finishing"],
    ["Upload progress photographs", "Reporting"],
    ["Snag walk-through with customer", "Handover"],
    ["Order skip and site protection", "Site"],
    ["Prepare COC documentation", "Compliance"],
    ["Fit skirting and internal doors", "Carpentry"],
  ];

  const makeProject = (opts: { customerId: string; enquiryId?: string; quotationId?: string; service: ServiceType; suburb: string; address: string; pmId: string; value: number; status: ProjectStatus; startDays: number; durationDays: number; teamIdx: number }) => {
    const start = new Date(today.getTime() + opts.startDays * 864e5);
    const end = new Date(start.getTime() + opts.durationDays * 864e5);
    const elapsed = Math.max(0, Math.min(1, (now.getTime() - start.getTime()) / (end.getTime() - start.getTime())));
    const doneCount =
      opts.status === "Completed" ? 11 : opts.status === "Snagging" ? 9 : opts.status === "Awaiting inspection" ? 9 : opts.status === "Planning" ? 1 : opts.status === "Awaiting commencement" ? 2 : Math.max(2, Math.min(8, Math.round(elapsed * 11) - (opts.teamIdx % 4 === 0 ? 2 : 0)));
    const id = `prj-${pN}`;
    const estMaterials = Math.round(opts.value * 0.42);
    const estLabour = Math.round(opts.value * 0.26);
    const progressFrac = doneCount / 11;
    const overrun = opts.teamIdx % 5 === 1 ? 1.22 : opts.teamIdx % 7 === 3 ? 1.1 : 0.95;
    const spend = (estMaterials + estLabour) * progressFrac * overrun;
    const expenses: Expense[] = [];
    if (spend > 0) {
      const parts: [Expense["category"], number, string][] = [
        ["Materials", 0.55, "Materials — supplier invoices"],
        ["Labour", 0.3, "Labour — weekly wages"],
        ["Subcontractor", 0.1, "Subcontractor — electrical"],
        ["Equipment", 0.05, "Equipment & skip hire"],
      ];
      parts.forEach(([category, f, description], i) =>
        expenses.push({ id: `exp-${id}-${i}`, at: new Date(start.getTime() + (i + 1) * 5 * 864e5).toISOString(), category, description, amount: Math.round(spend * f), status: "Paid" }),
      );
      if (opts.status !== "Completed") expenses.push({ id: `exp-${id}-c`, at: at(-2), category: "Materials", description: "Outstanding purchase order — finishes", amount: Math.round(estMaterials * 0.08), status: "Committed" });
    }
    const invoices: Invoice[] = [];
    if (opts.status !== "Planning") {
      invoices.push({ id: `inv-${invN}`, ref: `INV-${invN++}`, amount: Math.round(opts.value * 0.4), issuedAt: start.toISOString(), dueAt: new Date(start.getTime() + 7 * 864e5).toISOString(), status: "Paid" });
    }
    if (progressFrac >= 0.45) {
      const issued = new Date(Math.min(now.getTime() - 3 * 864e5, start.getTime() + (end.getTime() - start.getTime()) * 0.5));
      const due = new Date(issued.getTime() + 14 * 864e5);
      invoices.push({ id: `inv-${invN}`, ref: `INV-${invN++}`, amount: Math.round(opts.value * 0.4), issuedAt: issued.toISOString(), dueAt: due.toISOString(), status: opts.status === "Completed" || r.chance(0.5) ? "Paid" : due.getTime() < now.getTime() ? "Overdue" : "Outstanding" });
    }
    if (opts.status === "Completed") {
      invoices.push({ id: `inv-${invN}`, ref: `INV-${invN++}`, amount: opts.value - Math.round(opts.value * 0.4) * 2, issuedAt: end.toISOString(), dueAt: new Date(end.getTime() + 14 * 864e5).toISOString(), status: r.chance(0.8) ? "Paid" : "Outstanding" });
    }
    const team = [TEAM[opts.teamIdx % TEAM.length], TEAM[(opts.teamIdx + 2) % TEAM.length]];
    if (opts.teamIdx % 3 === 0 && !team.includes("emp-tm-sipho")) team[1] = "emp-tm-sipho";
    const p: Project = {
      id,
      ref: `PRJ-2026-${String(pN).padStart(3, "0")}`,
      name: `${opts.service} — ${opts.suburb}`,
      customerId: opts.customerId,
      enquiryId: opts.enquiryId,
      quotationId: opts.quotationId,
      location: `${opts.address}, ${opts.suburb}`,
      suburb: opts.suburb,
      pmId: opts.pmId,
      departmentId: SERVICE_DEPARTMENT[opts.service],
      teamIds: team,
      scope: `${opts.service} as per approved quotation.`,
      contractValue: opts.value,
      estMaterials,
      estLabour,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      status: opts.status,
      milestones: mkMilestones(start, end, doneCount),
      expenses,
      changeOrders:
        opts.teamIdx % 4 === 2
          ? [{ id: `co-${id}`, ref: `CO-${pN}-1`, description: "Additional plug points in scullery", reason: "Customer request during installation", amount: 6_800, timelineDays: 2, status: opts.teamIdx % 8 === 2 ? "Pending" : "Approved", createdAt: at(-6), createdById: opts.pmId }]
          : [],
      snags:
        opts.status === "Snagging"
          ? [
              { id: `sn-${id}-1`, description: "Cabinet door alignment — pantry", location: "Kitchen", assigneeId: "emp-tm-ruan", due: at(3), status: "Open", photo: true, createdAt: at(-2) },
              { id: `sn-${id}-2`, description: "Paint touch-up behind door", location: "Lounge", assigneeId: "emp-tm-bongani", due: at(2), status: "Resolved", photo: false, createdAt: at(-3) },
              { id: `sn-${id}-3`, description: "Silicone bead in shower", location: "Bathroom", assigneeId: "emp-tm-kyle", due: at(-1), status: "Open", photo: true, createdAt: at(-4) },
            ]
          : [],
      documents: [att(`${id}-d1`, "Approved quotation.pdf", "document", start.toISOString(), 1), att(`${id}-d2`, "Site assessment report.pdf", "document", start.toISOString(), 2)],
      photos: doneCount > 3 ? [1, 2, 3, 4].map((i) => att(`${id}-ph${i}`, `progress-${i}.jpg`, "photo", start.toISOString(), i + opts.teamIdx)) : [],
      invoices,
      createdAt: new Date(start.getTime() - 10 * 864e5).toISOString(),
      completedAt: opts.status === "Completed" ? end.toISOString() : undefined,
    };
    pN++;
    projects.push(p);
    log({ at: p.createdAt, actorId: "emp-admin", text: `Project ${p.ref} created`, refs: [{ type: "project", id }, { type: "customer", id: opts.customerId }, ...(opts.enquiryId ? [{ type: "enquiry" as const, id: opts.enquiryId }] : [])], kind: "create" });

    // tasks
    if (opts.status !== "Completed") {
      const n = 3 + (opts.teamIdx % 3);
      for (let i = 0; i < n; i++) {
        const [title] = TASK_TEMPLATES[(opts.teamIdx * 3 + i) % TASK_TEMPLATES.length];
        const due = r.int(-6, 14);
        const isDone = progressFrac > 0.3 && i === 0 ? true : r.chance(0.25);
        const assignee = i === n - 1 ? opts.pmId : team[i % team.length];
        tasks.push({
          id: `tsk-${String(tN++).padStart(3, "0")}`,
          title,
          description: `${title} for ${p.name}.`,
          assigneeId: assignee,
          projectId: id,
          departmentId: p.departmentId,
          priority: r.pick(["Low", "Medium", "Medium", "High", "Urgent"] as Priority[]),
          dueDate: at(due, 16),
          status: isDone ? "Done" : due < 0 ? r.pick(["To do", "In progress", "Blocked"]) : r.pick(["To do", "To do", "In progress"]),
          checklist: [
            { id: `cl-${tN}-1`, label: "Confirm requirements", done: isDone || r.chance(0.5) },
            { id: `cl-${tN}-2`, label: "Complete work", done: isDone },
            { id: `cl-${tN}-3`, label: "Upload photographs", done: isDone },
          ],
          createdAt: at(-r.int(5, 20)),
          completedAt: isDone ? at(-r.int(0, 4)) : undefined,
        });
      }
    }
    return p;
  };

  // Active projects from won enquiries (8) + older active (7)
  const wonEnq = byStage("Won");
  wonEnq.slice(0, 8).forEach((e, i) => {
    const q = wonQuotes[i];
    const c = customers.find((x) => x.id === e.customerId)!;
    const p = makeProject({
      customerId: c.id, enquiryId: e.id, quotationId: q.id, service: e.service, suburb: e.suburb ?? c.suburb, address: e.address ?? c.address,
      pmId: e.assignedPmId!, value: Math.round(quoteTotals(q, settings.finance.vatRate).net), status: activeStatuses[i], startDays: -r.int(4, 40), durationDays: r.int(35, 120), teamIdx: i,
    });
    e.projectId = p.id;
    q.projectId = p.id;
    e.nextAction = "Converted to project";
  });
  for (let i = 8; i < 15; i++) {
    const service = weighted(r, SERVICE_WEIGHTS.filter(([s]) => !["Plumbing", "Architectural Design"].includes(s)) as [ServiceType, number][]);
    const c = customers[(i * 7) % 56];
    const [vMin, vMax] = SERVICE_VALUE[service];
    const dep = SERVICE_DEPARTMENT[service];
    let pm = r.pick(PM_BY_DEPT[dep] ?? ["emp-pm-pieter"]);
    if (pm === "emp-pm-daniel") pm = i === 9 ? "emp-pm-daniel" : "emp-pm-marco";
    makeProject({ customerId: c.id, service, suburb: c.suburb, address: c.address, pmId: pm, value: Math.round((vMin + r.next() * (vMax - vMin)) / 1000) * 1000, status: activeStatuses[i], startDays: -r.int(10, 75), durationDays: r.int(45, 130), teamIdx: i });
  }
  // Completed (10)
  for (let i = 0; i < 10; i++) {
    const service = weighted(r, SERVICE_WEIGHTS);
    const c = customers[(i * 5 + 3) % 56];
    const [vMin, vMax] = SERVICE_VALUE[service];
    const dep = SERVICE_DEPARTMENT[service];
    const pm = r.pick(PM_BY_DEPT[dep] ?? ["emp-pm-pieter"]);
    makeProject({ customerId: c.id, service, suburb: c.suburb, address: c.address, pmId: pm, value: Math.round((vMin + r.next() * (vMax - vMin)) / 1000) * 1000, status: "Completed", startDays: -r.int(120, 200), durationDays: r.int(30, 90), teamIdx: i + 20 });
  }

  // Enquiry follow-up tasks
  const fuEnq = enquiries.filter((e) => ["Awaiting information", "Qualified", "Assigned to project manager", "Quotation sent"].includes(e.stage)).slice(0, 14);
  fuEnq.forEach((e, i) => {
    const assignee = e.assignedPmId ?? (i % 2 ? "emp-admin" : "emp-admin2");
    const due = r.int(-3, 6);
    const done = r.chance(0.2);
    tasks.push({
      id: `tsk-${String(tN++).padStart(3, "0")}`,
      title: e.stage === "Quotation sent" ? `Follow up quotation — ${customers.find((c) => c.id === e.customerId)!.name}` : e.stage === "Awaiting information" ? `Chase missing information — ${e.ref}` : `Contact customer to book site visit — ${e.ref}`,
      description: `Follow-up action for ${e.ref} (${e.service}).`,
      assigneeId: assignee,
      enquiryId: e.id,
      departmentId: e.departmentId ?? "dep-ops",
      priority: e.priority,
      dueDate: at(due, 12),
      status: done ? "Done" : "To do",
      checklist: [{ id: `cl-f${i}`, label: "Contact customer", done }],
      createdAt: at(-r.int(1, 6)),
      completedAt: done ? at(-1) : undefined,
    });
    if (!done && due < 0) e.nextActionDue = at(due, 12);
  });

  // ── Next actions
  for (const e of enquiries) {
    if (e.nextAction) continue;
    const map: Partial<Record<PipelineStage, string>> = {
      "New enquiry": "Run AI qualification assessment",
      "Awaiting information": "Awaiting customer reply — follow up",
      "Under review": e.status === "Potentially unsuitable" ? "Manual review — confirm suitability" : "Review assessment and approve qualification",
      Qualified: "Allocate project manager",
      "Assigned to project manager": "Schedule site visit",
      "Site visit scheduled": "Attend site visit",
      "Site assessment completed": "Prepare quotation",
      "Quotation preparation": "Finalise quotation for approval",
      "Quotation sent": "Follow up on quotation",
      Negotiation: "Negotiate scope and pricing",
      Won: "Create project",
    };
    e.nextAction = map[e.stage] ?? "Review";
    if (!e.nextActionDue && ["Awaiting information", "Quotation sent", "Negotiation"].includes(e.stage)) {
      const ref = new Date(e.lastCommunicationAt ?? e.lastActivityAt).getTime();
      e.nextActionDue = new Date(ref + (e.stage === "Awaiting information" ? 2 : 5) * 864e5).toISOString();
    }
  }

  // ── Appointments
  const appointments: Appointment[] = [];
  let aN = 1;
  const checklist = (labels: string[], done = false) => labels.map((label, i) => ({ id: `chk-${aN}-${i}`, label, done }));
  const VISIT_CHECKLIST = ["Confirm access and parking", "Measure all affected areas", "Photograph existing conditions", "Assess structural elements", "Check plumbing & electrical positions", "Confirm finishes and customer preferences", "Discuss budget and timeline"];
  byStage("Site visit scheduled").forEach((e, i) => {
    const c = customers.find((x) => x.id === e.customerId)!;
    const day = 1 + (i % 8);
    const h = [8, 10, 13, 15][i % 4];
    const a: Appointment = {
      id: `apt-${String(aN++).padStart(3, "0")}`, type: "Site visit", title: `Site visit — ${c.name}`, start: at(day, h), end: at(day, h + 1), employeeIds: [e.assignedPmId!], customerId: c.id, enquiryId: e.id,
      location: `${e.address ?? c.address}, ${e.suburb ?? c.suburb}`, notes: `Assess scope for ${e.service.toLowerCase()}.`, status: i % 3 === 0 ? "Scheduled" : "Confirmed", checklist: checklist(VISIT_CHECKLIST), createdAt: at(-2),
    };
    appointments.push(a);
    log({ at: a.createdAt, actorId: "emp-admin", text: `Site visit booked for ${a.start.slice(0, 10)}`, refs: [{ type: "enquiry", id: e.id }, { type: "appointment", id: a.id }], kind: "schedule" });
  });
  [...byStage("Site assessment completed"), ...byStage("Quotation preparation"), ...byStage("Quotation sent").slice(0, 3)].forEach((e, i) => {
    const c = customers.find((x) => x.id === e.customerId)!;
    const day = -(3 + i * 2);
    appointments.push({
      id: `apt-${String(aN++).padStart(3, "0")}`, type: "Site visit", title: `Site visit — ${c.name}`, start: at(day, 10), end: at(day, 11), employeeIds: [e.assignedPmId!], customerId: c.id, enquiryId: e.id,
      location: `${e.address ?? c.address}, ${e.suburb ?? c.suburb}`, notes: "", status: "Completed", checklist: checklist(VISIT_CHECKLIST, true),
      findings: "Measurements taken; existing services in reasonable condition. Customer confirmed finishes and budget.", outcome: "Proceed to quotation", createdAt: at(day - 4),
    });
  });
  // a cancelled visit and one requiring info
  appointments.push({ id: `apt-${String(aN++).padStart(3, "0")}`, type: "Site visit", title: "Site visit — cancelled by customer", start: at(-6, 14), end: at(-6, 15), employeeIds: ["emp-pm-ayesha"], customerId: customers[12].id, location: `${customers[12].address}, ${customers[12].suburb}`, notes: "Customer postponed project.", status: "Cancelled", checklist: [], createdAt: at(-12) });
  const lostE = byStage("Lost")[4];
  appointments.push({ id: `apt-${String(aN++).padStart(3, "0")}`, type: "Site visit", title: `Site visit — ${customers.find((c) => c.id === lostE.customerId)!.name}`, start: at(-15, 9), end: at(-15, 10), employeeIds: [lostE.assignedPmId ?? "emp-pm-marco"], customerId: lostE.customerId, enquiryId: lostE.id, location: customers.find((c) => c.id === lostE.customerId)!.address, notes: "", status: "Completed", checklist: checklist(VISIT_CHECKLIST, true), findings: "Customer did not have a budget or ownership confirmation — visit did not lead to a quotation.", outcome: "Further information required", createdAt: at(-18) });

  const misc: [Appointment["type"], string, number, number, string[], string, Partial<Appointment>][] = [
    ["Internal meeting", "Weekly operations meeting", 0, 8, ["emp-md", "emp-admin", "emp-pm-daniel", "emp-pm-ayesha", "emp-pm-pieter"], "Head office boardroom", {}],
    ["Internal meeting", "Weekly operations meeting", 7, 8, ["emp-md", "emp-admin", "emp-pm-daniel", "emp-pm-ayesha", "emp-pm-pieter"], "Head office boardroom", {}],
    ["Internal meeting", "Estimating review", 2, 14, ["emp-tm-chantal", "emp-md"], "Head office", {}],
    ["Internal meeting", "Monthly management review", 9, 10, ["emp-md", "emp-admin"], "Head office boardroom", {}],
    ["Customer consultation", "Design consultation — finishes selection", 1, 11, ["emp-pm-ayesha"], "Showroom, Milnerton", { customerId: customers[3].id }],
    ["Customer consultation", "Commercial fit-out consultation", 3, 10, ["emp-pm-grant"], "Century City", { customerId: customers[5].id }],
    ["Customer consultation", "Plans review meeting", 4, 15, ["emp-pm-fatima"], "Online (Teams)", { customerId: customers[9].id }],
    ["Customer consultation", "Kitchen layout consultation", -2, 10, ["emp-pm-daniel"], "Table View", { customerId: customers[14].id, status: "Completed" }],
    ["Quotation deadline", "Quotation due — commercial fit-out", 2, 17, ["emp-pm-grant"], "—", {}],
    ["Quotation deadline", "Quotation due — bathroom renovation", 4, 17, ["emp-pm-ayesha"], "—", {}],
    ["Quotation deadline", "Quotation due — maintenance contract", 6, 17, ["emp-pm-lindiwe"], "—", {}],
    ["Follow-up reminder", "Follow up: outstanding quotation", 1, 9, ["emp-admin"], "—", {}],
    ["Follow-up reminder", "Follow up: missing information requests", 0, 14, ["emp-admin2"], "—", {}],
    ["Follow-up reminder", "Follow up: deposit invoice", 3, 9, ["emp-admin"], "—", {}],
  ];
  for (const [type, title, day, h, emps, location, extra] of misc) {
    appointments.push({ id: `apt-${String(aN++).padStart(3, "0")}`, type, title, start: at(day, h), end: at(day, h + (type === "Quotation deadline" || type === "Follow-up reminder" ? 0.5 : 1)), employeeIds: emps, location, notes: "", status: "Scheduled", checklist: [], createdAt: at(-5), ...extra });
  }
  projects.filter((p) => p.status !== "Completed").slice(0, 7).forEach((p, i) => {
    const next = p.milestones.find((m) => !m.done);
    const isInspection = i % 2 === 1;
    const day = 1 + i * 2;
    appointments.push({
      id: `apt-${String(aN++).padStart(3, "0")}`, type: isInspection ? "Project inspection" : "Project milestone", title: isInspection ? `Quality inspection — ${p.name}` : `Milestone: ${next?.name ?? "Handover"} — ${p.name}`,
      start: at(day, isInspection ? 11 : 9), end: at(day, isInspection ? 12 : 10), employeeIds: [p.pmId, ...(isInspection ? [] : [p.teamIds[0]])], customerId: p.customerId, projectId: p.id, location: p.location, notes: "", status: "Scheduled", checklist: [], createdAt: at(-4),
    });
  });

  // ── Communications
  const communications: Communication[] = [];
  let mN = 1;
  const pushMsg = (m: Omit<Communication, "id">) => communications.push({ id: `msg-${String(mN++).padStart(3, "0")}`, ...m });
  for (const e of enquiries) {
    if (e.demo) continue;
    const c = customers.find((x) => x.id === e.customerId)!;
    const ch: Communication["channel"] = e.source === "WhatsApp" ? "WhatsApp" : e.source === "Telephone" ? "Phone" : "Email";
    const asm = e.assessments[0];
    if (e.stage === "Awaiting information" && asm) {
      pushMsg({ customerId: c.id, enquiryId: e.id, channel: ch === "Phone" ? "WhatsApp" : ch, direction: "out", subject: `Your ${e.service.toLowerCase()} enquiry`, body: asm.draftMessage, at: e.firstResponseAt!, read: true, status: "sent", aiDrafted: true, authorId: asm.runById, followUpAt: e.nextActionDue });
    }
    const si = stageIndex(e.stage);
    if (si >= stageIndex("Site visit scheduled") && si <= stageIndex("Negotiation") && mN < 60) {
      pushMsg({ customerId: c.id, enquiryId: e.id, channel: ch === "Phone" ? "Email" : ch, direction: "in", body: `Thanks — ${e.startDate ? `we'd still like to start ${e.startDate}.` : "looking forward to hearing from you."} Please let me know if you need anything else.`, at: e.lastActivityAt, read: e.stage !== "Quotation sent", status: "received" });
    }
  }
  quotations.filter((q) => q.sentAt).slice(0, 10).forEach((q) => {
    pushMsg({ customerId: q.customerId, enquiryId: q.enquiryId, channel: "Email", direction: "out", subject: `Quotation ${q.ref}`, body: `Dear ${customers.find((c) => c.id === q.customerId)!.name.split(" ")[0]},\n\nPlease find attached quotation ${q.ref} for your project. Let us know if you have any questions.\n\n${settings.comms.signature}`, at: q.sentAt!, read: true, status: "sent", authorId: "emp-admin" });
  });
  projects.filter((p) => p.status !== "Completed" && p.status !== "Planning").slice(0, 6).forEach((p) => {
    pushMsg({ customerId: p.customerId, projectId: p.id, channel: "WhatsApp", direction: "out", body: `Hi ${customers.find((c) => c.id === p.customerId)!.name.split(" ")[0]}, quick update on your project: ${p.milestones.filter((m) => m.done).slice(-1)[0]?.name ?? "planning"} is complete and the team is moving to the next phase.`, at: at(-r.int(1, 6), 16), read: true, status: "sent", authorId: p.pmId, aiDrafted: true });
  });
  [0, 1, 2].forEach((i) => {
    const p = projects[i];
    pushMsg({ customerId: p.customerId, projectId: p.id, channel: "Internal", direction: "internal", body: "Supplier confirmed delivery of finishes for Thursday. Site team notified.", at: at(-1, 11 + i), read: true, status: "logged", authorId: p.pmId });
  });
  pushMsg({ customerId: customers[20].id, channel: "Phone", direction: "in", body: "Call logged: customer asked about availability for a bathroom quote in January. Requested callback.", at: at(-1, 10), read: false, status: "logged", authorId: "emp-admin2" });

  // ── AI receptionist call records
  const calls: CallRecord[] = [];
  const CALL_SCRIPTS: [ServiceType, string, CallRecord["outcome"]][] = [
    ["Bathroom Renovation", "I'd like to renovate my bathroom — new shower and tiles.", "Enquiry created"],
    ["Plumbing", "My geyser is leaking from the bottom.", "Callback requested"],
    ["Kitchen Renovation", "We're thinking of redoing our kitchen next year.", "Enquiry created"],
    ["Property Maintenance", "I manage a block of flats and need a maintenance contractor.", "Enquiry created"],
    ["Painting", "Just want to know if you do exterior painting.", "Information provided"],
    ["Waterproofing", "Our roof is leaking into the bedroom.", "Enquiry created"],
    ["Commercial Renovation", "We need an office fit-out in Century City.", "Callback requested"],
    ["Flooring", "Do you install vinyl flooring?", "Information provided"],
    ["Kitchen Renovation", "I'm calling about the quote you sent last week.", "Existing customer"],
    ["Building Alterations", "We want to add a room in Paarl.", "Not suitable"],
  ];
  for (let i = 0; i < 18; i++) {
    const [service, opening, outcome] = CALL_SCRIPTS[i % CALL_SCRIPTS.length];
    const c = customers[(i * 3 + 1) % 56];
    const suburb = outcome === "Not suitable" ? "Paarl" : c.suburb;
    const linked = outcome === "Enquiry created" ? enquiries.find((e) => e.source === "Telephone" && e.service === service && !calls.some((x) => x.enquiryId === e.id)) : undefined;
    calls.push({
      id: `call-${String(i + 1).padStart(3, "0")}`,
      callerName: linked ? customers.find((x) => x.id === linked.customerId)!.name : c.name,
      phone: linked ? customers.find((x) => x.id === linked.customerId)!.phone : c.phone,
      at: at(-Math.floor(i * 1.6), 8 + (i % 9), (i * 13) % 60),
      durationSec: 95 + ((i * 37) % 240),
      outcome,
      service,
      suburb,
      transcript: [
        { speaker: "AI", text: `Good ${i % 2 ? "afternoon" : "morning"}, thank you for calling Yankees Projects. How may I assist you today?` },
        { speaker: "Caller", text: opening },
        { speaker: "AI", text: "Certainly. Could you please confirm the location of the property and provide a brief description of the work you are considering?" },
        { speaker: "Caller", text: `It's in ${suburb}. ${outcome === "Information provided" ? "I'm just gathering information for now." : "It's a fairly standard job, nothing structural."}` },
        { speaker: "AI", text: outcome === "Not suitable" ? `Thank you. ${suburb} is outside our usual service area, so I'll ask a team member to call you back to confirm whether we can assist.` : "Thank you. Do you have an approximate budget and a preferred start date?" },
        ...(outcome === "Not suitable" ? [] : [{ speaker: "Caller" as const, text: "Not sure on budget yet, maybe early next year." }]),
        { speaker: "AI", text: outcome === "Callback requested" ? "I've noted your details and requested a callback from the relevant team. Is this the best number to reach you?" : "Thank you. I've captured your details and a member of our team will follow up shortly." },
      ],
      summary: `${outcome === "Existing customer" ? "Existing customer" : "Caller"} enquired about ${service.toLowerCase()} in ${suburb}. ${outcome === "Not suitable" ? "Property outside the standard service area." : "Budget and start date not yet confirmed."}`,
      recommendedAction: outcome === "Callback requested" ? "Call back within 2 business hours" : outcome === "Enquiry created" ? "Review enquiry and request missing information" : outcome === "Not suitable" ? "Manual review — outside service area" : "No action required",
      enquiryId: linked?.id,
    });
  }

  // ── Automations
  const autoDefs: [string, string, string, string, string, Automation["channel"], number, boolean, boolean][] = [
    ["auto-ack", "New enquiry acknowledgement", "Sends a friendly acknowledgement to every new enquiry so customers know they've been heard.", "New enquiry received", "Prepare acknowledgement message (simulated send)", "Email", 0, false, true],
    ["auto-missing", "Missing information follow-up", "When qualification finds gaps, drafts a message requesting the missing details.", "Qualification information is incomplete", "Draft request for missing information for staff review", "WhatsApp", 0, true, true],
    ["auto-allocate", "Department allocation", "Recommends the right department and project manager once an enquiry is ready for review.", "Enquiry ready for review", "Recommend department and project manager", "In-app", 0, true, true],
    ["auto-visit-reminder", "Site visit reminder", "Reminds customers of upcoming site visits the day before.", "Appointment within 24 hours", "Generate customer appointment reminder", "WhatsApp", 24, false, true],
    ["auto-quote-fu", "Quotation follow-up", "Prepares a polite follow-up when a quotation has had no response.", "Quotation sent without response for 5 days", "Prepare follow-up message", "Email", 120, true, true],
    ["auto-overdue", "Overdue task notification", "Alerts the assigned employee when a task passes its due date.", "Task reaches due date without completion", "Notify the assigned employee", "In-app", 0, false, true],
    ["auto-progress", "Project progress update", "Drafts a customer progress update whenever a milestone is completed.", "Project milestone completed", "Prepare customer progress update", "WhatsApp", 0, true, true],
    ["auto-report", "Management reporting", "Generates a management summary at the end of each reporting period.", "End of reporting period (weekly)", "Generate management summary", "Internal", 0, false, true],
    ["auto-unassigned", "Unassigned enquiry escalation", "Escalates enquiries that remain unassigned for more than 4 business hours.", "Enquiry unassigned for 4 hours", "Notify office administrator", "In-app", 4, false, false],
    ["auto-expiry", "Quotation expiry warning", "Warns the project manager three days before a quotation expires.", "Quotation expires within 3 days", "Notify project manager and draft customer reminder", "Internal", 0, false, false],
  ];
  const automations: Automation[] = autoDefs.map(([key, name, description, trigger, action, channel, delayHours, requireApproval, enabled], i) => {
    const runCount = enabled ? 12 + ((i * 17) % 60) : 0;
    const history = enabled
      ? Array.from({ length: 4 }, (_, k) => ({ id: `run-${key}-${k}`, at: at(-k - (i % 3), 8 + k * 2, 15), result: (k === 3 && i === 4 ? "Skipped" : "Success") as "Success" | "Skipped", detail: k === 3 && i === 4 ? "No quotations matched the condition" : `${action} — completed` }))
      : [];
    return { id: key, key, name, description, trigger, conditions: [], action, channel, delayHours, requireApproval, enabled, lastRunAt: history[0]?.at, runCount, history };
  });

  // ── Integrations
  const integrations: Integration[] = [
    ["int-web", "Website enquiry forms", "Enquiry capture", "Capture website contact-form submissions directly into the enquiry inbox.", ["No re-typing of enquiries", "Instant acknowledgement", "Source tracking"], "Simulated"],
    ["int-wa", "WhatsApp Business", "Messaging", "Send and receive WhatsApp messages from the communications centre.", ["Customers reply where they already are", "Full conversation history per enquiry"], "Simulated"],
    ["int-outlook", "Microsoft Outlook", "Email", "Two-way sync of customer emails with enquiries and projects.", ["Emails filed automatically", "Shared team visibility"], "Not connected"],
    ["int-gmail", "Gmail", "Email", "Two-way sync of customer emails with enquiries and projects.", ["Emails filed automatically", "Shared team visibility"], "Not connected"],
    ["int-gcal", "Google Calendar", "Calendar", "Sync site visits and appointments with staff calendars.", ["No double bookings", "Mobile reminders for PMs"], "Not connected"],
    ["int-mscal", "Microsoft Calendar", "Calendar", "Sync site visits and appointments with Outlook calendars.", ["No double bookings", "Mobile reminders for PMs"], "Not connected"],
    ["int-acc", "Accounting software (generic)", "Accounting", "Push accepted quotations and invoices to your accounting package.", ["No double capture", "Faster invoicing"], "Planned"],
    ["int-xero", "Xero", "Accounting", "Create invoices and track payments in Xero.", ["Automatic invoice creation", "Payment status in project budgets"], "Not connected"],
    ["int-sage", "Sage", "Accounting", "Create invoices and track payments in Sage Business Cloud.", ["Automatic invoice creation", "Payment status in project budgets"], "Not connected"],
    ["int-pastel", "Pastel", "Accounting", "Export invoices and customer records to Pastel.", ["Consistent customer records", "Reduced admin"], "Not connected"],
    ["int-gdrive", "Google Drive", "Documents", "Store project documents and photos in shared Drive folders.", ["Organised project folders", "Secure sharing with customers"], "Not connected"],
    ["int-onedrive", "Microsoft OneDrive", "Documents", "Store project documents and photos in OneDrive / SharePoint.", ["Organised project folders", "Secure sharing with customers"], "Not connected"],
    ["int-voice", "AI telephone receptionist", "Telephony", "AI voice agent that answers calls, captures details and creates enquiries.", ["No missed calls after hours", "Consistent qualification questions"], "Simulated"],
  ].map(([id, name, category, description, benefits, status]) => ({ id, name, category, description, benefits, status, config: {} }) as unknown as Integration);

  // ── Notifications
  const notifications: AppNotification[] = [
    { id: "ntf-s1", at: sarah.enquiry.receivedAt, title: "New website enquiry", body: "Sarah Mitchell — Kitchen Renovation", kind: "enquiry", href: `/enquiries/${sarah.enquiry.id}`, read: false },
    { id: "ntf-s2", at: michael.enquiry.receivedAt, title: "New WhatsApp enquiry", body: "Michael Adams — Full Residential Renovation", kind: "enquiry", href: `/enquiries/${michael.enquiry.id}`, read: false },
    { id: "ntf-s3", at: at(0, 7, 30), title: "Overdue tasks", body: `${tasks.filter((t) => t.status !== "Done" && new Date(t.dueDate) < today).length} tasks are past their due date`, kind: "task", href: "/tasks?view=overdue", read: false },
    { id: "ntf-s4", at: at(-1, 15), title: "Quotation awaiting approval", body: `${quotations.find((q) => q.status === "Awaiting internal approval")?.ref ?? ""} requires approval`, kind: "quotation", href: "/quotations?status=Awaiting%20internal%20approval", read: false },
    { id: "ntf-s5", at: at(-1, 11), title: "Quotation accepted", body: `${wonQuotes[0]?.ref} accepted by customer`, kind: "quotation", href: `/quotations/${wonQuotes[0]?.id}`, read: true },
    { id: "ntf-s6", at: at(-1, 8), title: "Automation executed", body: "Management reporting — weekly summary generated", kind: "automation", href: "/automations", read: true },
    { id: "ntf-s7", at: at(-2, 16), title: "Milestone completed", body: `${projects[2].name} — ${projects[2].milestones.filter((m) => m.done).slice(-1)[0]?.name}`, kind: "milestone", href: `/projects/${projects[2].id}`, read: true },
    { id: "ntf-s8", at: at(-2, 9), title: "Site visit booked", body: appointments[0]?.title ?? "", kind: "visit", href: `/site-visits/${appointments[0]?.id}`, read: true },
  ];

  // ── History (six months before the current month)
  const history = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(today.getFullYear(), today.getMonth() - 6 + i, 1);
    const enq = [61, 68, 72, 66, 79, 84][i];
    const quotes = Math.round(enq * 0.3);
    return {
      month: d.toISOString(),
      enquiries: enq,
      qualified: Math.round(enq * [0.48, 0.5, 0.52, 0.51, 0.55, 0.56][i]),
      won: [6, 7, 8, 7, 9, 10][i],
      revenue: [1_420_000, 1_610_000, 1_540_000, 1_880_000, 2_050_000, 2_210_000][i],
      quotes,
      accepted: Math.round(quotes * [0.34, 0.36, 0.38, 0.35, 0.4, 0.42][i]),
    };
  });

  return {
    seededAt: now.toISOString(),
    departments: DEPARTMENTS.map((d) => ({ ...d })),
    employees: EMPLOYEES.map((e) => ({ ...e })),
    customers,
    enquiries,
    communications,
    appointments,
    catalogue: CATALOGUE.map((c) => ({ ...c })),
    quotations,
    projects,
    tasks,
    activities: activities.sort((a, b) => b.at.localeCompare(a.at)),
    notifications,
    automations,
    calls,
    integrations,
    settings,
    history,
    counters: { enquiry: 188, quotation: qN, project: pN, changeOrder: 1 },
  };
}
