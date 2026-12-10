"use client";
import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, Legend as RLegend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, FileBarChart2 } from "lucide-react";
import { toast } from "sonner";
import type { Enquiry } from "@/lib/types";
import { useApp } from "@/lib/store";
import { useNow } from "@/lib/hooks";
import { monthlySeries } from "@/lib/engines/metrics";
import { quoteTotals } from "@/lib/engines/quotation";
import { Button, Card, CardContent, CardHeader, CardTitle, NativeSelect, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Kpi, PageHeader } from "@/components/shared";
import { ChartTooltip, Donut, HBarList, Legend, SERIES, axisProps, gridProps } from "@/components/charts";
import { downloadCsv, groupCount, pct, randCompact } from "@/lib/utils";

const QUALIFIED_STAGES = ["Qualified", "Assigned to project manager", "Site visit scheduled", "Site assessment completed", "Quotation preparation", "Quotation sent", "Negotiation", "Won"];

export default function ReportsPage() {
  const state = useApp((s) => s);
  const { enquiries, customers, employees, departments, quotations, projects, appointments } = state;
  const vatRate = state.settings.finance.vatRate;
  const [range, setRange] = useState("90");
  const [dep, setDep] = useState("");
  const [pm, setPm] = useState("");

  const nowMs = useNow().getTime();
  const inRange = useMemo(() => {
    const cutoff = range === "all" ? 0 : nowMs - Number(range) * 864e5;
    return enquiries.filter((e) => !e.archived && new Date(e.receivedAt).getTime() >= cutoff && (!dep || e.departmentId === dep) && (!pm || e.assignedPmId === pm));
  }, [enquiries, range, dep, pm, nowMs]);

  const qualified = inRange.filter((e) => e.status === "Qualified" || QUALIFIED_STAGES.includes(e.stage));
  const won = inRange.filter((e) => e.stage === "Won");
  const lost = inRange.filter((e) => e.stage === "Lost");
  const visits = appointments.filter((a) => a.type === "Site visit" && inRange.some((e) => e.id === a.enquiryId));
  const visitsToQuote = visits.filter((a) => a.outcome === "Proceed to quotation").length;
  const prevented = inRange.filter((e) => e.assessments.length && !e.assessments[e.assessments.length - 1].siteVisitReady && !appointments.some((a) => a.enquiryId === e.id && a.status !== "Tentative")).length;

  const bySource = useMemo(() => Object.entries(groupCount(inRange, (e) => e.source)).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value), [inRange]);
  const byService = useMemo(() => Object.entries(groupCount(inRange, (e) => e.service)).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, 8), [inRange]);
  const lostReasons = useMemo(() => Object.entries(groupCount(lost, (e) => e.lostReason ?? "Not specified")).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value), [lost]);
  const series = useMemo(() => monthlySeries(state), [state]);

  const pmRows = useMemo(
    () =>
      employees
        .filter((e) => e.appRole === "pm")
        .map((e) => {
          const mine = inRange.filter((x) => x.assignedPmId === e.id);
          const w = mine.filter((x) => x.stage === "Won");
          const l = mine.filter((x) => x.stage === "Lost");
          const resp = mine.filter((x) => x.firstResponseAt).map((x) => (new Date(x.firstResponseAt!).getTime() - new Date(x.receivedAt).getTime()) / 36e5);
          return {
            e,
            assigned: mine.length,
            won: w.length,
            lost: l.length,
            conversion: pct(w.length, w.length + l.length),
            value: w.reduce((a, x) => a + x.estimatedValue, 0),
            response: resp.length ? resp.reduce((a, b) => a + b, 0) / resp.length : 0,
            active: projects.filter((p) => p.pmId === e.id && p.status !== "Completed").length,
          };
        })
        .sort((a, b) => b.value - a.value),
    [employees, inRange, projects],
  );

  const depRows = useMemo(
    () =>
      departments
        .map((d) => {
          const mine = inRange.filter((x) => x.departmentId === d.id);
          const w = mine.filter((x) => x.stage === "Won").length;
          const l = mine.filter((x) => x.stage === "Lost").length;
          return { d, enquiries: mine.length, qualified: mine.filter((x) => QUALIFIED_STAGES.includes(x.stage) || x.status === "Qualified").length, won: w, conversion: pct(w, w + l), pipeline: mine.filter((x) => !["Won", "Lost"].includes(x.stage)).reduce((a, x) => a + x.estimatedValue, 0) };
        })
        .filter((r) => r.enquiries > 0)
        .sort((a, b) => b.enquiries - a.enquiries),
    [departments, inRange],
  );

  const quoteRows = quotations.filter((q) => inRange.some((e) => e.id === q.enquiryId) || !q.enquiryId);
  const acceptedValue = quoteRows.filter((q) => q.status === "Accepted").reduce((a, q) => a + quoteTotals(q, vatRate).net, 0);

  const exportAll = () => {
    const name = (e: Enquiry) => customers.find((c) => c.id === e.customerId)?.name ?? "";
    downloadCsv(`enquiry-report-${range}d.csv`, [
      ["Reference", "Received", "Customer", "Source", "Service", "Suburb", "Score", "Status", "Stage", "Department", "Project manager", "Estimated value", "Lost reason"],
      ...inRange.map((e) => [e.ref, e.receivedAt.slice(0, 10), name(e), e.source, e.service, e.suburb ?? "", e.score ?? "", e.status, e.stage, departments.find((d) => d.id === e.departmentId)?.name ?? "", employees.find((x) => x.id === e.assignedPmId)?.name ?? "", e.estimatedValue, e.lostReason ?? ""]),
    ]);
    toast.success(`Exported ${inRange.length} enquiries`);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports and Analytics"
        description="Conversion, qualification, team performance and revenue — filtered live from the operational records."
        actions={
          <Button variant="outline" size="sm" onClick={exportAll} data-testid="export-report">
            <Download /> Export CSV
          </Button>
        }
      />
      <Card>
        <CardContent className="flex flex-wrap items-center gap-2 py-3">
          <FileBarChart2 className="size-4 text-slate-400" />
          <NativeSelect value={range} onChange={(e) => setRange(e.target.value)} className="h-8 w-40 text-xs" aria-label="Date range" data-testid="report-range">
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
            <option value="180">Last 6 months</option>
            <option value="all">All time</option>
          </NativeSelect>
          <NativeSelect value={dep} onChange={(e) => setDep(e.target.value)} className="h-8 w-52 text-xs" aria-label="Department">
            <option value="">All departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </NativeSelect>
          <NativeSelect value={pm} onChange={(e) => setPm(e.target.value)} className="h-8 w-48 text-xs" aria-label="Project manager">
            <option value="">All project managers</option>
            {employees
              .filter((e) => e.appRole === "pm")
              .map((e) => (
                <option key={e.id} value={e.id}>
                  {e.name}
                </option>
              ))}
          </NativeSelect>
          <span className="ml-auto text-xs text-muted">{inRange.length} enquiries in scope</span>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6">
        <Kpi label="Enquiries" value={inRange.length} testId="report-enquiries" />
        <Kpi label="Qualified" value={`${pct(qualified.length, inRange.length)}%`} sub={`${qualified.length} enquiries`} />
        <Kpi label="Win rate" value={`${pct(won.length, won.length + lost.length)}%`} sub={`${won.length} won · ${lost.length} lost`} tone="good" />
        <Kpi label="Won value" value={randCompact(won.reduce((a, e) => a + e.estimatedValue, 0))} />
        <Kpi label="Visits → quotation" value={`${pct(visitsToQuote, visits.filter((v) => v.status === "Completed").length)}%`} sub={`${visits.length} site visits`} />
        <Kpi label="Visits avoided by AI" value={prevented} sub="held pending information" tone="warn" />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Enquiries, qualified and won by month</CardTitle>
          </CardHeader>
          <CardContent className="h-[260px]">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="label" {...axisProps} />
                <YAxis {...axisProps} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} />
                <RLegend content={() => <Legend className="mt-2 justify-center" items={[{ label: "Enquiries", color: SERIES[0] }, { label: "Qualified", color: SERIES[2] }, { label: "Won", color: SERIES[1] }]} />} />
                <Area type="monotone" dataKey="enquiries" name="Enquiries" stroke={SERIES[0]} fill={SERIES[0]} fillOpacity={0.08} strokeWidth={2} isAnimationActive={false} />
                <Area type="monotone" dataKey="qualified" name="Qualified" stroke={SERIES[2]} fill={SERIES[2]} fillOpacity={0.08} strokeWidth={2} isAnimationActive={false} />
                <Area type="monotone" dataKey="won" name="Won" stroke={SERIES[1]} fill={SERIES[1]} fillOpacity={0.08} strokeWidth={2} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Enquiry sources</CardTitle>
          </CardHeader>
          <CardContent>
            <Donut data={bySource} height={150} centerValue={inRange.length} centerLabel="Enquiries" />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Enquiries by service</CardTitle>
          </CardHeader>
          <CardContent>
            <HBarList data={byService} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Lost reasons</CardTitle>
          </CardHeader>
          <CardContent>{lostReasons.length ? <HBarList data={lostReasons} color={SERIES[1]} /> : <p className="text-sm text-muted">No lost enquiries in this period.</p>}</CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Quotation outcomes</CardTitle>
            <span className="text-xs text-muted">{randCompact(acceptedValue)} accepted</span>
          </CardHeader>
          <CardContent>
            <Donut data={Object.entries(groupCount(quoteRows, (q) => q.status)).map(([name, value]) => ({ name, value }))} height={140} centerValue={quoteRows.length} centerLabel="Quotes" />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Project manager performance</CardTitle>
          <Button
            size="xs"
            variant="ghost"
            onClick={() => downloadCsv("pm-performance.csv", [["Project manager", "Assigned", "Won", "Lost", "Conversion %", "Won value", "Avg response (h)", "Active projects"], ...pmRows.map((r) => [r.e.name, r.assigned, r.won, r.lost, r.conversion, r.value, r.response.toFixed(1), r.active])])}
          >
            <Download /> CSV
          </Button>
        </CardHeader>
        <Table>
          <THead>
            <TR>
              <TH className="pl-4">Project manager</TH>
              <TH className="text-right">Assigned</TH>
              <TH className="text-right">Won</TH>
              <TH className="text-right">Lost</TH>
              <TH className="text-right">Conversion</TH>
              <TH className="text-right">Won value</TH>
              <TH className="text-right">Avg. first response</TH>
              <TH className="pr-4 text-right">Active projects</TH>
            </TR>
          </THead>
          <TBody>
            {pmRows.map((r) => (
              <TR key={r.e.id}>
                <TD className="pl-4 text-sm font-medium">{r.e.name}</TD>
                <TD className="tabular text-right text-sm">{r.assigned}</TD>
                <TD className="tabular text-right text-sm">{r.won}</TD>
                <TD className="tabular text-right text-sm">{r.lost}</TD>
                <TD className="tabular text-right text-sm">{r.conversion}%</TD>
                <TD className="tabular text-right text-sm">{randCompact(r.value)}</TD>
                <TD className="tabular text-right text-sm">{r.response ? `${r.response.toFixed(1)} h` : "—"}</TD>
                <TD className="tabular pr-4 text-right text-sm">{r.active}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Department performance</CardTitle>
        </CardHeader>
        <Table>
          <THead>
            <TR>
              <TH className="pl-4">Department</TH>
              <TH className="text-right">Enquiries</TH>
              <TH className="text-right">Qualified</TH>
              <TH className="text-right">Won</TH>
              <TH className="text-right">Conversion</TH>
              <TH className="pr-4 text-right">Open pipeline</TH>
            </TR>
          </THead>
          <TBody>
            {depRows.map((r) => (
              <TR key={r.d.id}>
                <TD className="pl-4">
                  <span className="flex items-center gap-2 text-sm font-medium">
                    <span className="size-2 rounded-full" style={{ background: r.d.color }} />
                    {r.d.name}
                  </span>
                </TD>
                <TD className="tabular text-right text-sm">{r.enquiries}</TD>
                <TD className="tabular text-right text-sm">{r.qualified}</TD>
                <TD className="tabular text-right text-sm">{r.won}</TD>
                <TD className="tabular text-right text-sm">{r.conversion}%</TD>
                <TD className="tabular pr-4 text-right text-sm">{randCompact(r.pipeline)}</TD>
              </TR>
            ))}
          </TBody>
        </Table>
      </Card>
    </div>
  );
}
