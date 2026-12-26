export const ALLOWED_UPLOAD_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export type AllowedUploadMimeType = (typeof ALLOWED_UPLOAD_MIME_TYPES)[number];

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

const PDF_MAGIC = Buffer.from("%PDF-");
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);
const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const WEBP_MAGIC_RIFF = Buffer.from("RIFF");
const WEBP_MAGIC_WEBP = Buffer.from("WEBP");

export function detectMimeFromMagic(buf: Buffer): AllowedUploadMimeType | null {
  if (buf.length >= 5 && buf.subarray(0, 5).equals(PDF_MAGIC)) return "application/pdf";
  if (buf.length >= 3 && buf.subarray(0, 3).equals(JPEG_MAGIC)) return "image/jpeg";
  if (buf.length >= 4 && buf.subarray(0, 4).equals(PNG_MAGIC)) return "image/png";
  return null;
}

export const ALLOWED_IMAGE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AllowedImageMimeType = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];

export function detectImageMimeFromMagic(buf: Buffer): AllowedImageMimeType | null {
  if (buf.length >= 3 && buf.subarray(0, 3).equals(JPEG_MAGIC)) return "image/jpeg";
  if (buf.length >= 4 && buf.subarray(0, 4).equals(PNG_MAGIC)) return "image/png";
  if (
    buf.length >= 12 &&
    buf.subarray(0, 4).equals(WEBP_MAGIC_RIFF) &&
    buf.subarray(8, 12).equals(WEBP_MAGIC_WEBP)
  ) {
    return "image/webp";
  }
  return null;
}

export function isAllowedMimeType(mime: string): mime is AllowedUploadMimeType {
  return (ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(mime);
}

export function extForMime(mime: AllowedUploadMimeType): string {
  switch (mime) {
    case "application/pdf":
      return "pdf";
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
  }
}

export function validateUploadBuffer(input: {
  buffer: Buffer;
  claimedMimeType?: string | null;
  fileName?: string | null;
}): { ok: true; mimeType: AllowedUploadMimeType; size: number } | { ok: false; error: string } {
  const size = input.buffer.length;
  if (size <= 0) return { ok: false, error: "Empty file" };
  if (size > MAX_UPLOAD_BYTES) return { ok: false, error: "File exceeds 5MB limit" };

  const detected = detectMimeFromMagic(input.buffer);
  if (!detected) {
    return { ok: false, error: "Unsupported or invalid file type. Allowed: PDF, JPG, PNG" };
  }

  const claimed = (input.claimedMimeType || "").toLowerCase().trim();
  if (claimed && claimed !== detected) {
    // Allow common JPEG alias only when magic bytes are JPEG.
    const jpegAlias = claimed === "image/jpg" && detected === "image/jpeg";
    if (!jpegAlias) {
      return { ok: false, error: "File content does not match declared type" };
    }
  }

  // Basic filename sanity (no path separators/control chars).
  const name = (input.fileName || "").trim();
  if (name && /[\\/\x00-\x1f]/.test(name)) {
    return { ok: false, error: "Invalid file name" };
  }

  return { ok: true, mimeType: detected, size };
}

export function validateImageUploadBuffer(input: {
  buffer: Buffer;
  claimedMimeType?: string | null;
  fileName?: string | null;
  maxBytes?: number;
}): { ok: true; mimeType: AllowedImageMimeType; size: number } | { ok: false; error: string } {
  const size = input.buffer.length;
  const maxBytes = input.maxBytes ?? MAX_UPLOAD_BYTES;
  if (size <= 0) return { ok: false, error: "Empty file" };
  if (size > maxBytes) return { ok: false, error: `File exceeds ${Math.floor(maxBytes / (1024 * 1024))}MB limit` };

  const detected = detectImageMimeFromMagic(input.buffer);
  if (!detected) {
    return { ok: false, error: "Unsupported or invalid image type. Allowed: JPG, PNG, WEBP" };
  }

  const claimed = (input.claimedMimeType || "").toLowerCase().trim();
  if (claimed && claimed !== detected) {
    const jpegAlias = claimed === "image/jpg" && detected === "image/jpeg";
    if (!jpegAlias) {
      return { ok: false, error: "File content does not match declared type" };
    }
  }

  const name = (input.fileName || "").trim();
  if (name && /[\\/\x00-\x1f]/.test(name)) {
    return { ok: false, error: "Invalid file name" };
  }

  return { ok: true, mimeType: detected, size };
}
