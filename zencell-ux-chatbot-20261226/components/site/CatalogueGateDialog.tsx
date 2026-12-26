"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { buildEnquiryAttributionPayload, captureAttribution } from "@/lib/attribution";
import { trackEvent } from "@/lib/track-event";

declare global {
  interface Window {
    turnstile?: {
      render: (el: HTMLElement, opts: Record<string, unknown>) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
  }
}

const TURNSTILE_SCRIPT_ID = "zc-turnstile-script";

function ensureTurnstileScript() {
  if (typeof window === "undefined") return;
  if (document.getElementById(TURNSTILE_SCRIPT_ID) || window.turnstile) return;
  const s = document.createElement("script");
  s.id = TURNSTILE_SCRIPT_ID;
  s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
  s.async = true;
  s.defer = true;
  document.head.appendChild(s);
}

export function CatalogueGateDialog({
  catalogueUrl,
  turnstileSiteKey,
  location,
  triggerClassName,
  triggerLabel = "Download Catalogue",
}: {
  catalogueUrl?: string | null;
  turnstileSiteKey?: string | null;
  location: string;
  triggerClassName?: string;
  triggerLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const turnstileRef = useRef<HTMLDivElement | null>(null);
  const turnstileWidgetId = useRef<string | null>(null);

  useEffect(() => {
    captureAttribution();
  }, []);

  useEffect(() => {
    if (!open || !turnstileSiteKey || !turnstileRef.current) return;
    ensureTurnstileScript();
    let cancelled = false;
    const mount = () => {
      if (cancelled || !turnstileRef.current || !window.turnstile || turnstileWidgetId.current) return;
      turnstileWidgetId.current = window.turnstile.render(turnstileRef.current, {
        sitekey: turnstileSiteKey,
        callback: (token: string) => setTurnstileToken(token),
        "expired-callback": () => setTurnstileToken(null),
        "error-callback": () => setTurnstileToken(null),
      });
    };
    const t = window.setInterval(() => {
      if (window.turnstile) {
        mount();
        window.clearInterval(t);
      }
    }, 100);
    mount();
    return () => {
      cancelled = true;
      window.clearInterval(t);
      if (turnstileWidgetId.current && window.turnstile) {
        try {
          window.turnstile.remove(turnstileWidgetId.current);
        } catch {
          /* noop */
        }
        turnstileWidgetId.current = null;
      }
    };
  }, [open, turnstileSiteKey]);

  if (!catalogueUrl) return null;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !mobile.trim()) {
      toast.error("Name and mobile are required");
      return;
    }
    if (turnstileSiteKey && !turnstileToken) {
      toast.error("Please complete verification");
      return;
    }
    setLoading(true);
    try {
      const attr = buildEnquiryAttributionPayload("WEBSITE");
      const payload: Record<string, unknown> = {
        type: "PCD_FRANCHISE",
        locale: "en",
        source: "WEBSITE",
        ...attr,
        name: name.trim(),
        mobile: mobile.trim(),
        email: email.trim() || undefined,
        message: "Catalogue download request",
        website_url: "",
      };
      if (turnstileToken) payload.turnstile_token = turnstileToken;

      const res = await fetch("/api/public/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error(data?.error || "Submission failed");

      trackEvent("catalogue_download", { location, ref_id: data.refId });
      window.open(catalogueUrl, "_blank", "noopener,noreferrer");
      toast.success("Catalogue opened");
      setOpen(false);
      setName("");
      setMobile("");
      setEmail("");
      setTurnstileToken(null);
    } catch (err: any) {
      if (turnstileSiteKey && window.turnstile && turnstileWidgetId.current) {
        try {
          window.turnstile.reset(turnstileWidgetId.current);
        } catch {
          /* noop */
        }
      }
      setTurnstileToken(null);
      toast.error(err.message || "Failed to submit");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button type="button" className={triggerClassName}>
          <span className="inline-flex items-center gap-2">
            <Download className="h-4 w-4" />
            {triggerLabel}
          </span>
        </button>
      </DialogTrigger>
      <DialogContent className="border-slate-200 bg-white sm:max-w-md sm:rounded-xl">
        <DialogHeader className="text-left">
          <p className="eyebrow">Product catalogue</p>
          <DialogTitle className="font-display text-2xl font-semibold tracking-tight text-[#0b2240]">Request catalogue access</DialogTitle>
          <DialogDescription className="text-sm leading-6 text-slate-600">
            Share your details so our team can follow up with the right product information.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4 pt-2">
          <div>
            <Label htmlFor={`cat-name-${location}`} className="text-sm font-medium text-slate-700">Full name <span className="text-orange-600">*</span></Label>
            <Input id={`cat-name-${location}`} required value={name} onChange={(e) => setName(e.target.value)} placeholder="Your full name" className="mt-1.5 h-11 border-slate-300 bg-white" />
          </div>
          <div>
            <Label htmlFor={`cat-mobile-${location}`} className="text-sm font-medium text-slate-700">Mobile number <span className="text-orange-600">*</span></Label>
            <Input id={`cat-mobile-${location}`} required value={mobile} onChange={(e) => setMobile(e.target.value)} placeholder="+91..." className="mt-1.5 h-11 border-slate-300 bg-white" />
          </div>
          <div>
            <Label htmlFor={`cat-email-${location}`} className="text-sm font-medium text-slate-700">Email <span className="font-normal text-slate-400">(optional)</span></Label>
            <Input id={`cat-email-${location}`} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" className="mt-1.5 h-11 border-slate-300 bg-white" />
          </div>
          {turnstileSiteKey ? <div ref={turnstileRef} className="min-h-[65px]" /> : null}
          <Button type="submit" disabled={loading} className="h-11 w-full bg-orange-500 text-white hover:bg-orange-600">
            {loading ? "Submitting..." : "Submit & open catalogue"}
          </Button>
          <p className="text-xs leading-5 text-slate-500">By submitting, you agree to be contacted by ZenCell Healthcare regarding this request.</p>
        </form>
      </DialogContent>
    </Dialog>
  );
}
