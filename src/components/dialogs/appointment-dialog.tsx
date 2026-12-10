"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CalendarClock, ShieldAlert, Send, Clock3, UserCheck } from "lucide-react";
import { toast } from "sonner";
import type { Appointment, AppointmentType, Enquiry } from "@/lib/types";
import { useApp } from "@/lib/store";
import { useUI, type AppointmentDraft } from "@/lib/store/ui";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/overlays";
import { Button, Checkbox, Field, Input, NativeSelect, Textarea } from "@/components/ui/primitives";
import { Avatar, ScorePill, StatusBadge } from "@/components/shared";
import { cn, fmtTime, uid } from "@/lib/utils";

const TYPES: AppointmentType[] = ["Site visit", "Customer consultation", "Internal meeting", "Quotation deadline", "Project milestone", "Project inspection", "Follow-up reminder"];

export const VISIT_CHECKLIST = [
  "Confirm access and parking",
  "Measure all affected areas",
  "Photograph existing conditions",
  "Check plumbing & electrical positions",
  "Confirm finishes and customer preferences",
  "Discuss budget and timeline",
];

function toLocalInput(d: Date) {
  const p = (n: number) => String(n).padStart(2, "0");
  return { date: `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`, time: `${p(d.getHours())}:${p(d.getMinutes())}` };
}

/** Whether an enquiry has enough qualification to justify a site visit. */
export function visitReadiness(e?: Enquiry) {
  if (!e) return { ready: true, reason: "", missing: [] as string[] };
  if (e.status === "Qualified") return { ready: true, reason: "", missing: [] };
  const a = e.assessments[e.assessments.length - 1];
  if (!a) return { ready: false, reason: "No qualification assessment has been run for this enquiry.", missing: ["Qualification assessment"] };
  if (a.siteVisitReady) return { ready: true, reason: "", missing: [] };
  return { ready: false, reason: `Qualification score is ${a.score}/100 — below the configured threshold for committing a site visit.`, missing: a.missing };
}

export function AppointmentDialog() {
  const state = useUI((s) => s.newAppointment);
  const setUI = useUI((s) => s.set);
  if (!state.open) return null;
  return <AppointmentForm key={JSON.stringify(state.draft ?? {})} draft={state.draft} onClose={() => setUI({ newAppointment: { open: false } })} />;
}

export function EditAppointmentDialog({ appointment, open, onOpenChange }: { appointment: Appointment; open: boolean; onOpenChange: (o: boolean) => void }) {
  if (!open) return null;
  return <AppointmentForm existing={appointment} onClose={() => onOpenChange(false)} />;
}

