"use client";
import { useMemo, useState } from "react";
import { Sparkles, Check } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { recommendDepartments, recommendProjectManager } from "@/lib/engines/allocation";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/overlays";
import { Button, Field, NativeSelect, Progress, Textarea } from "@/components/ui/primitives";
import { Avatar, Badge } from "@/components/shared";
import { cn } from "@/lib/utils";

export function useAllocation(enquiryId: string) {
  const enquiries = useApp((s) => s.enquiries);
  const employees = useApp((s) => s.employees);
  const projects = useApp((s) => s.projects);
  const appointments = useApp((s) => s.appointments);
  const tasks = useApp((s) => s.tasks);
  const e = enquiries.find((x) => x.id === enquiryId);
  return useMemo(() => {
    if (!e) return null;
    // Department and PM recommendations come from the latest AI assessment (OpenAI).
    // Workload figures are calculated from live records so staff can compare candidates.
    const latest = e.assessments[e.assessments.length - 1];
    const fallback = recommendDepartments(e);
    const dep = {
      primary: latest?.recommendedDepartmentId ?? fallback.primary,
      supporting: latest ? latest.supportingDepartmentId : fallback.supporting,
      reasons: latest?.allocationReasons ?? (latest?.model ? [] : fallback.reasons),
    };
    let candidates = recommendProjectManager({ employees, enquiries, projects, appointments, tasks }, e, dep.primary);
    const aiPm = latest?.recommendedPmId ? candidates.find((c) => c.employee.id === latest.recommendedPmId) : undefined;
    if (aiPm) candidates = [{ ...aiPm, reasons: latest?.pmReasons?.length ? latest.pmReasons : aiPm.reasons }, ...candidates.filter((c) => c !== aiPm)];
    return { dep, candidates, aiModel: latest?.model, aiPmId: aiPm?.employee.id };
  }, [e, employees, enquiries, projects, appointments, tasks]);
}

export function AssignDialog({ enquiryId, onClose }: { enquiryId: string; onClose: () => void }) {
  const e = useApp((s) => s.enquiries.find((x) => x.id === enquiryId));
  const departments = useApp((s) => s.departments);
  const assignEnquiry = useApp((s) => s.assignEnquiry);
  const alloc = useAllocation(enquiryId);
  const recPm = alloc?.candidates[0]?.employee.id;
  const [dep, setDep] = useState(e?.departmentId ?? alloc?.dep.primary ?? "");
  const [sup, setSup] = useState(e?.supportingDepartmentId ?? alloc?.dep.supporting ?? "");
  const [pm, setPm] = useState(e?.assignedPmId ?? recPm ?? "");
  const [reason, setReason] = useState("");
  if (!e || !alloc) return null;
  const overriding = pm !== recPm || dep !== alloc.dep.primary;

  const save = () => {
    if (!dep || !pm) return toast.error("Choose a department and project manager.");
    if (overriding && reason.trim().length < 4) return toast.error("Please record a reason for overriding the recommendation.");
    assignEnquiry(e.id, { departmentId: dep, supportingDepartmentId: sup || undefined, pmId: pm, overrideReason: overriding ? reason.trim() : undefined });
    toast.success("Allocation saved", { description: "Workload and records updated." });
    onClose();
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg">
        <DialogHeader title="Department & project manager allocation" description={`${e.ref} · ${e.service}${e.suburb ? ` · ${e.suburb}` : ""}`} />
        <DialogBody className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Primary department">
              <NativeSelect value={dep} onChange={(x) => setDep(x.target.value)}>
                {departments
                  .filter((d) => d.services.length)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {d.id === alloc.dep.primary ? " (recommended)" : ""}
                    </option>
                  ))}
              </NativeSelect>
            </Field>
            <Field label="Supporting department">
              <NativeSelect value={sup} onChange={(x) => setSup(x.target.value)}>
                <option value="">None</option>
                {departments
                  .filter((d) => d.services.length && d.id !== dep)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                      {d.id === alloc.dep.supporting ? " (recommended)" : ""}
                    </option>
                  ))}
              </NativeSelect>
            </Field>
          </div>
          <ul className="space-y-1 text-xs text-slate-600">
            {alloc.dep.reasons.map((r) => (
              <li key={r} className="flex gap-1.5">
                <Sparkles className="mt-0.5 size-3 shrink-0 text-accent-brand" /> {r}
              </li>
            ))}
          </ul>
          <div>
            <p className="mb-2 text-xs font-medium text-slate-600">Project manager — ranked by suitability, workload and availability</p>
            <div className="space-y-1.5">
              {alloc.candidates.slice(0, 5).map((c, i) => (
                <button
                  key={c.employee.id}
                  onClick={() => setPm(c.employee.id)}
                  className={cn("flex w-full cursor-pointer items-start gap-3 rounded-md border p-2.5 text-left transition-colors", pm === c.employee.id ? "border-accent-brand bg-blue-50/50" : "border-border hover:bg-slate-50")}
                  data-testid={`pm-option-${c.employee.id}`}
                >
                  <Avatar name={c.employee.name} color={c.employee.avatarColor} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-medium">{c.employee.name}</p>
                      {i === 0 && <Badge tone="teal">Recommended</Badge>}
                      <span className="tabular ml-auto text-xs text-muted">Match {Math.max(0, c.score)}</span>
                    </div>
                    <p className="text-xs text-muted">{c.employee.title}</p>
                    <p className="mt-1 text-[11px] text-slate-600">{c.reasons.join(" · ")}</p>
                    <Progress value={Math.min(100, c.workload.pct)} className="mt-1.5 h-1" indicatorClassName={c.workload.pct > 100 ? "bg-red-500" : c.workload.pct > 80 ? "bg-amber-500" : "bg-emerald-500"} />
                  </div>
                  {pm === c.employee.id && <Check className="size-4 text-accent-brand" />}
                </button>
              ))}
            </div>
          </div>
          {overriding && (
            <Field label="Reason for overriding the recommendation">
              <Textarea value={reason} onChange={(x) => setReason(x.target.value)} className="min-h-14" placeholder="e.g. Customer previously worked with this project manager" />
            </Field>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} data-testid="assign-save">
            {overriding ? "Save with override" : "Approve allocation"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
