"use client";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { DndContext, PointerSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { CheckCircle2, Columns3, List, ListTodo, Plus, TimerOff } from "lucide-react";
import { toast } from "sonner";
import type { Task, TaskStatus } from "@/lib/types";
import { useApp } from "@/lib/store";
import { useNow } from "@/lib/hooks";
import { useUI } from "@/lib/store/ui";
import { TaskForm } from "@/components/dialogs/quick-create";
import { Button, Card, Checkbox, NativeSelect, Progress, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/overlays";
import { EmployeeAvatar, EmptyState, Kpi, PageHeader, PriorityBadge, SearchInput, StatusBadge } from "@/components/shared";
import { cn, fmtDate } from "@/lib/utils";

type Scope = "all" | "mine" | "overdue" | "upcoming" | "completed";
const STATUSES: TaskStatus[] = ["To do", "In progress", "Blocked", "Done"];

export default function TasksPage() {
  return (
    <Suspense>
      <Tasks />
    </Suspense>
  );
}

function Tasks() {
  const params = useSearchParams();
  const tasks = useApp((s) => s.tasks);
  const projects = useApp((s) => s.projects);
  const employees = useApp((s) => s.employees);
  const role = useApp((s) => s.session.role);
  const userId = useApp((s) => s.session.userId);
  const setStatus = useApp((s) => s.setTaskStatus);
  const setUI = useUI((s) => s.set);
  const [layout, setLayout] = useState<"list" | "board">("list");
  const [scope, setScope] = useState<Scope>((params.get("view") as Scope) ?? (role === "team" ? "mine" : "all"));
  const [assignee, setAssignee] = useState("");
  const [project, setProject] = useState("");
  const [priority, setPriority] = useState("");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Task | null>(null);
  const now = useNow().getTime();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const isOverdue = (t: Task) => t.status !== "Done" && new Date(t.dueDate).getTime() < now;
  const rows = useMemo(
    () =>
      tasks
        .filter((t) =>
          scope === "mine" ? t.assigneeId === userId && t.status !== "Done" : scope === "overdue" ? isOverdue(t) : scope === "upcoming" ? t.status !== "Done" && new Date(t.dueDate).getTime() >= now && new Date(t.dueDate).getTime() < now + 7 * 864e5 : scope === "completed" ? t.status === "Done" : true,
        )
        .filter((t) => (!assignee || t.assigneeId === assignee) && (!project || t.projectId === project) && (!priority || t.priority === priority))
        .filter((t) => !q || `${t.title} ${t.description}`.toLowerCase().includes(q.toLowerCase()))
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tasks, scope, assignee, project, priority, q, userId],
  );
  const mine = tasks.filter((t) => t.assigneeId === userId && t.status !== "Done");
  const overdue = tasks.filter(isOverdue);
  const done7 = tasks.filter((t) => t.completedAt && now - new Date(t.completedAt).getTime() < 7 * 864e5);

  const onDragEnd = (e: DragEndEvent) => {
    const to = e.over?.id as TaskStatus | undefined;
    const t = tasks.find((x) => x.id === e.active.id);
    if (!t || !to || t.status === to) return;
    const from = t.status;
    setStatus(t.id, to);
    toast.success(`Moved to ${to}`, { action: { label: "Undo", onClick: () => setStatus(t.id, from) } });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Tasks"
        description="Work across projects and enquiries, with owners, due dates and checklists."
        actions={
          <Button variant="accent" size="sm" onClick={() => setUI({ newTask: { open: true } })}>
            <Plus /> New task
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Open tasks" value={tasks.filter((t) => t.status !== "Done").length} icon={ListTodo} />
        <Kpi label="Assigned to me" value={mine.length} />
        <Kpi label="Overdue" value={overdue.length} icon={TimerOff} tone={overdue.length ? "bad" : undefined} />
        <Kpi label="Completed (7 days)" value={done7.length} icon={CheckCircle2} tone="good" />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { value: "all", label: "All" },
              { value: "mine", label: `My tasks (${mine.length})` },
              { value: "overdue", label: `Overdue (${overdue.length})` },
              { value: "upcoming", label: "Next 7 days" },
              { value: "completed", label: "Completed" },
            ]}
          />
          <NativeSelect value={assignee} onChange={(e) => setAssignee(e.target.value)} className="h-8 w-40 text-xs" aria-label="Assignee">
            <option value="">All assignees</option>
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={project} onChange={(e) => setProject(e.target.value)} className="h-8 w-48 text-xs" aria-label="Project">
            <option value="">All projects</option>
            {projects
              .filter((p) => p.status !== "Completed")
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.ref} · {p.name}
                </option>
              ))}
          </NativeSelect>
          <NativeSelect value={priority} onChange={(e) => setPriority(e.target.value)} className="h-8 w-32 text-xs" aria-label="Priority">
            <option value="">Any priority</option>
            {["Urgent", "High", "Medium", "Low"].map((p) => (
              <option key={p}>{p}</option>
            ))}
          </NativeSelect>
          <div className="ml-auto flex items-center gap-2">
            <SearchInput value={q} onChange={setQ} placeholder="Search tasks…" className="w-48" />
            <Segmented
              value={layout}
              onChange={setLayout}
              options={[
                { value: "list", label: <List className="size-3.5" aria-label="List" /> },
                { value: "board", label: <Columns3 className="size-3.5" aria-label="Board" /> },
              ]}
            />
          </div>
        </div>
        {!rows.length ? (
          <EmptyState icon={ListTodo} title="No tasks here" description="Nothing matches these filters." />
        ) : layout === "list" ? (
          <Table>
            <THead>
              <TR>
                <TH className="w-10 pl-4" />
                <TH>Task</TH>
                <TH>Linked to</TH>
                <TH>Assignee</TH>
                <TH>Priority</TH>
                <TH>Due</TH>
                <TH className="pr-4">Status</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((t) => {
                const p = projects.find((x) => x.id === t.projectId);
                const done = t.checklist.filter((c) => c.done).length;
                return (
                  <TR key={t.id} className="hover:bg-slate-50" data-testid="task-row">
                    <TD className="pl-4">
                      <Checkbox checked={t.status === "Done"} onCheckedChange={(v) => (setStatus(t.id, v ? "Done" : "To do"), v && toast.success("Task completed"))} aria-label="Complete task" />
                    </TD>
                    <TD className="cursor-pointer" onClick={() => setEditing(t)}>
                      <p className={cn("text-sm font-medium", t.status === "Done" && "text-muted line-through")}>{t.title}</p>
                      {t.checklist.length > 0 && (
                        <div className="mt-1 flex items-center gap-2">
                          <Progress value={(done / t.checklist.length) * 100} className="h-1 w-20" />
                          <span className="text-[10px] text-muted">
                            {done}/{t.checklist.length}
                          </span>
                        </div>
                      )}
                    </TD>
                    <TD className="text-xs">
                      {p ? (
                        <Link href={`/projects/${p.id}?tab=tasks`} className="text-accent-brand hover:underline">
                          {p.ref}
                        </Link>
                      ) : t.enquiryId ? (
                        <Link href={`/enquiries/${t.enquiryId}`} className="text-accent-brand hover:underline">
                          Enquiry
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TD>
                    <TD>
                      <EmployeeAvatar id={t.assigneeId} withName size="xs" />
                    </TD>
                    <TD>
                      <PriorityBadge priority={t.priority} />
                    </TD>
                    <TD className={cn("whitespace-nowrap text-xs", isOverdue(t) ? "font-medium text-red-600" : "text-muted")}>{fmtDate(t.dueDate)}</TD>
                    <TD className="pr-4">
                      <NativeSelect value={t.status} onChange={(e) => setStatus(t.id, e.target.value as TaskStatus)} className="h-7 w-32 text-xs" aria-label="Status">
                        {STATUSES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </NativeSelect>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        ) : (
          <DndContext sensors={sensors} onDragEnd={onDragEnd}>
            <div className="grid gap-3 p-3 md:grid-cols-2 xl:grid-cols-4">
              {STATUSES.map((s) => (
                <TaskColumn key={s} status={s} items={rows.filter((t) => t.status === s)} isOverdue={isOverdue} onOpen={setEditing} />
              ))}
            </div>
          </DndContext>
        )}
      </Card>
      {editing && <TaskForm existing={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function TaskColumn({ status, items, isOverdue, onOpen }: { status: TaskStatus; items: Task[]; isOverdue: (t: Task) => boolean; onOpen: (t: Task) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div ref={setNodeRef} className={cn("rounded-lg border border-border bg-slate-50/70", isOver && "border-accent-brand bg-blue-50/60")}>
      <div className="flex items-center justify-between border-b border-border px-3 py-2">
        <StatusBadge status={status} />
        <span className="tabular text-xs text-muted">{items.length}</span>
      </div>
      <div className="flex max-h-[600px] min-h-[120px] flex-col gap-2 overflow-y-auto p-2 scrollbar-thin">
        {items.map((t) => (
          <TaskCard key={t.id} t={t} overdue={isOverdue(t)} onOpen={onOpen} />
        ))}
      </div>
    </div>
  );
}

function TaskCard({ t, overdue, onOpen }: { t: Task; overdue: boolean; onOpen: (t: Task) => void }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: t.id });
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      onClick={() => onOpen(t)}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : undefined}
      className={cn("cursor-grab touch-none rounded-md border border-border bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.05)]", isDragging && "z-20 shadow-lg", overdue && "border-l-2 border-l-red-500")}
    >
      <p className="text-[13px] font-medium text-slate-900">{t.title}</p>
      <div className="mt-2 flex items-center justify-between">
        <EmployeeAvatar id={t.assigneeId} size="xs" />
        <div className="flex items-center gap-1.5">
          <PriorityBadge priority={t.priority} />
          <span className={cn("text-[11px]", overdue ? "font-medium text-red-600" : "text-muted")}>{fmtDate(t.dueDate)}</span>
        </div>
      </div>
    </div>
  );
}
