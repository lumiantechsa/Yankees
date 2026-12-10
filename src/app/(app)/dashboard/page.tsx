"use client";
import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { AlertCircle, ArrowRight, CalendarCheck, ClipboardList, Clock, FileCheck2, FolderKanban, Inbox, MailQuestion, MapPin, Plus, ShieldCheck, Timer, UserX, Wallet, MessageSquareReply, TrendingUp, ListChecks } from "lucide-react";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { useCurrentUser, useNow, usePermissions } from "@/lib/hooks";
import { dashboardMetrics, isBehindSchedule, budgetVariance, isOverdue, monthlySeries, projectProgress } from "@/lib/engines/metrics";
import { workloadOf } from "@/lib/engines/allocation";
import type { DataState } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle, Button, Progress } from "@/components/ui/primitives";
import { ActivityTimeline, Avatar, EmployeeAvatar, Kpi, PageHeader, StatusBadge, PriorityBadge, EmptyState } from "@/components/shared";
import { ChartTooltip, Donut, HBarList, SERIES, axisProps, gridProps, moneyTick } from "@/components/charts";
import { cn, fmtDate, fmtTime, groupCount, pct, rand, randCompact } from "@/lib/utils";

export default function DashboardPage() {
  const role = useApp((s) => s.session.role);
  if (role === "team") return <TeamDashboard />;
  return <ManagementDashboard />;
}

function useData(): DataState {
  const enquiries = useApp((s) => s.enquiries);
  const customers = useApp((s) => s.customers);
  const projects = useApp((s) => s.projects);
  const quotations = useApp((s) => s.quotations);
  const appointments = useApp((s) => s.appointments);
  const tasks = useApp((s) => s.tasks);
  const employees = useApp((s) => s.employees);
  const departments = useApp((s) => s.departments);
  const activities = useApp((s) => s.activities);
  const settings = useApp((s) => s.settings);
  const history = useApp((s) => s.history);
  const communications = useApp((s) => s.communications);
  return useMemo(
    () => ({ enquiries, customers, projects, quotations, appointments, tasks, employees, departments, activities, settings, history, communications }) as unknown as DataState,
    [enquiries, customers, projects, quotations, appointments, tasks, employees, departments, activities, settings, history, communications],
  );
}

