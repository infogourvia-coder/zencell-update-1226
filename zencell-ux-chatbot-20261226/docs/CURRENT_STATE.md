# Current State — ZenCell Healthcare (`ZenCell_release_phase15`)

> **Phase 0 Audit Date:** 2026-12-25  
> **Scope:** Read-only architecture map, baseline verification, backup status, and problem-to-fix plan. No application code was changed in Phase 0.

---

## 1. Stack & Framework

- **Framework:** Next.js `^16.2.6` (resolved build: `16.2.11`) using App Router, `output: "standalone"`, built with Webpack (`next build --webpack` via `scripts/build.mjs`).
- **React / TypeScript:** React `19.2.4`, TypeScript `^5.9.3`.
- **Styling:** Tailwind CSS `^4.2.1` (`@tailwindcss/postcss`), Radix UI primitives, Lucide icons, Motion (`^15.0.3`), scoped public theme in `app/[locale]/(site)/site-theme.css`.
- **i18n / Routing:** `next-intl` `^4.11.1` with locales `["en", "hi"]` and `defaultLocale: "en"` (`i18n/routing.ts`). Middleware entry is `proxy.ts` (redirects bare `zencellhealthcare.com` → `https://www.zencellhealthcare.com` with HTTP 308, gates protected routes/APIs by Better Auth session cookie, delegates non-API paths to `next-intl`).
- **Package Manager & Runtime:** Node `>=22.12.0` (local: `v26.14.0`), `pnpm@11.20.0`, `git 2.56.1.windows.2`.
- **Testing & Tooling:** Jest `30.3.0`, Playwright `^1.58.2` (browser cache present at `%LOCALAPPDATA%\ms-playwright`), ESLint `^9.39.3`, Sharp `^0.35.0`, ExcelJS `^4.4.0`, `@react-pdf/renderer` `^4.3.2`, `@dnd-kit/*` already installed.

---

## 2. Database & ORM

- **ORM / DB:** Prisma `7.6.0` with PostgreSQL adapter (`@prisma/adapter-pg`), `pg`, `pgvector` extension migrations.
- **Schema:** `prisma/schema.prisma` (4,255 lines, 65 migrations under `prisma/migrations/`).
- **Key Website / Catalogue / Lead Models:**
  - `crm_Products` (lines 1773–1845): already has `sku` (unique), `name`, `slug` (unique), `generic_name`, `brand_name`, `composition`, `dosage_form`, `strength`, `pack_size`, `therapeutic_category`, `show_on_website`, `website_images`, `brochure_key`, `short_description`, `website_order`, `deletedAt`, `status` (`crm_Product_Status`), plus CRM/ERP pricing & relation fields. Missing several fields required by the plan: `packaging`, `veterinary`, `exportOnly`, `manufacturer`, `licenceRef`, `approvalDate`, `draftReason`, `duplicateOf`, `featuredRank`, `seoTitle`, `seoDescription`, `remarks` (admin-only), and admin-edit tracking (`manuallyEditedFields` or equivalent for repeatable imports).
  - `crm_ProductCategories` (lines 1756–1771): generic category table (`id`, `name`, `description`, `order`, `isActive`).
  - `web_Approvals` (lines 3072–3114): separate approval list table (`product_code`, `product_name`, `brand_name`, `generic_name`, `category`, `category_label`, `composition`, `strength`, `form`, `pack_size`, `manufacturer`, `mfg_licence_ref`, `approval_ref`, `approval_date`, `validity_date`, `approval_status`, `is_active`, `hold_reason`, `rejection_reason`, `publish_status`, `owner_verified`, `notes`, `sort_order`). No `deletedAt` soft delete; not linked to `crm_Products` slugs/pages.
  - `web_ApprovalImportLogs` (lines 3116–3134): import history log.
  - `web_SiteSettings` (lines 2311–2346): singleton (`key: "main"`) holding `brand_name`, `phone`, `whatsapp`, `email`, `address`, `gstin`, `drug_license_no`, `fssai_no`, `gtm_id`, `ga4_id`, `google_ads_id`, `meta_pixel_id`, `turnstile_site_key`, `catalogue_url`, `logo_url`, localized tagline/footer/hours, `header_menu` JSON, `footer_links` JSON, `default_og_image`.
  - `web_Pages` / `web_PageSections` / `web_PageVersions`: section-based CMS pages.
  - `web_LandingPages`: campaign landing pages (`/lp/[slug]`).
  - `web_BlogPosts`: blog posts (`DRAFT`/`PUBLISHED`, EN/HI title, SEO fields, excerpt, body, cover image).
  - `web_Faqs`, `web_Media`.
  - `crm_Enquiries` / `crm_EnquiryNotes` / `crm_EnquiryAttachments` / `crm_Territories`: leads inbox & territory checker.
  - `crm_AuditLog`: activity log (written via `lib/audit-log.ts`).

