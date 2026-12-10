"use client";
import { useEffect, useMemo, useState } from "react";
import { useApp } from "@/lib/store";
import type { AppRole } from "@/lib/types";
import type { ModuleKey } from "@/lib/data/settings";

export function useHydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => {
    const done = () => setHydrated(true);
    const unsub = useApp.persist.onFinishHydration(done);
    if (useApp.persist.hasHydrated()) done();
    return unsub;
  }, []);
  return hydrated;
}

export function usePermissions() {
  const role = useApp((s) => s.session.role);
  const perms = useApp((s) => s.settings.permissions[s.session.role]);
  return useMemo(
    () => ({
      role: role as AppRole,
      can: (m: ModuleKey) => perms.modules.includes(m),
      approveQuotes: perms.approveQuotes,
      assign: perms.assign,
      viewFinance: perms.viewFinance,
      admin: perms.admin,
    }),
    [role, perms],
  );
}

export function useCurrentUser() {
  return useApp((s) => s.employees.find((e) => e.id === s.session.userId)!);
}

/** A stable "now" that refreshes every minute (avoids hydration/time drift issues). */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}
