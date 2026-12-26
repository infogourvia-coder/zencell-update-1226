import { prismadb } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { timingSafeEqual } from "crypto";
import { z } from "zod";
import { rateLimitOrThrow } from "@/lib/rate-limit";

const bodySchema = z.object({
  name: z.string().trim().min(1).max(120),
  surname: z.string().trim().min(1).max(120),
  email: z.string().trim().email().max(320),
  phone: z.string().trim().min(3).max(60),
  company: z.string().trim().min(1).max(200),
  message: z.string().trim().min(1).max(5000),
  tag: z.string().trim().min(1).max(120),
});

function tokensMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function POST(req: Request) {
  const rl = rateLimitOrThrow(req, "remote:create-contact", { windowMs: 10 * 60 * 1000, max: 30 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))) } }
    );
  }

  const apiKey = req.headers.get("authorization") ?? req.headers.get("x-zencell-api-token");
  if (!apiKey) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const storedApiKey = process.env.ZENCELL_API_TOKEN;
  if (!storedApiKey) {
    return NextResponse.json({ error: "Server configuration error" }, { status: 500 });
  }
  if (!tokensMatch(apiKey.trim(), storedApiKey.trim())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = bodySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { name, surname, email, phone, company, message, tag } = parsed.data;

  try {
    await prismadb.crm_Contacts.create({
      data: {
        first_name: name,
        last_name: surname,
        email,
        mobile_phone: phone,
        tags: [tag],
        notes: ["Account: " + company, "Message: " + message],
      },
    });
    return NextResponse.json({ message: "Contact created" });
  } catch (error) {
    console.log("Error creating contact:", error);
    return NextResponse.json({ error: "Request failed" }, { status: 500 });
  }
}
