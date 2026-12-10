"use client";
import { useState } from "react";
import { Mail, MessageCircle, Send, Sparkles, StickyNote, ChevronDown, Phone } from "lucide-react";
import { toast } from "sonner";
import type { Channel } from "@/lib/types";
import { useApp } from "@/lib/store";
import { draftFromTemplate, suggestDraftKind, type DraftKind } from "@/lib/engines/communications";
import { Button, Input, NativeSelect, Textarea } from "@/components/ui/primitives";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger, Segmented } from "@/components/ui/overlays";
import { DemoTag } from "@/components/shared";

const KIND_LABEL: Record<DraftKind, string> = {
  acknowledgement: "Initial enquiry acknowledgement",
  "missing-info": "Request for missing information",
  "visit-confirmation": "Site visit confirmation",
  "quote-follow-up": "Quotation follow-up",
  "progress-update": "Project progress update",
  completion: "Project completion notification",
  custom: "Custom",
};

export function Composer({
  customerId,
  enquiryId,
  projectId,
  initialBody = "",
  initialChannel = "Email",
  aiDrafted = false,
  autoKind,
  onSent,
  compact,
}: {
  customerId: string;
  enquiryId?: string;
  projectId?: string;
  initialBody?: string;
  initialChannel?: Channel;
  aiDrafted?: boolean;
  autoKind?: DraftKind;
  onSent?: () => void;
  compact?: boolean;
}) {
  const sendMessage = useApp((s) => s.sendMessage);
  const customer = useApp((s) => s.customers.find((c) => c.id === customerId));
  const enquiry = useApp((s) => s.enquiries.find((e) => e.id === enquiryId));
  const project = useApp((s) => s.projects.find((p) => p.id === projectId));
  const quotations = useApp((s) => s.quotations);
  const appointments = useApp((s) => s.appointments);
  const employees = useApp((s) => s.employees);
  const settings = useApp((s) => s.settings);
  const [channel, setChannel] = useState<Channel>(initialChannel);
  const [body, setBody] = useState(initialBody);
  const [subject, setSubject] = useState(enquiry ? `Your ${enquiry.service.toLowerCase()} enquiry (${enquiry.ref})` : project ? `${project.name} — update` : "");
  const [isAi, setIsAi] = useState(aiDrafted);
  const [followUp, setFollowUp] = useState(enquiry ? String(settings.comms.followUpDays) : "0");

  const ctx = () => {
    const quotation = [...quotations].reverse().find((q) => (enquiryId && q.enquiryId === enquiryId) || (projectId && q.projectId === projectId));
    const appointment = appointments.find((a) => ((enquiryId && a.enquiryId === enquiryId) || (projectId && a.projectId === projectId)) && ["Scheduled", "Confirmed"].includes(a.status) && new Date(a.start) > new Date());
    const pmId = enquiry?.assignedPmId ?? project?.pmId;
    return { customer, enquiry, project, quotation, appointment, settings, pmName: employees.find((e) => e.id === pmId)?.name };
  };

  const draft = (kind?: DraftKind) => {
    const c = ctx();
    const k = kind ?? autoKind ?? suggestDraftKind(c);
    const latest = enquiry?.assessments[enquiry.assessments.length - 1];
    const text = k === "missing-info" && latest ? latest.draftMessage : draftFromTemplate(k, c);
    setBody(text);
    setIsAi(true);
    toast.message("AI draft generated", { description: `${KIND_LABEL[k]} — review before sending.` });
  };

  const send = () => {
    if (!body.trim()) return toast.error("Message is empty.");
    sendMessage({ customerId, enquiryId, projectId, channel, subject: channel === "Email" ? subject : undefined, body: body.trim(), aiDrafted: isAi, followUpDays: Number(followUp) || undefined });
    toast.success(channel === "Internal" ? "Internal note saved" : `${channel} sent (simulated)`, { description: channel === "Internal" ? undefined : "Recorded in the customer timeline. No real message was sent." });
    setBody("");
    setIsAi(false);
    onSent?.();
  };

  return (
    <div className="space-y-2.5" data-testid="composer">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented
          value={channel}
          onChange={setChannel}
          options={[
            { value: "Email", label: <><Mail /> Email</> },
            { value: "WhatsApp", label: <><MessageCircle /> WhatsApp</> },
            { value: "Phone", label: <><Phone /> Call log</> },
            { value: "Internal", label: <><StickyNote /> Internal</> },
          ]}
        />
        {isAi && <DemoTag>AI draft · review before sending</DemoTag>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="xs" className="ml-auto" data-testid="ai-draft">
              <Sparkles className="text-accent-brand" /> AI Draft Response <ChevronDown />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64">
            <DropdownMenuItem onSelect={() => draft()}>
              <Sparkles /> Suggest best response
            </DropdownMenuItem>
            <DropdownMenuLabel>Templates</DropdownMenuLabel>
            {(Object.keys(KIND_LABEL) as DraftKind[])
              .filter((k) => k !== "custom")
              .map((k) => (
                <DropdownMenuItem key={k} onSelect={() => draft(k)}>
                  {KIND_LABEL[k]}
                </DropdownMenuItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      {channel === "Email" && <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" aria-label="Subject" />}
      <Textarea
        value={body}
        onChange={(e) => {
          setBody(e.target.value);
        }}
        className={compact ? "min-h-24" : "min-h-40 leading-relaxed"}
        placeholder={channel === "Internal" ? "Add an internal note visible to staff only…" : channel === "Phone" ? "Summary of the telephone conversation…" : `Message to ${customer?.name ?? "customer"}…`}
        data-testid="composer-body"
      />
      <div className="flex flex-wrap items-center gap-2">
        {channel !== "Internal" && channel !== "Phone" && (
          <label className="flex items-center gap-2 text-xs text-slate-600">
            Follow-up reminder
            <NativeSelect value={followUp} onChange={(e) => setFollowUp(e.target.value)} className="h-7 w-28 text-xs">
              <option value="0">None</option>
              <option value="1">In 1 day</option>
              <option value="2">In 2 days</option>
              <option value="5">In 5 days</option>
            </NativeSelect>
          </label>
        )}
        <span className="ml-auto text-[11px] text-slate-400">{channel === "Internal" ? "Visible to staff only" : "Simulated — no external message is sent"}</span>
        <Button onClick={send} size="sm" data-testid="composer-send">
          <Send /> {channel === "Internal" ? "Save note" : channel === "Phone" ? "Log call" : "Send"}
        </Button>
      </div>
    </div>
  );
}

export function MessageBubble({ m, customerName }: { m: { direction: string; channel: string; body: string; at: string; subject?: string; aiDrafted?: boolean; authorId?: string; status: string }; customerName?: string }) {
  const employees = useApp((s) => s.employees);
  const out = m.direction === "out";
  const internal = m.direction === "internal";
  const author = out || internal ? (employees.find((e) => e.id === m.authorId)?.name ?? "Staff") : customerName;
  return (
    <div className={`flex ${out ? "justify-end" : "justify-start"}`}>
      <div className={`max-w-[85%] rounded-lg border px-3 py-2 ${internal ? "border-amber-200 bg-amber-50/70" : out ? "border-blue-100 bg-blue-50/60" : "border-border bg-white"}`}>
        <div className="mb-1 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
          <span className="font-medium text-slate-700">{author}</span>·<span>{m.channel}</span>
          {m.aiDrafted && <span className="text-accent-brand">· AI-drafted</span>}
          <span>· {new Date(m.at).toLocaleString("en-ZA", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
        </div>
        {m.subject && <p className="mb-1 text-xs font-medium text-slate-800">{m.subject}</p>}
        <p className="whitespace-pre-line text-sm leading-relaxed text-slate-800">{m.body}</p>
      </div>
    </div>
  );
}
