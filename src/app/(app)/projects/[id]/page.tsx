"use client";
import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle, ArrowLeft, CalendarPlus, Camera, Check, CircleCheck, FilePlus2, MapPin, Pencil, Plus, ReceiptText, Trash2, Upload, UserMinus, UserPlus, X,
} from "lucide-react";
import { toast } from "sonner";
import type { ChangeOrder, Expense, Milestone, Project, ProjectStatus } from "@/lib/types";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { usePermissions } from "@/lib/hooks";
import { workloadOf } from "@/lib/engines/allocation";
import { budgetVariance, isBehindSchedule, projectFinancials, projectProgress } from "@/lib/engines/metrics";
import { att } from "@/lib/data/seed";
import { Button, Card, CardContent, CardHeader, CardTitle, Checkbox, Field, Input, NativeSelect, Progress, Table, TBody, TD, TH, THead, TR, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { ActivityTimeline, AttachmentGrid, Badge, EmployeeAvatar, EmptyState, InfoRow, Kpi, PriorityBadge, StatusBadge } from "@/components/shared";
import { Composer, MessageBubble } from "@/components/comms/composer";
import { cn, fmtDate, rand, uid } from "@/lib/utils";

const STATUSES: ProjectStatus[] = ["Planning", "Awaiting commencement", "In progress", "On hold", "Awaiting inspection", "Snagging", "Completed"];

export default function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const search = useSearchParams();
  const p = useApp((s) => s.projects.find((x) => x.id === id));
  const tasks = useApp((s) => s.tasks);
  const customer = useApp((s) => s.customers.find((c) => c.id === p?.customerId));
  const enquiry = useApp((s) => s.enquiries.find((e) => e.id === p?.enquiryId));
  const quote = useApp((s) => s.quotations.find((q) => q.id === p?.quotationId));
  const department = useApp((s) => s.departments.find((d) => d.id === p?.departmentId));
  const updateProject = useApp((s) => s.updateProject);
  const { viewFinance } = usePermissions();
  const [tab, setTab] = useState(search.get("tab") ?? "overview");

  if (!p) return <EmptyState title="Project not found" description="It may have been removed or the demo data was reset." action={<Button onClick={() => router.push("/projects")}>Back to projects</Button>} />;

  const progress = projectProgress(p, tasks);
  const f = projectFinancials(p);
  const behind = isBehindSchedule(p);
  const variance = budgetVariance(p, tasks);
  const ptasks = tasks.filter((t) => t.projectId === p.id);
  const openSnags = p.snags.filter((s) => s.status === "Open").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <Link href="/projects" className="mb-2 inline-flex items-center gap-1 text-xs text-muted hover:text-slate-900">
            <ArrowLeft className="size-3" /> Projects
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight" data-testid="project-name">{p.name}</h1>
            <StatusBadge status={p.status} />
            {behind && <Badge tone="red"><AlertTriangle className="size-3" /> Behind schedule</Badge>}
            {variance.overBudget && <Badge tone="amber">Over budget</Badge>}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-muted">
            <span>{p.ref}</span>
            <span>{customer?.name}</span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" /> {p.location}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <NativeSelect
            value={p.status}
            onChange={(e) => {
              updateProject(p.id, { status: e.target.value as ProjectStatus });
              toast.success(`Status changed to ${e.target.value}`);
            }}
            className="h-8 w-48 text-xs"
            aria-label="Project status"
          >
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Progress" value={`${progress}%`} sub={`${p.milestones.filter((m) => m.done).length}/${p.milestones.length} milestones · ${ptasks.filter((t) => t.status === "Done").length}/${ptasks.length} tasks`} />
        <Kpi label="Schedule" value={fmtDate(p.endDate)} sub={`Started ${fmtDate(p.startDate)}`} tone={behind ? "bad" : undefined} />
        <Kpi label="Contract value" value={viewFinance ? rand(f.value) : "—"} sub={viewFinance ? (f.approvedCO ? `incl. ${rand(f.approvedCO)} change orders` : "excl. VAT") : "Finance permission required"} />
        <Kpi label="Spent vs budget" value={viewFinance ? `${f.estCost ? Math.round((f.actual / f.estCost) * 100) : 0}%` : "—"} sub={viewFinance ? `${rand(f.actual)} of ${rand(f.estCost)}` : undefined} tone={variance.overBudget ? "warn" : undefined} />
        <Kpi label="Open snags" value={openSnags} sub={`${p.changeOrders.filter((c) => c.status === "Pending").length} change orders pending`} tone={openSnags ? "warn" : undefined} />
      </div>

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          {[
            ["overview", "Overview"],
            ["milestones", "Milestones"],
            ["tasks", `Tasks (${ptasks.length})`],
            ["team", "Team"],
            ["budget", "Budget"],
            ["documents", "Documents"],
            ["photos", "Photos"],
            ["communications", "Communications"],
            ["changes", "Change orders"],
            ["snags", `Snags${openSnags ? ` (${openSnags})` : ""}`],
            ["activity", "Activity"],
          ].map(([v, l]) => (
            <TabsTrigger key={v} value={v}>
              {l}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="overview">
          <Overview p={p} progress={progress} enquiryRef={enquiry?.ref} enquiryId={enquiry?.id} quoteRef={quote?.ref} quoteId={quote?.id} department={department?.name} onTab={setTab} />
        </TabsContent>
        <TabsContent value="milestones">
          <Milestones p={p} />
        </TabsContent>
        <TabsContent value="tasks">
          <ProjectTasks p={p} />
        </TabsContent>
        <TabsContent value="team">
          <Team p={p} />
        </TabsContent>
        <TabsContent value="budget">{viewFinance ? <Budget p={p} /> : <EmptyState title="Finance permission required" description="Your role cannot view project financials. Switch role from the profile menu." />}</TabsContent>
        <TabsContent value="documents">
          <Files p={p} kind="documents" />
        </TabsContent>
        <TabsContent value="photos">
          <Files p={p} kind="photos" />
        </TabsContent>
        <TabsContent value="communications">
          <Comms p={p} />
        </TabsContent>
        <TabsContent value="changes">
          <ChangeOrders p={p} />
        </TabsContent>
        <TabsContent value="snags">
          <Snags p={p} />
        </TabsContent>
        <TabsContent value="activity">
          <ProjectActivity p={p} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function Overview({ p, progress, enquiryRef, enquiryId, quoteRef, quoteId, department, onTab }: { p: Project; progress: number; enquiryRef?: string; enquiryId?: string; quoteRef?: string; quoteId?: string; department?: string; onTab: (t: string) => void }) {
  const customer = useApp((s) => s.customers.find((c) => c.id === p.customerId));
  const next = p.milestones.filter((m) => !m.done).slice(0, 4);
  const updateProject = useApp((s) => s.updateProject);
  const [editScope, setEditScope] = useState(false);
  const [scope, setScope] = useState(p.scope);
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Scope of work</CardTitle>
            <Button size="xs" variant="ghost" onClick={() => (editScope ? (updateProject(p.id, { scope }, "Scope of work updated"), setEditScope(false), toast.success("Scope updated")) : setEditScope(true))}>
              {editScope ? <Check /> : <Pencil />} {editScope ? "Save" : "Edit"}
            </Button>
          </CardHeader>
          <CardContent>{editScope ? <Textarea rows={5} value={scope} onChange={(e) => setScope(e.target.value)} /> : <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{p.scope}</p>}</CardContent>
        </Card>
        {p.siteAssessment && (
          <Card>
            <CardHeader>
              <CardTitle>Site assessment findings</CardTitle>
              <Badge tone="teal">Transferred from site visit</Badge>
            </CardHeader>
            <CardContent>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{p.siteAssessment}</p>
            </CardContent>
          </Card>
        )}
        <Card>
          <CardHeader>
            <CardTitle>Upcoming milestones</CardTitle>
            <Button size="xs" variant="ghost" onClick={() => onTab("milestones")}>
              View all
            </Button>
          </CardHeader>
          <CardContent className="space-y-2">
            {next.length ? (
              next.map((m) => (
                <div key={m.id} className="flex items-center justify-between text-sm">
                  <span>{m.name}</span>
                  <span className={cn("text-xs", new Date(m.due) < new Date() ? "font-medium text-red-600" : "text-muted")}>{fmtDate(m.due)}</span>
                </div>
              ))
            ) : (
              <p className="text-sm text-muted">All milestones complete.</p>
            )}
          </CardContent>
        </Card>
      </div>
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Project details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1">
            <div className="mb-3 flex items-center gap-2">
              <Progress value={progress} className="flex-1" />
              <span className="tabular text-sm font-medium">{progress}%</span>
            </div>
            <InfoRow label="Customer" value={customer ? <Link href={`/customers/${customer.id}`} className="text-accent-brand hover:underline">{customer.name}</Link> : "—"} />
            <InfoRow label="Phone" value={customer?.phone ?? "—"} />
            <InfoRow label="Project manager" value={<EmployeeAvatar id={p.pmId} withName size="xs" />} />
            <InfoRow label="Department" value={department ?? "—"} />
            <InfoRow label="Start" value={fmtDate(p.startDate)} />
            <InfoRow label="Target completion" value={fmtDate(p.endDate)} />
            {enquiryId && <InfoRow label="Source enquiry" value={<Link href={`/enquiries/${enquiryId}`} className="text-accent-brand hover:underline">{enquiryRef}</Link>} />}
            {quoteId && <InfoRow label="Quotation" value={<Link href={`/quotations/${quoteId}`} className="text-accent-brand hover:underline">{quoteRef}</Link>} />}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Milestones({ p }: { p: Project }) {
  const toggle = useApp((s) => s.toggleMilestone);
  const upsert = useApp((s) => s.upsertMilestone);
  const remove = useApp((s) => s.removeMilestone);
  const [editing, setEditing] = useState<Partial<Milestone> | null>(null);
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Milestones</CardTitle>
          <p className="text-xs text-muted">Completing milestones updates project progress and prepares a customer progress update for review.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setEditing({ name: "", due: new Date().toISOString() })}>
          <Plus /> Add milestone
        </Button>
      </CardHeader>
      <div className="divide-y divide-border">
        {p.milestones.map((m) => {
          const late = !m.done && new Date(m.due) < new Date();
          return (
            <div key={m.id} className="flex items-center gap-3 px-4 py-2.5" data-testid="milestone">
              <Checkbox checked={m.done} onCheckedChange={() => (toggle(p.id, m.id), toast.success(m.done ? "Milestone reopened" : `Milestone completed: ${m.name}`))} aria-label={`Toggle ${m.name}`} />
              <div className="min-w-0 flex-1">
                <p className={cn("text-sm", m.done && "text-muted line-through")}>{m.name}</p>
                <p className={cn("text-[11px]", late ? "font-medium text-red-600" : "text-muted")}>
                  Due {fmtDate(m.due)}
                  {m.completedAt && ` · completed ${fmtDate(m.completedAt)}`}
                  {late && " · overdue"}
                </p>
              </div>
              <Button size="icon-sm" variant="ghost" onClick={() => setEditing(m)} aria-label="Edit milestone">
                <Pencil />
              </Button>
              <Button size="icon-sm" variant="ghost" onClick={() => (remove(p.id, m.id), toast("Milestone removed"))} aria-label="Remove milestone">
                <Trash2 />
              </Button>
            </div>
          );
        })}
        {!p.milestones.length && <p className="p-6 text-center text-sm text-muted">No milestones yet.</p>}
      </div>
      {editing && (
        <Dialog open onOpenChange={(o) => !o && setEditing(null)}>
          <DialogContent size="sm">
            <DialogHeader title={editing.id ? "Edit milestone" : "Add milestone"} />
            <DialogBody className="space-y-3">
              <Field label="Name">
                <Input value={editing.name ?? ""} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </Field>
              <Field label="Due date">
                <Input type="date" value={(editing.due ?? "").slice(0, 10)} onChange={(e) => setEditing({ ...editing, due: new Date(e.target.value).toISOString() })} />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (!editing.name?.trim()) return toast.error("Name is required");
                  upsert(p.id, { ...editing, name: editing.name, due: editing.due! });
                  setEditing(null);
                  toast.success("Milestone saved");
                }}
              >
                Save
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}

function ProjectTasks({ p }: { p: Project }) {
  const all = useApp((s) => s.tasks);
  const tasks = useMemo(() => all.filter((t) => t.projectId === p.id), [all, p.id]);
  const setStatus = useApp((s) => s.setTaskStatus);
  const setUI = useUI((s) => s.set);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Project tasks</CardTitle>
        <Button size="sm" variant="outline" onClick={() => setUI({ newTask: { open: true, projectId: p.id } })}>
          <Plus /> Add task
        </Button>
      </CardHeader>
      {tasks.length ? (
        <Table>
          <THead>
            <TR>
              <TH className="w-10 pl-4" />
              <TH>Task</TH>
              <TH>Assignee</TH>
              <TH>Priority</TH>
              <TH>Due</TH>
              <TH className="pr-4">Status</TH>
            </TR>
          </THead>
          <TBody>
            {tasks.map((t) => (
              <TR key={t.id}>
                <TD className="pl-4">
                  <Checkbox checked={t.status === "Done"} onCheckedChange={(v) => setStatus(t.id, v ? "Done" : "To do")} aria-label="Complete task" />
                </TD>
                <TD className={cn("text-sm", t.status === "Done" && "text-muted line-through")}>{t.title}</TD>
                <TD>
                  <EmployeeAvatar id={t.assigneeId} withName size="xs" />
                </TD>
                <TD>
                  <PriorityBadge priority={t.priority} />
                </TD>
                <TD className={cn("whitespace-nowrap text-xs", t.status !== "Done" && new Date(t.dueDate) < new Date() ? "font-medium text-red-600" : "text-muted")}>{fmtDate(t.dueDate)}</TD>
                <TD className="pr-4">
                  <NativeSelect value={t.status} onChange={(e) => setStatus(t.id, e.target.value as typeof t.status)} className="h-7 w-32 text-xs">
                    {["To do", "In progress", "Blocked", "Done"].map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </NativeSelect>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <EmptyState title="No tasks yet" description="Add tasks to track the work on this project." />
      )}
    </Card>
  );
}

function Team({ p }: { p: Project }) {
  const employees = useApp((s) => s.employees);
  const enquiries = useApp((s) => s.enquiries);
  const projects = useApp((s) => s.projects);
  const appointments = useApp((s) => s.appointments);
  const tasks = useApp((s) => s.tasks);
  const updateProject = useApp((s) => s.updateProject);
  const [add, setAdd] = useState("");
  const members = [p.pmId, ...p.teamIds.filter((x) => x !== p.pmId)];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Project team</CardTitle>
        <div className="flex items-center gap-2">
          <NativeSelect value={add} onChange={(e) => setAdd(e.target.value)} className="h-8 w-52 text-xs" aria-label="Add team member">
            <option value="">Add team member…</option>
            {employees
              .filter((e) => !members.includes(e.id) && e.appRole !== "admin")
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name} — {e.title}
                </option>
              ))}
          </NativeSelect>
          <Button size="sm" variant="outline" disabled={!add} onClick={() => (updateProject(p.id, { teamIds: [...p.teamIds, add] }, `${employees.find((e) => e.id === add)?.name} added to the project team`), setAdd(""), toast.success("Team member added"))}>
            <UserPlus /> Add
          </Button>
        </div>
      </CardHeader>
      <div className="divide-y divide-border">
        {members.map((id) => {
          const e = employees.find((x) => x.id === id);
          if (!e) return null;
          const w = workloadOf({ enquiries, projects, appointments, tasks }, e);
          return (
            <div key={id} className="flex items-center gap-3 px-4 py-3">
              <EmployeeAvatar id={id} withName sub className="flex-1" />
              {id === p.pmId && <Badge tone="navy">Project manager</Badge>}
              <StatusBadge status={e.availability} />
              <div className="w-36">
                <div className="mb-0.5 flex justify-between text-[11px] text-muted">
                  <span>Workload</span>
                  <span className="tabular">{w.pct}%</span>
                </div>
                <Progress value={Math.min(100, w.pct)} indicatorClassName={cn(w.pct > 100 ? "bg-red-500" : w.pct > 80 ? "bg-amber-500" : "bg-emerald-500")} />
              </div>
              {id !== p.pmId && (
                <Button size="icon-sm" variant="ghost" aria-label="Remove from team" onClick={() => (updateProject(p.id, { teamIds: p.teamIds.filter((x) => x !== id) }, `${e.name} removed from the project team`), toast("Team member removed"))}>
                  <UserMinus />
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function Budget({ p }: { p: Project }) {
  const tasks = useApp((s) => s.tasks);
  const upsertExpense = useApp((s) => s.upsertExpense);
  const removeExpense = useApp((s) => s.removeExpense);
  const updateProject = useApp((s) => s.updateProject);
  const f = projectFinancials(p);
  const v = budgetVariance(p, tasks);
  const [adding, setAdding] = useState(false);
  const [exp, setExp] = useState<Omit<Expense, "id">>({ at: new Date().toISOString(), category: "Materials", description: "", amount: 0, status: "Committed" });
  const bars = [
    { label: "Contract value", value: f.value, color: "bg-brand" },
    { label: "Estimated cost", value: f.estCost, color: "bg-slate-400" },
    { label: "Actual + committed", value: f.actual, color: v.overBudget ? "bg-amber-500" : "bg-accent-brand" },
    { label: "Expected at progress", value: v.expected, color: "bg-slate-300" },
  ];
  const max = Math.max(...bars.map((b) => b.value), 1);
  const raiseInvoice = () => {
    const remaining = f.value * 1.15 - f.invoiced;
    if (remaining <= 1) return toast.error("Contract value fully invoiced");
    const amount = Math.round(Math.min(remaining, f.value * 1.15 * (p.invoices.length ? 0.3 : 0.4)));
    updateProject(p.id, { invoices: [...p.invoices, { id: uid("inv"), ref: `INV-${p.ref.slice(-3)}-${p.invoices.length + 1}`, amount, issuedAt: new Date().toISOString(), dueAt: new Date(Date.now() + 14 * 864e5).toISOString(), status: "Outstanding" }] }, `Invoice raised for ${rand(amount)} (simulated — no accounting system connected)`);
    toast.success("Invoice raised (simulated)", { description: rand(amount) });
  };
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Expenses</CardTitle>
            <Button size="sm" variant="outline" onClick={() => setAdding(true)} data-testid="add-expense">
              <Plus /> Record expense
            </Button>
          </CardHeader>
          {p.expenses.length ? (
            <Table>
              <THead>
                <TR>
                  <TH className="pl-4">Date</TH>
                  <TH>Description</TH>
                  <TH>Category</TH>
                  <TH>Status</TH>
                  <TH className="text-right">Amount</TH>
                  <TH className="pr-3" />
                </TR>
              </THead>
              <TBody>
                {p.expenses.map((e) => (
                  <TR key={e.id}>
                    <TD className="whitespace-nowrap pl-4 text-xs text-muted">{fmtDate(e.at)}</TD>
                    <TD className="text-sm">{e.description}</TD>
                    <TD className="text-xs">{e.category}</TD>
                    <TD>
                      <button type="button" onClick={() => upsertExpense(p.id, { ...e, status: e.status === "Paid" ? "Committed" : "Paid" })} title="Toggle paid">
                        <StatusBadge status={e.status === "Paid" ? "Paid" : "Pending"} />
                      </button>
                    </TD>
                    <TD className="tabular text-right text-sm">{rand(e.amount)}</TD>
                    <TD className="pr-3 text-right">
                      <Button size="icon-sm" variant="ghost" aria-label="Remove expense" onClick={() => removeExpense(p.id, e.id)}>
                        <Trash2 />
                      </Button>
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <EmptyState title="No expenses recorded" description="Record materials, labour and subcontractor costs as they are incurred." />
          )}
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Invoices</CardTitle>
            <Button size="sm" variant="outline" onClick={raiseInvoice}>
              <ReceiptText /> Raise invoice
            </Button>
          </CardHeader>
          {p.invoices.length ? (
            <Table>
              <TBody>
                {p.invoices.map((i) => (
                  <TR key={i.id}>
                    <TD className="pl-4 text-sm font-medium">{i.ref}</TD>
                    <TD className="text-xs text-muted">Issued {fmtDate(i.issuedAt)} · due {fmtDate(i.dueAt)}</TD>
                    <TD>
                      <StatusBadge status={i.status} />
                    </TD>
                    <TD className="tabular text-right text-sm">{rand(i.amount)}</TD>
                    <TD className="pr-3 text-right">
                      {i.status !== "Paid" && (
                        <Button size="xs" variant="ghost" onClick={() => (updateProject(p.id, { invoices: p.invoices.map((x) => (x.id === i.id ? { ...x, status: "Paid" } : x)) }, `Invoice ${i.ref} marked as paid`), toast.success("Invoice marked paid"))}>
                          Mark paid
                        </Button>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          ) : (
            <p className="px-4 pb-4 text-sm text-muted">No invoices raised yet.</p>
          )}
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Budget vs actual</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {bars.map((b) => (
            <div key={b.label}>
              <div className="mb-1 flex justify-between text-xs">
                <span className="text-slate-600">{b.label}</span>
                <span className="tabular font-medium">{rand(b.value)}</span>
              </div>
              <div className="h-2 rounded-full bg-slate-100">
                <div className={cn("h-2 rounded-full", b.color)} style={{ width: `${(b.value / max) * 100}%` }} />
              </div>
            </div>
          ))}
          <dl className="space-y-1 border-t border-border pt-3 text-sm">
            <InfoRow label="Approved change orders" value={rand(f.approvedCO)} />
            <InfoRow label="Remaining budget" value={<span className={cn(f.remaining < 0 && "text-red-600")}>{rand(f.remaining)}</span>} />
            <InfoRow label="Estimated profit" value={rand(f.estProfit)} />
            <InfoRow label="Estimated margin" value={`${f.marginPct.toFixed(1)}%`} />
            <InfoRow label="Invoiced (incl. VAT)" value={rand(f.invoiced)} />
            <InfoRow label="Outstanding" value={rand(f.outstanding)} />
          </dl>
          {v.overBudget && (
            <p className="flex items-start gap-2 rounded-md bg-amber-50 p-2.5 text-xs text-amber-900">
              <AlertTriangle className="mt-0.5 size-3.5 shrink-0" /> Spend is running ahead of progress by {rand(Math.max(0, v.variance))}. Review committed costs.
            </p>
          )}
        </CardContent>
      </Card>
      {adding && (
        <Dialog open onOpenChange={(o) => !o && setAdding(false)}>
          <DialogContent size="sm">
            <DialogHeader title="Record expense" />
            <DialogBody className="space-y-3">
              <Field label="Description">
                <Input value={exp.description} onChange={(e) => setExp({ ...exp, description: e.target.value })} placeholder="e.g. Cabinet hardware" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Category">
                  <NativeSelect value={exp.category} onChange={(e) => setExp({ ...exp, category: e.target.value as Expense["category"] })}>
                    {["Materials", "Labour", "Subcontractor", "Equipment", "Transport", "Other"].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </NativeSelect>
                </Field>
                <Field label="Amount (R)">
                  <Input type="number" min={0} value={exp.amount} onChange={(e) => setExp({ ...exp, amount: Number(e.target.value) })} />
                </Field>
              </div>
              <Field label="Status">
                <NativeSelect value={exp.status} onChange={(e) => setExp({ ...exp, status: e.target.value as Expense["status"] })}>
                  <option>Committed</option>
                  <option>Paid</option>
                </NativeSelect>
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setAdding(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (!exp.description.trim() || exp.amount <= 0) return toast.error("Enter a description and amount");
                  upsertExpense(p.id, { ...exp, at: new Date().toISOString() });
                  setAdding(false);
                  setExp({ ...exp, description: "", amount: 0 });
                  toast.success("Expense recorded");
                }}
              >
                Save expense
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function Files({ p, kind }: { p: Project; kind: "documents" | "photos" }) {
  const updateProject = useApp((s) => s.updateProject);
  const addProjectPhoto = useApp((s) => s.addProjectPhoto);
  const items = kind === "documents" ? p.documents : p.photos;
  const upload = () => {
    if (kind === "photos") {
      const name = `Progress photo ${p.photos.length + 1} — ${fmtDate(new Date())}.jpg`;
      addProjectPhoto(p.id, name);
      toast.success("Photograph added (simulated upload)");
    } else {
      const names = ["Signed variation.pdf", "Engineer's certificate.pdf", "Municipal approval.pdf", "Supplier invoice.pdf", "Handover checklist.pdf"];
      const name = names[p.documents.length % names.length];
      updateProject(p.id, { documents: [...p.documents, att(uid("doc"), name, "document", new Date().toISOString(), p.documents.length)] }, `Document uploaded: ${name}`);
      toast.success("Document added (simulated upload)");
    }
  };
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{kind === "documents" ? "Documents" : "Progress photographs"}</CardTitle>
          <p className="text-xs text-muted">Uploads are simulated in this demonstration — no files leave your browser.</p>
        </div>
        <Button size="sm" variant="outline" onClick={upload}>
          {kind === "photos" ? <Camera /> : <Upload />} {kind === "photos" ? "Add photograph" : "Upload document"}
        </Button>
      </CardHeader>
      <CardContent>{items.length ? <AttachmentGrid items={items} /> : <p className="py-6 text-center text-sm text-muted">Nothing uploaded yet.</p>}</CardContent>
    </Card>
  );
}

function Comms({ p }: { p: Project }) {
  const all = useApp((s) => s.communications);
  const customer = useApp((s) => s.customers.find((c) => c.id === p.customerId));
  const simulateGenericReply = useApp((s) => s.simulateGenericReply);
  const msgs = useMemo(() => all.filter((m) => m.projectId === p.id || (m.customerId === p.customerId && !m.projectId && !m.enquiryId)).sort((a, b) => a.at.localeCompare(b.at)), [all, p]);
  const [key, setKey] = useState(0);
  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
      <Card>
        <CardHeader>
          <CardTitle>Conversation with {customer?.name}</CardTitle>
          <Button size="xs" variant="ghost" onClick={() => (simulateGenericReply(p.customerId, p.id), toast.success("Customer reply simulated"))}>
            Simulate customer reply
          </Button>
        </CardHeader>
        <CardContent className="max-h-[520px] space-y-3 overflow-y-auto scrollbar-thin">
          {msgs.length ? msgs.map((m) => <MessageBubble key={m.id} m={m} customerName={customer?.name} />) : <p className="py-6 text-center text-sm text-muted">No messages yet.</p>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Send an update</CardTitle>
        </CardHeader>
        <CardContent>
          <Composer key={key} customerId={p.customerId} projectId={p.id} autoKind="progress-update" onSent={() => setKey((k) => k + 1)} />
        </CardContent>
      </Card>
    </div>
  );
}

function ChangeOrders({ p }: { p: Project }) {
  const add = useApp((s) => s.addChangeOrder);
  const setStatus = useApp((s) => s.setChangeOrderStatus);
  const { approveQuotes, viewFinance } = usePermissions();
  const [open, setOpen] = useState(false);
  const [f, setF] = useState<Pick<ChangeOrder, "description" | "reason" | "amount" | "timelineDays">>({ description: "", reason: "Customer request", amount: 0, timelineDays: 0 });
  const canApprove = approveQuotes || viewFinance;
  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Change orders</CardTitle>
          <p className="text-xs text-muted">Approved change orders increase the contract value and extend the programme.</p>
        </div>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)} data-testid="add-change-order">
          <FilePlus2 /> New change order
        </Button>
      </CardHeader>
      {p.changeOrders.length ? (
        <Table>
          <THead>
            <TR>
              <TH className="pl-4">Reference</TH>
              <TH>Description</TH>
              <TH>Reason</TH>
              <TH className="text-right">Amount</TH>
              <TH className="text-right">Time</TH>
              <TH>Status</TH>
              <TH className="pr-4" />
            </TR>
          </THead>
          <TBody>
            {p.changeOrders.map((c) => (
              <TR key={c.id}>
                <TD className="pl-4 text-sm font-medium">{c.ref}</TD>
                <TD className="text-sm">{c.description}</TD>
                <TD className="text-xs text-muted">{c.reason}</TD>
                <TD className="tabular text-right text-sm">{rand(c.amount)}</TD>
                <TD className="tabular text-right text-xs">{c.timelineDays ? `+${c.timelineDays} days` : "—"}</TD>
                <TD>
                  <StatusBadge status={c.status} />
                </TD>
                <TD className="pr-4 text-right">
                  {c.status === "Pending" &&
                    (canApprove ? (
                      <div className="flex justify-end gap-1">
                        <Button size="xs" variant="ghost" onClick={() => (setStatus(p.id, c.id, "Rejected"), toast("Change order rejected"))}>
                          <X /> Reject
                        </Button>
                        <Button size="xs" variant="success" onClick={() => (setStatus(p.id, c.id, "Approved"), toast.success("Change order approved", { description: `Contract value +${rand(c.amount)}` }))} data-testid="approve-change-order">
                          <CircleCheck /> Approve
                        </Button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-muted">Awaiting approval</span>
                    ))}
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      ) : (
        <EmptyState title="No change orders" description="Raise a change order when the scope changes." />
      )}
      {open && (
        <Dialog open onOpenChange={setOpen}>
          <DialogContent size="sm">
            <DialogHeader title="New change order" />
            <DialogBody className="space-y-3">
              <Field label="Description">
                <Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. Add scullery cabinetry" />
              </Field>
              <Field label="Reason">
                <NativeSelect value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })}>
                  {["Customer request", "Unforeseen site condition", "Engineer's requirement", "Material substitution", "Design change"].map((r) => (
                    <option key={r}>{r}</option>
                  ))}
                </NativeSelect>
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Amount (R, excl. VAT)">
                  <Input type="number" value={f.amount} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} />
                </Field>
                <Field label="Timeline impact (days)">
                  <Input type="number" min={0} value={f.timelineDays} onChange={(e) => setF({ ...f, timelineDays: Number(e.target.value) })} />
                </Field>
              </div>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (!f.description.trim() || !f.amount) return toast.error("Enter a description and amount");
                  add(p.id, f);
                  setOpen(false);
                  setF({ description: "", reason: "Customer request", amount: 0, timelineDays: 0 });
                  toast.success("Change order raised — pending approval");
                }}
              >
                Raise change order
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}

function Snags({ p }: { p: Project }) {
  const addSnag = useApp((s) => s.addSnag);
  const setStatus = useApp((s) => s.setSnagStatus);
  const employees = useApp((s) => s.employees);
  const [open, setOpen] = useState(false);
  const [f, setF] = useState(() => ({ description: "", location: "", assigneeId: p.teamIds[0] ?? p.pmId, due: new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10), photo: false }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Snag list</CardTitle>
        <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
          <Plus /> Add snag
        </Button>
      </CardHeader>
      {p.snags.length ? (
        <div className="divide-y divide-border">
          {p.snags.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1">
                <p className="text-sm">{s.description}</p>
                <p className="text-[11px] text-muted">
                  {s.location} · due {fmtDate(s.due)} {s.photo && "· photo attached"}
                </p>
              </div>
              <EmployeeAvatar id={s.assigneeId} withName size="xs" />
              <StatusBadge status={s.status} />
              {s.status === "Open" && (
                <Button size="xs" variant="outline" onClick={() => (setStatus(p.id, s.id, "Resolved"), toast.success("Snag resolved"))}>
                  Resolve
                </Button>
              )}
              {s.status === "Resolved" && (
                <Button size="xs" variant="success" onClick={() => (setStatus(p.id, s.id, "Approved"), toast.success("Snag approved"))}>
                  Approve
                </Button>
              )}
            </div>
          ))}
        </div>
      ) : (
        <EmptyState title="No snags recorded" description="Add snags during inspection and track them to sign-off." />
      )}
      {open && (
        <Dialog open onOpenChange={setOpen}>
          <DialogContent size="sm">
            <DialogHeader title="Add snag" />
            <DialogBody className="space-y-3">
              <Field label="Description">
                <Input value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} placeholder="e.g. Touch up paint behind door" />
              </Field>
              <Field label="Location">
                <Input value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} placeholder="e.g. Kitchen" />
              </Field>
              <div className="grid grid-cols-2 gap-3">
                <Field label="Assign to">
                  <NativeSelect value={f.assigneeId} onChange={(e) => setF({ ...f, assigneeId: e.target.value })}>
                    {employees
                      .filter((e) => e.appRole === "team" || e.appRole === "pm")
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.name}
                        </option>
                      ))}
                  </NativeSelect>
                </Field>
                <Field label="Due">
                  <Input type="date" value={f.due} onChange={(e) => setF({ ...f, due: e.target.value })} />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Checkbox checked={f.photo} onCheckedChange={(v) => setF({ ...f, photo: Boolean(v) })} /> Photograph attached (simulated)
              </label>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  if (!f.description.trim()) return toast.error("Enter a description");
                  addSnag(p.id, { ...f, location: f.location || "General", due: new Date(f.due).toISOString() });
                  setOpen(false);
                  setF({ ...f, description: "", location: "" });
                  toast.success("Snag added");
                }}
              >
                Add snag
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </Card>
  );
}

function ProjectActivity({ p }: { p: Project }) {
  const activities = useApp((s) => s.activities);
  const setUI = useUI((s) => s.set);
  const items = useMemo(() => activities.filter((a) => a.refs.some((r) => r.id === p.id || (p.enquiryId && r.id === p.enquiryId))), [activities, p]);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Activity history</CardTitle>
        <Button size="sm" variant="outline" onClick={() => setUI({ newAppointment: { open: true, draft: { type: "Project inspection", projectId: p.id, customerId: p.customerId, location: p.location, employeeIds: [p.pmId], title: `Inspection — ${p.name}` } } })}>
          <CalendarPlus /> Schedule inspection
        </Button>
      </CardHeader>
      <CardContent>
        <ActivityTimeline items={items} />
      </CardContent>
    </Card>
  );
}
