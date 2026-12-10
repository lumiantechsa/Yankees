// Simulated natural-language extraction of enquiry fields from customer messages.
// Local regex/keyword logic standing in for an AI extraction step.
import type { Enquiry, PropertyType, TriState } from "@/lib/types";
import { OUTLYING_SUBURBS, SUBURBS } from "@/lib/data/reference";

export type Extracted = Partial<
  Pick<Enquiry, "address" | "suburb" | "budgetMin" | "budgetMax" | "startDate" | "completionTimeline" | "ownership" | "photos" | "plans" | "structural" | "propertyType" | "scope">
>;

const MONTHS = "January|February|March|April|May|June|July|August|September|October|November|December";

function money(raw: string, k?: string) {
  const n = Number(raw.replace(/[\s,]/g, ""));
  if (!Number.isFinite(n)) return undefined;
  return k ? n * 1000 : n;
}

export function extractFields(text: string): Extracted {
  const t = text.replace(/–|—/g, "-");
  const out: Extracted = {};

  const suburb = [...SUBURBS.map((s) => s.name), ...OUTLYING_SUBURBS].find((s) => new RegExp(`\\b${s}\\b`, "i").test(t));
  if (suburb) out.suburb = suburb;

  const addr = t.match(/\b(\d{1,4}[A-Za-z]?\s+(?:[A-Z][a-z]+\s){1,3}(?:Street|St|Road|Rd|Avenue|Ave|Crescent|Drive|Close|Way|Lane|Boulevard|Place))\b/);
  if (addr) out.address = addr[1];

  const range = t.match(/R\s?([\d][\d,\s]*)(k)?\s*(?:-|to)\s*R?\s?([\d][\d,\s]*)(k)?/i);
  if (range) {
    out.budgetMin = money(range[1], range[2]);
    out.budgetMax = money(range[3], range[4] ?? range[2]);
  } else {
    const single = t.match(/R\s?([\d][\d,\s]*\d)(k)?/i);
    if (single) out.budgetMin = out.budgetMax = money(single[1], single[2]);
  }

  const start = t.match(new RegExp(`\\b(?:start|begin|commence)[^.]{0,40}?\\b((?:early |mid |late |mid-)?(?:${MONTHS})(?:\\s+20\\d\\d)?)`, "i")) ?? t.match(new RegExp(`\\b((?:${MONTHS})\\s+20\\d\\d)\\b`, "i"));
  if (start) out.startDate = start[1].replace(/^\w/, (c) => c.toUpperCase());
  else if (/\b(next month|as soon as possible|asap)\b/i.test(t)) out.startDate = "As soon as possible";

  const done = t.match(/\b(?:complete[d]?|finish(?:ed)?|done)\b[^.]{0,30}?\b(within\s+\d+\s+(?:weeks|months)|by\s+(?:the\s+)?(?:end of\s+)?(?:${MONTHS})(?:\s+20\d\d)?)/i);
  if (done) out.completionTimeline = done[1];
  else {
    const dur = t.match(/\b(\d+)\s*(weeks|months)\b/i);
    if (dur && /\b(take|complete|finish|done|duration)\b/i.test(t)) out.completionTimeline = `${dur[1]} ${dur[2]}`;
  }

  if (/\b(we|i) own\b|\bowner\b|ownership[^.]{0,15}confirmed|\bour own (home|property)\b/i.test(t)) out.ownership = "Confirmed";
  else if (/\b(rent(ing)?|tenant|landlord)\b/i.test(t)) out.ownership = "Tenant";
  else if (/\b(agent|on behalf of)\b/i.test(t)) out.ownership = "Agent";

  const photos = yesNo(t, /photo(graph)?s?|pictures/i);
  if (photos) out.photos = photos;
  const plans = yesNo(t, /(building |architectural )?plans|drawings/i);
  if (plans) out.plans = plans;

  if (/(not sure|unsure|unknown|don'?t know|no idea)[^.]{0,50}(structural|load[- ]bearing)|(structural|load[- ]bearing)[^.]{0,40}(not sure|unknown|unsure|don'?t know)/i.test(t)) out.structural = "Unknown";
  else if (/\bnot (structural|load[- ]bearing)\b/i.test(t)) out.structural = "No";
  else if (/\bis (structural|load[- ]bearing)\b/i.test(t)) out.structural = "Yes";

  const pt: [RegExp, PropertyType][] = [
    [/\b(freestanding )?house|family home\b/i, "House"],
    [/\bapartment|flat\b/i, "Apartment"],
    [/\btownhouse\b/i, "Townhouse"],
    [/\boffice\b/i, "Office"],
    [/\b(shop|retail)\b/i, "Retail"],
    [/\brestaurant|caf[eé]\b/i, "Restaurant"],
    [/\bwarehouse|factory\b/i, "Industrial"],
  ];
  const ptHit = pt.find(([re]) => re.test(t));
  if (ptHit) out.propertyType = ptHit[1];

  const scope = t.match(/\bscope[:\s-]+([^\n]{20,200})/i);
  if (scope) out.scope = scope[1].trim();

  return out;
}

function yesNo(t: string, subject: RegExp): TriState | undefined {
  const s = subject.source;
  const neg = new RegExp(`(no|not|don'?t|do not|haven'?t|without)[^.]{0,30}(${s})|(${s})[^.]{0,25}(not (currently )?available|unavailable|none)`, "i");
  const pos = new RegExp(`(have|attached|available|can send|will send|sending)[^.]{0,30}(${s})|(${s})[^.]{0,25}(available|attached|yes)`, "i");
  if (neg.test(t)) return "No";
  if (pos.test(t)) return "Yes";
  return undefined;
}

/** Human-readable list of the values extracted, for the activity log / UI. */
export function describeExtraction(x: Extracted): string[] {
  const out: string[] = [];
  if (x.address) out.push(`Address: ${x.address}`);
  if (x.suburb) out.push(`Location: ${x.suburb}`);
  if (x.budgetMin || x.budgetMax)
    out.push(`Budget: R${(x.budgetMin ?? 0).toLocaleString("en-US")}${x.budgetMax && x.budgetMax !== x.budgetMin ? ` – R${x.budgetMax.toLocaleString("en-US")}` : ""}`);
  if (x.startDate) out.push(`Preferred start: ${x.startDate}`);
  if (x.completionTimeline) out.push(`Completion: ${x.completionTimeline}`);
  if (x.ownership) out.push(`Ownership: ${x.ownership}`);
  if (x.propertyType) out.push(`Property type: ${x.propertyType}`);
  if (x.photos) out.push(`Photographs: ${x.photos === "Yes" ? "Available" : "Not available"}`);
  if (x.plans) out.push(`Building plans: ${x.plans === "Yes" ? "Available" : "Not currently available"}`);
  if (x.structural) out.push(`Structural wall status: ${x.structural}`);
  if (x.scope) out.push(`Scope: ${x.scope}`);
  return out;
}
