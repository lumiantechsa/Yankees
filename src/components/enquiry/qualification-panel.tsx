"use client";
import { useEffect, useRef, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleDashed, CircleMinus, Loader2, ShieldCheck, Sparkles, Undo2, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { CriterionState, Enquiry, QualificationStatus } from "@/lib/types";
import { useApp } from "@/lib/store";
import { Button, Card, Field, NativeSelect, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/overlays";
import { Badge, DemoTag, ScoreRing, StatusBadge } from "@/components/shared";
import { cn, fmtDateTime } from "@/lib/utils";

const STEPS = ["Reading customer message", "Validating location & service area", "Checking budget against guidelines", "Evaluating scope, timeline & authority", "Identifying missing information", "Recommending department", "Drafting customer response"];

export const STATE_ICON: Record<CriterionState, { icon: React.ElementType; cls: string; label: string }> = {
  met: { icon: CheckCircle2, cls: "text-emerald-600", label: "Provided" },
  partial: { icon: CircleMinus, cls: "text-amber-500", label: "Partial" },
  concern: { icon: AlertTriangle, cls: "text-orange-600", label: "Flagged" },
  missing: { icon: XCircle, cls: "text-red-500", label: "Missing" },
};

export function QualificationPanel({ enquiry, canEdit }: { enquiry: Enquiry; canEdit: boolean }) {
  const runAssessment = useApp((s) => s.runAssessment);
  const approve = useApp((s) => s.approveQualification);
  const [running, setRunning] = useState(false);
  const [step, setStep] = useState(0);
  const [override, setOverride] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const a = enquiry.assessments[enquiry.assessments.length - 1];
  const prev = enquiry.assessments[enquiry.assessments.length - 2];

  useEffect(() => () => void (timer.current && clearInterval(timer.current)), []);

  const run = () => {
    setRunning(true);
    setStep(0);
    let i = 0;
    timer.current = setInterval(() => {
      i += 1;
      setStep(i);
      if (i >= STEPS.length) {
        clearInterval(timer.current!);
        const res = runAssessment(enquiry.id);
        setRunning(false);
        if (res) toast.success(`Assessment complete — ${res.score}/100`, { description: res.status });
      }
    }, 260);
  };

  return (
    <Card className="overflow-hidden" data-testid="qualification-panel">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
        <div className="flex size-8 items-center justify-center rounded-md bg-accent-brand/10 text-accent-brand">
          <Sparkles className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            AI qualification assessment <DemoTag>Demo AI</DemoTag>
          </h3>
          <p className="text-xs text-muted">{a ? `Last assessed ${fmtDateTime(a.at)} · ${enquiry.assessments.length} run${enquiry.assessments.length > 1 ? "s" : ""}` : "Not yet assessed"}</p>
        </div>
        {canEdit && (
          <Button onClick={run} disabled={running} variant={a ? "outline" : "accent"} data-testid="run-assessment">
            {running ? <Loader2 className="animate-spin" /> : <Sparkles />} {a ? "Re-run AI Assessment" : "Run AI Assessment"}
          </Button>
        )}
      </div>

      {running && (
        <div className="space-y-2 px-4 py-5" data-testid="assessment-running">
          <div className="relative h-1 overflow-hidden rounded bg-slate-100">
            <div className="h-full rounded bg-accent-brand transition-all duration-200" style={{ width: `${(step / STEPS.length) * 100}%` }} />
          </div>
          <ul className="grid gap-1 sm:grid-cols-2">
            {STEPS.map((s, i) => (
              <li key={s} className={cn("flex items-center gap-2 text-xs", i < step ? "text-slate-700" : i === step ? "text-accent-brand" : "text-slate-300")}>
                {i < step ? <CheckCircle2 className="size-3.5 text-emerald-600" /> : i === step ? <Loader2 className="size-3.5 animate-spin" /> : <CircleDashed className="size-3.5" />}
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!running && !a && (
        <div className="px-4 py-8 text-center">
          <p className="text-sm text-slate-700">Run the assessment to score this enquiry, identify missing information and draft a response.</p>
          <p className="mt-1 text-xs text-muted">Evaluates 13 configurable criteria including budget, location, scope, timeline and decision-making authority.</p>
        </div>
      )}

      {!running && a && (
        <div className="grid gap-0 lg:grid-cols-[220px_1fr]">
          <div className="flex flex-col items-center gap-2 border-b border-border p-4 lg:border-b-0 lg:border-r">
            <ScoreRing score={a.score} size={104} stroke={8} />
            <p className="text-[11px] uppercase tracking-wide text-muted">Qualification score</p>
            {prev && (
              <p className={cn("tabular text-xs font-medium", a.score >= prev.score ? "text-emerald-700" : "text-red-700")} data-testid="score-delta">
                {a.score >= prev.score ? "▲" : "▼"} {Math.abs(a.score - prev.score)} from previous ({prev.score})
              </p>
            )}
            <StatusBadge status={enquiry.status} />
            {enquiry.overrides.length > 0 && <Badge tone="violet">Staff override recorded</Badge>}
            <div className={cn("mt-1 w-full rounded-md px-2.5 py-2 text-center text-[11px]", a.siteVisitReady || enquiry.status === "Qualified" ? "bg-emerald-50 text-emerald-800" : "bg-amber-50 text-amber-900")}>
              {a.siteVisitReady || enquiry.status === "Qualified" ? "Ready for a site visit" : "Not yet ready for a site visit"}
            </div>
            {canEdit && (
              <div className="mt-1 flex w-full flex-col gap-1.5">
                {enquiry.status !== "Qualified" && (
                  <Button
                    size="sm"
                    variant={enquiry.status === "Ready for qualification approval" ? "success" : "outline"}
                    onClick={() => {
                      approve(enquiry.id);
                      toast.success("Qualification approved");
                    }}
                    data-testid="approve-qualification"
                  >
                    <ShieldCheck /> Approve qualification
                  </Button>
                )}
                <Button size="sm" variant="ghost" onClick={() => setOverride(true)} data-testid="override-qualification">
                  <Undo2 /> Override status
                </Button>
              </div>
            )}
          </div>
          <div className="space-y-4 p-4">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">Summary of requirements</p>
              <p className="mt-1 text-sm leading-relaxed text-slate-800" data-testid="assessment-summary">
                {a.summary}
              </p>
            </div>
            <div className="rounded-md border border-blue-100 bg-blue-50/50 px-3 py-2">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-blue-900/70">Recommended next action</p>
              <p className="mt-0.5 text-sm text-blue-950" data-testid="recommended-action">
                {a.recommendedAction}
              </p>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Missing information ({a.missing.length})</p>
                {a.missing.length ? (
                  <ul className="space-y-1" data-testid="missing-info">
                    {a.missing.map((m) => (
                      <li key={m} className="flex items-center gap-2 text-sm text-slate-700">
                        <XCircle className="size-3.5 text-red-500" /> {m}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-emerald-700">Nothing outstanding.</p>
                )}
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">Potential concerns ({a.concerns.length})</p>
                {a.concerns.length ? (
                  <ul className="space-y-1">
                    {a.concerns.map((m) => (
                      <li key={m} className="flex gap-2 text-sm text-slate-700">
                        <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-orange-600" /> {m}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-500">None identified.</p>
                )}
              </div>
            </div>
            <details className="group rounded-md border border-border" open>
              <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-xs font-medium text-slate-700">
                Criteria breakdown
                <span className="text-muted group-open:hidden">Show</span>
              </summary>
              <ul className="grid divide-y divide-border border-t border-border sm:grid-cols-1">
                {a.criteria.map((c) => {
                  const I = STATE_ICON[c.state];
                  return (
                    <li key={c.key} className="flex items-start gap-2.5 px-3 py-1.5 text-xs" data-testid={`criterion-${c.key}`} data-state={c.state}>
                      <I.icon className={cn("mt-px size-3.5 shrink-0", I.cls)} />
                      <span className="w-36 shrink-0 font-medium text-slate-700">{c.label}</span>
                      <span className="min-w-0 flex-1 text-slate-600">{c.detail}</span>
                      <span className="tabular shrink-0 text-slate-400">
                        {Math.round(c.earned * 10) / 10}/{c.weight}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </details>
            <p className="text-xs leading-relaxed text-muted" data-testid="assessment-explanation">
              {a.explanation}
            </p>
          </div>
        </div>
      )}
      {override && <OverrideDialog enquiry={enquiry} onClose={() => setOverride(false)} />}
    </Card>
  );
}

function OverrideDialog({ enquiry, onClose }: { enquiry: Enquiry; onClose: () => void }) {
  const overrideQualification = useApp((s) => s.overrideQualification);
  const [status, setStatus] = useState<QualificationStatus>(enquiry.status === "Qualified" ? "Requires manual review" : "Qualified");
  const [reason, setReason] = useState("");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader title="Override qualification" description="Staff always make the final decision. Your reason is recorded in the enquiry history." />
        <DialogBody className="grid gap-3">
          <Field label="New status">
            <NativeSelect value={status} onChange={(e) => setStatus(e.target.value as QualificationStatus)}>
              {["Qualified", "Ready for qualification approval", "Requires manual review", "Awaiting information", "Potentially unsuitable"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Reason">
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Existing customer with confirmed budget from a previous project" data-testid="override-text" />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            disabled={reason.trim().length < 5}
            onClick={() => {
              overrideQualification(enquiry.id, status, reason.trim());
              toast.success("Override recorded");
              onClose();
            }}
            data-testid="override-save"
          >
            Record override
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
