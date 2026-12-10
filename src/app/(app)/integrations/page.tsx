"use client";
import { useState } from "react";
import { CalendarDays, Calculator, Check, FileStack, Globe, Info, Loader2, Mail, MessageCircle, PhoneCall, PlugZap } from "lucide-react";
import { toast } from "sonner";
import type { Integration } from "@/lib/types";
import { useApp } from "@/lib/store";
import { usePermissions } from "@/lib/hooks";
import { Button, Card, CardContent, Field, Input, Switch } from "@/components/ui/primitives";
import { Dialog, DialogBody, DialogContent, DialogFooter, DialogHeader, Segmented } from "@/components/ui/overlays";
import { Badge, PageHeader } from "@/components/shared";
import { AIConnectionCard } from "@/components/ai/connection-card";

const CAT_ICON: Record<Integration["category"], React.ElementType> = {
  "Enquiry capture": Globe,
  Messaging: MessageCircle,
  Email: Mail,
  Calendar: CalendarDays,
  Accounting: Calculator,
  Documents: FileStack,
  Telephony: PhoneCall,
};
const FIELDS: Record<Integration["category"], string[]> = {
  "Enquiry capture": ["Form endpoint URL", "Default source label"],
  Messaging: ["Business phone number", "Display name"],
  Email: ["Shared mailbox", "Folder to sync"],
  Calendar: ["Calendar account", "Default calendar"],
  Accounting: ["Organisation name", "Default income account"],
  Documents: ["Root folder", "Sharing policy"],
  Telephony: ["Inbound number", "Business hours"],
};

export default function IntegrationsPage() {
  const integrations = useApp((s) => s.integrations);
  const { admin } = usePermissions();
  const [cat, setCat] = useState<"all" | Integration["category"]>("all");
  const [open, setOpen] = useState<Integration | null>(null);
  const cats = Array.from(new Set(integrations.map((i) => i.category)));
  const list = integrations.filter((i) => cat === "all" || i.category === cat);

  return (
    <div className="space-y-5">
      <PageHeader title="Integrations" description="Connect the portal to the tools Yankees Projects already uses. OpenAI powers the AI assistants; the other integrations below are simulated in this demonstration." />
      <AIConnectionCard />
      <div className="flex items-start gap-3 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
        <Info className="mt-0.5 size-4 shrink-0" />
        <p>
          Apart from OpenAI, no external accounts are connected. “Simulated” integrations show how the workflow would behave; a production rollout would require credentials, configuration and testing for each provider.
        </p>
      </div>
      <Segmented
        value={cat}
        onChange={setCat}
        options={[{ value: "all" as const, label: "All" }, ...cats.map((c) => ({ value: c, label: c }))]}
      />
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((i) => {
          const Icon = CAT_ICON[i.category];
          return (
            <Card key={i.id} className="flex flex-col" data-testid="integration-card">
              <CardContent className="flex flex-1 flex-col gap-3 pt-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 items-center justify-center rounded-md bg-slate-100 text-slate-600">
                      <Icon className="size-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{i.name}</p>
                      <p className="text-[11px] text-muted">{i.category}</p>
                    </div>
                  </div>
                  <Badge tone={i.status === "Simulated" ? "violet" : i.status === "Planned" ? "sky" : "slate"}>{i.status}</Badge>
                </div>
                <p className="text-xs text-slate-600">{i.description}</p>
                <ul className="space-y-1 text-xs text-slate-600">
                  {i.benefits.map((b) => (
                    <li key={b} className="flex items-center gap-1.5">
                      <Check className="size-3 text-emerald-600" /> {b}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto pt-1">
                  <Button size="sm" variant="outline" className="w-full" onClick={() => setOpen(i)} disabled={!admin}>
                    <PlugZap /> {i.status === "Simulated" ? "Configure simulation" : "Set up (simulated)"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      {open && <ConfigureDialog integration={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function ConfigureDialog({ integration: i, onClose }: { integration: Integration; onClose: () => void }) {
  const updateIntegration = useApp((s) => s.updateIntegration);
  const [config, setConfig] = useState<Record<string, string>>(i.config ?? {});
  const [enabled, setEnabled] = useState(i.status === "Simulated");
  const [testing, setTesting] = useState(false);
  const fields = FIELDS[i.category];

  const test = () => {
    setTesting(true);
    setTimeout(() => {
      setTesting(false);
      toast.success("Simulated connection test passed", { description: "No external service was contacted." });
    }, 900);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader title={`${i.name}`} description="Simulated configuration — values are stored locally in this browser only. Do not enter real credentials." />
        <DialogBody className="space-y-3">
          {fields.map((f) => (
            <Field key={f} label={f}>
              <Input value={config[f] ?? ""} onChange={(e) => setConfig({ ...config, [f]: e.target.value })} placeholder="Example value" />
            </Field>
          ))}
          <label className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm">
            Enable simulated integration in workflows
            <Switch checked={enabled} onCheckedChange={setEnabled} />
          </label>
          <p className="text-xs text-muted">A production connection would use the provider&apos;s secure authorisation flow — never passwords typed into this form.</p>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={test} disabled={testing}>
            {testing ? <Loader2 className="animate-spin" /> : <PlugZap />} Test (simulated)
          </Button>
          <Button
            onClick={() => {
              updateIntegration(i.id, { config, status: enabled ? "Simulated" : i.status === "Simulated" ? "Not connected" : i.status });
              toast.success("Integration settings saved (simulated)");
              onClose();
            }}
          >
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
