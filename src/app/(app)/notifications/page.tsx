"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CalendarCheck2, CheckCheck, ClipboardCheck, FileText, Flag, Inbox, ListTodo, Settings2, Sparkles, UserCheck, Workflow } from "lucide-react";
import type { AppNotification } from "@/lib/types";
import { useApp } from "@/lib/store";
import { Button, Card, NativeSelect } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/overlays";
import { EmptyState, PageHeader } from "@/components/shared";
import { cn, fmtRelative } from "@/lib/utils";

const ICON: Record<AppNotification["kind"], React.ElementType> = {
  enquiry: Inbox,
  qualification: Sparkles,
  assignment: UserCheck,
  visit: CalendarCheck2,
  quotation: FileText,
  task: ListTodo,
  milestone: Flag,
  automation: Workflow,
  system: Settings2,
};

export default function NotificationsPage() {
  const router = useRouter();
  const all = useApp((s) => s.notifications);
  const role = useApp((s) => s.session.role);
  const markRead = useApp((s) => s.markNotificationRead);
  const markAll = useApp((s) => s.markAllNotificationsRead);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [kind, setKind] = useState("");
  const items = useMemo(() => all.filter((n) => !n.forRoles || n.forRoles.includes(role)).filter((n) => (filter === "all" || !n.read) && (!kind || n.kind === kind)), [all, role, filter, kind]);
  const unread = all.filter((n) => !n.read && (!n.forRoles || n.forRoles.includes(role))).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Notifications"
        description={`${unread} unread · in-app alerts for enquiries, approvals, visits, quotations, tasks and automated updates.`}
        actions={
          <Button variant="outline" size="sm" onClick={markAll} disabled={!unread}>
            <CheckCheck /> Mark all as read
          </Button>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center gap-2 border-b border-border p-3">
          <Segmented
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "unread", label: `Unread (${unread})` },
            ]}
          />
          <NativeSelect value={kind} onChange={(e) => setKind(e.target.value)} className="h-8 w-44 text-xs" aria-label="Type">
            <option value="">All types</option>
            {Object.keys(ICON).map((k) => (
              <option key={k} value={k}>
                {k[0].toUpperCase() + k.slice(1)}
              </option>
            ))}
          </NativeSelect>
        </div>
        {items.length ? (
          <div className="divide-y divide-border">
            {items.map((n) => {
              const Icon = ICON[n.kind] ?? Bell;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => {
                    markRead(n.id);
                    if (n.href) router.push(n.href);
                  }}
                  className={cn("flex w-full items-start gap-3 px-4 py-3 text-left hover:bg-slate-50", !n.read && "bg-blue-50/40")}
                  data-testid="notification"
                >
                  <span className={cn("mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md", n.read ? "bg-slate-100 text-slate-500" : "bg-accent-brand/10 text-accent-brand")}>
                    <Icon className="size-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className={cn("text-sm", !n.read ? "font-semibold text-slate-900" : "text-slate-800")}>{n.title}</p>
                    <p className="truncate text-xs text-slate-600">{n.body}</p>
                  </div>
                  <span className="shrink-0 text-[11px] text-muted">{fmtRelative(n.at)}</span>
                  {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-accent-brand" />}
                </button>
              );
            })}
          </div>
        ) : (
          <EmptyState icon={ClipboardCheck} title="You're all caught up" description="No notifications match this filter." />
        )}
      </Card>
    </div>
  );
}
