import type { CriterionKey, PropertyType, ServiceType } from "@/lib/types";

export const SERVICES: ServiceType[] = [
  "Kitchen Renovation",
  "Bathroom Renovation",
  "Full Residential Renovation",
  "Commercial Renovation",
  "General Construction",
  "Building Alterations",
  "Property Maintenance",
  "Plumbing",
  "Carpentry",
  "Painting",
  "Waterproofing",
  "Flooring",
  "Architectural Design",
];

/** Cape Town suburbs used across the demo, with an approximate area cluster. */
export const SUBURBS: { name: string; area: "Atlantic Seaboard" | "Northern Suburbs" | "Blaauwberg" | "Southern Suburbs" | "City Bowl" }[] = [
  { name: "Bloubergstrand", area: "Blaauwberg" },
  { name: "Table View", area: "Blaauwberg" },
  { name: "Parklands", area: "Blaauwberg" },
  { name: "Sunningdale", area: "Blaauwberg" },
  { name: "Milnerton", area: "Blaauwberg" },
  { name: "Century City", area: "Blaauwberg" },
  { name: "Durbanville", area: "Northern Suburbs" },
  { name: "Bellville", area: "Northern Suburbs" },
  { name: "Sea Point", area: "Atlantic Seaboard" },
  { name: "Camps Bay", area: "Atlantic Seaboard" },
  { name: "Green Point", area: "Atlantic Seaboard" },
  { name: "Constantia", area: "Southern Suburbs" },
  { name: "Claremont", area: "Southern Suburbs" },
  { name: "Rondebosch", area: "Southern Suburbs" },
  { name: "Cape Town CBD", area: "City Bowl" },
  { name: "Gardens", area: "City Bowl" },
];

/** Suburbs outside the default service area — used to demonstrate service-area checks. */
export const OUTLYING_SUBURBS = ["Paarl", "Stellenbosch", "Hermanus", "Malmesbury"];

export const DEFAULT_SERVICE_AREAS = SUBURBS.map((s) => s.name);

export const STREETS = [
  "Marine Drive", "Sandpiper Crescent", "Blouberg Road", "Arum Street", "Kloof Road", "Victoria Road",
  "Constantia Main Road", "Wellington Road", "Durbanville Avenue", "Voortrekker Road", "Park Lane",
  "Bree Street", "Loop Street", "Regent Road", "Beach Road", "Oxford Street", "Tygerberg Valley Road",
  "Koeberg Road", "Raats Drive", "Pentz Drive", "Gie Road", "Ixia Street", "Willow Road", "Oak Avenue",
];

export const PROPERTY_TYPES: PropertyType[] = ["House", "Apartment", "Townhouse", "Office", "Retail", "Industrial", "Restaurant"];

export const SERVICE_DEPARTMENT: Record<ServiceType, string> = {
  "Kitchen Renovation": "dep-res",
  "Bathroom Renovation": "dep-res",
  "Full Residential Renovation": "dep-res",
  "Commercial Renovation": "dep-com",
  "General Construction": "dep-con",
  "Building Alterations": "dep-con",
  "Property Maintenance": "dep-mnt",
  Plumbing: "dep-plb",
  Carpentry: "dep-crp",
  Painting: "dep-pnt",
  Waterproofing: "dep-pnt",
  Flooring: "dep-flr",
  "Architectural Design": "dep-arc",
};

/** Typical value range per service (illustrative), used for estimates and budget guidance. */
export const SERVICE_VALUE: Record<ServiceType, [number, number]> = {
  "Kitchen Renovation": [110_000, 260_000],
  "Bathroom Renovation": [70_000, 190_000],
  "Full Residential Renovation": [480_000, 1_150_000],
  "Commercial Renovation": [220_000, 780_000],
  "General Construction": [320_000, 1_100_000],
  "Building Alterations": [140_000, 420_000],
  "Property Maintenance": [8_000, 65_000],
  Plumbing: [6_000, 55_000],
  Carpentry: [18_000, 140_000],
  Painting: [15_000, 120_000],
  Waterproofing: [18_000, 110_000],
  Flooring: [25_000, 160_000],
  "Architectural Design": [35_000, 180_000],
};

export const DEFAULT_BUDGET_GUIDELINES: Partial<Record<ServiceType, number>> = {
  "Kitchen Renovation": 90_000,
  "Bathroom Renovation": 55_000,
  "Full Residential Renovation": 450_000,
  "Commercial Renovation": 250_000,
  "General Construction": 350_000,
  "Building Alterations": 120_000,
  "Property Maintenance": 5_000,
  Plumbing: 3_000,
  Carpentry: 12_000,
  Painting: 10_000,
  Waterproofing: 12_000,
  Flooring: 18_000,
  "Architectural Design": 25_000,
};

export const CRITERIA: { key: CriterionKey; label: string; description: string }[] = [
  { key: "service", label: "Requested service", description: "The type of work has been identified." },
  { key: "location", label: "Project location", description: "A full property address has been provided." },
  { key: "serviceArea", label: "Service area", description: "The property falls inside the configured service area." },
  { key: "budget", label: "Customer budget", description: "A budget is confirmed and aligned with typical project values." },
  { key: "propertyType", label: "Property type", description: "Residential or commercial property type is known." },
  { key: "scope", label: "Project scope", description: "The scope of work is sufficiently defined." },
  { key: "startDate", label: "Expected start date", description: "The customer has a preferred start date." },
  { key: "timeline", label: "Completion timeline", description: "An expected completion timeframe is known." },
  { key: "readiness", label: "Customer readiness", description: "The customer is ready to proceed within a reasonable period." },
  { key: "authority", label: "Ownership / authority", description: "The customer owns the property or can authorise the work." },
  { key: "media", label: "Photographs & plans", description: "Photographs and/or building plans are available." },
  { key: "siteAssessment", label: "Site assessment needs", description: "Specialist assessments (e.g. structural) are identified." },
  { key: "department", label: "Department suitability", description: "A suitable department can deliver the work." },
];

export const DEFAULT_WEIGHTS: Record<CriterionKey, number> = {
  service: 5,
  location: 10,
  serviceArea: 6,
  budget: 14,
  propertyType: 5,
  scope: 12,
  startDate: 8,
  timeline: 5,
  readiness: 7,
  authority: 12,
  media: 8,
  siteAssessment: 4,
  department: 4,
};

export const LOST_REASONS = [
  "Budget below project requirements",
  "Chose another contractor",
  "Project postponed",
  "Outside service area",
  "No response from customer",
];
