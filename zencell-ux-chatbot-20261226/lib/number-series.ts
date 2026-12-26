import "server-only";
import { prismadb } from "@/lib/prisma";
import { formatDateKeyInTimeZone } from "@/lib/business-time";
import { getBusinessTimezone } from "@/lib/business-time-server";
import {
  DEFAULT_NUMBER_SERIES,
  formatSeriesNumber,
  type NumberSeriesKey,
  type ResetPolicy,
} from "@/lib/number-series-pure";

type QueryRawClient = {
  $queryRaw: <T = unknown>(query: TemplateStringsArray, ...values: unknown[]) => Promise<T>;
};

/**
 * Generates the next concurrency-safe document number using a single atomic
 * PostgreSQL INSERT ... ON CONFLICT DO UPDATE ... RETURNING statement.
 *
 * Pass `opts.tx` to participate in a caller's Prisma transaction so rollbacks
 * do not leave unlinked records (sequences themselves remain monotonically safe).
 */
export async function nextSeriesNumber(
  key: NumberSeriesKey,
  opts?: {
    tx?: QueryRawClient;
    now?: Date;
    timeZone?: string;
  }
): Promise<string> {
  const defaults = DEFAULT_NUMBER_SERIES[key];
  const now = opts?.now ?? new Date();
  const tz = opts?.timeZone ?? (await getBusinessTimezone());
  const currentYear = Number(formatDateKeyInTimeZone(now, tz).slice(0, 4));
  const client: QueryRawClient = opts?.tx ?? (prismadb as unknown as QueryRawClient);

  const rows = await client.$queryRaw<
    Array<{
      prefix: string;
      resetPolicy: string;
      currentYear: number | null;
      lastNumber: number;
      padding: number;
    }>
  >`
    INSERT INTO "crm_NumberSeries" ("key", "prefix", "resetPolicy", "currentYear", "lastNumber", "padding", "isActive", "updatedAt")
    VALUES (${key}::"erp_NumberSeriesKey", ${defaults.prefix}, ${defaults.resetPolicy}, ${currentYear}, 1, ${defaults.padding}, true, NOW())
    ON CONFLICT ("key") DO UPDATE SET
      "lastNumber" = CASE
        WHEN "crm_NumberSeries"."resetPolicy" = 'YEARLY'
          AND ("crm_NumberSeries"."currentYear" IS NULL OR "crm_NumberSeries"."currentYear" <> ${currentYear})
        THEN 1
        ELSE "crm_NumberSeries"."lastNumber" + 1
      END,
      "currentYear" = CASE
        WHEN "crm_NumberSeries"."resetPolicy" = 'YEARLY' THEN ${currentYear}
        ELSE "crm_NumberSeries"."currentYear"
      END,
      "updatedAt" = NOW()
    RETURNING "prefix", "resetPolicy", "currentYear", "lastNumber", "padding"
  `;

  const row = rows[0];
  if (!row) {
    throw new Error(`Failed to generate next number for series ${key}`);
  }

  return formatSeriesNumber({
    prefix: row.prefix,
    seq: row.lastNumber,
    padding: row.padding,
    year: row.currentYear,
    resetPolicy: row.resetPolicy === "NONE" ? "NONE" : "YEARLY",
  });
}

export function previewSeriesFormat(
  prefix: string,
  padding: number,
  resetPolicy: ResetPolicy,
  year: number
): string {
  return formatSeriesNumber({
    prefix,
    seq: 1,
    padding,
    year,
    resetPolicy,
  });
}
