"use client";
import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Building, Pencil, Plus, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import type { AppRole, Department, Employee, ServiceType } from "@/lib/types";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { workloadOf } from "@/lib/engines/allocation";
import { ROLE_LABEL } from "@/lib/data/settings";
import { SERVICES, SUBURBS } from "@/lib/data/reference";
import { Button, Card, CardContent, CardHeader, CardTitle, Field, Input, NativeSelect, Progress, Table, TBody, TD, TH, THead, TR, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Avatar, Badge, EmptyState, Kpi, PageHeader, SearchInput, StatusBadge } from "@/components/shared";
import { cn } from "@/lib/utils";

const AREAS = Array.from(new Set(SUBURBS.map((s) => s.area)));

export default function TeamPage() {
  return (
    <Suspense>
      <Team />
    </Suspense>
  );
}

function Team() {
  const params = useSearchParams();
  const employees = useApp((s) => s.employees);
  const departments = useApp((s) => s.departments);
  const enquiries = useApp((s) => s.enquiries);
  const projects = useApp((s) => s.projects);
  const appointments = useApp((s) => s.appointments);
  const tasks = useApp((s) => s.tasks);
  const upsertEmployee = useApp((s) => s.upsertEmployee);
  const { admin } = usePermissions();
  const [q, setQ] = useState("");
  const [dep, setDep] = useState("");
  const [editing, setEditing] = useState<Employee | "new" | null>(null);
  const [editingDep, setEditingDep] = useState<Department | "new" | null>(null);
  const highlight = params.get("employee");

  const rows = useMemo(
    () =>
      employees
        .map((e) => ({ e, w: workloadOf({ enquiries, projects, appointments, tasks }, e), d: departments.find((d) => d.id === e.departmentId) }))
        .filter((r) => (!dep || r.e.departmentId === dep) && (!q || `${r.e.name} ${r.e.title} ${r.e.skills.join(" ")}`.toLowerCase().includes(q.toLowerCase())))
        .sort((a, b) => (a.e.id === highlight ? -1 : b.e.id === highlight ? 1 : b.w.pct - a.w.pct)),
    [employees, enquiries, projects, appointments, tasks, departments, dep, q, highlight],
  );
  const pms = rows.filter((r) => r.e.appRole === "pm");
  const over = rows.filter((r) => r.w.pct > 100);
  const available = employees.filter((e) => e.availability === "Available").length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Teams and Staff"
        description="Departments, skills, service areas, availability and live workload."
        actions={
          admin && (
            <>
              <Button variant="outline" size="sm" onClick={() => setEditingDep("new")}>
                <Building /> New department
              </Button>
              <Button variant="accent" size="sm" onClick={() => setEditing("new")}>
                <UserPlus /> Add staff member
              </Button>
            </>
          )
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Staff" value={employees.length} icon={Users} />
        <Kpi label="Departments" value={departments.length} icon={Building} />
        <Kpi label="Available today" value={available} tone="good" />
        <Kpi label="Over capacity" value={over.length} tone={over.length ? "bad" : undefined} sub={over.map((r) => r.e.name.split(" ")[0]).join(", ") || "Nobody"} />
      </div>
      <Tabs defaultValue="workload">
        <TabsList>
          <TabsTrigger value="workload">Workload</TabsTrigger>
          <TabsTrigger value="staff">Staff directory</TabsTrigger>
          <TabsTrigger value="departments">Departments</TabsTrigger>
        </TabsList>
        <TabsContent value="workload">
          <div className="grid gap-4 xl:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>Project manager workload</CardTitle>
                <span className="text-xs text-muted">Active enquiries + 2× active projects vs. capacity</span>
              </CardHeader>
              <CardContent className="space-y-3">
                {pms.map(({ e, w, d }) => (
                  <WorkloadRow key={e.id} e={e} pct={w.pct} sub={`${w.enquiries} enquiries · ${w.projects} projects · ${w.visits} visits this week`} dep={d?.name} highlight={e.id === highlight} />
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Site team workload</CardTitle>
                <span className="text-xs text-muted">Open tasks and project assignments</span>
              </CardHeader>
              <CardContent className="space-y-3">
                {rows
                  .filter((r) => r.e.appRole === "team")
                  .map(({ e, w, d }) => (
                    <WorkloadRow key={e.id} e={e} pct={w.pct} sub={`${w.tasks} open tasks · ${w.projects} projects`} dep={d?.name} highlight={e.id === highlight} />
                  ))}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
        <TabsContent value="staff">
          <Card>
            <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
              <NativeSelect value={dep} onChange={(e) => setDep(e.target.value)} className="h-8 w-52 text-xs" aria-label="Department">
                <option value="">All departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </NativeSelect>
              <SearchInput value={q} onChange={setQ} placeholder="Search name, title or skill…" className="ml-auto w-64" />
            </div>
            <Table>
              <THead>
                <TR>
                  <TH className="pl-4">Name</TH>
                  <TH>Department</TH>
                  <TH>Skills</TH>
                  <TH>Areas</TH>
                  <TH>Availability</TH>
                  <TH>Workload</TH>
                  <TH className="pr-4" />
                </TR>
              </THead>
              <TBody>
                {rows.map(({ e, w, d }) => (
                  <TR key={e.id} className={cn(e.id === highlight && "bg-blue-50/50")}>
                    <TD className="pl-4">
                      <div className="flex items-center gap-2.5">
                        <Avatar name={e.name} color={e.avatarColor} />
                        <div>
                          <p className="text-sm font-medium">{e.name}</p>
                          <p className="text-[11px] text-muted">
                            {e.title} · {ROLE_LABEL[e.appRole]}
                          </p>
                        </div>
                      </div>
                    </TD>
                    <TD className="text-xs">{d?.name}</TD>
                    <TD className="max-w-[220px]">
                      <div className="flex flex-wrap gap-1">
                        {e.skills.slice(0, 3).map((s) => (
                          <Badge key={s}>{s}</Badge>
                        ))}
                      </div>
                    </TD>
                    <TD className="max-w-[160px] truncate text-xs text-slate-600">{e.areas.join(", ")}</TD>
                    <TD>
                      {admin ? (
                        <NativeSelect
                          value={e.availability}
                          onChange={(ev) => (upsertEmployee({ ...e, availability: ev.target.value as Employee["availability"] }), toast.success(`${e.name}: ${ev.target.value}`))}
                          className="h-7 w-32 text-xs"
                          aria-label="Availability"
                        >
                          {["Available", "Limited", "Unavailable", "On leave"].map((a) => (
                            <option key={a}>{a}</option>
                          ))}
                        </NativeSelect>
                      ) : (
                        <StatusBadge status={e.availability} />
                      )}
                    </TD>
                    <TD className="w-36">
                      <div className="flex items-center gap-2">
                        <Progress value={Math.min(100, w.pct)} indicatorClassName={barColor(w.pct)} className="flex-1" />
                        <span className="tabular text-xs">{w.pct}%</span>
                      </div>
                    </TD>
                    <TD className="pr-4 text-right">
                      {admin && (
                        <Button size="icon-sm" variant="ghost" onClick={() => setEditing(e)} aria-label="Edit staff member">
                          <Pencil />
                        </Button>
                      )}
                    </TD>
                  </TR>
                ))}
              </TBody>
            </Table>
          </Card>
        </TabsContent>
        <TabsContent value="departments">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {departments.map((d) => {
              const staff = employees.filter((e) => e.departmentId === d.id);
              const active = projects.filter((p) => p.departmentId === d.id && p.status !== "Completed").length;
              const open = enquiries.filter((e) => e.departmentId === d.id && !e.archived && !["Won", "Lost"].includes(e.stage)).length;
              return (
                <Card key={d.id}>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <span className="size-2.5 rounded-full" style={{ background: d.color }} />
                      {d.name}
                    </CardTitle>
                    {admin && (
                      <Button size="icon-sm" variant="ghost" onClick={() => setEditingDep(d)} aria-label="Edit department">
                        <Pencil />
                      </Button>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <p className="text-xs text-slate-600">{d.description}</p>
                    <div className="flex flex-wrap gap-1">
                      {d.services.map((s) => (
                        <Badge key={s} tone="navy">
                          {s}
                        </Badge>
                      ))}
                    </div>
                    <div className="grid grid-cols-3 gap-2 border-t border-border pt-3 text-center">
                      <Stat label="Staff" value={staff.length} />
                      <Stat label="Open enquiries" value={open} />
                      <Stat label="Active projects" value={active} />
                    </div>
                    <div className="flex -space-x-1.5">
                      {staff.map((e) => (
                        <Avatar key={e.id} name={e.name} color={e.avatarColor} size="xs" className="ring-2 ring-white" />
                      ))}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </TabsContent>
      </Tabs>
      {editing && <EmployeeDialog employee={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {editingDep && <DepartmentDialog dep={editingDep === "new" ? undefined : editingDep} onClose={() => setEditingDep(null)} />}
      {!rows.length && <EmptyState title="No staff match" />}
    </div>
  );
}

const barColor = (pct: number) => (pct > 100 ? "bg-red-500" : pct > 80 ? "bg-amber-500" : "bg-emerald-500");

function WorkloadRow({ e, pct, sub, dep, highlight }: { e: Employee; pct: number; sub: string; dep?: string; highlight?: boolean }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-md p-1", highlight && "bg-blue-50 ring-1 ring-blue-200")}>
      <Avatar name={e.name} color={e.avatarColor} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-medium">
            {e.name} <span className="text-[11px] font-normal text-muted">· {dep}</span>
          </p>
          <div className="flex items-center gap-2">
            {e.availability !== "Available" && <StatusBadge status={e.availability} />}
            <span className={cn("tabular text-xs font-semibold", pct > 100 ? "text-red-600" : pct > 80 ? "text-amber-700" : "text-slate-700")}>{pct}%</span>
          </div>
        </div>
        <Progress value={Math.min(100, pct)} indicatorClassName={barColor(pct)} className="mt-1" />
        <p className="mt-0.5 text-[11px] text-muted">{sub}</p>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <p className="tabular text-lg font-semibold">{value}</p>
      <p className="text-[10px] text-muted">{label}</p>
    </div>
  );
}

function EmployeeDialog({ employee, onClose }: { employee?: Employee; onClose: () => void }) {
  const departments = useApp((s) => s.departments);
  const upsertEmployee = useApp((s) => s.upsertEmployee);
  const [f, setF] = useState({
    name: employee?.name ?? "",
    title: employee?.title ?? "Project Manager",
    appRole: employee?.appRole ?? ("pm" as AppRole),
    departmentId: employee?.departmentId ?? departments[0]?.id ?? "",
    email: employee?.email ?? "",
    phone: employee?.phone ?? "+27 82 555 0",
    skills: employee?.skills.join(", ") ?? "",
    areas: employee?.areas ?? ([] as string[]),
    capacity: employee?.capacity ?? 10,
    availability: employee?.availability ?? ("Available" as Employee["availability"]),
  });
  const save = () => {
    if (!f.name.trim()) return toast.error("Name is required");
    upsertEmployee({
      ...employee,
      ...f,
      email: f.email || `${f.name.toLowerCase().replace(/[^a-z]+/g, ".")}@yankeesprojects.example`,
      skills: f.skills.split(",").map((s) => s.trim()).filter(Boolean),
      avatarColor: employee?.avatarColor ?? "#2c6cb0",
    });
    toast.success(employee ? "Staff member updated" : "Staff member added");
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader title={employee ? `Edit ${employee.name}` : "Add staff member"} />
        <DialogBody className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Job title">
            <Input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          </Field>
          <Field label="Department">
            <NativeSelect value={f.departmentId} onChange={(e) => setF({ ...f, departmentId: e.target.value })}>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="System role">
            <NativeSelect value={f.appRole} onChange={(e) => setF({ ...f, appRole: e.target.value as AppRole })}>
              {(Object.keys(ROLE_LABEL) as AppRole[]).map((r) => (
                <option key={r} value={r}>
                  {ROLE_LABEL[r]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Email">
            <Input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@yankeesprojects.example" />
          </Field>
          <Field label="Phone">
            <Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
          <Field label="Skills (comma separated)" className="sm:col-span-2">
            <Textarea rows={2} value={f.skills} onChange={(e) => setF({ ...f, skills: e.target.value })} />
          </Field>
          <Field label="Service areas" className="sm:col-span-2">
            <div className="flex flex-wrap gap-2">
              {AREAS.map((a) => (
                <label key={a} className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs">
                  <input type="checkbox" checked={f.areas.includes(a)} onChange={(e) => setF({ ...f, areas: e.target.checked ? [...f.areas, a] : f.areas.filter((x) => x !== a) })} className="accent-[var(--accent-brand)]" />
                  {a}
                </label>
              ))}
            </div>
          </Field>
          <Field label="Capacity (concurrent assignments)">
            <Input type="number" min={1} max={40} value={f.capacity} onChange={(e) => setF({ ...f, capacity: Number(e.target.value) })} />
          </Field>
          <Field label="Availability">
            <NativeSelect value={f.availability} onChange={(e) => setF({ ...f, availability: e.target.value as Employee["availability"] })}>
              {["Available", "Limited", "Unavailable", "On leave"].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </NativeSelect>
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DepartmentDialog({ dep, onClose }: { dep?: Department; onClose: () => void }) {
  const upsertDepartment = useApp((s) => s.upsertDepartment);
  const employees = useApp((s) => s.employees);
  const [f, setF] = useState({ name: dep?.name ?? "", description: dep?.description ?? "", services: dep?.services ?? ([] as ServiceType[]), headId: dep?.headId ?? "", color: dep?.color ?? "#2c6cb0" });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader title={dep ? `Edit ${dep.name}` : "New department"} />
        <DialogBody className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-[1fr_120px]">
            <Field label="Name">
              <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label="Colour">
              <Input type="color" value={f.color} onChange={(e) => setF({ ...f, color: e.target.value })} className="h-9 p-1" />
            </Field>
          </div>
          <Field label="Description">
            <Textarea rows={2} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />
          </Field>
          <Field label="Head of department">
            <NativeSelect value={f.headId} onChange={(e) => setF({ ...f, headId: e.target.value })}>
              <option value="">None</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Services handled">
            <div className="flex flex-wrap gap-2">
              {SERVICES.map((s) => (
                <label key={s} className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-xs">
                  <input type="checkbox" checked={f.services.includes(s)} onChange={(e) => setF({ ...f, services: e.target.checked ? [...f.services, s] : f.services.filter((x) => x !== s) })} className="accent-[var(--accent-brand)]" />
                  {s}
                </label>
              ))}
            </div>
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!f.name.trim()) return toast.error("Name is required");
              upsertDepartment({ ...dep, ...f, headId: f.headId || undefined });
              toast.success(dep ? "Department updated" : "Department created");
              onClose();
            }}
          >
            <Plus /> Save department
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
