"use client";
import { useEffect } from "react";
import { Toaster } from "sonner";
import { TooltipProvider } from "@/components/ui/overlays";
import { useApp } from "@/lib/store";

/** Applies the configurable brand colours from Settings as CSS variables. */
function BrandStyle() {
  const primary = useApp((s) => s.settings.company.primaryColor);
  const accent = useApp((s) => s.settings.company.accentColor);
  useEffect(() => {
    const root = document.documentElement;
    if (primary) root.style.setProperty("--brand", primary);
    if (accent) {
      root.style.setProperty("--accent-brand", accent);
      root.style.setProperty("--ring", accent);
    }
  }, [primary, accent]);
  return null;
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <TooltipProvider>
      <BrandStyle />
      {children}
      <Toaster position="bottom-center" richColors closeButton toastOptions={{ className: "text-sm" }} />
    </TooltipProvider>
  );
}
