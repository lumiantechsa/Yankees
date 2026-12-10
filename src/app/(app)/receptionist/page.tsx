"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Bot, CheckCircle2, Clock, Headphones, Loader2, Phone, PhoneCall, PhoneOff, PlayCircle, Settings2, UserRound } from "lucide-react";
import { toast } from "sonner";
import type { CallRecord, ServiceType } from "@/lib/types";
import { useApp } from "@/lib/store";
import { Button, Card, CardContent, CardHeader, CardTitle, Field, NativeSelect, Switch, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Badge, DemoTag, EmptyState, InfoRow, Kpi, PageHeader, StatusBadge } from "@/components/shared";
import { cn, fmtDateTime, pct } from "@/lib/utils";

interface Scenario {
  id: string;
  label: string;
  caller: string;
  phone: string;
  service: ServiceType;
  suburb: string;
  outcome: CallRecord["outcome"];
  createsEnquiry: boolean;
  budget?: [number, number];
  start?: string;
  lines: { speaker: "AI" | "Caller"; text: string }[];
  extracted: [string, string][];
}

const SCENARIOS: Scenario[] = [
  {
    id: "bathroom",
    label: "New bathroom renovation enquiry",
    caller: "Liesl Botha",
    phone: "+27 83 555 0142",
    service: "Bathroom Renovation",
    suburb: "Tokai",
    outcome: "Enquiry created",
    createsEnquiry: true,
    budget: [90000, 120000],
    start: "March 2027",
    lines: [
      { speaker: "AI", text: "Good afternoon, you've reached Yankees Projects. I'm the virtual receptionist — how can I help you today?" },
      { speaker: "Caller", text: "Hi, I'd like to get a quote to redo our main bathroom." },
      { speaker: "AI", text: "Certainly. May I have your name and the suburb where the property is located?" },
      { speaker: "Caller", text: "It's Liesl Botha, we're in Tokai." },
      { speaker: "AI", text: "Thank you, Liesl. Tokai is within our service area. Do you own the property, and roughly what budget do you have in mind?" },
      { speaker: "Caller", text: "Yes, we own it. We're thinking somewhere between ninety and a hundred and twenty thousand rand." },
      { speaker: "AI", text: "That's helpful. When would you ideally like the work to start?" },
      { speaker: "Caller", text: "Around March next year, if possible." },
      { speaker: "AI", text: "Lovely. I've captured your enquiry and a project manager will contact you within one business day. Could you WhatsApp us a few photos of the bathroom?" },
      { speaker: "Caller", text: "Sure, I'll send them this evening. Thanks!" },
    ],
    extracted: [
      ["Caller", "Liesl Botha"],
      ["Service", "Bathroom Renovation"],
      ["Suburb", "Tokai (in service area)"],
      ["Ownership", "Confirmed"],
      ["Budget", "R 90,000 – R 120,000"],
      ["Start", "March 2027"],
      ["Photos", "To follow via WhatsApp"],
    ],
  },
  {
    id: "callback",
    label: "Busy caller requests a callback",
    caller: "Thabo Nkosi",
    phone: "+27 72 555 0388",
    service: "Commercial Renovation",
    suburb: "Century City",
    outcome: "Callback requested",
    createsEnquiry: false,
    lines: [
      { speaker: "AI", text: "Good morning, Yankees Projects, virtual receptionist speaking. How may I assist?" },
      { speaker: "Caller", text: "Morning — I manage an office in Century City and we need the reception refurbished. I'm in between meetings though." },
      { speaker: "AI", text: "No problem. Would you like a project manager to call you back? What time suits you?" },
      { speaker: "Caller", text: "After two this afternoon would be great. It's Thabo Nkosi." },
      { speaker: "AI", text: "Thank you, Thabo. I've scheduled a callback for after 14:00 today." },
    ],
    extracted: [
      ["Caller", "Thabo Nkosi"],
      ["Service", "Commercial Renovation"],
      ["Suburb", "Century City"],
      ["Request", "Callback after 14:00"],
    ],
  },
  {
    id: "outside",
    label: "Caller outside the service area",
    caller: "Marius de Klerk",
    phone: "+27 84 555 0611",
    service: "Building Alterations",
    suburb: "Hermanus",
    outcome: "Not suitable",
    createsEnquiry: false,
    lines: [
      { speaker: "AI", text: "Good day, Yankees Projects. How can I help?" },
      { speaker: "Caller", text: "I want to add a second garage to my house in Hermanus." },
      { speaker: "AI", text: "Thank you. Hermanus falls outside our standard service area, so I'll pass this to the office for a manual review rather than declining it. May I take your name?" },
      { speaker: "Caller", text: "Marius de Klerk." },
      { speaker: "AI", text: "Thanks Marius — someone from the office will let you know whether we can assist." },
    ],
    extracted: [
      ["Caller", "Marius de Klerk"],
      ["Service", "Building Alterations"],
      ["Suburb", "Hermanus (outside service area)"],
      ["Action", "Manual review — not auto-rejected"],
    ],
  },
];

