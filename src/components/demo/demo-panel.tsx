"use client";
import { useRouter, usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight, EyeOff, Presentation, RotateCcw, X, Zap, List } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { DEMO_STEPS } from "@/lib/demo/steps";
import { moduleForPath } from "@/components/layout/nav";
import { Button } from "@/components/ui/primitives";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/overlays";
import { cn } from "@/lib/utils";

export function DemoPanel() {
  const router = useRouter();
  const pathname = usePathname();
  const demo = useApp((s) => s.demo);
  const guidance = useApp((s) => s.settings.demo.guidance);
  const setStep = useApp((s) => s.setDemoStep);
  const setHidden = useApp((s) => s.setDemoHidden);
  const exitDemo = useApp((s) => s.exitDemo);
  const resetScenario = useApp((s) => s.resetScenario);
  const receiveSarah = useApp((s) => s.receiveSarah);
  const hasSarah = useApp((s) => s.enquiries.some((e) => e.id === "enq-sarah"));

  if (!demo.active) return null;
  if (demo.hidden || !guidance)
    return (
      <button
        onClick={() => setHidden(false)}
        className="no-print fixed bottom-4 right-4 z-40 flex size-9 cursor-pointer items-center justify-center rounded-full bg-brand/80 text-white opacity-40 shadow-lg transition-opacity hover:opacity-100"
        aria-label="Show presenter guide"
        data-testid="demo-show"
      >
        <Presentation className="size-4" />
      </button>
    );

  const step = DEMO_STEPS[demo.step];
  const go = (i: number) => {
    const n = Math.max(0, Math.min(DEMO_STEPS.length - 1, i));
    setStep(n);
    const st = useApp.getState();
    const route = DEMO_STEPS[n].route(st);
    const mod = moduleForPath(route.split("?")[0])?.key;
    if (mod && !st.settings.permissions[st.session.role].modules.includes(mod)) {
      st.switchRole("director");
      toast("Switched to Managing Director", { description: "This step needs access your current role does not have (demo role switch)." });
    }
    if (route !== pathname) router.push(route);
  };

  return (
    <div className="no-print fixed bottom-4 right-4 z-40 w-[340px] overflow-hidden rounded-lg border border-slate-200 bg-white/95 shadow-xl backdrop-blur" data-testid="demo-panel">
      <div className="flex items-center gap-2 border-b border-slate-100 bg-brand px-3 py-2 text-white">
        <Presentation className="size-3.5 text-highlight" />
        <span className="text-xs font-semibold">Presenter guide</span>
        <span className="tabular ml-1 text-[11px] text-white/60">
          {demo.step + 1} / {DEMO_STEPS.length}
        </span>
        <div className="ml-auto flex items-center">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="cursor-pointer rounded p-1 text-white/70 hover:bg-white/10 hover:text-white" aria-label="All steps">
                <List className="size-3.5" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="max-h-80 w-72 overflow-y-auto" align="end">
              {DEMO_STEPS.map((s, i) => (
                <DropdownMenuItem key={s.title} onSelect={() => go(i)} className={cn(i === demo.step && "bg-slate-100 font-medium")}>
                  <span className="tabular w-5 text-xs text-slate-400">{i + 1}</span>
                  {s.title}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <button
            className="cursor-pointer rounded p-1 text-white/70 hover:bg-white/10 hover:text-white"
            aria-label="Reset scenario"
            title="Reset scenario"
            onClick={() => {
              resetScenario({ includeSarah: false });
              setStep(0);
              router.push("/dashboard");
              toast.success("Scenario reset", { description: "Sarah Mitchell and Michael Adams have been restored to their starting state." });
            }}
            data-testid="demo-reset"
          >
            <RotateCcw className="size-3.5" />
          </button>
          <button className="cursor-pointer rounded p-1 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Hide guide" title="Hide during screen sharing" onClick={() => setHidden(true)} data-testid="demo-hide">
            <EyeOff className="size-3.5" />
          </button>
          <button className="cursor-pointer rounded p-1 text-white/70 hover:bg-white/10 hover:text-white" aria-label="Exit demonstration" title="Exit demonstration" onClick={exitDemo} data-testid="demo-exit">
            <X className="size-3.5" />
          </button>
        </div>
      </div>
      <div className="px-3 py-2.5">
        <p className="text-sm font-semibold text-slate-900" data-testid="demo-step-title">
          {step.title}
        </p>
        <p className="mt-0.5 text-xs leading-relaxed text-slate-600">{step.hint}</p>
        {step.action === "receive-sarah" && (
          <Button
            size="xs"
            variant="accent"
            className="mt-2"
            onClick={() => {
              receiveSarah();
              toast("New website enquiry received", { description: "Sarah Mitchell — Kitchen Renovation" });
              if (pathname !== "/enquiries") router.push("/enquiries");
            }}
            data-testid="demo-receive-sarah"
          >
            <Zap /> {hasSarah ? "Re-send website enquiry" : "Simulate website enquiry"}
          </Button>
        )}
        {demo.step < DEMO_STEPS.length - 1 && <p className="mt-2 truncate text-[11px] text-slate-400">Next: {DEMO_STEPS[demo.step + 1].title}</p>}
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-3 py-2">
        <Button size="xs" variant="ghost" disabled={demo.step === 0} onClick={() => go(demo.step - 1)} data-testid="demo-prev">
          <ChevronLeft /> Previous
        </Button>
        <div className="flex gap-0.5">
          {DEMO_STEPS.map((_, i) => (
            <span key={i} className={cn("h-1 w-2.5 rounded-full", i < demo.step ? "bg-accent-brand/50" : i === demo.step ? "bg-accent-brand" : "bg-slate-200")} />
          ))}
        </div>
        {demo.step < DEMO_STEPS.length - 1 ? (
          <Button size="xs" onClick={() => go(demo.step + 1)} data-testid="demo-next">
            Next <ChevronRight />
          </Button>
        ) : (
          <Button size="xs" variant="outline" onClick={exitDemo}>
            Finish
          </Button>
        )}
      </div>
    </div>
  );
}
