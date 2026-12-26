"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

type Settings = {
  gtmId?: string | null;
  ga4Id?: string | null;
  googleAdsId?: string | null;
  metaPixelId?: string | null;
};

const CONSENT_KEY = "zc_consent";
const emptySubscribe = () => () => {};

declare global {
  interface Window {
    dataLayer?: Record<string, unknown>[];
    gtag?: (...args: any[]) => void;
    fbq?: (...args: any[]) => void;
    _zcTrackingLoaded?: boolean;
  }
}

function hasAnyId(s: Settings) {
  return !!(s.gtmId || s.ga4Id || s.googleAdsId || s.metaPixelId);
}

function injectScript(id: string, src?: string, inner?: string) {
  if (document.getElementById(id)) return;
  const el = document.createElement("script");
  el.id = id;
  el.async = true;
  if (src) el.src = src;
  if (inner) el.innerHTML = inner;
  document.head.appendChild(el);
}

function injectNoScriptGtm(gtmId: string) {
  if (document.getElementById("zc-gtm-noscript")) return;
  const ns = document.createElement("noscript");
  ns.id = "zc-gtm-noscript";
  ns.innerHTML = `<iframe src="https://www.googletagmanager.com/ns.html?id=${encodeURIComponent(gtmId)}" height="0" width="0" style="display:none;visibility:hidden"></iframe>`;
  document.body.appendChild(ns);
}

function loadTracking(s: Settings) {
  if (typeof window === "undefined" || window._zcTrackingLoaded) return;
  window._zcTrackingLoaded = true;
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push({ event: "consent_update", consent: "granted" });

  if (s.gtmId) {
    window.dataLayer.push({ "gtm.start": new Date().getTime(), event: "gtm.js" });
    injectScript("zc-gtm", `https://www.googletagmanager.com/gtm.js?id=${encodeURIComponent(s.gtmId)}`);
    injectNoScriptGtm(s.gtmId);
  }

  const gtagId = s.ga4Id || s.googleAdsId;
  if (gtagId) {
    injectScript("zc-gtag", `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(gtagId)}`);
    const ga4 = s.ga4Id ? `gtag('config','${s.ga4Id.replace(/'/g, "")}',{anonymize_ip:true});` : "";
    const ads = s.googleAdsId ? `gtag('config','${s.googleAdsId.replace(/'/g, "")}');` : "";
    injectScript("zc-gtag-init", undefined, `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=window.gtag||gtag;gtag('js', new Date());${ga4}${ads}`);
  }

  if (s.metaPixelId) {
    const id = s.metaPixelId.replace(/'/g, "");
    injectScript("zc-meta-pixel", undefined, `!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${id}');fbq('track','PageView');`);
  }
}

function readStoredConsent(): "granted" | "denied" | null {
  if (typeof window === "undefined") return null;
  const stored = localStorage.getItem(CONSENT_KEY);
  return stored === "granted" || stored === "denied" ? stored : null;
}

export function SiteTracking({ settings }: { settings: Settings }) {
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);
  const [choice, setChoice] = useState<"granted" | "denied" | null>(null);
  const consent = mounted ? (choice ?? readStoredConsent()) : null;

  useEffect(() => {
    if (consent === "granted") loadTracking(settings);
  }, [consent, settings]);

  if (!mounted || !hasAnyId(settings)) return null;
  if (consent !== null) return null;

  const accept = () => {
    localStorage.setItem(CONSENT_KEY, "granted");
    setChoice("granted");
  };
  const reject = () => {
    localStorage.setItem(CONSENT_KEY, "denied");
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: "consent_update", consent: "denied" });
    setChoice("denied");
  };

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 border-t border-slate-200 bg-white/96 p-4 shadow-[0_-8px_24px_rgba(11,34,64,0.08)] backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="max-w-3xl">
          <p className="text-sm font-medium text-[#0b2240]">Cookie preferences</p>
          <p className="mt-1 text-sm leading-6 text-slate-600">
            We use cookies for analytics and to measure enquiry performance. You can accept or reject non-essential tracking. See our{" "}
            <Link href="/privacy-policy" className="underline decoration-slate-300 underline-offset-4 hover:text-[#0b2240]">Privacy Policy</Link>.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button variant="outline" size="sm" className="border-slate-300 text-slate-700 hover:bg-slate-50" onClick={reject}>Reject</Button>
          <Button size="sm" className="bg-[#0b2240] text-white hover:bg-[#16365a]" onClick={accept}>Accept</Button>
        </div>
      </div>
    </div>
  );
}
