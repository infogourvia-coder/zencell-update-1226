# ZenCell Gap Analysis (Phase 0 Baseline)

Generated: 2026-12-23  
Project root: `ZenCell_hostinger_fixed/` (inside OneDrive workspace)  
Method: Static code inspection + local verification commands. **No production or local database was reachable** (Docker Desktop daemon not running, no `.env` file present). Previous reports in the repo (`FINAL_TEST_REPORT.md`, `TEST_REPORT.md`, `RELEASE_HANDOFF.md`) are treated as **unverified claims**.

Status legend:
- **Exists** — implemented and wired in code (runtime still needs DB/E2E verification where noted).
- **Partial** — scaffolding, models, or partial logic exist, but gaps vs. plan requirements remain.
- **Missing** — not present in schema, server actions, or UI.
- **Broken** — verified defect in code inspection or build/test output.

---

## High-Priority Known Problems & New Findings

| Issue | Status | Evidence / File Paths |
|---|---|---|
| Overview dashboard masks all errors as `migrationRequired: true` | **Broken** | `actions/dashboard/get-management-overview.ts` (catch returns `EMPTY_OVERVIEW` which sets `migrationRequired: true` for any error, not just `P2021`/`P2022`). |
| Overview dashboard has invalid Prisma field/enum queries hidden by `prismadb as any` | **Broken** | `actions/dashboard/get-management-overview.ts`: uses `status: "ON_HOLD"` (enum `crm_OrderStatus` has `QC_HOLD`, not `ON_HOLD`), relation `tasks` (schema relation is `order_tasks`), status `"DISPATCHED"` (not in `crm_OrderStatus`), task status `"CANCELLED"` (enum `crm_OrderTaskStatus` only has `NEW, ACCEPTED, IN_PROGRESS, BLOCKED, DONE`), and `assignee_id` in `getMyTodayTasksCount()` (schema column is `assigned_to`). These throw runtime errors swallowed as `EMPTY_OVERVIEW`. |
| Overview dashboard uses `take: 1000` caps instead of DB aggregates | **Broken** | `actions/dashboard/get-management-overview.ts` lines 174, 186, 201 (`enquiriesForMetrics`, `ordersForMetrics`, `completedTasksForStage`). Also `actions/cms/approvals.ts` line 126. |
| Build skips migrations by default | **Exists (by design)** | `scripts/build.mjs`: runs `prisma migrate deploy` only when `DATABASE_URL` is set **and** `RUN_PRISMA_MIGRATE_DEPLOY === "true"`. |
| `prisma/migrations` vs old reports mismatch | **Partial / Unverified** | `FINAL_TEST_REPORT.md` & `RELEASE_HANDOFF.md` claim Phase 7 is a draft SQL (`docs/migrations/20261221193000_phase7_orders_manufacturing.sql`), but `prisma/migrations/` actually contains `20261222120000_phase6_staff_directory` through `20261222220000_phase4_redesign_approvals`. `HOSTINGER_DEPLOYMENT.md` lists those 8 migrations as pending on production. Shadow DB `prisma migrate diff` is **NOT VERIFIED** (no running PostgreSQL/Docker). |
| `lib/audit-log.ts` enum mismatch with Prisma schema | **Broken** | `AuditAction` includes `imported`, `cancelled`, `published`, `unpublished`, `viewed`, `uploaded_public`, while Prisma `enum crm_AuditLog_Action` only defines `created, updated, deleted, restored, relation_added, relation_removed`. `AuditEntityType` also lacks `order`, `batch`, `dispatch`, `order_task`, `incoming_po`, `partner`, `whatsapp_queue`. Failures are swallowed by `catch`. |
| `lib/serialize-decimals.ts` is shallow only | **Partial** | `lib/serialize-decimals.ts` only converts top-level `Decimal` fields; nested relations/arrays with `Decimal` values are not converted. |
| Public enquiry form failure cause | **Unverified (runtime)** | Code path exists: `app/[locale]/(site)/components/PublicEnquiryForm.tsx` → `app/api/public/enquiries/route.ts` → `actions/crm/enquiries/create-enquiry.ts` → `crm_Enquiries`. Cannot reproduce locally without a running DB and `.env`. |
| `scripts/assert-local-db.sh` references old `nextcrm` DB name | **Partial** | Messages in `scripts/assert-local-db.sh` suggest `postgresql://nextcrm:nextcrm@localhost:5433/nextcrm`, while `docker-compose.dev.yml` provisions `zencell:zencell@localhost:5433/zencell`. Also `package.json` runs `sh scripts/assert-local-db.sh` (requires POSIX `sh` on Windows). |
| Legacy currency seed is EUR/USD/CZK, not INR | **Partial** | `prisma/migrations/20260404150000_add_currency_support/migration.sql` seeds `EUR`, `USD`, `CZK` with `EUR` default. |
| `lib/site-settings.ts` swallows DB errors | **Broken** | `lib/site-settings.ts` catches all errors and returns `null`. |
| CSV export lacks formula injection protection | **Broken** | `actions/reports/export-csv.ts` escapes quotes/commas/newlines but does not neutralize leading `=`, `+`, `-`, `@`, `\t`, `\r`. |
| Standalone start mismatch / OneDrive symlink note | **Partial** | `next.config.js` sets `output: "standalone"`. `HOSTINGER_DEPLOYMENT.md` mentions both `pnpm start` and `node .next/standalone/server.js`. |

