"use client";
import { use, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, BellRing, Check, CircleCheck, Eye, FileOutput, FolderKanban, History, Printer, RotateCcw, Save, Send, ShieldCheck, ThumbsDown, UserCog,
} from "lucide-react";
import { toast } from "sonner";
import type { Quotation, QuotationStatus } from "@/lib/types";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { quoteTotals } from "@/lib/engines/quotation";
import { ROLE_LABEL } from "@/lib/data/settings";
import { LOST_REASONS } from "@/lib/data/reference";
import { Button, Card, CardContent, CardHeader, CardTitle, Field, NativeSelect, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/overlays";
import { DemoTag, EmployeeAvatar, EmptyState, InfoRow, StatusBadge } from "@/components/shared";
import { QuoteBuilder, type QuoteDraft } from "@/components/quotes/quote-builder";
import { QuoteDocument } from "@/components/quotes/quote-document";
import { cn, fmtDate, fmtDateTime, rand } from "@/lib/utils";

const FLOW: QuotationStatus[] = ["Draft", "Awaiting internal approval", "Approved", "Sent", "Viewed", "Accepted"];

export default function QuotationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const q = useApp((s) => s.quotations.find((x) => x.id === id));
  if (!q) return <EmptyState title="Quotation not found" description="It may have been removed or the demo data was reset." action={<Button onClick={() => router.push("/quotations")}>Back to quotations</Button>} />;
  return <QuotationView key={`${q.id}-${q.revisions.length}`} q={q} />;
}

