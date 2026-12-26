export type TawkConfig = {
  propertyId: string;
  widgetId: string;
  scriptUrl: string;
};

const SAFE_ID_RE = /^[a-zA-Z0-9_-]+$/;
const TAWK_SCRIPT_ID = "zc-tawk-script";

export function getTawkConfig(
  propertyIdRaw: string | undefined = process.env.NEXT_PUBLIC_TAWK_PROPERTY_ID,
  widgetIdRaw: string | undefined = process.env.NEXT_PUBLIC_TAWK_WIDGET_ID
): TawkConfig | null {
  const propertyId = (propertyIdRaw || "").trim();
  const widgetId = (widgetIdRaw || "").trim();
  if (!propertyId || !widgetId) return null;
  if (!SAFE_ID_RE.test(propertyId) || !SAFE_ID_RE.test(widgetId)) return null;
  return {
    propertyId,
    widgetId,
    scriptUrl: `https://embed.tawk.to/${propertyId}/${widgetId}`,
  };
}

/**
 * Dynamically loads Tawk.to ONLY after the visitor clicks "Talk to our team".
 * Keeps the default Tawk bubble hidden so the site retains a single chat button.
 * Resolves false if IDs are missing or the script fails to load / times out.
 */
export function loadAndOpenTawk(
  config: TawkConfig | null = getTawkConfig(),
  timeoutMs = 10000
): Promise<boolean> {
  if (typeof window === "undefined" || !config) return Promise.resolve(false);

  const w = window as any;
  w.Tawk_API = w.Tawk_API || {};
  w.Tawk_LoadStart = new Date();

  const hideBubble = () => {
    try {
      w.Tawk_API?.hideWidget?.();
    } catch {
      /* noop */
    }
  };

  const openWindow = () => {
    hideBubble();
    try {
      w.Tawk_API?.maximize?.();
    } catch {
      /* noop */
    }
  };

  // Already loaded earlier in this session — open directly
  if (typeof w.Tawk_API?.maximize === "function" && document.getElementById(TAWK_SCRIPT_ID)) {
    openWindow();
    return Promise.resolve(true);
  }

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };

    const timer = window.setTimeout(() => finish(false), timeoutMs);

    const prevOnLoad = w.Tawk_API.onLoad;
    w.Tawk_API.onLoad = () => {
      if (typeof prevOnLoad === "function") prevOnLoad();
      openWindow();
      finish(true);
    };

    // Keep default Tawk bubble hidden whenever the visitor minimizes/closes it
    const prevMinimized = w.Tawk_API.onChatMinimized;
    w.Tawk_API.onChatMinimized = () => {
      if (typeof prevMinimized === "function") prevMinimized();
      hideBubble();
    };
    const prevHidden = w.Tawk_API.onChatHidden;
    w.Tawk_API.onChatHidden = () => {
      if (typeof prevHidden === "function") prevHidden();
      hideBubble();
    };

    const existing = document.getElementById(TAWK_SCRIPT_ID) as HTMLScriptElement | null;
    if (existing) {
      return;
    }

    const script = document.createElement("script");
    script.id = TAWK_SCRIPT_ID;
    script.async = true;
    script.src = config.scriptUrl;
    script.charset = "UTF-8";
    script.setAttribute("crossorigin", "*");
    script.onerror = () => {
      script.remove();
      finish(false);
    };
    document.head.appendChild(script);
  });
}
