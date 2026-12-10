"use client";
import { useMemo, useState } from "react";
import { addDays, addMonths, addWeeks, endOfMonth, endOfWeek, format, isSameDay, isSameMonth, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { AlertTriangle, CalendarPlus, ChevronLeft, ChevronRight } from "lucide-react";
import type { Appointment, AppointmentType } from "@/lib/types";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { Button, Card, CardContent, CardHeader, CardTitle, NativeSelect, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/overlays";
import { EmployeeAvatar, PageHeader, StatusBadge } from "@/components/shared";
import { EditAppointmentDialog } from "@/components/dialogs/appointment-dialog";
import { cn, fmtTime } from "@/lib/utils";

type View = "month" | "week" | "day" | "list";
const TYPE_COLOR: Record<AppointmentType, string> = {
  "Site visit": "#2c6cb0",
  "Customer consultation": "#00b894",
  "Internal meeting": "#6a4ce2",
  "Quotation deadline": "#f47230",
  "Project milestone": "#008a17",
  "Project inspection": "#f2a600",
  "Follow-up reminder": "#ee7fac",
};
const HOURS = Array.from({ length: 12 }, (_, i) => i + 7); // 07:00 – 18:00
const HOUR_PX = 48;

export default function CalendarPage() {
  const appointments = useApp((s) => s.appointments);
  const employees = useApp((s) => s.employees);
  const departments = useApp((s) => s.departments);
  const role = useApp((s) => s.session.role);
  const userId = useApp((s) => s.session.userId);
  const setUI = useUI((s) => s.set);
  const [view, setView] = useState<View>("month");
  const [cursor, setCursor] = useState(() => new Date());
  const [staff, setStaff] = useState(role === "pm" || role === "team" ? userId : "");
  const [dep, setDep] = useState("");
  const [type, setType] = useState("");
  const [showCancelled, setShowCancelled] = useState(false);
  const [editing, setEditing] = useState<Appointment | null>(null);

  const filtered = useMemo(
    () =>
      appointments
        .filter((a) => showCancelled || a.status !== "Cancelled")
        .filter((a) => !staff || a.employeeIds.includes(staff))
        .filter((a) => !dep || a.employeeIds.some((id) => employees.find((e) => e.id === id)?.departmentId === dep))
        .filter((a) => !type || a.type === type)
        .sort((a, b) => a.start.localeCompare(b.start)),
    [appointments, staff, dep, type, showCancelled, employees],
  );

  // conflicts: same employee, overlapping time, both active
  const conflicts = useMemo(() => {
    const set = new Set<string>();
    const act = appointments.filter((a) => !["Cancelled", "Completed"].includes(a.status));
    for (let i = 0; i < act.length; i++)
      for (let j = i + 1; j < act.length; j++) {
        const a = act[i], b = act[j];
        if (a.start < b.end && b.start < a.end && a.employeeIds.some((id) => b.employeeIds.includes(id))) {
          set.add(a.id);
          set.add(b.id);
        }
      }
    return set;
  }, [appointments]);

  const move = (dir: -1 | 1) => setCursor((c) => (view === "month" ? addMonths(c, dir) : view === "week" ? addWeeks(c, dir) : view === "day" ? addDays(c, dir) : addWeeks(c, dir)));
  const create = (d: Date, hour = 9) => {
    const start = new Date(d);
    start.setHours(hour, 0, 0, 0);
    setUI({ newAppointment: { open: true, draft: { start: start.toISOString(), employeeIds: staff ? [staff] : undefined } } });
  };
  const title = view === "month" ? format(cursor, "MMMM yyyy") : view === "day" ? format(cursor, "EEEE, dd MMMM yyyy") : `${format(startOfWeek(cursor, { weekStartsOn: 1 }), "dd MMM")} – ${format(endOfWeek(cursor, { weekStartsOn: 1 }), "dd MMM yyyy")}`;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Calendar"
        description="Site visits, consultations, deadlines, milestones and inspections across the team."
        actions={
          <Button variant="accent" size="sm" onClick={() => create(new Date(), 9)} data-testid="calendar-new">
            <CalendarPlus /> New appointment
          </Button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <div className="flex items-center gap-1">
            <Button size="icon-sm" variant="outline" onClick={() => move(-1)} aria-label="Previous">
              <ChevronLeft />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setCursor(new Date())}>
              Today
            </Button>
            <Button size="icon-sm" variant="outline" onClick={() => move(1)} aria-label="Next">
              <ChevronRight />
            </Button>
          </div>
          <h2 className="min-w-[200px] text-sm font-semibold" data-testid="calendar-title">{title}</h2>
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "month", label: "Month" },
              { value: "week", label: "Week" },
              { value: "day", label: "Day" },
              { value: "list", label: "List" },
            ]}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <NativeSelect value={staff} onChange={(e) => setStaff(e.target.value)} className="h-8 w-44 text-xs" aria-label="Staff member">
              <option value="">All staff</option>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={dep} onChange={(e) => setDep(e.target.value)} className="h-8 w-44 text-xs" aria-label="Department">
              <option value="">All departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </NativeSelect>
            <NativeSelect value={type} onChange={(e) => setType(e.target.value)} className="h-8 w-44 text-xs" aria-label="Type">
              <option value="">All types</option>
              {Object.keys(TYPE_COLOR).map((t) => (
                <option key={t}>{t}</option>
              ))}
            </NativeSelect>
            <label className="flex items-center gap-1.5 text-xs text-slate-600">
              <input type="checkbox" checked={showCancelled} onChange={(e) => setShowCancelled(e.target.checked)} className="accent-[var(--accent-brand)]" /> Cancelled
            </label>
          </div>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-border px-3 py-2 text-[11px] text-slate-600">
          {Object.entries(TYPE_COLOR).map(([t, c]) => (
            <span key={t} className="flex items-center gap-1.5">
              <span className="size-2 rounded-sm" style={{ background: c }} />
              {t}
            </span>
          ))}
          <span className="flex items-center gap-1.5 text-red-600">
            <AlertTriangle className="size-3" /> Scheduling conflict
          </span>
        </div>

        {view === "month" && <MonthView cursor={cursor} items={filtered} conflicts={conflicts} onOpen={setEditing} onCreate={(d) => create(d)} onDay={(d) => (setCursor(d), setView("day"))} />}
        {view === "week" && <WeekView days={Array.from({ length: 7 }, (_, i) => addDays(startOfWeek(cursor, { weekStartsOn: 1 }), i))} items={filtered} conflicts={conflicts} onOpen={setEditing} onCreate={create} />}
        {view === "day" && (
          <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_300px]">
            <WeekView days={[startOfDay(cursor)]} items={filtered} conflicts={conflicts} onOpen={setEditing} onCreate={create} />
            <Availability day={cursor} />
          </div>
        )}
        {view === "list" && <ListView items={filtered.filter((a) => new Date(a.end) >= startOfDay(cursor))} conflicts={conflicts} onOpen={setEditing} />}
      </Card>
      {editing && <EditAppointmentDialog appointment={editing} open onOpenChange={(o) => !o && setEditing(null)} />}
    </div>
  );
}

