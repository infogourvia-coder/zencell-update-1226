import { prismadb } from "@/lib/prisma";
import { isMissingSchemaError } from "@/lib/prisma-errors";
import { cache } from "react";

import { buildTelHref, buildWhatsAppHref } from "@/lib/site-contact";

export const getPublicSiteSettings = cache(async () => {
  try {
    return await prismadb.web_SiteSettings.findUnique({ where: { key: "main" } });
  } catch (err) {
    if (isMissingSchemaError(err)) {
      console.warn("[GET_PUBLIC_SITE_SETTINGS_MIGRATION_REQUIRED]", err);
      return null;
    }
    console.error("[GET_PUBLIC_SITE_SETTINGS_ERROR]", err);
    return null;
  }
});

export function normalizeWhatsApp(v?: string | null) {
  return buildWhatsAppHref(v);
}

export function normalizeTel(v?: string | null) {
  return buildTelHref(v);
}