function QuotationView({ q }: { q: Quotation }) {
  const router = useRouter();
  const customer = useApp((s) => s.customers.find((c) => c.id === q.customerId));
  const enquiry = useApp((s) => (q.enquiryId ? s.enquiries.find((e) => e.id === q.enquiryId) : undefined));
  const vatRate = useApp((s) => s.settings.finance.vatRate);
  const signature = useApp((s) => s.settings.comms.signature);
  const role = useApp((s) => s.session.role);
  const { approveQuotes, can } = usePermissions();
  const updateQuotation = useApp((s) => s.updateQuotation);
  const setQuoteStatus = useApp((s) => s.setQuoteStatus);
  const followUpQuote = useApp((s) => s.followUpQuote);
  const switchRole = useApp((s) => s.switchRole);
  const sendMessage = useApp((s) => s.sendMessage);
  const createProjectFromEnquiry = useApp((s) => s.createProjectFromEnquiry);

  const [draft, setDraft] = useState<QuoteDraft>(() => ({
    title: q.title, customerId: q.customerId, enquiryId: q.enquiryId, siteAddress: q.siteAddress, lines: q.lines, markupPct: q.markupPct, discountPct: q.discountPct, includeVat: q.includeVat, notes: q.notes, terms: q.terms, aiDrafted: q.aiDrafted,
  }));
  const [preview, setPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [declining, setDeclining] = useState(false);
  const editable = q.status === "Draft";
  const dirty = JSON.stringify(draft) !== JSON.stringify({ title: q.title, customerId: q.customerId, enquiryId: q.enquiryId, siteAddress: q.siteAddress, lines: q.lines, markupPct: q.markupPct, discountPct: q.discountPct, includeVat: q.includeVat, notes: q.notes, terms: q.terms, aiDrafted: q.aiDrafted });
  const t = quoteTotals(q, vatRate);
  const expired = new Date(q.validUntil) < new Date() && ["Sent", "Viewed"].includes(q.status);

  const save = (note = "Line items and pricing updated") => {
    updateQuotation(q.id, { ...draft }, note);
    toast.success("Quotation saved", { description: `New total ${rand(quoteTotals(draft, vatRate).total)}` });
  };
  const status = (s: QuotationStatus, msg: string, note?: string) => {
    if (dirty && editable) updateQuotation(q.id, { ...draft }, "Changes saved");
    setQuoteStatus(q.id, s, note);
    toast.success(msg);
  };
  const createProject = () => {
    if (!enquiry) return toast.error("This quotation is not linked to an enquiry");
    const pid = createProjectFromEnquiry(enquiry.id);
    if (pid) {
      toast.success("Project created", { description: "Customer, scope, quotation, site assessment, documents and communications transferred." });
      router.push(`/projects/${pid}`);
    }
  };

  const step = q.status === "Declined" || q.status === "Expired" ? -1 : FLOW.indexOf(q.status);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <Link href="/quotations" className="mb-2 inline-flex items-center gap-1 text-xs text-muted hover:text-slate-900">
            <ArrowLeft className="size-3" /> Quotations
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight">{q.ref}</h1>
            <StatusBadge status={q.status} />
            {q.aiDrafted && <DemoTag>AI draft</DemoTag>}
            {expired && <StatusBadge status="Expired" />}
          </div>
          <p className="mt-1 text-sm text-muted">
            {q.title} · {customer?.name} · valid until {fmtDate(q.validUntil)}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" onClick={() => setPreview(true)} data-testid="preview-quote">
            <Eye /> Preview
          </Button>
          <Button variant="outline" size="sm" asChild>
            <a href={`/print/quotation/${q.id}`} target="_blank" rel="noreferrer">
              <Printer /> Print / PDF
            </a>
          </Button>
          {editable && dirty && (
            <Button variant="outline" size="sm" onClick={() => save()} data-testid="save-quote-changes">
              <Save /> Save changes
            </Button>
          )}
          {q.status === "Draft" && (
            <Button variant="accent" size="sm" disabled={!draft.lines.length} onClick={() => status("Awaiting internal approval", "Submitted for internal approval")} data-testid="submit-approval">
              <ShieldCheck /> Submit for approval
            </Button>
          )}
          {q.status === "Awaiting internal approval" && approveQuotes && (
            <>
              <Button variant="ghost" size="sm" onClick={() => status("Draft", "Returned to draft", "Returned to draft for changes")}>
                <RotateCcw /> Return to draft
              </Button>
              <Button variant="success" size="sm" onClick={() => status("Approved", "Quotation approved")} data-testid="approve-quote">
                <Check /> Approve
              </Button>
            </>
          )}
          {q.status === "Approved" && (
            <Button variant="accent" size="sm" onClick={() => setSending(true)} data-testid="send-quote">
              <Send /> Send to customer
            </Button>
          )}
          {(q.status === "Sent" || q.status === "Viewed") && (
            <>
              <Button variant="outline" size="sm" onClick={() => (followUpQuote(q.id), toast.success("Follow-up sent (simulated)"))}>
                <BellRing /> Follow up
              </Button>
              {q.status === "Sent" && (
                <Button variant="outline" size="sm" onClick={() => status("Viewed", "Customer viewed the quotation (simulated)")} data-testid="simulate-viewed">
                  <Eye /> Simulate viewed
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={() => setDeclining(true)}>
                <ThumbsDown /> Simulate decline
              </Button>
              <Button variant="success" size="sm" onClick={() => status("Accepted", "Quotation accepted by customer (simulated)")} data-testid="simulate-accept">
                <CircleCheck /> Simulate acceptance
              </Button>
            </>
          )}
          {q.status === "Accepted" &&
            (q.projectId || enquiry?.projectId ? (
              <Button variant="accent" size="sm" asChild>
                <Link href={`/projects/${q.projectId ?? enquiry?.projectId}`}>
                  <FolderKanban /> Open project
                </Link>
              </Button>
            ) : (
              can("projects") && (
                <Button variant="accent" size="sm" onClick={createProject} data-testid="create-project">
                  <FolderKanban /> Create Project
                </Button>
              )
            ))}
          {(q.status === "Declined" || q.status === "Expired") && (
            <Button variant="outline" size="sm" onClick={() => status("Draft", "Revision opened", "Revision opened — returned to draft")}>
              <RotateCcw /> Revise quotation
            </Button>
          )}
        </div>
      </div>

      {/* lifecycle */}
      <Card>
        <CardContent className="py-3">
          <ol className="flex flex-wrap items-center gap-y-2 text-xs">
            {FLOW.map((s, i) => (
              <li key={s} className="flex items-center">
                <span className={cn("flex items-center gap-1.5 rounded-full px-2.5 py-1 font-medium", i < step && "text-emerald-700", i === step && "bg-brand text-white", i > step && "text-slate-400")}>
                  {i < step ? <Check className="size-3" /> : <span className="tabular">{i + 1}</span>}
                  {s === "Awaiting internal approval" ? "Approval" : s}
                </span>
                {i < FLOW.length - 1 && <span className={cn("mx-1 h-px w-6", i < step ? "bg-emerald-300" : "bg-slate-200")} />}
              </li>
            ))}
            {step === -1 && <li className="ml-3"><StatusBadge status={q.status} /></li>}
          </ol>
        </CardContent>
      </Card>

      {q.status === "Awaiting internal approval" && !approveQuotes && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <ShieldCheck className="size-4 shrink-0" />
          <p className="flex-1">
            Awaiting approval by the Managing Director. Your role ({ROLE_LABEL[role]}) can prepare quotations but cannot approve them.
          </p>
          <Button size="sm" variant="outline" onClick={() => (switchRole("director"), toast.success("Switched to Managing Director (demo role switch)"))} data-testid="switch-director">
            <UserCog /> Switch to Managing Director
          </Button>
        </div>
      )}
      {!editable && ["Awaiting internal approval", "Approved", "Sent", "Viewed"].includes(q.status) && (
        <p className="text-xs text-muted">This quotation is locked while in “{q.status}”. {approveQuotes || q.status === "Awaiting internal approval" ? "Return it to draft to make changes." : ""}</p>
      )}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <QuoteBuilder draft={draft} onChange={setDraft} readOnly={!editable} enquiry={editable ? enquiry : undefined} />
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              <InfoRow label="Customer" value={customer ? <Link className="text-accent-brand hover:underline" href={`/customers/${customer.id}`}>{customer.name}</Link> : "—"} />
              {enquiry && <InfoRow label="Enquiry" value={<Link className="text-accent-brand hover:underline" href={`/enquiries/${enquiry.id}`}>{enquiry.ref}</Link>} />}
              <InfoRow label="Prepared by" value={<EmployeeAvatar id={q.preparedById} withName size="xs" />} />
              <InfoRow label="Created" value={fmtDate(q.createdAt)} />
              {q.sentAt && <InfoRow label="Sent" value={fmtDateTime(q.sentAt)} />}
              {q.viewedAt && <InfoRow label="Viewed" value={fmtDateTime(q.viewedAt)} />}
              {q.decidedAt && <InfoRow label="Decided" value={fmtDateTime(q.decidedAt)} />}
              {q.lastFollowUpAt && <InfoRow label="Last follow-up" value={fmtDateTime(q.lastFollowUpAt)} />}
              <InfoRow label="Total (incl. VAT)" value={<span className="font-semibold">{rand(t.total)}</span>} />
              <InfoRow label="Gross margin" value={`${t.marginPct.toFixed(1)}%`} />
              {q.projectId && <InfoRow label="Project" value={<Link className="text-accent-brand hover:underline" href={`/projects/${q.projectId}`}>Open project</Link>} />}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="size-4 text-slate-400" /> Revision history
              </CardTitle>
            </CardHeader>
            <CardContent>
              <ol className="relative space-y-3 border-l border-border pl-4">
                {[...q.revisions].reverse().map((r, i) => (
                  <li key={i} className="relative text-xs">
                    <span className="absolute -left-[21px] top-1 size-2.5 rounded-full border-2 border-white bg-slate-300 ring-1 ring-slate-200" />
                    <p className="font-medium text-slate-800">{r.note}</p>
                    <p className="text-muted">
                      {fmtDateTime(r.at)} · <span className="tabular">{rand(r.total)}</span>
                    </p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent size="xl">
          <DialogHeader title={`Preview — ${q.ref}`} description="Customer-facing layout. Internal cost and margin are never shown." />
          <DialogBody className="max-h-[70vh] overflow-y-auto bg-slate-100 p-4 scrollbar-thin">
            <div className="rounded-md border border-border bg-white shadow-sm">
              <QuoteDocument quote={{ ...q, ...draft }} customer={customer} />
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setPreview(false)}>
              Close
            </Button>
            <Button asChild>
              <a href={`/print/quotation/${q.id}`} target="_blank" rel="noreferrer">
                <FileOutput /> Print / Save as PDF
              </a>
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {sending && (
        <SendDialog
          q={q}
          name={customer?.name ?? ""}
          signature={signature}
          onClose={() => setSending(false)}
          onSend={(channel, body) => {
            sendMessage({ customerId: q.customerId, enquiryId: q.enquiryId, channel, subject: `Quotation ${q.ref} — ${q.title}`, body });
            setQuoteStatus(q.id, "Sent");
            toast.success(`Quotation sent by ${channel} (simulated)`, { description: "No real message was sent." });
            setSending(false);
          }}
        />
      )}
      {declining && (
        <DeclineDialog
          onClose={() => setDeclining(false)}
          onConfirm={(reason) => {
            setQuoteStatus(q.id, "Declined", `Declined by customer — ${reason}`);
            toast("Quotation declined", { description: reason });
            setDeclining(false);
          }}
        />
      )}
    </div>
  );
}

function SendDialog({ q, name, signature, onClose, onSend }: { q: Quotation; name: string; signature: string; onClose: () => void; onSend: (c: "Email" | "WhatsApp", body: string) => void }) {
  const [channel, setChannel] = useState<"Email" | "WhatsApp">("Email");
  const vatRate = useApp((s) => s.settings.finance.vatRate);
  const total = useMemo(() => quoteTotals(q, vatRate).total, [q, vatRate]);
  const [body, setBody] = useState(
    `Dear ${name.split(" ")[0]},\n\nThank you for the opportunity to quote on your ${q.title.toLowerCase()}. Please find attached quotation ${q.ref} for ${rand(total)} (incl. VAT), valid until ${fmtDate(q.validUntil)}.\n\nWe would be happy to walk you through the quotation or answer any questions.\n\n${signature}`,
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader title="Send quotation" description="Simulated delivery — no real message is sent." />
        <DialogBody className="space-y-3">
          <Field label="Channel">
            <NativeSelect value={channel} onChange={(e) => setChannel(e.target.value as typeof channel)}>
              <option>Email</option>
              <option>WhatsApp</option>
            </NativeSelect>
          </Field>
          <Field label="Message">
            <Textarea rows={9} value={body} onChange={(e) => setBody(e.target.value)} />
          </Field>
          <p className="text-xs text-muted">Attachment: {q.ref}.pdf</p>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="accent" onClick={() => onSend(channel, body)} data-testid="confirm-send-quote">
            <Send /> Send (simulated)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DeclineDialog({ onClose, onConfirm }: { onClose: () => void; onConfirm: (r: string) => void }) {
  const [reason, setReason] = useState(LOST_REASONS[0]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader title="Simulate customer decline" description="The linked enquiry will move to Lost with this reason." />
        <DialogBody>
          <Field label="Reason">
            <NativeSelect value={reason} onChange={(e) => setReason(e.target.value)}>
              {LOST_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </NativeSelect>
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="destructive" onClick={() => onConfirm(reason)}>
            Record decline
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