export default function ReceptionistPage() {
  const calls = useApp((s) => s.calls);
  const [selected, setSelected] = useState<CallRecord | null>(null);
  const [enabled, setEnabled] = useState(true);
  const [afterHoursOnly, setAfterHoursOnly] = useState(false);
  const created = calls.filter((c) => c.enquiryId).length;
  const avg = calls.length ? Math.round(calls.reduce((a, c) => a + c.durationSec, 0) / calls.length) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI Receptionist"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            Answers calls, captures enquiry details and books callbacks — 24/7. <DemoTag>Simulated — no telephone calls are placed or received</DemoTag>
          </span>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Calls handled" value={calls.length} icon={PhoneCall} />
        <Kpi label="Enquiries created" value={created} sub={`${pct(created, calls.length)}% of calls`} tone="good" />
        <Kpi label="Callbacks requested" value={calls.filter((c) => c.outcome === "Callback requested").length} icon={Phone} />
        <Kpi label="Avg. call duration" value={`${Math.floor(avg / 60)}m ${avg % 60}s`} icon={Clock} />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Simulator />
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Settings2 className="size-4 text-slate-400" /> Receptionist settings
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <label className="flex items-center justify-between">
              Answer incoming calls <Switch checked={enabled} onCheckedChange={(v) => (setEnabled(v), toast.success(v ? "AI receptionist enabled (simulated)" : "AI receptionist paused (simulated)"))} />
            </label>
            <label className="flex items-center justify-between">
              Only after business hours <Switch checked={afterHoursOnly} onCheckedChange={setAfterHoursOnly} />
            </label>
            <InfoRow label="Greeting" value="“Good day, you've reached Yankees Projects…”" />
            <InfoRow label="Escalation" value="Urgent or unhappy callers → Office administrator" />
            <InfoRow label="Never" value="Quotes prices, rejects callers or takes payments" />
            <p className="rounded-md bg-slate-50 p-2.5 text-xs text-muted">In production this would connect to a telephony provider (see Integrations). Callers outside the service area are always routed for manual review.</p>
          </CardContent>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>Call history</CardTitle>
        </CardHeader>
        {calls.length ? (
          <Table>
            <THead>
              <TR>
                <TH className="pl-4">Caller</TH>
                <TH>When</TH>
                <TH>Service</TH>
                <TH>Outcome</TH>
                <TH>Recommended action</TH>
                <TH className="pr-4">Duration</TH>
              </TR>
            </THead>
            <TBody>
              {calls.map((c) => (
                <TR key={c.id} className={cn("cursor-pointer hover:bg-slate-50", selected?.id === c.id && "bg-blue-50/50")} onClick={() => setSelected(c)} data-testid="call-row">
                  <TD className="pl-4">
                    <p className="text-sm font-medium">{c.callerName}</p>
                    <p className="text-[11px] text-muted">{c.phone}</p>
                  </TD>
                  <TD className="whitespace-nowrap text-xs text-muted">{fmtDateTime(c.at)}</TD>
                  <TD className="text-xs">
                    {c.service ?? "—"}
                    {c.suburb && <span className="block text-muted">{c.suburb}</span>}
                  </TD>
                  <TD>
                    <OutcomeBadge outcome={c.outcome} />
                  </TD>
                  <TD className="max-w-[260px] truncate text-xs text-slate-600">{c.recommendedAction}</TD>
                  <TD className="tabular pr-4 text-xs">
                    {Math.floor(c.durationSec / 60)}:{String(c.durationSec % 60).padStart(2, "0")}
                  </TD>
                </TR>
              ))}
            </TBody>
          </Table>
        ) : (
          <EmptyState title="No calls yet" />
        )}
      </Card>
      {selected && (
        <Card>
          <CardHeader>
            <CardTitle>Transcript — {selected.callerName}</CardTitle>
            <div className="flex items-center gap-2">
              {selected.enquiryId && (
                <Button size="xs" variant="outline" asChild>
                  <Link href={`/enquiries/${selected.enquiryId}`}>Open enquiry</Link>
                </Button>
              )}
              <Button size="xs" variant="ghost" onClick={() => setSelected(null)}>
                Close
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="rounded-md bg-slate-50 p-2.5 text-sm text-slate-700">
              <span className="font-medium">Summary:</span> {selected.summary}
            </p>
            <Transcript lines={selected.transcript} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function OutcomeBadge({ outcome }: { outcome: CallRecord["outcome"] }) {
  const tone = outcome === "Enquiry created" ? "green" : outcome === "Callback requested" ? "amber" : outcome === "Not suitable" ? "orange" : "slate";
  return <Badge tone={tone}>{outcome}</Badge>;
}

function Transcript({ lines }: { lines: { speaker: "AI" | "Caller"; text: string }[] }) {
  return (
    <div className="space-y-2">
      {lines.map((l, i) => (
        <div key={i} className={cn("flex gap-2", l.speaker === "Caller" && "flex-row-reverse")}>
          <span className={cn("flex size-6 shrink-0 items-center justify-center rounded-full", l.speaker === "AI" ? "bg-brand text-white" : "bg-slate-200 text-slate-600")}>{l.speaker === "AI" ? <Bot className="size-3.5" /> : <UserRound className="size-3.5" />}</span>
          <p className={cn("max-w-[80%] rounded-lg px-3 py-1.5 text-sm", l.speaker === "AI" ? "bg-blue-50 text-slate-800" : "bg-slate-100 text-slate-800")}>{l.text}</p>
        </div>
      ))}
    </div>
  );
}

function Simulator() {
  const addCall = useApp((s) => s.addCall);
  const [scenarioId, setScenarioId] = useState(SCENARIOS[0].id);
  const [shown, setShown] = useState(0);
  const [phase, setPhase] = useState<"idle" | "ringing" | "live" | "ended">("idle");
  const [result, setResult] = useState<{ enquiryId?: string } | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const sc = useMemo(() => SCENARIOS.find((s) => s.id === scenarioId)!, [scenarioId]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const start = () => {
    timers.current.forEach(clearTimeout);
    setResult(null);
    setShown(0);
    setPhase("ringing");
    timers.current.push(setTimeout(() => setPhase("live"), 900));
    sc.lines.forEach((_, i) => timers.current.push(setTimeout(() => setShown(i + 1), 900 + (i + 1) * 650)));
    timers.current.push(setTimeout(() => setPhase("ended"), 900 + (sc.lines.length + 1) * 650));
  };

  const save = () => {
    const record: Omit<CallRecord, "id"> = {
      callerName: sc.caller,
      phone: sc.phone,
      at: new Date().toISOString(),
      durationSec: 60 + sc.lines.length * 14,
      outcome: sc.outcome,
      service: sc.service,
      suburb: sc.suburb,
      transcript: sc.lines,
      summary: sc.extracted.map(([k, v]) => `${k}: ${v}`).join(" · "),
      recommendedAction: sc.outcome === "Enquiry created" ? "Run qualification and request photographs" : sc.outcome === "Callback requested" ? "Call back after 14:00 today" : "Manual review — outside service area",
    };
    const r = addCall(
      record,
      sc.createsEnquiry
        ? {
            customer: { name: sc.caller, email: `${sc.caller.toLowerCase().replace(/[^a-z]+/g, ".")}@example.com`, phone: sc.phone, type: "Residential" },
            source: "Telephone",
            service: sc.service,
            message: sc.lines.filter((l) => l.speaker === "Caller").map((l) => l.text).join(" "),
            priority: "Medium",
            suburb: sc.suburb,
            budgetMin: sc.budget?.[0],
            budgetMax: sc.budget?.[1],
            startDate: sc.start,
            ownership: "Confirmed",
            photos: "Yes",
          }
        : undefined,
    );
    setResult({ enquiryId: r.enquiryId });
    toast.success(sc.createsEnquiry ? "Call logged and enquiry created" : "Call logged", { description: sc.createsEnquiry ? "The enquiry is now in the inbox, ready for AI qualification." : record.recommendedAction });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Headphones className="size-4 text-slate-400" /> Call simulation
        </CardTitle>
        {phase === "live" && (
          <span className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
            <span className="size-2 animate-pulse rounded-full bg-emerald-500" /> Live
          </span>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Scenario" className="min-w-[240px] flex-1">
            <NativeSelect value={scenarioId} onChange={(e) => (setScenarioId(e.target.value), setPhase("idle"), setShown(0), setResult(null))} disabled={phase === "live" || phase === "ringing"}>
              {SCENARIOS.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Button variant="accent" onClick={start} disabled={phase === "live" || phase === "ringing"} data-testid="simulate-call">
            {phase === "ringing" ? <Loader2 className="animate-spin" /> : <PlayCircle />} {phase === "ended" ? "Replay call" : "Simulate incoming call"}
          </Button>
        </div>
        {phase === "idle" ? (
          <div className="rounded-lg border border-dashed border-border py-10 text-center text-sm text-muted">Choose a scenario and start the simulated call.</div>
        ) : (
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px]">
            <div className="max-h-[360px] min-h-[200px] overflow-y-auto rounded-lg border border-border p-3 scrollbar-thin" data-testid="call-transcript">
              {phase === "ringing" && (
                <p className="flex items-center gap-2 text-sm text-muted">
                  <PhoneCall className="size-4 animate-bounce" /> Incoming call from {sc.phone}…
                </p>
              )}
              <Transcript lines={sc.lines.slice(0, shown)} />
              {phase === "ended" && (
                <p className="mt-3 flex items-center gap-1.5 text-xs text-muted">
                  <PhoneOff className="size-3.5" /> Call ended
                </p>
              )}
            </div>
            <div className="space-y-2 rounded-lg bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Captured details</p>
              {sc.extracted.slice(0, Math.ceil((shown / sc.lines.length) * sc.extracted.length)).map(([k, v]) => (
                <div key={k} className="text-xs">
                  <p className="text-muted">{k}</p>
                  <p className="font-medium text-slate-800">{v}</p>
                </div>
              ))}
              {phase === "ended" && (
                <div className="border-t border-border pt-2">
                  <StatusBadge status={sc.outcome === "Enquiry created" ? "Qualified" : sc.outcome === "Callback requested" ? "Pending" : "Requires manual review"} />
                </div>
              )}
            </div>
          </div>
        )}
        {phase === "ended" &&
          (result ? (
            <div className="flex flex-wrap items-center gap-3 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
              <CheckCircle2 className="size-4" /> Call saved to history.
              {result.enquiryId && (
                <Link href={`/enquiries/${result.enquiryId}`} className="font-medium underline" data-testid="call-enquiry-link">
                  Open the new enquiry
                </Link>
              )}
            </div>
          ) : (
            <Button onClick={save} data-testid="save-call">
              {sc.createsEnquiry ? "Log call & create enquiry" : "Log call"}
            </Button>
          ))}
      </CardContent>
    </Card>
  );
}
