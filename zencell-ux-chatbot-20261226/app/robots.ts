import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site-contact";

const PRIVATE_PREFIXES = [
  "dashboard",
  "crm",
  "admin",
  "login",
  "sign-in",
  "pending",
  "inactive",
  "track",
  "campaigns",
  "reports",
  "projects",
  "documents",
  "databox",
  "employees",
  "profile",
  "emails",
];

export default function robots(): MetadataRoute.Robots {
  const disallow = ["/api/"];
  for (const prefix of PRIVATE_PREFIXES) {
    disallow.push(`/${prefix}`, `/${prefix}/*`, `/*/${prefix}`, `/*/${prefix}/*`);
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow,
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
