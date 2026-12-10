"use client";
import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Archive, ArchiveRestore, ArrowDown, ArrowUp, ArrowUpDown, Download, MoreHorizontal, Plus, Zap, UserCog, ExternalLink, X } from "lucide-react";
import { toast } from "sonner";
import type { Enquiry } from "@/lib/types";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { useNow, usePermissions } from "@/lib/hooks";
import { isOverdue } from "@/lib/engines/metrics";
import { randomEnquiryInput } from "@/lib/data/random";
import { Button, Card, NativeSelect, Table, TBody, TD, TH, THead, TR } from "@/components/ui/primitives";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Segmented } from "@/components/ui/overlays";
import { EmployeeAvatar, EmptyState, PageHeader, PriorityBadge, ScorePill, SearchInput, SourceLabel, StatusBadge } from "@/components/shared";
import { AssignDialog } from "@/components/enquiry/assign-dialog";
import { cn, downloadCsv, fmtDate, fmtRelative, randCompact } from "@/lib/utils";

const STATUSES = ["New enquiry", "Awaiting information", "Requires manual review", "Ready for qualification approval", "Qualified", "Potentially unsuitable"];
type SortKey = "receivedAt" | "estimatedValue" | "score" | "customer" | "priority" | "lastActivityAt";

export default function Page() {
  return (
    <Suspense>
      <EnquiryInbox />
    </Suspense>
  );
}

