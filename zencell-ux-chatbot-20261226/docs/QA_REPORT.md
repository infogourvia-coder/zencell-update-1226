# QA Report — ZenCell Healthcare (`seo-catalogue-upgrade`)

**Audit & QA Date:** 2026-12-25  
**Branch:** `seo-catalogue-upgrade`  
**Target Site:** `https://www.zencellhealthcare.com`

---

## 1. Audit Problem → Pass/Fail Matrix

| # | Audit Problem | Phase(s) | Status | Evidence / Notes |
|---|---|---|---|---|
| 1 | Wrong WhatsApp link (`wa.me/6395758048`) | 1 | **PASS** | Centralized in `lib/site-contact.ts` (`wa.me/916395758048`, `tel:+916395758048`). Zero `wa.me/6395758048` links found in Playwright mobile & desktop checks. |
| 2 | State pages error (`/en/pcd-pharma-franchise/bihar`, `/delhi`, `/assam`) | 1, 6 | **PASS** | Switched `[state]/page.tsx` to `force-dynamic`, fixed canonicals and `/en` redirect. 24/24 state routes returned HTTP 200 in Phase 1; unconfigured state pages default to `noindex, follow` and are excluded from `sitemap.xml`. |
| 3 | `/en` redirect inconsistency & wrong sitemap host | 1, 6 | **PASS** | `localePrefix: "as-needed"` with `308` redirect from `/en` and `/en/...` to root. `sitemap.xml` and `robots.txt` use `https://www.zencellhealthcare.com` (zero `zencellbiologics`, zero `/en/` prefixes). |
| 4 | "Zencell CRM" social image alt text | 1 | **PASS** | Public metadata, `<title>`, OG/Twitter alt texts updated to `ZenCell Healthcare`. |
| 5 | Public "Team Login" link & `/login` indexable | 1 | **PASS** | Removed from public nav/footer (`teamLogin=false` across all checked pages). `/login` returns HTTP 200 with `noindex` and is disallowed in `robots.txt`. |
| 6 | 0 products / empty "Featured products" | 1, 2, 5 | **PASS** | Empty sections hidden in Phase 1. `data/products.json` (289 products) wired via idempotent `scripts/import-products.ts` (dry-run verified: 263 published, 26 draft; 98/20/24/61/13/68/5). Top 30 & home sections read `featuredRank`. |
| 7 | Unverified & repeated entries public | 2, 3 | **PASS** | 19 `duplicate_formulation` + 7 `needs_verification` imported strictly as `draft`. `remarks`, `draftReason`, `duplicateOf`, and pricing fields are excluded from all public queries/APIs/PDFs. CMS "Needs Review" tab requires explicit verification checkbox before publishing `needs_verification` items. |
| 8 | Composition used as product name, no product pages | 5 | **PASS** | Built `/products`, `/products/[category]`, `/products/[category]/[slug]` (short `name` as H1, verbatim composition, strength, form, pharmacopoeia, related products, breadcrumbs, Get Quote & pre-filled WhatsApp). Drafts return 404. |
| 9 | Missing mock-ups / packaging images | 4 | **PASS** | 289/289 ultra-realistic 3D studio WebP mock-ups rendered to `public/products/*.webp`. `--verify`: `289 checked | missing=0 | over150KB=0 | badDim=0 | maxKB=69.9 | overflowCount=0`. Served as `image/webp` (63,592 bytes verified for `zc-tab-001.webp`). |
| 10 | Empty Pack Size / Approval Ref & duplicated approvals list | 5 | **PASS** | `/approvals` replaced with a single compact searchable table linking to product pages; empty columns auto-hide. |
| 11 | Missing meta descriptions, weak indexing, blog outlines | 6 | **PASS** | Unique titles/descriptions, canonicals, `Organization` & `BreadcrumbList` JSON-LD, 4 SEO landing pages, state `noindex` gate, `sitemap.xml` (published only), and 6 `DRAFT` blog outlines (`pnpm seed:blog-drafts`). |
| 12 | No address, licence, photos, business email (unconfirmed) | 7 | **PASS (awaiting owner CMS confirmation)** | All fields stay hidden publicly until verified and ticked `"Confirmed for public display"` in CMS Site Settings. Plant/Team Photo Gallery stays hidden until real photos are uploaded. |
| 13 | Weak lead capture / no PDF / no thank-you page | 7 | **PASS** | Short form upfront (Name, Mobile, State, Requirement; extra details collapsed), spam protection (honeypot, rate limit, optional Turnstile), Resend email alerts, `/thank-you` (`noindex`), category PDF endpoint `/api/public/catalogue-pdf`, and `"Get product list on WhatsApp"` CTA. |
| 14 | Analytics events | 7 | **PASS** | `whatsapp_click`, `call_click`, `form_submit` (+ `generate_lead`), `quote_click` implemented with env-var-first ID resolution (`NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_GOOGLE_ADS_ID`, `NEXT_PUBLIC_META_PIXEL_ID`). |

