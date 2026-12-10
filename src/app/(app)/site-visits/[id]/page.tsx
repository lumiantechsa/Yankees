"use client";
import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CalendarCog, CheckCheck, CircleCheck, ClipboardCheck, FileText, Loader2, MapPin, ShieldAlert, Sparkles, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { Appointment, ChecklistItem } from "@/lib/types";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { Button, Card, CardContent, CardHeader, CardTitle, Checkbox, Field, NativeSelect, Progress, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/overlays";
import { draftVisitFindings } from "@/lib/ai/actions";
import { aiErrorMessage } from "@/lib/ai/client";
import { ActivityTimeline, AIBadge, AttachmentGrid, Badge, EmployeeAvatar, EmptyState, InfoRow, ScorePill, StatusBadge } from "@/components/shared";
import { EditAppointmentDialog } from "@/components/dialogs/appointment-dialog";
import { budgetLabel, cn, fmtDate, fmtDateTime, fmtTime, uid } from "@/lib/utils";

export default function SiteVisitPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const a = useApp((s) => s.appointments.find((x) => x.id === id));
  const enquiry = useApp((s) => (a?.enquiryId ? s.enquiries.find((x) => x.id === a.enquiryId) : undefined));
  const customer = useApp((s) => (a?.customerId ? s.customers.find((x) => x.id === a.customerId) : undefined));
  const quotations = useApp((s) => s.quotations);
  const activities = useApp((s) => s.activities);
  const updateAppointment = useApp((s) => s.updateAppointment);
  const { can } = usePermissions();
  const [editing, setEditing] = useState(false);
  const [completing, setCompleting] = useState(false);

  const related = useMemo(() => activities.filter((x) => x.refs.some((r) => r.id === id)), [activities, id]);
  const quote = useMemo(() => (enquiry ? [...quotations].reverse().find((q) => q.enquiryId === enquiry.id) : undefined), [quotations, enquiry]);

  if (!a) return <EmptyState title="Site visit not found" description="It may have been removed or the demo data was reset." action={<Button onClick={() => router.push("/site-visits")}>Back to site visits</Button>} />;

  const done = a.checklist.filter((c) => c.done).length;
  const assessment = enquiry?.assessments[enquiry.assessments.length - 1];
  const closed = a.status === "Completed" || a.status === "Cancelled";

  const toggle = (item: ChecklistItem) =>
    updateAppointment(
      a.id,
      { checklist: a.checklist.map((c) => (c.id === item.id ? { ...c, done: !c.done } : c)) },
      `Checklist: “${item.label}” ${item.done ? "reopened" : "completed"}`,
    );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/site-visits" className="mb-2 inline-flex items-center gap-1 text-xs text-muted hover:text-slate-900">
            <ArrowLeft className="size-3" /> Site visits
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{a.title}</h1>
            <StatusBadge status={a.status} />
            {a.overrideReason && (
              <Badge tone="amber">
                <ShieldAlert className="size-3" /> Qualification override
              </Badge>
            )}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <span>
              {fmtDate(a.start)} · {fmtTime(a.start)}–{fmtTime(a.end)}
            </span>
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3.5" /> {a.location}
            </span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!closed && (
            <>
              <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                <CalendarCog /> Reschedule
              </Button>
              {a.status !== "Confirmed" && (
                <Button variant="outline" size="sm" onClick={() => (updateAppointment(a.id, { status: "Confirmed" }, "Site visit confirmed with customer"), toast.success("Site visit confirmed"))}>
                  <CheckCheck /> Confirm
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  updateAppointment(a.id, { status: "Cancelled" }, "Site visit cancelled");
                  toast("Site visit cancelled", { action: { label: "Undo", onClick: () => updateAppointment(a.id, { status: a.status }, "Cancellation undone") } });
                }}
              >
                <XCircle /> Cancel
              </Button>
              <Button variant="success" size="sm" onClick={() => setCompleting(true)} data-testid="complete-visit">
                <CircleCheck /> Complete Site Visit
              </Button>
            </>
          )}
          {a.status === "Completed" && enquiry && a.outcome === "Proceed to quotation" && can("quotations") &&
            (quote ? (
              <Button variant="accent" size="sm" asChild>
                <Link href={`/quotations/${quote.id}`}>
                  <FileText /> Open quotation {quote.ref}
                </Link>
              </Button>
            ) : (
              <Button variant="accent" size="sm" asChild data-testid="prepare-quotation">
                <Link href={`/quotations/new?enquiry=${enquiry.id}`}>
                  <FileText /> Prepare Quotation
                </Link>
              </Button>
            ))}
        </div>
      </div>

      {a.status === "Tentative" && (
        <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <ShieldAlert className="mt-0.5 size-4 shrink-0" />
          <div>
            <p className="font-medium">Tentative booking — not yet committed</p>
            <p className="text-amber-800">This visit was saved as tentative because the enquiry is not yet fully qualified. Confirm it once the outstanding information has been received.</p>
          </div>
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="size-4 text-slate-400" /> Site visit checklist
                </CardTitle>
                <p className="text-xs text-muted">
                  {done} of {a.checklist.length} complete
                </p>
              </div>
              <Progress value={a.checklist.length ? (done / a.checklist.length) * 100 : 0} className="w-32" />
            </CardHeader>
            <CardContent className="divide-y divide-border p-0">
              {a.checklist.length ? (
                a.checklist.map((c) => (
                  <label key={c.id} className={cn("flex cursor-pointer items-center gap-3 px-4 py-2.5 text-sm hover:bg-slate-50", closed && "cursor-default")}>
                    <Checkbox checked={c.done} disabled={closed} onCheckedChange={() => toggle(c)} />
                    <span className={cn(c.done && "text-muted line-through")}>{c.label}</span>
                  </label>
                ))
              ) : (
                <p className="px-4 py-6 text-sm text-muted">No checklist for this appointment.</p>
              )}
            </CardContent>
          </Card>

          {a.status === "Completed" && (
            <Card className="border-emerald-200">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-emerald-800">
                  <CircleCheck className="size-4" /> Site assessment findings
                </CardTitle>
                <StatusBadge status={a.outcome ?? "Completed"} />
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{a.findings || "No findings recorded."}</p>
              </CardContent>
            </Card>
          )}

          {enquiry && (
            <Card>
              <CardHeader>
                <CardTitle>Information captured before the visit</CardTitle>
                <Link href={`/enquiries/${enquiry.id}`} className="text-xs text-accent-brand hover:underline">
                  Open enquiry {enquiry.ref}
                </Link>
              </CardHeader>
              <CardContent className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
                <InfoRow label="Service" value={enquiry.service} />
                <InfoRow label="Property type" value={enquiry.propertyType ?? "—"} />
                <InfoRow label="Budget" value={budgetLabel(enquiry.budgetMin, enquiry.budgetMax)} />
                <InfoRow label="Preferred start" value={enquiry.startDate ?? "—"} />
                <InfoRow label="Ownership" value={enquiry.ownership ?? "—"} />
                <InfoRow label="Structural status" value={enquiry.structural ?? "—"} />
                <InfoRow label="Photographs" value={enquiry.photos ?? "—"} />
                <InfoRow label="Building plans" value={enquiry.plans ?? "—"} />
                <div className="sm:col-span-2">
                  <p className="mt-2 text-xs font-medium text-muted">Customer brief</p>
                  <p className="mt-1 text-sm text-slate-700">{enquiry.scope ?? enquiry.message}</p>
                </div>
                {enquiry.attachments.length > 0 && (
                  <div className="sm:col-span-2">
                    <p className="mb-2 mt-3 text-xs font-medium text-muted">Customer photographs &amp; documents</p>
                    <AttachmentGrid items={enquiry.attachments} />
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <ActivityTimeline items={related} />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <InfoRow label="Customer" value={customer ? <Link className="text-accent-brand hover:underline" href={`/customers/${customer.id}`}>{customer.name}</Link> : "—"} />
              <InfoRow label="Phone" value={customer?.phone ?? "—"} />
              <InfoRow label="Created" value={fmtDateTime(a.createdAt)} />
              {assessment && <InfoRow label="Qualification" value={<ScorePill score={assessment.score} />} />}
              {enquiry && <InfoRow label="Pipeline stage" value={<StatusBadge status={enquiry.stage} />} />}
              {a.overrideReason && (
                <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900">
                  <p className="font-medium">Override reason</p>
                  <p>{a.overrideReason}</p>
                </div>
              )}
              {a.notes && (
                <div className="mt-2 rounded-md bg-slate-50 p-2.5 text-xs text-slate-700">
                  <p className="font-medium">Notes</p>
                  <p className="whitespace-pre-line">{a.notes}</p>
                </div>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Attending</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {a.employeeIds.map((eid) => (
                <EmployeeAvatar key={eid} id={eid} withName sub />
              ))}
            </CardContent>
          </Card>
          {assessment && assessment.missing.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Still outstanding</CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-1.5 text-sm text-slate-700">
                  {assessment.missing.map((m) => (
                    <li key={m} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-amber-500" />
                      {m}
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <EditAppointmentDialog appointment={a} open={editing} onOpenChange={setEditing} />
      {completing && <CompleteDialog appointment={a} onClose={() => setCompleting(false)} />}
    </div>
  );
}

/** Example rough notes a project manager might jot on site (demo data entry, editable). */
function exampleNotes(message?: string) {
  if (message && /wall/i.test(message))
    return "kitchen approx 3.6 x 4.2m. wall to dining 3.4m long, ceiling joists bear on it - looks load bearing, need engineer. plumbing + elec positions mostly ok to keep. cust wants quartz tops, handleless units, island w/ seating. driveway access, parking ok.";
  return "";
}

function CompleteDialog({ appointment: a, onClose }: { appointment: Appointment; onClose: () => void }) {
  const enquiry = useApp((s) => (a.enquiryId ? s.enquiries.find((x) => x.id === a.enquiryId) : undefined));
  const completeSiteVisit = useApp((s) => s.completeSiteVisit);
  const [checklist, setChecklist] = useState(a.checklist.length ? a.checklist.map((c) => ({ ...c, done: true })) : [{ id: uid("chk"), label: "Site assessed", done: true }]);
  const [notes, setNotes] = useState(() => exampleNotes(enquiry?.message));
  const [findings, setFindings] = useState("");
  const [outcome, setOutcome] = useState<NonNullable<Appointment["outcome"]>>("Proceed to quotation");
  const [writing, setWriting] = useState(false);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [aiModel, setAiModel] = useState<string | undefined>(undefined);

  const writeUp = async () => {
    if (notes.trim().length < 10) return toast.error("Add a few rough notes from the visit first");
    setWriting(true);
    try {
      const r = await draftVisitFindings(a, checklist, notes);
      setFindings(r.findings);
      setOutcome(r.recommendedOutcome);
      setFollowUps(r.followUps);
      setAiModel(r.model);
      toast.success("Findings written up", { description: "Review and edit before completing the visit." });
    } catch (e) {
      toast.error("AI write-up failed", { description: aiErrorMessage(e) });
    } finally {
      setWriting(false);
    }
  };

  const submit = () => {
    const text = (findings.trim() || notes.trim());
    if (text.length < 10) return toast.error("Please record the site findings");
    completeSiteVisit(a.id, { findings: followUps.length ? `${text}\n\nFollow-up actions:\n${followUps.map((f) => `- ${f}`).join("\n")}` : text, outcome, checklist });
    toast.success("Site visit completed", { description: outcome });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader title="Complete site visit" description="Record the assessment findings and the recommended outcome." />
        <DialogBody className="space-y-4">
          <div>
            <p className="mb-2 text-xs font-medium text-slate-700">Checklist</p>
            <div className="grid gap-1.5 sm:grid-cols-2">
              {checklist.map((c) => (
                <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-md border border-border px-2.5 py-1.5 text-xs">
                  <Checkbox checked={c.done} onCheckedChange={(v) => setChecklist((l) => l.map((x) => (x.id === c.id ? { ...x, done: Boolean(v) } : x)))} />
                  {c.label}
                </label>
              ))}
            </div>
          </div>
          <Field label="Your site notes (rough notes are fine)">
            <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Measurements, conditions, customer preferences, access…" data-testid="visit-notes" />
          </Field>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="accent" onClick={writeUp} disabled={writing} data-testid="ai-write-findings">
              {writing ? <Loader2 className="animate-spin" /> : <Sparkles />} {writing ? "Writing up with AI…" : "Write up findings with AI"}
            </Button>
            {aiModel && <AIBadge model={aiModel} />}
          </div>
          <Field label="Site findings (recorded on the enquiry and used for the quotation)">
            <Textarea rows={6} value={findings} onChange={(e) => setFindings(e.target.value)} placeholder="Write the findings, or generate them from your notes with AI." data-testid="visit-findings" />
          </Field>
          {followUps.length > 0 && (
            <div className="rounded-md bg-slate-50 p-2.5 text-xs text-slate-700">
              <p className="mb-1 font-medium">Follow-up actions suggested by AI</p>
              <ul className="list-disc pl-4">
                {followUps.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          )}
          <Field label="Outcome">
            <NativeSelect value={outcome} onChange={(e) => setOutcome(e.target.value as typeof outcome)} data-testid="visit-outcome">
              <option>Proceed to quotation</option>
              <option>Further information required</option>
              <option>Not proceeding</option>
            </NativeSelect>
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="success" onClick={submit} data-testid="confirm-complete-visit">
            <CircleCheck /> Complete visit
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
