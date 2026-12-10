import {
  LayoutDashboard, Bell, Inbox, Sparkles, KanbanSquare, Users, MessagesSquare, MapPin, CalendarDays, FileText,
  FolderKanban, ListChecks, HardHat, Wallet, BarChart3, Bot, Workflow, PhoneCall, Plug, Settings,
} from "lucide-react";
import type { ModuleKey } from "@/lib/data/settings";

export interface NavItem {
  key: ModuleKey;
  label: string;
  href: string;
  icon: React.ElementType;
}

export const NAV: { section: string; items: NavItem[] }[] = [
  {
    section: "Overview",
    items: [
      { key: "dashboard", label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
      { key: "notifications", label: "Notifications", href: "/notifications", icon: Bell },
    ],
  },
  {
    section: "Sales and enquiries",
    items: [
      { key: "enquiries", label: "Enquiry Inbox", href: "/enquiries", icon: Inbox },
      { key: "qualification", label: "AI Qualification", href: "/qualification", icon: Sparkles },
      { key: "pipeline", label: "Lead Pipeline", href: "/pipeline", icon: KanbanSquare },
      { key: "customers", label: "Customers", href: "/customers", icon: Users },
      { key: "communications", label: "Communications", href: "/communications", icon: MessagesSquare },
    ],
  },
  {
    section: "Operations",
    items: [
      { key: "site-visits", label: "Site Visits", href: "/site-visits", icon: MapPin },
      { key: "calendar", label: "Calendar", href: "/calendar", icon: CalendarDays },
      { key: "quotations", label: "Quotations", href: "/quotations", icon: FileText },
      { key: "projects", label: "Projects", href: "/projects", icon: FolderKanban },
      { key: "tasks", label: "Tasks", href: "/tasks", icon: ListChecks },
      { key: "team", label: "Teams and Staff", href: "/team", icon: HardHat },
    ],
  },
  {
    section: "Business management",
    items: [
      { key: "finance", label: "Financial Overview", href: "/finance", icon: Wallet },
      { key: "reports", label: "Reports and Analytics", href: "/reports", icon: BarChart3 },
      { key: "assistant", label: "AI Business Assistant", href: "/assistant", icon: Bot },
      { key: "automations", label: "Automation Centre", href: "/automations", icon: Workflow },
      { key: "receptionist", label: "AI Receptionist", href: "/receptionist", icon: PhoneCall },
    ],
  },
  {
    section: "Administration",
    items: [
      { key: "integrations", label: "Integrations", href: "/integrations", icon: Plug },
      { key: "settings", label: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

export const ALL_NAV = NAV.flatMap((s) => s.items);

export function moduleForPath(path: string): NavItem | undefined {
  return ALL_NAV.find((n) => path === n.href || path.startsWith(n.href + "/"));
}
