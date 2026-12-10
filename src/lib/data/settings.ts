import type { AppRole, Settings } from "@/lib/types";
import { branding } from "@/config/branding";
import { DEFAULT_BUDGET_GUIDELINES, DEFAULT_SERVICE_AREAS, DEFAULT_WEIGHTS } from "@/lib/data/reference";
import { DEFAULT_TEMPLATES } from "@/lib/engines/communications";

export const ALL_MODULES = [
  "dashboard", "notifications", "enquiries", "qualification", "pipeline", "customers", "communications",
  "site-visits", "calendar", "quotations", "projects", "tasks", "team", "finance", "reports", "assistant",
  "automations", "receptionist", "integrations", "settings",
] as const;
export type ModuleKey = (typeof ALL_MODULES)[number];

export const DEFAULT_PERMISSIONS: Settings["permissions"] = {
  director: { modules: [...ALL_MODULES], approveQuotes: true, assign: true, viewFinance: true, admin: true },
  admin: {
    modules: ["dashboard", "notifications", "enquiries", "qualification", "pipeline", "customers", "communications", "site-visits", "calendar", "quotations", "projects", "tasks", "team", "assistant", "automations", "receptionist", "integrations", "settings"],
    approveQuotes: false,
    assign: true,
    viewFinance: false,
    admin: true,
  },
  pm: {
    modules: ["dashboard", "notifications", "enquiries", "qualification", "pipeline", "customers", "communications", "site-visits", "calendar", "quotations", "projects", "tasks", "team", "assistant"],
    approveQuotes: false,
    assign: false,
    viewFinance: false,
    admin: false,
  },
  team: { modules: ["dashboard", "notifications", "projects", "tasks", "calendar"], approveQuotes: false, assign: false, viewFinance: false, admin: false },
};

export const ROLE_LABEL: Record<AppRole, string> = {
  director: "Managing Director",
  admin: "Office Administrator",
  pm: "Project Manager",
  team: "Team Member",
};

export const DEFAULT_TERMS = `1. This quotation is valid for the period stated above.
2. A 40% deposit is payable on acceptance; progress payments are invoiced at agreed milestones.
3. Structural items are subject to the structural engineer's design and certification.
4. Any work outside the quoted scope will be handled by written change order.
5. Prices are based on site conditions observed during the site assessment.`;

export function defaultSettings(): Settings {
  return {
    company: {
      name: branding.company.name,
      phone: "+27 21 555 0100",
      email: "info@yankeesprojects.example",
      address: "Unit 4, Example Business Park, Milnerton, Cape Town",
      hours: "Mon–Fri 07:30–17:00 · Sat 08:00–12:00",
      serviceAreas: [...DEFAULT_SERVICE_AREAS],
      primaryColor: branding.colors.primary,
      accentColor: branding.colors.accent,
    },
    qualification: {
      weights: { ...DEFAULT_WEIGHTS },
      qualifiedThreshold: 75,
      reviewThreshold: 50,
      siteVisitMinScore: 60,
      requireAuthorityForVisit: true,
      requireBudgetForVisit: true,
      restrictToServiceAreas: true,
      budgetGuidelines: { ...DEFAULT_BUDGET_GUIDELINES },
      questions: [
        { id: "qq-1", text: "What is the full address of the property?", required: true },
        { id: "qq-2", text: "What is your approximate budget for the project?", required: true },
        { id: "qq-3", text: "When would you like the work to start?", required: true },
        { id: "qq-4", text: "Are you the owner of the property, or authorised to approve the work?", required: true },
        { id: "qq-5", text: "Do you have photographs or building plans of the area?", required: false },
        { id: "qq-6", text: "Does the work involve any structural changes (e.g. removing walls)?", required: false },
      ],
    },
    comms: {
      signature: `Kind regards,\nThe ${branding.company.name} Team\n+27 21 555 0100`,
      followUpDays: 2,
      quoteFollowUpDays: 5,
      templates: DEFAULT_TEMPLATES.map((t) => ({ ...t })),
      notify: { enquiry: true, qualification: true, assignment: true, visit: true, quotation: true, task: true, milestone: true, automation: true, system: true },
    },
    finance: {
      currency: "ZAR",
      vatRate: 15,
      defaultMarkup: 0,
      quoteValidityDays: 30,
      defaultTerms: DEFAULT_TERMS,
    },
    permissions: JSON.parse(JSON.stringify(DEFAULT_PERMISSIONS)),
    demo: { guidance: true },
  };
}
