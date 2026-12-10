"use client";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Download, FilePlus2, Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import type { CatalogueCategory, CatalogueItem, QuotationStatus } from "@/lib/types";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { quoteTotals } from "@/lib/engines/quotation";
import { Button, Card, Field, Input, NativeSelect, Switch, Table, TBody, TD, TH, THead, TR, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { DemoTag, EmployeeAvatar, EmptyState, Kpi, PageHeader, SearchInput, StatusBadge } from "@/components/shared";
import { downloadCsv, fmtDate, pct, rand, randCompact } from "@/lib/utils";

const STATUSES: QuotationStatus[] = ["Draft", "Awaiting internal approval", "Approved", "Sent", "Viewed", "Accepted", "Declined", "Expired"];

export default function QuotationsPage() {
  return (
    <Suspense>
      <Quotations />
    </Suspense>
  );
}

function Quotations() {
  const params = useSearchParams();
  const [tab, setTab] = useState(params.get("tab") === "catalogue" ? "catalogue" : "quotes");
  return (
    <div className="space-y-5">
      <PageHeader
        title="Quotations"
        description="Build, approve, send and track quotations. Pricing is drawn from the editable catalogue."
        actions={
          <Button variant="accent" size="sm" asChild>
            <Link href="/quotations/new">
              <FilePlus2 /> New quotation
            </Link>
          </Button>
        }
      />
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList>
          <TabsTrigger value="quotes">Quotations</TabsTrigger>
          <TabsTrigger value="catalogue">Catalogue</TabsTrigger>
        </TabsList>
        <TabsContent value="quotes">
          <QuoteList initialStatus={params.get("status") ?? ""} />
        </TabsContent>
        <TabsContent value="catalogue">
          <CatalogueEditor />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function QuoteList({ initialStatus }: { initialStatus: string }) {
  const router = useRouter();
  const quotations = useApp((s) => s.quotations);
  const customers = useApp((s) => s.customers);
  const vatRate = useApp((s) => s.settings.finance.vatRate);
  const [status, setStatus] = useState(initialStatus);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"date" | "value">("date");

  const rows = useMemo(() => {
    const needle = q.toLowerCase();
    return quotations
      .map((x) => ({ x, t: quoteTotals(x, vatRate), c: customers.find((c) => c.id === x.customerId) }))
      .filter(({ x, c }) => (!status || x.status === status) && (!needle || `${x.ref} ${x.title} ${c?.name}`.toLowerCase().includes(needle)))
      .sort((a, b) => (sort === "value" ? b.t.total - a.t.total : b.x.createdAt.localeCompare(a.x.createdAt)));
  }, [quotations, customers, vatRate, status, q, sort]);

  const open = quotations.filter((x) => ["Sent", "Viewed"].includes(x.status));
  const decided = quotations.filter((x) => ["Accepted", "Declined"].includes(x.status));
  const accepted = quotations.filter((x) => x.status === "Accepted");
  const awaiting = quotations.filter((x) => x.status === "Awaiting internal approval");
  const openValue = open.reduce((a, x) => a + quoteTotals(x, vatRate).total, 0);
  const avg = quotations.length ? quotations.reduce((a, x) => a + quoteTotals(x, vatRate).total, 0) / quotations.length : 0;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Open quotation value" value={randCompact(openValue)} sub={`${open.length} sent or viewed`} href="/quotations?status=Sent" />
        <Kpi label="Awaiting approval" value={awaiting.length} tone={awaiting.length ? "warn" : undefined} />
        <Kpi label="Acceptance rate" value={`${pct(accepted.length, decided.length)}%`} sub={`${accepted.length} of ${decided.length} decided`} tone="good" />
        <Kpi label="Average quotation" value={randCompact(avg)} sub="incl. VAT" />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 w-56 text-xs" aria-label="Status">
            <option value="">All statuses ({quotations.length})</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s} ({quotations.filter((x) => x.status === s).length})
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-8 w-40 text-xs" aria-label="Sort">
            <option value="date">Newest first</option>
            <option value="value">Highest value</option>
          </NativeSelect>
          <div className="ml-auto flex items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search quotations…" className="w-60" />
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadCsv("quotations.csv", [
                  ["Reference", "Customer", "Title", "Status", "Created", "Valid until", "Net", "VAT", "Total", "Margin %"],
                  ...rows.map(({ x, t, c }) => [x.ref, c?.name, x.title, x.status, fmtDate(x.createdAt), fmtDate(x.validUntil), Math.round(t.net), Math.round(t.vat), Math.round(t.total), t.marginPct.toFixed(1)]),
                ])
              }
            >
              <Download /> Export
            </Button>
          </div>
        </div>
        {rows.length ? (
          <Table>
            <THead>
              <TR>
                <TH className="pl-4">Reference</TH>
                <TH>Customer</TH>
                <TH>Status</TH>
                <TH>Prepared by</TH>
                <TH>Created</TH>
                <TH>Valid until</TH>
                <TH className="text-right">Margin</TH>
                <TH className="pr-4 text-right">Total</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map(({ x, t, c }) => (
                <TR key={x.id} className="cursor-pointer hover:bg-slate-50" onClick={() => router.push(`/quotations/${x.id}`)}>
                  <TD className="pl-4">
                    <p className="text-sm font-medium">{x.ref}</p>
                    <p className="max-w-[260px] truncate text-[11px] text-muted">{x.title}</p>
                  </TD>
                  <TD className="text-sm">{c?.name}</TD>
                  <TD>
                    <StatusBadge status={x.status} />
                  </TD>
                  <TD>
                    <EmployeeAvatar id={x.preparedById} withName size="xs" />
                  </TD>
                  <TD className="whitespace-nowrap text-xs text-muted">{fmtDate(x.createdAt)}</TD>
                  <TD className="whitespace-nowrap text-xs text-muted">{fmtDate(x.validUntil)}</TD>
                  <TD className="tabular text-right text-xs">{t.marginPct.toFixed(0)}%</TD>
                  <TD className="tabular pr-4 text-right text-sm font-medium">{rand(t.total)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState title="No quotations match" description="Adjust the filters or create a new quotation." />
        )}
      </Card>
    </div>
  );
}

const CATEGORIES: CatalogueCategory[] = ["Labour", "Demolition", "Electrical", "Plumbing", "Carpentry", "Flooring", "Painting", "Waterproofing", "Building materials", "Kitchen cabinetry", "Site preparation", "Transport", "Equipment hire"];

function CatalogueEditor() {
  const catalogue = useApp((s) => s.catalogue);
  const remove = useApp((s) => s.removeCatalogueItem);
  const upsert = useApp((s) => s.upsertCatalogueItem);
  const { can } = usePermissions();
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [editing, setEditing] = useState<CatalogueItem | "new" | null>(null);
  const items = catalogue.filter((c) => (!cat || c.category === cat) && (!q || `${c.name} ${c.supplier} ${c.description}`.toLowerCase().includes(q.toLowerCase())));
  const canEdit = can("quotations");
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
        <NativeSelect value={cat} onChange={(e) => setCat(e.target.value)} className="h-8 w-52 text-xs" aria-label="Category">
          <option value="">All categories ({catalogue.length})</option>
          {CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </NativeSelect>
        <DemoTag>Illustrative pricing</DemoTag>
        <div className="ml-auto flex items-center gap-2">
          <SearchInput value={q} onChange={setQ} placeholder="Search items…" className="w-56" />
          {canEdit && (
            <Button size="sm" onClick={() => setEditing("new")} data-testid="add-catalogue-item">
              <Plus /> Add item
            </Button>
          )}
        </div>
      </div>
      <Table>
        <THead>
          <TR>
            <TH className="pl-4">Item</TH>
            <TH>Category</TH>
            <TH>Supplier</TH>
            <TH>Unit</TH>
            <TH className="text-right">Cost</TH>
            <TH className="text-right">Sell</TH>
            <TH className="text-right">Margin</TH>
            <TH />
          </TR>
        </THead>
        <TBody>
          {items.map((i) => (
            <TR key={i.id}>
              <TD className="pl-4">
                <p className="text-sm font-medium">{i.name}</p>
                <p className="max-w-[320px] truncate text-[11px] text-muted">{i.description}</p>
              </TD>
              <TD className="text-xs">{i.category}</TD>
              <TD className="text-xs text-slate-600">{i.supplier}</TD>
              <TD className="text-xs">{i.unit}</TD>
              <TD className="tabular text-right text-sm">{rand(i.unitCost)}</TD>
              <TD className="tabular text-right text-sm">{rand(i.sellPrice)}</TD>
              <TD className="tabular text-right text-xs">{i.sellPrice ? `${(((i.sellPrice - i.unitCost) / i.sellPrice) * 100).toFixed(0)}%` : "—"}</TD>
              <TD className="pr-3 text-right">
                {canEdit && (
                  <div className="flex justify-end gap-1">
                    <Button size="icon-sm" variant="ghost" onClick={() => setEditing(i)} aria-label="Edit item">
                      <Pencil />
                    </Button>
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label="Remove item"
                      onClick={() => {
                        remove(i.id);
                        toast("Item removed", { action: { label: "Undo", onClick: () => upsert(i) } });
                      }}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                )}
              </TD>
            </TR>
          ))}
        </TBody>
      </Table>
      {editing && <CatalogueItemDialog item={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

function CatalogueItemDialog({ item, onClose }: { item?: CatalogueItem; onClose: () => void }) {
  const upsert = useApp((s) => s.upsertCatalogueItem);
  const [f, setF] = useState<Omit<CatalogueItem, "id"> & { id?: string }>(
    item ?? { name: "", description: "", unit: "item", unitCost: 0, sellPrice: 0, category: "Labour", supplier: "", taxable: true },
  );
  const save = () => {
    if (!f.name.trim()) return toast.error("Name is required");
    if (f.sellPrice < f.unitCost) toast.warning("Selling price is below cost");
    upsert(f);
    toast.success(item ? "Item updated" : "Item added to catalogue");
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader title={item ? "Edit catalogue item" : "Add catalogue item"} />
        <DialogBody className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" className="sm:col-span-2">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <Field label="Category">
            <NativeSelect value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as CatalogueCategory })}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Supplier">
            <Input value={f.supplier} onChange={(e) => setF({ ...f, supplier: e.target.value })} />
          </Field>
          <Field label="Unit">
            <Input value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })} />
          </Field>
          <label className="flex items-center justify-between self-end rounded-md border border-border px-3 py-2 text-sm">
            VAT applicable <Switch checked={f.taxable} onCheckedChange={(v) => setF({ ...f, taxable: v })} />
          </label>
          <Field label="Unit cost (R)">
            <Input type="number" min={0} value={f.unitCost} onChange={(e) => setF({ ...f, unitCost: Number(e.target.value) })} />
          </Field>
          <Field label="Selling price (R)">
            <Input type="number" min={0} value={f.sellPrice} onChange={(e) => setF({ ...f, sellPrice: Number(e.target.value) })} />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save item</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
