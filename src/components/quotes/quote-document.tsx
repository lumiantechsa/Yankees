"use client";
import type { Customer, Quotation } from "@/lib/types";
import { useApp } from "@/lib/store";
import { quoteTotals } from "@/lib/engines/quotation";
import { branding } from "@/config/branding";
import { BrandLogo } from "@/components/shared";
import { fmtDate, rand } from "@/lib/utils";

/** Customer-facing quotation layout used for preview and print/PDF. Never shows cost or margin. */
export function QuoteDocument({ quote, customer }: { quote: Quotation; customer?: Customer }) {
  const settings = useApp((s) => s.settings);
  const preparedBy = useApp((s) => s.employees.find((e) => e.id === quote.preparedById));
  const t = quoteTotals(quote, settings.finance.vatRate);
  const factor = t.sell === 0 ? 1 : t.net / t.sell; // distribute markup/discount across lines
  const groups = Array.from(new Set(quote.lines.map((l) => l.category)));

  return (
    <div className="print-area mx-auto max-w-[820px] bg-white p-8 text-[13px] leading-relaxed text-slate-800" data-testid="quote-document">
      <div className="flex items-start justify-between gap-6 border-b border-slate-200 pb-5">
        <div>
          <BrandLogo />
          <p className="mt-3 text-xs text-slate-500">
            {settings.company.address}
            <br />
            {settings.company.phone} · {settings.company.email}
          </p>
        </div>
        <div className="text-right">
          <p className="text-[22px] font-semibold tracking-tight text-brand">QUOTATION</p>
          <p className="tabular mt-1 text-sm font-medium">{quote.ref}</p>
          <p className="text-xs text-slate-500">Date: {fmtDate(quote.createdAt)}</p>
          <p className="text-xs text-slate-500">Valid until: {fmtDate(quote.validUntil)}</p>
          {["Draft", "Awaiting internal approval"].includes(quote.status) && <p className="mt-1 inline-block rounded border border-amber-300 bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-amber-800">Draft — not yet approved</p>}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-6 py-5">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Prepared for</p>
          <p className="mt-1 font-medium">{customer?.name}</p>
          {customer?.company && <p>{customer.company}</p>}
          <p className="text-slate-600">{customer?.email}</p>
          <p className="text-slate-600">{customer?.phone}</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Project</p>
          <p className="mt-1 font-medium">{quote.title}</p>
          <p className="text-slate-600">{quote.siteAddress}</p>
          <p className="text-slate-600">Prepared by {preparedBy?.name}</p>
        </div>
      </div>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-y border-slate-200 text-left text-[11px] uppercase tracking-wide text-slate-500">
            <th className="py-2 font-medium">Description</th>
            <th className="py-2 text-right font-medium">Qty</th>
            <th className="py-2 pl-3 font-medium">Unit</th>
            <th className="py-2 text-right font-medium">Rate</th>
            <th className="py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          {groups.map((g) => (
            <GroupRows key={g} group={g} lines={quote.lines.filter((l) => l.category === g)} factor={factor} />
          ))}
        </tbody>
      </table>

      <div className="mt-4 flex justify-end">
        <dl className="w-72 space-y-1">
          <Row label="Subtotal (excl. VAT)" value={rand(t.net)} />
          {quote.discountPct > 0 && <Row label={`Includes ${quote.discountPct}% discount`} value={`− ${rand(t.discount)}`} muted />}
          {quote.includeVat && <Row label={`VAT (${settings.finance.vatRate}%)`} value={rand(t.vat)} />}
          <div className="mt-1 flex items-center justify-between border-t border-slate-300 pt-2 text-[15px] font-semibold text-brand">
            <span>Total</span>
            <span className="tabular">{rand(t.total)}</span>
          </div>
        </dl>
      </div>

      {quote.notes && (
        <div className="mt-6">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Notes</p>
          <p className="mt-1 whitespace-pre-line text-slate-700">{quote.notes}</p>
        </div>
      )}
      <div className="mt-6">
        <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">Terms and conditions</p>
        <p className="mt-1 whitespace-pre-line text-xs text-slate-600">{quote.terms}</p>
      </div>
      <div className="mt-8 grid grid-cols-2 gap-10 text-xs text-slate-500">
        <div className="border-t border-slate-300 pt-2">Accepted by (customer signature &amp; date)</div>
        <div className="border-t border-slate-300 pt-2">For {branding.company.name}</div>
      </div>
      <p className="mt-8 text-center text-[10px] text-slate-400">Demonstration document generated by the {branding.company.appName}. Not a valid offer.</p>
    </div>
  );
}

function GroupRows({ group, lines, factor }: { group: string; lines: Quotation["lines"]; factor: number }) {
  return (
    <>
      <tr>
        <td colSpan={5} className="pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          {group}
        </td>
      </tr>
      {lines.map((l) => (
        <tr key={l.id} className="border-b border-slate-100 align-top">
          <td className="py-1.5 pr-3">{l.description}</td>
          <td className="tabular py-1.5 text-right">{l.qty}</td>
          <td className="py-1.5 pl-3 text-slate-500">{l.unit}</td>
          <td className="tabular py-1.5 text-right">{rand(l.unitPrice * factor)}</td>
          <td className="tabular py-1.5 text-right">{rand(l.qty * l.unitPrice * factor)}</td>
        </tr>
      ))}
    </>
  );
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${muted ? "text-xs text-slate-500" : ""}`}>
      <dt>{label}</dt>
      <dd className="tabular">{value}</dd>
    </div>
  );
}
