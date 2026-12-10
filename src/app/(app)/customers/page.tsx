"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Building2, Download, Home, UserPlus, Users } from "lucide-react";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { findDuplicates } from "@/components/dialogs/quick-create";
import { Button, Card, NativeSelect, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/overlays";
import { Avatar, Badge, EmptyState, Kpi, PageHeader, SearchInput } from "@/components/shared";
import { downloadCsv, fmtDate, randCompact } from "@/lib/utils";

export default function CustomersPage() {
  const router = useRouter();
  const customers = useApp((s) => s.customers);
  const enquiries = useApp((s) => s.enquiries);
  const projects = useApp((s) => s.projects);
  const setUI = useUI((s) => s.set);
  const [q, setQ] = useState("");
  const [type, setType] = useState<"all" | "Residential" | "Commercial">("all");
  const [sort, setSort] = useState<"recent" | "name" | "value">("recent");
  const [onlyActive, setOnlyActive] = useState(false);

  const rows = useMemo(() => {
    const needle = q.toLowerCase();
    return customers
      .map((c) => {
        const ce = enquiries.filter((e) => e.customerId === c.id);
        const cp = projects.filter((p) => p.customerId === c.id);
        const value = cp.reduce((a, p) => a + p.contractValue, 0);
        const last = [c.createdAt, ...ce.map((e) => e.lastActivityAt)].sort().at(-1)!;
        const dupes = findDuplicates(customers.filter((x) => x.id !== c.id), { email: c.email, phone: c.phone, name: c.name });
        return { c, enquiries: ce.length, openEnq: ce.filter((e) => !e.archived && !["Won", "Lost"].includes(e.stage)).length, projects: cp.length, activeProjects: cp.filter((p) => p.status !== "Completed").length, value, last, dupes };
      })
      .filter((r) => type === "all" || r.c.type === type)
      .filter((r) => !onlyActive || r.openEnq || r.activeProjects)
      .filter((r) => !needle || `${r.c.name} ${r.c.email} ${r.c.phone} ${r.c.suburb} ${r.c.company ?? ""}`.toLowerCase().includes(needle))
      .sort((a, b) => (sort === "name" ? a.c.name.localeCompare(b.c.name) : sort === "value" ? b.value - a.value : b.last.localeCompare(a.last)));
  }, [customers, enquiries, projects, q, type, sort, onlyActive]);

  const dupCount = rows.filter((r) => r.dupes.length).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="Every customer with their enquiries, visits, quotations, projects and communications in one place."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadCsv("customers.csv", [
                  ["Name", "Type", "Company", "Email", "Phone", "Suburb", "Enquiries", "Projects", "Project value", "Customer since"],
                  ...rows.map((r) => [r.c.name, r.c.type, r.c.company ?? "", r.c.email, r.c.phone, r.c.suburb, r.enquiries, r.projects, r.value, fmtDate(r.c.createdAt)]),
                ])
              }
            >
              <Download /> Export
            </Button>
            <Button variant="accent" size="sm" onClick={() => setUI({ newCustomer: true })}>
              <UserPlus /> New customer
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Customers" value={customers.length} icon={Users} />
        <Kpi label="Residential" value={customers.filter((c) => c.type === "Residential").length} icon={Home} />
        <Kpi label="Commercial" value={customers.filter((c) => c.type === "Commercial").length} icon={Building2} />
        <Kpi label="Possible duplicates" value={dupCount} icon={AlertTriangle} tone={dupCount ? "warn" : undefined} sub="matching email, phone or name" />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Segmented
            value={type}
            onChange={setType}
            options={[
              { value: "all", label: "All" },
              { value: "Residential", label: "Residential" },
              { value: "Commercial", label: "Commercial" },
            ]}
          />
          <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-8 w-44 text-xs" aria-label="Sort">
            <option value="recent">Recent activity</option>
            <option value="name">Name (A–Z)</option>
            <option value="value">Project value</option>
          </NativeSelect>
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <input type="checkbox" checked={onlyActive} onChange={(e) => setOnlyActive(e.target.checked)} className="accent-[var(--accent-brand)]" /> Active only
          </label>
          <SearchInput value={q} onChange={setQ} placeholder="Search name, email, phone, suburb…" className="ml-auto w-72" />
        </div>
        {rows.length ? (
          <Table>
            <THead>
              <TR>
                <TH className="pl-4">Customer</TH>
                <TH>Contact</TH>
                <TH>Suburb</TH>
                <TH className="text-right">Enquiries</TH>
                <TH className="text-right">Projects</TH>
                <TH className="text-right">Project value</TH>
                <TH className="pr-4">Last activity</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((r) => (
                <TR key={r.c.id} className="cursor-pointer hover:bg-slate-50" onClick={() => router.push(`/customers/${r.c.id}`)} data-testid="customer-row">
                  <TD className="pl-4">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={r.c.name} size="sm" />
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-medium">
                          {r.c.name}
                          {r.dupes.length > 0 && (
                            <Badge tone="amber">
                              <AlertTriangle className="size-3" /> Possible duplicate
                            </Badge>
                          )}
                        </p>
                        <p className="text-[11px] text-muted">{r.c.company ?? r.c.type}</p>
                      </div>
                    </div>
                  </TD>
                  <TD>
                    <p className="text-xs">{r.c.email}</p>
                    <p className="text-[11px] text-muted">{r.c.phone}</p>
                  </TD>
                  <TD className="text-xs">{r.c.suburb}</TD>
                  <TD className="tabular text-right text-sm">
                    {r.enquiries}
                    {r.openEnq > 0 && <span className="ml-1 text-[11px] text-accent-brand">({r.openEnq} open)</span>}
                  </TD>
                  <TD className="tabular text-right text-sm">{r.projects}</TD>
                  <TD className="tabular text-right text-sm">{r.value ? randCompact(r.value) : "—"}</TD>
                  <TD className="whitespace-nowrap pr-4 text-xs text-muted">{fmtDate(r.last)}</TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={Users} title="No customers match" description="Try a different search or filter." />
        )}
      </Card>
    </div>
  );
}