function AppointmentForm({ draft, existing, onClose }: { draft?: AppointmentDraft; existing?: Appointment; onClose: () => void }) {
  const router = useRouter();
  const employees = useApp((s) => s.employees);
  const enquiries = useApp((s) => s.enquiries);
  const projects = useApp((s) => s.projects);
  const customers = useApp((s) => s.customers);
  const appointments = useApp((s) => s.appointments);
  const settings = useApp((s) => s.settings);
  const createAppointment = useApp((s) => s.createAppointment);
  const updateAppointment = useApp((s) => s.updateAppointment);

  const defaultStart = useMemo(() => {
    if (existing) return new Date(existing.start);
    if (draft?.start) return new Date(draft.start);
    const d = new Date();
    d.setDate(d.getDate() + 2);
    d.setHours(10, 0, 0, 0);
    return d;
  }, [existing, draft]);
  const init = toLocalInput(defaultStart);
  const enq0 = enquiries.find((e) => e.id === (existing?.enquiryId ?? draft?.enquiryId));
  const cust0 = customers.find((c) => c.id === (existing?.customerId ?? draft?.customerId ?? enq0?.customerId));

  const [type, setType] = useState<AppointmentType>(existing?.type ?? draft?.type ?? "Site visit");
  const [enquiryId, setEnquiryId] = useState(existing?.enquiryId ?? draft?.enquiryId ?? "");
  const [projectId, setProjectId] = useState(existing?.projectId ?? draft?.projectId ?? "");
  const [date, setDate] = useState(init.date);
  const [time, setTime] = useState(init.time);
  const [duration, setDuration] = useState(existing ? Math.max(15, Math.round((new Date(existing.end).getTime() - new Date(existing.start).getTime()) / 6e4)) : 60);
  const [empIds, setEmpIds] = useState<string[]>(existing?.employeeIds ?? draft?.employeeIds ?? (enq0?.assignedPmId ? [enq0.assignedPmId] : []));
  const [title, setTitle] = useState(existing?.title ?? draft?.title ?? (cust0 ? `Site visit — ${cust0.name}` : ""));
  const [location, setLocation] = useState(existing?.location ?? draft?.location ?? (enq0 ? [enq0.address, enq0.suburb].filter(Boolean).join(", ") : ""));
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [status, setStatus] = useState<Appointment["status"]>(existing?.status ?? "Scheduled");
  const [stage, setStage] = useState<"form" | "warning">("form");
  const [overrideReason, setOverrideReason] = useState("");
  const [ackConflict, setAckConflict] = useState(false);

  const enquiry = enquiries.find((e) => e.id === enquiryId);
  const readiness = type === "Site visit" ? visitReadiness(enquiry) : { ready: true, reason: "", missing: [] };
  const start = new Date(`${date}T${time}:00`);
  const end = new Date(start.getTime() + duration * 6e4);

  const conflicts = useMemo(
    () =>
      appointments.filter(
        (a) =>
          a.id !== existing?.id &&
          a.status !== "Cancelled" &&
          a.employeeIds.some((id) => empIds.includes(id)) &&
          new Date(a.start) < end &&
          new Date(a.end) > start,
      ),
    [appointments, empIds, start.getTime(), end.getTime(), existing?.id], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const unavailable = employees.filter((e) => empIds.includes(e.id) && (e.availability === "On leave" || e.availability === "Unavailable"));
  const dayAgenda = useMemo(
    () =>
      appointments
        .filter((a) => a.status !== "Cancelled" && a.employeeIds.some((id) => empIds.includes(id)) && new Date(a.start).toDateString() === start.toDateString() && a.id !== existing?.id)
        .sort((a, b) => a.start.localeCompare(b.start)),
    [appointments, empIds, date, existing?.id], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const pickEnquiry = (id: string) => {
    setEnquiryId(id);
    const e = enquiries.find((x) => x.id === id);
    if (!e) return;
    const c = customers.find((x) => x.id === e.customerId);
    if (c && (!title || title.startsWith("Site visit"))) setTitle(`${type === "Site visit" ? "Site visit" : type} — ${c.name}`);
    const loc = [e.address, e.suburb].filter(Boolean).join(", ");
    if (loc) setLocation(loc);
    if (e.assignedPmId && !empIds.length) setEmpIds([e.assignedPmId]);
  };

  const save = (mode: "normal" | "tentative" | "override") => {
    if (!title.trim() || !empIds.length || !date || !time) {
      toast.error("Please complete the title, date, time and at least one employee.");
      return;
    }
    const finalStatus = mode === "tentative" ? "Tentative" : status;
    const checklist =
      type === "Site visit"
        ? [...VISIT_CHECKLIST, ...(enquiry && /wall|structural|open[- ]plan/i.test(enquiry.message) ? ["Structural assessment of wall (with Architectural & Assessment team)"] : [])].map((label) => ({ id: uid("chk"), label, done: false }))
        : [];
    const enq = enquiries.find((x) => x.id === enquiryId);
    const prj = projects.find((x) => x.id === projectId);
    const payload = {
      type,
      title: title.trim(),
      start: start.toISOString(),
      end: end.toISOString(),
      employeeIds: empIds,
      enquiryId: enquiryId || undefined,
      projectId: projectId || undefined,
      customerId: enq?.customerId ?? prj?.customerId ?? existing?.customerId ?? draft?.customerId,
      location,
      notes,
      status: finalStatus,
      overrideReason: mode === "override" ? overrideReason.trim() : existing?.overrideReason,
    };
    if (existing) {
      const moved = existing.start !== payload.start;
      updateAppointment(existing.id, payload, moved ? `${type} rescheduled to ${start.toLocaleString("en-ZA", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}` : `${type} updated`);
      toast.success(moved ? "Appointment rescheduled" : "Appointment updated");
    } else {
      const id = createAppointment({ ...payload, checklist });
      toast.success(finalStatus === "Tentative" ? "Saved as tentative appointment" : `${type} booked`, {
        description: `${start.toLocaleString("en-ZA", { weekday: "short", day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}`,
        action: type === "Site visit" ? { label: "Open", onClick: () => router.push(`/site-visits/${id}`) } : undefined,
      });
    }
    onClose();
  };

  const attemptSave = () => {
    if (conflicts.length && !ackConflict) {
      toast.warning("Scheduling conflict detected", { description: "Review the conflicts below, then confirm to save anyway." });
      return;
    }
    if (!existing && type === "Site visit" && !readiness.ready && status !== "Tentative") {
      setStage("warning");
      return;
    }
    save("normal");
  };

  const pms = employees.filter((e) => e.appRole === "pm" || e.appRole === "director" || e.appRole === "admin");
  const others = employees.filter((e) => !pms.includes(e));

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        {stage === "warning" ? (
          <>
            <DialogHeader title="Qualification warning" description="This enquiry may not be ready for a project manager site visit." />
            <DialogBody className="space-y-4" data-testid="qualification-warning">
              <div className="flex gap-3 rounded-md border border-amber-200 bg-amber-50 p-3">
                <ShieldAlert className="mt-0.5 size-5 shrink-0 text-amber-600" />
                <div className="text-sm">
                  <p className="font-medium text-amber-900">{readiness.reason}</p>
                  <p className="mt-1 text-amber-800">
                    Booking now commits roughly half a day of project manager time (travel and assessment) before the customer&apos;s budget, scope and authority are confirmed.
                  </p>
                </div>
              </div>
              {enquiry && (
                <div className="flex items-center gap-3 rounded-md border border-border px-3 py-2">
                  <ScorePill score={enquiry.score} />
                  <span className="text-sm text-slate-700">{customers.find((c) => c.id === enquiry.customerId)?.name}</span>
                  <StatusBadge status={enquiry.status} className="ml-auto" />
                </div>
              )}
              <div>
                <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Missing information</p>
                <ul className="grid gap-1 sm:grid-cols-2">
                  {readiness.missing.map((m) => (
                    <li key={m} className="flex items-center gap-2 text-sm text-slate-700">
                      <span className="size-1.5 rounded-full bg-red-500" /> {m}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="grid gap-2 sm:grid-cols-3">
                <button
                  className="cursor-pointer rounded-md border border-border p-3 text-left hover:border-accent-brand hover:bg-blue-50/40"
                  onClick={() => {
                    onClose();
                    router.push(`/enquiries/${enquiryId}?compose=missing-info`);
                  }}
                  data-testid="warning-request-info"
                >
                  <Send className="mb-1.5 size-4 text-accent-brand" />
                  <p className="text-sm font-medium">Request information</p>
                  <p className="text-xs text-muted">Send the customer an AI-drafted request first.</p>
                </button>
                <button className="cursor-pointer rounded-md border border-border p-3 text-left hover:border-amber-400 hover:bg-amber-50/40" onClick={() => save("tentative")} data-testid="warning-tentative">
                  <Clock3 className="mb-1.5 size-4 text-amber-600" />
                  <p className="text-sm font-medium">Save as tentative</p>
                  <p className="text-xs text-muted">Hold the slot until the customer is qualified.</p>
                </button>
                <div className="rounded-md border border-border p-3">
                  <UserCheck className="mb-1.5 size-4 text-slate-600" />
                  <p className="text-sm font-medium">Override</p>
                  <p className="mb-2 text-xs text-muted">Book anyway with a recorded reason.</p>
                </div>
              </div>
              <Field label="Override reason (recorded in the enquiry history)">
                <Textarea value={overrideReason} onChange={(e) => setOverrideReason(e.target.value)} placeholder="e.g. Repeat customer — known budget and ownership" className="min-h-16" data-testid="override-reason" />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setStage("form")}>
                Back
              </Button>
              <Button variant="outline" disabled={overrideReason.trim().length < 5} onClick={() => save("override")} data-testid="warning-override">
                Override and book visit
              </Button>
            </DialogFooter>
          </>
        ) : (
          <>
            <DialogHeader title={existing ? "Edit appointment" : "New appointment"} description={existing ? "Update, reschedule or reassign this appointment." : "Schedule a site visit, consultation, meeting or reminder."} />
            <DialogBody className="grid gap-4 lg:grid-cols-[1fr_220px]">
              <div className="grid gap-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Type">
                    <NativeSelect value={type} onChange={(e) => setType(e.target.value as AppointmentType)}>
                      {TYPES.map((t) => (
                        <option key={t}>{t}</option>
                      ))}
                    </NativeSelect>
                  </Field>
                  <Field label="Status">
                    <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as Appointment["status"])}>
                      {["Scheduled", "Confirmed", "Tentative", ...(existing ? ["Completed", "Cancelled"] : [])].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </NativeSelect>
                  </Field>
                </div>
                <Field label="Linked enquiry">
                  <NativeSelect value={enquiryId} onChange={(e) => pickEnquiry(e.target.value)} data-testid="apt-enquiry">
                    <option value="">— None —</option>
                    {enquiries
                      .filter((e) => !e.archived && !["Won", "Lost"].includes(e.stage))
                      .map((e) => (
                        <option key={e.id} value={e.id}>
                          {e.ref} · {customers.find((c) => c.id === e.customerId)?.name} · {e.service}
                        </option>
                      ))}
                  </NativeSelect>
                </Field>
                {type !== "Site visit" && (
                  <Field label="Linked project">
                    <NativeSelect value={projectId} onChange={(e) => setProjectId(e.target.value)}>
                      <option value="">— None —</option>
                      {projects
                        .filter((p) => p.status !== "Completed")
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.ref} · {p.name}
                          </option>
                        ))}
                    </NativeSelect>
                  </Field>
                )}
                {type === "Site visit" && enquiry && (
                  <div className={cn("flex items-center gap-2 rounded-md border px-3 py-2 text-xs", readiness.ready ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-900")}>
                    {readiness.ready ? <UserCheck className="size-4" /> : <AlertTriangle className="size-4" />}
                    {readiness.ready ? `Qualified for site visit — score ${enquiry.score ?? "—"}/100` : `Not yet qualified for a site visit — ${readiness.missing.length} item(s) missing`}
                  </div>
                )}
                <Field label="Title">
                  <Input value={title} onChange={(e) => setTitle(e.target.value)} data-testid="apt-title" />
                </Field>
                <div className="grid grid-cols-3 gap-3">
                  <Field label="Date">
                    <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} data-testid="apt-date" />
                  </Field>
                  <Field label="Start time">
                    <Input type="time" value={time} onChange={(e) => setTime(e.target.value)} step={900} data-testid="apt-time" />
                  </Field>
                  <Field label="Duration">
                    <NativeSelect value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                      {[15, 30, 45, 60, 90, 120, 180, 240].map((m) => (
                        <option key={m} value={m}>
                          {m < 60 ? `${m} min` : `${m / 60} h`}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                </div>
                <Field label="Location">
                  <Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Site address" />
                </Field>
                <Field label="Notes">
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} className="min-h-14" />
                </Field>
                {conflicts.length > 0 && (
                  <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm" data-testid="conflict-warning">
                    <p className="flex items-center gap-1.5 font-medium text-red-800">
                      <CalendarClock className="size-4" /> Scheduling conflict
                    </p>
                    <ul className="mt-1 space-y-0.5 text-xs text-red-700">
                      {conflicts.map((c) => (
                        <li key={c.id}>
                          {fmtTime(c.start)}–{fmtTime(c.end)} · {c.title} ({c.employeeIds.filter((id) => empIds.includes(id)).map((id) => employees.find((e) => e.id === id)?.name).join(", ")})
                        </li>
                      ))}
                    </ul>
                    <label className="mt-2 flex items-center gap-2 text-xs text-red-800">
                      <Checkbox checked={ackConflict} onCheckedChange={(v) => setAckConflict(Boolean(v))} /> Book anyway despite the conflict
                    </label>
                  </div>
                )}
                {unavailable.length > 0 && (
                  <p className="flex items-center gap-1.5 text-xs text-amber-700">
                    <AlertTriangle className="size-3.5" /> {unavailable.map((u) => `${u.name} is ${u.availability.toLowerCase()}`).join("; ")}.
                  </p>
                )}
              </div>
              <div className="space-y-3">
                <div>
                  <p className="mb-1.5 text-xs font-medium text-slate-600">Assigned employees</p>
                  <div className="max-h-56 space-y-0.5 overflow-y-auto rounded-md border border-border p-1.5 scrollbar-thin">
                    {[...pms, ...others].map((e) => (
                      <label key={e.id} className="flex cursor-pointer items-center gap-2 rounded px-1.5 py-1 text-xs hover:bg-slate-50">
                        <Checkbox checked={empIds.includes(e.id)} onCheckedChange={(v) => setEmpIds((ids) => (v ? [...ids, e.id] : ids.filter((x) => x !== e.id)))} />
                        <Avatar name={e.name} color={e.avatarColor} size="xs" />
                        <span className="truncate">{e.name}</span>
                        {e.availability !== "Available" && <span className="ml-auto text-[10px] text-amber-600">{e.availability}</span>}
                      </label>
                    ))}
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs font-medium text-slate-600">Availability on {start.toLocaleDateString("en-ZA", { day: "2-digit", month: "short" })}</p>
                  <div className="space-y-1 rounded-md border border-border p-2 text-[11px]">
                    {dayAgenda.length === 0 && <p className="text-emerald-700">No other commitments — available all day.</p>}
                    {dayAgenda.map((a) => (
                      <p key={a.id} className="truncate text-slate-600">
                        <span className="tabular font-medium text-slate-800">{fmtTime(a.start)}</span> {a.title}
                      </p>
                    ))}
                  </div>
                  <p className="mt-1.5 text-[10px] text-slate-400">Business hours: {settings.company.hours}</p>
                </div>
              </div>
            </DialogBody>
            <DialogFooter>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button onClick={attemptSave} data-testid="apt-save">
                {existing ? "Save changes" : type === "Site visit" ? "Book site visit" : "Create appointment"}
              </Button>
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
