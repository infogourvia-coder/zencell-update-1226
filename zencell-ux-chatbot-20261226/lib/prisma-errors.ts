/**
 * Strict Prisma / PostgreSQL error classifiers.
 *
 * Never treat arbitrary database or runtime errors as "migration required".
 * Only Prisma codes P2021 (table does not exist) and P2022 (column does not exist)
 * indicate a missing schema migration.
 */

export type PrismaLikeError = {
  code?: unknown;
  name?: unknown;
  message?: unknown;
  cause?: unknown;
  meta?: unknown;
};

export function getErrorCode(err: unknown): string {
  if (!err || typeof err !== "object") return "";
  const e = err as PrismaLikeError;
  if (typeof e.code === "string") return e.code;
  if (e.cause && typeof e.cause === "object") {
    const causeCode = (e.cause as PrismaLikeError).code;
    if (typeof causeCode === "string") return causeCode;
  }
  return "";
}

/**
 * Returns true ONLY for Prisma P2021 (missing table) or P2022 (missing column).
 */
export function isMissingSchemaError(err: unknown): boolean {
  const code = getErrorCode(err);
  return code === "P2021" || code === "P2022";
}

/**
 * Returns true for connectivity / auth / pool timeout database errors.
 */
export function isDatabaseConnectionError(err: unknown): boolean {
  const code = getErrorCode(err);
  if (
    code === "P1000" ||
    code === "P1001" ||
    code === "P1002" ||
    code === "P1003" ||
    code === "P1008" ||
    code === "P1017" ||
    code === "P2024" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "ETIMEDOUT" ||
    code === "ECONNRESET"
  ) {
    return true;
  }
  const msg = String((err as PrismaLikeError)?.message ?? "").toLowerCase();
  return (
    msg.includes("can't reach database server") ||
    msg.includes("connection refused") ||
    msg.includes("connection terminated") ||
    msg.includes("databasenotreachable") ||
    msg.includes("econnrefused") ||
    msg.includes("etimedout")
  );
}

/**
 * Produces a concise, actionable, non-secret message safe to display to admins/managers.
 */
export function describeDatabaseError(err: unknown, context?: string): string {
  const prefix = context ? `${context}: ` : "";
  const code = getErrorCode(err);

  if (code === "P1000") {
    return `${prefix}Database authentication failed (P1000). Check DATABASE_URL credentials.`;
  }
  if (code === "P1003") {
    return `${prefix}Configured database does not exist (P1003). Check DATABASE_URL database name.`;
  }
  if (isDatabaseConnectionError(err)) {
    const suffix = code ? ` (${code})` : "";
    return `${prefix}Cannot connect to the database${suffix}. Confirm PostgreSQL is running and DATABASE_URL is reachable.`;
  }
  if (code === "P2021" || code === "P2022") {
    return `${prefix}Database schema is missing a required table or column (${code}). Run pending Prisma migrations.`;
  }
  const suffix = code ? ` (${code})` : "";
  return `${prefix}A database query failed${suffix}. Check server logs for details.`;
}
