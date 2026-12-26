import "server-only";
import { prismadb } from "@/lib/prisma";
import { isMissingSchemaError } from "@/lib/prisma-errors";
import {
  BUSINESS_TIMEZONE_SETTING_KEY,
  DEFAULT_BUSINESS_TIMEZONE,
  normalizeTimeZone,
} from "@/lib/business-time";

/**
 * Reads the persisted business timezone from crm_SystemSettings.
 * Falls back to Asia/Kolkata when the key is unset or the settings table is not yet migrated.
 * Real database connection/query errors propagate so callers do not mask outages.
 */
export async function getBusinessTimezone(): Promise<string> {
  try {
    const row = await prismadb.crm_SystemSettings.findUnique({
      where: { key: BUSINESS_TIMEZONE_SETTING_KEY },
      select: { value: true },
    });
    return normalizeTimeZone(row?.value);
  } catch (err) {
    if (isMissingSchemaError(err)) {
      return DEFAULT_BUSINESS_TIMEZONE;
    }
    throw err;
  }
}