function Chip({ a, conflict, onOpen, compact }: { a: Appointment; conflict: boolean; onOpen: (a: Appointment) => void; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={(e) => (e.stopPropagation(), onOpen(a))}
      className={cn("flex w-full items-center gap-1 truncate rounded px-1.5 py-0.5 text-left text-[11px] text-slate-800 hover:brightness-95", a.status === "Cancelled" && "line-through opacity-50", a.status === "Tentative" && "border border-dashed")}
      style={{ background: `${TYPE_COLOR[a.type]}1f`, borderColor: TYPE_COLOR[a.type], boxShadow: `inset 2px 0 0 ${TYPE_COLOR[a.type]}` }}
      title={`${a.title} · ${fmtTime(a.start)}–${fmtTime(a.end)} · ${a.status}`}
      data-testid="calendar-event"
    >
      {conflict && <AlertTriangle className="size-3 shrink-0 text-red-600" />}
      {!compact && <span className="tabular shrink-0 text-slate-500">{fmtTime(a.start)}</span>}
      <span className="truncate">{a.title}</span>
    </button>
  );
}

function MonthView({ cursor, items, conflicts, onOpen, onCreate, onDay }: { cursor: Date; items: Appointment[]; conflicts: Set<string>; onOpen: (a: Appointment) => void; onCreate: (d: Date) => void; onDay: (d: Date) => void }) {
  const start = startOfWeek(startOfMonth(cursor), { weekStartsOn: 1 });
  const end = endOfWeek(endOfMonth(cursor), { weekStartsOn: 1 });
  const days: Date[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) days.push(d);
  return (
    <div>
      <div className="grid grid-cols-7 border-b border-border bg-slate-50/60 text-[11px] font-medium uppercase tracking-wide text-muted">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
          <div key={d} className="px-2 py-1.5">
            {d}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d) => {
          const dayItems = items.filter((a) => isSameDay(new Date(a.start), d));
          const today = isSameDay(d, new Date());
          return (
            <div key={d.toISOString()} onClick={() => onCreate(d)} className={cn("group min-h-[112px] cursor-pointer border-b border-r border-border p-1.5 hover:bg-slate-50/70", !isSameMonth(d, cursor) && "bg-slate-50/40 text-slate-400")}>
              <div className="mb-1 flex items-center justify-between">
                <button type="button" onClick={(e) => (e.stopPropagation(), onDay(d))} className={cn("tabular flex size-6 items-center justify-center rounded-full text-xs hover:bg-slate-200", today && "bg-brand font-semibold text-white hover:bg-brand")}>
                  {format(d, "d")}
                </button>
                <span className="text-[10px] text-slate-400 opacity-0 group-hover:opacity-100">+ Add</span>
              </div>
              <div className="space-y-0.5">
                {dayItems.slice(0, 3).map((a) => (
                  <Chip key={a.id} a={a} conflict={conflicts.has(a.id)} onOpen={onOpen} />
                ))}
                {dayItems.length > 3 && (
                  <button type="button" onClick={(e) => (e.stopPropagation(), onDay(d))} className="px-1 text-[10px] font-medium text-accent-brand">
                    +{dayItems.length - 3} more
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function WeekView({ days, items, conflicts, onOpen, onCreate }: { days: Date[]; items: Appointment[]; conflicts: Set<string>; onOpen: (a: Appointment) => void; onCreate: (d: Date, h: number) => void }) {
  return (
    <div className="overflow-x-auto">
      <div className="grid min-w-[720px]" style={{ gridTemplateColumns: `56px repeat(${days.length}, minmax(0, 1fr))` }}>
        <div className="border-b border-border" />
        {days.map((d) => (
          <div key={d.toISOString()} className={cn("border-b border-l border-border px-2 py-1.5 text-xs", isSameDay(d, new Date()) && "bg-blue-50/60 font-semibold text-brand")}>
            {format(d, "EEE dd MMM")}
          </div>
        ))}
        <div className="relative">
          {HOURS.map((h) => (
            <div key={h} className="tabular border-b border-border pr-2 text-right text-[10px] text-muted" style={{ height: HOUR_PX }}>
              {String(h).padStart(2, "0")}:00
            </div>
          ))}
        </div>
        {days.map((d) => {
          const dayItems = items.filter((a) => isSameDay(new Date(a.start), d));
          return (
            <div key={d.toISOString()} className="relative border-l border-border">
              {HOURS.map((h) => (
                <div key={h} onClick={() => onCreate(d, h)} className="cursor-pointer border-b border-border hover:bg-slate-50" style={{ height: HOUR_PX }} />
              ))}
              {dayItems.map((a, i) => {
                const s = new Date(a.start), e = new Date(a.end);
                const top = Math.max(0, (s.getHours() + s.getMinutes() / 60 - HOURS[0]) * HOUR_PX);
                const height = Math.max(22, ((e.getTime() - s.getTime()) / 36e5) * HOUR_PX - 2);
                const overlapIdx = dayItems.slice(0, i).filter((b) => b.start < a.end && a.start < b.end).length;
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => onOpen(a)}
                    className={cn("absolute overflow-hidden rounded-md border px-1.5 py-1 text-left text-[11px] leading-tight shadow-sm hover:z-10 hover:brightness-95", a.status === "Tentative" && "border-dashed", a.status === "Cancelled" && "opacity-50 line-through")}
                    style={{ top, height, left: `${4 + overlapIdx * 14}px`, right: 4, background: `${TYPE_COLOR[a.type]}1a`, borderColor: TYPE_COLOR[a.type] }}
                    data-testid="calendar-event"
                  >
                    <p className="flex items-center gap-1 truncate font-medium text-slate-800">
                      {conflicts.has(a.id) && <AlertTriangle className="size-3 shrink-0 text-red-600" />}
                      {a.title}
                    </p>
                    <p className="truncate text-slate-500">
                      {fmtTime(a.start)}–{fmtTime(a.end)} · {a.location}
                    </p>
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function Availability({ day }: { day: Date }) {
  const employees = useApp((s) => s.employees);
  const appointments = useApp((s) => s.appointments);
  const staff = employees.filter((e) => e.appRole === "pm" || e.appRole === "team");
  return (
    <div className="border-l border-border">
      <CardHeader>
        <CardTitle>Team availability</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {staff.map((e) => {
          const booked = appointments.filter((a) => a.employeeIds.includes(e.id) && isSameDay(new Date(a.start), day) && a.status !== "Cancelled");
          const hours = booked.reduce((s, a) => s + (new Date(a.end).getTime() - new Date(a.start).getTime()) / 36e5, 0);
          const away = e.availability === "On leave" || e.availability === "Unavailable";
          return (
            <div key={e.id} className="flex items-center gap-2">
              <EmployeeAvatar id={e.id} withName size="xs" className="flex-1" />
              {away ? (
                <StatusBadge status={e.availability} />
              ) : (
                <span className={cn("tabular text-[11px]", hours >= 6 ? "font-medium text-red-600" : hours >= 3 ? "text-amber-700" : "text-emerald-700")}>{hours ? `${hours.toFixed(1)}h booked` : "Free"}</span>
              )}
            </div>
          );
        })}
      </CardContent>
    </div>
  );
}

function ListView({ items, conflicts, onOpen }: { items: Appointment[]; conflicts: Set<string>; onOpen: (a: Appointment) => void }) {
  return (
    <Table>
      <THead>
        <TR>
          <TH className="pl-4">When</TH>
          <TH>Appointment</TH>
          <TH>Type</TH>
          <TH>Attending</TH>
          <TH className="pr-4">Status</TH>
        </TR>
      </THead>
      <TBody>
        {items.slice(0, 80).map((a) => (
          <TR key={a.id} className="cursor-pointer hover:bg-slate-50" onClick={() => onOpen(a)}>
            <TD className="whitespace-nowrap pl-4 text-sm">
              {format(new Date(a.start), "EEE dd MMM")}
              <span className="block text-[11px] text-muted">
                {fmtTime(a.start)}–{fmtTime(a.end)}
              </span>
            </TD>
            <TD>
              <p className="flex items-center gap-1 text-sm font-medium">
                {conflicts.has(a.id) && <AlertTriangle className="size-3.5 text-red-600" />}
                {a.title}
              </p>
              <p className="text-[11px] text-muted">{a.location}</p>
            </TD>
            <TD>
              <span className="flex items-center gap-1.5 text-xs">
                <span className="size-2 rounded-sm" style={{ background: TYPE_COLOR[a.type] }} />
                {a.type}
              </span>
            </TD>
            <TD>
              <div className="flex -space-x-1.5">
                {a.employeeIds.map((id) => (
                  <EmployeeAvatar key={id} id={id} size="xs" className="ring-2 ring-white" />
                ))}
              </div>
            </TD>
            <TD className="pr-4">
              <StatusBadge status={a.status} />
            </TD>
          </TR>
        ))}
        {!items.length && (
          <TR>
            <TD colSpan={5} className="py-10 text-center text-sm text-muted">
              No upcoming appointments.
            </TD>
          </TR>
        )}
      </TBody>
    </Table>
  );
}
