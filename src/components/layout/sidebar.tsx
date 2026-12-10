"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NAV } from "@/components/layout/nav";
import { usePermissions } from "@/lib/hooks";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { cn } from "@/lib/utils";
import { BrandLogo, LuminaMark } from "@/components/shared";
import { Tooltip } from "@/components/ui/overlays";

export function Sidebar({ mobile = false }: { mobile?: boolean }) {
  const pathname = usePathname();
  const { can } = usePermissions();
  const collapsedPref = useUI((s) => s.sidebarCollapsed);
  const setUI = useUI((s) => s.set);
  const collapsed = mobile ? false : collapsedPref;
  const unread = useApp((s) => s.notifications.filter((n) => !n.read && (!n.forRoles || n.forRoles.includes(s.session.role))).length);
  const newEnq = useApp((s) => s.enquiries.filter((e) => e.stage === "New enquiry" && !e.archived).length);

  return (
    <aside
      className={cn(
        "flex h-full flex-col bg-brand text-white transition-[width] duration-200",
        collapsed ? "w-[64px]" : "w-[248px]",
      )}
      data-testid="sidebar"
    >
      <div className={cn("flex h-14 shrink-0 items-center border-b border-white/10", collapsed ? "justify-center px-2" : "px-4")}>
        <Link href="/dashboard" onClick={() => setUI({ mobileNav: false })}>
          <BrandLogo variant="light" compact={collapsed} />
        </Link>
      </div>
      <nav className="flex-1 overflow-y-auto px-2 py-3 [scrollbar-color:rgba(255,255,255,0.15)_transparent] [scrollbar-width:thin]">
        {NAV.map((section) => {
          const items = section.items.filter((i) => can(i.key));
          if (!items.length) return null;
          return (
            <div key={section.section} className="mb-3">
              {!collapsed && <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-white/40">{section.section}</p>}
              {collapsed && <div className="mx-3 mb-1.5 mt-1 h-px bg-white/10" />}
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const active = pathname === item.href || pathname.startsWith(item.href + "/");
                  const badge = item.key === "notifications" ? unread : item.key === "enquiries" ? newEnq : 0;
                  const link = (
                    <Link
                      href={item.href}
                      onClick={() => setUI({ mobileNav: false })}
                      className={cn(
                        "group relative flex h-8 items-center gap-2.5 rounded-md text-[13px] font-medium transition-colors",
                        collapsed ? "justify-center px-0" : "px-2.5",
                        active ? "bg-white/[0.12] text-white" : "text-white/70 hover:bg-white/[0.06] hover:text-white",
                      )}
                      data-testid={`nav-${item.key}`}
                    >
                      {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-highlight" />}
                      <item.icon className={cn("size-[17px] shrink-0", active ? "text-white" : "text-white/55 group-hover:text-white/80")} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                      {badge > 0 && (
                        <span className={cn("tabular rounded-full bg-highlight text-[10px] font-semibold leading-none text-brand", collapsed ? "absolute right-1 top-0.5 px-1 py-0.5" : "ml-auto px-1.5 py-0.5")}>{badge}</span>
                      )}
                    </Link>
                  );
                  return <li key={item.key}>{collapsed ? <Tooltip content={item.label} side="right">{link}</Tooltip> : link}</li>;
                })}
              </ul>
            </div>
          );
        })}
      </nav>
      <div className={cn("shrink-0 border-t border-white/10", collapsed ? "px-2 py-3" : "px-4 py-3")}>
        {!mobile && (
          <button
            onClick={() => setUI({ sidebarCollapsed: !collapsedPref })}
            className={cn("mb-2 flex h-7 w-full cursor-pointer items-center gap-2 rounded-md text-xs text-white/50 hover:bg-white/[0.06] hover:text-white", collapsed ? "justify-center" : "px-1.5")}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? <PanelLeftOpen className="size-4" /> : <PanelLeftClose className="size-4" />}
            {!collapsed && "Collapse"}
          </button>
        )}
        {collapsed ? (
          <Tooltip content="Powered by Lumina Tech" side="right">
            <div className="flex justify-center">
              <svg viewBox="0 0 16 16" className="size-3.5" aria-label="Powered by Lumina Tech">
                <path d="M8 1 L10 6 L15 8 L10 10 L8 15 L6 10 L1 8 L6 6 Z" fill="#B8963E" />
              </svg>
            </div>
          </Tooltip>
        ) : (
          <LuminaMark light />
        )}
      </div>
    </aside>
  );
}
