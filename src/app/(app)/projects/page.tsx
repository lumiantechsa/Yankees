"use client";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, CalendarRange, Download, FolderKanban, LayoutGrid, List, MapPin, TrendingDown } from "lucide-react";
import type { ProjectStatus } from "@/lib/types";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { budgetVariance, isBehindSchedule, projectFinancials, projectProgress } from "@/lib/engines/metrics";
import { Card, NativeSelect, Progress, Table, TBody, TD, TH, THead, TR, Button } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/overlays";
import { Badge, EmployeeAvatar, EmptyState, Kpi, PageHeader, SearchInput, StatusBadge } from "@/components/shared";
import { cn, downloadCsv, fmtDate, rand, randCompact } from "@/lib/utils";

const STATUSES: ProjectStatus[] = ["Planning", "Awaiting commencement", "In progress", "On hold", "Awaiting inspection", "Snagging", "Completed"];

export default function ProjectsPage() {
  return (
    <Suspense>
      <Projects />
    </Suspense>
  );
}

function Projects() {
  const params = useSearchParams();
  const router = useRouter();
  const projects = useApp((s) => s.projects);
  const tasks = useApp((s) => s.tasks);
  const customers = useApp((s) => s.customers);
  const employees = useApp((s) => s.employees);
  const departments = useApp((s) => s.departments);
  const role = useApp((s) => s.session.role);
  const userId = useApp((s) => s.session.userId);
  const { viewFinance } = usePermissions();
  const [layout, setLayout] = useState<"cards" | "table">("cards");
  const [scope, setScope] = useState<"active" | "attention" | "completed" | "all">((params.get("view") as "attention") ?? (params.get("status") === "Completed" ? "completed" : "active"));
  const [status, setStatus] = useState(params.get("status") && params.get("status") !== "Completed" ? params.get("status")! : "");
  const [pm, setPm] = useState(params.get("pm") ?? "");
  const [dep, setDep] = useState("");
  const [q, setQ] = useState("");

  const enriched = useMemo(
    () =>
      projects
        .filter((p) => role !== "team" || p.teamIds.includes(userId) || p.pmId === userId)
        .filter((p) => role !== "pm" || p.pmId === userId || p.teamIds.includes(userId))
        .map((p) => ({ p, progress: projectProgress(p, tasks), f: projectFinancials(p), behind: isBehindSchedule(p), over: budgetVariance(p, tasks).overBudget, c: customers.find((c) => c.id === p.customerId) })),
    [projects, tasks, customers, role, userId],
  );
  const active = enriched.filter((x) => x.p.status !== "Completed");
  const attention = active.filter((x) => x.behind || x.over);

  const rows = enriched
    .filter((x) => (scope === "active" ? x.p.status !== "Completed" : scope === "completed" ? x.p.status === "Completed" : scope === "attention" ? x.p.status !== "Completed" && (x.behind || x.over) : true))
    .filter((x) => (!status || x.p.status === status) && (!pm || x.p.pmId === pm) && (!dep || x.p.departmentId === dep))
    .filter((x) => !q || `${x.p.ref} ${x.p.name} ${x.c?.name} ${x.p.suburb}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.p.endDate.localeCompare(b.p.endDate));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Projects"
        description={role === "pm" || role === "team" ? "Projects you manage or are assigned to." : "Active and completed projects across all departments."}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv("projects.csv", [
                ["Reference", "Project", "Customer", "Status", "PM", "Start", "End", "Progress %", ...(viewFinance ? ["Contract value", "Actual cost", "Est. profit"] : [])],
                ...rows.map((x) => [x.p.ref, x.p.name, x.c?.name, x.p.status, employees.find((e) => e.id === x.p.pmId)?.name, fmtDate(x.p.startDate), fmtDate(x.p.endDate), x.progress, ...(viewFinance ? [x.f.value, Math.round(x.f.actual), Math.round(x.f.estProfit)] : [])]),
              ])
            }
          >
            <Download /> Export
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Active projects" value={active.length} icon={FolderKanban} />
        <Kpi label="Active contract value" value={viewFinance ? randCompact(active.reduce((a, x) => a + x.f.value, 0)) : "—"} sub={viewFinance ? "incl. approved change orders" : "Finance permission required"} />
        <Kpi label="Behind schedule" value={active.filter((x) => x.behind).length} icon={CalendarRange} tone={active.some((x) => x.behind) ? "bad" : undefined} />
        <Kpi label="Over budget" value={active.filter((x) => x.over).length} icon={TrendingDown} tone={active.some((x) => x.over) ? "warn" : undefined} />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { value: "active", label: `Active (${active.length})` },
              { value: "attention", label: `Needs attention (${attention.length})` },
              { value: "completed", label: "Completed" },
              { value: "all", label: "All" },
            ]}
          />
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 w-44 text-xs" aria-label="Status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
          <NativeSelect value={pm} onChange={(e) => setPm(e.target.value)} className="h-8 w-44 text-xs" aria-label="Project manager">
            <option value="">All project managers</option>
            {employees
              .filter((e) => e.appRole === "pm")
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
          </NativeSelect>
          <NativeSelect value={dep} onChange={(e) => setDep(e.target.value)} className="h-8 w-48 text-xs" aria-label="Department">
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
          <div className="ml-auto flex items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search projects…" className="w-52" />
            <Segmented
              value={layout}
              onChange={setLayout}
              options={[
                { value: "cards", label: <LayoutGrid className="size-3.5" aria-label="Cards" /> },
                { value: "table", label: <List className="size-3.5" aria-label="Table" /> },
              ]}
            />
          </div>
        </div>
        {!rows.length ? (
          <EmptyState icon={FolderKanban} title="No projects match" description="Adjust the filters to see more projects." />
        ) : layout === "cards" ? (
          <div className="grid gap-3 p-3 md:grid-cols-2 2xl:grid-cols-3">
            {rows.map(({ p, progress, f, behind, over, c }) => (
              <Link key={p.id} href={`/projects/${p.id}`} className="group rounded-lg border border-border bg-surface p-4 transition-colors hover:border-slate-300 hover:bg-slate-50/50" data-testid="project-card">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium text-muted">{p.ref}</p>
                    <p className="truncate text-sm font-semibold text-slate-900 group-hover:text-accent-brand">{p.name}</p>
                    <p className="truncate text-xs text-muted">{c?.name}</p>
                  </div>
                  <StatusBadge status={p.status} />
                </div>
                <p className="mt-2 flex items-center gap-1 truncate text-xs text-slate-500">
                  <MapPin className="size-3" /> {p.location}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <Progress value={progress} className="flex-1" indicatorClassName={cn(behind && "bg-red-500")} />
                  <span className="tabular w-9 text-right text-xs font-medium">{progress}%</span>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <EmployeeAvatar id={p.pmId} withName size="xs" />
                  <div className="flex items-center gap-1.5">
                    {behind && <Badge tone="red"><AlertTriangle className="size-3" /> Behind</Badge>}
                    {over && <Badge tone="amber">Over budget</Badge>}
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between border-t border-border pt-2 text-xs text-muted">
                  <span>Due {fmtDate(p.endDate)}</span>
                  {viewFinance && <span className="tabular font-medium text-slate-700">{rand(f.value)}</span>}
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <Table>
            <THead>
              <TR>
                <TH className="pl-4">Project</TH>
                <TH>Status</TH>
                <TH>Manager</TH>
                <TH>Progress</TH>
                <TH>Due</TH>
                {viewFinance && <TH className="text-right">Value</TH>}
                {viewFinance && <TH className="text-right">Spent</TH>}
                <TH className="pr-4">Flags</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map(({ p, progress, f, behind, over, c }) => (
                <TR key={p.id} className="cursor-pointer hover:bg-slate-50" onClick={() => router.push(`/projects/${p.id}`)}>
                  <TD className="pl-4">
                    <p className="text-sm font-medium">{p.name}</p>
                    <p className="text-[11px] text-muted">
                      {p.ref} · {c?.name}
                    </p>
                  </TD>
                  <TD>
                    <StatusBadge status={p.status} />
                  </TD>
                  <TD>
                    <EmployeeAvatar id={p.pmId} withName size="xs" />
                  </TD>
                  <TD className="w-40">
                    <div className="flex items-center gap-2">
                      <Progress value={progress} className="flex-1" />
                      <span className="tabular text-xs">{progress}%</span>
                    </div>
                  </TD>
                  <TD className="whitespace-nowrap text-xs text-muted">{fmtDate(p.endDate)}</TD>
                  {viewFinance && <TD className="tabular text-right text-sm">{rand(f.value)}</TD>}
                  {viewFinance && <TD className="tabular text-right text-sm">{rand(f.actual)}</TD>}
                  <TD className="pr-4">
                    <div className="flex gap-1">
                      {behind && <Badge tone="red">Behind</Badge>}
                      {over && <Badge tone="amber">Over budget</Badge>}
                    </div>
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
