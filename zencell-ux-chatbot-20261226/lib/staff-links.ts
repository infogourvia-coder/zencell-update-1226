import { createHash, randomBytes } from "crypto";

export const STAFF_LINK_TTL_DAYS = 7;

export function generateStaffUpdateToken(): { token: string; tokenHash: string; expiresAt: Date } {
  const token = randomBytes(32).toString("base64url");
  const tokenHash = hashStaffUpdateToken(token);
  const expiresAt = new Date(Date.now() + STAFF_LINK_TTL_DAYS * 24 * 60 * 60 * 1000);
  return { token, tokenHash, expiresAt };
}

export function hashStaffUpdateToken(token: string): string {
  return createHash("sha256").update(token.trim()).digest("hex");
}

export function isStaffLinkUsable(
  link: { revoked_at?: Date | string | null; expires_at: Date | string } | null | undefined,
  taskStatus: string | null | undefined,
  now = new Date(),
  options?: { allowReadClosed?: boolean }
): { ok: true; closed?: boolean } | { ok: false; reason: "not_found" | "revoked" | "expired" | "closed" } {
  if (!link) return { ok: false, reason: "not_found" };
  if (link.revoked_at) {
    if (options?.allowReadClosed && taskStatus === "DONE") {
      return { ok: true, closed: true };
    }
    return { ok: false, reason: "revoked" };
  }
  const exp = typeof link.expires_at === "string" ? new Date(link.expires_at) : link.expires_at;
  if (exp.getTime() <= now.getTime()) return { ok: false, reason: "expired" };
  if (taskStatus === "DONE") {
    if (options?.allowReadClosed) return { ok: true, closed: true };
    return { ok: false, reason: "closed" };
  }
  return { ok: true };
}

export function requiresLoginForTaskAction(
  stage: string | null | undefined,
  action: string | null | undefined
): boolean {
  // Approval decisions and QA release ALWAYS require authenticated CRM login with permission check.
  const upper = (action || "").toUpperCase();
  if (upper === "APPROVED" || upper === "APPROVE" || upper === "REJECTED" || upper === "REJECT") {
    return true;
  }
  return (
    (stage === "QA_RELEASE" || stage === "FINAL_DISPATCH_APPROVAL") &&
    (upper === "DONE" || upper === "COMPLETED" || upper === "APPROVED")
  );
}
