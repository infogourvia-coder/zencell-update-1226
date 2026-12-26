import { NextResponse } from "next/server";
import { z } from "zod";
import { randomUUID } from "crypto";
import { prismadb } from "@/lib/prisma";
import { rateLimitOrThrow } from "@/lib/rate-limit";
import {
  PO_MAX_ATTACHMENTS,
  sanitizePlainText,
  validatePoAttachmentMeta,
  verifyPoWebhookSecret,
} from "@/lib/po-ingest";

export const runtime = "nodejs";

const poPayloadSchema = z.object({
  gmailMessageId: z.string().trim().min(1).max(300),
  gmailThreadId: z.string().trim().max(300).optional().nullable(),
  subject: z.string().max(500).optional().nullable(),
  fromEmail: z.string().max(320).optional().nullable(),
  fromName: z.string().max(200).optional().nullable(),
  receivedAt: z.string().max(80).optional().nullable(),
  bodyText: z.string().max(50000).optional().nullable(),
  poNumber: z.string().max(120).optional().nullable(),
  customerName: z.string().max(200).optional().nullable(),
  attachments: z
    .array(
      z.object({
        fileName: z.string().max(300),
        mimeType: z.string().max(120),
        contentBase64: z.string(),
      })
    )
    .max(PO_MAX_ATTACHMENTS)
    .optional()
    .default([]),
});

async function tryUploadPoAttachment(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<string | null> {
  if (!process.env.MINIO_ENDPOINT || !process.env.MINIO_BUCKET) return null;
  try {
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const { minioClient, MINIO_BUCKET } = await import("@/lib/minio");
    const safeExt =
      mimeType === "application/pdf"
        ? "pdf"
        : mimeType === "image/png"
        ? "png"
        : "jpg";
    const key = `po-attachments/${randomUUID()}.${safeExt}`;
    await minioClient.send(
      new PutObjectCommand({
        Bucket: MINIO_BUCKET,
        Key: key,
        Body: buffer,
        ContentType: mimeType,
        ContentLength: buffer.length,
      })
    );
    return key;
  } catch (err) {
    console.error("[PO_ATTACHMENT_UPLOAD_FAILED]", fileName, err);
    return null;
  }
}

export async function POST(req: Request) {
  const rl = rateLimitOrThrow(req, "crm:po-ingest", {
    windowMs: 10 * 60 * 1000,
    max: 30,
  });
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many requests" },
      {
        status: 429,
        headers: {
          "Retry-After": String(
            Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))
          ),
        },
      }
    );
  }

  const expectedSecret = process.env.GMAIL_PO_WEBHOOK_SECRET;
  if (!expectedSecret) {
    return NextResponse.json(
      { ok: false, error: "PO webhook secret is not configured" },
      { status: 500 }
    );
  }

  const providedSecret =
    req.headers.get("x-po-webhook-secret") ||
    req.headers.get("authorization");
  if (!verifyPoWebhookSecret(providedSecret, expectedSecret)) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = poPayloadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Invalid payload", issues: parsed.error.flatten().fieldErrors },
      { status: 400 }
    );
  }

  const d = parsed.data;
  const poNumber = sanitizePlainText(d.poNumber, 120);
  const customerName = sanitizePlainText(d.customerName, 200);

  // Validate attachments strictly BEFORE touching DB
  const validatedAttachments: Array<{
    fileName: string;
    mimeType: string;
    size: number;
    buffer: Buffer;
  }> = [];
  for (const att of d.attachments) {
    const check = validatePoAttachmentMeta(att);
    if (!check.ok) {
      return NextResponse.json({ ok: false, error: check.error }, { status: 400 });
    }
    validatedAttachments.push({
      fileName: check.fileName,
      mimeType: check.mimeType,
      size: check.size,
      buffer: check.buffer,
    });
  }

  try {
    const db = prismadb as any;

    // Duplicate check 1: Gmail message ID
    const byMsgId = await db.crm_IncomingPurchaseOrders.findUnique({
      where: { gmail_message_id: d.gmailMessageId },
      select: { id: true, status: true },
    });
    if (byMsgId) {
      return NextResponse.json(
        { ok: true, duplicate: true, reason: "gmail_message_id", id: byMsgId.id },
        { status: 200 }
      );
    }

    // Duplicate check 2: PO number + customer name (when both provided)
    if (poNumber && customerName) {
      const byPoCustomer = await db.crm_IncomingPurchaseOrders.findFirst({
        where: {
          po_number: { equals: poNumber, mode: "insensitive" },
          customer_name: { equals: customerName, mode: "insensitive" },
        },
        select: { id: true, status: true },
      });
      if (byPoCustomer) {
        return NextResponse.json(
          { ok: true, duplicate: true, reason: "po_and_customer", id: byPoCustomer.id },
          { status: 200 }
        );
      }
    }

    const storedAttachments = [];
    for (const att of validatedAttachments) {
      const fileKey = await tryUploadPoAttachment(att.buffer, att.fileName, att.mimeType);
      storedAttachments.push({
        fileName: att.fileName,
        mimeType: att.mimeType,
        size: att.size,
        fileKey,
      });
    }

    const receivedAt = d.receivedAt ? new Date(d.receivedAt) : new Date();
    const validDate = isNaN(receivedAt.getTime()) ? new Date() : receivedAt;

    // Always saved as PENDING_REVIEW — never auto-confirmed into an order.
    const row = await db.crm_IncomingPurchaseOrders.create({
      data: {
        gmail_message_id: d.gmailMessageId,
        gmail_thread_id: sanitizePlainText(d.gmailThreadId, 300),
        subject: sanitizePlainText(d.subject, 500),
        from_email: sanitizePlainText(d.fromEmail, 320),
        from_name: sanitizePlainText(d.fromName, 200),
        received_at: validDate,
        body_text: sanitizePlainText(d.bodyText, 50000),
        po_number: poNumber,
        customer_name: customerName,
        status: "PENDING_REVIEW",
        attachments: storedAttachments,
      },
      select: { id: true, status: true },
    });

    return NextResponse.json({ ok: true, duplicate: false, id: row.id, status: row.status }, { status: 201 });
  } catch (err) {
    console.error("[PO_INGEST_ERROR]", err);
    return NextResponse.json({ ok: false, error: "Failed to save PO for review" }, { status: 500 });
  }
}
