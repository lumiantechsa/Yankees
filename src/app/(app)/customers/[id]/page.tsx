"use client";
import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, CalendarPlus, FilePlus2, Inbox, Mail, MapPin, MessageSquarePlus, Pencil, Phone, Plus } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { quoteTotals } from "@/lib/engines/quotation";
import { isOverdue } from "@/lib/engines/metrics";
import { CustomerForm, NewEnquiryForm, findDuplicates } from "@/components/dialogs/quick-create";
import { Button, Card, CardContent, CardHeader, CardTitle, Textarea } from "@/components/ui/primitives";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { ActivityTimeline, AttachmentGrid, Avatar, Badge, EmployeeAvatar, EmptyState, InfoRow, Kpi, ScorePill, StatusBadge } from "@/components/shared";
import { Composer, MessageBubble } from "@/components/comms/composer";
import { fmtDate, fmtDateTime, rand, randCompact } from "@/lib/utils";

export default function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const c = useApp((s) => s.customers.find((x) => x.id === id));
  const customers = useApp((s) => s.customers);
  const allEnq = useApp((s) => s.enquiries);
  const allApt = useApp((s) => s.appointments);
  const allQuotes = useApp((s) => s.quotations);
  const allProjects = useApp((s) => s.projects);
  const allComms = useApp((s) => s.communications);
  const allTasks = useApp((s) => s.tasks);
  const activities = useApp((s) => s.activities);
  const vatRate = useApp((s) => s.settings.finance.vatRate);
  const addCustomerNote = useApp((s) => s.addCustomerNote);
  const simulateGenericReply = useApp((s) => s.simulateGenericReply);
  const employees = useApp((s) => s.employees);
  const setUI = useUI((s) => s.set);
  const [editing, setEditing] = useState(false);
  const [newEnq, setNewEnq] = useState(false);
  const [note, setNote] = useState("");
  const [composerKey, setComposerKey] = useState(0);

  const enquiries = useMemo(() => allEnq.filter((e) => e.customerId === id), [allEnq, id]);
  const visits = useMemo(() => allApt.filter((a) => a.customerId === id).sort((a, b) => b.start.localeCompare(a.start)), [allApt, id]);
  const quotes = useMemo(() => allQuotes.filter((q) => q.customerId === id), [allQuotes, id]);
  const projects = useMemo(() => allProjects.filter((p) => p.customerId === id), [allProjects, id]);
  const comms = useMemo(() => allComms.filter((m) => m.customerId === id).sort((a, b) => a.at.localeCompare(b.at)), [allComms, id]);
  const history = useMemo(() => activities.filter((a) => a.refs.some((r) => r.id === id || enquiries.some((e) => e.id === r.id) || projects.some((p) => p.id === r.id))), [activities, id, enquiries, projects]);
  const dupes = useMemo(() => (c ? findDuplicates(customers.filter((x) => x.id !== c.id), c) : []), [customers, c]);

  if (!c) return <EmptyState title="Customer not found" action={<Button onClick={() => router.push("/customers")}>Back to customers</Button>} />;

  const documents = [...c.documents, ...enquiries.flatMap((e) => e.attachments), ...projects.flatMap((p) => p.documents)];
  const actions = [
    ...enquiries.filter((e) => !e.archived && !["Won", "Lost"].includes(e.stage)).map((e) => ({ text: `${e.nextAction} — ${e.ref}`, due: e.nextActionDue, overdue: isOverdue(e), href: `/enquiries/${e.id}` })),
    ...quotes.filter((q) => ["Sent", "Viewed"].includes(q.status)).map((q) => ({ text: `Follow up quotation ${q.ref}`, due: q.lastFollowUpAt ?? q.sentAt, overdue: false, href: `/quotations/${q.id}` })),
    ...allTasks.filter((t) => t.status !== "Done" && projects.some((p) => p.id === t.projectId)).slice(0, 5).map((t) => ({ text: t.title, due: t.dueDate, overdue: new Date(t.dueDate) < new Date(), href: `/projects/${t.projectId}?tab=tasks` })),
  ];
  const lifetime = projects.reduce((a, p) => a + p.contractValue, 0);

  return (
    <div className="space-y-5">
      <Link href="/customers" className="inline-flex items-center gap-1 text-xs text-muted hover:text-slate-900">
        <ArrowLeft className="size-3" /> Customers
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={c.name} size="lg" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight" data-testid="customer-name">{c.name}</h1>
              <Badge tone={c.type === "Commercial" ? "violet" : "sky"}>{c.type}</Badge>
            </div>
            <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
              {c.company && <span>{c.company}</span>}
              <span className="inline-flex items-center gap-1"><Mail className="size-3.5" /> {c.email}</span>
              <span className="inline-flex items-center gap-1"><Phone className="size-3.5" /> {c.phone}</span>
              <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" /> {c.address}, {c.suburb}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
            <Pencil /> Edit
          </Button>
          <Button variant="outline" size="sm" onClick={() => setUI({ newAppointment: { open: true, draft: { type: "Customer consultation", customerId: c.id, location: `${c.address}, ${c.suburb}`, title: `Consultation — ${c.name}` } } })}>
            <CalendarPlus /> Schedule
          </Button>
          <Button variant="outline" size="sm" asChild>
            <Link href="/quotations/new">
              <FilePlus2 /> Quotation
            </Link>
          </Button>
          <Button variant="accent" size="sm" onClick={() => setNewEnq(true)}>
            <Plus /> New enquiry
          </Button>
        </div>
      </div>

      {dupes.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm text-amber-900">
          <AlertTriangle className="size-4" /> Possible duplicate of{" "}
          {dupes.map((d) => (
            <Link key={d.id} href={`/customers/${d.id}`} className="font-medium underline">
              {d.name}
            </Link>
          ))}{" "}
          — matching contact details. Review before creating new records.
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Enquiries" value={enquiries.length} />
        <Kpi label="Site visits" value={visits.filter((v) => v.type === "Site visit").length} />
        <Kpi label="Quotations" value={quotes.length} sub={quotes.length ? `${quotes.filter((q) => q.status === "Accepted").length} accepted` : undefined} />
        <Kpi label="Projects" value={projects.length} sub={`${projects.filter((p) => p.status !== "Completed").length} active`} />
        <Kpi label="Lifetime project value" value={lifetime ? randCompact(lifetime) : "—"} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Tabs defaultValue="enquiries">
          <TabsList className="flex-wrap">
            <TabsTrigger value="enquiries">Enquiries ({enquiries.length})</TabsTrigger>
            <TabsTrigger value="visits">Visits ({visits.length})</TabsTrigger>
            <TabsTrigger value="quotes">Quotations ({quotes.length})</TabsTrigger>
            <TabsTrigger value="projects">Projects ({projects.length})</TabsTrigger>
            <TabsTrigger value="comms">Communications ({comms.length})</TabsTrigger>
            <TabsTrigger value="documents">Documents ({documents.length})</TabsTrigger>
            <TabsTrigger value="activity">Activity</TabsTrigger>
          </TabsList>
          <TabsContent value="enquiries">
            <ListCard empty="No enquiries for this customer.">
              {enquiries.map((e) => (
                <Row key={e.id} href={`/enquiries/${e.id}`} title={`${e.ref} · ${e.service}`} sub={`Received ${fmtDate(e.receivedAt)} · ${e.nextAction}`}>
                  <ScorePill score={e.score} />
                  <StatusBadge status={e.stage} />
                </Row>
              ))}
            </ListCard>
          </TabsContent>
          <TabsContent value="visits">
            <ListCard empty="No appointments for this customer.">
              {visits.map((v) => (
                <Row key={v.id} href={v.type === "Site visit" ? `/site-visits/${v.id}` : "/calendar"} title={`${v.type} — ${fmtDateTime(v.start)}`} sub={v.location}>
                  <StatusBadge status={v.status} />
                </Row>
              ))}
            </ListCard>
          </TabsContent>
          <TabsContent value="quotes">
            <ListCard empty="No quotations yet.">
              {quotes.map((q) => (
                <Row key={q.id} href={`/quotations/${q.id}`} title={`${q.ref} · ${q.title}`} sub={`Created ${fmtDate(q.createdAt)}`}>
                  <span className="tabular text-sm font-medium">{rand(quoteTotals(q, vatRate).total)}</span>
                  <StatusBadge status={q.status} />
                </Row>
              ))}
            </ListCard>
          </TabsContent>
          <TabsContent value="projects">
            <ListCard empty="No projects yet.">
              {projects.map((p) => (
                <Row key={p.id} href={`/projects/${p.id}`} title={`${p.ref} · ${p.name}`} sub={`${fmtDate(p.startDate)} – ${fmtDate(p.endDate)} · ${employees.find((e) => e.id === p.pmId)?.name}`}>
                  <span className="tabular text-sm">{rand(p.contractValue)}</span>
                  <StatusBadge status={p.status} />
                </Row>
              ))}
            </ListCard>
          </TabsContent>
          <TabsContent value="comms">
            <div className="grid gap-4 2xl:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Conversation</CardTitle>
                  <Button size="xs" variant="ghost" onClick={() => (simulateGenericReply(c.id), toast.success("Customer reply simulated"))}>
                    Simulate reply
                  </Button>
                </CardHeader>
                <CardContent className="max-h-[480px] space-y-3 overflow-y-auto scrollbar-thin">
                  {comms.length ? comms.map((m) => <MessageBubble key={m.id} m={m} customerName={c.name} />) : <p className="py-6 text-center text-sm text-muted">No messages yet.</p>}
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <MessageSquarePlus className="size-4 text-slate-400" /> New message
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Composer key={composerKey} customerId={c.id} onSent={() => setComposerKey((k) => k + 1)} />
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          <TabsContent value="documents">
            <Card>
              <CardContent className="pt-4">{documents.length ? <AttachmentGrid items={documents} /> : <p className="py-6 text-center text-sm text-muted">No documents or photographs.</p>}</CardContent>
            </Card>
          </TabsContent>
          <TabsContent value="activity">
            <Card>
              <CardContent className="pt-4">
                <ActivityTimeline items={history} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Outstanding actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {actions.length ? (
                actions.map((a, i) => (
                  <Link key={i} href={a.href} className="block rounded-md border border-border px-3 py-2 text-sm hover:bg-slate-50">
                    <p className={a.overdue ? "font-medium text-red-700" : "text-slate-800"}>{a.text}</p>
                    {a.due && <p className="text-[11px] text-muted">{a.overdue ? "Overdue · " : ""}{fmtDate(a.due)}</p>}
                  </Link>
                ))
              ) : (
                <p className="text-sm text-muted">Nothing outstanding.</p>
              )}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <InfoRow label="Customer since" value={fmtDate(c.createdAt)} />
              <InfoRow label="Type" value={c.type} />
              <InfoRow label="Suburb" value={c.suburb} />
              <InfoRow label="Assigned PM" value={<EmployeeAvatar id={enquiries.find((e) => e.assignedPmId)?.assignedPmId} withName size="xs" />} />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Notes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Add an internal note…" />
                <Button
                  size="sm"
                  className="self-end"
                  disabled={!note.trim()}
                  onClick={() => {
                    addCustomerNote(c.id, note.trim());
                    setNote("");
                    toast.success("Note added");
                  }}
                >
                  Add
                </Button>
              </div>
              {[...c.notes].reverse().map((n) => (
                <div key={n.id} className="rounded-md bg-slate-50 p-2.5 text-sm">
                  <p className="whitespace-pre-line text-slate-700">{n.text}</p>
                  <p className="mt-1 text-[11px] text-muted">
                    {employees.find((e) => e.id === n.authorId)?.name} · {fmtDateTime(n.at)}
                  </p>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      {editing && <CustomerForm existing={c} onClose={() => setEditing(false)} />}
      {newEnq && <NewEnquiryForm customerId={c.id} onClose={() => setNewEnq(false)} />}
    </div>
  );
}

function ListCard({ children, empty }: { children: React.ReactNode; empty: string }) {
  const has = Array.isArray(children) ? children.length > 0 : Boolean(children);
  return <Card>{has ? <div className="divide-y divide-border">{children}</div> : <EmptyState icon={Inbox} title={empty} />}</Card>;
}

function Row({ href, title, sub, children }: { href: string; title: string; sub: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{title}</p>
        <p className="truncate text-[11px] text-muted">{sub}</p>
      </div>
      {children}
    </Link>
  );
}
