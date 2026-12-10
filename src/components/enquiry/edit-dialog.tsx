"use client";
import { useState } from "react";
import { toast } from "sonner";
import type { Enquiry, Ownership, Priority, PropertyType, ServiceType, TriState } from "@/lib/types";
import { useApp } from "@/lib/store";
import { PROPERTY_TYPES, SERVICES, SUBURBS, LOST_REASONS } from "@/lib/data/reference";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader } from "@/components/ui/overlays";
import { Button, Field, Input, NativeSelect, Textarea } from "@/components/ui/primitives";

export function EditEnquiryDialog({ enquiry, onClose }: { enquiry: Enquiry; onClose: () => void }) {
  const update = useApp((s) => s.updateEnquiry);
  const [f, setF] = useState({
    service: enquiry.service,
    priority: enquiry.priority,
    message: enquiry.message,
    address: enquiry.address ?? "",
    suburb: enquiry.suburb ?? "",
    propertyType: enquiry.propertyType ?? "",
    budgetMin: enquiry.budgetMin ? String(enquiry.budgetMin) : "",
    budgetMax: enquiry.budgetMax ? String(enquiry.budgetMax) : "",
    startDate: enquiry.startDate ?? "",
    completionTimeline: enquiry.completionTimeline ?? "",
    ownership: enquiry.ownership ?? "",
    photos: enquiry.photos ?? "",
    plans: enquiry.plans ?? "",
    structural: enquiry.structural ?? "",
    scope: enquiry.scope ?? "",
    estimatedValue: String(enquiry.estimatedValue),
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = () => {
    const opt = <T,>(v: string) => (v ? (v as T) : undefined);
    update(
      enquiry.id,
      {
        service: f.service as ServiceType,
        priority: f.priority as Priority,
        message: f.message,
        address: opt(f.address),
        suburb: opt(f.suburb),
        propertyType: opt<PropertyType>(f.propertyType),
        budgetMin: f.budgetMin ? Number(f.budgetMin) : undefined,
        budgetMax: f.budgetMax ? Number(f.budgetMax) : f.budgetMin ? Number(f.budgetMin) : undefined,
        startDate: opt(f.startDate),
        completionTimeline: opt(f.completionTimeline),
        ownership: opt<Ownership>(f.ownership),
        photos: opt<TriState>(f.photos),
        plans: opt<TriState>(f.plans),
        structural: opt<TriState>(f.structural),
        scope: opt(f.scope),
        estimatedValue: Number(f.estimatedValue) || enquiry.estimatedValue,
      },
      "Enquiry details edited",
    );
    toast.success("Enquiry updated", { description: "Re-run the AI assessment to refresh the score." });
    onClose();
  };
  const tri = (k: "photos" | "plans" | "structural", label: string) => (
    <Field label={label}>
      <NativeSelect value={f[k]} onChange={set(k)}>
        <option value="">Unknown / not asked</option>
        <option>Yes</option>
        <option>No</option>
        <option>Unknown</option>
      </NativeSelect>
    </Field>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="xl">
        <DialogHeader title={`Edit ${enquiry.ref}`} description="Update the information captured for this enquiry." />
        <DialogBody className="grid gap-3 md:grid-cols-3">
          <Field label="Service">
            <NativeSelect value={f.service} onChange={set("service")}>
              {SERVICES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Priority">
            <NativeSelect value={f.priority} onChange={set("priority")}>
              {["Low", "Medium", "High", "Urgent"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Estimated value (R)">
            <Input type="number" value={f.estimatedValue} onChange={set("estimatedValue")} />
          </Field>
          <Field label="Customer message" className="md:col-span-3">
            <Textarea value={f.message} onChange={set("message")} className="min-h-16" />
          </Field>
          <Field label="Street address">
            <Input value={f.address} onChange={set("address")} data-testid="edit-address" />
          </Field>
          <Field label="Suburb">
            <NativeSelect value={f.suburb} onChange={set("suburb")}>
              <option value="">Unknown</option>
              {[...SUBURBS.map((s) => s.name), "Paarl", "Stellenbosch", "Hermanus", "Malmesbury"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Property type">
            <NativeSelect value={f.propertyType} onChange={set("propertyType")}>
              <option value="">Unknown</option>
              {PROPERTY_TYPES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Budget from (R)">
            <Input type="number" value={f.budgetMin} onChange={set("budgetMin")} data-testid="edit-budget-min" />
          </Field>
          <Field label="Budget to (R)">
            <Input type="number" value={f.budgetMax} onChange={set("budgetMax")} />
          </Field>
          <Field label="Ownership / authority">
            <NativeSelect value={f.ownership} onChange={set("ownership")}>
              <option value="">Unknown</option>
              {["Confirmed", "Tenant", "Agent", "Unknown"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Preferred start">
            <Input value={f.startDate} onChange={set("startDate")} placeholder="e.g. February 2027" />
          </Field>
          <Field label="Completion timeline">
            <Input value={f.completionTimeline} onChange={set("completionTimeline")} placeholder="e.g. within 8 weeks" />
          </Field>
          {tri("photos", "Photographs available")}
          {tri("plans", "Building plans available")}
          {tri("structural", "Structural work (wall load-bearing)")}
          <Field label="Project scope" className="md:col-span-3">
            <Textarea value={f.scope} onChange={set("scope")} className="min-h-14" />
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} data-testid="edit-save">
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function LostDialog({ enquiry, onClose }: { enquiry: Enquiry; onClose: () => void }) {
  const moveStage = useApp((s) => s.moveStage);
  const [reason, setReason] = useState(LOST_REASONS[0]);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader title="Mark enquiry as lost" description="Record why the opportunity did not proceed." />
        <DialogBody>
          <Field label="Reason">
            <NativeSelect value={reason} onChange={(e) => setReason(e.target.value)}>
              {LOST_REASONS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </NativeSelect>
          </Field>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              moveStage(enquiry.id, "Lost", { lostReason: reason });
              toast.success("Marked as lost");
              onClose();
            }}
          >
            Mark as lost
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
