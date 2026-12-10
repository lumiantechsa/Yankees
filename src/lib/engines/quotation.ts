// Quotation calculations. `aiDraftLines` is a rules-based generator used only for seed history; live AI drafts come from OpenAI (/api/ai/quote).
import type { CatalogueItem, Enquiry, Quotation, QuoteLine, ServiceType } from "@/lib/types";
import { uid } from "@/lib/utils";

export interface QuoteTotals {
  cost: number;
  sell: number; // sum of line selling prices
  markup: number;
  discount: number;
  net: number; // excl. VAT
  vat: number;
  total: number;
  grossProfit: number;
  marginPct: number;
  markupPct: number; // effective markup on cost
}

export function quoteTotals(q: Pick<Quotation, "lines" | "markupPct" | "discountPct" | "includeVat">, vatRate: number): QuoteTotals {
  const cost = q.lines.reduce((a, l) => a + l.qty * l.unitCost, 0);
  const sell = q.lines.reduce((a, l) => a + l.qty * l.unitPrice, 0);
  const taxableSell = q.lines.filter((l) => l.taxable).reduce((a, l) => a + l.qty * l.unitPrice, 0);
  const markup = sell * (q.markupPct / 100);
  const gross = sell + markup;
  const discount = gross * (q.discountPct / 100);
  const net = gross - discount;
  const taxableShare = sell === 0 ? 0 : taxableSell / sell;
  const vat = q.includeVat ? net * taxableShare * (vatRate / 100) : 0;
  const total = net + vat;
  const grossProfit = net - cost;
  return {
    cost,
    sell,
    markup,
    discount,
    net,
    vat,
    total,
    grossProfit,
    marginPct: net === 0 ? 0 : (grossProfit / net) * 100,
    markupPct: cost === 0 ? 0 : (grossProfit / cost) * 100,
  };
}

/** Recipe: catalogue item ids with a quantity function of the "size" factor. */
type Recipe = { item: string; qty: (f: number) => number }[];

const RECIPES: Partial<Record<ServiceType, Recipe>> = {
  "Kitchen Renovation": [
    { item: "cat-site-protect", qty: () => 1 },
    { item: "cat-demo-kitchen", qty: () => 1 },
    { item: "cat-demo-wall", qty: () => 1 },
    { item: "cat-steel-beam", qty: () => 1 },
    { item: "cat-eng-cert", qty: () => 1 },
    { item: "cat-plumb-kitchen", qty: () => 1 },
    { item: "cat-elec-kitchen", qty: () => 1 },
    { item: "cat-cab-base", qty: (f) => Math.round(4 * f) },
    { item: "cat-cab-wall", qty: (f) => Math.round(3.5 * f) },
    { item: "cat-quartz", qty: (f) => Math.round(6 * f) },
    { item: "cat-tile-floor", qty: (f) => Math.round(24 * f) },
    { item: "cat-plaster", qty: (f) => Math.round(18 * f) },
    { item: "cat-paint-int", qty: (f) => Math.round(60 * f) },
    { item: "cat-skip", qty: () => 2 },
    { item: "cat-lab-builder", qty: (f) => Math.round(12 * f) },
  ],
  "Bathroom Renovation": [
    { item: "cat-site-protect", qty: () => 1 },
    { item: "cat-demo-bath", qty: () => 1 },
    { item: "cat-plumb-bath", qty: () => 1 },
    { item: "cat-wp-membrane", qty: (f) => Math.round(14 * f) },
    { item: "cat-tile-wall", qty: (f) => Math.round(22 * f) },
    { item: "cat-tile-floor", qty: (f) => Math.round(6 * f) },
    { item: "cat-sanware", qty: () => 1 },
    { item: "cat-elec-points", qty: () => 4 },
    { item: "cat-paint-int", qty: (f) => Math.round(18 * f) },
    { item: "cat-skip", qty: () => 1 },
    { item: "cat-lab-builder", qty: (f) => Math.round(8 * f) },
  ],
  "Full Residential Renovation": [
    { item: "cat-site-establish", qty: () => 1 },
    { item: "cat-demo-kitchen", qty: () => 1 },
    { item: "cat-demo-bath", qty: () => 2 },
    { item: "cat-plumb-kitchen", qty: () => 1 },
    { item: "cat-plumb-bath", qty: () => 2 },
    { item: "cat-elec-rewire", qty: (f) => Math.round(160 * f) },
    { item: "cat-cab-base", qty: (f) => Math.round(5 * f) },
    { item: "cat-cab-wall", qty: (f) => Math.round(4 * f) },
    { item: "cat-quartz", qty: (f) => Math.round(7 * f) },
    { item: "cat-sanware", qty: () => 2 },
    { item: "cat-tile-wall", qty: (f) => Math.round(45 * f) },
    { item: "cat-floor-vinyl", qty: (f) => Math.round(140 * f) },
    { item: "cat-paint-int", qty: (f) => Math.round(420 * f) },
    { item: "cat-paint-ext", qty: (f) => Math.round(220 * f) },
    { item: "cat-skip", qty: () => 6 },
    { item: "cat-scaffold", qty: () => 4 },
    { item: "cat-lab-builder", qty: (f) => Math.round(55 * f) },
    { item: "cat-lab-pm", qty: (f) => Math.round(40 * f) },
  ],
  Painting: [
    { item: "cat-site-protect", qty: () => 1 },
    { item: "cat-paint-prep", qty: (f) => Math.round(200 * f) },
    { item: "cat-paint-int", qty: (f) => Math.round(200 * f) },
    { item: "cat-paint-ext", qty: (f) => Math.round(120 * f) },
    { item: "cat-scaffold", qty: () => 2 },
  ],
  Waterproofing: [
    { item: "cat-wp-roof", qty: (f) => Math.round(90 * f) },
    { item: "cat-wp-membrane", qty: (f) => Math.round(20 * f) },
    { item: "cat-scaffold", qty: () => 2 },
    { item: "cat-lab-builder", qty: (f) => Math.round(5 * f) },
  ],
  Flooring: [
    { item: "cat-floor-screed", qty: (f) => Math.round(60 * f) },
    { item: "cat-floor-vinyl", qty: (f) => Math.round(60 * f) },
    { item: "cat-skirting", qty: (f) => Math.round(70 * f) },
    { item: "cat-lab-builder", qty: (f) => Math.round(4 * f) },
  ],
  "Commercial Renovation": [
    { item: "cat-site-establish", qty: () => 1 },
    { item: "cat-partition", qty: (f) => Math.round(60 * f) },
    { item: "cat-ceiling", qty: (f) => Math.round(180 * f) },
    { item: "cat-elec-points", qty: (f) => Math.round(40 * f) },
    { item: "cat-floor-carpet", qty: (f) => Math.round(180 * f) },
    { item: "cat-paint-int", qty: (f) => Math.round(400 * f) },
    { item: "cat-skip", qty: () => 4 },
    { item: "cat-lab-builder", qty: (f) => Math.round(35 * f) },
    { item: "cat-lab-pm", qty: (f) => Math.round(30 * f) },
  ],
};

