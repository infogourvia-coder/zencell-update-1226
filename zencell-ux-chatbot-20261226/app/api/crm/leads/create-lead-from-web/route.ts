import { prismadb } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { z } from "zod";
import { rateLimitOrThrow } from "@/lib/rate-limit";

const bodySchema = z.object({
  firstName: z.string().trim().max(120).optional().nullable(),
  lastName: z.string().trim().min(1).max(120),
  account: z.string().trim().max(200).optional().nullable(),
  job: z.string().trim().max(200).optional().nullable(),
  email: z.string().trim().email().max(320).optional().nullable(),
  phone: z.string().trim().max(60).optional().nullable(),
  lead_source: z.string().trim().max(200).optional().nullable(),
});

function tokensMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const rl = rateLimitOrThrow(req, "remote:create-lead", { windowMs: 10 * 60 * 1000, max: 30 });
  if (!rl.ok) {
    return NextResponse.json(
      { message: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))) } }
    );
  }

  if (req.headers.get("content-type")?.toLowerCase().includes("application/json") !== true) {
    return NextResponse.json({ message: "Invalid content-type" }, { status: 400 });
  }

  const token = req.headers.get("authorization") ?? req.headers.get("x-zencell-api-token");
  if (!token) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const expectedToken = process.env.ZENCELL_API_TOKEN;
  if (!expectedToken) {
    return NextResponse.json({ message: "Server configuration error" }, { status: 500 });
  }

  if (!tokensMatch(token.trim(), expectedToken.trim())) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ message: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ message: "Invalid request" }, { status: 400 });
  }

  const { firstName, lastName, account, job, email, phone } = parsed.data;

  try {
    await prismadb.crm_Leads.create({
      data: {
        v: 1,
        firstName: firstName ?? null,
        lastName,
        company: account ?? null,
        jobTitle: job ?? null,
        email: email ?? null,
        phone: phone ?? null,
      },
    });

    return NextResponse.json({ message: "New lead created successfully" });
  } catch (error) {
    console.log(error);
    return NextResponse.json({ message: "Request failed" }, { status: 500 });
  }
}
