"use client";
import { useMemo, useState } from "react";
import { AlertTriangle, Loader2, PackagePlus, Plus, Sparkles, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CatalogueCategory, CatalogueItem, Enquiry, QuoteLine } from "@/lib/types";
import { useApp } from "@/lib/store";
import { lineFromItem, quoteTotals } from "@/lib/engines/quotation";
import { draftQuotation } from "@/lib/ai/actions";
import { aiErrorMessage } from "@/lib/ai/client";
import { Button, Card, CardContent, CardHeader, CardTitle, Field, Input, NativeSelect, Switch, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogHeader } from "@/components/ui/overlays";
import { AIBadge, Badge, DemoTag, SearchInput } from "@/components/shared";
import { cn, rand, uid } from "@/lib/utils";

export interface QuoteDraft {
  title: string;
  customerId: string;
  enquiryId?: string;
  siteAddress: string;
  lines: QuoteLine[];
  markupPct: number;
  discountPct: number;
  includeVat: boolean;
  notes: string;
  terms: string;
  aiDrafted: boolean;
  /** Model and internal summary from the AI quotation assistant (not shown to the customer). */
  aiModel?: string;
  aiSummary?: string;
}

const AI_STEPS = ["Reading the enquiry and site assessment", "Selecting catalogue items for the scope", "Estimating quantities", "Noting assumptions and exclusions"];

