import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  // A list of all locales that are supported
  locales: ["en", "hi"],

  // Used when no locale matches
  defaultLocale: "en",

  // Serve English at canonical root paths (e.g. /products), Hindi at /hi/...
  localePrefix: "as-needed",
  localeDetection: false,
  localeCookie: false,
});
