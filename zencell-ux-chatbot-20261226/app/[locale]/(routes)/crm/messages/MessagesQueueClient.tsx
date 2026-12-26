"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, ExternalLink, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  markWhatsAppQueueOpened,
  markWhatsAppQueueSent,
  retryWhatsAppQueueItem,
} from "@/actions/crm/whatsapp-queue";
import { WA_EVENT_LABELS, type WaEvent } from "@/lib/whatsapp";

function statusBadge(status: string) {
  switch (status) {
    case "DELIVERED":
      return { label: "Delivered (Provider)", cls: "bg-emerald-700 text-white" };
    case "SENT":
      return { label: "Sent (Cloud API)", cls: "bg-emerald-600 text-white" };
    case "MARKED_SENT":
      return { label: "Marked sent (manual)", cls: "bg-teal-600 text-white" };
    case "OPENED":
      return { label: "Opened in WhatsApp", cls: "bg-blue-600 text-white" };
    case "FAILED":
      return { label: "Failed — Retry", cls: "bg-red-600 text-white" };
    case "CANCELLED":
      return { label: "Cancelled", cls: "bg-slate-400 text-white" };
    default:
      return { label: "Queued (Ready)", cls: "" };
  }
}

export function MessagesQueueClient({ rows }: { rows: any[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState<string | null>(null);

  const openWa = async (row: any) => {
    window.open(row.wa_url, "_blank", "noopener,noreferrer");
    setBusyId(row.id);
    try {
      await markWhatsAppQueueOpened(row.id);
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const markSent = async (row: any) => {
    setBusyId(row.id);
    try {
      const res = await markWhatsAppQueueSent(row.id);
      if (res?.error) {
        toast.error(res.error);
        return;
      }
      toast.success("Marked as sent (manual confirmation — make sure you pressed Send in WhatsApp)");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  const retryItem = async (row: any) => {
    setBusyId(row.id);
    try {
      const res = await retryWhatsAppQueueItem(row.id);
      if ((res as any)?.error) {
        toast.error((res as any).error);
        return;
      }
      toast.success("Message re-queued for retry (no duplicate task created).");
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  if (rows.length === 0) {
    return (
      <Card>
        <CardContent className="p-8 text-center text-sm text-muted-foreground">
          No WhatsApp messages queued yet. Messages are added automatically when manufacturing tasks are assigned or approved.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const badge = statusBadge(r.status);
        const isDone = r.status === "MARKED_SENT" || r.status === "SENT" || r.status === "DELIVERED";
        const busy = busyId === r.id;
        return (
          <Card key={r.id} className={r.status === "FAILED" ? "border-red-300" : ""}>
            <CardContent className="p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{r.recipient_name}</span>
                    <span className="font-mono text-xs text-muted-foreground">
                      {r.recipient_phone}
                    </span>
                    <Badge variant="outline">
                      {WA_EVENT_LABELS[r.event as WaEvent] ?? r.event}
                    </Badge>
                    <Badge variant="secondary">{(r.locale || "EN").toUpperCase()}</Badge>
                    {r.task_code ? (
                      <Badge variant="outline" className="font-mono text-[10px]">
                        {r.task_code}
                      </Badge>
                    ) : null}
                    {r.delivery_mode === "CLOUD_API" ? (
                      <Badge variant="outline" className="text-[10px]">Cloud API</Badge>
                    ) : (
                      <Badge variant="outline" className="text-[10px]">Click-to-Send</Badge>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Queued: {new Date(r.queued_at).toLocaleString("en-IN")}
                    {r.opened_at ? ` · Opened: ${new Date(r.opened_at).toLocaleString("en-IN")}` : ""}
                    {r.marked_sent_at ? ` · Marked sent: ${new Date(r.marked_sent_at).toLocaleString("en-IN")}` : ""}
                    {r.delivered_at ? ` · Delivered: ${new Date(r.delivered_at).toLocaleString("en-IN")}` : ""}
                    {r.attempts > 0 ? ` · Attempts: ${r.attempts}` : ""}
                  </p>
                  {r.last_error ? (
                    <p className="mt-1 text-xs font-medium text-red-700">Error: {r.last_error}</p>
                  ) : null}
                </div>
                <Badge className={badge.cls}>{badge.label}</Badge>
              </div>

              <p className="rounded-md border bg-muted/30 p-3 text-sm whitespace-pre-wrap font-sans leading-relaxed">
                {r.message_text}
              </p>

              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  className="min-h-[42px] bg-emerald-600 text-white hover:bg-emerald-700"
                  disabled={busy}
                  onClick={() => openWa(r)}
                >
                  <ExternalLink className="mr-2 h-4 w-4" />
                  Open WhatsApp
                </Button>
                {!isDone ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-[42px]"
                    disabled={busy}
                    onClick={() => markSent(r)}
                  >
                    <Check className="mr-2 h-4 w-4" />
                    Mark as sent
                  </Button>
                ) : null}
                {r.status === "FAILED" ? (
                  <Button
                    type="button"
                    variant="secondary"
                    className="min-h-[42px]"
                    disabled={busy}
                    onClick={() => retryItem(r)}
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    Retry Message
                  </Button>
                ) : null}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
