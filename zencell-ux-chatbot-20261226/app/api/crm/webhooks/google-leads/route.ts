import { NextResponse } from "next/server";
import { z } from "zod";
import { prismadb } from "@/lib/prisma";
import { rateLimitOrThrow } from "@/lib/rate-limit";
import { extractGoogleLeadFields, verifySecretKey } from "@/lib/ad-webhooks";
import { makeTrackingToken } from "@/lib/enquiries";
import {
  ensureDefaultStages,
  generateUniqueRefId,
  getDefaultStageName,
  resolveAssignment,
} from "@/lib/enquiries/server";

export const runtime = "nodejs";

const googleLeadSchema = z.object({
  lead_id: z.string().trim().min(1).max(200),
  google_key: z.string().trim().min(1).max(500).optional(),
  campaign_id: z.union([z.string(), z.number()]).optional().nullable(),
  adgroup_id: z.union([z.string(), z.number()]).optional().nullable(),
  creative_id: z.union([z.string(), z.number()]).optional().nullable(),
  gcl_id: z.string().max(250).optional().nullable(),
  user_column_data: z
    .array(
      z.object({
        column_id: z.string().optional(),
        column_name: z.string().optional(),
        string_value: z.string().optional(),
      })
    )
    .optional(),
});

/**
 * Google Ads Lead Form Extension Webhook (POST).
 * Validates google_key (body or header) and deduplicates by lead_id.
 */
export async function POST(req: Request) {
  const rl = rateLimitOrThrow(req, "crm:webhook-google-leads", {
    windowMs: 10 * 60 * 1000,
    max: 120,
  });
  if (!rl.ok) {
    return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 });
  }

  const expectedKey = process.env.GOOGLE_LEAD_WEBHOOK_KEY;
  if (!expectedKey) {
    return NextResponse.json(
      { ok: false, error: "GOOGLE_LEAD_WEBHOOK_KEY is not configured" },
      { status: 500 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = googleLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "Invalid payload" }, { status: 400 });
  }

  const d = parsed.data;
  const providedKey = d.google_key || req.headers.get("x-google-lead-key");
  if (!verifySecretKey(providedKey, expectedKey)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const externalId = `google:${d.lead_id}`;

  try {
    const existing = await (prismadb as any).crm_Enquiries.findUnique({
      where: { external_lead_id: externalId },
      select: { id: true, ref_id: true },
    });
    if (existing) {
      return NextResponse.json({
        ok: true,
        duplicate: true,
        id: existing.id,
        refId: existing.ref_id,
      });
    }

    const fields = extractGoogleLeadFields(d.user_column_data);
    await ensureDefaultStages("PCD_FRANCHISE");
    const [refId, stage, assignedTo] = await Promise.all([
      generateUniqueRefId(),
      getDefaultStageName("PCD_FRANCHISE"),
      resolveAssignment({ type: "PCD_FRANCHISE", state: fields.state }),
    ]);

    const enquiry = await (prismadb as any).crm_Enquiries.create({
      data: {
        v: 0,
        ref_id: refId,
        tracking_token: makeTrackingToken(),
        external_lead_id: externalId,
        type: "PCD_FRANCHISE",
        source: "GOOGLE_ADS",
        stage,
        status: "NEW",
        customer_visible_status: "RECEIVED",
        name: fields.name,
        email: fields.email?.toLowerCase() ?? null,
        mobile: fields.mobile,
        company: fields.company,
        state: fields.state,
        utm_source: "google",
        utm_medium: "cpc",
        utm_campaign: d.campaign_id ? String(d.campaign_id) : null,
        utm_content: d.creative_id ? String(d.creative_id) : null,
        gclid: d.gcl_id ?? null,
        assigned_to: assignedTo,
      },
      select: { id: true, ref_id: true },
    });

    return NextResponse.json(
      { ok: true, duplicate: false, id: enquiry.id, refId: enquiry.ref_id },
      { status: 201 }
    );
  } catch (err) {
    console.error("[GOOGLE_LEADS_WEBHOOK]", err);
    return NextResponse.json({ ok: false, error: "Failed to process Google lead webhook" }, { status: 500 });
  }
}