---

## 3. Auth & Security

- **Auth Library:** `better-auth` `^1.6.22` (`lib/auth.ts`) with Prisma PostgreSQL adapter, UUID IDs, 7-day sessions (`updateAge` 24h), `emailAndPassword` (`disableSignUp: true`, min 8 chars), `emailOTP` (Resend), `adminPlugin` (roles: `admin`, `manager`, `user`), and `testUtils` only when `NODE_ENV !== "production"`.
- **Server Guards:** `lib/authz/` (`requireRole`, `AuthenticationError`, `AuthorizationError`) used in `app/[locale]/(routes)/admin/layout.tsx` and server actions. `proxy.ts` gates `/dashboard`, `/crm`, `/admin`, `/campaigns`, `/reports`, `/projects`, `/documents`, `/databox`, `/employees`, `/profile`, `/emails` and protected API prefixes (`/api/crm`, `/api/reports`, `/api/upload`, `/api/campaigns`, `/api/admin`).
- **Rate Limiting:** In-memory bucket limiter in `lib/rate-limit.ts` (applied to `/api/public/enquiries`). Need to confirm/add login rate limiting in Phase 3.
- **Anti-Spam:** Honeypot field (`website_url`) + optional Cloudflare Turnstile (`lib/turnstile.ts`) on `PublicEnquiryForm` & `/api/public/enquiries`.
- **Public Auth Pages:** `app/[locale]/(auth)/login/page.tsx` and `sign-in/page.tsx`. Currently `/login` is linked publicly in `DEFAULT_FOOTER_LEGAL_LINKS` (`lib/cms-defaults.ts:23`) and lacks explicit page-level `robots: { index: false, follow: false }` metadata (though `robots.ts` disallows `/*/login`).

---

## 4. Routes Map

### Public Website (`app/[locale]/(site)/`)
- `/` (`page.tsx`) — Home (renders CMS `home` page if published, else fallback with hero, 4 category tiles, approval preview card, services, quality, workflow, featured products, quick enquiry).
- `/about`, `/quality-compliance`, `/contact`, `/privacy-policy`, `/terms`, `/disclaimer`
- `/products` (`products/page.tsx`, `products-client.tsx`) — Currently reads `crm_Products` where `show_on_website: true`. No `/products/[category]` or `/products/[category]/[slug]` routes yet.
- `/products/[slug]` (`products/[slug]/page.tsx`) — Product detail page (currently flat slug, no category segment, no image mock-up display, no WhatsApp pre-filled button).
- `/approvals` (`approvals/page.tsx`, `ApprovalsClient.tsx`) — 4 category tiles + full table + duplicate mobile card layout; always renders `Pack Size` and `Approval Ref` columns even when empty.
- `/pcd-franchise`, `/pcd-pharma-franchise`, `/pcd-pharma-franchise/[state]` (24 states in `lib/pcd-states.ts`, including `uttar-pradesh` and `uttarakhand`).
- `/third-party-manufacturing`, `/export`
- `/blog`, `/blog/[slug]`
- `/[slug]` — Dynamic CMS page catch-all (supports `?preview=1` for `admin`/`manager`).
- `/lp/pcd-pharma-franchise`, `/lp/third-party-manufacturing`, `/lp/[slug]` — Campaign landing pages.
- `/track/[token]` — Enquiry status tracker.
- SEO files: `app/sitemap.ts`, `app/robots.ts`, `app/manifest.ts`, `app/api/og/route.tsx`.

