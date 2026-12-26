import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import sharp from "sharp";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSession } from "@/lib/auth-server";
import { prismadb } from "@/lib/prisma";
import { minioClient, MINIO_BUCKET, MINIO_PUBLIC_URL } from "@/lib/minio";
import { MAX_UPLOAD_BYTES, validateImageUploadBuffer } from "@/lib/upload-validation";
import { writeAuditLog } from "@/lib/audit-log";

export const runtime = "nodejs";

const ALLOWED_FOLDERS = ["images", "uploads", "avatars", "documents"] as const;
type AllowedFolder = (typeof ALLOWED_FOLDERS)[number];

function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(req: NextRequest) {
  const session = await getSession();
  const userId = session?.user?.id;
  if (!userId) return bad("Unauthorized", 401);

  const dbUser = await prismadb.users.findUnique({
    where: { id: userId },
    select: { id: true, role: true },
  });
  const role = dbUser?.role?.toLowerCase();
  if (!dbUser || (role !== "admin" && role !== "manager" && role !== "super_admin")) {
    return bad("Forbidden", 403);
  }

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return bad("Invalid multipart form data");
  }

  const file = form.get("file");
  const folderRaw = (typeof form.get("folder") === "string" ? (form.get("folder") as string) : "images").trim().toLowerCase();
  const altEn = typeof form.get("alt_en") === "string" ? (form.get("alt_en") as string).trim() : "";
  const altHiRaw = typeof form.get("alt_hi") === "string" ? (form.get("alt_hi") as string).trim() : "";

  if (!(file instanceof File)) return bad("File is required");
  if (!ALLOWED_FOLDERS.includes(folderRaw as AllowedFolder)) {
    return bad("Invalid folder. Allowed: images, uploads, avatars, documents");
  }
  if (!altEn) return bad("alt_en is required for image uploads");
  if (altEn.length > 300 || altHiRaw.length > 300) return bad("Alt text is too long (max 300)");

  if (file.size <= 0) return bad("Empty file");
  if (file.size > MAX_UPLOAD_BYTES) return bad("File exceeds 5MB limit");

  const buffer = Buffer.from(await file.arrayBuffer());
  const validated = validateImageUploadBuffer({
    buffer,
    claimedMimeType: file.type,
    fileName: file.name,
    maxBytes: MAX_UPLOAD_BYTES,
  });
  if (!validated.ok) return bad(validated.error);

  let processed: Buffer;
  try {
    processed = await sharp(buffer, { failOn: "none" })
      .rotate()
      .resize({ width: 1600, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
  } catch (error) {
    console.error("[ADMIN_MEDIA_UPLOAD_SHARP]", error);
    return bad("Failed to process image");
  }

  const folder = folderRaw as AllowedFolder;
  const key = `${folder}/${randomUUID()}.webp`;
  const fileUrl = `${MINIO_PUBLIC_URL}/${MINIO_BUCKET}/${key}`;
  const fileName = ((file.name || "image").replace(/[^\w.\-() ]+/g, "_").slice(0, 180) || "image").replace(/\.[^.]+$/, "") + ".webp";

  try {
    await minioClient.send(
      new PutObjectCommand({
        Bucket: MINIO_BUCKET,
        Key: key,
        Body: processed,
        ContentType: "image/webp",
        ContentLength: processed.length,
      })
    );
  } catch (error) {
    console.error("[ADMIN_MEDIA_UPLOAD_MINIO]", error);
    return NextResponse.json({ error: "Failed to upload file" }, { status: 500 });
  }

  try {
    const row = await prismadb.web_Media.create({
      data: {
        key,
        url: fileUrl,
        file_name: fileName,
        mime_type: "image/webp",
        size: processed.length,
        alt_en: altEn,
        alt_hi: altHiRaw || null,
        uploadedBy: dbUser.id,
      },
    });
    await writeAuditLog({
      entityType: "web_media",
      entityId: row.id,
      action: "created",
      changes: null,
      userId: dbUser.id,
    });
    return NextResponse.json({ ok: true, data: row });
  } catch (error) {
    console.error("[ADMIN_MEDIA_UPLOAD_DB]", error);
    return NextResponse.json({ error: "Uploaded file but failed to save media record" }, { status: 500 });
  }
}
