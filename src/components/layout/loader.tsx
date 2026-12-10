import { BrandLogo } from "@/components/shared";

export function FullPageLoader() {
  return (
    <div className="flex h-full min-h-screen items-center justify-center bg-background">
      <div className="flex flex-col items-center gap-4">
        <BrandLogo />
        <div className="h-0.5 w-40 overflow-hidden rounded bg-slate-200">
          <div className="animate-scan h-full w-1/3 bg-accent-brand" />
        </div>
      </div>
    </div>
  );
}