### Admin / CMS (`app/[locale]/(routes)/admin/website/`)
- `/admin/website` — Hub page.
- `/admin/website/settings` — Brand, logo, OG image, phone/WhatsApp/email/address, legal IDs, tracking IDs, header/footer menus.
- `/admin/website/approvals` — `ApprovalsAdmin.tsx` (bulk Excel upload, approve/reject/hold/activate, import logs).
- `/admin/website/products` — `WebsiteProductsAdmin.tsx` (toggle `show_on_website`, slug, order, short description, image upload, brochure key, Excel import dialog).
- `/admin/website/pages`, `/admin/website/landing-pages`, `/admin/website/blog`, `/admin/website/faqs`, `/admin/website/media`.
- `/crm/enquiries` and `/crm/enquiries/[enquiryId]` — Leads/enquiries inbox with type/source/stage filters and search (missing CSV export and explicit product/notes summary columns per Phase 3 plan).

---

## 5. Existing Imports & Data File

- **Existing Excel/CSV imports:**
  - `lib/product-import.ts` + `app/api/crm/products/template/route.ts` + `ProductExcelImportDialog`.
  - `lib/approvals.ts` + `app/api/crm/approvals/template/route.ts` + `importApprovalsFromSpreadsheet` in `actions/cms/approvals.ts`.
  - Note: Both currently create draft rows in `web_Approvals` (not unified with `crm_Products` + `data/products.json` upsert-on-`code`).
- **`products.json` verified (identical SHA-256 at both root `products.json` and `app/products.json`):**
  - **File size:** 236,311 bytes (`DC12491E5561F426D82640EB50325DEFFC67780DD9DAE0F47B67F87E6A8C8978`).
  - **Location note:** Currently at root and `app/products.json`. Plan specifies keeping it at `data/products.json` (will move/copy in Phase 2).
  - **Total items:** `289` (`263` `published`, `26` `draft`: `19` `duplicate_formulation`, `7` `needs_verification`).
  - **Categories:** `tablets`: 98, `capsules`: 20, `oral-liquids`: 24, `external-preparations`: 61, `medicated-soaps`: 13, `veterinary`: 68, `veterinary-powder`: 5 (sum = **289**).
  - **Packaging types:** `alu-alu-strip-box`: 129, `bottle-carton`: 65, `tube-carton`: 44, `bolus-strip-box`: 31, `soap-wrapper-carton`: 13, `powder-container-carton`: 6, `dropper-bottle-carton`: 1.
  - **Longest composition:** `ZC-LIQ-013` (268 chars).

---

## 6. Image Storage & Hosting

- **Object Storage:** S3-compatible MinIO via `@aws-sdk/client-s3` (`lib/minio.ts`). `POST /api/admin/media/upload` converts uploaded images to WebP (max 1600px) with `sharp` and stores them in MinIO + `web_Media`.
- **Static Public Assets (`public/`):** `zencell-logo.png`, `og.png`, `favicon.ico`, `icons/*`, `images/opengraph-image.png`, `images/site/{hero-capsule,category-tablet,category-capsule,category-ointment,category-veterinary}.webp`.
- **Hosting / Deployment:** Next.js standalone build (`output: "standalone"`). Repo includes `Dockerfile`, `docker-compose.yml`, `nixpacks.toml` (Coolify), and `HOSTINGER_DEPLOYMENT.md` (Hostinger Node.js Web App / VPS). Background jobs use Inngest (`/api/inngest`). Emails use Resend (`lib/enquiry-emails.ts`, `lib/sendmail.ts`).
- **Build Config Warning:** Next.js detected a parent `C:\Users\infog\package-lock.json` and inferred `C:\Users\infog` as workspace root (can be silenced with `outputFileTracingRoot` in a later phase if desired).

