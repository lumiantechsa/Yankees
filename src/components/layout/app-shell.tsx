"use client";
import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Dialog as D } from "radix-ui";
import { Lock } from "lucide-react";
import { useApp } from "@/lib/store";
import { useUI } from "@/lib/store/ui";
import { useHydrated, usePermissions } from "@/lib/hooks";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { moduleForPath } from "@/components/layout/nav";
import { FullPageLoader } from "@/components/layout/loader";
import { DemoPanel } from "@/components/demo/demo-panel";
import { AppointmentDialog } from "@/components/dialogs/appointment-dialog";
import { GlobalSearch, NewCustomerDialog, NewEnquiryDialog, NewTaskDialog } from "@/components/dialogs/quick-create";
import { EmptyState } from "@/components/shared";
import { Button } from "@/components/ui/primitives";
import { ROLE_LABEL } from "@/lib/data/settings";

export function AppShell({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const router = useRouter();
  const pathname = usePathname();
  const loggedIn = useApp((s) => s.session.loggedIn);
  const role = useApp((s) => s.session.role);
  const mobileNav = useUI((s) => s.mobileNav);
  const setUI = useUI((s) => s.set);
  const { can } = usePermissions();

  useEffect(() => {
    if (hydrated && !loggedIn) router.replace("/login");
  }, [hydrated, loggedIn, router]);

  if (!hydrated || !loggedIn) return <FullPageLoader />;
  const mod = moduleForPath(pathname);
  const allowed = !mod || can(mod.key);

  return (
    <div className="flex h-screen overflow-hidden bg-background">
      <div className="no-print hidden shrink-0 lg:block">
        <Sidebar />
      </div>
      <D.Root open={mobileNav} onOpenChange={(o) => setUI({ mobileNav: o })}>
        <D.Portal>
          <D.Overlay className="fixed inset-0 z-50 bg-slate-950/40 lg:hidden" />
          <D.Content className="fixed inset-y-0 left-0 z-50 lg:hidden" aria-describedby={undefined}>
            <D.Title className="sr-only">Navigation</D.Title>
            <Sidebar mobile />
          </D.Content>
        </D.Portal>
      </D.Root>
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar />
        <main className="flex-1 overflow-y-auto scrollbar-thin" id="main">
          <div className="mx-auto w-full max-w-[1600px] px-4 py-5 lg:px-6">
            {allowed ? (
              children
            ) : (
              <EmptyState
                icon={Lock}
                title={`${mod?.label} is not available to the ${ROLE_LABEL[role]} role`}
                description="Module access is configured per role in Settings → User permissions. Switch role from the profile menu to demonstrate other experiences."
                action={
                  <Button asChild variant="outline" size="sm">
                    <Link href="/dashboard">Back to dashboard</Link>
                  </Button>
                }
                className="py-24"
              />
            )}
          </div>
        </main>
      </div>
      <DemoPanel />
      <GlobalSearch />
      <NewEnquiryDialog />
      <NewCustomerDialog />
      <NewTaskDialog />
      <AppointmentDialog />
    </div>
  );
}
