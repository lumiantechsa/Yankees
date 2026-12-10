"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { DndContext, DragOverlay, PointerSensor, KeyboardSensor, useDraggable, useDroppable, useSensor, useSensors, type DragEndEvent, type DragStartEvent } from "@dnd-kit/core";
import { AlertTriangle, Clock3, Columns3, Download, FolderKanban, List, MapPin } from "lucide-react";
import { toast } from "sonner";
import { PIPELINE_STAGES, type Enquiry, type PipelineStage } from "@/lib/types";
import { useApp } from "@/lib/store";
import { useNow } from "@/lib/hooks";
import { isOverdue } from "@/lib/engines/metrics";
import { SERVICES } from "@/lib/data/reference";
import { Button, Card, CardContent, CardHeader, CardTitle, NativeSelect, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, Segmented } from "@/components/ui/overlays";
import { ActivityTimeline, EmployeeAvatar, Kpi, PageHeader, PriorityBadge, ScorePill, SearchInput } from "@/components/shared";
import { LostDialog } from "@/components/enquiry/edit-dialog";
import { cn, downloadCsv, fmtDate, fmtRelative, pct, randCompact } from "@/lib/utils";

const STAGE_COLOR: Record<PipelineStage, string> = {
  "New enquiry": "#2c6cb0",
  "Awaiting information": "#d97706",
  "Under review": "#ea580c",
  Qualified: "#059669",
  "Assigned to project manager": "#0284c7",
  "Site visit scheduled": "#7c3aed",
  "Site assessment completed": "#6d28d9",
  "Quotation preparation": "#14284b",
  "Quotation sent": "#1d4e85",
  Negotiation: "#b45309",
  Won: "#047857",
  Lost: "#64748b",
};

