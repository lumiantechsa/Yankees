"use client";
import Link from "next/link";
import { useMemo } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Bell, ChevronRight, Menu, Plus, Search, Presentation, LogOut, UserRound, Check, Inbox, CalendarPlus, ListPlus, FileText, UserPlus } from "lucide-react";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { useCurrentUser, usePermissions } from "@/lib/hooks";
import { moduleForPath } from "@/components/layout/nav";
import { ROLE_LABEL } from "@/lib/data/settings";
import type { AppRole } from "@/lib/types";
import { Button } from "@/components/ui/primitives";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger, Popover, PopoverContent, PopoverTrigger } from "@/components/ui/overlays";
import { Avatar } from "@/components/shared";
import { cn, fmtRelative } from "@/lib/utils";
import { toast } from "sonner";

function useBreadcrumbs() {
  const pathname = usePathname();
  const mod = moduleForPath(pathname);
  const parts = pathname.split("/").filter(Boolean);
  const id = parts.length > 1 ? decodeURIComponent(parts[1]) : undefined;
  const label = useApp((s) =>
    !id
      ? undefined
      : (s.enquiries.find((x) => x.id === id)?.ref ??
        s.customers.find((x) => x.id === id)?.name ??
        s.quotations.find((x) => x.id === id)?.ref ??
        s.projects.find((x) => x.id === id)?.ref ??
        s.appointments.find((x) => x.id === id)?.title ??
        (id === "new" ? "New" : id)),
  );
  const crumbs: { label: string; href?: string }[] = [];
  if (mod) crumbs.push({ label: mod.label, href: mod.href });
  if (mod && label) crumbs.push({ label });
  return crumbs;
}

