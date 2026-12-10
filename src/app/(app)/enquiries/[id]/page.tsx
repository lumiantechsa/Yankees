"use client";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Archive, ArchiveRestore, ArrowRight, Building2, CalendarPlus, CheckCircle2, FilePlus2, FolderPlus, Mail, MapPin, MoreHorizontal, Pencil, Phone,
  Loader2, Reply, Sparkles, ThumbsDown, UserCog, Wand2, ListPlus,
} from "lucide-react";
import { toast } from "sonner";
import type { Enquiry } from "@/lib/types";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { usePermissions } from "@/lib/hooks";
import { Button, Card, CardContent, CardHeader, CardTitle, Textarea } from "@/components/ui/primitives";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { ActivityTimeline, AIBadge, AttachmentGrid, Avatar, Badge, EmployeeAvatar, EmptyState, InfoRow, PriorityBadge, ScorePill, SourceLabel, StatusBadge } from "@/components/shared";
import { QualificationPanel } from "@/components/enquiry/qualification-panel";
import { AssignDialog, useAllocation } from "@/components/enquiry/assign-dialog";
import { EditEnquiryDialog, LostDialog } from "@/components/enquiry/edit-dialog";
import { Composer, MessageBubble } from "@/components/comms/composer";
import { budgetLabel, cn, fmtDate, fmtDateTime, fmtRelative, rand } from "@/lib/utils";
import { quoteTotals } from "@/lib/engines/quotation";
import { receiveReplyAndExtract } from "@/lib/ai/actions";
import { aiErrorMessage } from "@/lib/ai/client";

export default function Page() {
  return (
    <Suspense>
      <EnquiryDetail />
    </Suspense>
  );
}

function EnquiryDetail() {
  const { id } = useParams<{ id: string }>();
  const e = useApp((s) => s.enquiries.find((x) => x.id === id));
  const markRead = useApp((s) => s.markEnquiryRead);
  useEffect(() => {
    if (e?.unread) markRead(e.id);
  }, [e?.unread, e?.id, markRead]);
  if (!e)
    return (
      <EmptyState
        title="Enquiry not found"
        description="It may have been removed by a scenario reset."
        action={
          <Button asChild variant="outline" size="sm">
            <Link href="/enquiries">Back to inbox</Link>
          </Button>
        }
      />
    );
  return <EnquiryView e={e} />;
}

