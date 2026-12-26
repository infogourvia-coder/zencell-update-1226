import { NextResponse } from "next/server";
import { rateLimitOrThrow } from "@/lib/rate-limit";
import { MAX_UPLOAD_BYTES, validateUploadBuffer } from "@/lib/upload-validation";
import { putPrivateUploadObject } from "@/lib/enquiry-uploads";
import { writeAuditLog } from "@/lib/audit-log";
import { verifyTurnstileIfEnabled } from "@/lib/turnstile";

export const runtime = "nodejs";

function getIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || "unknown";
  return req.headers.get("x-real-ip") || "unknown";
}

export async function POST(req: Request) {
  const rl = rateLimitOrThrow(req, "public:enquiry-upload", { windowMs: 10 * 60 * 1000, max: 10 });
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: "Too many uploads. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))) } }
    );
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid multipart form data" }, { status: 400 });
  }

  // Honeypot (bots sometimes fill it)
  const hp = form.get("website_url");
  if (typeof hp === "string" && hp.trim() !== "") {
    return NextResponse.json({ ok: true, fileKey: "", fileName: "", mimeType: "application/pdf", size: 0 }, { status: 200 });
  }

  const turnstileToken = typeof form.get("turnstile_token") === "string" ? (form.get("turnstile_token") as string) : null;
  const ip = getIp(req);
  const turnstileOk = await verifyTurnstileIfEnabled(turnstileToken, ip);
  if (!turnstileOk) {
    return NextResponse.json({ ok: false, error: "Verification failed" }, { status: 400 });
  }

  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ ok: false, error: "File is required" }, { status: 400 });
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ ok: false, error: "File exceeds 5MB limit" }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  const validated = validateUploadBuffer({
    buffer: bytes,
    claimedMimeType: file.type,
    fileName: file.name,
  });
  if (!validated.ok) {
    return NextResponse.json({ ok: false, error: validated.error }, { status: 400 });
  }

  try {
    const stored = await putPrivateUploadObject({ buffer: bytes, mimeType: validated.mimeType });
    const safeName = (file.name || "document").replace(/[^\w.\-() ]+/g, "_").slice(0, 200) || "document";
    await writeAuditLog({
      entityType: "enquiry_attachment",
      entityId: stored.key,
      action: "uploaded_public",
      changes: [
        { field: "fileName", old: null, new: safeName },
        { field: "mimeType", old: null, new: validated.mimeType },
        { field: "size", old: null, new: stored.size },
      ],
      userId: null,
    });
    return NextResponse.json({
      ok: true,
      fileKey: stored.key,
      fileName: safeName,
      mimeType: validated.mimeType,
      size: stored.size,
    });
  } catch (error) {
    console.error("[PUBLIC_ENQUIRY_UPLOAD]", error);
    return NextResponse.json({ ok: false, error: "Upload failed" }, { status: 500 });
  }
}
