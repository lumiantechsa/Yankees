"use client";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarCheck2, CalendarClock, CalendarPlus, CircleCheck, ClipboardList, MapPin } from "lucide-react";
import { useApp } from "@/lib/store";
import { useNow } from "@/lib/hooks";
import { useUI } from "@/lib/store/ui";
import { Button, Card, NativeSelect, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/overlays";
import { EmployeeAvatar, EmptyState, Kpi, PageHeader, SearchInput, StatusBadge } from "@/components/shared";
import { fmtDate, fmtTime } from "@/lib/utils";

type View = "upcoming" | "unconfirmed" | "completed" | "all";

export default function SiteVisitsPage() {
  return (
    <Suspense>
      <SiteVisits />
    </Suspense>
  );
}

function SiteVisits() {
  const params = useSearchParams();
  const router = useRouter();
  const appointments = useApp((s) => s.appointments);
  const customers = useApp((s) => s.customers);
  const enquiries = useApp((s) => s.enquiries);
  const employees = useApp((s) => s.employees);
  const setUI = useUI((s) => s.set);
  const [view, setView] = useState<View>((params.get("filter") as View) || "upcoming");
  const [q, setQ] = useState("");
  const [pm, setPm] = useState("");

  const visits = useMemo(() => appointments.filter((a) => a.type === "Site visit"), [appointments]);
  const now = useNow().getTime();
  const upcoming = visits.filter((a) => new Date(a.start).getTime() >= now - 2 * 36e5 && !["Completed", "Cancelled"].includes(a.status));
  const unconfirmed = visits.filter((a) => ["Scheduled", "Tentative"].includes(a.status) && new Date(a.start).getTime() >= now - 864e5);
  const completed = visits.filter((a) => a.status === "Completed");
  const week = upcoming.filter((a) => new Date(a.start).getTime() < now + 7 * 864e5);

  const rows = useMemo(() => {
    const base = view === "upcoming" ? upcoming : view === "unconfirmed" ? unconfirmed : view === "completed" ? completed : visits;
    const needle = q.toLowerCase();
    return base
      .filter((a) => !pm || a.employeeIds.includes(pm))
      .filter((a) => !needle || `${a.title} ${a.location} ${customers.find((c) => c.id === a.customerId)?.name ?? ""}`.toLowerCase().includes(needle))
      .sort((a, b) => (view === "completed" || view === "all" ? b.start.localeCompare(a.start) : a.start.localeCompare(b.start)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, visits, q, pm, customers]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Site Visits"
        description="Qualified site assessments, checklists and outcomes."
        actions={
          <>
            <Button variant="outline" size="sm" asChild>
              <Link href="/calendar">
                <CalendarClock /> Calendar
              </Link>
            </Button>
            <Button variant="accent" size="sm" onClick={() => setUI({ newAppointment: { open: true, draft: { type: "Site visit" } } })}>
              <CalendarPlus /> Book site visit
            </Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Upcoming visits" value={upcoming.length} icon={CalendarClock} />
        <Kpi label="Next 7 days" value={week.length} icon={CalendarCheck2} />
        <Kpi label="Awaiting confirmation" value={unconfirmed.length} icon={ClipboardList} tone={unconfirmed.length ? "warn" : undefined} />
        <Kpi label="Completed" value={completed.length} sub={`${completed.filter((a) => a.outcome === "Proceed to quotation").length} proceeded to quotation`} icon={CircleCheck} tone="good" />
      </div>
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "upcoming", label: "Upcoming" },
              { value: "unconfirmed", label: "Unconfirmed" },
              { value: "completed", label: "Completed" },
              { value: "all", label: "All" },
            ]}
          />
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <NativeSelect value={pm} onChange={(e) => setPm(e.target.value)} className="h-8 w-48 text-xs" aria-label="Filter by staff member">
              <option value="">All staff</option>
              {employees
                .filter((e) => e.appRole === "pm" || e.appRole === "director")
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </NativeSelect>
            <SearchInput value={q} onChange={setQ} placeholder="Search visits…" className="w-56" />
          </div>
        </div>
        {rows.length ? (
          <Table>
            <THead>
              <TR>
                <TH className="pl-4">Date</TH>
                <TH>Customer &amp; enquiry</TH>
                <TH>Location</TH>
                <TH>Attending</TH>
                <TH>Checklist</TH>
                <TH>Status</TH>
                <TH>Outcome</TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((a) => {
                const c = customers.find((x) => x.id === a.customerId);
                const e = enquiries.find((x) => x.id === a.enquiryId);
                const done = a.checklist.filter((x) => x.done).length;
                return (
                  <TR key={a.id} className="cursor-pointer hover:bg-slate-50" onClick={() => router.push(`/site-visits/${a.id}`)} data-testid="visit-row">
                    <TD className="whitespace-nowrap pl-4">
                      <p className="text-sm font-medium">{fmtDate(a.start)}</p>
                      <p className="text-[11px] text-muted">
                        {fmtTime(a.start)}–{fmtTime(a.end)}
                      </p>
                    </TD>
                    <TD>
                      <p className="text-sm font-medium">{c?.name ?? a.title}</p>
                      <p className="text-[11px] text-muted">{e ? `${e.ref} · ${e.service}` : a.title}</p>
                    </TD>
                    <TD className="max-w-[220px]">
                      <span className="flex items-center gap-1 truncate text-xs text-slate-600">
                        <MapPin className="size-3 shrink-0" />
                        {a.location}
                      </span>
                    </TD>
                    <TD>
                      <div className="flex -space-x-1.5">
                        {a.employeeIds.slice(0, 3).map((id) => (
                          <EmployeeAvatar key={id} id={id} size="xs" className="ring-2 ring-white" />
                        ))}
                      </div>
                    </TD>
                    <TD className="text-xs tabular text-slate-600">{a.checklist.length ? `${done}/${a.checklist.length}` : "—"}</TD>
                    <TD>
                      <StatusBadge status={a.status} />
                    </TD>
                    <TD className="text-xs text-slate-600">{a.outcome ?? "—"}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        ) : (
          <EmptyState icon={CalendarClock} title="No site visits match" description="Adjust the filters or book a new site visit." />
        )}
      </Card>
    </div>
  );
}
