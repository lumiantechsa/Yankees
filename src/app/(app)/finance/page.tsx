"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Download, Landmark, ReceiptText, TrendingUp, Wallet } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { monthlySeries, projectFinancials, projectProgress, budgetVariance } from "@/lib/engines/metrics";
import { quoteTotals } from "@/lib/engines/quotation";
import { Button, Card, CardContent, CardHeader, CardTitle, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/overlays";
import { DemoTag, Kpi, PageHeader, StatusBadge } from "@/components/shared";
import { Donut, HBarList, SERIES, SimpleBars } from "@/components/charts";
import { cn, downloadCsv, fmtDate, rand, randCompact } from "@/lib/utils";

export default function FinancePage() {
  const state = useApp((s) => s);
  const projects = useApp((s) => s.projects);
  const tasks = useApp((s) => s.tasks);
  const quotations = useApp((s) => s.quotations);
  const customers = useApp((s) => s.customers);
  const vatRate = useApp((s) => s.settings.finance.vatRate);
  const updateProject = useApp((s) => s.updateProject);
  const [scope, setScope] = useState<"active" | "all">("active");

  const series = useMemo(() => monthlySeries(state), [state]);
  const rows = useMemo(
    () =>
      projects
        .filter((p) => scope === "all" || p.status !== "Completed")
        .map((p) => ({ p, f: projectFinancials(p), v: budgetVariance(p, tasks), progress: projectProgress(p, tasks), c: customers.find((c) => c.id === p.customerId) }))
        .sort((a, b) => b.f.value - a.f.value),
    [projects, tasks, customers, scope],
  );
  const invoices = useMemo(
    () => projects.flatMap((p) => p.invoices.map((i) => ({ i, p, overdue: i.status !== "Paid" && new Date(i.dueAt) < new Date() }))).sort((a, b) => b.i.issuedAt.localeCompare(a.i.issuedAt)),
    [projects],
  );
  const contract = rows.reduce((a, r) => a + r.f.value, 0);
  const profit = rows.reduce((a, r) => a + r.f.estProfit, 0);
  const outstanding = invoices.filter((x) => x.i.status !== "Paid").reduce((a, x) => a + x.i.amount, 0);
  const overdue = invoices.filter((x) => x.overdue);
  const ytd = series.reduce((a, m) => a + m.revenue, 0);
  const quotePipeline = quotations.filter((q) => ["Sent", "Viewed", "Approved"].includes(q.status)).reduce((a, q) => a + quoteTotals(q, vatRate).net, 0);
  const costByCat = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of projects) for (const e of p.expenses) m.set(e.category, (m.get(e.category) ?? 0) + e.amount);
    return Array.from(m.entries()).map(([name, value]) => ({ name, value: Math.round(value) })).sort((a, b) => b.value - a.value);
  }, [projects]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Financial Overview"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            Contract values, costs, profitability and invoicing — calculated from project records. <DemoTag>No accounting system connected</DemoTag>
          </span>
        }
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv("project-financials.csv", [
                ["Project", "Customer", "Status", "Progress %", "Contract value", "Approved COs", "Estimated cost", "Actual + committed", "Est. profit", "Margin %", "Invoiced", "Outstanding"],
                ...rows.map(({ p, f, c, progress }) => [p.ref + " " + p.name, c?.name, p.status, progress, f.value, f.approvedCO, f.estCost, Math.round(f.actual), Math.round(f.estProfit), f.marginPct.toFixed(1), f.invoiced, f.outstanding]),
              ])
            }
          >
            <Download /> Export
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Kpi label="Revenue (6 months)" value={randCompact(ytd)} icon={TrendingUp} />
        <Kpi label={scope === "active" ? "Active contract value" : "Total contract value"} value={randCompact(contract)} icon={Landmark} />
        <Kpi label="Estimated gross profit" value={randCompact(profit)} sub={`${contract ? ((profit / contract) * 100).toFixed(1) : 0}% margin`} tone="good" />
        <Kpi label="Outstanding invoices" value={randCompact(outstanding)} icon={ReceiptText} />
        <Kpi label="Overdue invoices" value={overdue.length} sub={randCompact(overdue.reduce((a, x) => a + x.i.amount, 0))} tone={overdue.length ? "bad" : undefined} />
        <Kpi label="Quoted, awaiting decision" value={randCompact(quotePipeline)} icon={Wallet} href="/quotations?status=Sent" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Monthly invoiced revenue</CardTitle>
            <span className="text-xs text-muted">incl. VAT · current month to date</span>
          </CardHeader>
          <CardContent>
            <SimpleBars data={series.map((m) => ({ name: m.label, Revenue: Math.round(m.revenue) }))} dataKey="Revenue" money height={230} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Costs by category</CardTitle>
            <span className="text-xs text-muted">all recorded expenses</span>
          </CardHeader>
          <CardContent>
            <Donut data={costByCat} height={160} centerValue={randCompact(costByCat.reduce((a, d) => a + d.value, 0))} centerLabel="Total" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Project profitability</CardTitle>
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { value: "active", label: "Active" },
              { value: "all", label: "All projects" },
            ]}
          />
        </CardHeader>
        <Table>
          <THead>
            <TR>
              <TH className="pl-4">Project</TH>
              <TH>Status</TH>
              <TH className="text-right">Contract value</TH>
              <TH className="text-right">Est. cost</TH>
              <TH className="text-right">Spent</TH>
              <TH className="w-40">Spend vs budget</TH>
              <TH className="text-right">Est. profit</TH>
              <TH className="pr-4 text-right">Margin</TH>
            </TR>
          </THead>
          <TBody>
            {rows.map(({ p, f, v, c }) => {
              const used = f.estCost ? (f.actual / f.estCost) * 100 : 0;
              return (
                <TR key={p.id} className="hover:bg-slate-50">
                  <TD className="pl-4">
                    <Link href={`/projects/${p.id}?tab=budget`} className="text-sm font-medium hover:text-accent-brand">
                      {p.name}
                    </Link>
                    <p className="text-[11px] text-muted">
                      {p.ref} · {c?.name}
                    </p>
                  </TD>
                  <TD>
                    <StatusBadge status={p.status} />
                  </TD>
                  <TD className="tabular text-right text-sm">{rand(f.value)}</TD>
                  <TD className="tabular text-right text-sm">{rand(f.estCost)}</TD>
                  <TD className="tabular text-right text-sm">{rand(f.actual)}</TD>
                  <TD>
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 flex-1 rounded-full bg-slate-100">
                        <div className={cn("h-1.5 rounded-full", v.overBudget ? "bg-amber-500" : "bg-accent-brand")} style={{ width: `${Math.min(100, used)}%` }} />
                      </div>
                      <span className={cn("tabular w-10 text-right text-[11px]", v.overBudget && "font-medium text-amber-700")}>{used.toFixed(0)}%</span>
                    </div>
                  </TD>
                  <TD className="tabular text-right text-sm">{rand(f.estProfit)}</TD>
                  <TD className={cn("tabular pr-4 text-right text-sm", f.marginPct < 20 ? "text-amber-700" : "text-emerald-700")}>{f.marginPct.toFixed(1)}%</TD>
                </TR>
              );
            })}
          </TBody>
        </Table>
      </Card>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader>
            <CardTitle>Invoices</CardTitle>
            <span className="text-xs text-muted">{invoices.length} issued</span>
          </CardHeader>
          <div className="max-h-[420px] overflow-y-auto scrollbar-thin">
            <Table>
              <THead>
                <TR>
                  <TH className="pl-4">Invoice</TH>
                  <TH>Project</TH>
                  <TH>Issued</TH>
                  <TH>Due</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Amount</TH>
                  <TH className="pr-4" />
                </TR>
              </THead>
              <TBody>
                {invoices.map(({ i, p, overdue: od }) => (
                  <TR key={i.id}>
                    <TD className="pl-4 text-sm font-medium">{i.ref}</TD>
                    <TD className="max-w-[200px] truncate text-xs">{p.name}</TD>
                    <TD className="text-xs text-muted">{fmtDate(i.issuedAt)}</TD>
                    <TD className={cn("text-xs", od ? "font-medium text-red-600" : "text-muted")}>{fmtDate(i.dueAt)}</TD>
                    <TD>
                      <StatusBadge status={od ? "Overdue" : i.status} />
                    </TD>
                    <TD className="tabular text-right text-sm">{rand(i.amount)}</TD>
                    <TD className="pr-4 text-right">
                      {i.status !== "Paid" && (
                        <Button size="xs" variant="ghost" onClick={() => (updateProject(p.id, { invoices: p.invoices.map((x) => (x.id === i.id ? { ...x, status: "Paid" } : x)) }, `Invoice ${i.ref} marked as paid`), toast.success(`${i.ref} marked paid`))}>
                          Mark paid
                        </Button>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </div>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Contract value by project manager</CardTitle>
          </CardHeader>
          <CardContent>
            <PmValue rows={rows.map((r) => ({ pmId: r.p.pmId, value: r.f.value }))} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function PmValue({ rows }: { rows: { pmId: string; value: number }[] }) {
  const employees = useApp((s) => s.employees);
  const data = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of rows) m.set(r.pmId, (m.get(r.pmId) ?? 0) + r.value);
    return Array.from(m.entries())
      .map(([id, value]) => ({ name: employees.find((e) => e.id === id)?.name ?? "Unassigned", value }))
      .sort((a, b) => b.value - a.value);
  }, [rows, employees]);
  return <HBarList data={data} money color={SERIES[0]} />;
}