export function QuoteBuilder({ draft, onChange, readOnly, enquiry }: { draft: QuoteDraft; onChange: (d: QuoteDraft) => void; readOnly?: boolean; enquiry?: Enquiry }) {
  const catalogue = useApp((s) => s.catalogue);
  const vatRate = useApp((s) => s.settings.finance.vatRate);
  const [picker, setPicker] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const t = quoteTotals(draft, vatRate);
  const set = (patch: Partial<QuoteDraft>) => onChange({ ...draft, ...patch });
  const setLine = (id: string, patch: Partial<QuoteLine>) => set({ lines: draft.lines.map((l) => (l.id === id ? { ...l, ...patch } : l)) });

  const runAi = async () => {
    if (!enquiry) return;
    setAiBusy(true);
    try {
      const r = await draftQuotation(enquiry, catalogue);
      if (!r.lines.length) throw new Error("The AI did not select any catalogue items.");
      onChange({ ...draft, lines: r.lines, title: draft.title && draft.title !== "New quotation" ? draft.title : r.title, notes: r.notes || draft.notes, aiDrafted: true, aiModel: r.model, aiSummary: r.summary });
      toast.success("AI draft quotation prepared", { description: `${r.lines.length} line items selected — review before submitting.` });
    } catch (e) {
      toast.error("AI quotation draft failed", { description: e instanceof Error && !("code" in e) ? e.message : aiErrorMessage(e) });
    } finally {
      setAiBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {draft.aiDrafted && (
        <div className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900" data-testid="ai-draft-banner">
          <Sparkles className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="flex flex-wrap items-center gap-2 font-medium">AI-generated draft — requires staff review {draft.aiModel && <AIBadge model={draft.aiModel} />}</p>
            <p className="text-sky-800">Items and quantities were selected by OpenAI from your catalogue using the enquiry and site assessment. Prices come from the catalogue. Check every line before submitting for approval.</p>
            {draft.aiSummary && <p className="mt-1.5 text-sky-900" data-testid="ai-quote-summary"><span className="font-medium">Assistant&apos;s note:</span> {draft.aiSummary}</p>}
          </div>
        </div>
      )}
      <Card>
        <CardHeader>
          <CardTitle>Quotation details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Field label="Title">
            <Input value={draft.title} disabled={readOnly} onChange={(e) => set({ title: e.target.value })} />
          </Field>
          <Field label="Site address">
            <Input value={draft.siteAddress} disabled={readOnly} onChange={(e) => set({ siteAddress: e.target.value })} />
          </Field>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-wrap gap-2">
          <div>
            <CardTitle>Line items</CardTitle>
            <p className="text-xs text-muted">{draft.lines.length} items · cost and margin are internal and never shown to the customer</p>
          </div>
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              {enquiry && (
                <Button size="sm" variant="accent" onClick={runAi} disabled={aiBusy} data-testid="ai-draft-quote">
                  {aiBusy ? <Loader2 className="animate-spin" /> : <Sparkles />} {aiBusy ? "Drafting with AI…" : "AI Draft Quotation"}
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => setPicker(true)} data-testid="add-catalogue">
                <PackagePlus /> Add from catalogue
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => set({ lines: [...draft.lines, { id: uid("ql"), description: "Custom item", category: "Custom", unit: "item", qty: 1, unitCost: 0, unitPrice: 0, taxable: true }] })}
              >
                <Plus /> Custom item
              </Button>
            </div>
          )}
        </CardHeader>
        {aiBusy && (
          <div className="border-b border-border bg-slate-50 px-4 py-3" data-testid="ai-quote-running">
            <p className="flex items-center gap-2 text-sm text-slate-700">
              <Loader2 className="size-4 animate-spin text-accent-brand" /> OpenAI is drafting the quotation…
            </p>
            <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-0.5">
              {AI_STEPS.map((s) => (
                <li key={s} className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className="size-1.5 rounded-full bg-slate-300" /> {s}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-border bg-slate-50/60 text-left text-[11px] font-medium uppercase tracking-wide text-muted">
                <th className="py-2 pl-4">Description</th>
                <th className="w-20 py-2 text-right">Qty</th>
                <th className="w-20 py-2 pl-2">Unit</th>
                <th className="w-28 py-2 text-right">Unit cost</th>
                <th className="w-28 py-2 text-right">Unit price</th>
                <th className="w-28 py-2 text-right">Line total</th>
                <th className="w-12 py-2 text-center">VAT</th>
                <th className="w-10 py-2 pr-3" />
              </tr>
            </thead>
            <tbody>
              {draft.lines.map((l) => {
                const lowMargin = l.unitPrice > 0 && l.unitPrice < l.unitCost * 1.05;
                return (
                  <tr key={l.id} className="border-b border-border align-middle last:border-0" data-testid="quote-line">
                    <td className="py-1.5 pl-4 pr-2">
                      <Input value={l.description} disabled={readOnly} onChange={(e) => setLine(l.id, { description: e.target.value })} className="h-8 text-sm" />
                      <p className="mt-0.5 text-[10px] uppercase tracking-wide text-slate-400">{l.category}</p>
                    </td>
                    <td className="py-1.5">
                      <Input type="number" min={0} step="0.5" value={l.qty} disabled={readOnly} onChange={(e) => setLine(l.id, { qty: Math.max(0, Number(e.target.value)) })} className="tabular h-8 text-right text-sm" aria-label="Quantity" />
                    </td>
                    <td className="py-1.5 pl-2">
                      <Input value={l.unit} disabled={readOnly} onChange={(e) => setLine(l.id, { unit: e.target.value })} className="h-8 text-sm" />
                    </td>
                    <td className="py-1.5 pl-2">
                      <Input type="number" min={0} value={l.unitCost} disabled={readOnly} onChange={(e) => setLine(l.id, { unitCost: Math.max(0, Number(e.target.value)) })} className="tabular h-8 text-right text-sm" aria-label="Unit cost" />
                    </td>
                    <td className="py-1.5 pl-2">
                      <Input type="number" min={0} value={l.unitPrice} disabled={readOnly} onChange={(e) => setLine(l.id, { unitPrice: Math.max(0, Number(e.target.value)) })} className={cn("tabular h-8 text-right text-sm", lowMargin && "border-amber-400")} aria-label="Unit price" />
                    </td>
                    <td className="tabular py-1.5 text-right font-medium">{rand(l.qty * l.unitPrice)}</td>
                    <td className="py-1.5 text-center">
                      <Switch checked={l.taxable} disabled={readOnly} onCheckedChange={(v) => setLine(l.id, { taxable: v })} aria-label="Taxable" />
                    </td>
                    <td className="py-1.5 pr-3 text-right">
                      {!readOnly && (
                        <Button size="icon-sm" variant="ghost" onClick={() => set({ lines: draft.lines.filter((x) => x.id !== l.id) })} aria-label="Remove line">
                          <Trash2 />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {!draft.lines.length && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-muted">
                    No line items yet. {enquiry ? "Use “AI Draft Quotation” or add items from the catalogue." : "Add items from the catalogue."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader>
            <CardTitle>Notes &amp; terms</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Field label="Notes to customer">
              <Textarea rows={3} value={draft.notes} disabled={readOnly} onChange={(e) => set({ notes: e.target.value })} />
            </Field>
            <Field label="Terms and conditions">
              <Textarea rows={5} value={draft.terms} disabled={readOnly} onChange={(e) => set({ terms: e.target.value })} className="text-xs" />
            </Field>
          </CardContent>
        </Card>
        <TotalsCard draft={draft} set={set} readOnly={readOnly} />
      </div>

      <CataloguePicker
        open={picker}
        onOpenChange={setPicker}
        catalogue={catalogue}
        onAdd={(item) => {
          set({ lines: [...draft.lines, lineFromItem(item, 1)] });
          toast.success(`Added ${item.name}`);
        }}
      />
      {t.net > 0 && t.marginPct < 20 && !readOnly && (
        <p className="flex items-center gap-2 text-xs text-amber-700">
          <AlertTriangle className="size-3.5" /> Gross margin is below 20% — consider reviewing markup or pricing before submitting.
        </p>
      )}
    </div>
  );
}

function TotalsCard({ draft, set, readOnly }: { draft: QuoteDraft; set: (p: Partial<QuoteDraft>) => void; readOnly?: boolean }) {
  const vatRate = useApp((s) => s.settings.finance.vatRate);
  const t = quoteTotals(draft, vatRate);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Pricing</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Markup %">
            <Input type="number" min={0} max={100} value={draft.markupPct} disabled={readOnly} onChange={(e) => set({ markupPct: Math.max(0, Number(e.target.value)) })} className="tabular" data-testid="quote-markup" />
          </Field>
          <Field label="Discount %">
            <Input type="number" min={0} max={50} value={draft.discountPct} disabled={readOnly} onChange={(e) => set({ discountPct: Math.max(0, Math.min(50, Number(e.target.value))) })} className="tabular" data-testid="quote-discount" />
          </Field>
        </div>
        <label className="flex items-center justify-between text-sm">
          <span>Include VAT ({vatRate}%)</span>
          <Switch checked={draft.includeVat} disabled={readOnly} onCheckedChange={(v) => set({ includeVat: v })} />
        </label>
        <dl className="space-y-1.5 border-t border-border pt-3 text-sm">
          <TRow label="Line items subtotal" value={rand(t.sell)} />
          <TRow label={`Markup (${draft.markupPct}%)`} value={`+ ${rand(t.markup)}`} />
          {draft.discountPct > 0 && <TRow label={`Discount (${draft.discountPct}%)`} value={`− ${rand(t.discount)}`} />}
          <TRow label="Subtotal excl. VAT" value={rand(t.net)} strong />
          <TRow label="VAT" value={rand(t.vat)} />
          <div className="flex items-center justify-between border-t border-border pt-2 text-base font-semibold text-brand">
            <span>Quotation total</span>
            <span className="tabular" data-testid="quote-total">
              {rand(t.total)}
            </span>
          </div>
        </dl>
        <div className="rounded-md bg-slate-50 p-3 text-xs">
          <p className="mb-1.5 flex items-center justify-between font-medium text-slate-700">
            Internal profitability <Badge tone="slate">Internal only</Badge>
          </p>
          <TRow label="Estimated cost" value={rand(t.cost)} />
          <TRow label="Gross profit" value={rand(t.grossProfit)} />
          <TRow label="Gross margin" value={<span className={cn(t.marginPct < 20 ? "text-amber-700" : "text-emerald-700")}>{t.marginPct.toFixed(1)}%</span>} />
          <TRow label="Markup on cost" value={`${t.markupPct.toFixed(1)}%`} />
        </div>
      </CardContent>
    </Card>
  );
}

function TRow({ label, value, strong }: { label: string; value: React.ReactNode; strong?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between py-0.5", strong && "font-medium")}>
      <dt className="text-slate-600">{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}

function CataloguePicker({ open, onOpenChange, catalogue, onAdd }: { open: boolean; onOpenChange: (o: boolean) => void; catalogue: CatalogueItem[]; onAdd: (i: CatalogueItem) => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<CatalogueCategory | "">("");
  const cats = useMemo(() => Array.from(new Set(catalogue.map((c) => c.category))), [catalogue]);
  const items = catalogue.filter((c) => (!cat || c.category === cat) && (!q || `${c.name} ${c.description} ${c.supplier}`.toLowerCase().includes(q.toLowerCase())));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader title="Add from catalogue" description={`${catalogue.length} materials, labour and service items. Click an item to add it.`} />
        <DialogBody className="space-y-3">
          <div className="flex gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search catalogue…" className="flex-1" />
            <NativeSelect value={cat} onChange={(e) => setCat(e.target.value as CatalogueCategory)} className="w-48">
              <option value="">All categories</option>
              {cats.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="max-h-[420px] divide-y divide-border overflow-y-auto rounded-md border border-border scrollbar-thin">
            {items.map((i) => (
              <button key={i.id} type="button" onClick={() => onAdd(i)} className="flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-slate-50" data-testid="catalogue-item">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{i.name}</p>
                  <p className="truncate text-[11px] text-muted">
                    {i.category} · {i.supplier} · per {i.unit}
                  </p>
                </div>
                <span className="tabular text-sm">{rand(i.sellPrice)}</span>
                <Plus className="size-4 text-slate-400" />
              </button>
            ))}
            {!items.length && <p className="p-6 text-center text-sm text-muted">No matching items.</p>}
          </div>
          <p className="text-[11px] text-muted">
            Supplier pricing is illustrative. <DemoTag />
          </p>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