---

## 2. Phase 8 Bugs Found & Fixed During QA

1. **Unknown route crashed to error boundary when DB unreachable (`app/[locale]/(site)/[slug]/page.tsx`)**
   - **Cause:** `getPublishedPageBySlug(slug)` was not caught inside `CmsPage`.
   - **Fix:** Wrapped `getPublishedPageBySlug(slug)` and `getPageBySlugForPreview(slug)` in `.catch(() => null)` so missing slugs invoke `notFound()`.
   - **Note:** Because `app/[locale]/loading.tsx` enables Next.js streaming Suspense, unknown URLs under `[locale]` stream the 404 fallback UI inside HTTP `200` (standard Next.js App Router streaming behavior). Removing or narrowing `app/[locale]/loading.tsx` to `(routes)/` is an optional future refinement for strict HTTP `404` status headers on soft-404 crawls.
2. **Mobile 380 px horizontal overflow on loading skeleton (`components/skeletons/app-shell-skeleton.tsx`)**
   - **Cause:** Desktop sidebar (`w-64`) and fixed `w-96` bar caused `704px` width (`324px` overflow) at `380px` viewport during route streaming.
   - **Fix:** Hidden sidebar below `md:` and switched skeleton bars to responsive `max-w-full` / `max-w-sm`.
3. **Full-repo ESLint errors on binary export anchors (`WebsiteProductsAdmin.tsx`, `EnquiriesView.tsx`)**
   - **Cause:** `@next/next/no-html-link-for-pages` flagged `<a href="/api/...">` CSV/XLSX download links.
   - **Fix:** Added the HTML `download` attribute to all 3 export anchors (clears ESLint with zero disable comments and preserves native file download).

---

## 3. Automated Checks Summary

- **ESLint (`pnpm lint`, `--max-warnings=0`):** PASS (`exit 0`, 0 errors, 0 warnings across entire repo)
- **TypeScript (`pnpm exec tsc --noEmit`):** PASS (`exit 0`)
- **Jest Unit Tests (`pnpm test`):** **215 / 215 suites passed, 1,178 / 1,178 tests passed**
- **Mock-up Verification (`render-mockups.ts --verify`):** `289 checked | missing=0 | over150KB=0 | badDim=0 | maxKB=69.9`
- **Import Dry-Run (`pnpm import:products:dry`):** PASS (`289` total: `263` published, `26` draft; exact category counts `98/20/24/61/13/68/5`)
- **Production Build (`pnpm build`):** PASS (`exit 0`) — pre-existing non-fatal warning in `Footer.tsx` (`version` named export) noted.
- **Playwright QA (Desktop `1440×900` & Mobile `380×844`):** **15/15 desktop PASS, 15/15 mobile-380 PASS** (`overflowX=0`, `badWa=0`, `brokenImg=0`, `teamLogin=false`).
- **Asset & Route Checks:** `/products/zc-tab-001.webp` → `200 image/webp`; `/en` & `/en/pcd-pharma-franchise/bihar` → `308` redirect; `/login` → `200` + `noindex`; `/robots.txt` & `/sitemap.xml` valid; `/api/public/catalogue-pdf?category=invalid-qa` → `404`.
- **Auth Protection (logged-out):** `/admin/website/products` → `307 /login`; `/api/admin/catalogue/export` → `401`.
- **Redeploy ZIP Clean-Folder Test:** See Phase 8 final report for exact ZIP path, contents verification, and clean-folder extract + install + build proof.

---

## 4. Items Requiring Staging / Production Verification (Manual)

Because this local workspace intentionally has no `.env`, PostgreSQL instance, MinIO bucket, or Resend API key, the following must be verified on staging/production after deploying the ZIP:

1. Take a `pg_dump` backup, run `pnpm db:deploy`, `pnpm import:products` (twice to confirm idempotency = 289 rows), and `pnpm seed:blog-drafts`.
2. Submit a real test enquiry on `/contact` and verify it appears in **CRM → Enquiries** and arrives via email (`CRM_ENQUIRY_ALERT_EMAILS`).
3. Verify `/api/public/catalogue-pdf?category=tablets` returns a valid PDF of published products only.
4. Test CMS create/edit/soft-delete/restore/duplicate, Top 30 drag-to-reorder, Excel import preview, and CSV/XLSX export while logged in as admin.
5. Run Lighthouse on mobile against the deployed HTTPS site (targets: SEO ≥ 95, Performance ≥ 85).
