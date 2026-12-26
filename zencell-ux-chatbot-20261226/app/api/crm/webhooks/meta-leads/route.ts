import { NextResponse } from "next/server";
import { prismadb } from "@/lib/prisma";
import { rateLimitOrThrow } from "@/lib/rate-limit";
import { verifyMetaSignature, verifySecretKey } from "@/lib/ad-webhooks";
import { makeTrackingToken } from "@/lib/enquiries";
import {
  ensureDefaultStages,
  generateUniqueRefId,
  getDefaultStageName,
  resolveAssignment,
} from "@/lib/enquiries/server";

export const runtime = "nodejs";

/**
 * Meta webhook verification handshake (GET).
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.META_VERIFY_TOKEN;

  if (mode === "subscribe" && verifySecretKey(token, expected) && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
}

/**
 * Meta Lead Ads webhook (POST).
 * Validates HMAC-SHA256 X-Hub-Signature-256 and deduplicates by leadgen_id.
 */
export async function POST(req: Request) {
  const rl = rateLimitOrThrow(req, "crm:webhook-meta-leads", {
    windowMs: 10 * 60 * 1000,
    max: 120,
  });
  if (!rl.ok) {
    return NextResponse.json({ ok: false, error: "Too many requests" }, { status: 429 });
  }

  const secret = process.env.META_APP_SECRET;
  if (!secret) {
    return NextResponse.json(
      { ok: false, error: "META_APP_SECRET is not configured" },
      { status: 500 }
    );
  }

  const rawBody = await req.text();
  const signature = req.headers.get("x-hub-signature-256");
  if (!verifyMetaSignature(rawBody, signature, secret)) {
    return NextResponse.json({ ok: false, error: "Invalid signature" }, { status: 401 });
  }

  let payload: any;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  let created = 0;
  let duplicates = 0;

  try {
    await ensureDefaultStages("PCD_FRANCHISE");
    const [stage, assignedTo] = await Promise.all([
      getDefaultStageName("PCD_FRANCHISE"),
      resolveAssignment({ type: "PCD_FRANCHISE", state: null }),
    ]);

    const entries = Array.isArray(payload?.entry) ? payload.entry : [];
    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        if (change?.field && change.field !== "leadgen") continue;
        const val = change?.value ?? {};
        const leadgenId = String(val.leadgen_id || val.id || "").trim();
        if (!leadgenId) continue;

        const externalId = `meta:${leadgenId}`;
        const existing = await (prismadb as any).crm_Enquiries.findUnique({
          where: { external_lead_id: externalId },
          select: { id: true },
        });
        if (existing) {
          duplicates++;
          continue;
        }

        const refId = await generateUniqueRefId();
        const campaignName = val.campaign_name || val.ad_name || val.form_id || null;
        await (prismadb as any).crm_Enquiries.create({
          data: {
            v: 0,
            ref_id: refId,
            tracking_token: makeTrackingToken(),
            external_lead_id: externalId,
            type: "PCD_FRANCHISE",
            source: "META_ADS",
            stage,
            status: "NEW",
            customer_visible_status: "RECEIVED",
            name: String(val.full_name || val.name || `Meta Lead ${leadgenId}`).slice(0, 200),
            email: val.email ? String(val.email).trim().toLowerCase().slice(0, 200) : null,
            mobile: val.phone_number ? String(val.phone_number).trim().slice(0, 30) : null,
            utm_source: "meta",
            utm_medium: "paid_social",
            utm_campaign: campaignName ? String(campaignName).slice(0, 200) : null,
            utm_content: val.ad_id ? String(val.ad_id).slice(0, 200) : null,
            message: `Imported from Meta Lead Ads (form_id: ${val.form_id ?? "unknown"}, leadgen_id: ${leadgenId})`,
            assigned_to: assignedTo,
          },
        });
        created++;
      }
    }

    return NextResponse.json({ ok: true, created, duplicates });
  } catch (err) {
    console.error("[META_LEADS_WEBHOOK]", err);
    return NextResponse.json({ ok: false, error: "Failed to process Meta lead webhook" }, { status: 500 });
  }
}