---

## Phase-by-Phase Requirement Audit

### Phase 1: Database, migrations and truthful metrics

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Ordered migrations replay cleanly on empty DB | **Unverified** | `prisma/migrations/` (57 migration folders, `migration_lock.toml`). Cannot run without Docker/Postgres. Note duplicate-name history: `20260404120000_add_currency_support` (1-line stub) and `20260404150000_add_currency_support` (deletes the former from `_prisma_migrations`). |
| Overview states `ok` / `migrationRequired` / `error` | **Broken** | `actions/dashboard/get-management-overview.ts` |
| Other actions avoid hiding errors as `[]` / `0` | **Partial** | `getMyTodayTasksCount` returns `0` on any error; `lib/site-settings.ts` returns `null`; `actions/crm/orders/workflow-rules.ts` falls back on any error; `actions/crm/orders/get-orders.ts` & `tracking.ts` check `P2021`/`P2022` and rethrow others (better pattern). |
| Business timezone setting (`Asia/Kolkata`) & "today" helper | **Missing** | No timezone column/setting in `crm_SystemSettings` or shared IST date-range helper found. |
| DB counts/aggregates replacing `take: 1000` | **Broken** | `actions/dashboard/get-management-overview.ts` (3× `take: 1000`). |
| Admin system health page (DB connection + pending migrations) | **Missing** | `app/api/health/route.ts` only returns `{ status: "ok", timestamp }`. No `/admin/health` page. |
| `docs/DEPLOY_MIGRATIONS.md` | **Missing** | Only `HOSTINGER_DEPLOYMENT.md` and `docs/POSTGRESQL_MIGRATION_GUIDE.md` exist. |

### Phase 2: Public enquiry form

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Form → API → action → DB pipeline | **Exists** | `app/[locale]/(site)/components/PublicEnquiryForm.tsx`, `app/api/public/enquiries/route.ts`, `actions/crm/enquiries/create-enquiry.ts`, `lib/enquiries/server.ts`, `lib/enquiries.ts`. |
| Enquiry fields + published product selector | **Partial** | Form accepts generic `fields: FieldDef[]` and `defaultProduct`; no dynamic published-product dropdown component in `PublicEnquiryForm.tsx`. |
| Field-level errors, general error, ref ID confirmation | **Exists** | `PublicEnquiryForm.tsx` renders `formError`, `fieldErrors`, `ok.refId`, `ok.trackingUrl`. |
| Tracking page `/track/[token]` | **Exists** | `app/[locale]/track/[token]/page.tsx`, `app/api/public/enquiries/[token]/route.ts`. |
| Double-submit prevention (button + server idempotency key) | **Partial** | Client disables button while `loading`. **No** server-side idempotency key in `app/api/public/enquiries/route.ts` or `createPublicEnquiry`. |
| Duplicate detection (visible to staff, never discards) | **Exists** | `lib/enquiries/server.ts` (`findDuplicates`) attaches internal note and links existing contact/lead/account. |
| Turnstile verification | **Exists** | `lib/turnstile.ts` (checks CMS `turnstile_site_key` or `NEXT_PUBLIC_TURNSTILE_SITE_KEY`; skips if secret set without site key). |
| Rate limiting | **Partial** | `lib/rate-limit.ts` is in-memory only (`UPSTASH_REDIS_*` env vars declared but unused). |
| Non-fatal email / Inngest / audit log / follow-up task | **Exists** | `actions/crm/enquiries/create-enquiry.ts` wraps task, Inngest, duplicate note, audit log, revalidate, and email (with 5s timeout) in `try/catch`. |
| Playwright test: public submit → CRM record | **Partial** | `tests/e2e/public-phase5.spec.ts` and `tests/e2e/phase8-public.spec.ts` exist (not run in Phase 0; no DB). |

