"use client";
import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, CircleDashed, CircleMinus, Loader2, ShieldCheck, Sparkles, Undo2, XCircle } from "lucide-react";
import { toast } from "sonner";
import type { CriterionState, Enquiry, QualificationStatus } from "@/lib/types";
import { useApp } from "@/lib/store";
import { Button, Card, Field, NativeSelect, Textarea } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/overlays";
import { AIBadge, Badge, ScoreRing, StatusBadge } from "@/components/shared";
import { runQualification } from "@/lib/ai/actions";
import { aiErrorMessage } from "@/lib/ai/client";
import { cn, fmtDateTime } from "@/lib/utils";

const STEPS = ["Reading the enquiry, customer details and conversation", "Checking location, service area and budget guideline", "Evaluating scope, timeline, readiness and authority", "Identifying missing information and risks", "Recommending department and project manager", "Drafting the customer response"];

export const STATE_ICON: Record<CriterionState, { icon: React.ElementType; cls: string; label: string }> = {
  met: { icon: CheckCircle2, cls: "text-emerald-600", label: "Provided" },
  partial: { icon: CircleMinus, cls: "text-amber-500", label: "Partial" },
  concern: { icon: AlertTriangle, cls: "text-orange-600", label: "Flagged" },
  missing: { icon: XCircle, cls: "text-red-500", label: "Missing" },
};

export function QualificationPanel({ enquiry, canEdit }: { enquiry: Enquiry; canEdit: boolean }) {
  const approve = useApp((s) => s.approveQualification);
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [override, setOverride] = useState(false);
  const a = enquiry.assessments[enquiry.assessments.length - 1];
  const prev = enquiry.assessments[enquiry.assessments.length - 2];

  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 500);
    return () => clearInterval(t);
  }, [running]);

  const run = async () => {
    setRunning(true);
    setElapsed(0);
    setError(null);
    try {
      const res = await runQualification(enquiry.id);
      if (res) toast.success(`Assessment complete — ${res.score}/100`, { description: res.status });
    } catch (e) {
      const msg = aiErrorMessage(e);
      setError(msg);
      toast.error("AI assessment failed", { description: msg });
    } finally {
      setRunning(false);
    }
  };

  return (
    <Card className="overflow-hidden" data-testid="qualification-panel">
      <div className="flex flex-wrap items-center gap-3 border-b border-border px-4 py-3">
        <div className="flex size-8 items-center justify-center rounded-md bg-accent-brand/10 text-accent-brand">
          <Sparkles className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="flex items-center gap-2 text-sm font-semibold">
            AI qualification assessment <AIBadge model={running ? undefined : a?.model} />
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
          <p className="flex items-center gap-2 text-sm text-slate-700">
            <Loader2 className="size-4 animate-spin text-accent-brand" /> Analysing with OpenAI… <span className="tabular text-xs text-muted">{elapsed}s</span>
          </p>
          <p className="text-xs text-muted">The assessment covers:</p>
          <ul className="grid gap-1 sm:grid-cols-2">
            {STEPS.map((s) => (
              <li key={s} className="flex items-center gap-2 text-xs text-slate-600">
                <CircleDashed className="size-3.5 text-slate-300" />
                {s}
              </li>
            ))}
          </ul>
        </div>
      )}

      {!running && error && (
        <div className="mx-4 mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" data-testid="ai-error">
          {error}
        </div>
      )}

      {!running && !a && (
        <div className="px-4 py-8 text-center">
          <p className="text-sm text-slate-700">Run the assessment to score this enquiry, identify missing information and draft a response.</p>
          <p className="mt-1 text-xs text-muted">OpenAI evaluates 13 criteria including budget, location, scope, timeline and decision-making authority; your configured weights and thresholds set the score.</p>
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
