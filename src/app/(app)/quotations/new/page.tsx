"use client";
import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Save } from "lucide-react";
import { toast } from "sonner";
import { useApp } from "@/lib/store";
import { Button, Card, CardContent, Field, NativeSelect } from "@/components/ui/primitives";
import { PageHeader } from "@/components/shared";
import { QuoteBuilder, type QuoteDraft } from "@/components/quotes/quote-builder";

export default function NewQuotationPage() {
  return (
    <Suspense>
      <NewQuotation />
    </Suspense>
  );
}

function NewQuotation() {
  const params = useSearchParams();
  const router = useRouter();
  const enquiryId = params.get("enquiry") ?? undefined;
  const enquiry = useApp((s) => (enquiryId ? s.enquiries.find((e) => e.id === enquiryId) : undefined));
  const customers = useApp((s) => s.customers);
  const enquiries = useApp((s) => s.enquiries);
  const settings = useApp((s) => s.settings);
  const userId = useApp((s) => s.session.userId);
  const createQuotation = useApp((s) => s.createQuotation);

  const initial = (): QuoteDraft => {
    const c = customers.find((x) => x.id === enquiry?.customerId);
    return {
      title: enquiry ? `${enquiry.service}${enquiry.suburb ? ` — ${enquiry.suburb}` : ""}` : "New quotation",
      customerId: enquiry?.customerId ?? "",
      enquiryId: enquiry?.id,
      siteAddress: enquiry ? [enquiry.address ?? c?.address, enquiry.suburb ?? c?.suburb].filter(Boolean).join(", ") : "",
      lines: [],
      markupPct: settings.finance.defaultMarkup,
      discountPct: 0,
      includeVat: true,
      notes: enquiry?.structural && enquiry.structural !== "No" && /wall/i.test(enquiry.message) ? "Structural items are provisional and subject to the structural engineer's inspection and design." : "",
      terms: settings.finance.defaultTerms,
      aiDrafted: false,
    };
  };
  const [draft, setDraft] = useState<QuoteDraft>(initial);

  const save = () => {
    if (!draft.customerId) return toast.error("Select a customer");
    if (!draft.lines.length) return toast.error("Add at least one line item");
    const id = createQuotation({ ...draft, preparedById: userId });
    toast.success("Draft quotation saved");
    router.replace(`/quotations/${id}`);
  };

  const openEnquiries = enquiries.filter((e) => e.customerId === draft.customerId && !e.archived && e.stage !== "Lost");

  return (
    <div className="space-y-5">
      <Link href="/quotations" className="inline-flex items-center gap-1 text-xs text-muted hover:text-slate-900">
        <ArrowLeft className="size-3" /> Quotations
      </Link>
      <PageHeader
        title="New quotation"
        description={enquiry ? `For ${customers.find((c) => c.id === enquiry.customerId)?.name} · enquiry ${enquiry.ref}` : "Build a quotation from the catalogue."}
        actions={
          <Button variant="accent" size="sm" onClick={save} data-testid="save-quote">
            <Save /> Save draft
          </Button>
        }
      />
      {!enquiry && (
        <Card>
          <CardContent className="grid gap-3 pt-4 sm:grid-cols-2">
            <Field label="Customer">
              <NativeSelect value={draft.customerId} onChange={(e) => {
                const c = customers.find((x) => x.id === e.target.value);
                setDraft({ ...draft, customerId: e.target.value, enquiryId: undefined, siteAddress: c ? `${c.address}, ${c.suburb}` : "" });
              }}>
                <option value="">Select customer…</option>
                {[...customers].sort((a, b) => a.name.localeCompare(b.name)).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Linked enquiry (optional)">
              <NativeSelect value={draft.enquiryId ?? ""} onChange={(e) => setDraft({ ...draft, enquiryId: e.target.value || undefined })} disabled={!draft.customerId}>
                <option value="">None</option>
                {openEnquiries.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.ref} · {e.service}
                  </option>
                ))}
              </NativeSelect>
            </Field>
          </CardContent>
        </Card>
      )}
      <QuoteBuilder draft={draft} onChange={setDraft} enquiry={enquiry ?? enquiries.find((e) => e.id === draft.enquiryId)} />
    </div>
  );
}
