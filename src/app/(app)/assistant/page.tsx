"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bot, Database, Loader2, RotateCcw, Send, Sparkles } from "lucide-react";
import { useApp } from "@/lib/store";
import { SUGGESTED_QUESTIONS } from "@/lib/ai/suggestions";
import { askAssistant } from "@/lib/ai/actions";
import { aiErrorMessage } from "@/lib/ai/client";
import { Button, Card, CardContent, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { AIBadge, PageHeader } from "@/components/shared";
import { cn } from "@/lib/utils";

type Answer = { links: { href: string; label: string; meta?: string }[]; basis: string; followUps: string[]; model: string };
type Msg = { id: number; role: "user" | "assistant"; text: string; answer?: Answer; error?: boolean };

export default function AssistantPage() {
  const userName = useApp((s) => s.employees.find((e) => e.id === s.session.userId)?.name.split(" ")[0]);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, thinking]);

  const ask = async (text: string) => {
    const t = text.trim();
    if (!t || thinking) return;
    const history = msgs.filter((m) => !m.error).map((m) => ({ role: m.role, text: m.text }));
    setMsgs((m) => [...m, { id: Date.now(), role: "user", text: t }]);
    setInput("");
    setThinking(true);
    try {
      const r = await askAssistant(t, history);
      setMsgs((m) => [...m, { id: Date.now() + 1, role: "assistant", text: r.answer, answer: { links: r.links, basis: r.basis, followUps: r.followUps.slice(0, 3), model: r.model } }]);
    } catch (e) {
      setMsgs((m) => [...m, { id: Date.now() + 1, role: "assistant", text: aiErrorMessage(e), error: true }]);
    } finally {
      setThinking(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="AI Business Assistant"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            Ask questions about the business in plain English. OpenAI answers from the live records you are allowed to see. <AIBadge />
          </span>
        }
        actions={
          msgs.length > 0 && (
            <Button variant="outline" size="sm" onClick={() => setMsgs([])}>
              <RotateCcw /> New conversation
            </Button>
          )
        }
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card className="flex h-[calc(100vh-220px)] min-h-[520px] flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto p-5 scrollbar-thin" data-testid="assistant-thread">
            {!msgs.length && (
              <div className="mx-auto max-w-xl py-10 text-center">
                <span className="mx-auto flex size-11 items-center justify-center rounded-lg bg-brand text-white">
                  <Bot className="size-5" />
                </span>
                <h2 className="mt-3 text-lg font-semibold">Good day{userName ? `, ${userName}` : ""}. What would you like to know?</h2>
                <p className="mt-1 text-sm text-muted">I can summarise enquiries, follow-ups, quotations, projects, workload and revenue, and link you straight to the records.</p>
                <div className="mt-5 grid gap-2 sm:grid-cols-2">
                  {SUGGESTED_QUESTIONS.slice(0, 6).map((q) => (
                    <button key={q} type="button" onClick={() => ask(q)} className="rounded-md border border-border bg-white px-3 py-2 text-left text-sm text-slate-700 hover:border-slate-300 hover:bg-slate-50" data-testid="suggested-question">
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {msgs.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="flex justify-end">
                  <p className="max-w-[80%] rounded-lg bg-brand px-3.5 py-2 text-sm text-white">{m.text}</p>
                </div>
              ) : (
                <div key={m.id} className="flex gap-3" data-testid="assistant-answer">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-slate-100 text-brand">
                    <Sparkles className="size-3.5" />
                  </span>
                  <div className="min-w-0 max-w-[85%] space-y-2">
                    <p className={cn("whitespace-pre-line text-sm leading-relaxed", m.error ? "rounded-md border border-red-200 bg-red-50 px-3 py-2 text-red-800" : "text-slate-800")} data-testid={m.error ? "assistant-error" : undefined}>
                      {m.text}
                    </p>
                    {m.answer && m.answer.links.length > 0 && (
                      <div className="overflow-hidden rounded-md border border-border">
                        {m.answer.links.map((l, i) => (
                          <Link key={i} href={l.href} className="flex items-center gap-2 border-b border-border bg-white px-3 py-2 text-sm last:border-0 hover:bg-slate-50">
                            <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{l.label}</span>
                            {l.meta && <span className="shrink-0 truncate text-[11px] text-muted">{l.meta}</span>}
                            <ArrowRight className="size-3.5 shrink-0 text-slate-400" />
                          </Link>
                        ))}
                      </div>
                    )}
                    {m.answer && (
                      <p className="flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
                        <Database className="size-3" /> Based on {m.answer.basis} <AIBadge model={m.answer.model} />
                      </p>
                    )}
                    {m.answer && m.answer.followUps.length > 0 && m.id === msgs[msgs.length - 1]?.id && (
                      <div className="flex flex-wrap gap-1.5">
                        {m.answer.followUps.map((f) => (
                          <button key={f} type="button" onClick={() => ask(f)} className="rounded-full border border-border bg-white px-2.5 py-1 text-xs text-slate-700 hover:bg-slate-50">
                            {f}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ),
            )}
            {thinking && (
              <div className="flex items-center gap-2 text-sm text-muted">
                <Loader2 className="size-4 animate-spin" /> Analysing the records with OpenAI…
              </div>
            )}
            <div ref={endRef} />
          </div>
          <form
            className="flex gap-2 border-t border-border p-3"
            onSubmit={(e) => {
              e.preventDefault();
              ask(input);
            }}
          >
            <Input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about enquiries, projects, quotations, workload…" data-testid="assistant-input" />
            <Button type="submit" variant="accent" disabled={!input.trim() || thinking} data-testid="assistant-send">
              <Send /> Ask
            </Button>
          </form>
        </Card>
        <Card className={cn("h-fit")}>
          <CardHeader>
            <CardTitle>Suggested questions</CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5">
            {SUGGESTED_QUESTIONS.map((q) => (
              <button key={q} type="button" onClick={() => ask(q)} className="block w-full rounded-md px-2 py-1.5 text-left text-sm text-slate-700 hover:bg-slate-50">
                {q}
              </button>
            ))}
            <p className="border-t border-border pt-3 text-[11px] leading-relaxed text-muted">
              Answers are generated by OpenAI on the server from a summary of the current records. Financial figures are only shared with roles that have finance access. The assistant cannot change records.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
