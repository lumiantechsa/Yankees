"use client";
import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { BellRing, Mail, MailOpen, MessageCircle, MessagesSquare, Phone, Reply, StickyNote } from "lucide-react";
import { toast } from "sonner";
import type { Channel, Communication } from "@/lib/types";
import { useApp } from "@/lib/store";
import { receiveReplyAndExtract } from "@/lib/ai/actions";
import { aiErrorMessage } from "@/lib/ai/client";
import { useNow } from "@/lib/hooks";
import { Button, Card, CardContent, CardHeader, CardTitle, NativeSelect } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/overlays";
import { Avatar, DemoTag, EmptyState, Kpi, PageHeader, SearchInput } from "@/components/shared";
import { Composer, MessageBubble } from "@/components/comms/composer";
import { cn, fmtDate, fmtRelative } from "@/lib/utils";

type Filter = "all" | "unread" | "awaiting" | "followups" | "sent";
const CH_ICON: Record<Channel, React.ElementType> = { Email: Mail, WhatsApp: MessageCircle, Phone: Phone, Internal: StickyNote };

export default function CommunicationsPage() {
  return (
    <Suspense>
      <Communications />
    </Suspense>
  );
}

function Communications() {
  const params = useSearchParams();
  const comms = useApp((s) => s.communications);
  const customers = useApp((s) => s.customers);
  const enquiries = useApp((s) => s.enquiries);
  const markRead = useApp((s) => s.markCommsRead);
  const markUnread = useApp((s) => s.markCommsUnread);
  const simulateGenericReply = useApp((s) => s.simulateGenericReply);
  const [filter, setFilter] = useState<Filter>((params.get("filter") as Filter) ?? "all");
  const [channel, setChannel] = useState("");
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<string | null>(params.get("customer"));
  const [composerKey, setComposerKey] = useState(0);
  const now = useNow().getTime();

  const threads = useMemo(() => {
    const map = new Map<string, Communication[]>();
    for (const m of comms) {
      if (!map.has(m.customerId)) map.set(m.customerId, []);
      map.get(m.customerId)!.push(m);
    }
    return Array.from(map.entries())
      .map(([cid, msgs]) => {
        const sorted = [...msgs].sort((a, b) => b.at.localeCompare(a.at));
        const external = sorted.filter((m) => m.direction !== "internal");
        const last = sorted[0];
        return {
          cid,
          customer: customers.find((c) => c.id === cid),
          msgs: sorted,
          last,
          unread: sorted.filter((m) => m.direction === "in" && !m.read).length,
          awaiting: external[0]?.direction === "out",
          followUpDue: sorted.some((m) => m.followUpAt && new Date(m.followUpAt).getTime() < now && external[0]?.direction === "out"),
          channels: Array.from(new Set(sorted.map((m) => m.channel))),
        };
      })
      .filter((t) => (filter === "unread" ? t.unread > 0 : filter === "awaiting" ? t.awaiting : filter === "followups" ? t.followUpDue : filter === "sent" ? t.msgs.some((m) => m.direction === "out") : true))
      .filter((t) => !channel || t.channels.includes(channel as Channel))
      .filter((t) => !q || `${t.customer?.name} ${t.msgs.map((m) => m.body + " " + (m.subject ?? "")).join(" ")}`.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => b.last.at.localeCompare(a.last.at));
  }, [comms, customers, filter, channel, q, now]);

  const current = threads.find((t) => t.cid === selected) ?? (selected ? undefined : threads[0]);
  const currentId = current?.cid;
  const currentUnread = current?.msgs.filter((m) => m.direction === "in" && !m.read).map((m) => m.id) ?? [];
  const unreadKey = currentUnread.join(",");
  useEffect(() => {
    if (unreadKey) {
      const t = setTimeout(() => markRead(unreadKey.split(",")), 1200);
      return () => clearTimeout(t);
    }
  }, [unreadKey, markRead]);

  const allUnread = comms.filter((m) => m.direction === "in" && !m.read).length;
  const followUps = comms.filter((m) => m.followUpAt && new Date(m.followUpAt).getTime() < now).length;
  const openEnquiry = current ? enquiries.find((e) => e.customerId === current.cid && !e.archived && !["Won", "Lost"].includes(e.stage)) : undefined;
  const responseTimes = enquiries.filter((e) => e.firstResponseAt).map((e) => (new Date(e.firstResponseAt!).getTime() - new Date(e.receivedAt).getTime()) / 36e5);
  const avgResponse = responseTimes.length ? responseTimes.reduce((a, b) => a + b, 0) / responseTimes.length : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Communications"
        description={
          <span className="inline-flex flex-wrap items-center gap-2">
            Email, WhatsApp, call logs and internal notes in one place. <DemoTag>Messages are simulated — nothing is sent</DemoTag>
          </span>
        }
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Kpi label="Unread messages" value={allUnread} icon={MailOpen} tone={allUnread ? "warn" : undefined} />
        <Kpi label="Conversations" value={new Set(comms.map((m) => m.customerId)).size} icon={MessagesSquare} />
        <Kpi label="Follow-ups due" value={followUps} icon={BellRing} tone={followUps ? "bad" : undefined} />
        <Kpi label="Avg. first response" value={`${avgResponse.toFixed(1)} h`} sub="across enquiries" />
      </div>

      <div className="grid gap-4 lg:grid-cols-[380px_minmax(0,1fr)]">
        <Card className="flex max-h-[760px] flex-col">
          <div className="space-y-2 border-b border-border p-3">
            <Segmented
              value={filter}
              onChange={setFilter}
              className="w-full"
              options={[
                { value: "all", label: "All" },
                { value: "unread", label: "Unread" },
                { value: "awaiting", label: "Awaiting" },
                { value: "followups", label: "Follow-ups" },
                { value: "sent", label: "Sent" },
              ]}
            />
            <div className="flex gap-2">
              <SearchInput value={q} onChange={setQ} placeholder="Search messages…" className="flex-1" />
              <NativeSelect value={channel} onChange={(e) => setChannel(e.target.value)} className="h-8 w-32 text-xs" aria-label="Channel">
                <option value="">All channels</option>
                {(["Email", "WhatsApp", "Phone", "Internal"] as Channel[]).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </NativeSelect>
            </div>
          </div>
          <div className="flex-1 divide-y divide-border overflow-y-auto scrollbar-thin">
            {threads.length ? (
              threads.map((t) => {
                const Icon = CH_ICON[t.last.channel];
                return (
                  <button key={t.cid} type="button" onClick={() => (setSelected(t.cid), setComposerKey((k) => k + 1))} className={cn("flex w-full gap-3 px-3 py-3 text-left hover:bg-slate-50", currentId === t.cid && "bg-blue-50/60")} data-testid="thread">
                    <Avatar name={t.customer?.name ?? "?"} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className={cn("truncate text-sm", t.unread ? "font-semibold text-slate-900" : "font-medium text-slate-800")}>{t.customer?.name}</p>
                        <span className="shrink-0 text-[11px] text-muted">{fmtRelative(t.last.at)}</span>
                      </div>
                      <p className="flex items-center gap-1 truncate text-xs text-slate-600">
                        <Icon className="size-3 shrink-0 text-slate-400" />
                        {t.last.direction === "out" && "You: "}
                        {t.last.subject ?? t.last.body.split("\n")[0]}
                      </p>
                      <div className="mt-1 flex items-center gap-1.5">
                        {t.unread > 0 && <span className="rounded-full bg-accent-brand px-1.5 text-[10px] font-semibold text-white">{t.unread} new</span>}
                        {t.followUpDue && <span className="rounded bg-red-50 px-1.5 text-[10px] font-medium text-red-700">Follow-up due</span>}
                        {!t.followUpDue && t.awaiting && <span className="text-[10px] text-muted">Awaiting customer</span>}
                      </div>
                    </div>
                  </button>
                );
              })
            ) : (
              <EmptyState icon={MessagesSquare} title="No conversations" description="Nothing matches these filters." />
            )}
          </div>
        </Card>

        {current ? (
          <div className="space-y-4">
            <Card>
              <CardHeader className="flex-wrap gap-2">
                <div>
                  <CardTitle>
                    <Link href={`/customers/${current.cid}`} className="hover:text-accent-brand">
                      {current.customer?.name}
                    </Link>
                  </CardTitle>
                  <p className="text-xs text-muted">
                    {current.customer?.email} · {current.customer?.phone}
                    {openEnquiry && (
                      <>
                        {" "}
                        ·{" "}
                        <Link href={`/enquiries/${openEnquiry.id}`} className="text-accent-brand hover:underline">
                          {openEnquiry.ref}
                        </Link>
                      </>
                    )}
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="xs"
                    variant="ghost"
                    onClick={() => {
                      const lastIn = current.msgs.find((m) => m.direction === "in");
                      if (!lastIn) return toast.error("No inbound message to mark");
                      markUnread([lastIn.id]);
                      setSelected("__none__");
                      toast("Marked as unread");
                    }}
                  >
                    <Mail /> Mark unread
                  </Button>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={async () => {
                      if (openEnquiry && openEnquiry.status === "Awaiting information") {
                        try {
                          const r = await receiveReplyAndExtract(openEnquiry.id);
                          toast.success("Customer reply received", { description: `OpenAI extracted: ${r.extracted.join("; ")}` });
                        } catch (e) {
                          toast.error("AI extraction failed", { description: aiErrorMessage(e) });
                        }
                      } else {
                        simulateGenericReply(current.cid);
                        toast.success("Customer reply simulated");
                      }
                    }}
                    data-testid="comms-simulate-reply"
                  >
                    <Reply /> Simulate customer reply
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="max-h-[440px] space-y-3 overflow-y-auto scrollbar-thin">
                {[...current.msgs].reverse().map((m) => (
                  <div key={m.id}>
                    <MessageBubble m={m} customerName={current.customer?.name} />
                    {m.followUpAt && m.direction === "out" && (
                      <p className={cn("mt-1 text-right text-[10px]", new Date(m.followUpAt).getTime() < now ? "text-red-600" : "text-muted")}>Follow-up {new Date(m.followUpAt).getTime() < now ? "was due" : "scheduled"} {fmtDate(m.followUpAt)}</p>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle>Reply</CardTitle>
              </CardHeader>
              <CardContent>
                <Composer key={`${current.cid}-${composerKey}`} customerId={current.cid} enquiryId={openEnquiry?.id} projectId={current.last.projectId} initialChannel={current.last.channel === "WhatsApp" ? "WhatsApp" : "Email"} onSent={() => setComposerKey((k) => k + 1)} />
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <EmptyState icon={MessagesSquare} title="Select a conversation" description="Choose a conversation from the list to read and reply." />
          </Card>
        )}
      </div>
    </div>
  );
}