function EnquiryView({ e }: { e: Enquiry }) {
  const router = useRouter();
  const params = useSearchParams();
  const customer = useApp((s) => s.customers.find((c) => c.id === e.customerId));
  const departments = useApp((s) => s.departments);
  const communications = useApp((s) => s.communications);
  const activities = useApp((s) => s.activities);
  const appointments = useApp((s) => s.appointments);
  const quotations = useApp((s) => s.quotations);
  const project = useApp((s) => s.projects.find((p) => p.id === e.projectId));
  const employees = useApp((s) => s.employees);
  const vatRate = useApp((s) => s.settings.finance.vatRate);
  const archive = useApp((s) => s.archiveEnquiry);
  const addNote = useApp((s) => s.addEnquiryNote);
  const assignEnquiry = useApp((s) => s.assignEnquiry);
  const createProject = useApp((s) => s.createProjectFromEnquiry);
  const role = useApp((s) => s.session.role);
  const setUI = useUI((s) => s.set);
  const { assign, can } = usePermissions();
  const alloc = useAllocation(e.id);

  const [editing, setEditing] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [losing, setLosing] = useState(false);
  const [note, setNote] = useState("");
  const [extracted, setExtracted] = useState<string[] | null>(null);
  const [extracting, setExtracting] = useState(false);
  const [tab, setTab] = useState("conversation");
  const composerRef = useRef<HTMLDivElement>(null);

  const msgs = useMemo(() => communications.filter((m) => m.enquiryId === e.id).sort((a, b) => a.at.localeCompare(b.at)), [communications, e.id]);
  const acts = useMemo(() => activities.filter((a) => a.refs.some((r) => r.type === "enquiry" && r.id === e.id)), [activities, e.id]);
  const visits = appointments.filter((a) => a.enquiryId === e.id);
  const quotes = quotations.filter((q) => q.enquiryId === e.id);
  const latest = e.assessments[e.assessments.length - 1];
  const lastOut = [...msgs].reverse().find((m) => m.direction === "out");
  const lastIn = [...msgs].reverse().find((m) => m.direction === "in");
  const awaitingReply = Boolean(lastOut && (!lastIn || lastIn.at < lastOut.at));
  const canEdit = role !== "team";
  const composeKind = params.get("compose");
  const dep = departments.find((d) => d.id === e.departmentId);
  const supDep = departments.find((d) => d.id === e.supportingDepartmentId);
  const openVisit = visits.find((v) => v.status !== "Cancelled" && v.status !== "Completed");
  const doneVisit = visits.find((v) => v.status === "Completed");
  const quote = quotes[quotes.length - 1];

  useEffect(() => {
    if (composeKind) composerRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [composeKind]);

  const bookVisit = () =>
    setUI({
      newAppointment: {
        open: true,
        draft: { type: "Site visit", enquiryId: e.id, customerId: e.customerId, employeeIds: e.assignedPmId ? [e.assignedPmId] : [], title: `Site visit — ${customer?.name}`, location: [e.address, e.suburb].filter(Boolean).join(", ") },
      },
    });

  // Contextual next step
  const next = (() => {
    if (e.archived) return null;
    if (!latest) return { text: "Run the AI qualification assessment to identify missing information.", action: null };
    if (e.status === "Awaiting information" && !awaitingReply) return { text: "Send the drafted information request to the customer.", action: { label: "Review message", onClick: () => document.querySelector('[data-testid="response-card"]')?.scrollIntoView({ behavior: "smooth", block: "center" }) } };
    if (e.status === "Awaiting information" && awaitingReply) return { text: "Waiting for the customer to reply with the requested information.", action: { label: "Simulate customer reply", onClick: () => doSimulate() } };
    if (e.unread || e.nextAction.startsWith("Customer replied")) return { text: "The customer has replied — re-run the AI assessment with the new information.", action: null };
    if (e.status === "Ready for qualification approval") return { text: "Review the assessment and approve qualification.", action: null };
    if (e.status === "Qualified" && !e.assignedPmId) return { text: "Approve the department and project manager allocation.", action: assign ? { label: "Allocate", onClick: () => setAssigning(true) } : null };
    if (e.assignedPmId && !openVisit && !doneVisit && !["Won", "Lost"].includes(e.stage)) return { text: "Book a site visit with the assigned project manager.", action: { label: "Book site visit", onClick: bookVisit } };
    if (openVisit) return { text: `Site visit ${openVisit.status.toLowerCase()} for ${fmtDateTime(openVisit.start)}.`, action: { label: "Open site visit", onClick: () => router.push(`/site-visits/${openVisit.id}`) } };
    if (e.stage === "Site assessment completed" && !quote) return { text: "Site assessment complete — prepare the quotation.", action: { label: "Prepare quotation", onClick: () => router.push(`/quotations/new?enquiry=${e.id}`) } };
    if (quote && e.stage !== "Won" && e.stage !== "Lost") return { text: `Quotation ${quote.ref} is ${quote.status.toLowerCase()}.`, action: { label: "Open quotation", onClick: () => router.push(`/quotations/${quote.id}`) } };
    if (e.stage === "Won" && !e.projectId) return { text: "Quotation accepted — convert to an active project.", action: { label: "Create project", onClick: () => doCreateProject() } };
    if (e.projectId) return { text: "This enquiry has been converted to an active project.", action: { label: "Open project", onClick: () => router.push(`/projects/${e.projectId}`) } };
    return null;
  })();

  async function doSimulate() {
    if (extracting) return;
    setExtracting(true);
    setTab("conversation");
    try {
      const r = await receiveReplyAndExtract(e.id);
      setExtracted(r.extracted);
      toast.success("Customer reply received", { description: `OpenAI extracted ${r.extracted.length} fields and updated the enquiry.` });
    } catch (err) {
      toast.error("AI extraction failed", { description: `${aiErrorMessage(err)} The reply was saved; edit the enquiry fields manually if needed.` });
    } finally {
      setExtracting(false);
    }
  }
  function doCreateProject() {
    const pid = createProject(e.id);
    if (pid) {
      toast.success("Project created", { description: "Customer, scope, quotation, site assessment and documents transferred." });
      router.push(`/projects/${pid}`);
    }
  }

  const recPm = alloc?.candidates[0];

  return (
    <div className="space-y-4" data-testid="enquiry-detail">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-start sm:gap-4">
        <div className="min-w-0 sm:flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="tabular text-xs font-medium text-muted">{e.ref}</span>
            <StatusBadge status={e.status} />
            <Badge tone="slate">{e.stage}</Badge>
            <PriorityBadge priority={e.priority} />
            {e.archived && <Badge tone="slate">Archived</Badge>}
          </div>
          <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900" data-testid="enquiry-customer">
            {customer?.name} <span className="font-normal text-slate-400">·</span> <span className="font-normal text-slate-600">{e.service}</span>
          </h1>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
            <SourceLabel source={e.source} />
            <span>Received {fmtDateTime(e.receivedAt)}</span>
            <span className="flex items-center gap-1">
              <MapPin className="size-3.5" />
              {e.suburb ?? "Location unknown"}
            </span>
            <span className="tabular">Est. {rand(e.estimatedValue)}</span>
          </p>
        </div>
        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setEditing(true)} data-testid="edit-enquiry">
              <Pencil /> Edit
            </Button>
            {can("site-visits") && !["Won", "Lost"].includes(e.stage) && (
              <Button variant="outline" size="sm" onClick={bookVisit} data-testid="book-site-visit">
                <CalendarPlus /> Book site visit
              </Button>
            )}
            {assign && (
              <Button variant="outline" size="sm" onClick={() => setAssigning(true)} data-testid="assign-button">
                <UserCog /> Assign
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="icon-sm" aria-label="More actions">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                {can("quotations") && (
                  <DropdownMenuItem onSelect={() => router.push(`/quotations/new?enquiry=${e.id}`)}>
                    <FilePlus2 /> Prepare quotation
                  </DropdownMenuItem>
                )}
                {e.stage === "Won" && !e.projectId && (
                  <DropdownMenuItem onSelect={doCreateProject}>
                    <FolderPlus /> Create project
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem onSelect={() => setUI({ newTask: { open: true, enquiryId: e.id } })}>
                  <ListPlus /> Create follow-up task
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                {e.stage !== "Lost" && (
                  <DropdownMenuItem onSelect={() => setLosing(true)}>
                    <ThumbsDown /> Mark as lost
                  </DropdownMenuItem>
                )}
                <DropdownMenuItem
                  onSelect={() => {
                    archive(e.id, !e.archived);
                    toast.success(e.archived ? "Enquiry restored" : "Enquiry archived");
                  }}
                >
                  {e.archived ? <ArchiveRestore /> : <Archive />} {e.archived ? "Restore" : "Archive"}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        )}
      </div>

      {next && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-brand/15 bg-brand/[0.035] px-4 py-2.5" data-testid="next-step">
          <ArrowRight className="size-4 text-highlight" />
          <p className="flex-1 text-sm text-slate-800">
            <span className="font-medium">Next step:</span> {next.text}
          </p>
          {next.action && canEdit && (
            <Button size="sm" onClick={next.action.onClick}>
              {next.action.label}
            </Button>
          )}
        </div>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          <QualificationPanel enquiry={e} canEdit={canEdit} />

          {/* Customer communication */}
          {canEdit && latest && (
            <Card ref={composerRef} data-testid="response-card">
              <CardHeader>
                <div>
                  <CardTitle>Customer response</CardTitle>
                  <p className="text-xs text-muted">{awaitingReply ? `Message sent ${fmtRelative(lastOut!.at)} — awaiting reply` : "AI-suggested response based on the latest assessment. Review and edit before sending."}</p>
                </div>
                {awaitingReply && (
                  <Button size="sm" variant="accent" onClick={doSimulate} disabled={extracting} data-testid="simulate-reply" title="Demonstration: adds a reply from the simulated customer, then OpenAI extracts the details">
                    {extracting ? <Loader2 className="animate-spin" /> : <Reply />} {extracting ? "Extracting with AI…" : "Simulate Customer Reply"}
                  </Button>
                )}
              </CardHeader>
              <CardContent>
                {extracted && (
                  <div className="mb-3 rounded-md border border-emerald-200 bg-emerald-50/70 p-3" data-testid="extracted-fields">
                    <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                      <Wand2 className="size-3.5" /> AI extracted {extracted.length} fields from the customer&apos;s reply and updated the enquiry
                    </p>
                    <ul className="mt-1.5 grid gap-x-4 gap-y-0.5 text-xs text-emerald-900 sm:grid-cols-2">
                      {extracted.map((x) => (
                        <li key={x} className="flex items-center gap-1.5">
                          <CheckCircle2 className="size-3 text-emerald-600" /> {x}
                        </li>
                      ))}
                    </ul>
                    <p className="mt-2 text-xs text-emerald-800">Re-run the AI assessment to update the qualification score.</p>
                  </div>
                )}
                <Composer
                  key={`${latest.id}-${composeKind ?? ""}-${msgs.length}`}
                  customerId={e.customerId}
                  enquiryId={e.id}
                  initialBody={awaitingReply ? "" : latest.draftMessage}
                  aiDrafted={!awaitingReply}
                  initialChannel={e.source === "WhatsApp" ? "WhatsApp" : "Email"}
                  autoKind={latest.missing.length ? "missing-info" : undefined}
                />
              </CardContent>
            </Card>
          )}

          {/* Allocation recommendation */}
          {latest && ["Ready for qualification approval", "Qualified", "Requires manual review"].includes(e.status) && alloc && (
            <Card data-testid="allocation-card">
              <CardHeader>
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Sparkles className="size-4 text-accent-brand" /> Department & project manager allocation {alloc.aiModel && !e.assignedPmId && <AIBadge model={alloc.aiModel} />}
                  </CardTitle>
                  <p className="text-xs text-muted">{e.assignedPmId ? "Current allocation" : "Recommendation — approve or change"}</p>
                </div>
                {e.assignedPmId && <Badge tone="green">Allocated</Badge>}
              </CardHeader>
              <CardContent className="grid gap-4 md:grid-cols-3">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Primary department</p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-slate-900" data-testid="primary-dept">
                    <Building2 className="size-4 text-slate-400" />
                    {(e.assignedPmId ? dep : departments.find((d) => d.id === alloc.dep.primary))?.name}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Supporting department</p>
                  <p className="mt-1 text-sm text-slate-800" data-testid="supporting-dept">
                    {(e.assignedPmId ? supDep : departments.find((d) => d.id === alloc.dep.supporting))?.name ?? "None required"}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Project manager</p>
                  <div className="mt-1" data-testid="recommended-pm">
                    <EmployeeAvatar id={e.assignedPmId ?? recPm?.employee.id} withName sub={e.assignedPmId ? "Assigned" : `Workload ${recPm?.workload.pct}% · ${recPm?.employee.availability}`} />
                  </div>
                </div>
                {!e.assignedPmId && (
                  <>
                    <ul className="space-y-1 text-xs text-slate-600 md:col-span-3">
                      {[...alloc.dep.reasons, ...(recPm?.reasons ?? [])].map((r) => (
                        <li key={r} className="flex gap-1.5">
                          <CheckCircle2 className="mt-0.5 size-3 shrink-0 text-emerald-600" />
                          {r}
                        </li>
                      ))}
                    </ul>
                    {assign && (
                      <div className="flex gap-2 md:col-span-3">
                        <Button
                          size="sm"
                          variant="success"
                          disabled={e.status !== "Qualified" && e.status !== "Ready for qualification approval"}
                          onClick={() => {
                            assignEnquiry(e.id, { departmentId: alloc.dep.primary, supportingDepartmentId: alloc.dep.supporting, pmId: recPm!.employee.id });
                            toast.success(`Allocated to ${recPm!.employee.name}`, { description: "Workload, calendar availability and pipeline updated." });
                          }}
                          data-testid="approve-allocation"
                        >
                          <CheckCircle2 /> Approve recommendation
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => setAssigning(true)}>
                          Change…
                        </Button>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList className="px-3">
                <TabsTrigger value="conversation">Conversation ({msgs.length + 1})</TabsTrigger>
                <TabsTrigger value="activity">Activity ({acts.length})</TabsTrigger>
                <TabsTrigger value="notes">Internal notes ({e.notes.length})</TabsTrigger>
                <TabsTrigger value="files">Photos & attachments ({e.attachments.length})</TabsTrigger>
              </TabsList>
              <TabsContent value="conversation" className="space-y-3 p-4">
                <div>
                  <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Original customer message</p>
                  <MessageBubble m={{ direction: "in", channel: e.source, body: e.message, at: e.receivedAt, status: "received" }} customerName={customer?.name} />
                </div>
                {msgs.map((m) => (
                  <MessageBubble key={m.id} m={m} customerName={customer?.name} />
                ))}
              </TabsContent>
              <TabsContent value="activity" className="p-4">
                <ActivityTimeline items={acts} />
              </TabsContent>
              <TabsContent value="notes" className="space-y-3 p-4">
                {canEdit && (
                  <div className="flex gap-2">
                    <Textarea value={note} onChange={(x) => setNote(x.target.value)} placeholder="Add an internal note…" className="min-h-14" data-testid="note-input" />
                    <Button
                      size="sm"
                      onClick={() => {
                        if (!note.trim()) return;
                        addNote(e.id, note.trim());
                        setNote("");
                        toast.success("Note added");
                      }}
                      data-testid="note-save"
                    >
                      Add
                    </Button>
                  </div>
                )}
                {e.notes.map((n) => (
                  <div key={n.id} className="rounded-md border border-amber-200 bg-amber-50/60 p-2.5">
                    <p className="whitespace-pre-line text-sm text-slate-800">{n.text}</p>
                    <p className="mt-1 text-[11px] text-muted">
                      {employees.find((x) => x.id === n.authorId)?.name} · {fmtDateTime(n.at)}
                    </p>
                  </div>
                ))}
                {!e.notes.length && <p className="text-center text-xs text-muted">No internal notes.</p>}
              </TabsContent>
              <TabsContent value="files" className="p-4">
                <AttachmentGrid items={e.attachments} />
              </TabsContent>
            </Tabs>
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
              <Link href={`/customers/${e.customerId}`} className="text-xs text-accent-brand hover:underline">
                Profile
              </Link>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <div className="flex items-center gap-3">
                <Avatar name={customer?.name ?? "?"} color="#64748b" size="md" />
                <div className="min-w-0">
                  <p className="font-medium">{customer?.name}</p>
                  <p className="text-xs text-muted">
                    {customer?.type}
                    {customer?.company ? ` · ${customer.company}` : ""}
                  </p>
                </div>
              </div>
              <p className="flex items-center gap-2 text-slate-700">
                <Phone className="size-3.5 text-slate-400" /> {customer?.phone}
              </p>
              <p className="flex items-center gap-2 truncate text-slate-700">
                <Mail className="size-3.5 text-slate-400" /> {customer?.email}
              </p>
            </CardContent>
          </Card>

          <Card data-testid="project-info">
            <CardHeader>
              <CardTitle>Project information</CardTitle>
              {canEdit && (
                <button className="cursor-pointer text-xs text-accent-brand hover:underline" onClick={() => setEditing(true)}>
                  Edit
                </button>
              )}
            </CardHeader>
            <CardContent className="divide-y divide-border py-1">
              <InfoRow label="Service" value={e.service} />
              <InfoRow label="Address" value={e.address ? `${e.address}${e.suburb ? `, ${e.suburb}` : ""}` : <Missing />} />
              <InfoRow label="Suburb" value={e.suburb ?? <Missing />} />
              <InfoRow label="Property type" value={e.propertyType ?? <Missing />} />
              <InfoRow label="Budget" value={e.budgetMin || e.budgetMax ? <span data-testid="info-budget">{budgetLabel(e.budgetMin, e.budgetMax)}</span> : <Missing />} />
              <InfoRow label="Preferred start" value={e.startDate ?? <Missing />} />
              <InfoRow label="Completion" value={e.completionTimeline ?? <Missing soft />} />
              <InfoRow label="Ownership" value={e.ownership ?? <Missing />} />
              <InfoRow label="Photographs" value={e.photos === "Yes" ? "Available" : e.photos === "No" ? "Not available" : <Missing />} />
              <InfoRow label="Building plans" value={e.plans === "Yes" ? "Available" : e.plans === "No" ? "Not currently available" : <Missing soft />} />
              {(/wall|structural|open[- ]plan/i.test(e.message) || e.structural) && <InfoRow label="Structural wall" value={e.structural ?? <Missing />} />}
              <InfoRow label="Estimated value" value={rand(e.estimatedValue)} />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assignment</CardTitle>
              {assign && (
                <button className="cursor-pointer text-xs text-accent-brand hover:underline" onClick={() => setAssigning(true)}>
                  Change
                </button>
              )}
            </CardHeader>
            <CardContent className="space-y-2.5 text-sm">
              <InfoRow label="Department" value={dep?.name ?? "—"} />
              <InfoRow label="Supporting" value={supDep?.name ?? "—"} />
              <div className="flex items-center justify-between">
                <span className="text-muted">Project manager</span>
                <EmployeeAvatar id={e.assignedPmId} withName size="xs" />
              </div>
              <div className="rounded-md bg-slate-50 px-3 py-2">
                <p className="text-[11px] uppercase tracking-wide text-muted">Next action</p>
                <p className="text-sm text-slate-800" data-testid="next-action">
                  {e.nextAction}
                </p>
                {e.nextActionDue && <p className={cn("text-xs", new Date(e.nextActionDue) < new Date() ? "text-red-600" : "text-muted")}>Due {fmtDate(e.nextActionDue)}</p>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Linked records</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              {visits.map((v) => (
                <Link key={v.id} href={`/site-visits/${v.id}`} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2 hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="block text-xs text-muted">Site visit</span>
                    <span className="block truncate">{fmtDateTime(v.start)}</span>
                  </span>
                  <StatusBadge status={v.status} />
                </Link>
              ))}
              {quotes.map((q) => (
                <Link key={q.id} href={`/quotations/${q.id}`} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2 hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="block text-xs text-muted">Quotation {q.ref}</span>
                    <span className="tabular block">{rand(quoteTotals(q, vatRate).total)}</span>
                  </span>
                  <StatusBadge status={q.status} />
                </Link>
              ))}
              {project && (
                <Link href={`/projects/${project.id}`} className="flex items-center justify-between gap-2 rounded-md border border-border px-2.5 py-2 hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="block text-xs text-muted">Project {project.ref}</span>
                    <span className="block truncate">{project.name}</span>
                  </span>
                  <StatusBadge status={project.status} />
                </Link>
              )}
              {!visits.length && !quotes.length && !project && <p className="text-xs text-muted">No site visits, quotations or projects yet.</p>}
            </CardContent>
          </Card>

          {e.assessments.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Qualification history</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {[...e.assessments].reverse().map((a) => (
                  <div key={a.id} className="flex items-center gap-2 text-xs">
                    <ScorePill score={a.score} />
                    <span className="flex-1 text-slate-700">{a.status}</span>
                    <span className="text-muted">{fmtRelative(a.at)}</span>
                  </div>
                ))}
                {e.overrides.map((o, i) => (
                  <div key={i} className="rounded border border-violet-200 bg-violet-50/60 p-2 text-xs text-violet-900">
                    Override: {o.fromStatus} → {o.toStatus}
                    <br />
                    <span className="text-violet-700">“{o.reason}”</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      {editing && <EditEnquiryDialog enquiry={e} onClose={() => setEditing(false)} />}
      {assigning && <AssignDialog enquiryId={e.id} onClose={() => setAssigning(false)} />}
      {losing && <LostDialog enquiry={e} onClose={() => setLosing(false)} />}
    </div>
  );
}

function Missing({ soft }: { soft?: boolean }) {
  return <span className={soft ? "text-slate-400" : "text-red-600"}>{soft ? "Not provided" : "Missing"}</span>;
}