---

## 7. Baseline Verification & Backups

- **Jest Unit Tests:** `210 / 210` suites passed (`1,153` tests passed). Initially 2 suites (`__tests__/lib/currency.test.ts`, `lib/__tests__/audit-log.test.ts`) failed only because `prisma generate` had not yet been run in this extracted folder; both passed after `prisma generate`.
- **Production Build (`pnpm build`):** **Passed (exit code 0)** in 8m 21s (`prisma generate` v7.6.0 + `next build --webpack` + TypeScript in 86s + 30/30 static pages). Noted: `● /[locale]/pcd-pharma-franchise/[state]` is the only SSG route, `○ /sitemap.xml` is statically prerendered (catching `P1001` at build time when DB is unavailable, dropping products/posts), and 1 existing Webpack warning in `Footer.tsx` (`version` named export).
- **Environment Files Present:** Only `.env.example` and `.env.local.example` (no `.env` or `.env.local` in workspace).
- **Code Backup:** Created locally in `backups/` (git-ignored) excluding `node_modules`, `.next`, `.env*`, and logs; verified by test extraction.
- **Git Branch:** Repo folder had no `.git` directory (note: sibling `../ZenCell_release_phase14` has `.git`). Baseline git repository initialized locally on `ZenCell_release_phase15` (excluding secrets/build artifacts) and branch `seo-catalogue-upgrade` created.
- **Database Backup:** **Not executed locally** — no `.env`/DATABASE_URL is configured, Docker Desktop is not running, and no local PostgreSQL service or `pg_dump` is installed on this machine. A production DB dump must be taken on the host/DB provider before Phase 2 migrations/import.

---

## 8. Audit Problems → Concrete Fix Plan

