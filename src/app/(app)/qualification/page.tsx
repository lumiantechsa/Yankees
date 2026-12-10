"use client";
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Clock3, Loader2, ShieldCheck, Sparkles, Timer, Ban, SlidersHorizontal } from "lucide-react";
import { toast } from "sonner";
import type { CriterionKey } from "@/lib/types";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { CRITERIA, DEFAULT_WEIGHTS } from "@/lib/data/reference";
import { Button, Card, CardContent, CardHeader, CardTitle, Input, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/overlays";
import { DemoTag, EmptyState, Kpi, PageHeader, ScorePill, StatusBadge } from "@/components/shared";
import { ChartTooltip, axisProps, gridProps, STATUS } from "@/components/charts";
import { fmtRelative, pct } from "@/lib/utils";

export default function QualificationPage() {
  const router = useRouter();
  const enquiries = useApp((s) => s.enquiries);
  const customers = useApp((s) => s.customers);
  const appointments = useApp((s) => s.appointments);
  const settings = useApp((s) => s.settings);
  const runAssessment = useApp((s) => s.runAssessment);
  const updateSettings = useApp((s) => s.updateSettings);
  const { admin } = usePermissions();
  const [view, setView] = useState<"queue" | "review" | "all">("queue");
  const [busy, setBusy] = useState(false);

  const live = useMemo(() => enquiries.filter((e) => !e.archived), [enquiries]);
  const assessed = useMemo(() => live.filter((e) => e.assessments.length), [live]);
  const avgScore = assessed.length ? Math.round(assessed.reduce((a, e) => a + (e.score ?? 0), 0) / assessed.length) : 0;
  const unassessed = live.filter((e) => !e.assessments.length && !["Won", "Lost"].includes(e.stage));
  const held = live.filter((e) => {
    const a = e.assessments[e.assessments.length - 1];
    return a && !a.siteVisitReady && e.status !== "Qualified" && !appointments.some((x) => x.enquiryId === e.id && x.status !== "Tentative" && x.status !== "Cancelled");
  });
  const qualified = live.filter((e) => e.status === "Qualified").length;

  const rows = useMemo(() => {
    const list = live.filter((e) =>
      view === "queue" ? !e.assessments.length && !["Won", "Lost"].includes(e.stage) : view === "review" ? ["Ready for qualification approval", "Requires manual review", "Potentially unsuitable"].includes(e.status) : e.assessments.length > 0,
    );
    return list.sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
  }, [live, view]);

  const distribution = useMemo(() => {
    const bands = [
      { name: "0–24", min: 0, max: 24 },
      { name: "25–49", min: 25, max: 49 },
      { name: "50–74", min: 50, max: 74 },
      { name: "75–100", min: 75, max: 100 },
    ];
    return bands.map((b) => ({ name: b.name, value: assessed.filter((e) => (e.score ?? 0) >= b.min && (e.score ?? 0) <= b.max).length, color: b.min >= 75 ? STATUS.good : b.min >= 50 ? STATUS.warn : STATUS.bad }));
  }, [assessed]);

  const assessAll = () => {
    setBusy(true);
    setTimeout(() => {
      unassessed.forEach((e) => runAssessment(e.id));
      setBusy(false);
      toast.success(`${unassessed.length} enquiries assessed`, { description: "Scores, missing information and draft responses generated." });
    }, 900);
  };

  const totalWeight = Object.values(settings.qualification.weights).reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI Qualification"
        description={
          <span className="inline-flex items-center gap-2">
            Rules-based qualification assistant that scores enquiries before resources are committed. <DemoTag>Simulated AI</DemoTag>
          </span>
        }
        actions={
          <Button variant="accent" size="sm" disabled={!unassessed.length || busy} onClick={assessAll} data-testid="assess-all">
            {busy ? <Loader2 className="animate-spin" /> : <Sparkles />} Assess {unassessed.length} new enquiries
          </Button>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Kpi label="Awaiting assessment" value={unassessed.length} icon={Clock3} />
        <Kpi label="Assessed enquiries" value={assessed.length} sub={`Average score ${avgScore}/100`} icon={Sparkles} />
        <Kpi label="Qualified" value={qualified} sub={`${pct(qualified, assessed.length)}% of assessed`} icon={ShieldCheck} tone="good" />
        <Kpi label="Site visits held pending info" value={held.length} sub={`≈ ${Math.round(held.length * 3.5)} PM hours protected`} icon={Ban} tone="warn" href="/enquiries?status=Awaiting%20information" />
        <Kpi label="Avg. time to assess" value="< 1 min" sub="vs. manual review" icon={Timer} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card>
          <CardHeader>
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { value: "queue", label: `Not yet assessed (${unassessed.length})` },
                { value: "review", label: "Awaiting staff decision" },
                { value: "all", label: "All assessed" },
              ]}
            />
          </CardHeader>
          {rows.length ? (
            <Table>
              <THead>
                <TR>
                  <TH className="pl-4">Enquiry</TH>
                  <TH>Service</TH>
                  <TH>Score</TH>
                  <TH>Status</TH>
                  <TH>Missing</TH>
                  <TH>Received</TH>
                  <TH />
                </TR>
              </THead>
              <TBody>
                {rows.slice(0, 40).map((e) => {
                  const a = e.assessments[e.assessments.length - 1];
                  return (
                    <TR key={e.id} className="cursor-pointer hover:bg-slate-50" onClick={() => router.push(`/enquiries/${e.id}`)}>
                      <TD className="pl-4">
                        <p className="text-sm font-medium">{customers.find((c) => c.id === e.customerId)?.name}</p>
                        <p className="text-[11px] text-muted">{e.ref}</p>
                      </TD>
                      <TD className="text-sm">{e.service}</TD>
                      <TD>
                        <ScorePill score={e.score} />
                      </TD>
                      <TD>
                        <StatusBadge status={e.status} />
                      </TD>
                      <TD className="max-w-[220px] truncate text-xs text-slate-600">{a ? a.missing.join(", ") || "—" : "Not assessed"}</TD>
                      <TD className="whitespace-nowrap text-xs text-muted">{fmtRelative(e.receivedAt)}</TD>
                      <TD onClick={(ev) => ev.stopPropagation()}>
                        {!a ? (
                          <Button
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              const r = runAssessment(e.id);
                              if (r) toast.success(`Scored ${r.score}/100`, { description: r.status });
                            }}
                          >
                            <Sparkles /> Assess
                          </Button>
                        ) : (
                          <Button size="xs" variant="ghost" asChild>
                            <Link href={`/enquiries/${e.id}`}>Review</Link>
                          </Button>
                        )}
                      </TD>
                    </TR>
                  );
                })}
              </TBody>
            </Table>
          ) : (
            <EmptyState title="Nothing in this queue" description="All enquiries have been assessed." />
          )}
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Score distribution</CardTitle>
              <span className="text-xs text-muted">{assessed.length} assessed</span>
            </CardHeader>
            <CardContent className="h-[190px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution} margin={{ top: 8, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="name" {...axisProps} />
                  <YAxis {...axisProps} allowDecimals={false} />
                  <Tooltip cursor={{ fill: "#f1f5f9" }} content={<ChartTooltip />} />
                  <Bar dataKey="value" name="Enquiries" radius={[4, 4, 0, 0]} isAnimationActive={false}>
                    {distribution.map((d) => (
                      <Cell key={d.name} fill={d.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <div>
                <CardTitle className="flex items-center gap-2">
                  <SlidersHorizontal className="size-4 text-slate-400" /> Criteria importance
                </CardTitle>
                <p className="text-xs text-muted">Weights are normalised to 100. Total: {totalWeight}</p>
              </div>
              {admin && (
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    updateSettings((s) => void (s.qualification.weights = { ...DEFAULT_WEIGHTS }));
                    toast.success("Weights reset to defaults");
                  }}
                >
                  Reset
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              {CRITERIA.map((c) => {
                const w = settings.qualification.weights[c.key as CriterionKey];
                return (
                  <div key={c.key} className="flex items-center gap-3 text-xs">
                    <span className="w-36 shrink-0 text-slate-700" title={c.description}>
                      {c.label}
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={25}
                      value={w}
                      disabled={!admin}
                      onChange={(e) => updateSettings((s) => void (s.qualification.weights[c.key as CriterionKey] = Number(e.target.value)))}
                      className="flex-1 accent-[var(--accent-brand)]"
                      aria-label={`${c.label} weight`}
                    />
                    <Input
                      type="number"
                      value={w}
                      min={0}
                      max={25}
                      disabled={!admin}
                      onChange={(e) => updateSettings((s) => void (s.qualification.weights[c.key as CriterionKey] = Math.max(0, Math.min(25, Number(e.target.value) || 0))))}
                      className="tabular h-7 w-14 px-2 text-xs"
                    />
                  </div>
                );
              })}
              <p className="pt-1 text-[11px] text-muted">
                Thresholds: qualified ≥ {settings.qualification.qualifiedThreshold}, manual review ≥ {settings.qualification.reviewThreshold}, site visit ≥ {settings.qualification.siteVisitMinScore}.{" "}
                <Link href="/settings?tab=qualification" className="text-accent-brand hover:underline">
                  More settings
                </Link>
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
