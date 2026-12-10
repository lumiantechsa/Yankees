"use client";
import { useState } from "react";
import { ArrowDown, Bell, Clock, Filter, FlaskConical, Mail, MessageCircle, MonitorSmartphone, Plus, Save, ShieldCheck, StickyNote, Trash2, Workflow, Zap } from "lucide-react";
import { toast } from "sonner";
import type { Automation } from "@/lib/types";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { Button, Card, CardContent, CardHeader, CardTitle, Field, Input, NativeSelect, Switch, Textarea } from "@/components/ui/primitives";
import { Badge, DemoTag, Kpi, PageHeader, StatusBadge } from "@/components/shared";
import { cn, fmtDateTime, fmtRelative } from "@/lib/utils";

const TRIGGERS = [
  "New enquiry received",
  "Qualification information is incomplete",
  "Enquiry ready for review",
  "Enquiry unassigned for 4 hours",
  "Appointment within 24 hours",
  "Quotation sent without response for 5 days",
  "Quotation expires within 3 days",
  "Task reaches due date without completion",
  "Project milestone completed",
  "End of reporting period (weekly)",
];
const ACTIONS = [
  "Prepare acknowledgement message (simulated send)",
  "Draft request for missing information for staff review",
  "Recommend department and project manager",
  "Generate customer appointment reminder",
  "Prepare follow-up message",
  "Notify the assigned employee",
  "Notify office administrator",
  "Notify project manager and draft customer reminder",
  "Prepare customer progress update",
  "Generate management summary",
];
const CONDITIONS = ["Enquiry source is Website", "Service is Kitchen Renovation", "Estimated value above R 100,000", "Suburb is inside the service area", "Customer is residential", "Priority is High or Urgent", "Project manager is assigned"];
const CH_ICON: Record<Automation["channel"], React.ElementType> = { Email: Mail, WhatsApp: MessageCircle, "In-app": MonitorSmartphone, Internal: StickyNote };

