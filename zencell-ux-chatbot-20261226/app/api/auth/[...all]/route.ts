import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";
import { rateLimitOrThrow } from "@/lib/rate-limit";

const handlers = toNextJsHandler(auth);

const RATE_LIMITED_AUTH_PATHS = [
  "/api/auth/sign-in",
  "/api/auth/email-otp",
  "/api/auth/forget-password",
  "/api/auth/reset-password",
];

export const GET = handlers.GET;

export async function POST(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  if (RATE_LIMITED_AUTH_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const rl = rateLimitOrThrow(req, `auth:${pathname}`, {
      windowMs: 15 * 60 * 1000, // 15 minutes
      max: 15,
    });
    if (!rl.ok) {
      return NextResponse.json(
        { error: "Too many login attempts. Please wait and try again." },
        {
          status: 429,
          headers: {
            "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))),
          },
        }
      );
    }
  }
  return handlers.POST(req);
}