export default function PipelinePage() {
  const router = useRouter();
  const enquiries = useApp((s) => s.enquiries);
  const customers = useApp((s) => s.customers);
  const employees = useApp((s) => s.employees);
  const departments = useApp((s) => s.departments);
  const activities = useApp((s) => s.activities);
  const role = useApp((s) => s.session.role);
  const userId = useApp((s) => s.session.userId);
  const moveStage = useApp((s) => s.moveStage);
  const createProjectFromEnquiry = useApp((s) => s.createProjectFromEnquiry);
  const [view, setView] = useState<"board" | "list">("board");
  const [q, setQ] = useState("");
  const [pm, setPm] = useState(role === "pm" ? userId : "");
  const [dep, setDep] = useState("");
  const [service, setService] = useState("");
  const [showClosed, setShowClosed] = useState(true);
  const [dragging, setDragging] = useState<string | null>(null);
  const [wonFor, setWonFor] = useState<Enquiry | null>(null);
  const [lostFor, setLostFor] = useState<Enquiry | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }), useSensor(KeyboardSensor));

  const custName = useMemo(() => new Map(customers.map((c) => [c.id, c.name])), [customers]);
  const nowMs = useNow().getTime();
  const recentCutoff = nowMs - 120 * 864e5;
  const items = useMemo(
    () =>
      enquiries
        .filter((e) => !e.archived)
        .filter((e) => !["Won", "Lost"].includes(e.stage) || new Date(e.lastActivityAt).getTime() > recentCutoff)
        .filter((e) => (!pm || e.assignedPmId === pm) && (!dep || e.departmentId === dep) && (!service || e.service === service))
        .filter((e) => !q || `${e.ref} ${custName.get(e.customerId)} ${e.service} ${e.suburb ?? ""}`.toLowerCase().includes(q.toLowerCase())),
    [enquiries, pm, dep, service, q, custName, recentCutoff],
  );
  const stages = showClosed ? PIPELINE_STAGES : PIPELINE_STAGES.filter((s) => s !== "Won" && s !== "Lost");
  const byStage = useMemo(() => {
    const m = new Map<PipelineStage, Enquiry[]>();
    for (const s of PIPELINE_STAGES) m.set(s, []);
    for (const e of items) m.get(e.stage)!.push(e);
    for (const l of m.values()) l.sort((a, b) => b.estimatedValue - a.estimatedValue);
    return m;
  }, [items]);

  const open = items.filter((e) => !["Won", "Lost"].includes(e.stage));
  const won = items.filter((e) => e.stage === "Won");
  const lost = items.filter((e) => e.stage === "Lost");
  const overdue = open.filter((e) => isOverdue(e));
  const weighted = open.reduce((a, e) => a + e.estimatedValue * ((PIPELINE_STAGES.indexOf(e.stage) + 1) / 11), 0);
  const stageHistory = useMemo(() => activities.filter((a) => a.text.startsWith("Pipeline stage changed") || (a.text.includes("Quotation") && a.kind === "status")).slice(0, 12), [activities]);

  const reached = (stage: PipelineStage) => {
    const idx = PIPELINE_STAGES.indexOf(stage);
    return items.filter((e) => (e.stage === "Lost" ? idx === 0 : PIPELINE_STAGES.indexOf(e.stage) >= idx)).length;
  };
  const funnel = (["New enquiry", "Qualified", "Site visit scheduled", "Quotation sent", "Won"] as PipelineStage[]).map((s) => ({ s, n: reached(s) }));

  const onDragStart = (ev: DragStartEvent) => setDragging(String(ev.active.id));
  const onDragEnd = (ev: DragEndEvent) => {
    setDragging(null);
    const id = String(ev.active.id);
    const to = ev.over?.id as PipelineStage | undefined;
    const e = enquiries.find((x) => x.id === id);
    if (!e || !to || e.stage === to) return;
    if (to === "Lost") return setLostFor(e);
    const from = e.stage;
    moveStage(id, to);
    if (to === "Won") {
      setWonFor(e);
      return;
    }
    toast.success(`${e.ref} moved to ${to}`, { action: { label: "Undo", onClick: () => moveStage(id, from) } });
  };

  const active = dragging ? enquiries.find((e) => e.id === dragging) : undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Lead Pipeline"
        description="Drag opportunities between stages. Every move is recorded in the activity history."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv("pipeline.csv", [
                ["Reference", "Customer", "Service", "Stage", "Status", "Score", "Value", "Project manager", "Next action", "Due"],
                ...items.map((e) => [e.ref, custName.get(e.customerId), e.service, e.stage, e.status, e.score ?? "", e.estimatedValue, employees.find((x) => x.id === e.assignedPmId)?.name ?? "", e.nextAction, e.nextActionDue ? fmtDate(e.nextActionDue) : ""]),
              ])
            }
          >
            <Download /> Export
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Open opportunities" value={open.length} sub={randCompact(open.reduce((a, e) => a + e.estimatedValue, 0)) + " total value"} />
        <Kpi label="Weighted pipeline" value={randCompact(weighted)} sub="by stage probability" />
        <Kpi label="Won (recent)" value={won.length} sub={randCompact(won.reduce((a, e) => a + e.estimatedValue, 0))} tone="good" />
        <Kpi label="Win rate" value={`${pct(won.length, won.length + lost.length)}%`} sub={`${lost.length} lost`} />
        <Kpi label="Overdue follow-ups" value={overdue.length} tone={overdue.length ? "bad" : undefined} href="/enquiries?view=overdue" />
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "board", label: <span className="flex items-center gap-1.5"><Columns3 className="size-3.5" /> Board</span> },
              { value: "list", label: <span className="flex items-center gap-1.5"><List className="size-3.5" /> List</span> },
            ]}
          />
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
          <NativeSelect value={service} onChange={(e) => setService(e.target.value)} className="h-8 w-48 text-xs" aria-label="Service">
            <option value="">All services</option>
            {SERVICES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
          <label className="flex items-center gap-1.5 text-xs text-slate-600">
            <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} className="accent-[var(--accent-brand)]" /> Show won / lost
          </label>
          <SearchInput value={q} onChange={setQ} placeholder="Search pipeline…" className="ml-auto w-56" />
        </div>

        {view === "board" ? (
          <DndContext sensors={sensors} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
            <div className="flex gap-3 overflow-x-auto p-3 scrollbar-thin" data-testid="kanban">
              {stages.map((s) => (
                <Column key={s} stage={s} items={byStage.get(s)!} custName={custName} />
              ))}
            </div>
            <DragOverlay dropAnimation={null}>{active ? <LeadCard e={active} name={custName.get(active.customerId)} overlay /> : null}</DragOverlay>
          </DndContext>
        ) : (
          <Table>
            <THead>
              <TR>
                <TH className="pl-4">Enquiry</TH>
                <TH>Service</TH>
                <TH>Score</TH>
                <TH>Stage</TH>
                <TH>Manager</TH>
                <TH>Next action</TH>
                <TH className="pr-4 text-right">Value</TH>
              </TR>
            </THead>
            <TBody>
              {items
                .slice()
                .sort((a, b) => PIPELINE_STAGES.indexOf(a.stage) - PIPELINE_STAGES.indexOf(b.stage))
                .map((e) => (
                  <TR key={e.id} className="hover:bg-slate-50">
                    <TD className="cursor-pointer pl-4" onClick={() => router.push(`/enquiries/${e.id}`)}>
                      <p className="text-sm font-medium">{custName.get(e.customerId)}</p>
                      <p className="text-[11px] text-muted">{e.ref}</p>
                    </TD>
                    <TD className="text-xs">{e.service}</TD>
                    <TD>
                      <ScorePill score={e.score} />
                    </TD>
                    <TD>
                      <NativeSelect
                        value={e.stage}
                        onChange={(ev) => {
                          const to = ev.target.value as PipelineStage;
                          if (to === "Lost") return setLostFor(e);
                          moveStage(e.id, to);
                          if (to === "Won") setWonFor(e);
                          else toast.success(`${e.ref} moved to ${to}`);
                        }}
                        className="h-7 w-52 text-xs"
                        aria-label="Stage"
                      >
                        {PIPELINE_STAGES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </NativeSelect>
                    </TD>
                    <TD>
                      <EmployeeAvatar id={e.assignedPmId} withName size="xs" />
                    </TD>
                    <TD className={cn("text-xs", isOverdue(e) ? "font-medium text-red-600" : "text-slate-600")}>
                      {e.nextAction}
                      {e.nextActionDue && <span className="block text-[11px] text-muted">{fmtDate(e.nextActionDue)}</span>}
                    </TD>
                    <TD className="tabular pr-4 text-right text-sm">{randCompact(e.estimatedValue)}</TD>
                  </TR>
                ))}
            </TBody>
          </Table>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Stage conversion</CardTitle>
            <span className="text-xs text-muted">Opportunities in view that reached each stage</span>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {funnel.map((f, i) => (
              <div key={f.s} className="flex items-center gap-3 text-xs">
                <span className="w-36 shrink-0 text-slate-600">{f.s}</span>
                <div className="h-5 flex-1 rounded bg-slate-100">
                  <div className="flex h-5 items-center rounded px-2 text-[11px] font-medium text-white" style={{ width: `${Math.max(6, pct(f.n, funnel[0].n))}%`, background: STAGE_COLOR[f.s] }}>
                    {f.n}
                  </div>
                </div>
                <span className="tabular w-24 text-right text-muted">{i === 0 ? "—" : `${pct(f.n, funnel[i - 1].n)}% from prev.`}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Recent stage changes</CardTitle>
          </CardHeader>
          <CardContent>
            <ActivityTimeline items={stageHistory} empty="Move a card to record a stage change." />
          </CardContent>
        </Card>
      </div>

      {wonFor && (
        <Dialog open onOpenChange={(o) => !o && setWonFor(null)}>
          <DialogContent size="sm">
            <DialogHeader title="Opportunity won" description={`${wonFor.ref} · ${custName.get(wonFor.customerId)}`} />
            <DialogBody className="space-y-2 text-sm text-slate-700">
              <p>Would you like to create an active project now? The customer, scope, accepted quotation, site assessment, communications and documents will transfer automatically.</p>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => (setWonFor(null), toast.success(`${wonFor.ref} marked as won`))}>
                Later
              </Button>
              <Button
                variant="accent"
                onClick={() => {
                  const pid = createProjectFromEnquiry(wonFor.id);
                  setWonFor(null);
                  if (pid) {
                    toast.success("Project created");
                    router.push(`/projects/${pid}`);
                  }
                }}
                data-testid="won-create-project"
              >
                <FolderKanban /> Create project
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
      {lostFor && <LostDialog enquiry={lostFor} onClose={() => setLostFor(null)} />}
    </div>
  );
}

function Column({ stage, items, custName }: { stage: PipelineStage; items: Enquiry[]; custName: Map<string, string> }) {
  const { setNodeRef, isOver } = useDroppable({ id: stage });
  const total = items.reduce((a, e) => a + e.estimatedValue, 0);
  return (
    <div ref={setNodeRef} className={cn("flex w-[264px] shrink-0 flex-col rounded-lg border border-border bg-slate-50/70 transition-colors", isOver && "border-accent-brand bg-blue-50/60")} data-testid={`column-${stage}`}>
      <div className="border-b border-border px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="flex items-center gap-2 truncate text-xs font-semibold text-slate-800">
            <span className="size-2 shrink-0 rounded-full" style={{ background: STAGE_COLOR[stage] }} />
            {stage}
          </span>
          <span className="tabular rounded bg-white px-1.5 text-[11px] font-medium text-slate-600 ring-1 ring-border">{items.length}</span>
        </div>
        <p className="tabular mt-0.5 text-[11px] text-muted">{randCompact(total)}</p>
      </div>
      <div className="flex max-h-[560px] min-h-[120px] flex-col gap-2 overflow-y-auto p-2 scrollbar-thin">
        {items.slice(0, 40).map((e) => (
          <DraggableCard key={e.id} e={e} name={custName.get(e.customerId)} />
        ))}
        {items.length > 40 && <p className="py-1 text-center text-[11px] text-muted">+{items.length - 40} more — use list view</p>}
        {!items.length && <p className="py-6 text-center text-[11px] text-slate-400">Drop here</p>}
      </div>
    </div>
  );
}

function DraggableCard({ e, name }: { e: Enquiry; name?: string }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: e.id });
  return (
    <div ref={setNodeRef} {...listeners} {...attributes} className={cn("touch-none", isDragging && "opacity-30")} data-testid="lead-card" data-enquiry={e.id}>
      <LeadCard e={e} name={name} />
    </div>
  );
}

function LeadCard({ e, name, overlay }: { e: Enquiry; name?: string; overlay?: boolean }) {
  const now = useNow();
  const overdue = isOverdue(e, now);
  const stale = !["Won", "Lost"].includes(e.stage) && now.getTime() - new Date(e.lastActivityAt).getTime() > 10 * 864e5;
  return (
    <div className={cn("cursor-grab rounded-md border border-border bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.05)] active:cursor-grabbing", overlay && "rotate-1 shadow-lg ring-1 ring-accent-brand/40", overdue && "border-l-2 border-l-red-500")}>
      <div className="flex items-start justify-between gap-2">
        <Link href={`/enquiries/${e.id}`} className="min-w-0 truncate text-[13px] font-medium text-slate-900 hover:text-accent-brand" onPointerDown={(ev) => ev.stopPropagation()}>
          {name}
        </Link>
        <ScorePill score={e.score} />
      </div>
      <p className="mt-0.5 truncate text-[11px] text-muted">
        {e.ref} · {e.service}
      </p>
      {e.suburb && (
        <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-slate-500">
          <MapPin className="size-3" /> {e.suburb}
        </p>
      )}
      <div className="mt-2 flex items-center justify-between gap-2">
        <span className="tabular text-xs font-semibold text-slate-800">{randCompact(e.estimatedValue)}</span>
        <div className="flex items-center gap-1">
          {e.priority === "Urgent" || e.priority === "High" ? <PriorityBadge priority={e.priority} /> : null}
          {e.assignedPmId && <EmployeeAvatar id={e.assignedPmId} size="xs" />}
        </div>
      </div>
      {(overdue || stale) && (
        <p className={cn("mt-1.5 flex items-center gap-1 text-[10px] font-medium", overdue ? "text-red-600" : "text-amber-700")}>
          {overdue ? <AlertTriangle className="size-3" /> : <Clock3 className="size-3" />}
          {overdue ? `Overdue: ${e.nextAction}` : `No activity ${fmtRelative(e.lastActivityAt)}`}
        </p>
      )}
      {e.stage === "Lost" && e.lostReason && <p className="mt-1 truncate text-[10px] text-muted">{e.lostReason}</p>}
    </div>
  );
}