export function Topbar() {
  const router = useRouter();
  const crumbs = useBreadcrumbs();
  const setUI = useUI((s) => s.set);
  const user = useCurrentUser();
  const role = useApp((s) => s.session.role);
  const switchRole = useApp((s) => s.switchRole);
  const logout = useApp((s) => s.logout);
  const demo = useApp((s) => s.demo);
  const startDemo = useApp((s) => s.startDemo);
  const setDemoHidden = useApp((s) => s.setDemoHidden);
  const allNotifications = useApp((s) => s.notifications);
  const notifications = useMemo(() => allNotifications.filter((n) => !n.forRoles || n.forRoles.includes(role)), [allNotifications, role]);
  const markRead = useApp((s) => s.markNotificationRead);
  const markAll = useApp((s) => s.markAllNotificationsRead);
  const { can } = usePermissions();
  const unread = notifications.filter((n) => !n.read).length;

  const onSwitch = (r: AppRole) => {
    switchRole(r);
    toast.success(`Viewing as ${ROLE_LABEL[r]}`, { description: "Navigation and actions now reflect this role's permissions." });
    const perms = useApp.getState().settings.permissions[r];
    const mod = moduleForPath(window.location.pathname);
    if (mod && !perms.modules.includes(mod.key)) router.push("/dashboard");
  };

  return (
    <header className="no-print sticky top-0 z-30 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-surface/95 px-4 backdrop-blur supports-[backdrop-filter]:bg-surface/80 lg:px-6">
      <Button variant="ghost" size="icon-sm" className="lg:hidden" onClick={() => setUI({ mobileNav: true })} aria-label="Open navigation">
        <Menu />
      </Button>
      <nav aria-label="Breadcrumb" className="hidden min-w-0 items-center gap-1 text-sm md:flex">
        <Link href="/dashboard" className="text-muted hover:text-slate-800">
          Home
        </Link>
        {crumbs.map((c, i) => (
          <span key={i} className="flex min-w-0 items-center gap-1">
            <ChevronRight className="size-3.5 text-slate-300" />
            {c.href && i < crumbs.length - 1 ? (
              <Link href={c.href} className="truncate text-muted hover:text-slate-800">
                {c.label}
              </Link>
            ) : (
              <span className="truncate font-medium text-slate-800">{c.label}</span>
            )}
          </span>
        ))}
      </nav>

      <div className="ml-auto flex items-center gap-1.5">
        <button
          onClick={() => setUI({ searchOpen: true })}
          className="flex h-8 cursor-pointer items-center gap-2 rounded-md border border-border bg-slate-50 px-2.5 text-sm text-slate-400 hover:bg-slate-100 sm:w-56 lg:w-72"
          data-testid="global-search"
        >
          <Search className="size-4" />
          <span className="hidden sm:inline">Search enquiries, customers…</span>
          <kbd className="ml-auto hidden rounded border border-border bg-white px-1 text-[10px] text-slate-500 lg:inline">⌘K</kbd>
        </button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" className="gap-1" data-testid="quick-create">
              <Plus /> <span className="hidden sm:inline">New</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-52">
            <DropdownMenuLabel>Quick create</DropdownMenuLabel>
            {can("enquiries") && (
              <DropdownMenuItem onSelect={() => setUI({ newEnquiry: true })}>
                <Inbox /> Enquiry
              </DropdownMenuItem>
            )}
            {can("customers") && (
              <DropdownMenuItem onSelect={() => setUI({ newCustomer: true })}>
                <UserPlus /> Customer
              </DropdownMenuItem>
            )}
            {can("calendar") && (
              <DropdownMenuItem onSelect={() => setUI({ newAppointment: { open: true } })}>
                <CalendarPlus /> Appointment
              </DropdownMenuItem>
            )}
            {can("tasks") && (
              <DropdownMenuItem onSelect={() => setUI({ newTask: { open: true } })}>
                <ListPlus /> Task
              </DropdownMenuItem>
            )}
            {can("quotations") && (
              <DropdownMenuItem onSelect={() => router.push("/quotations/new")}>
                <FileText /> Quotation
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>

        {can("settings") && (
          <Button
            variant={demo.active ? "secondary" : "outline"}
            size="sm"
            className={cn("hidden md:inline-flex", demo.active && "ring-1 ring-highlight/60")}
            data-testid="demo-mode-button"
            onClick={() => {
              if (demo.active) setDemoHidden(!demo.hidden);
              else {
                startDemo();
                toast.success("Guided demonstration started", { description: "Scenario data has been reset for a clean walkthrough." });
                router.push("/dashboard");
              }
            }}
          >
            <Presentation /> {demo.active ? (demo.hidden ? "Show guide" : "Hide guide") : "Demo Mode"}
          </Button>
        )}

        <Popover>
          <PopoverTrigger asChild>
            <Button variant="ghost" size="icon-sm" className="relative" aria-label="Notifications" data-testid="notifications-bell">
              <Bell />
              {unread > 0 && <span className="tabular absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold text-white">{unread}</span>}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[360px] p-0">
            <div className="flex items-center justify-between border-b border-border px-3 py-2.5">
              <p className="text-sm font-semibold">Notifications</p>
              <button className="cursor-pointer text-xs text-accent-brand hover:underline" onClick={markAll}>
                Mark all as read
              </button>
            </div>
            <ul className="max-h-[380px] overflow-y-auto scrollbar-thin">
              {notifications.slice(0, 12).map((n) => (
                <li key={n.id}>
                  <button
                    className={cn("flex w-full cursor-pointer gap-2.5 border-b border-border px-3 py-2.5 text-left hover:bg-slate-50", !n.read && "bg-blue-50/40")}
                    onClick={() => {
                      markRead(n.id);
                      if (n.href) router.push(n.href);
                    }}
                  >
                    <span className={cn("mt-1.5 size-1.5 shrink-0 rounded-full", n.read ? "bg-transparent" : "bg-accent-brand")} />
                    <span className="min-w-0">
                      <span className="block text-[13px] font-medium text-slate-800">{n.title}</span>
                      <span className="block truncate text-xs text-muted">{n.body}</span>
                      <span className="block text-[11px] text-slate-400">{fmtRelative(n.at)}</span>
                    </span>
                  </button>
                </li>
              ))}
              {!notifications.length && <li className="px-3 py-6 text-center text-xs text-muted">You&apos;re all caught up.</li>}
            </ul>
            <Link href="/notifications" className="block px-3 py-2 text-center text-xs font-medium text-accent-brand hover:bg-slate-50">
              View all notifications
            </Link>
          </PopoverContent>
        </Popover>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex cursor-pointer items-center gap-2 rounded-md py-1 pl-1 pr-2 hover:bg-slate-100" data-testid="profile-menu">
              <Avatar name={user?.name ?? "?"} color={user?.avatarColor} size="sm" />
              <span className="hidden text-left leading-tight xl:block">
                <span className="block text-[13px] font-medium text-slate-800">{user?.name}</span>
                <span className="block text-[11px] text-muted">{ROLE_LABEL[role]}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-64">
            <div className="px-2 py-2">
              <p className="text-sm font-medium">{user?.name}</p>
              <p className="text-xs text-muted">{user?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Demonstration role</DropdownMenuLabel>
            {(Object.keys(ROLE_LABEL) as AppRole[]).map((r) => (
              <DropdownMenuItem key={r} onSelect={() => onSwitch(r)} data-testid={`role-${r}`}>
                <UserRound />
                <span className="flex-1">{ROLE_LABEL[r]}</span>
                {role === r && <Check className="!text-accent-brand" />}
              </DropdownMenuItem>
            ))}
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => {
                logout();
                router.push("/login");
              }}
            >
              <LogOut /> Sign out
            </DropdownMenuItem>
            <p className="px-2 pb-1.5 pt-1 text-[10px] leading-snug text-slate-400">Simulated role-based access for demonstration only — not production security.</p>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
