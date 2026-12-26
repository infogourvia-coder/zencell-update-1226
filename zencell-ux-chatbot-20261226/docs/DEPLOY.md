# Deployment Guide — ZenCell Healthcare (`seo-catalogue-upgrade`)

This guide covers deploying the Phase 0–8 redeploy package (`release/zencell-redeploy-YYYYMMDD.zip`) to production or staging on a Node.js host (Hostinger, VPS, Coolify, or Docker).

---

## 1. Prerequisites

- **Node.js:** `>= 22.12.0`
- **pnpm:** `>= 10.0.0` (repo pins `pnpm@11.20.0`)
- **PostgreSQL:** PostgreSQL with `pgvector` extension enabled
- **S3-compatible object storage:** MinIO / Cloudflare R2 / AWS S3 / Supabase Storage S3 (for CMS media & real plant/team photo uploads)
- **Email provider:** Resend account with verified sender domain (for enquiry confirmation & staff alert emails)

---

## 2. Environment Variables

Copy `.env.example` to `.env` (private on the server — **never commit `.env` or include it in ZIPs**).

### Required
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (with `pgvector` enabled) |
| `BETTER_AUTH_SECRET` | Random secret (`openssl rand -base64 32`) |
| `BETTER_AUTH_URL` | Public base URL (`https://www.zencellhealthcare.com`) |
| `NEXT_PUBLIC_APP_URL` | Public base URL (`https://www.zencellhealthcare.com`) |
| `NEXT_PUBLIC_APP_NAME` | `"Zencell Healthcare"` |
| `EMAIL_ENCRYPTION_KEY` | 64-char hex (`openssl rand -hex 32`) |
| `EMAIL_FROM` | Verified transactional sender (`Zencell Healthcare <no-reply@zencellhealthcare.com>`) |
| `RESEND_API_KEY` | Resend API key |
| `RESEND_FROM_EMAIL` | Verified sender email |
| `MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET`, `NEXT_PUBLIC_MINIO_ENDPOINT` | S3-compatible media storage |
| `INNGEST_ID`, `INNGEST_APP_NAME`, `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY` | Background jobs & crons (`/api/inngest`) |

### Recommended for Phase 7 Trust, Anti-Spam & Analytics
| Variable | Purpose |
|---|---|
| `CRM_ENQUIRY_ALERT_EMAILS` | Comma-separated staff email(s) notified on every new lead |
| `TURNSTILE_SECRET_KEY` + `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Cloudflare Turnstile human verification (set **both** or leave **both** unset) |
| `NEXT_PUBLIC_GTM_ID` | Google Tag Manager container ID (takes priority over CMS value) |
| `NEXT_PUBLIC_GA4_ID` | Google Analytics 4 measurement ID |
| `NEXT_PUBLIC_GOOGLE_ADS_ID` | Google Ads conversion ID |
| `NEXT_PUBLIC_META_PIXEL_ID` | Meta Pixel ID |

---

## 3. Back Up the Production Database FIRST

**Always take a full database backup before applying migrations or running imports:**

```bash
pg_dump "$DATABASE_URL" --format=custom --no-owner --no-acl -f "zencell-backup-$(date +%Y%m%d-%H%M).dump"
```

Verify the backup file is non-empty before proceeding.

---

## 4. Install Dependencies & Apply Database Migrations

```bash
pnpm install --frozen-lockfile
pnpm exec prisma generate
pnpm db:deploy
```

New migrations added in this release:
- `prisma/migrations/20261225090000_phase2_catalogue_fields/migration.sql` (catalogue fields on `crm_Products`)
- `prisma/migrations/20261225110000_phase3_cms_content/migration.sql` (`category_content`, `state_content`, `confirmed_fields` on `web_SiteSettings`)

> Keep `RUN_PRISMA_MIGRATE_DEPLOY` unset during routine builds so builds never mutate production data implicitly.

---

## 5. Import Approved Catalogue & Blog Draft Outlines

Always run the **dry-run** first:

```bash
pnpm import:products:dry
```

Verify expected totals from `data/products.json`:
- **289 total rows**: **263 `published`**, **26 `draft`** (`19` repeated formulations, `7` needing verification)
- Categories: Tablets `98`, Capsules `20`, Oral Liquids `24`, External Preparations `61`, Medicated Soaps `13`, Veterinary `68`, Veterinary Powder `5`

Then execute the idempotent import:

```bash
pnpm import:products
```

Re-running `pnpm import:products` matches on `code`, skips fields an admin edited manually (`manuallyEditedFields`), never auto-publishes drafts, and leaves total rows at **289**.

Optionally seed the **6 draft** blog outlines (zero invented facts; remain `DRAFT` until reviewed and published in CMS):

```bash
pnpm seed:blog-drafts
```

---

## 6. Build & Start

```bash
pnpm build
pnpm start
```

If using Docker/standalone output (`output: "standalone"`):
- Ensure `public/` (including all 289 `public/products/*.webp` packaging mock-ups) is copied alongside `.next/standalone`.
- Health check endpoint: `GET /api/health`

---

## 7. Post-Deploy Manual Checklist (Owner Tasks)

1. Sign in at `/login` (noindex) and open **Admin → Website → Site Settings**.
2. Confirm real company values and tick **"Confirmed for public display"** for each verified field:
   - Plant address (`Khasra No. 51, Nasrullapur Khelpur, Bhagwanpur, Roorkee, Haridwar, Uttarakhand 247661`)
   - Drug licence numbers (`Form-25 (3/UA/2025), Form-28 (3/UA/SC/P-2025)`)
   - GSTIN (once provided)
   - Business email (`info@zencellhealthcare.com`, once created)
3. Upload real plant/team photos in **Plant & Team Photo Gallery** (section stays hidden until uploaded).
4. Review the **26 drafts** under **Admin → Website → Products → Needs Review** (verify the 7 flagged products against approval letters before publishing).
5. Review the **6 draft blog outlines** under **Admin → Website → Blog**.
6. Submit a test enquiry on `/contact` and confirm it arrives in **CRM → Enquiries** and by email (`CRM_ENQUIRY_ALERT_EMAILS`).
7. Test `/api/public/catalogue-pdf?category=tablets` and confirm the PDF lists published products only.
8. Verify `/sitemap.xml` in **Google Search Console**, and set up Google Business Profile, Analytics, IndiaMART, and TradeIndia.
9. Confirm which products may be displayed publicly under applicable drug advertising rules.

---

## 8. Rollback Procedure

1. **Application rollback:** Redeploy the previous release archive or git tag, then run `pnpm install --frozen-lockfile && pnpm build && pnpm start`.
2. **Database rollback:** If a migration or import needs reverting, restore from the pre-deploy `pg_dump`:
   ```bash
   pg_restore --clean --if-exists --no-owner --no-acl -d "$DATABASE_URL" zencell-backup-YYYYMMDD-HHMM.dump
   ```
3. **Mock-up images:** All 289 static images live in `public/products/*.webp`; re-render anytime with:
   ```bash
   pnpm exec tsx scripts/render-mockups.ts --all
   pnpm exec tsx scripts/render-mockups.ts --verify
   ```
