"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { FullPageLoader } from "@/components/layout/loader";

export default function Home() {
  const router = useRouter();
  const hydrated = useHydrated();
  const loggedIn = useApp((s) => s.session.loggedIn);
  useEffect(() => {
    if (hydrated) router.replace(loggedIn ? "/dashboard" : "/login");
  }, [hydrated, loggedIn, router]);
  return <FullPageLoader />;
}
