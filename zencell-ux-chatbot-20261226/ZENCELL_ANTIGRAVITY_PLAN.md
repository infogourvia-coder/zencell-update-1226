# Zencell Healthcare — Website Fix & Organic Lead Plan (for Antigravity)

**Site:** https://www.zencellhealthcare.com (appears to be Next.js; confirm in Phase 0)
**Data file:** `products.json` (289 approved products). Keep it at `data/products.json` in the project.
**Goal:** fix all audit problems, publish the approved catalogue with packaging mock-ups, give the CMS full control, and output a redeploy ZIP.

## Rules for the agent (apply to every phase)

1. Work on the **existing** project. Do not rebuild it or change the stack.
2. Do one phase at a time. At the end of each: run build and tests, list changed files, report, and **wait for my approval**.
3. Never invent facts: no certificates, GST, licence numbers, years, client counts, reviews, prices or brand names. If something is missing, ask.
4. Copy composition text **exactly** from `products.json`. Do not correct, shorten or rewrite it.
5. Add no medical claims, dosage advice or "cures" text to product pages.
6. Never commit or zip secrets (`.env*`). Back up the database before any migration or import.
7. Imports must be repeatable: match on `code`, update instead of duplicating, and never overwrite fields an admin edited by hand.

---

## Phase 0 — Study and backup (no code changes)

- Map the framework, routes, database, auth, existing CMS/admin, existing Excel import, image storage and hosting.
- Back up code and database. Create branch `seo-catalogue-upgrade`.
- Write `docs/CURRENT_STATE.md`, including how each problem below will be fixed.

**Done when:** project builds locally and the backup restores.

## Phase 1 — Urgent bugs

- Replace every `wa.me/6395758048` with `wa.me/916395758048` (one config value). Use `tel:+916395758048`.
- Fix server errors on state pages (seen on `/en/pcd-pharma-franchise/bihar`, `/delhi`, `/assam`). Test every state route.
- Fix the `/en` redirect so links, canonical URLs and sitemap use one URL form.
- Replace the "Zencell CRM" social image alt text.
- Hide "Featured products" and empty sections until data exists.
- Remove the public "Team Login" link; keep `/login`, set it `noindex`.

**Done when:** all public links return 200 and WhatsApp opens the right number on a phone.

## Phase 2 — Database and import

Product fields: `code` (unique), `name`, `slug` (unique), `generic`, `strength`, `composition`, `form`, `category`, `packaging`, `veterinary`, `exportOnly`, `manufacturer`, `licenceRef`, `approvalDate`, `status` (draft/published), `draftReason`, `duplicateOf`, `featuredRank`, `image`, `brandName` (empty), `packSize` (empty), `seoTitle`, `seoDescription`, `remarks` (admin only), `deletedAt`.

- Write `scripts/import-products` with a dry-run that prints created / updated / skipped.
- Match existing site records to `products.json` by normalised composition so nothing appears twice.
- Import result must be:

| Category | Total rows |
|---|---|
| Tablets | 98 |
| Capsules | 20 |
| Oral Liquids | 24 |
| External Preparations | 61 |
| Medicated Soaps | 13 |
| Veterinary | 68 |
| Veterinary Powder | 5 |
| **Total** | **289** |

- **263 are `published`, 26 are `draft`** (19 repeated formulations, 7 needing verification). Never auto-publish a draft.
- `remarks`, `draftReason` and `duplicateOf` must never reach public pages or APIs.

**Done when:** running the import twice still gives exactly 289 records.

## Phase 3 — CMS: add, edit, delete

- Product list with search, category and status filters, pagination.
- Add, edit, **delete** (soft delete with confirmation), restore, duplicate.
- Bulk publish, unpublish, delete.
- "Needs review" tab for the 26 drafts, showing the reason. Publishing a `needs_verification` item requires ticking "Verified against approval letter".
- Featured toggle and drag-to-reorder for Top 30.
- Image replace and "Regenerate mock-up" button.
- Edit SEO title, description, category text, state page text and company details.
- Excel/CSV import preview and export.
- Leads inbox: source page, product, status, notes, CSV export.
- Admin routes protected on the server, with rate-limited login and an activity log.

**Done when:** every action works, survives a refresh, and is blocked for logged-out users.

## Phase 4 — Packaging mock-ups

**Method:** render with code (HTML/SVG template → headless Chromium → WebP). **Do not use an AI image generator to draw text**: it misspells compositions and strengths. AI may be used only for a blank background texture.

| `packaging` | Scene |
|---|---|
| alu-alu-strip-box | Silver alu-alu blister strip + 3D carton |
| bolus-strip-box | Large bolus foil strip + 3D carton |
| bottle-carton | Bottle + 3D carton |
| dropper-bottle-carton | Dropper bottle + 3D carton |
| tube-carton | Tube + 3D carton |
| soap-wrapper-carton | Wrapped soap + 3D carton |
| powder-container-carton | Jar or pouch + 3D carton |

Alu-alu is used only for tablets and capsules.

