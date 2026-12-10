"use client";
import { useState } from "react";
import { CheckCircle2, KeyRound, Loader2, PlugZap, ShieldCheck, Sparkles, XCircle } from "lucide-react";
import { Button, Card, CardContent } from "@/components/ui/primitives";
import { Badge } from "@/components/shared";
import { checkAIConnection, useAIStatus } from "@/lib/ai/client";

/** Live status of the server-side OpenAI connection. The API key is never shown or entered here. */
export function AIConnectionCard() {
  const { loading, configured, status } = useAIStatus();
  const [checking, setChecking] = useState(false);
  const [check, setCheck] = useState<{ ok: boolean; message: string } | null>(null);

  const test = async () => {
    setChecking(true);
    setCheck(await checkAIConnection());
    setChecking(false);
  };

  return (
    <Card data-testid="ai-connection-card">
      <CardContent className="flex flex-col gap-3 pt-4 md:flex-row md:items-start">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-md bg-slate-900 text-white">
          <Sparkles className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <p className="font-semibold text-slate-900">OpenAI — AI assistants</p>
            {loading ? (
              <Badge tone="slate">Checking…</Badge>
            ) : configured ? (
              <Badge tone="green">Configured</Badge>
            ) : (
              <Badge tone="amber">Not configured</Badge>
            )}
          </div>
          <p className="text-sm text-slate-600">
            Powers qualification, reply extraction, allocation, message drafting, quotation drafting, the business assistant, the receptionist and site-visit write-ups. Requests go from this portal&apos;s server to OpenAI; the API key never reaches the browser.
          </p>
          {status && (
            <p className="text-xs text-slate-500">
              Model: <span className="font-medium text-slate-700">{status.model}</span>
              {status.fastModel !== status.model && (
                <>
                  {" "}
                  · Conversational model: <span className="font-medium text-slate-700">{status.fastModel}</span>
                </>
              )}
            </p>
          )}
          {!loading && !configured && (
            <p className="flex items-start gap-1.5 rounded-md bg-amber-50 px-2.5 py-2 text-xs text-amber-900">
              <KeyRound className="mt-0.5 size-3.5 shrink-0" />
              <span>
                Add <code className="font-mono">OPENAI_API_KEY</code> as a server environment variable (Railway: your service → Variables), then redeploy. Optionally set <code className="font-mono">OPENAI_MODEL</code>.
              </span>
            </p>
          )}
          {check && (
            <p className={`flex items-center gap-1.5 text-xs ${check.ok ? "text-emerald-700" : "text-red-700"}`} data-testid="ai-check-result">
              {check.ok ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />} {check.message}
            </p>
          )}
          <p className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="size-3" /> Key stored only in the server environment · requests are rate-limited · staff review every AI output
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={test} disabled={checking || loading} data-testid="ai-test-connection">
          {checking ? <Loader2 className="animate-spin" /> : <PlugZap />} Test connection
        </Button>
      </CardContent>
    </Card>
  );
}