### Phase 3: Shared foundation

| Requirement | Status | File Paths / Notes |
|---|---|---|
| `AppRole` (`admin/manager/user`) & `StaffDepartment` enum | **Exists** | `prisma/schema.prisma`, `lib/authz/roles.ts`, `lib/staff.ts`. |
| Centralized permission matrix enforcing QC/QA-only quality decisions | **Partial** | `lib/authz/scopes/crm.ts` covers classic CRM entities well. **Gap:** `lib/orders/workflow.ts` (`canUserReleaseQa`) lets `admin`/`manager` bypass `QA` department; `putOrderOnQcHold` has no department check; order/batch/dispatch lack audit logs & scoped helpers. |
| Reusable mobile card/table list, status badge, confirm dialog, save/cancel bar, change history, Help drawer | **Partial** | UI primitives (`components/ui/*`), `components/modals/alert-modal.tsx`, `components/crm/audit-log/Timeline.tsx`, `components/reports/*`, `components/pwa/MobileBottomNav.tsx` exist. No shared Help drawer or standardized mobile card/table list wrapper found. |
| Configurable dropdowns & workflow stages (DB-backed, deactivate instead of delete) | **Partial** | `crm_EnquiryStages`, `crm_OrderWorkflowRules`, `crm_Opportunities_Sales_Stages`, `crm_Lead_*`, `crm_Contact_Types`, `crm_Industry_Type` exist. No unified configurable lookup system for manufacturing/QC/pipeline stages. |
| Desktop sidebar + mobile drawer grouped (CRM, Manufacturing, CMS, Campaigns, Reports) | **Partial** | `app/[locale]/(routes)/components/app-sidebar.tsx`, `menu-items/Crm.tsx`, `Administration.tsx`. **Gap:** No separate Manufacturing or CMS top-level groups; `Crm.tsx` omits links to `/crm/tasks`, `/crm/tracking`, `/crm/incoming-pos`, `/crm/messages`. |
| Concurrency-safe number series (quotation, SO, PO, GRN, batch, dispatch) | **Partial** | `Invoice_Series` exists for invoices only. Orders/enquiries/dispatches use random/timestamp suffixes (`generateUniqueRefId`, `Date.now().toString().slice(-4)`). |

### Phase 4: CRM and sales pipeline

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Enquiries, Leads, Accounts, Contacts, Opportunities, Contracts, Products, Orders, Tasks, Campaigns, Reports | **Exists** | `app/[locale]/(routes)/crm/*`, `actions/crm/*`, `app/[locale]/(routes)/campaigns/*`, `app/[locale]/(routes)/reports/*`. |
| Customers = `crm_Accounts` with customer status | **Exists** | `crm_Accounts` has `type`, `status`, `customer_type`, pharma fields (`gstin`, `drug_license_no`, `marg_party_code`). |
| Sales Orders = `crm_Orders` | **Exists** | `prisma/schema.prisma`, `actions/crm/orders/*`. |
| Full pipeline stages (list + board + mobile "Move stage") | **Partial** | `crm_Opportunities_Sales_Stages` and `lib/crm/stage-transition.ts` exist, but unified New Inquiry → Completed + Lost/Cancelled mandatory reason & mobile menu are not implemented. |
| Quotation models (header, lines, taxes, validity, revisions, PDF, statuses) | **Missing** | Only `crm_Opportunities` approval status (`NONE/PENDING/APPROVED/REJECTED`) and `Invoices` (`INVOICE/CREDIT_NOTE/PROFORMA`) exist. No Quotation model or PDF flow. |
| One-time idempotent conversions with unique source links | **Partial** | `actions/crm/targets/convert-target.ts` checks `converted_at` (non-atomic race risk). `actions/crm/orders/create-order-from-enquiry.ts` allows duplicate orders from same enquiry (`crm_Orders.source_enquiry_id` is not `@unique`). |

