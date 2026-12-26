import { timingSafeEqual } from "crypto";

export const PO_MAX_ATTACHMENTS = 5;
export const PO_MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024; // 10 MB
export const PO_ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
]);

export function verifyPoWebhookSecret(
  provided: string | null | undefined,
  expected: string | null | undefined
): boolean {
  const p = (provided ?? "").trim();
  const e = (expected ?? "").trim();
  if (!p || !e) return false;
  // Support optional "Bearer <token>" prefix
  const cleanP = p.toLowerCase().startsWith("bearer ") ? p.slice(7).trim() : p;
  const a = Buffer.from(cleanP);
  const b = Buffer.from(e);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function sanitizePlainText(input: unknown, maxLen: number): string | null {
  if (typeof input !== "string") return null;
  // Strip null bytes / control chars (preserve newlines/tabs) — treat mail strictly as data.
  const cleaned = input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").trim();
  if (!cleaned) return null;
  return cleaned.slice(0, maxLen);
}

export function sanitizeFileName(input: unknown): string {
  const raw = typeof input === "string" ? input : "attachment";
  const cleaned = raw.replace(/[^\w.\-() ]+/g, "_").trim().slice(0, 180);
  return cleaned || "attachment";
}

export function validatePoAttachmentMeta(att: {
  fileName?: unknown;
  mimeType?: unknown;
  sizeBytes?: unknown;
  contentBase64?: unknown;
}):
  | { ok: true; fileName: string; mimeType: string; size: number; buffer: Buffer }
  | { ok: false; error: string } {
  const mimeType = typeof att.mimeType === "string" ? att.mimeType.trim().toLowerCase() : "";
  if (!PO_ALLOWED_MIME_TYPES.has(mimeType)) {
    return {
      ok: false,
      error: `Unsupported attachment type "${mimeType || "unknown"}". Only PDF, JPG, and PNG are allowed.`,
    };
  }

  const base64 = typeof att.contentBase64 === "string" ? att.contentBase64.trim() : "";
  if (!base64) {
    return { ok: false, error: "Attachment content is empty." };
  }

  // Approximate decoded byte length before allocating full buffer
  const estBytes = Math.floor((base64.length * 3) / 4);
  if (estBytes > PO_MAX_ATTACHMENT_BYTES) {
    return { ok: false, error: "Attachment exceeds 10MB limit." };
  }

  const buffer = Buffer.from(base64, "base64");
  if (buffer.length === 0 || buffer.length > PO_MAX_ATTACHMENT_BYTES) {
    return { ok: false, error: "Attachment size is invalid or exceeds 10MB limit." };
  }

  // Basic magic-byte sanity check so spoofed MIME types are rejected
  if (mimeType === "application/pdf") {
    if (buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      return { ok: false, error: "Attachment is not a valid PDF file." };
    }
  } else if (mimeType === "image/png") {
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    if (!buffer.subarray(0, 8).equals(pngSig)) {
      return { ok: false, error: "Attachment is not a valid PNG file." };
    }
  } else if (mimeType === "image/jpeg") {
    if (!(buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff)) {
      return { ok: false, error: "Attachment is not a valid JPEG file." };
    }
  }

  return {
    ok: true,
    fileName: sanitizeFileName(att.fileName),
    mimeType,
    size: buffer.length,
    buffer,
  };
}
