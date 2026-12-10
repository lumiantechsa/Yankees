"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Search, Inbox, Users, FolderKanban, FileText, HardHat, MapPin } from "lucide-react";
import { toast } from "sonner";
import { Dialog as D } from "radix-ui";
import type { Customer, EnquirySource, Priority, ServiceType, Task } from "@/lib/types";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { SERVICES, SUBURBS } from "@/lib/data/reference";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/overlays";
import { Button, Field, Input, NativeSelect, Textarea } from "@/components/ui/primitives";
import { usePermissions } from "@/lib/hooks";
import { cn } from "@/lib/utils";

export function findDuplicates(customers: Customer[], q: { name?: string; email?: string; phone?: string }) {
  const norm = (s?: string) => (s ?? "").toLowerCase().replace(/[^a-z0-9@.]/g, "");
  const digits = (s?: string) => (s ?? "").replace(/\D/g, "").slice(-9);
  return customers.filter(
    (c) =>
      (q.email && norm(c.email) === norm(q.email)) ||
      (q.phone && digits(q.phone).length >= 9 && digits(c.phone) === digits(q.phone)) ||
      (q.name && q.name.trim().length > 4 && norm(c.name) === norm(q.name)),
  );
}

// ── New enquiry
export function NewEnquiryDialog() {
  const open = useUI((s) => s.newEnquiry);
  const setUI = useUI((s) => s.set);
  if (!open) return null;
  return <NewEnquiryForm onClose={() => setUI({ newEnquiry: false })} />;
}