export default function AutomationsPage() {
  const automations = useApp((s) => s.automations);
  const updateAutomation = useApp((s) => s.updateAutomation);
  const runAutomation = useApp((s) => s.runAutomation);
  const createAutomation = useApp((s) => s.createAutomation);
  const { admin } = usePermissions();
  const [selectedId, setSelectedId] = useState(automations[0]?.id);
  const selected = automations.find((a) => a.id === selectedId) ?? automations[0];
  const enabled = automations.filter((a) => a.enabled).length;
  const runs = automations.reduce((a, x) => a + x.runCount, 0);

  const test = (a: Automation) => {
    const detail = runAutomation(a.id);
    toast.success(`${a.name}`, { description: detail });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Automation Centre"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            Rules that remove repetitive admin. Customer-facing steps can require staff approval. <DemoTag>Simulated — no messages leave the system</DemoTag>
          </span>
        }
        actions={
          admin && (
            <Button
              variant="accent"
              size="sm"
              onClick={() => {
                const id = createAutomation({ name: "New automation", description: "Describe what this automation does.", trigger: TRIGGERS[0], conditions: [], action: ACTIONS[0], channel: "In-app", delayHours: 0, requireApproval: true });
                setSelectedId(id);
                toast.success("Automation created — configure it in the workflow builder");
              }}
            >
              <Plus /> New automation
            </Button>
          )
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Active automations" value={`${enabled} / ${automations.length}`} icon={Zap} />
        <Kpi label="Total runs" value={runs} icon={Workflow} />
        <Kpi label="Requiring approval" value={automations.filter((a) => a.requireApproval).length} icon={ShieldCheck} sub="human-in-the-loop" />
        <Kpi label="Est. admin hours saved" value={`${Math.round(runs * 0.15)} h`} sub="≈ 9 minutes per run" tone="good" />
      </div>
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <Card>
          <CardHeader>
            <CardTitle>Automations</CardTitle>
          </CardHeader>
          <div className="divide-y divide-border">
            {automations.map((a) => {
              const Icon = CH_ICON[a.channel];
              return (
                <div key={a.id} onClick={() => setSelectedId(a.id)} className={cn("flex cursor-pointer items-start gap-3 px-4 py-3 hover:bg-slate-50", selected?.id === a.id && "bg-blue-50/50")} data-testid="automation-row">
                  <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md", a.enabled ? "bg-accent-brand/10 text-accent-brand" : "bg-slate-100 text-slate-400")}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium">{a.name}</p>
                    <p className="truncate text-xs text-muted">When: {a.trigger}</p>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {a.runCount} runs{a.lastRunAt ? ` · last ${fmtRelative(a.lastRunAt)}` : ""}
                      {a.requireApproval && " · approval required"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <Button size="xs" variant="outline" onClick={() => test(a)} data-testid="run-test">
                      <FlaskConical /> Run test
                    </Button>
                    <Switch checked={a.enabled} disabled={!admin} onCheckedChange={(v) => (updateAutomation(a.id, { enabled: v }), toast.success(`${a.name} ${v ? "enabled" : "disabled"}`))} aria-label={`Toggle ${a.name}`} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
        {selected && <Builder key={selected.id} a={selected} canEdit={admin} onTest={() => test(selected)} />}
      </div>
    </div>
  );
}

function Builder({ a, canEdit, onTest }: { a: Automation; canEdit: boolean; onTest: () => void }) {
  const updateAutomation = useApp((s) => s.updateAutomation);
  const [f, setF] = useState({ name: a.name, description: a.description, trigger: a.trigger, conditions: a.conditions, action: a.action, channel: a.channel, delayHours: a.delayHours, requireApproval: a.requireApproval });
  const [cond, setCond] = useState(CONDITIONS[0]);
  const dirty = JSON.stringify(f) !== JSON.stringify({ name: a.name, description: a.description, trigger: a.trigger, conditions: a.conditions, action: a.action, channel: a.channel, delayHours: a.delayHours, requireApproval: a.requireApproval });
  const triggers = TRIGGERS.includes(f.trigger) ? TRIGGERS : [f.trigger, ...TRIGGERS];
  const actions = ACTIONS.includes(f.action) ? ACTIONS : [f.action, ...ACTIONS];

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div className="min-w-0">
            <CardTitle className="flex items-center gap-2">
              <Workflow className="size-4 text-slate-400" /> Workflow builder
            </CardTitle>
            <p className="text-xs text-muted">Configure the trigger, conditions and action. Changes apply to future runs.</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={onTest}>
              <FlaskConical /> Run test
            </Button>
            {canEdit && (
              <Button size="sm" disabled={!dirty} onClick={() => (updateAutomation(a.id, f), toast.success("Automation saved"))} data-testid="save-automation">
                <Save /> Save
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Name">
              <Input value={f.name} disabled={!canEdit} onChange={(e) => setF({ ...f, name: e.target.value })} />
            </Field>
            <Field label="Description">
              <Textarea rows={1} value={f.description} disabled={!canEdit} onChange={(e) => setF({ ...f, description: e.target.value })} />
            </Field>
          </div>
          <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50/60 p-4">
            <Node icon={Zap} label="Trigger" tone="blue">
              <NativeSelect value={f.trigger} disabled={!canEdit} onChange={(e) => setF({ ...f, trigger: e.target.value })} className="h-8 text-sm">
                {triggers.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </NativeSelect>
            </Node>
            <Connector />
            <Node icon={Filter} label={`Conditions (${f.conditions.length})`} tone="slate">
              <div className="space-y-1.5">
                {f.conditions.map((c) => (
                  <div key={c} className="flex items-center justify-between rounded border border-border bg-white px-2 py-1 text-xs">
                    {c}
                    {canEdit && (
                      <button type="button" onClick={() => setF({ ...f, conditions: f.conditions.filter((x) => x !== c) })} aria-label="Remove condition" className="text-slate-400 hover:text-red-600">
                        <Trash2 className="size-3.5" />
                      </button>
                    )}
                  </div>
                ))}
                {!f.conditions.length && <p className="text-xs text-muted">Runs for every matching trigger.</p>}
                {canEdit && (
                  <div className="flex gap-2">
                    <NativeSelect value={cond} onChange={(e) => setCond(e.target.value)} className="h-7 text-xs">
                      {CONDITIONS.filter((c) => !f.conditions.includes(c)).map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </NativeSelect>
                    <Button size="xs" variant="outline" onClick={() => !f.conditions.includes(cond) && setF({ ...f, conditions: [...f.conditions, cond] })}>
                      <Plus /> Add
                    </Button>
                  </div>
                )}
              </div>
            </Node>
            <Connector />
            <Node icon={Clock} label="Delay" tone="slate">
              <div className="flex items-center gap-2 text-sm">
                <Input type="number" min={0} value={f.delayHours} disabled={!canEdit} onChange={(e) => setF({ ...f, delayHours: Math.max(0, Number(e.target.value)) })} className="h-8 w-24" />
                hours after the trigger
              </div>
            </Node>
            <Connector />
            <Node icon={ShieldCheck} label="Human approval" tone={f.requireApproval ? "amber" : "slate"}>
              <label className="flex items-center justify-between text-sm">
                {f.requireApproval ? "Staff review the output before anything reaches the customer" : "Runs without approval"}
                <Switch checked={f.requireApproval} disabled={!canEdit} onCheckedChange={(v) => setF({ ...f, requireApproval: v })} />
              </label>
            </Node>
            <Connector />
            <Node icon={Bell} label="Action" tone="green">
              <div className="grid gap-2 sm:grid-cols-[1fr_140px]">
                <NativeSelect value={f.action} disabled={!canEdit} onChange={(e) => setF({ ...f, action: e.target.value })} className="h-8 text-sm">
                  {actions.map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </NativeSelect>
                <NativeSelect value={f.channel} disabled={!canEdit} onChange={(e) => setF({ ...f, channel: e.target.value as Automation["channel"] })} className="h-8 text-sm" aria-label="Channel">
                  {["Email", "WhatsApp", "In-app", "Internal"].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </NativeSelect>
              </div>
            </Node>
          </div>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Run history</CardTitle>
          <Badge tone={a.enabled ? "green" : "slate"}>{a.enabled ? "Enabled" : "Disabled"}</Badge>
        </CardHeader>
        <CardContent className="space-y-2">
          {a.history.length ? (
            a.history.slice(0, 8).map((h) => (
              <div key={h.id} className="flex items-start gap-3 text-xs">
                <StatusBadge status={h.result === "Success" ? "Done" : h.result === "Skipped" ? "Pending" : "Rejected"} />
                <p className="flex-1 text-slate-700">{h.detail}</p>
                <span className="shrink-0 text-muted">{fmtDateTime(h.at)}</span>
              </div>
            ))
          ) : (
            <p className="text-sm text-muted">Not run yet. Use “Run test” to simulate a run against the current records.</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function Node({ icon: Icon, label, tone, children }: { icon: React.ElementType; label: string; tone: "blue" | "slate" | "amber" | "green"; children: React.ReactNode }) {
  const cls = { blue: "border-blue-200 bg-blue-50 text-blue-700", slate: "border-slate-200 bg-slate-100 text-slate-600", amber: "border-amber-200 bg-amber-50 text-amber-700", green: "border-emerald-200 bg-emerald-50 text-emerald-700" }[tone];
  return (
    <div className="rounded-md border border-border bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <p className={cn("mb-2 inline-flex items-center gap-1.5 rounded border px-1.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide", cls)}>
        <Icon className="size-3" /> {label}
      </p>
      {children}
    </div>
  );
}

function Connector() {
  return (
    <div className="flex justify-center py-1 text-slate-300">
      <ArrowDown className="size-4" />
    </div>
  );
}
