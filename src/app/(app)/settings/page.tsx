"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AlertTriangle, Eraser, PlayCircle, Plus, RotateCcw, Save, Trash2, UserRoundCheck, UserX } from "lucide-react";
import { toast } from "sonner";
import type { AppRole, CriterionKey, MessageTemplate, Settings } from "@/lib/types";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { ALL_MODULES, DEFAULT_PERMISSIONS, ROLE_LABEL, defaultSettings } from "@/lib/data/settings";
import { CRITERIA, DEFAULT_SERVICE_AREAS, OUTLYING_SUBURBS, SERVICES } from "@/lib/data/reference";
import { AIConnectionCard } from "@/components/ai/connection-card";
import { branding } from "@/config/branding";
import { Button, Card, CardContent, CardHeader, CardTitle, Checkbox, Field, Input, NativeSelect, Switch, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import { Badge, BrandLogo, LuminaMark, PageHeader } from "@/components/shared";
import { cn, uid } from "@/lib/utils";

export default function SettingsPage() {
  return (
    <Suspense>
      <SettingsView />
    </Suspense>
  );
}

function SettingsView() {
  const params = useSearchParams();
  const settings = useApp((s) => s.settings);
  const { admin } = usePermissions();
  const [tab, setTab] = useState(params.get("tab") ?? "company");
  return (
    <div className="space-y-5">
      <PageHeader title="Settings" description="Company details, qualification rules, permissions, communications, finance and demonstration controls. Changes are saved automatically in this browser." />
      {!admin && <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">Your role can view settings but not change them.</p>}
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="flex-wrap">
          <TabsTrigger value="company">Company &amp; branding</TabsTrigger>
          <TabsTrigger value="qualification">Qualification</TabsTrigger>
          <TabsTrigger value="permissions">Users &amp; permissions</TabsTrigger>
          <TabsTrigger value="comms">Communications</TabsTrigger>
          <TabsTrigger value="finance">Finance</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="demo">Demo controls</TabsTrigger>
          <TabsTrigger value="about">About</TabsTrigger>
        </TabsList>
        <fieldset disabled={!admin} className="contents">
          <TabsContent value="company">
            <Company key={JSON.stringify(settings.company)} />
          </TabsContent>
          <TabsContent value="qualification">
            <Qualification />
          </TabsContent>
          <TabsContent value="permissions">
            <Permissions />
          </TabsContent>
          <TabsContent value="comms">
            <Comms />
          </TabsContent>
          <TabsContent value="finance">
            <Finance key={JSON.stringify(settings.finance)} />
          </TabsContent>
          <TabsContent value="notifications">
            <Notifications />
          </TabsContent>
        </fieldset>
        <TabsContent value="demo">
          <Demo />
        </TabsContent>
        <TabsContent value="about">
          <About />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function useUpdate() {
  return useApp((s) => s.updateSettings);
}

function Company() {
  const company = useApp((s) => s.settings.company);
  const update = useUpdate();
  const [f, setF] = useState(company);
  const [area, setArea] = useState("");
  const allSuburbs = [...DEFAULT_SERVICE_AREAS, ...OUTLYING_SUBURBS];
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Company details</CardTitle>
          <Button size="sm" onClick={() => (update((s) => void (s.company = { ...s.company, ...f })), toast.success("Company details saved"))}>
            <Save /> Save
          </Button>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <Field label="Company name">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Telephone">
            <Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} />
          </Field>
          <Field label="Email">
            <Input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
          </Field>
          <Field label="Business hours">
            <Input value={f.hours} onChange={(e) => setF({ ...f, hours: e.target.value })} />
          </Field>
          <Field label="Address" className="sm:col-span-2">
            <Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} />
          </Field>
          <Field label="Primary colour" hint="Sidebar and primary buttons">
            <div className="flex gap-2">
              <Input type="color" value={f.primaryColor} onChange={(e) => setF({ ...f, primaryColor: e.target.value })} className="h-9 w-14 p-1" />
              <Input value={f.primaryColor} onChange={(e) => setF({ ...f, primaryColor: e.target.value })} className="tabular" />
            </div>
          </Field>
          <Field label="Accent colour" hint="Links and highlighted actions">
            <div className="flex gap-2">
              <Input type="color" value={f.accentColor} onChange={(e) => setF({ ...f, accentColor: e.target.value })} className="h-9 w-14 p-1" />
              <Input value={f.accentColor} onChange={(e) => setF({ ...f, accentColor: e.target.value })} className="tabular" />
            </div>
          </Field>
        </CardContent>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Logo</CardTitle>
            {branding.logo.temporary && <Badge tone="amber">Temporary placeholder</Badge>}
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center gap-6 rounded-md border border-border p-4">
              <BrandLogo />
              <div className="rounded-md bg-brand p-3">
                <BrandLogo variant="light" />
              </div>
            </div>
            <p className="text-xs text-muted">The official Yankees Projects logo was not available while building this demonstration, so a text-based monogram is used. Supply the logo file and it can be set centrally in <code className="rounded bg-slate-100 px-1">src/config/branding.ts</code>.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Service areas</CardTitle>
            <span className="text-xs text-muted">{company.serviceAreas.length} suburbs</span>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap gap-1.5">
              {company.serviceAreas.map((a) => (
                <span key={a} className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-xs">
                  {a}
                  <button type="button" onClick={() => update((s) => void (s.company.serviceAreas = s.company.serviceAreas.filter((x) => x !== a)))} aria-label={`Remove ${a}`} className="text-slate-400 hover:text-red-600">
                    ×
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <NativeSelect value={area} onChange={(e) => setArea(e.target.value)} className="h-8 text-xs">
                <option value="">Add suburb…</option>
                {allSuburbs
                  .filter((s) => !company.serviceAreas.includes(s))
                  .map((s) => (
                    <option key={s}>{s}</option>
                  ))}
              </NativeSelect>
              <Button size="sm" variant="outline" disabled={!area} onClick={() => (update((s) => void s.company.serviceAreas.push(area)), setArea(""), toast.success(`${area} added to service areas`))}>
                <Plus /> Add
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Qualification() {
  const q = useApp((s) => s.settings.qualification);
  const update = useUpdate();
  const [newQ, setNewQ] = useState("");
  const total = Object.values(q.weights).reduce((a, b) => a + b, 0);
  const num = (fn: (s: Settings, v: number) => void) => (e: React.ChangeEvent<HTMLInputElement>) => update((s) => fn(s, Math.max(0, Math.min(100, Number(e.target.value) || 0))));
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Scoring weights</CardTitle>
            <p className="text-xs text-muted">Relative importance of each criterion — normalised to 100 (current total {total}).</p>
          </div>
          <Button size="xs" variant="ghost" onClick={() => (update((s) => void (s.qualification.weights = defaultSettings().qualification.weights)), toast.success("Weights reset"))}>
            <RotateCcw /> Defaults
          </Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {CRITERIA.map((c) => (
            <div key={c.key} className="flex items-center gap-3 text-sm">
              <span className="w-44 shrink-0" title={c.description}>
                {c.label}
              </span>
              <input type="range" min={0} max={25} value={q.weights[c.key as CriterionKey]} onChange={(e) => update((s) => void (s.qualification.weights[c.key as CriterionKey] = Number(e.target.value)))} className="flex-1 accent-[var(--accent-brand)]" aria-label={`${c.label} weight`} />
              <span className="tabular w-8 text-right text-xs">{q.weights[c.key as CriterionKey]}</span>
            </div>
          ))}
        </CardContent>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Thresholds &amp; rules</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Qualified at ≥">
                <Input type="number" value={q.qualifiedThreshold} onChange={num((s, v) => void (s.qualification.qualifiedThreshold = v))} data-testid="qualified-threshold" />
              </Field>
              <Field label="Manual review ≥">
                <Input type="number" value={q.reviewThreshold} onChange={num((s, v) => void (s.qualification.reviewThreshold = v))} />
              </Field>
              <Field label="Site visit ≥">
                <Input type="number" value={q.siteVisitMinScore} onChange={num((s, v) => void (s.qualification.siteVisitMinScore = v))} />
              </Field>
            </div>
            {[
              ["requireBudgetForVisit", "Require a budget before booking a site visit"],
              ["requireAuthorityForVisit", "Require ownership / authority before booking a site visit"],
              ["restrictToServiceAreas", "Flag enquiries outside the service area for manual review"],
            ].map(([k, label]) => (
              <label key={k} className="flex items-center justify-between text-sm">
                {label}
                <Switch checked={q[k as "requireBudgetForVisit"]} onCheckedChange={(v) => update((s) => void (s.qualification[k as "requireBudgetForVisit"] = v))} />
              </label>
            ))}
            <p className="rounded-md bg-slate-50 p-2.5 text-xs text-muted">The assistant never rejects an enquiry. Low scores are routed to staff for review, and every recommendation can be overridden with a recorded reason.</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Minimum budget guidelines</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-2 sm:grid-cols-2">
            {SERVICES.map((svc) => (
              <label key={svc} className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate">{svc}</span>
                <Input type="number" min={0} step={5000} value={q.budgetGuidelines[svc] ?? 0} onChange={(e) => update((s) => void (s.qualification.budgetGuidelines[svc] = Number(e.target.value)))} className="h-7 w-28 text-xs" />
              </label>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Qualification questions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {q.questions.map((x) => (
              <div key={x.id} className="flex items-center gap-2 text-sm">
                <span className="flex-1">{x.text}</span>
                <label className="flex items-center gap-1 text-xs text-muted">
                  <Checkbox checked={x.required} onCheckedChange={(v) => update((s) => void (s.qualification.questions.find((y) => y.id === x.id)!.required = Boolean(v)))} /> Required
                </label>
                <Button size="icon-sm" variant="ghost" aria-label="Remove question" onClick={() => update((s) => void (s.qualification.questions = s.qualification.questions.filter((y) => y.id !== x.id)))}>
                  <Trash2 />
                </Button>
              </div>
            ))}
            <div className="flex gap-2">
              <Input value={newQ} onChange={(e) => setNewQ(e.target.value)} placeholder="Add a question…" className="h-8" />
              <Button size="sm" variant="outline" disabled={!newQ.trim()} onClick={() => (update((s) => void s.qualification.questions.push({ id: uid("qq"), text: newQ.trim(), required: false })), setNewQ(""))}>
                <Plus /> Add
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function Permissions() {
  const perms = useApp((s) => s.settings.permissions);
  const employees = useApp((s) => s.employees);
  const upsertEmployee = useApp((s) => s.upsertEmployee);
  const update = useUpdate();
  const roles = Object.keys(ROLE_LABEL) as AppRole[];
  const [invite, setInvite] = useState(false);
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <div>
            <CardTitle>Role permissions</CardTitle>
            <p className="text-xs text-muted">Controls the navigation and actions available to each role. Demo authentication only — not production security.</p>
          </div>
          <Button size="xs" variant="ghost" onClick={() => (update((s) => void (s.permissions = JSON.parse(JSON.stringify(DEFAULT_PERMISSIONS)))), toast.success("Permissions reset"))}>
            <RotateCcw /> Defaults
          </Button>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead>
              <tr className="border-b border-border bg-slate-50/60 text-left text-[11px] uppercase tracking-wide text-muted">
                <th className="py-2 pl-4 font-medium">Module / capability</th>
                {roles.map((r) => (
                  <th key={r} className="py-2 text-center font-medium">
                    {ROLE_LABEL[r]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {(["approveQuotes", "assign", "viewFinance", "admin"] as const).map((cap) => (
                <tr key={cap} className="border-b border-border bg-slate-50/30">
                  <td className="py-1.5 pl-4 font-medium">{{ approveQuotes: "Approve quotations", assign: "Assign enquiries", viewFinance: "View financials", admin: "Administer settings" }[cap]}</td>
                  {roles.map((r) => (
                    <td key={r} className="py-1.5 text-center">
                      <Checkbox checked={perms[r][cap]} disabled={r === "director"} onCheckedChange={(v) => update((s) => void (s.permissions[r][cap] = Boolean(v)))} aria-label={`${ROLE_LABEL[r]} ${cap}`} />
                    </td>
                  ))}
                </tr>
              ))}
              {ALL_MODULES.map((m) => (
                <tr key={m} className="border-b border-border last:border-0">
                  <td className="py-1.5 pl-4 capitalize">{m.replace("-", " ")}</td>
                  {roles.map((r) => (
                    <td key={r} className="py-1.5 text-center">
                      <Checkbox
                        checked={perms[r].modules.includes(m)}
                        disabled={r === "director" || m === "dashboard"}
                        onCheckedChange={(v) => update((s) => void (s.permissions[r].modules = v ? [...s.permissions[r].modules, m] : s.permissions[r].modules.filter((x) => x !== m)))}
                        aria-label={`${ROLE_LABEL[r]} ${m}`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Users</CardTitle>
          <Button size="sm" variant="outline" onClick={() => setInvite(true)}>
            <Plus /> Invite user
          </Button>
        </CardHeader>
        <div className="divide-y divide-border">
          {employees.map((e) => (
            <div key={e.id} className="flex flex-wrap items-center gap-3 px-4 py-2">
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{e.name}</p>
                <p className="text-[11px] text-muted">{e.email}</p>
              </div>
              <NativeSelect value={e.appRole} onChange={(ev) => (upsertEmployee({ ...e, appRole: ev.target.value as AppRole }), toast.success(`${e.name} is now ${ROLE_LABEL[ev.target.value as AppRole]}`))} className="h-7 w-48 text-xs" aria-label="Role">
                {roles.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </NativeSelect>
              <Badge tone={e.availability === "On leave" ? "slate" : "green"}>{e.availability === "On leave" ? "Inactive" : "Active"}</Badge>
            </div>
          ))}
        </div>
      </Card>
      {invite && <InviteDialog onClose={() => setInvite(false)} />}
    </div>
  );
}

function InviteDialog({ onClose }: { onClose: () => void }) {
  const upsertEmployee = useApp((s) => s.upsertEmployee);
  const departments = useApp((s) => s.departments);
  const [f, setF] = useState({ name: "", email: "", appRole: "pm" as AppRole, departmentId: departments[0]?.id ?? "" });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader title="Invite user" description="Creates a demo user record. No invitation email is sent." />
        <DialogBody className="space-y-3">
          <Field label="Full name">
            <Input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          </Field>
          <Field label="Email">
            <Input value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="name@yankeesprojects.example" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Role">
              <NativeSelect value={f.appRole} onChange={(e) => setF({ ...f, appRole: e.target.value as AppRole })}>
                {(Object.keys(ROLE_LABEL) as AppRole[]).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Department">
              <NativeSelect value={f.departmentId} onChange={(e) => setF({ ...f, departmentId: e.target.value })}>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => {
              if (!f.name.trim()) return toast.error("Name is required");
              upsertEmployee({ ...f, title: ROLE_LABEL[f.appRole], email: f.email || `${f.name.toLowerCase().replace(/[^a-z]+/g, ".")}@yankeesprojects.example`, phone: "+27 82 555 0000", skills: [], areas: [], availability: "Available", capacity: 10, avatarColor: "#5c6b7a" });
              toast.success("User added (no email sent)");
              onClose();
            }}
          >
            <UserRoundCheck /> Add user
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Comms() {
  const c = useApp((s) => s.settings.comms);
  const update = useUpdate();
  const [editing, setEditing] = useState<MessageTemplate | null>(null);
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Message templates</CardTitle>
          <Button size="sm" variant="outline" onClick={() => setEditing({ id: uid("tpl"), name: "New template", kind: "custom", body: "Dear {{first}},\n\n\n\n{{signature}}" })}>
            <Plus /> New template
          </Button>
        </CardHeader>
        <div className="divide-y divide-border">
          {c.templates.map((t) => (
            <button key={t.id} type="button" onClick={() => setEditing(t)} className="block w-full px-4 py-2.5 text-left hover:bg-slate-50">
              <p className="text-sm font-medium">{t.name}</p>
              <p className="truncate text-xs text-muted">{t.body.replace(/\n+/g, " ")}</p>
            </button>
          ))}
        </div>
        <p className="px-4 pb-3 text-[11px] text-muted">
          Placeholders: {"{{first}} {{company}} {{service}} {{suburb}} {{budget}} {{pm}} {{date}} {{time}} {{address}} {{quoteRef}} {{quoteTotal}} {{validUntil}} {{project}} {{milestone}} {{next}} {{signature}}"}
        </p>
      </Card>
      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Signature &amp; follow-up timing</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <Field label="Email / WhatsApp signature">
              <Textarea rows={3} value={c.signature} onChange={(e) => update((s) => void (s.comms.signature = e.target.value))} />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Follow up missing info after (days)">
                <Input type="number" min={1} value={c.followUpDays} onChange={(e) => update((s) => void (s.comms.followUpDays = Math.max(1, Number(e.target.value))))} />
              </Field>
              <Field label="Follow up quotations after (days)">
                <Input type="number" min={1} value={c.quoteFollowUpDays} onChange={(e) => update((s) => void (s.comms.quoteFollowUpDays = Math.max(1, Number(e.target.value))))} />
              </Field>
            </div>
          </CardContent>
        </Card>
      </div>
      {editing && (
        <Dialog open onOpenChange={(o) => !o && setEditing(null)}>
          <DialogContent size="lg">
            <DialogHeader title="Edit template" />
            <DialogBody className="space-y-3">
              <Field label="Name">
                <Input value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} />
              </Field>
              <Field label="Body">
                <Textarea rows={10} value={editing.body} onChange={(e) => setEditing({ ...editing, body: e.target.value })} className="font-mono text-xs" />
              </Field>
            </DialogBody>
            <DialogFooter>
              {c.templates.some((t) => t.id === editing.id) && editing.kind === "custom" && (
                <Button variant="ghost" className="mr-auto text-red-600" onClick={() => (update((s) => void (s.comms.templates = s.comms.templates.filter((t) => t.id !== editing.id))), setEditing(null))}>
                  <Trash2 /> Delete
                </Button>
              )}
              <Button variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button
                onClick={() => {
                  update((s) => {
                    const i = s.comms.templates.findIndex((t) => t.id === editing.id);
                    if (i >= 0) s.comms.templates[i] = editing;
                    else s.comms.templates.push(editing);
                  });
                  setEditing(null);
                  toast.success("Template saved");
                }}
              >
                Save template
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function Finance() {
  const fin = useApp((s) => s.settings.finance);
  const update = useUpdate();
  const [f, setF] = useState(fin);
  return (
    <Card className="max-w-3xl">
      <CardHeader>
        <CardTitle>Finance &amp; quotation defaults</CardTitle>
        <Button size="sm" onClick={() => (update((s) => void (s.finance = { ...f })), toast.success("Finance settings saved"))} data-testid="save-finance">
          <Save /> Save
        </Button>
      </CardHeader>
      <CardContent className="grid gap-3 sm:grid-cols-2">
        <Field label="Currency">
          <Input value={f.currency} disabled />
        </Field>
        <Field label="VAT rate (%)">
          <Input type="number" min={0} max={30} value={f.vatRate} onChange={(e) => setF({ ...f, vatRate: Number(e.target.value) })} data-testid="vat-rate" />
        </Field>
        <Field label="Default markup (%)" hint="Applied on top of catalogue selling prices">
          <Input type="number" min={0} value={f.defaultMarkup} onChange={(e) => setF({ ...f, defaultMarkup: Number(e.target.value) })} />
        </Field>
        <Field label="Quotation validity (days)">
          <Input type="number" min={1} value={f.quoteValidityDays} onChange={(e) => setF({ ...f, quoteValidityDays: Number(e.target.value) })} />
        </Field>
        <Field label="Default terms and conditions" className="sm:col-span-2">
          <Textarea rows={6} value={f.defaultTerms} onChange={(e) => setF({ ...f, defaultTerms: e.target.value })} className="text-xs" />
        </Field>
      </CardContent>
    </Card>
  );
}

function Notifications() {
  const notify = useApp((s) => s.settings.comms.notify);
  const update = useUpdate();
  const labels: Record<keyof typeof notify, string> = {
    enquiry: "New enquiries",
    qualification: "Qualification results",
    assignment: "Assignments",
    visit: "Site visits",
    quotation: "Quotation approvals and decisions",
    task: "Tasks",
    milestone: "Project milestones",
    automation: "Automation runs",
    system: "System messages",
  };
  return (
    <Card className="max-w-2xl">
      <CardHeader>
        <CardTitle>In-app notifications</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2.5">
        {(Object.keys(labels) as (keyof typeof notify)[]).map((k) => (
          <label key={k} className="flex items-center justify-between text-sm">
            {labels[k]}
            <Switch checked={notify[k]} onCheckedChange={(v) => update((s) => void (s.comms.notify[k] = v))} />
          </label>
        ))}
        <p className="text-xs text-muted">Email and push notifications would require a live integration and are not part of this demonstration.</p>
      </CardContent>
    </Card>
  );
}

function Demo() {
  const router = useRouter();
  const guidance = useApp((s) => s.settings.demo.guidance);
  const update = useUpdate();
  const startDemo = useApp((s) => s.startDemo);
  const resetScenario = useApp((s) => s.resetScenario);
  const receiveSarah = useApp((s) => s.receiveSarah);
  const loadSecondary = useApp((s) => s.loadSecondaryScenario);
  const resetAll = useApp((s) => s.resetAll);
  const clearActivity = useApp((s) => s.clearActivity);
  const [confirm, setConfirm] = useState(false);
  const actions: [string, string, React.ElementType, () => void, string?][] = [
    ["Start guided demonstration", "Resets the demo scenario and opens the 16-step presenter guide.", PlayCircle, () => (startDemo(), router.push("/dashboard"), toast.success("Guided demonstration started")), "start-demo-settings"],
    ["Load primary scenario", "Sarah Mitchell's kitchen renovation enquiry arrives fresh in the inbox.", UserRoundCheck, () => (resetScenario({ includeSarah: false }), receiveSarah(), router.push("/enquiries/enq-sarah"), toast.success("Primary scenario loaded")), "load-primary"],
    ["Load secondary scenario", "Resets Michael Adams' incomplete whole-house enquiry for the site-visit warning demonstration.", UserX, () => (loadSecondary(), router.push("/enquiries/enq-michael"), toast.success("Secondary scenario loaded")), "load-secondary"],
    ["Reset demo scenario", "Removes everything created for Sarah and Michael and restores their starting state.", RotateCcw, () => (resetScenario({ includeSarah: false }), toast.success("Demo scenario reset"))],
    ["Clear activity history", "Empties the activity feed (records are kept).", Eraser, () => (clearActivity(), toast.success("Activity history cleared"))],
  ];
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Demonstration controls</CardTitle>
        </CardHeader>
        <div className="divide-y divide-border">
          {actions.map(([title, desc, Icon, fn, testId]) => (
            <div key={title} className="flex items-center gap-3 px-4 py-3">
              <Icon className="size-4 shrink-0 text-slate-400" />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-medium">{title}</p>
                <p className="text-xs text-muted">{desc}</p>
              </div>
              <Button size="sm" variant="outline" onClick={fn} data-testid={testId}>
                Run
              </Button>
            </div>
          ))}
          <label className="flex items-center justify-between px-4 py-3 text-sm">
            <span>
              <span className="font-medium">Presenter guidance</span>
              <span className="block text-xs text-muted">Show contextual hints in the guided demonstration panel.</span>
            </span>
            <Switch checked={guidance} onCheckedChange={(v) => update((s) => void (s.demo.guidance = v))} />
          </label>
        </div>
      </Card>
      <Card className="border-red-200">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-700">
            <AlertTriangle className="size-4" /> Reset all demonstration data
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm text-slate-700">
          <p>Restores every record, setting and permission to the original demonstration dataset. Data is stored only in this browser&apos;s local storage.</p>
          <Button variant="destructive" onClick={() => setConfirm(true)} data-testid="reset-all">
            <RotateCcw /> Reset all data
          </Button>
        </CardContent>
      </Card>
      {confirm && (
        <Dialog open onOpenChange={setConfirm}>
          <DialogContent size="sm">
            <DialogHeader title="Reset all demonstration data?" description="All changes made in this browser will be lost." />
            <DialogFooter>
              <Button variant="ghost" onClick={() => setConfirm(false)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  resetAll();
                  setConfirm(false);
                  toast.success("Demonstration data restored");
                  router.push("/dashboard");
                }}
                data-testid="confirm-reset-all"
              >
                Reset everything
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function About() {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>About this system</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-slate-700">
          <BrandLogo />
          <p className="pt-2">
            {branding.company.name} {branding.company.appName} — a demonstration of an intelligent operations platform for enquiries, qualification, site visits, quotations and project delivery.
          </p>
          <p className="text-xs text-muted">All customer data is fictional. AI assistants are powered by OpenAI through this portal&apos;s server (configured with the OPENAI_API_KEY environment variable); staff review every AI output. Other integrations, outbound messaging and telephony are simulated and not connected to any external service. Authentication is for demonstration only and is not production-grade security.</p>
          <AIConnectionCard />
          <Link href="/integrations" className="text-xs text-accent-brand hover:underline">
            View simulated integrations
          </Link>
        </CardContent>
      </Card>
      <Card className="overflow-hidden border-[#e8dcc0]">
        <div className="bg-white p-6">
          <LuminaMark />
          <p className="mt-4 text-sm text-slate-700">Designed and developed by {branding.developer.name}.</p>
          <dl className="mt-3 space-y-1 text-xs text-slate-600">
            <div className="flex gap-2">
              <dt className="w-20 text-muted">Website</dt>
              <dd>{branding.developer.website}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-20 text-muted">Email</dt>
              <dd>{branding.developer.email}</dd>
            </div>
            <div className="flex gap-2">
              <dt className="w-20 text-muted">Version</dt>
              <dd>Demonstration build 1.0</dd>
            </div>
          </dl>
        </div>
        <div className={cn("h-1")} style={{ background: `linear-gradient(90deg, ${branding.developer.gold}, #e6d39c)` }} />
      </Card>
    </div>
  );
}
