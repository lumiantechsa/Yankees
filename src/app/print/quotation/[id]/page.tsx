"use client";
import { use, useEffect } from "react";
import { Printer } from "lucide-react";
import { useApp } from "@/lib/store";
import { useHydrated } from "@/lib/hooks";
import { Button } from "@/components/ui/primitives";
import { FullPageLoader } from "@/components/layout/loader";
import { QuoteDocument } from "@/components/quotes/quote-document";

export default function PrintQuotation({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const hydrated = useHydrated();
  const q = useApp((s) => s.quotations.find((x) => x.id === id));
  const customer = useApp((s) => s.customers.find((c) => c.id === q?.customerId));

  useEffect(() => {
    if (hydrated && q) {
      document.title = `${q.ref} — ${customer?.name ?? "Quotation"}`;
      const t = setTimeout(() => window.print(), 600);
      return () => clearTimeout(t);
    }
  }, [hydrated, q, customer]);

  if (!hydrated) return <FullPageLoader />;
  if (!q) return <p className="p-10 text-center text-sm text-slate-500">Quotation not found.</p>;
  return (
    <div className="min-h-screen bg-slate-100 py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[820px] justify-end">
        <Button size="sm" onClick={() => window.print()}>
          <Printer /> Print / Save as PDF
        </Button>
      </div>
      <div className="mx-auto max-w-[820px] rounded-md border border-slate-200 bg-white shadow-sm print:border-0 print:shadow-none">
        <QuoteDocument quote={q} customer={customer} />
      </div>
    </div>
  );
}