| # | Audit Problem | Confirmed Root Cause in Code | Planned Fix (Phase) |
|---|---|---|---|
| 1 | Wrong WhatsApp link (`wa.me/6395758048`) | Multiple duplicated helpers (`app/[locale]/(site)/layout.tsx` `waHref`, `components/site/StickyCta.tsx`, `lib/site-floating.ts`, `lib/site-settings.ts`, `contact/page.tsx`) strip non-digits without prepending `91` for 10-digit Indian numbers. | **Phase 1:** Centralize public contact phone/WhatsApp/tel formatting into one config/helper module (reusing India `+91` normalization like `lib/whatsapp.ts` `normalizePhoneForWaMe`). Replace every site `wa.me` / `tel:` builder with it. |
| 2 | State pages error (`/en/pcd-pharma-franchise/bihar`, `/delhi`, `/assam`) | `app/[locale]/(site)/pcd-pharma-franchise/[state]/page.tsx` is the **only** SSG (`●`) route in the app; `generateStaticParams()` returns `{ state }` without `{ locale }` inside `[locale]`, and uses legacy theme classes. | **Phase 1 & 6:** Switch/align rendering and params cleanly, fix theme classes, test every one of the 24 state routes returns HTTP 200; in Phase 6 add unique content flags so only genuinely unique state pages are indexed and the rest are `noindex`. |
| 3 | `/en` redirect inconsistency | `i18n/routing.ts` uses default `localePrefix: "always"` while internal links mix bare paths (`/products`, `/contact`) and `/en/...` (`sitemap.ts`, `admin/website/page.tsx`). `sitemap.ts` & `robots.ts` also fall back to `https://zencellbiologics.com`. | **Phase 1 & 6:** Standardize `localePrefix` strategy + update `BASE` fallback in `app/sitemap.ts` and `app/robots.ts` to `https://www.zencellhealthcare.com`, align links, canonicals, and sitemap to one URL form. |
| 4 | "Zencell CRM" social image alt text | `locales/en.json` line 3 (`RootLayout.title`) and `locales/hi.json` line 3 are `"Zencell CRM"`, used directly by `app/[locale]/layout.tsx` for `<title>`, OG image alt, and Twitter image alt. | **Phase 1:** Update public site metadata/alt text (keep CRM-only labels inside internal routes). |
| 5 | Public "Team Login" link & `/login` indexing | `lib/cms-defaults.ts:23` includes `{ href: "/login", label_en: "Team Login", label_hi: "टीम लॉगिन" }` in `DEFAULT_FOOTER_LEGAL_LINKS`. `/login` lacks explicit `robots: { index: false, follow: false }` metadata. | **Phase 1:** Remove "Team Login" from `DEFAULT_FOOTER_LEGAL_LINKS` (and check DB menu fallback), add `noindex` metadata to `/login` & `/sign-in`. |
| 6 | 0 products / empty "Featured products" | `app/[locale]/(site)/page.tsx` renders "Featured products." heading + empty placeholder card when `featured.length === 0`. | **Phase 1, 2, 5:** Hide empty sections in Phase 1; import 289 products in Phase 2; power Top 30 / homepage featured section via `featuredRank` in Phase 5. |
| 7 | Unverified & repeated entries public | `web_Approvals` and `crm_Products` are disconnected; no import guard for `duplicate_formulation` (19) or `needs_verification` (7); no `draftReason`/`duplicateOf` internal isolation. | **Phase 2 & 3:** Move `products.json` to `data/products.json`, add schema fields, write repeatable `scripts/import-products` (dry-run, match on `code` + normalised composition, preserve admin edits, never auto-publish drafts, exclude internal fields from public queries/APIs), and add CMS "Needs review" tab requiring verification checkbox. |
| 8 | Composition used as product name, no product pages | `ApprovalsClient.tsx` displays `composition` as row title with no link to product detail pages; no `/products/[category]/[slug]` route; no packaging mock-ups. | **Phase 4 & 5:** Render 289 crisp 1200×1200 WebP packaging mock-ups (<150 KB) via HTML/SVG → headless Chromium (after 1-per-type sample approval); build `/products`, `/products/[category]`, `/products/[category]/[slug]`, `/top-products`, compact searchable `/approvals`, and add missing categories to home navigation. |
| 9 | Missing meta descriptions & weak indexing | No canonical URLs per page, no product OG images, no `BreadcrumbList` schema, flat sitemap, wrong domain fallback (`zencellbiologics.com`), no landing pages for Roorkee/Uttarakhand / Vet / Medicated Soaps, no blog draft outlines. | **Phase 6:** CMS-editable SEO titles/descriptions, single canonical URL per page, published-only `sitemap.xml`, `Organization` + `BreadcrumbList` JSON-LD, product OG images, 4 landing pages, state page index/noindex control, 6 draft blog outlines. |
| 10 | Empty Pack Size / Approval Ref columns | `ApprovalsClient.tsx` unconditionally renders `Pack Size` and `Approval Ref` table headers and `—` cells. | **Phase 5:** Hide empty columns automatically. |
| 11 | No address, licence, photos, business email | Footer/About/Contact only render `phone`, `whatsapp`, `email`; `address`, `drug_license_no`, `gstin` in `web_SiteSettings` are not displayed; no plant/team photo gallery. | **Phase 7:** Surface only owner-confirmed CMS company details in Footer/About/Contact, add hidden-until-uploaded photo gallery. |
| 12 | Weak lead capture | Contact forms ask many optional/required fields up front; no category PDF WhatsApp lead magnet; no `quote_click` event; `enquiry_submit` vs `form_submit` naming mismatch; no dedicated thank-you page. | **Phase 7:** Short form (name, mobile, state, requirement), category PDF export, spam protection + email notification + thank-you page, analytics events (`whatsapp_click`, `call_click`, `form_submit`, `quote_click`) driven by env IDs. |