**Printed on the box (and matching on the foil/label):**
- Large: **BRAND NAME** (literal placeholder; never a real or made-up brand)
- Exact `composition` (auto-fit, no clipping)
- Dosage form
- **Mfg. by: Zencell Healthcare Pvt. Ltd.**
- `For Veterinary Use Only — Not for Human Use` when `veterinary`
- `For Export Only` when `exportOnly`
- `Sample Mock-up — Not for Sale`
- No batch number, price, expiry, barcode, certification logo or pack quantity.

**Page caption:** "Illustrative packaging. We can deliver this formulation under your brand name. Final pack design and availability are confirmed at order."

- Files: `public/products/<code>.webp`, 1200×1200, under 150 KB. Alt text: "`<name>` packaging mock-up by Zencell Healthcare".
- One colour theme per category.
- First render **one sample per packaging type and show me for approval**. Then batch all 289.
- Test the longest composition (268 characters). Fail the build on text overflow.

**Done when:** 289 images exist and a script confirms each has a file and no overflow.

## Phase 5 — Categories, product pages, Top 30

- `/products`: all 7 categories with counts, search, filter, pagination.
- `/products/[category]`: unique H1, short intro, product cards.
- `/products/[category]/[slug]`: image, short product **name** as H1 (not the composition), composition, strength, form, pharmacopoeia, related products, breadcrumbs, "Get Quote" and WhatsApp with the product pre-filled.
- `/top-products` and the homepage section use `featuredRank`. The 30 pre-selected items are a **suggested list, not sales data**; admin can change them.
- Replace the long `/approvals` table with a compact searchable list linking to product pages. Remove the duplicated card list. Hide columns that are empty (Pack Size, Approval Ref).
- Add External Preparations, Oral Liquids and Medicated Soaps to home navigation.

**Done when:** every published product has a working page and drafts return 404.

## Phase 6 — Technical SEO

- Unique title and meta description on every page (templates, editable in CMS).
- One canonical URL per page, `sitemap.xml` (published pages only), `robots.txt`.
- Organization and BreadcrumbList structured data. No fake price or rating schema.
- Open Graph image per product.
- Landing pages: third-party manufacturing (Roorkee/Uttarakhand), veterinary third-party manufacturing, veterinary PCD franchise, medicated soap manufacturing.
- State pages: index only those with genuinely unique content; set the rest `noindex`. Include Uttarakhand and Uttar Pradesh.
- Blog managed in CMS with 6 **draft** outlines for my review.
- Performance targets on mobile: Lighthouse SEO ≥ 95, Performance ≥ 85.

## Phase 7 — Trust and lead capture

- Footer, About and Contact: company name, plant address, licences, GST, business email. Show only fields I have confirmed in CMS.
- Address and licences to confirm: Khasra No. 51, Nasrullapur Khelpur, Bhagwanpur, Roorkee, Haridwar, Uttarakhand 247661; Form-25 (3/UA/2025), Form-28 (3/UA/SC/P-2025).
- Photo gallery for real plant/team photos; hidden until uploaded.
- Short form: name, mobile, state, requirement. Other fields optional.
- "Get product list on WhatsApp" with a category PDF of published products.
- Spam protection, email notification on each lead, thank-you page.
- Analytics events: `whatsapp_click`, `call_click`, `form_submit`, `quote_click`. IDs from environment variables.

**Done when:** a test lead arrives in the CMS and by email.

## Phase 8 — QA and redeploy ZIP

- Test mobile (380 px) and desktop: links, forms, CMS actions, images, 404s, sitemap.
- Run lint, type check, tests and production build.
- Write `docs/DEPLOY.md` (environment variables, database migration, import command, build, start, rollback) and `docs/QA_REPORT.md` (pass/fail per audit problem).
- Create `release/zencell-redeploy-YYYYMMDD.zip` with source, lock file, `public/`, migrations, `data/products.json`, scripts, docs and `.env.example`.
- Exclude `node_modules`, `.next`, `.git`, `.env*` (except `.env.example`), database dumps and logs.
- Unzip into an empty folder, install and build to prove it works.

## Audit problem → phase

| Problem | Phase |
|---|---|
| Wrong WhatsApp link | 1 |
| State pages error | 1, 6 |
| 0 products / empty featured | 2, 5 |
| Unverified and repeated entries public | 2, 3 |
| Composition used as product name, no product pages | 5 |
| Missing meta descriptions, wrong alt text | 1, 6 |
| Weak indexing | 6 + Search Console |
| No address, licence, photos, business email | 7 + my inputs |
| Empty Pack Size / Approval Ref | 5 |
| Weak lead capture | 7 |

## My manual tasks (the agent cannot do these)

- [ ] Verify the 7 flagged products against approval letters.
- [ ] Confirm which products may be shown publicly, under the applicable drug advertising rules.
- [ ] Provide GST, photos, certificates (only real ones) and create `info@zencellhealthcare.com`.
- [ ] Deploy the ZIP, then submit the sitemap in Google Search Console.
- [ ] Set up Google Business Profile, Analytics, IndiaMART and TradeIndia.
