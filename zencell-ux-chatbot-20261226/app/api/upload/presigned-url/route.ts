import path from "path";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth-server";
import { PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { minioClient, MINIO_BUCKET, MINIO_PUBLIC_URL } from "@/lib/minio";
import { randomUUID } from "crypto";
import { rateLimitOrThrow } from "@/lib/rate-limit";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-validation";

const ALLOWED_FOLDERS = ["avatars", "images", "documents", "uploads"] as const;
type AllowedFolder = (typeof ALLOWED_FOLDERS)[number];

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const rl = rateLimitOrThrow(req, `upload:presigned:${session.user.id}`, { windowMs: 10 * 60 * 1000, max: 60 });
  if (!rl.ok) {
    return NextResponse.json(
      { error: "Too many upload requests. Please try again later." },
      { status: 429, headers: { "Retry-After": String(Math.max(1, Math.ceil((rl.resetAt - Date.now()) / 1000))) } }
    );
  }

  let body: any;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const { filename: rawFilename, contentType, folder: rawFolder = "uploads", size } = body ?? {};

  if (typeof size === "number") {
    if (!Number.isFinite(size) || size <= 0) {
      return NextResponse.json({ error: "Invalid file size" }, { status: 400 });
    }
    if (size > MAX_UPLOAD_BYTES) {
      return NextResponse.json({ error: "File exceeds 5MB limit" }, { status: 400 });
    }
  }

  // Sanitize: strip any path components to prevent path traversal
  const filename = typeof rawFilename === "string" ? path.basename(rawFilename) : "";
  // Whitelist folder to only allow known upload destinations
  const folder: AllowedFolder = ALLOWED_FOLDERS.includes(rawFolder as AllowedFolder)
    ? (rawFolder as AllowedFolder)
    : "uploads";

  if (!filename || !contentType || typeof contentType !== "string") {
    return NextResponse.json({ error: "filename and contentType are required" }, { status: 400 });
  }

  const ALLOWED_CONTENT_TYPES = new Set([
    "image/jpeg", "image/png", "image/gif", "image/webp",
    "application/pdf", "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "text/plain",
  ]);
  if (!ALLOWED_CONTENT_TYPES.has(contentType)) {
    return NextResponse.json({ error: "Content type not allowed" }, { status: 400 });
  }

  // Fall back to "bin" if filename has no extension or extension is empty (e.g., ".")
  const ext = filename.includes(".") ? filename.split(".").pop()?.trim() || "bin" : "bin";
  const key = `${folder}/${randomUUID()}.${ext}`;

  const command = new PutObjectCommand({
    Bucket: MINIO_BUCKET,
    Key: key,
    ContentType: contentType,
  });

  // Presigned URL valid for 10 minutes
  try {
    const presignedUrl = await getSignedUrl(minioClient, command, { expiresIn: 600 });

    // The public URL where the file will be accessible after upload
    const fileUrl = `${MINIO_PUBLIC_URL}/${MINIO_BUCKET}/${key}`;

    return NextResponse.json({ presignedUrl, fileUrl, key });
  } catch (err) {
    console.error("Failed to generate presigned URL:", err);
    return NextResponse.json({ error: "Failed to generate upload URL" }, { status: 500 });
  }
}