function EnquiryInbox() {
  const router = useRouter();
  const params = useSearchParams();
  const now = useNow();
  const enquiries = useApp((s) => s.enquiries);
  const customers = useApp((s) => s.customers);
  const departments = useApp((s) => s.departments);
  const employees = useApp((s) => s.employees);
  const session = useApp((s) => s.session);
  const archive = useApp((s) => s.archiveEnquiry);
  const createEnquiry = useApp((s) => s.createEnquiry);
  const receiveSarah = useApp((s) => s.receiveSarah);
  const setUI = useUI((s) => s.set);
  const { assign } = usePermissions();

  const [q, setQ] = useState("");
  const [status, setStatus] = useState(params.get("status") ?? "");
  const [source, setSource] = useState(params.get("source") ?? "");
  const [dept, setDept] = useState(params.get("department") ?? "");
  const [pm, setPm] = useState(params.get("pm") ?? "");
  const [range, setRange] = useState(params.get("range") ?? "all");
  const [view, setView] = useState(params.get("view") ?? "open");
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "receivedAt", dir: -1 });
  const [assignFor, setAssignFor] = useState<string | null>(null);

  const cust = useMemo(() => new Map(customers.map((c) => [c.id, c])), [customers]);
  const scoped = session.role === "pm" ? enquiries.filter((e) => e.assignedPmId === session.userId) : enquiries;

  const rows = useMemo(() => {
    const term = q.trim().toLowerCase();
    const days = range === "7" ? 7 : range === "30" ? 30 : range === "90" ? 90 : 0;
    const out = scoped.filter((e) => {
      if (view === "archived") {
        if (!e.archived) return false;
      } else if (e.archived) return false;
      if (view === "open" && ["Won", "Lost"].includes(e.stage)) return false;
      if (view === "unassigned" && (e.assignedPmId || ["Won", "Lost", "New enquiry", "Awaiting information"].includes(e.stage))) return false;
      if (view === "awaiting-response" && !(((e.stage === "New enquiry" && !e.firstResponseAt) || e.unread) && !["Won", "Lost"].includes(e.stage))) return false;
      if (view === "overdue" && !isOverdue(e, now)) return false;
      if (view === "review" && !(e.stage === "New enquiry" || (e.stage === "Under review" && e.status !== "Qualified"))) return false;
      if (status && e.status !== status) return false;
      if (source && e.source !== source) return false;
      if (dept && e.departmentId !== dept) return false;
      if (pm && (pm === "none" ? e.assignedPmId : e.assignedPmId !== pm)) return false;
      if (days && now.getTime() - new Date(e.receivedAt).getTime() > days * 864e5) return false;
      if (term) {
        const c = cust.get(e.customerId);
        const hay = `${e.ref} ${c?.name} ${c?.email} ${c?.phone} ${e.service} ${e.suburb ?? ""} ${e.message}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
    const pr = { Low: 0, Medium: 1, High: 2, Urgent: 3 };
    const val = (e: Enquiry): number | string => {
      switch (sort.key) {
        case "customer":
          return cust.get(e.customerId)?.name ?? "";
        case "estimatedValue":
          return e.estimatedValue;
        case "score":
          return e.score ?? -1;
        case "priority":
          return pr[e.priority];
        default:
          return e[sort.key];
      }
    };
    return out.sort((a, b) => {
      const va = val(a), vb = val(b);
      return (va < vb ? -1 : va > vb ? 1 : 0) * sort.dir;
    });
  }, [scoped, q, status, source, dept, pm, range, view, sort, cust, now]);

  const filtersActive = Boolean(status || source || dept || pm || range !== "all" || q);
  const totalValue = rows.reduce((a, e) => a + e.estimatedValue, 0);

  const header = (label: string, key?: SortKey, className?: string) => (
    <TH className={className}>
      {key ? (
        <button className="inline-flex cursor-pointer items-center gap-1 uppercase hover:text-slate-800" onClick={() => setSort((s) => ({ key, dir: s.key === key ? ((s.dir * -1) as 1 | -1) : -1 }))}>
          {label}
          {sort.key === key ? sort.dir === 1 ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" /> : <ArrowUpDown className="size-3 opacity-40" />}
        </button>
      ) : (
        label
      )}
    </TH>
  );

  const exportCsv = () => {
    downloadCsv("enquiries.csv", [
      ["Reference", "Customer", "Phone", "Email", "Source", "Service", "Location", "Received", "Estimated value", "Status", "Score", "Priority", "Department", "Project manager", "Stage", "Next action"],
      ...rows.map((e) => {
        const c = cust.get(e.customerId);
        return [e.ref, c?.name, c?.phone, c?.email, e.source, e.service, e.suburb, fmtDate(e.receivedAt), e.estimatedValue, e.status, e.score, e.priority, departments.find((d) => d.id === e.departmentId)?.name, employees.find((x) => x.id === e.assignedPmId)?.name, e.stage, e.nextAction];
      }),
    ]);
    toast.success(`Exported ${rows.length} enquiries`);
  };

  return (
    <div data-testid="enquiry-inbox">
      <PageHeader
        title="Enquiry Inbox"
        description={session.role === "pm" ? "Enquiries assigned to you." : "All enquiries from website, email, WhatsApp, telephone, referrals and manual entry."}
        actions={
          <>
            <Button variant="outline" size="sm" onClick={exportCsv}>
              <Download /> Export CSV
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" size="sm" data-testid="simulate-incoming">
                  <Zap /> Simulate incoming
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-72">
                <DropdownMenuLabel>Simulated channels — no live connection</DropdownMenuLabel>
                <DropdownMenuItem
                  onSelect={() => {
                    const id = receiveSarah();
                    toast("New website enquiry received", { description: "Sarah Mitchell — Kitchen Renovation", action: { label: "Open", onClick: () => router.push(`/enquiries/${id}`) } });
                  }}
                  data-testid="simulate-sarah"
                >
                  Website form — Sarah Mitchell (demo scenario)
                </DropdownMenuItem>
                <DropdownMenuItem
                  onSelect={() => {
                    const input = randomEnquiryInput();
                    const id = createEnquiry(input);
                    toast(`New ${input.source.toLowerCase()} enquiry received`, { description: `${input.customer?.name} — ${input.service}`, action: { label: "Open", onClick: () => router.push(`/enquiries/${id}`) } });
                  }}
                >
                  Random website / email / WhatsApp enquiry
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            <Button size="sm" onClick={() => setUI({ newEnquiry: true })} data-testid="new-enquiry">
              <Plus /> New enquiry
            </Button>
          </>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Segmented
            value={view}
            onChange={setView}
            options={[
              { value: "open", label: "Open" },
              { value: "all", label: "All" },
              { value: "review", label: "To review" },
              { value: "unassigned", label: "Unassigned" },
              { value: "overdue", label: "Overdue" },
              { value: "archived", label: "Archived" },
            ]}
          />
          {view === "awaiting-response" && (
            <span className="inline-flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-xs text-blue-800">
              Awaiting response
              <button className="cursor-pointer" onClick={() => setView("open")} aria-label="Clear">
                <X className="size-3" />
              </button>
            </span>
          )}
          <SearchInput value={q} onChange={setQ} placeholder="Search name, reference, phone, suburb…" className="w-full sm:ml-auto sm:w-72" />
        </div>
        <div className="flex flex-wrap items-center gap-2 border-b border-border bg-slate-50/50 px-3 py-2">
          <NativeSelect value={status} onChange={(e) => setStatus(e.target.value)} className="h-8 w-auto text-xs" aria-label="Status filter" data-testid="filter-status">
            <option value="">All statuses</option>
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
          <NativeSelect value={source} onChange={(e) => setSource(e.target.value)} className="h-8 w-auto text-xs" aria-label="Source filter">
            <option value="">All sources</option>
            {["Website", "Email", "WhatsApp", "Telephone", "Manual", "Referral"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
          <NativeSelect value={dept} onChange={(e) => setDept(e.target.value)} className="h-8 w-auto text-xs" aria-label="Department filter">
            <option value="">All departments</option>
            {departments
              .filter((d) => d.services.length)
              .map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
          </NativeSelect>
          {session.role !== "pm" && (
            <NativeSelect value={pm} onChange={(e) => setPm(e.target.value)} className="h-8 w-auto text-xs" aria-label="Project manager filter">
              <option value="">All project managers</option>
              <option value="none">Unassigned</option>
              {employees
                .filter((e) => e.appRole === "pm")
                .map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name}
                  </option>
                ))}
            </NativeSelect>
          )}
          <NativeSelect value={range} onChange={(e) => setRange(e.target.value)} className="h-8 w-auto text-xs" aria-label="Date filter">
            <option value="all">Any date</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </NativeSelect>
          {filtersActive && (
            <Button
              variant="ghost"
              size="xs"
              onClick={() => {
                setStatus("");
                setSource("");
                setDept("");
                setPm("");
                setRange("all");
                setQ("");
              }}
            >
              Clear filters
            </Button>
          )}
          <span className="tabular ml-auto text-xs text-muted" data-testid="enquiry-count">
            {rows.length} enquiries · {randCompact(totalValue)} estimated
          </span>
        </div>

        {rows.length ? (
          <Table>
            <THead>
              <TR>
                {header("Ref", undefined, "pl-4")}
                {header("Customer", "customer")}
                {header("Source")}
                {header("Service & location")}
                {header("Received", "receivedAt")}
                {header("Est. value", "estimatedValue", "text-right")}
                {header("Qualification")}
                {header("Score", "score")}
                {header("Priority", "priority")}
                {header("Department / PM")}
                {header("Last contact", "lastActivityAt")}
                {header("Next action")}
                <TH className="w-10" />
              </TR>
            </THead>
            <TBody>
              {rows.map((e) => {
                const c = cust.get(e.customerId);
                const overdue = isOverdue(e, now);
                return (
                  <TR key={e.id} className={cn("cursor-pointer hover:bg-slate-50/80", e.unread && "bg-blue-50/30")} onClick={() => router.push(`/enquiries/${e.id}`)} data-testid={`enquiry-row-${e.id}`}>
                    <TD className="pl-4">
                      <span className="flex items-center gap-1.5">
                        {e.unread && <span className="size-1.5 rounded-full bg-accent-brand" aria-label="Unread" />}
                        <span className="tabular whitespace-nowrap text-xs font-medium text-slate-500">{e.ref}</span>
                      </span>
                    </TD>
                    <TD>
                      <p className={cn("whitespace-nowrap text-sm text-slate-900", e.unread && "font-semibold")}>{c?.name}</p>
                      <p className="whitespace-nowrap text-[11px] text-muted">{c?.phone}</p>
                      <p className="max-w-[180px] truncate text-[11px] text-muted">{c?.email}</p>
                    </TD>
                    <TD className="text-xs">
                      <SourceLabel source={e.source} />
                    </TD>
                    <TD>
                      <p className="whitespace-nowrap text-sm text-slate-800">{e.service}</p>
                      <p className="text-[11px] text-muted">{e.suburb ?? "Location unknown"}</p>
                    </TD>
                    <TD className="whitespace-nowrap text-xs text-slate-600">{fmtDate(e.receivedAt)}</TD>
                    <TD className="tabular whitespace-nowrap text-right text-sm">{randCompact(e.estimatedValue)}</TD>
                    <TD>
                      <StatusBadge status={e.status} />
                      <p className="mt-0.5 whitespace-nowrap text-[11px] text-muted">{e.stage}</p>
                    </TD>
                    <TD>
                      <ScorePill score={e.score} />
                    </TD>
                    <TD>
                      <PriorityBadge priority={e.priority} />
                    </TD>
                    <TD>
                      <p className="max-w-[160px] truncate text-xs text-slate-600">{departments.find((d) => d.id === e.departmentId)?.name ?? "—"}</p>
                      {e.assignedPmId ? <EmployeeAvatar id={e.assignedPmId} size="xs" withName className="mt-0.5 [&_span]:text-xs" /> : <p className="text-[11px] text-amber-700">Unassigned</p>}
                    </TD>
                    <TD className="whitespace-nowrap text-xs text-slate-600">{fmtRelative(e.lastCommunicationAt ?? e.lastActivityAt)}</TD>
                    <TD>
                      <p className={cn("max-w-[190px] truncate text-xs", overdue ? "font-medium text-red-700" : "text-slate-700")} title={e.nextAction}>
                        {overdue && "Overdue · "}
                        {e.nextAction}
                      </p>
                    </TD>
                    <TD onClick={(ev) => ev.stopPropagation()}>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon-sm" aria-label="Row actions">
                            <MoreHorizontal />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent>
                          <DropdownMenuItem asChild>
                            <Link href={`/enquiries/${e.id}`}>
                              <ExternalLink /> Open
                            </Link>
                          </DropdownMenuItem>
                          {assign && (
                            <DropdownMenuItem onSelect={() => setAssignFor(e.id)}>
                              <UserCog /> Assign department & PM
                            </DropdownMenuItem>
                          )}
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onSelect={() => {
                              archive(e.id, !e.archived);
                              toast.success(e.archived ? "Enquiry restored" : "Enquiry archived", {
                                action: { label: "Undo", onClick: () => archive(e.id, e.archived) },
                              });
                            }}
                          >
                            {e.archived ? <ArchiveRestore /> : <Archive />} {e.archived ? "Restore" : "Archive"}
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        ) : (
          <EmptyState title="No enquiries match these filters" description="Try widening the date range or clearing filters." />
        )}
      </Card>
      {assignFor && <AssignDialog enquiryId={assignFor} onClose={() => setAssignFor(null)} />}
    </div>
  );
}