const FALLBACK: Recipe = [
  { item: "cat-site-protect", qty: () => 1 },
  { item: "cat-lab-builder", qty: (f) => Math.round(6 * f) },
  { item: "cat-plaster", qty: (f) => Math.round(10 * f) },
  { item: "cat-paint-int", qty: (f) => Math.round(40 * f) },
  { item: "cat-transport", qty: () => 2 },
];

export function lineFromItem(item: CatalogueItem, qty = 1): QuoteLine {
  return {
    id: uid("ql"),
    itemId: item.id,
    description: item.name,
    category: item.category,
    unit: item.unit,
    qty,
    unitCost: item.unitCost,
    unitPrice: item.sellPrice,
    taxable: item.taxable,
  };
}

/**
 * Simulated "AI Draft Quotation": selects catalogue items for the project type and scales
 * quantities to the customer's budget mid-point. Always returns an editable DRAFT.
 */
export function aiDraftLines(enquiry: Pick<Enquiry, "service" | "budgetMin" | "budgetMax" | "message" | "structural">, catalogue: CatalogueItem[]): QuoteLine[] {
  const recipe = RECIPES[enquiry.service] ?? FALLBACK;
  const structural = /\bwall|open[- ]plan|structural\b/i.test(enquiry.message) && enquiry.structural !== "No";
  const build = (f: number) =>
    recipe
      .filter((r) => structural || !["cat-demo-wall", "cat-steel-beam", "cat-eng-cert"].includes(r.item))
      .map((r) => {
        const item = catalogue.find((c) => c.id === r.item);
        return item ? lineFromItem(item, Math.max(1, r.qty(f))) : null;
      })
      .filter(Boolean) as QuoteLine[];
  const target = enquiry.budgetMin && enquiry.budgetMax ? (enquiry.budgetMin + enquiry.budgetMax) / 2 / 1.15 : undefined;
  if (!target) return build(1);
  // scale quantities so the excl. VAT total approaches the budget mid-point
  let f = 1;
  for (let i = 0; i < 6; i++) {
    const sell = build(f).reduce((a, l) => a + l.qty * l.unitPrice, 0);
    if (sell === 0) break;
    f = Math.min(2.5, Math.max(0.5, f * (target / sell)));
  }
  return build(f);
}
