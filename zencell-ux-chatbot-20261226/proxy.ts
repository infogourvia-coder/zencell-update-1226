import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";
import { getSessionCookie } from "better-auth/cookies";
import { NextRequest, NextResponse } from "next/server";

const intlMiddleware = createMiddleware(routing);

// Admin-only API paths — cookie presence checked here, role checked server-side
const ADMIN_ONLY_PATHS = [
  "/api/user/activateAdmin",
  "/api/user/deactivateAdmin",
  "/api/user/activate",
  "/api/user/deactivate",
  "/api/user/inviteuser",
  "/api/admin",
];

// CRM/app route prefixes (matched after optional locale segment)
const PROTECTED_PREFIXES = [
  "/dashboard",
  "/crm",
  "/admin",
  "/campaigns",
  "/reports",
  "/projects",
  "/documents",
  "/databox",
  "/employees",
  "/profile",
  "/emails",
];

const AUTH_PAGE_PATHS = ["/sign-in", "/login", "/register", "/pending", "/inactive"];

// API routes with their own machine/token/webhook auth. They must bypass session-cookie gating.
const PUBLIC_API_PREFIXES = [
  "/api/inngest",
  "/api/public",
  "/api/auth",
  "/api/campaigns/webhooks/",
  "/api/crm/calendar/webhooks/",
  "/api/crm/webhooks/",
];

const PUBLIC_API_EXACT = new Set([
  "/api/campaigns/unsubscribe",
  "/api/crm/contacts/create-from-remote",
  "/api/crm/leads/create-lead-from-web",
  "/api/crm/po-ingest",
]);

// API routes that require an authenticated session as defense-in-depth.
const PROTECTED_API_PREFIXES = [
  "/api/crm",
  "/api/reports",
  "/api/upload",
  "/api/campaigns",
];

function isPublicApiRoute(pathname: string) {
  if (PUBLIC_API_EXACT.has(pathname)) return true;
  return PUBLIC_API_PREFIXES.some((p) => pathname === p || pathname.startsWith(p));
}

function isProtectedApiRoute(pathname: string) {
  return PROTECTED_API_PREFIXES.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

function stripLocale(pathname: string) {
  const segments = pathname.split("/");
  const maybeLocale = segments[1];
  if (maybeLocale && routing.locales.includes(maybeLocale as any)) {
    const rest = "/" + segments.slice(2).join("/");
    return rest === "/" ? "/" : rest.replace(/\/$/, "") || "/";
  }
  return pathname === "/" ? "/" : pathname.replace(/\/$/, "") || "/";
}

function isProtectedAppRoute(pathname: string) {
  const p = stripLocale(pathname);
  return PROTECTED_PREFIXES.some((prefix) => p === prefix || p.startsWith(prefix + "/"));
}

function isPublicPagePath(pathname: string) {
  const p = stripLocale(pathname);
  if (p === "/") return true;
  if (p.startsWith("/track/") || p === "/track") return true;
  if (AUTH_PAGE_PATHS.some((prefix) => p === prefix || p.startsWith(prefix + "/"))) return true;
  // Any other non-protected page is treated as public website content.
  return !isProtectedAppRoute(pathname);
}

export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const host = (req.headers.get("host") || req.nextUrl.host || "").split(":")[0].toLowerCase();

  // Never redirect PWA manifest, service worker, offline fallback, or app icons.
  if (
    path === "/manifest.webmanifest" ||
    path === "/sw.js" ||
    path === "/offline.html" ||
    path.startsWith("/icons/")
  ) {
    return NextResponse.next();
  }

  // Enforce canonical www host for GET/HEAD requests (mirrors next.config.js redirect).
  if (
    host === "zencellhealthcare.com" &&
    (req.method === "GET" || req.method === "HEAD")
  ) {
    const redirectUrl = new URL(req.nextUrl.pathname + req.nextUrl.search, "https://www.zencellhealthcare.com");
    return NextResponse.redirect(redirectUrl, 308);
  }

  // Permanent 308 redirect from legacy /en prefix to canonical root URL (default locale).
  // Skip when next-intl has already rewritten the request internally to /en (sets X-NEXT-INTL-LOCALE).
  const isInternalIntlRewrite = Boolean(req.headers.get("x-next-intl-locale"));
  if (
    !isInternalIntlRewrite &&
    (path === "/en" || path.startsWith("/en/")) &&
    (req.method === "GET" || req.method === "HEAD")
  ) {
    const cleanPath = path === "/en" ? "/" : path.slice(3);
    const redirectUrl = new URL(cleanPath + req.nextUrl.search, req.nextUrl.origin);
    return NextResponse.redirect(redirectUrl, 308);
  }

  // Public/machine-auth API routes — pass through (they handle their own auth).
  if (isPublicApiRoute(path)) {
    return NextResponse.next();
  }

  const sessionCookie = getSessionCookie(req);

  // Admin-only routes — require session cookie (role checked server-side)
  if (ADMIN_ONLY_PATHS.some((p) => path.startsWith(p))) {
    if (!sessionCookie) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Defense-in-depth: protected API routes require a session cookie.
  if (isProtectedApiRoute(path)) {
    if (!sessionCookie) {
      return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
    }
    return NextResponse.next();
  }

  // Non-API routes — protect CRM/app areas; allow public website pages.
  if (!path.startsWith("/api")) {
    if (!sessionCookie && isProtectedAppRoute(path)) {
      const signInUrl = new URL("/login", req.nextUrl);
      return NextResponse.redirect(signInUrl);
    }
    // Already rewritten internally by next-intl (e.g. / -> /en) — do not re-run intlMiddleware.
    if (isInternalIntlRewrite) {
      return NextResponse.next();
    }
    // Public pages and authenticated requests pass through to next-intl.
    if (isPublicPagePath(path) || sessionCookie) {
      return intlMiddleware(req);
    }
  }

  // Non-API routes — delegate to next-intl
  return intlMiddleware(req);
}

export const config = {
  matcher: [
    // Admin-only API paths
    "/api/user/activateAdmin/:path*",
    "/api/user/deactivateAdmin/:path*",
    "/api/user/activate/:path*",
    "/api/user/deactivate/:path*",
    "/api/user/inviteuser",
    "/api/admin/:path*",
    // better-auth API
    "/api/auth/:path*",
    // Public API (explicit for clarity)
    "/api/public/:path*",
    // Protected API routes (defense-in-depth cookie gate)
    "/api/crm/:path*",
    "/api/reports/:path*",
    "/api/upload/:path*",
    "/api/campaigns/:path*",
    // All non-API routes (existing intl matcher)
    "/((?!api|trpc|_next|_vercel|.*\\..*).*)",
  ],
};
