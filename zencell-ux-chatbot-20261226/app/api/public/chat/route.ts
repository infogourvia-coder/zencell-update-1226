import { NextResponse } from "next/server";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { PUBLIC_PRODUCT_LIST_SELECT } from "@/lib/catalogue";
import { getPublicConfirmedCompanyDetails } from "@/lib/trust-settings";
import { rateLimitOrThrow } from "@/lib/rate-limit";
import {
  buildGeminiSystemPrompt,
  buildMedicalRefusal,
  detectMedicalAdviceQuestion,
  maskPersonalInfo,
  selectRelevantProducts,
  type GroundedProduct,
} from "@/lib/chat-ai";

export const runtime = "nodejs";

const requestSchema = z.object({
  message: z.string().trim().min(1).max(500),
});

export async function POST(req: Request) {
  // Per-visitor rate limit to protect the free Gemini quota
  const rl = rateLimitOrThrow(req, "public:ai-chat", {
    windowMs: 10 * 60 * 1000,
    max: 12,
  });
  if (!rl.ok) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        reason: "rate_limited",
        error: "Too many questions right now. Please talk to our team or message us on WhatsApp.",
      },
      {
        status: 429,
        headers: {
          "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Please enter a short question (1–500 characters)." },
      { status: 400 }
    );
  }

  // Mask phone numbers & emails before processing or sending anywhere
  const sanitizedQuestion = maskPersonalInfo(parsed.data.message);

  // Refuse medical / dosage / cure advice deterministically before touching Gemini
  if (detectMedicalAdviceQuestion(sanitizedQuestion)) {
    return NextResponse.json({
      ok: true,
      reply: buildMedicalRefusal(sanitizedQuestion),
      source: "safety_guard",
    });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  const model = (process.env.GEMINI_MODEL || "").trim();
  if (!apiKey || !model) {
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        reason: "unconfigured",
        error: "The AI assistant is currently unavailable. Please talk to our team or use WhatsApp.",
      },
      { status: 503 }
    );
  }

  // Ground strictly in published products, published certificates, and published pages
  let allProducts: GroundedProduct[] = [];
  let pageTitles: string[] = [];
  let settings: any = null;
  try {
    const [prodRows, siteSettings, pageRows] = await Promise.all([
      prismadb.crm_Products.findMany({
        where: { deletedAt: null, status: "ACTIVE", show_on_website: true, slug: { not: null } },
        select: PUBLIC_PRODUCT_LIST_SELECT,
        take: 300,
      }),
      prismadb.web_SiteSettings.findUnique({ where: { key: "main" } }),
      prismadb.web_Pages.findMany({
        where: { status: "PUBLISHED" },
        select: { title_en: true },
        take: 25,
      }),
    ]);
    allProducts = prodRows;
    settings = siteSettings;
    pageTitles = pageRows.map((p) => p.title_en).filter((t): t is string => Boolean(t));
  } catch (err) {
    console.warn("[PUBLIC_CHAT_DB_UNAVAILABLE]", err instanceof Error ? err.message : err);
  }

  const confirmed = getPublicConfirmedCompanyDetails(settings);
  const relevantProducts = selectRelevantProducts(allProducts, sanitizedQuestion, 18);

  const systemPrompt = buildGeminiSystemPrompt({
    brandName: confirmed.brandName,
    products: relevantProducts,
    certificates: confirmed.certificates,
    pageTitles,
    confirmedAddress: confirmed.address,
    confirmedLicences: confirmed.drugLicenseNo,
  });

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const geminiRes = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal: AbortSignal.timeout(12000),
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: "user", parts: [{ text: sanitizedQuestion }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 280,
        },
      }),
    });

    if (!geminiRes.ok) {
      return NextResponse.json(
        {
          ok: false,
          fallback: true,
          reason: geminiRes.status === 429 ? "quota_exceeded" : "provider_error",
          error:
            "The AI assistant is busy right now. Please talk to our team or message us on WhatsApp.",
        },
        { status: 502 }
      );
    }

    const data = await geminiRes.json();
    const reply =
      data?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part?.text || "")
        .join("")
        .trim() || "";

    if (!reply) {
      return NextResponse.json(
        {
          ok: false,
          fallback: true,
          reason: "empty_reply",
          error: "I am unsure about that. Please talk to our team or message us on WhatsApp.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      ok: true,
      reply,
      source: "ai",
    });
  } catch (err) {
    console.error("[PUBLIC_CHAT_GEMINI_ERROR]", err instanceof Error ? err.message : err);
    return NextResponse.json(
      {
        ok: false,
        fallback: true,
        reason: "network_error",
        error: "Could not reach the AI assistant right now. Please use live chat or WhatsApp.",
      },
      { status: 502 }
    );
  }
}
