import "server-only";

import { GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "crypto";
import { minioClient, MINIO_BUCKET } from "@/lib/minio";
import { extForMime, type AllowedUploadMimeType } from "@/lib/upload-validation";

export const ENQUIRY_UPLOAD_PREFIX = "enquiry-uploads/";

export function isValidEnquiryUploadKey(key: string): boolean {
  if (!key.startsWith(ENQUIRY_UPLOAD_PREFIX)) return false;
  // no traversal / control chars
  if (key.includes("..") || key.includes("\\") || /[\x00-\x1f]/.test(key)) return false;
  // expected shape: enquiry-uploads/<uuid>.<ext>
  return /^enquiry-uploads\/[a-zA-Z0-9-]+\.[a-zA-Z0-9]+$/.test(key);
}

export async function putPrivateUploadObject(input: {
  buffer: Buffer;
  mimeType: AllowedUploadMimeType;
}): Promise<{ key: string; size: number }> {
  const ext = extForMime(input.mimeType);
  const key = `${ENQUIRY_UPLOAD_PREFIX}${randomUUID()}.${ext}`;

  await minioClient.send(
    new PutObjectCommand({
      Bucket: MINIO_BUCKET,
      Key: key,
      Body: input.buffer,
      ContentType: input.mimeType,
      ContentLength: input.buffer.length,
      // No ACL; bucket/object remains private. Access only via signed URL.
    })
  );

  return { key, size: input.buffer.length };
}

export async function getSignedDownloadUrl(key: string, expiresInSeconds = 120): Promise<string> {
  if (!isValidEnquiryUploadKey(key)) {
    throw new Error("Invalid upload key");
  }
  const command = new GetObjectCommand({
    Bucket: MINIO_BUCKET,
    Key: key,
  });
  return getSignedUrl(minioClient, command, { expiresIn: expiresInSeconds });
}

export async function headObjectExists(key: string): Promise<boolean> {
  // Use GetObject with Range as lightweight existence check is not available without HeadObject import;
  // HeadObject is fine - import lazily to keep surface small.
  const { HeadObjectCommand } = await import("@aws-sdk/client-s3");
  try {
    await minioClient.send(new HeadObjectCommand({ Bucket: MINIO_BUCKET, Key: key }));
    return true;
  } catch {
    return false;
  }
}
