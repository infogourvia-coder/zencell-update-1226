import "server-only";

import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { minioClient, MINIO_BUCKET } from "@/lib/minio";

const DEFAULT_EXPIRES_SECONDS = 120;

function readExpiresSeconds(): number {
  const raw = process.env.MINIO_SIGNED_URL_EXPIRES_SECONDS;
  const n = raw ? Number(raw) : NaN;
  if (Number.isFinite(n) && n > 0 && n <= 3600) return Math.floor(n);
  return DEFAULT_EXPIRES_SECONDS;
}

/**
 * Normalizes and validates a brochure object key stored in DB.
 * Accepts only safe MinIO object keys (no URLs, no traversal, no leading slash).
 */
export function normalizeBrochureKey(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const key = value.trim();
  if (!key) return null;
  if (key.length > 500) return null;
  if (key.startsWith("/") || key.startsWith("\\")) return null;
  if (key.includes("://") || key.toLowerCase().startsWith("http")) return null;
  if (key.includes("..") || key.includes("\\") || /[\x00-\x1f]/.test(key)) return null;
  // Allow common safe key chars used by MinIO/S3 object keys.
  if (!/^[a-zA-Z0-9][a-zA-Z0-9/_\-.]*$/.test(key)) return null;
  // Disallow empty path segments / trailing slash.
  if (key.includes("//") || key.endsWith("/")) return null;
  return key;
}

export async function getSignedBrochureDownloadUrl(
  key: string,
  expiresInSeconds = readExpiresSeconds()
): Promise<string | null> {
  const safeKey = normalizeBrochureKey(key);
  if (!safeKey) return null;
  const command = new GetObjectCommand({
    Bucket: MINIO_BUCKET,
    Key: safeKey,
  });
  return getSignedUrl(minioClient, command, { expiresIn: expiresInSeconds });
}