### Phase 5: Masters, formulations and material stock

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Extended `crm_Products` (generic name, brand, standard batch size, unit, etc.) | **Partial** | `crm_Products` has `composition`, `dosage_form`, `strength`, `pack_size`, `shelf_life`, `unit`, `mrp`, `ptr`, `hsn_code`, `schedule`. Missing `generic_name`, `brand_name`, `standard_batch_size`. |
| Versioned formulations / BOM (RM/PM lines, wastage %, Draft→Approved→Retired) | **Missing** | No models, actions, or pages. |
| UoM master & conversion factors | **Missing** | Free-text `unit` column only. |
| Supplier master & RM/PM item masters | **Missing** | Only `crm_Partners` (`THIRD_PARTY_MANUFACTURER`) and `crm_Accounts` exist; no RM/PM item master or supplier master. |
| Material lots (supplier lot, internal lot, mfg/expiry, CoA, QC status) | **Missing** | No models, actions, or pages. |
| Append-only stock ledger with row locks | **Missing** | No models, actions, or pages. |
| Excel/CSV opening-stock import | **Missing** | Only product import (`lib/product-import.ts`, `actions/crm/products/import-products.ts`) and staff/target imports exist. |

### Phase 6: Planning, procurement and incoming QC

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Production plan from confirmed SO / internal plan with BOM scaling snapshot | **Missing** | Only `crm_Orders` + `crm_OrderTasks` workflow rules exist. |
| Available approved unexpired stock, reservations, shortages | **Missing** | No stock ledger or reservation logic. |
| Purchase Requisition → Approval → PO → Goods Receipt → QC Review | **Missing** | `crm_IncomingPurchaseOrders` is for **customer** incoming POs from Gmail, not supplier procurement. |
| FEFO reservation & generate production orders once per plan line | **Missing** | Not implemented. |

### Phase 7: Material issue and batch manufacturing

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Production Order → Requisition → Issue → Consumption → Return/Reconciliation | **Missing** | No material issue or reconciliation models/actions. |
| Extend `crm_ManufacturingBatches` (unique batch_number, formula version, yield, operator, reviewer, deviations) | **Partial** | Model exists in `prisma/schema.prisma` with `@@unique([orderId, batch_number])` (**not globally unique**), required `orderId` (not optional for internal production), `planned_qty`, `produced_qty`, `mfg_date`, `exp_date`, `qc_status` (free text). |
| Configurable stages per product/dosage form reusing `crm_BatchStageProgress` | **Partial** | `crm_BatchStageProgress` exists with fixed `crm_ManufacturingStage` enum; `crm_OrderWorkflowRules` is global (not per product/dosage form). |

### Phase 8: Quality control and assurance

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Specifications with parameters & versions | **Missing** | Not implemented. |
| Incoming, in-process & finished-product inspections | **Missing** | Not implemented. |
| Deviations & CAPA | **Missing** | Not implemented. |
| QA batch disposition (Hold / Released / Rejected) with history | **Missing** | Only order-level `qa_released`, `qa_released_at`, `qa_released_by`, `qc_hold_reason` exist in `crm_Orders` (`actions/crm/orders/qa-and-dispatch.ts`). |
| Server-enforced batch-level release gate before FG / dispatch | **Broken / Missing** | `createDispatchForOrder` checks only order-level `isDispatchBlocked(order)`, not batch-level release. |

### Phase 9: Packing, finished goods, dispatch, traceability

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Packing batch linked to bulk batch (PM lots, reconciliation, artwork version) | **Missing** | Not implemented. |
| Finished goods ledger per batch | **Missing** | Not implemented. |
| Partial dispatch, over-dispatch blocked, invoice ref, delivery tracking | **Partial** | `crm_Dispatches` and `crm_DispatchItems` models exist, but `actions/crm/orders/qa-and-dispatch.ts` immediately marks the order `DELIVERED` on single dispatch and does not create `crm_DispatchItems`, check quantities, or record delivery/invoice reference. |
| Backward & forward lot traceability + printable batch history + CSV/XLSX export | **Missing** | Not implemented. |

### Phase 10: Complete CMS

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Admin CMS pages (settings, pages, landing pages, products, blog, FAQs, media, approvals) | **Exists** | `actions/cms/*`, `app/[locale]/(routes)/admin/website/*`. |
| Hard-coded content audited & moved into CMS | **Partial** | `app/[locale]/(site)/page.tsx` still contains hard-coded `trustPoints`, `categories`, `services`, `qualityPoints`, `workflowSteps` fallbacks. Full public-page audit pending Phase 10. |
| Edit → preview → publish → revalidate → unpublish | **Partial** | `web_Pages`, `web_LandingPages`, `web_BlogPosts`, `web_Faqs`, `web_PageVersions` exist. Auth-gated preview + automatic revalidation verification pending DB/Phase 10. |
| Rich-text sanitization | **Partial** | `sanitize-html` is installed in `package.json`; full usage audit pending Phase 10. |

