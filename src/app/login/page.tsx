"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, CheckCircle2, Lock, Mail } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import type { AppRole } from "@/lib/types";
import { ROLE_LABEL } from "@/lib/data/settings";
import { branding } from "@/config/branding";
import { BrandLogo } from "@/components/shared";
import { Button, Checkbox, Field, Input, NativeSelect } from "@/components/ui/primitives";

export default function LoginPage() {
  const router = useRouter();
  const hydrated = useHydrated();
  const login = useApp((s) => s.login);
  const loggedIn = useApp((s) => s.session.loggedIn);
  const employees = useApp((s) => s.employees);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const [role, setRole] = useState<AppRole>("admin");

  useEffect(() => {
    if (hydrated && loggedIn) router.replace("/dashboard");
  }, [hydrated, loggedIn, router]);

  const signIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password.trim()) {
      toast.error("Enter an email address and password, or use Enter Demo.");
      return;
    }
    const emp = employees.find((x) => x.email.toLowerCase() === email.trim().toLowerCase());
    login(emp?.appRole ?? role, remember);
    router.push("/dashboard");
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-brand p-10 text-white lg:flex">
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{ backgroundImage: "linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)", backgroundSize: "48px 48px" }}
        />
        <BrandLogo variant="light" className="relative" />
        <div className="relative max-w-md">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-highlight">{branding.company.tagline}</p>
          <h1 className="mt-3 text-3xl font-semibold leading-tight tracking-tight">One operations system for every enquiry, site visit, quotation and project.</h1>
          <ul className="mt-8 space-y-3 text-sm text-white/75">
            {["Centralised enquiry inbox across web, email, WhatsApp and phone", "AI-assisted qualification before committing site visits", "Workload-aware allocation to the right team and project manager", "Quotations, projects and reporting connected end to end"].map((t) => (
              <li key={t} className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-highlight" />
                {t}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-white/40">
          {branding.company.location} · {branding.company.website}
        </p>
      </section>

      <section className="flex flex-col bg-surface">
        <div className="flex flex-1 items-center justify-center px-6 py-12">
          <div className="w-full max-w-sm">
            <BrandLogo className="mb-8 lg:hidden" />
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">Sign in to the Operations Portal</h2>
            <p className="mt-1 text-sm text-muted">Use your staff account, or enter the demonstration.</p>

            <form onSubmit={signIn} className="mt-6 grid gap-4">
              <Field label="Email address">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                  <Input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@yankeesprojects.example" className="pl-9" data-testid="login-email" />
                </div>
              </Field>
              <Field label="Password">
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
                  <Input type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" className="pl-9" data-testid="login-password" />
                </div>
              </Field>
              <div className="flex items-center justify-between">
                <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
                  <Checkbox checked={remember} onCheckedChange={(v) => setRemember(Boolean(v))} /> Remember me
                </label>
                <button type="button" className="cursor-pointer text-xs text-accent-brand hover:underline" onClick={() => toast.info("Password reset is not available in the demonstration environment.")}>
                  Forgot password?
                </button>
              </div>
              <Button type="submit" size="lg" className="w-full" data-testid="login-submit">
                Sign in
              </Button>
            </form>

            <div className="my-6 flex items-center gap-3 text-[11px] uppercase tracking-wider text-slate-400">
              <span className="h-px flex-1 bg-border" /> Demonstration access <span className="h-px flex-1 bg-border" />
            </div>

            <div className="grid gap-2.5">
              <Field label="Enter as">
                <NativeSelect value={role} onChange={(e) => setRole(e.target.value as AppRole)} data-testid="login-role">
                  {(Object.keys(ROLE_LABEL) as AppRole[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABEL[r]}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Button
                variant="outline"
                size="lg"
                className="w-full border-brand/30 text-brand hover:bg-brand/5"
                onClick={() => {
                  login(role, remember);
                  router.push("/dashboard");
                }}
                data-testid="enter-demo"
              >
                Enter Demo <ArrowRight />
              </Button>
              <p className="text-center text-[11px] leading-relaxed text-slate-400">Demonstration environment with fictional data. Authentication is simulated and not representative of production security.</p>
            </div>
          </div>
        </div>
        <footer className="flex items-center justify-center gap-1.5 border-t border-border py-4 text-xs text-slate-500">
          <svg viewBox="0 0 16 16" className="size-3" aria-hidden>
            <path d="M8 1 L10 6 L15 8 L10 10 L8 15 L6 10 L1 8 L6 6 Z" fill={branding.developer.gold} />
          </svg>
          Developed by{" "}
          <span className="font-semibold" style={{ color: branding.developer.gold }}>
            Lumina Tech
          </span>
        </footer>
      </section>
    </div>
  );
}
