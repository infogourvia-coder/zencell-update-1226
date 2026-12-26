import "server-only";
import { prismadb } from "@/lib/prisma";

/**
 * Checks whether a Turnstile site key is configured either in CMS settings
 * or in NEXT_PUBLIC_TURNSTILE_SITE_KEY.
 */
export async function hasTurnstileSiteKey(): Promise<boolean> {
  if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim()) {
    return true;
  }
  try {
    const settings = await prismadb.web_SiteSettings.findUnique({
      where: { key: "main" },
      select: { turnstile_site_key: true },
    });
    return Boolean(settings?.turnstile_site_key?.trim());
  } catch (err) {
    console.warn("[TURNSTILE_SETTINGS_LOOKUP_FAILED]", err);
    return false;
  }
}

/**
 * Verifies Cloudflare Turnstile token if TURNSTILE_SECRET_KEY is configured.
 * If the secret is set WITHOUT any site key anywhere (CMS or env), logs a
 * clear warning and skips blocking so legitimate enquiries are not silently dropped.
 */
export async function verifyTurnstileIfEnabled(
  token: string | null,
  ip: string
): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim();
  if (!secret) return true;

  const siteKeyPresent = await hasTurnstileSiteKey();
  if (!siteKeyPresent) {
    console.error(
      "[TURNSTILE_MISCONFIGURED] TURNSTILE_SECRET_KEY is set, but no site key is configured in CMS Site Settings or NEXT_PUBLIC_TURNSTILE_SITE_KEY. Skipping verification to avoid blocking public enquiries."
    );
    return true;
  }

  if (!token) return false;

  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ secret, response: token, remoteip: ip }),
        cache: "no-store",
      }
    );
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch (err) {
    console.error("[TURNSTILE_VERIFY_ERROR]", err);
    return false;
  }
}