export function NewEnquiryForm({ onClose, customerId: presetCustomer }: { onClose: () => void; customerId?: string }) {
  const router = useRouter();
  const customers = useApp((s) => s.customers);
  const createEnquiry = useApp((s) => s.createEnquiry);
  const [existingId, setExistingId] = useState(presetCustomer ?? "");
  const [c, setC] = useState({ name: "", email: "", phone: "", type: "Residential" as Customer["type"] });
  const [f, setF] = useState({ source: "Telephone" as EnquirySource, service: "Kitchen Renovation" as ServiceType, priority: "Medium" as Priority, message: "", suburb: "", address: "", budgetMin: "", budgetMax: "", startDate: "" });
  const dups = useMemo(() => (existingId ? [] : findDuplicates(customers, c)), [customers, c, existingId]);

  const submit = () => {
    if (!existingId && (!c.name.trim() || (!c.email.trim() && !c.phone.trim()))) return toast.error("Customer name and an email or phone number are required.");
    if (!f.message.trim()) return toast.error("Please capture the customer's message.");
    const id = createEnquiry({
      customerId: existingId || undefined,
      customer: existingId ? undefined : { ...c, suburb: f.suburb },
      source: f.source,
      service: f.service,
      priority: f.priority,
      message: f.message.trim(),
      suburb: f.suburb || undefined,
      address: f.address || undefined,
      budgetMin: f.budgetMin ? Number(f.budgetMin) : undefined,
      budgetMax: f.budgetMax ? Number(f.budgetMax) : f.budgetMin ? Number(f.budgetMin) : undefined,
      startDate: f.startDate || undefined,
    });
    toast.success("Enquiry created", { description: "Added to the enquiry inbox." });
    onClose();
    router.push(`/enquiries/${id}`);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader title="New enquiry" description="Capture a telephone, walk-in or referral enquiry." />
        <DialogBody className="grid gap-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Existing customer" className="sm:col-span-2">
              <NativeSelect value={existingId} onChange={(e) => setExistingId(e.target.value)}>
                <option value="">— New customer —</option>
                {[...customers].sort((a, b) => a.name.localeCompare(b.name)).map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name} · {x.phone}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            {!existingId && (
              <>
                <Field label="Customer name">
                  <Input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} data-testid="enq-name" />
                </Field>
                <Field label="Customer type">
                  <NativeSelect value={c.type} onChange={(e) => setC({ ...c, type: e.target.value as Customer["type"] })}>
                    <option>Residential</option>
                    <option>Commercial</option>
                  </NativeSelect>
                </Field>
                <Field label="Email">
                  <Input type="email" value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} placeholder="name@example.com" data-testid="enq-email" />
                </Field>
                <Field label="Telephone">
                  <Input value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} placeholder="+27 82 555 0000" data-testid="enq-phone" />
                </Field>
                {dups.length > 0 && (
                  <div className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 sm:col-span-2" data-testid="duplicate-warning">
                    <AlertTriangle className="size-4 shrink-0 text-amber-600" />
                    <div>
                      Possible duplicate customer: <strong>{dups.map((d) => d.name).join(", ")}</strong>.{" "}
                      <button className="cursor-pointer font-medium underline" onClick={() => setExistingId(dups[0].id)}>
                        Use existing record
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Source">
              <NativeSelect value={f.source} onChange={(e) => setF({ ...f, source: e.target.value as EnquirySource })}>
                {(["Website", "Email", "WhatsApp", "Telephone", "Manual", "Referral"] as EnquirySource[]).map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Requested service">
              <NativeSelect value={f.service} onChange={(e) => setF({ ...f, service: e.target.value as ServiceType })} data-testid="enq-service">
                {SERVICES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Priority">
              <NativeSelect value={f.priority} onChange={(e) => setF({ ...f, priority: e.target.value as Priority })}>
                {["Low", "Medium", "High", "Urgent"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </NativeSelect>
            </Field>
          </div>
          <Field label="Customer message / requirements">
            <Textarea value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} placeholder="What does the customer need?" data-testid="enq-message" />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Suburb">
              <NativeSelect value={f.suburb} onChange={(e) => setF({ ...f, suburb: e.target.value })}>
                <option value="">Unknown</option>
                {SUBURBS.map((s) => (
                  <option key={s.name}>{s.name}</option>
                ))}
                <option>Paarl</option>
                <option>Stellenbosch</option>
              </NativeSelect>
            </Field>
            <Field label="Street address">
              <Input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="e.g. 12 Marine Drive" />
            </Field>
            <Field label="Budget from (R)">
              <Input type="number" min={0} value={f.budgetMin} onChange={(e) => setF({ ...f, budgetMin: e.target.value })} />
            </Field>
            <Field label="Budget to (R)">
              <Input type="number" min={0} value={f.budgetMax} onChange={(e) => setF({ ...f, budgetMax: e.target.value })} />
            </Field>
            <Field label="Preferred start" className="sm:col-span-2">
              <Input value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} placeholder="e.g. March 2027" />
            </Field>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} data-testid="enq-submit">
            Create enquiry
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── New / edit customer
export function NewCustomerDialog() {
  const open = useUI((s) => s.newCustomer);
  const setUI = useUI((s) => s.set);
  if (!open) return null;
  return <CustomerForm onClose={() => setUI({ newCustomer: false })} />;
}

export function CustomerForm({ onClose, existing }: { onClose: () => void; existing?: Customer }) {
  const router = useRouter();
  const customers = useApp((s) => s.customers);
  const createCustomer = useApp((s) => s.createCustomer);
  const updateCustomer = useApp((s) => s.updateCustomer);
  const [c, setC] = useState({
    name: existing?.name ?? "",
    email: existing?.email ?? "",
    phone: existing?.phone ?? "",
    address: existing?.address ?? "",
    suburb: existing?.suburb ?? "",
    type: existing?.type ?? ("Residential" as Customer["type"]),
    company: existing?.company ?? "",
  });
  const dups = useMemo(() => findDuplicates(customers, c).filter((d) => d.id !== existing?.id), [customers, c, existing?.id]);
  const submit = () => {
    if (!c.name.trim()) return toast.error("Customer name is required.");
    if (existing) {
      updateCustomer(existing.id, { ...c, company: c.company || undefined });
      toast.success("Customer updated");
      onClose();
    } else {
      const id = createCustomer({ ...c, company: c.company || undefined });
      toast.success("Customer created");
      onClose();
      router.push(`/customers/${id}`);
    }
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader title={existing ? "Edit customer" : "New customer"} />
        <DialogBody className="grid gap-3 sm:grid-cols-2">
          <Field label="Full name" className="sm:col-span-2">
            <Input value={c.name} onChange={(e) => setC({ ...c, name: e.target.value })} data-testid="cus-name" />
          </Field>
          <Field label="Email">
            <Input value={c.email} onChange={(e) => setC({ ...c, email: e.target.value })} />
          </Field>
          <Field label="Telephone">
            <Input value={c.phone} onChange={(e) => setC({ ...c, phone: e.target.value })} />
          </Field>
          <Field label="Street address">
            <Input value={c.address} onChange={(e) => setC({ ...c, address: e.target.value })} />
          </Field>
          <Field label="Suburb">
            <NativeSelect value={c.suburb} onChange={(e) => setC({ ...c, suburb: e.target.value })}>
              <option value="">—</option>
              {SUBURBS.map((s) => (
                <option key={s.name}>{s.name}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Type">
            <NativeSelect value={c.type} onChange={(e) => setC({ ...c, type: e.target.value as Customer["type"] })}>
              <option>Residential</option>
              <option>Commercial</option>
            </NativeSelect>
          </Field>
          <Field label="Company (optional)">
            <Input value={c.company} onChange={(e) => setC({ ...c, company: e.target.value })} />
          </Field>
          {dups.length > 0 && (
            <div className="flex gap-2 rounded-md border border-amber-200 bg-amber-50 p-2.5 text-xs text-amber-900 sm:col-span-2" data-testid="duplicate-warning">
              <AlertTriangle className="size-4 shrink-0 text-amber-600" /> Possible duplicate of {dups.map((d) => d.name).join(", ")} (matching name, email or phone).
            </div>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} data-testid="cus-save">
            {existing ? "Save" : "Create customer"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── New / edit task
export function NewTaskDialog() {
  const state = useUI((s) => s.newTask);
  const setUI = useUI((s) => s.set);
  if (!state.open) return null;
  return <TaskForm projectId={state.projectId} enquiryId={state.enquiryId} onClose={() => setUI({ newTask: { open: false } })} />;
}

export function TaskForm({ onClose, existing, projectId, enquiryId }: { onClose: () => void; existing?: Task; projectId?: string; enquiryId?: string }) {
  const employees = useApp((s) => s.employees);
  const projects = useApp((s) => s.projects);
  const enquiries = useApp((s) => s.enquiries);
  const userId = useApp((s) => s.session.userId);
  const createTask = useApp((s) => s.createTask);
  const updateTask = useApp((s) => s.updateTask);
  const due0 = existing ? existing.dueDate.slice(0, 10) : new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10);
  const [t, setT] = useState({
    title: existing?.title ?? "",
    description: existing?.description ?? "",
    assigneeId: existing?.assigneeId ?? userId,
    projectId: existing?.projectId ?? projectId ?? "",
    enquiryId: existing?.enquiryId ?? enquiryId ?? "",
    priority: existing?.priority ?? ("Medium" as Priority),
    dueDate: due0,
    checklist: existing?.checklist.map((c) => c.label).join("\n") ?? "",
  });
  const submit = () => {
    if (!t.title.trim()) return toast.error("Task title is required.");
    const project = projects.find((p) => p.id === t.projectId);
    const enquiry = enquiries.find((e) => e.id === t.enquiryId);
    const dep = project?.departmentId ?? enquiry?.departmentId ?? employees.find((e) => e.id === t.assigneeId)?.departmentId ?? "dep-ops";
    const checklist = t.checklist
      .split("\n")
      .map((x) => x.trim())
      .filter(Boolean)
      .map((label, i) => ({ id: existing?.checklist[i]?.label === label ? existing.checklist[i].id : `cl-${Date.now()}-${i}`, label, done: existing?.checklist.find((c) => c.label === label)?.done ?? false }));
    const payload = { title: t.title.trim(), description: t.description, assigneeId: t.assigneeId, projectId: t.projectId || undefined, enquiryId: t.enquiryId || undefined, priority: t.priority, dueDate: new Date(`${t.dueDate}T16:00:00`).toISOString(), departmentId: dep, checklist };
    if (existing) {
      updateTask(existing.id, payload);
      toast.success("Task updated");
    } else {
      createTask(payload);
      toast.success("Task created");
    }
    onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader title={existing ? "Edit task" : "New task"} />
        <DialogBody className="grid gap-3 sm:grid-cols-2">
          <Field label="Title" className="sm:col-span-2">
            <Input value={t.title} onChange={(e) => setT({ ...t, title: e.target.value })} data-testid="task-title" />
          </Field>
          <Field label="Description" className="sm:col-span-2">
            <Textarea value={t.description} onChange={(e) => setT({ ...t, description: e.target.value })} className="min-h-14" />
          </Field>
          <Field label="Assigned to">
            <NativeSelect value={t.assigneeId} onChange={(e) => setT({ ...t, assigneeId: e.target.value })}>
              {employees.map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Due date">
            <Input type="date" value={t.dueDate} onChange={(e) => setT({ ...t, dueDate: e.target.value })} />
          </Field>
          <Field label="Related project">
            <NativeSelect value={t.projectId} onChange={(e) => setT({ ...t, projectId: e.target.value })}>
              <option value="">—</option>
              {projects
                .filter((p) => p.status !== "Completed")
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.ref} · {p.name}
                  </option>
                ))}
            </NativeSelect>
          </Field>
          <Field label="Priority">
            <NativeSelect value={t.priority} onChange={(e) => setT({ ...t, priority: e.target.value as Priority })}>
              {["Low", "Medium", "High", "Urgent"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Related enquiry" className="sm:col-span-2">
            <NativeSelect value={t.enquiryId} onChange={(e) => setT({ ...t, enquiryId: e.target.value })}>
              <option value="">—</option>
              {enquiries
                .filter((e) => !e.archived && !["Won", "Lost"].includes(e.stage))
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.ref} · {e.service}
                  </option>
                ))}
            </NativeSelect>
          </Field>
          <Field label="Checklist (one item per line)" className="sm:col-span-2">
            <Textarea value={t.checklist} onChange={(e) => setT({ ...t, checklist: e.target.value })} className="min-h-16" />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={submit} data-testid="task-save">
            {existing ? "Save" : "Create task"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── Global search (⌘K)
export function GlobalSearch() {
  const open = useUI((s) => s.searchOpen);
  const setUI = useUI((s) => s.set);
  const router = useRouter();
  const s = useApp();
  const { can } = usePermissions();
  const [q, setQ] = useState("");
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setUI({ searchOpen: true });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setUI]);

  const results = useMemo(() => {
    const term = q.trim().toLowerCase();
    if (term.length < 2) return [];
    const m = (...xs: (string | undefined)[]) => xs.some((x) => x?.toLowerCase().includes(term));
    const out: { group: string; icon: React.ElementType; label: string; sub: string; href: string }[] = [];
    const cust = (id: string) => s.customers.find((c) => c.id === id)?.name ?? "";
    if (can("enquiries"))
      s.enquiries.filter((e) => m(e.ref, cust(e.customerId), e.service, e.suburb, e.message)).slice(0, 6).forEach((e) => out.push({ group: "Enquiries", icon: Inbox, label: `${e.ref} · ${cust(e.customerId)}`, sub: `${e.service} · ${e.stage}`, href: `/enquiries/${e.id}` }));
    if (can("customers"))
      s.customers.filter((c) => m(c.name, c.email, c.phone, c.suburb, c.company)).slice(0, 5).forEach((c) => out.push({ group: "Customers", icon: Users, label: c.name, sub: `${c.suburb || "—"} · ${c.phone}`, href: `/customers/${c.id}` }));
    if (can("projects"))
      s.projects.filter((p) => m(p.ref, p.name, cust(p.customerId))).slice(0, 5).forEach((p) => out.push({ group: "Projects", icon: FolderKanban, label: `${p.ref} · ${p.name}`, sub: `${cust(p.customerId)} · ${p.status}`, href: `/projects/${p.id}` }));
    if (can("quotations"))
      s.quotations.filter((x) => m(x.ref, x.title, cust(x.customerId))).slice(0, 4).forEach((x) => out.push({ group: "Quotations", icon: FileText, label: `${x.ref} · ${x.title}`, sub: `${cust(x.customerId)} · ${x.status}`, href: `/quotations/${x.id}` }));
    if (can("site-visits"))
      s.appointments.filter((a) => a.type === "Site visit" && m(a.title, a.location)).slice(0, 3).forEach((a) => out.push({ group: "Site visits", icon: MapPin, label: a.title, sub: `${new Date(a.start).toLocaleDateString("en-ZA")} · ${a.status}`, href: `/site-visits/${a.id}` }));
    if (can("team"))
      s.employees.filter((e) => m(e.name, e.title)).slice(0, 4).forEach((e) => out.push({ group: "Staff", icon: HardHat, label: e.name, sub: e.title, href: `/team?employee=${e.id}` }));
    return out;
  }, [q, s, can]);

  const go = (href: string) => {
    setUI({ searchOpen: false });
    setQ("");
    router.push(href);
  };

  return (
    <D.Root open={open} onOpenChange={(o) => setUI({ searchOpen: o })}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-50 bg-slate-950/40" />
        <D.Content className="fixed left-1/2 top-[12vh] z-50 w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 overflow-hidden rounded-lg border border-border bg-surface shadow-2xl outline-none" aria-describedby={undefined}>
          <D.Title className="sr-only">Search</D.Title>
          <div className="flex items-center gap-2 border-b border-border px-3">
            <Search className="size-4 text-slate-400" />
            <input
              autoFocus
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setIdx(0);
              }}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") setIdx((i) => Math.min(results.length - 1, i + 1));
                if (e.key === "ArrowUp") setIdx((i) => Math.max(0, i - 1));
                if (e.key === "Enter" && results[idx]) go(results[idx].href);
              }}
              placeholder="Search enquiries, customers, projects, quotations, staff…"
              className="h-12 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
              data-testid="global-search-input"
            />
          </div>
          <div className="max-h-[60vh] overflow-y-auto p-1.5 scrollbar-thin">
            {q.trim().length < 2 && <p className="px-3 py-6 text-center text-xs text-muted">Type at least two characters to search across the portal.</p>}
            {q.trim().length >= 2 && !results.length && <p className="px-3 py-6 text-center text-xs text-muted">No matching records.</p>}
            {results.map((r, i) => (
              <button key={r.href + i} onClick={() => go(r.href)} onMouseEnter={() => setIdx(i)} className={cn("flex w-full cursor-pointer items-center gap-3 rounded-md px-2.5 py-2 text-left", i === idx && "bg-slate-100")}>
                <r.icon className="size-4 shrink-0 text-slate-400" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-slate-800">{r.label}</span>
                  <span className="block truncate text-xs text-muted">{r.sub}</span>
                </span>
                <span className="text-[10px] uppercase tracking-wide text-slate-400">{r.group}</span>
              </button>
            ))}
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
