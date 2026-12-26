import { NextResponse } from "next/server";
import { prismadb } from "@/lib/prisma";

export const runtime = "nodejs";

/**
 * Optional WhatsApp Cloud API Webhook endpoint.
 * Handles Meta verification handshake (GET) and delivery status updates (POST).
 * Strictly updates provider-confirmed SENT / DELIVERED / FAILED statuses —
 * click-to-send wa.me links are NEVER marked SENT/DELIVERED automatically.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const mode = url.searchParams.get("hub.mode");
  const token = url.searchParams.get("hub.verify_token");
  const challenge = url.searchParams.get("hub.challenge");
  const expected = process.env.WHATSAPP_CLOUD_VERIFY_TOKEN;

  if (mode === "subscribe" && expected && token === expected && challenge) {
    return new NextResponse(challenge, { status: 200 });
  }
  return NextResponse.json({ error: "Verification failed" }, { status: 403 });
}

export async function POST(req: Request) {
  if (!process.env.WHATSAPP_CLOUD_API_TOKEN) {
    return NextResponse.json(
      { ok: false, error: "WhatsApp Cloud API webhook is not configured." },
      { status: 503 }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  try {
    const db = prismadb as any;
    const entries = Array.isArray(body?.entry) ? body.entry : [];
    let updated = 0;

    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        const statuses = Array.isArray(change?.value?.statuses)
          ? change.value.statuses
          : [];
        for (const st of statuses) {
          const msgId = st?.id;
          const providerStatus = String(st?.status || "").toLowerCase();
          if (!msgId) continue;

          const existing = await db.crm_WhatsAppQueue.findFirst({
            where: { provider_message_id: msgId },
            select: { id: true },
          });
          if (!existing) continue;

          if (providerStatus === "delivered" || providerStatus === "read") {
            await db.crm_WhatsAppQueue.update({
              where: { id: existing.id },
              data: {
                status: "DELIVERED",
                provider_status: providerStatus.toUpperCase(),
                delivered_at: new Date(),
              },
            });
            updated++;
          } else if (providerStatus === "sent") {
            await db.crm_WhatsAppQueue.update({
              where: { id: existing.id },
              data: {
                status: "SENT",
                provider_status: "SENT",
              },
            });
            updated++;
          } else if (providerStatus === "failed") {
            const errMsg = st?.errors?.[0]?.title || st?.errors?.[0]?.message || "Provider delivery failed";
            await db.crm_WhatsAppQueue.update({
              where: { id: existing.id },
              data: {
                status: "FAILED",
                provider_status: "FAILED",
                last_error: String(errMsg).slice(0, 500),
                failed_at: new Date(),
              },
            });
            updated++;
          }
        }
      }
    }

    return NextResponse.json({ ok: true, updated });
  } catch (err) {
    console.error("[WA_WEBHOOK_POST]", err);
    return NextResponse.json({ ok: false, error: "Webhook processing failed" }, { status: 500 });
  }
}