function ManagementDashboard() {
  const router = useRouter();
  const s = useData();
  const now = useNow();
  const user = useCurrentUser();
  const role = useApp((x) => x.session.role);
  const setUI = useUI((x) => x.set);
  const { viewFinance, can } = usePermissions();

  const m = useMemo(() => dashboardMetrics(s, now), [s, now]);
  const months = useMemo(() => monthlySeries(s, now), [s, now]);

  const actions = useMemo(() => {
    const open = s.enquiries.filter((e) => !e.archived && !["Won", "Lost"].includes(e.stage));
    const unassigned = open.filter((e) => !e.assignedPmId && e.stage !== "New enquiry" && e.stage !== "Awaiting information");
    const awaitingResponse = open.filter((e) => (e.stage === "New enquiry" && !e.firstResponseAt) || e.unread);
    const missingInfo = open.filter((e) => e.status === "Awaiting information");
    const weekAhead = now.getTime() + 7 * 864e5;
    const unconfirmed = s.appointments.filter((a) => a.type === "Site visit" && (a.status === "Scheduled" || a.status === "Tentative") && new Date(a.start) >= now && new Date(a.start).getTime() <= weekAhead);
    const approvals = s.quotations.filter((q) => q.status === "Awaiting internal approval");
    const overdue = open.filter((e) => isOverdue(e, now));
    const attention = s.projects.filter((p) => p.status !== "Completed" && (isBehindSchedule(p, now) || budgetVariance(p, s.tasks).overBudget || p.status === "On hold"));
    return [
      { label: "Unassigned enquiries", count: unassigned.length, href: "/enquiries?view=unassigned", icon: UserX },
      { label: "Customers awaiting a response", count: awaitingResponse.length, href: "/enquiries?view=awaiting-response", icon: MessageSquareReply },
      { label: "Enquiries missing information", count: missingInfo.length, href: "/enquiries?status=Awaiting%20information", icon: MailQuestion },
      { label: "Site visits to confirm (7 days)", count: unconfirmed.length, href: "/site-visits?filter=unconfirmed", icon: CalendarCheck },
      { label: "Quotations awaiting approval", count: approvals.length, href: "/quotations?status=Awaiting%20internal%20approval", icon: FileCheck2 },
      { label: "Overdue follow-ups", count: overdue.length, href: "/enquiries?view=overdue", icon: Clock },
      { label: "Projects requiring attention", count: attention.length, href: "/projects?view=attention", icon: AlertCircle },
    ];
  }, [s, now]);

  const sources = useMemo(() => {
    const live = s.enquiries.filter((e) => now.getTime() - new Date(e.receivedAt).getTime() < 30 * 864e5);
    return Object.entries(groupCount(live, (e) => e.source))
      .map(([name, value]) => ({ name, value }))
      .sort((a, b) => b.value - a.value);
  }, [s.enquiries, now]);

  const funnel = useMemo(() => {
    const all = s.enquiries.filter((e) => !e.archived);
    const reached = (stages: string[]) => all.filter((e) => stages.includes(e.stage)).length;
    const after = (i: number) => ["New enquiry", "Awaiting information", "Under review", "Qualified", "Assigned to project manager", "Site visit scheduled", "Site assessment completed", "Quotation preparation", "Quotation sent", "Negotiation", "Won"].slice(i);
    const lostQualified = all.filter((e) => e.stage === "Lost" && e.status === "Qualified").length;
    const rows = [
      { name: "Enquiries received", value: all.length },
      { name: "AI-assessed", value: all.filter((e) => e.assessments.length).length },
      { name: "Qualified", value: reached(after(3)) + lostQualified },
      { name: "Site visit booked", value: reached(after(5)) + all.filter((e) => e.stage === "Lost" && s.appointments.some((a) => a.enquiryId === e.id)).length },
      { name: "Quotation sent", value: reached(after(8)) + s.quotations.filter((q) => q.status === "Declined").length },
      { name: "Won", value: reached(["Won"]) },
    ];
    return rows;
  }, [s.enquiries, s.appointments, s.quotations]);

  const deptConversion = useMemo(
    () =>
      s.departments
        .filter((d) => d.services.length)
        .map((d) => {
          const es = s.enquiries.filter((e) => (e.departmentId ?? "") === d.id);
          const won = es.filter((e) => e.stage === "Won").length;
          const decided = es.filter((e) => e.stage === "Won" || e.stage === "Lost").length;
          return { name: d.name, value: es.length, won, rate: decided ? pct(won, decided) : 0 };
        })
        .filter((d) => d.value > 0)
        .sort((a, b) => b.value - a.value),
    [s.departments, s.enquiries],
  );

  const visits = useMemo(
    () => s.appointments.filter((a) => a.type === "Site visit" && a.status !== "Cancelled" && a.status !== "Completed" && new Date(a.end) >= now).sort((a, b) => a.start.localeCompare(b.start)).slice(0, 6),
    [s.appointments, now],
  );

  const pmLoads = useMemo(
    () =>
      s.employees
        .filter((e) => e.appRole === "pm")
        .map((e) => ({ e, w: workloadOf(s, e, now) }))
        .sort((a, b) => b.w.pct - a.w.pct),
    [s, now],
  );

  const projectStatus = useMemo(() => {
    const order = ["Planning", "Awaiting commencement", "In progress", "On hold", "Awaiting inspection", "Snagging", "Completed"];
    const g = groupCount(s.projects, (p) => p.status);
    return order.filter((o) => g[o]).map((name) => ({ name, value: g[name] }));
  }, [s.projects]);

  const activities = s.activities.slice(0, 9);
  const hour = now.getHours();
  const greet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  return (
    <div className="space-y-5" data-testid="dashboard">
      <PageHeader
        title={`${greet}, ${user?.name.split(" ")[0]}`}
        description={`${now.toLocaleDateString("en-ZA", { weekday: "long", day: "2-digit", month: "long", year: "numeric" })} · ${role === "pm" ? "Your enquiries, visits and projects" : "Business overview"}`}
        actions={
          <>
            {can("enquiries") && (
              <Button variant="outline" size="sm" onClick={() => setUI({ newEnquiry: true })}>
                <Plus /> New enquiry
              </Button>
            )}
            {can("pipeline") && (
              <Button size="sm" asChild>
                <Link href="/enquiries">
                  <Inbox /> Open inbox
                </Link>
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" data-testid="kpis">
        <Kpi label="Enquiries (last 30 days)" value={m.totalEnquiries} sub={`${m.awaitingReview} awaiting review`} href="/enquiries" icon={Inbox} testId="kpi-enquiries" />
        <Kpi label="New / awaiting review" value={m.awaitingReview} sub="Not yet qualified" href="/enquiries?view=review" icon={ClipboardList} tone={m.awaitingReview > 10 ? "warn" : undefined} />
        <Kpi label="Qualified enquiries" value={m.qualified} sub={`${pct(m.qualified, m.totalEnquiries)}% of 30-day intake`} href="/enquiries?status=Qualified" icon={ShieldCheck} testId="kpi-qualified" />
        <Kpi label="Awaiting customer info" value={m.awaitingInfo} sub="Information requested" href="/enquiries?status=Awaiting%20information" icon={MailQuestion} />
        <Kpi label="Site visits scheduled" value={m.upcomingVisits} sub="Upcoming" href="/site-visits" icon={MapPin} />
        <Kpi label="Quotes awaiting approval" value={m.quotesAwaitingApproval} sub="Draft & internal review" href="/quotations?status=Awaiting%20internal%20approval" icon={FileCheck2} />
        <Kpi label="Quotes awaiting customer" value={m.quotesAwaitingCustomer} sub="Sent or viewed" href="/quotations?status=Sent" icon={FileCheck2} />
        <Kpi label="Active projects" value={m.activeProjects} sub={`${s.projects.filter((p) => p.status === "Completed").length} completed`} href="/projects" icon={FolderKanban} testId="kpi-projects" />
        <Kpi label="Estimated pipeline value" value={randCompact(m.pipelineValue)} sub="Open enquiries" href="/pipeline" icon={TrendingUp} testId="kpi-pipeline" />
        {viewFinance ? <Kpi label="Confirmed project value" value={randCompact(m.confirmedValue)} sub="Active & won work" href="/finance" icon={Wallet} /> : <Kpi label="Quote acceptance rate" value={`${Math.round(m.acceptanceRate)}%`} sub="Decided quotations" href="/quotations" icon={Wallet} />}
        <Kpi label="Avg. response time" value={`${m.avgResponseHrs.toFixed(1)} h`} sub="Enquiry → first response" href="/reports" icon={Timer} />
        <Kpi label="Avg. qualification time" value={m.avgQualMins >= 120 ? `${(m.avgQualMins / 60).toFixed(1)} h` : `${Math.round(m.avgQualMins)} min`} sub="Enquiry → AI assessment" href="/qualification" icon={Timer} />
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <div>
              <CardTitle>Enquiry volume over time</CardTitle>
              <p className="text-xs text-muted">Monthly enquiries received and qualified</p>
            </div>
            <div className="flex gap-3 text-xs text-slate-600">
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: SERIES[0] }} />Received</span>
              <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm" style={{ background: SERIES[2] }} />Qualified</span>
            </div>
          </CardHeader>
          <CardContent className="h-[260px] pt-3">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={months} margin={{ top: 6, right: 8, left: -14, bottom: 0 }}>
                <defs>
                  <linearGradient id="gEnq" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={SERIES[0]} stopOpacity={0.18} />
                    <stop offset="100%" stopColor={SERIES[0]} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="label" {...axisProps} />
                <YAxis {...axisProps} allowDecimals={false} />
                <Tooltip content={<ChartTooltip />} cursor={{ stroke: "#cbd5e1" }} />
                <Area type="monotone" dataKey="enquiries" name="Received" stroke={SERIES[0]} strokeWidth={2} fill="url(#gEnq)" dot={{ r: 3, fill: SERIES[0], stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
                <Area type="monotone" dataKey="qualified" name="Qualified" stroke={SERIES[2]} strokeWidth={2} fill="none" dot={{ r: 3, fill: SERIES[2], stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card data-testid="action-centre">
          <CardHeader>
            <CardTitle>Action centre</CardTitle>
            <span className="text-xs text-muted">Requires attention</span>
          </CardHeader>
          <ul className="divide-y divide-border">
            {actions.map((a) => (
              <li key={a.label}>
                <Link href={a.href} className="group flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                  <span className={cn("flex size-7 items-center justify-center rounded-md", a.count ? "bg-amber-50 text-amber-700" : "bg-slate-50 text-slate-400")}>
                    <a.icon className="size-3.5" />
                  </span>
                  <span className="flex-1 text-sm text-slate-700">{a.label}</span>
                  <span className={cn("tabular text-sm font-semibold", a.count ? "text-slate-900" : "text-slate-300")}>{a.count}</span>
                  <ArrowRight className="size-3.5 text-slate-300 group-hover:text-slate-500" />
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Enquiry sources</CardTitle>
            <span className="text-xs text-muted">Last 30 days</span>
          </CardHeader>
          <CardContent>
            <Donut data={sources} centerValue={sources.reduce((a, b) => a + b.value, 0)} centerLabel="Enquiries" onSelect={(n) => router.push(`/enquiries?source=${encodeURIComponent(n)}`)} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Qualification funnel</CardTitle>
            <span className="text-xs text-muted">Current dataset</span>
          </CardHeader>
          <CardContent className="space-y-2">
            {funnel.map((f, i) => (
              <div key={f.name}>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="text-slate-700">{f.name}</span>
                  <span className="tabular font-medium text-slate-900">
                    {f.value} <span className="font-normal text-slate-400">{i > 0 ? `${pct(f.value, funnel[0].value)}%` : ""}</span>
                  </span>
                </div>
                <div className="h-5 rounded bg-slate-50">
                  <div className="h-full rounded" style={{ width: `${Math.max(3, (f.value / Math.max(1, funnel[0].value)) * 100)}%`, background: SERIES[0], opacity: 1 - i * 0.12 }} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Enquiry conversion by department</CardTitle>
            <span className="text-xs text-muted">Enquiries · win rate</span>
          </CardHeader>
          <CardContent>
            <HBarList data={deptConversion.slice(0, 7).map((d) => ({ name: d.name, value: d.value, sub: `· ${d.rate}% won` }))} />
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Upcoming site visits</CardTitle>
            <Link href="/calendar" className="text-xs text-accent-brand hover:underline">
              Calendar
            </Link>
          </CardHeader>
          {visits.length ? (
            <ul className="divide-y divide-border">
              {visits.map((v) => (
                <li key={v.id}>
                  <Link href={`/site-visits/${v.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50">
                    <div className="w-11 shrink-0 text-center">
                      <p className="text-[10px] font-semibold uppercase text-slate-400">{new Date(v.start).toLocaleDateString("en-ZA", { weekday: "short" })}</p>
                      <p className="tabular text-sm font-semibold text-slate-800">{new Date(v.start).getDate()}</p>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm text-slate-800">{v.title.replace("Site visit — ", "")}</p>
                      <p className="truncate text-xs text-muted">
                        {fmtTime(v.start)} · {v.location}
                      </p>
                    </div>
                    <EmployeeAvatar id={v.employeeIds[0]} size="xs" />
                    <StatusBadge status={v.status} />
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={MapPin} title="No upcoming site visits" />
          )}
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Project manager workloads</CardTitle>
            <Link href="/team" className="text-xs text-accent-brand hover:underline">
              Team
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {pmLoads.map(({ e, w }) => (
              <div key={e.id} className="flex items-center gap-3">
                <Avatar name={e.name} color={e.avatarColor} size="xs" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="truncate text-slate-700">{e.name}</span>
                    <span className={cn("tabular font-medium", w.pct > 100 ? "text-red-700" : w.pct > 80 ? "text-amber-700" : "text-slate-900")}>{w.pct}%</span>
                  </div>
                  <Progress value={Math.min(100, w.pct)} className="mt-1" indicatorClassName={w.pct > 100 ? "bg-red-500" : w.pct > 80 ? "bg-amber-500" : "bg-emerald-500"} />
                  <p className="mt-0.5 text-[10px] text-slate-400">
                    {w.enquiries} enquiries · {w.projects} projects · {w.visits} visits this week
                  </p>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Quotation acceptance rate</CardTitle>
            <span className="text-xs text-muted">{Math.round(m.acceptanceRate)}% overall</span>
          </CardHeader>
          <CardContent className="h-[230px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={months.map((x) => ({ ...x, rate: x.quotes ? Math.round((x.accepted / x.quotes) * 100) : 0 }))} margin={{ top: 8, right: 4, left: -18, bottom: 0 }}>
                <CartesianGrid {...gridProps} />
                <XAxis dataKey="label" {...axisProps} />
                <YAxis {...axisProps} unit="%" />
                <Tooltip cursor={{ fill: "#f1f5f9" }} content={<ChartTooltip suffix="%" />} />
                <Bar dataKey="rate" name="Accepted" fill={SERIES[2]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Project status</CardTitle>
            <Link href="/projects" className="text-xs text-accent-brand hover:underline">
              Projects
            </Link>
          </CardHeader>
          <CardContent>
            <Donut data={projectStatus} centerValue={s.projects.length} centerLabel="Projects" onSelect={(n) => router.push(`/projects?status=${encodeURIComponent(n)}`)} />
          </CardContent>
        </Card>
        {viewFinance ? (
          <Card>
            <CardHeader>
              <CardTitle>Monthly project revenue</CardTitle>
              <span className="text-xs text-muted">Invoiced, excl. VAT</span>
            </CardHeader>
            <CardContent className="h-[230px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={months} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
                  <CartesianGrid {...gridProps} />
                  <XAxis dataKey="label" {...axisProps} />
                  <YAxis {...axisProps} tickFormatter={moneyTick} width={58} />
                  <Tooltip cursor={{ fill: "#f1f5f9" }} content={<ChartTooltip money />} />
                  <Bar dataKey="revenue" name="Revenue" fill={SERIES[0]} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>
        ) : (
          <MyProjectsCard />
        )}
        <Card>
          <CardHeader>
            <CardTitle>Recent activity</CardTitle>
          </CardHeader>
          <CardContent className="max-h-[262px] overflow-y-auto scrollbar-thin">
            <ActivityTimeline items={activities} />
          </CardContent>
        </Card>
      </div>
      <p className="text-center text-[11px] text-slate-400">Figures are calculated live from the demonstration records · historical months use illustrative baseline data · {rand(m.pipelineValue)} open pipeline</p>
    </div>
  );
}

function MyProjectsCard() {
  const projects = useApp((s) => s.projects);
  const tasks = useApp((s) => s.tasks);
  const active = projects.filter((p) => p.status !== "Completed").slice(0, 6);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Active project progress</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {active.map((p) => {
          const prog = projectProgress(p, tasks);
          return (
            <Link key={p.id} href={`/projects/${p.id}`} className="block">
              <div className="flex justify-between text-xs">
                <span className="truncate text-slate-700">{p.name}</span>
                <span className="tabular font-medium">{prog}%</span>
              </div>
              <Progress value={prog} className="mt-1" />
            </Link>
          );
        })}
      </CardContent>
    </Card>
  );
}

function TeamDashboard() {
  const user = useCurrentUser();
  const tasks = useApp((s) => s.tasks);
  const projects = useApp((s) => s.projects);
  const appointments = useApp((s) => s.appointments);
  const setStatus = useApp((s) => s.setTaskStatus);
  const now = useNow();
  const mine = tasks.filter((t) => t.assigneeId === user.id && t.status !== "Done").sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const done = tasks.filter((t) => t.assigneeId === user.id && t.status === "Done").length;
  const myProjects = projects.filter((p) => p.teamIds.includes(user.id) && p.status !== "Completed");
  const myAppts = appointments.filter((a) => a.employeeIds.includes(user.id) && new Date(a.start) >= now && a.status !== "Cancelled").sort((a, b) => a.start.localeCompare(b.start)).slice(0, 5);
  return (
    <div className="space-y-5" data-testid="team-dashboard">
      <PageHeader title={`Hello, ${user.name.split(" ")[0]}`} description="Your assigned tasks and projects for today." />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Kpi label="Open tasks" value={mine.length} href="/tasks?view=mine" icon={ListChecks} />
        <Kpi label="Overdue" value={mine.filter((t) => new Date(t.dueDate) < now).length} tone="bad" href="/tasks?view=overdue" icon={Clock} />
        <Kpi label="Completed" value={done} tone="good" href="/tasks?view=completed" icon={FileCheck2} />
        <Kpi label="Active projects" value={myProjects.length} href="/projects" icon={FolderKanban} />
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>My tasks</CardTitle>
            <Link href="/tasks?view=mine" className="text-xs text-accent-brand hover:underline">
              All tasks
            </Link>
          </CardHeader>
          <ul className="divide-y divide-border">
            {mine.slice(0, 8).map((t) => {
              const overdue = new Date(t.dueDate) < now;
              return (
                <li key={t.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Button size="xs" variant="outline" onClick={() => setStatus(t.id, "Done")} aria-label="Mark complete">
                    Complete
                  </Button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm text-slate-800">{t.title}</p>
                    <p className="truncate text-xs text-muted">{projects.find((p) => p.id === t.projectId)?.name ?? "—"}</p>
                  </div>
                  <PriorityBadge priority={t.priority} />
                  <span className={cn("tabular w-24 text-right text-xs", overdue ? "font-medium text-red-600" : "text-muted")}>{fmtDate(t.dueDate)}</span>
                </li>
              );
            })}
            {!mine.length && <EmptyState title="No open tasks" description="You're all caught up." />}
          </ul>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Upcoming</CardTitle>
          </CardHeader>
          <ul className="divide-y divide-border">
            {myAppts.map((a) => (
              <li key={a.id} className="px-4 py-2.5">
                <p className="text-sm text-slate-800">{a.title}</p>
                <p className="text-xs text-muted">
                  {fmtDate(a.start)} · {fmtTime(a.start)}
                </p>
              </li>
            ))}
            {!myAppts.length && <EmptyState title="Nothing scheduled" />}
          </ul>
        </Card>
      </div>
      <Card>
        <CardHeader>
          <CardTitle>My projects</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {myProjects.map((p) => {
            const prog = projectProgress(p, tasks);
            return (
              <Link key={p.id} href={`/projects/${p.id}`} className="rounded-md border border-border p-3 hover:bg-slate-50">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium">{p.name}</p>
                  <StatusBadge status={p.status} />
                </div>
                <p className="mt-0.5 text-xs text-muted">{p.location}</p>
                <Progress value={prog} className="mt-3" />
                <p className="tabular mt-1 text-xs text-slate-500">{prog}% complete</p>
              </Link>
            );
          })}
        </CardContent>
      </Card>
    </div>
  );
}