### Phase 11: Campaigns

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Campaigns, templates, targets, target lists, steps, sends | **Exists** | `actions/campaigns/*`, `app/[locale]/(routes)/campaigns/*`, `inngest/functions/campaigns/*`. |
| Email via Resend + Inngest, unsubscribe & opt-out | **Partial** | `inngest/functions/campaigns/send-step.ts` uses `process.env.NEXTAUTH_URL` (legacy var name, not `NEXT_PUBLIC_APP_URL`) for unsubscribe URL, and instantiates `new Resend(process.env.RESEND_API_KEY)` at module load without clear "not configured" UI message. |
| WhatsApp click-to-send (`wa.me`) marked manually | **Exists** | `crm_WhatsAppQueue`, `crm_WhatsAppTemplates`, `actions/crm/whatsapp-queue.ts`, `lib/whatsapp.ts` (status `MARKED_SENT`). |
| Pause stops unsent steps | **Exists (code)** | `actions/campaigns/pause-campaign.ts` sets `status: "paused"`; `send-step.ts` checks `campaign.status === "paused"`. |
| Lead attribution & conversion report | **Partial** | `crm_Opportunities.campaign` exists; full campaign-to-enquiry-to-order attribution report not verified. |

### Phase 12: Dashboards and reports

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Reports routes & export | **Exists / Partial** | `app/[locale]/(routes)/reports/*`, `actions/reports/*`. `export-csv.ts` lacks CSV formula injection protection. |
| Live manufacturing/QC/stock/dispatch metrics | **Missing / Broken** | `get-management-overview.ts` has broken field/enum references & `take: 1000` caps. Stock/QC/FG/dispatch metrics depend on Phases 5–9. |
| Business timezone filters & drill-down links matching counts | **Missing** | Not implemented. |
| Multi-currency aggregation guard | **Unverified** | Needs audit in Phase 12. |

### Phase 13: Mobile quality and built-in guides

| Requirement | Status | File Paths / Notes |
|---|---|---|
| PWA bottom nav / responsive layout | **Partial** | `components/pwa/*` exist; Playwright checks across 360/390/768/1440px not run. |
| Per-tab Help/Guide drawer + `docs/USER_GUIDE.md` | **Missing** | Not implemented. |

### Phase 14: End-to-end testing and Hostinger release

| Requirement | Status | File Paths / Notes |
|---|---|---|
| Full E2E flow (Website Inquiry → Dispatch Completion) | **Missing** | Depends on Phases 2–9. |
| `.env.example`, `HOSTINGER_DEPLOYMENT.md`, `Dockerfile`, `docker-compose.yml` | **Exists (needs final update)** | Present in repo root; needs Hostinger plan limit verification and Phase 1–13 env/migration updates in Phase 14. |

---

## Local Verification Baseline (Phase 0)

Commands executed in `ZenCell_hostinger_fixed/` on 2026-12-23:
- `node -v`: `v26.14.0`
- `pnpm -v`: `11.20.0`
- `pnpm install --frozen-lockfile`: **PASS** (`Already up to date`, 1s)
- `pnpm db:up` / `pnpm db:migrate`: **NOT VERIFIED / BLOCKED** (Docker Desktop daemon not running; no `.env` file; no local PostgreSQL service).
- `prisma migrate diff` (shadow DB): **NOT VERIFIED / BLOCKED** (requires running PostgreSQL).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit code 0).
- `pnpm exec tsc --noEmit` (after `prisma generate`): **PASS** (exit code 0, zero errors).
- `pnpm test` (after `prisma generate`): **PASS** (`Test Suites: 193 passed, 193 total`, `Tests: 1048 passed, 1048 total`, `148.763 s`, exit code 0). *Note: before `prisma generate`, 2 suites (`__tests__/lib/currency.test.ts`, `lib/__tests__/audit-log.test.ts`) failed with `Cannot find module '.prisma/client/default'`.*
- `pnpm build` (with `DATABASE_URL`, `DIRECT_URL`, and `RUN_PRISMA_MIGRATE_DEPLOY` unset): **PASS** (exit code 0, Prisma Client v7.6.0 generated, migrations skipped, 28/28 static pages generated, standalone trace collection completed). Warnings observed:
  - `Footer.tsx`: named export `version` import warning from default-exporting module.
  - `Next.js`: multiple lockfiles warning (`C:\Users\infog\package-lock.json` vs `pnpm-workspace.yaml`).
  - `metadataBase` property not set warning.
  - `sitemap.xml` logged `P1001` (`Can't reach database server at 127.0.0.1:5432`) because DB was unset/stopped.
  - Browserslist data 10 months old warning.
