# ZenCell Build Progress

## Current Status
- **Completed phases:**
  - Phase 0 (Baseline and audit)
  - Phase 1 (Database, migrations and truthful metrics) — live DB checks pending Docker/local `.env`
  - Phase 2 (Public enquiry form) — live DB reproduction & Playwright E2E pending Docker/local `.env` + owner production log
  - Phase 3 (Shared foundation) — live DB migration replay pending Docker/local `.env`
  - Phase 4 (CRM and sales pipeline) — quotations, revisions, PDF, pipeline board/list with mobile Move stage menu, one-time unique conversions, customers view, follow-ups view complete; live DB migration replay pending Docker/local `.env`
  - Phase 5 (Masters, formulations and material stock) — product extensions, UoM/supplier/RM/PM masters, versioned read-only approved formulations/BOM with strict QA approval, material lots, append-only stock ledger with row locks, opening-stock CSV/XLSX preview & commit complete; live DB migration replay and concurrency test pending Docker/local `.env`
  - Phase 6 (Planning, procurement and incoming QC) — production plans with immutable scaled requirement snapshots from APPROVED formulas, separate approved-unexpired stock vs QC-pending vs open PO shortage view, FEFO row-locked reservations, once-per-plan-line production orders, PR → Approval → PO → Partial GRN → strict QC-department incoming review complete; live DB migration replay pending Docker/local `.env`
  - Phase 7 (Material issue and batch manufacturing) — MR → Review → lot-level partial issue (server-blocking expired/HOLD/REJECTED/QC_PENDING lots) → return/wastage/variance reconciliation, `crm_ManufacturingBatches` safely extended with optional `orderId` and global unique `batch_number` (with duplicate pre-check guard), configurable stage configs & in-process checks reusing `crm_BatchStageProgress` complete; live DB migration replay pending Docker/local `.env`
  - Phase 8 (Quality control and assurance) — staff-entered versioned specs, incoming/in-process/finished-product inspections, deviations/CAPA with owner/due date & QA closure review, strict QA batch disposition (`HOLD`/`RELEASED`/`REJECTED`) with immutable history, and server-side batch-level dispatch gate preventing order-level `qa_released` bypass complete; live DB migration replay pending Docker/local `.env`
  - Phase 9 (Packing, finished goods, dispatch, traceability) — packing batches linked to bulk batches & PM lots, append-only FG ledger (strictly admitting only QA `RELEASED` batches), SO allocation, partial dispatch blocking over-dispatch & unreleased/rejected batches, invoice/transporter/tracking/delivery dates, backward/forward traceability with CSV (formula-injection safe) / XLSX export & printable batch history complete; live DB migration replay pending Docker/local `.env`
  - Phase 10 (Complete CMS) — public route audit (`docs/CMS_AUDIT.md`), rich-text HTML & URL sanitizer wired into pages and blog posts, active-user check on authorized-only previews (pages + blog posts), admin-only delete actions, and immediate `/en`, `/hi`, layout & `/sitemap.xml` revalidation on publish/unpublish/delete complete; live edit→preview→publish→unpublish browser check pending Docker/local `.env`
  - Phase 11 (Campaigns) — config-status helper replacing legacy `NEXTAUTH_URL`, guarded Resend runtime init & mid-run pause re-check in `send-step.ts`, `resumeCampaign`, not-configured check in `sendCampaignNow`, missing-key banner & truthful WhatsApp click-to-send note on Campaigns page complete; live Resend/Inngest webhook test pending keys & DB
  - Phase 12 (Dashboards and reports) — CSV formula-injection neutralization in `actions/reports/export-csv.ts`, multi-currency-separated executive metric helpers, live count/aggregate action (`getExecutiveOperationsReport`) across CRM/planning/batch/shortage/QC/QA/FG/dispatch KPIs, formula-safe CSV & `exceljs` XLSX export route, mobile-first `/[locale]/reports/operations` page with business-timezone date filters & drill-down links, and Reports nav link complete; live DB drill-down verification pending Docker/local `.env`
  - Phase 13 (Mobile quality and built-in guides) — centralized `TAB_HELP_GUIDES` & `MAJOR_TAB_ROUTES`, `HelpDrawer` added to Enquiries, Sales Orders, Department Tasks, Campaigns, and System Health (19 major screens now have built-in help), Playwright responsive overflow spec (`tests/e2e/phase13-mobile-responsive.spec.ts`) for 360/390/768/1440px, `docs/USER_GUIDE.md` end-to-end & tab-by-tab guide, and guide coverage tests complete; live Playwright execution pending running app/DB
  - Phase 14 (End-to-end testing and Hostinger release) — full lifecycle domain test suite (`__tests__/phase14/e2e-full-lifecycle-logic.test.ts`), updated `.env.example`, updated `HOSTINGER_DEPLOYMENT.md` (with verified Hostinger Node.js Web App limits and all 16 pending migrations), `docs/RELEASE_SUMMARY.md`, full 209/209 Jest suite PASS (`1,134/1,134` tests), and clean release ZIP packaged without `node_modules`, `.next`, `.env`, or DB dumps
- **Next phase:** All planned phases (0–14) complete — ready for owner staging DB replay, production configuration, and Hostinger deployment.
- **Updated:** 2026-12-23

## Phase 14 Summary
- **End-to-end lifecycle test:** Added `__tests__/phase14/e2e-full-lifecycle-logic.test.ts` exercising `Inquiry → Quotation → Multi-currency → BOM Scaling → QC Pending Shortage → PO/Partial GRN → Strict QC/QA Auth → FEFO Reservation → Ledger (no negative stock) → Yield & Reconciliation → Batch QA Dispatch Gate → FG Ledger → Partial Dispatch → Formula-Safe CSV` using `TEST-` data.
- **Fixed 4 Jest regressions caught by the full 209-suite run:**
  - `__tests__/phase14/e2e-full-lifecycle-logic.test.ts`: verified pre-discount `subtotal` (`25500.00`) + `discount_total` (`1275.00`) + `tax_total` (`2907.00`) = `grand_total` (`27132.00`).
  - `__tests__/cms/phase4-cms-editing.test.ts`: added `users.findUnique` mock returning `{ active: true }` for Phase 10's active-user guard.
  - `actions/campaigns/__tests__/send-campaign-now-scope.test.ts`: supplied test Resend/Inngest/URL env vars for Phase 11's runtime config check.
  - `actions/campaigns/__tests__/pause-campaign-scope.test.ts`: mocked `next/cache` `revalidatePath`.
- **Deployment deliverables:** Updated `.env.example` (no secrets), updated `HOSTINGER_DEPLOYMENT.md` (Node 22+, `pnpm@11.20.0`, standalone copy commands, verified Hostinger Node.js Web App limits, all 16 pending migrations including Phase 7 duplicate `batch_number` guard, post-deploy checklist, troubleshooting, rollback), created `docs/RELEASE_SUMMARY.md`, and packaged `ZenCell_release_phase14.zip`.

## Phase 14 Verification Results (2026-12-23)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages; pre-existing warnings only).
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0, zero warnings).
- `pnpm test` (full suite): **PASS** (`209/209` test suites, `1,134/1,134` tests passed, exit 0).
- Live PostgreSQL migration replay (65 migrations), `prisma migrate diff`, live row-lock concurrency tests, live Playwright E2E, and production enquiry form root cause: **NOT VERIFIED** — Docker Desktop daemon stopped and no `.env` / running DB or sanitized production error log available.

## Phase 13 Summary
- **Centralized guide registry:** Added `lib/guides/tab-guides.ts` (`TAB_HELP_GUIDES` with plain-language purpose, users, required info, create/edit steps, statuses, next step, and receiving module; `MAJOR_TAB_ROUTES` covering 21 key CRM/ERP/Campaigns/Reports/Admin routes).
- **Built-in HelpDrawer coverage (19 major screens):** Added `HelpDrawer` to `/crm/enquiries`, `/crm/orders`, `/crm/tasks`, `/campaigns`, and `/admin/health` (joining `/admin/config`, `/crm/customers`, `/crm/follow-ups`, `/crm/pipeline`, `/crm/quotations`, `/erp/masters`, `/erp/formulations`, `/erp/inventory`, `/erp/planning`, `/erp/procurement`, `/erp/batches`, `/erp/quality`, `/erp/dispatch`, and `/reports/operations`).
- **Responsive Playwright spec:** Added `tests/e2e/phase13-mobile-responsive.spec.ts` checking horizontal overflow (`<= 2px`) and reachable Help button across 360px, 390px, 768px, and 1440px viewports (plus public `/en/contact` check).
- **User documentation:** Created `docs/USER_GUIDE.md` with the complete end-to-end workflow diagram, tab-by-tab reference, strict role/department quality rules, and mobile usage tips.
- **Tests:** Added `__tests__/phase13/guides-coverage.test.ts` (2 tests). Fixed two-argument Jest `expect()` calls caught during `tsc --noEmit`.

## Phase 13 Verification Results (2026-12-23)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages; pre-existing warnings only).
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors — after fixing `expect()` args in `guides-coverage.test.ts`).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0, zero warnings).
- `pnpm exec jest __tests__/phase13/guides-coverage.test.ts`: **PASS** (`2/2` tests). Full Jest suite was not re-executed in Phase 13.
- Live Playwright execution of `tests/e2e/phase13-mobile-responsive.spec.ts` across 360/390/768/1440px: **NOT VERIFIED** — Docker Desktop daemon stopped and no `.env` / running app server available.

## Phase 12 Summary
- **CSV injection fix:** Updated `actions/reports/export-csv.ts` to route headers and cells through `neutralizeCsvCell` (from `lib/erp/fg-traceability.ts`).
- **Helpers:** Added `lib/reports/executive-metrics.ts` (`groupCurrencyTotals` keeping currencies strictly separated using `Decimal`, `resolveBusinessDateRange` using business timezone default `Asia/Kolkata`, `METRIC_DRILLDOWN_ROUTES`).
- **Server action & export:**
  - `actions/reports/executive-dashboard.ts` (`getExecutiveOperationsReport`) — live database counts/aggregates across all 15 KPIs (`todayEnquiries`, `newLeads`, `pipelineValue`, `confirmedOrders`, `pendingQuotations`, `productionPlanned`, `productionInProgress`, `batchCompletion`, `rmShortages`, `pmShortages`, `pendingQc`, `pendingQaRelease`, `finishedGoodsBatches`, `pendingDispatch`, `completedDispatch`), with distinct `ok | migrationRequired | error` states. Fixed `Map` iteration for TS target compatibility via `Array.from(requiredByMat.entries())`.
  - `app/api/reports/operations/export/route.ts` — authenticated formula-safe CSV and `exceljs` XLSX export.
- **UI & navigation:** Added `/[locale]/reports/operations/page.tsx` with `HelpDrawer`, range filter links (`today`, `7d`, `30d`, `all`), CSV/XLSX downloads, currency breakdowns, and matching drill-down cards; linked in `Reports.tsx`.
- **Tests:** Added `__tests__/phase12/reports-metrics-csv.test.ts` (4 tests).

## Phase 12 Verification Results (2026-12-23)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages, `/[locale]/reports/operations` and `/api/reports/operations/export` compiled; pre-existing warnings only).
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0, zero warnings).
- `pnpm exec jest __tests__/phase12/reports-metrics-csv.test.ts`: **PASS** (`4/4` tests). Full Jest suite was not re-executed in Phase 12.
- Live PostgreSQL metric-vs-drill-down browser checks and XLSX download verification: **NOT VERIFIED** — Docker Desktop daemon stopped and no `.env` / local PostgreSQL available.

## Phase 11 Summary
- **Config helper:** Added `lib/campaigns/config-status.ts` (`getCampaignConfigStatus`, `resolveAppBaseUrl` preferring `NEXT_PUBLIC_APP_URL` over legacy `NEXTAUTH_URL`, `WHATSAPP_MODE = "CLICK_TO_SEND_MANUAL"`, `REAL_PROVIDER_DELIVERY_EVENTS`).
- **Inngest & actions hardened:**
  - `inngest/functions/campaigns/send-step.ts`: checks `getCampaignConfigStatus()` at runtime (marks send record `failed` with clear `"Not configured"` reason when Resend keys are missing), uses `resolveAppBaseUrl()` for unsubscribe links, re-checks `campaign.status === "paused"` right before `resend.emails.send(...)`, and sets status to `"sent"` (provider accepted — `"delivered"` comes strictly from real Resend webhook events).
  - `actions/campaigns/pause-campaign.ts`: added `resumeCampaign` (paused-only guard) and path revalidation on both pause & resume.
  - `actions/campaigns/send-campaign-now.ts`: blocks starting a campaign when Resend keys are missing instead of leaving it stuck in `"sending"`.
- **UI:** Updated `app/[locale]/(routes)/campaigns/page.tsx` with a clear `"Not configured"` banner listing missing keys and a truthful note that WhatsApp stays click-to-send (`wa.me`, marked sent manually — never delivered).
- **Tests:** Added `__tests__/phase11/campaigns-controls.test.ts` (4 tests).

## Phase 11 Verification Results (2026-12-23)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages; pre-existing warnings only).
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors — after fixing 1 test `ProcessEnv` literal in `campaigns-controls.test.ts`).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0, zero warnings).
- `pnpm exec jest __tests__/phase11/campaigns-controls.test.ts`: **PASS** (`4/4` tests). Full Jest suite was not re-executed in Phase 11.
- Live Resend/Inngest sending and webhook delivery events: **NOT VERIFIED** — no live `RESEND_API_KEY` / `INNGEST_EVENT_KEY` / DB configured.

## Phase 10 Summary
- **Audit:** Created `docs/CMS_AUDIT.md` mapping every route under `app/[locale]/(site)/` to its CMS backing (`web_SiteSettings`, `web_Pages`, `web_PageSections`, `web_BlogPosts`, `web_Faqs`, `web_LandingPages`, `web_Approvals`, `crm_Products`) vs. remaining branding fallback copy.
- **Sanitizer:** Added `lib/cms/sanitize.ts` (`sanitizeCmsHtml`, `sanitizeCmsUrl`, `sanitizeSectionContent`, `looksLikeHtml`) using installed `sanitize-html` — blocks `<script>`, `<iframe>`, `on*` handlers, and `javascript:`/`vbscript:`/`data:` URLs.
- **Actions hardened:**
  - `actions/cms/pages.ts`: sanitizes section JSON & `og_image`, verifies `active !== false` for editors/admins, adds `deletePage` (admin-only + audit log), immediately revalidates `/en/...`, `/hi/...`, site layout, and `/sitemap.xml`.
  - `actions/cms/posts.ts`: sanitizes `body_en`/`body_hi` & guards `cover_image_key` against unsafe URI schemes (preserving S3 keys), verifies `active !== false`, adds `getPostBySlugForPreview` and `deletePost` (admin-only + audit log), revalidates `/en/blog/...`, `/hi/blog/...`, blog list, and `/sitemap.xml`.
- **Public preview & rendering:** Tightened `canPreview()` in `app/[locale]/(site)/[slug]/page.tsx` (`active !== false`); added authorized `?preview=1` draft preview and sanitized HTML rendering to `app/[locale]/(site)/blog/[slug]/page.tsx`.
- **Tests:** Added `__tests__/phase10/cms-security-and-workflow.test.ts` (5 tests).

## Phase 10 Verification Results (2026-12-23)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages; pre-existing warnings only).
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0, zero warnings).
- `pnpm exec jest __tests__/phase10/cms-security-and-workflow.test.ts`: **PASS** (`5/5` tests). Full Jest suite was not re-executed in Phase 10.
- Live browser `edit → preview → publish → visible → unpublish → hidden` check against PostgreSQL: **NOT VERIFIED** — Docker Desktop daemon stopped and no `.env` / local PostgreSQL available.

## Phase 9 Summary
- **Additive Prisma migration:** `prisma/migrations/20261223190000_phase9_packing_fg_dispatch_trace/migration.sql` + `prisma/schema.prisma`:
  - Extends existing `crm_Dispatches` with `invoice_ref` and `delivered_date`.
  - Adds `erp_FgTxnType`, `erp_PackingBatches`, `erp_PackingPmLots`, and append-only `erp_FinishedGoodsLedger`.
- **Helpers & export:**
  - Added `lib/erp/fg-traceability.ts` (`computeFgBalance`, `validateFgDispatch` allowing partial dispatch and blocking over-dispatch against both FG stock and SO ordered qty, `neutralizeCsvCell`, `buildCsvDocument`).
  - Added authenticated export route `app/api/erp/traceability/export/route.ts` (formula-injection-protected CSV & `exceljs` XLSX).
- **Server actions & UI:**
  - `actions/erp/dispatch-trace.ts` (packing batch CRUD/reconciliation/QA status, QA-`RELEASED`-only FG receipt, row-locked FG allocation & partial dispatch, mark delivered, `getBackwardTrace`, `getForwardTrace`).
  - `/[locale]/erp/dispatch` (`DispatchTraceClient.tsx`) with `HelpDrawer`, `/[locale]/erp/traceability/print/[batchId]`, and Manufacturing nav link (`Manufacturing.tsx`).
- **Tests:** Added `__tests__/phase9/packing-fg-traceability.test.ts` (4 tests including one test batch traced in both directions with matching quantities).

## Phase 9 Verification Results (2026-12-23)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages, `/[locale]/erp/dispatch`, `/[locale]/erp/traceability/print/[batchId]`, and `/api/erp/traceability/export` compiled; pre-existing warnings only).
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0, zero warnings).
- `pnpm exec jest __tests__/phase9/packing-fg-traceability.test.ts`: **PASS** (`4/4` tests). Full Jest suite was not re-executed in Phase 9.
- Applying pending migrations (`20261223120000`–`20261223190000`), live PostgreSQL row-locked dispatch & XLSX download checks, and mobile viewport browser checks: **NOT VERIFIED** — Docker Desktop daemon stopped and no `.env` / local PostgreSQL available.

## Phase 8 Summary
- **Additive Prisma migration:** `prisma/migrations/20261223180000_phase8_qc_qa_disposition/migration.sql` + `prisma/schema.prisma`:
  - Extends `crm_ManufacturingBatches` with `qaDisposition` (`PENDING`/`HOLD`/`RELEASED`/`REJECTED`), `qaDispositionBy`, `qaDispositionAt`, `qaDispositionRemarks`.
  - Adds immutable `erp_BatchQaHistory`, versioned `erp_QualitySpecs` & `erp_QualitySpecParameters`, `erp_QcInspections` & `erp_QcInspectionResults`, `erp_Deviations`, and `erp_Capas`.
- **Quality gate helpers & bypass closure:**
  - Added `lib/erp/quality-gates.ts` (`isBatchReleasedForFgOrDispatch`, `checkOrderBatchesForDispatch`, `validateQaDispositionRequest`, `canEditQualitySpec`).
  - Updated `lib/orders/workflow.ts` (`isDispatchBlocked` now accepts linked batches) and `actions/crm/orders/qa-and-dispatch.ts` (`releaseOrderFromQa` and `createDispatchForOrder` both check batch-level `qaDisposition === "RELEASED"` — order-level `qa_released` can no longer bypass unreleased, `HOLD`, or `REJECTED` batches).
- **Server actions & UI:**
  - `actions/erp/quality.ts` (strict QC-only inspections, QA-only spec approval, deviation/CAPA closure review, and QA-only named batch disposition with mandatory remarks and history).
  - `/[locale]/erp/quality` (`QualityClient.tsx`) with `HelpDrawer` and Manufacturing nav link (`Manufacturing.tsx`).
- **Tests:** Added `__tests__/phase8/quality-gates.test.ts` (4 tests proving unreleased & rejected batches cannot be dispatched even when `qa_released === true`).

## Phase 8 Verification Results (2026-12-23)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages, `/[locale]/erp/quality` compiled; pre-existing warnings only).
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0, zero warnings).
- `pnpm exec jest __tests__/phase8/quality-gates.test.ts __tests__/orders/phase7-task-engine.test.ts`: **PASS** (`2/2` suites, `14/14` tests). Full Jest suite was not re-executed in Phase 8.
- Applying pending migrations (`20261223120000`–`20261223180000`), live PostgreSQL QA disposition & dispatch-block checks, and mobile viewport browser checks: **NOT VERIFIED** — Docker Desktop daemon stopped and no `.env` / local PostgreSQL available.

## Phase 7 Summary
- **Additive Prisma migration:** `prisma/migrations/20261223170000_phase7_material_issue_batches/migration.sql` + `prisma/schema.prisma`:
  - Pre-checks for duplicate `batch_number` values in `crm_ManufacturingBatches` and aborts cleanly with a report (never renames data automatically) before adding the global unique index.
  - Safely makes `crm_ManufacturingBatches.orderId` nullable (`ON DELETE SET NULL`) for internal production batches and adds `productionOrderId`, `formulationId`, `formulaVersion`, `operatorId`, `reviewerId`, `startedAt`, `completedAt`, `actualYieldPct`, `deviationsNote`, `status` (`erp_BatchStatus`).
  - Existing `crm_ManufacturingStage` enum values are untouched.
  - Adds `erp_MrStatus`, `erp_IpcStatus`, `erp_MaterialRequisitions`, `erp_MaterialRequisitionLines`, `erp_MaterialIssues`, `erp_MaterialIssueLines`, `erp_StageConfigs`, `erp_BatchInProcessChecks` (linked to `crm_BatchStageProgress`).
- **Audit & helpers:**
  - Added `material_requisition`, `material_issue`, `stage_config`, `ipc_check` to `lib/audit-log.ts`.
  - Added `lib/erp/batch-math.ts` (`validateLotForIssue`, `evaluateReconciliation`, `computeBatchYieldPct`, `deriveMrStatusFromLines`).
- **Server actions:** `actions/erp/batches.ts` (MR create/approve/reject, row-locked partial lot issue blocking expired/unapproved/rejected/HOLD lots, return/wastage/adjustment reconciliation requiring explained reason + authorized approver for non-zero variance, batch create/update with auto yield %, configurable stage configs, in-process checks).
- **UI & navigation:** `/[locale]/erp/batches` (`BatchesClient.tsx`) with `HelpDrawer` and mobile-first tabs; linked under Manufacturing in `Manufacturing.tsx`.
- **Tests:** Added `__tests__/phase7/material-issue-batches.test.ts` (6 tests).

## Phase 7 Verification Results (2026-12-23)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages, `/[locale]/erp/batches` compiled; pre-existing warnings only).
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0, zero warnings).
- `pnpm exec jest __tests__/phase7/material-issue-batches.test.ts`: **PASS** (`6/6` tests, exit 0). Full 202-suite Jest run was not re-executed in Phase 7.
- Applying pending migrations (`20261223120000`–`20261223170000`), live duplicate `batch_number` check on existing data, live PostgreSQL row-lock issue tests, and mobile viewport browser checks: **NOT VERIFIED** — Docker Desktop daemon stopped and no `.env` / local PostgreSQL available.

## Phase 6 Summary
- **Additive Prisma migration:** `prisma/migrations/20261223160000_phase6_planning_procurement_qc/migration.sql` + `prisma/schema.prisma`:
  - Adds enums `erp_PlanSourceType`, `erp_PlanStatus`, `erp_ProductionOrderStatus`, `erp_PrStatus`, `erp_PoStatus`, `erp_GrnStatus`.
  - Adds `erp_ProductionPlans`, `erp_ProductionPlanLines`, `erp_PlanRequirements` (immutable scaled BOM snapshot), `erp_ProductionOrders` (`@unique planLineId` enforces once-per-plan-line), `erp_PurchaseRequisitions`, `erp_PurchaseRequisitionLines`, `erp_PurchaseOrders` (`@unique sourcePrId`), `erp_PurchaseOrderLines`, `erp_GoodsReceipts`, `erp_GoodsReceiptLines`.
- **Audit & math helpers:**
  - Added `production_plan`, `production_order`, `purchase_requisition`, `purchase_order`, `goods_receipt` to `lib/audit-log.ts`.
  - Added `lib/erp/planning-math.ts` (exact `Decimal` `scaleFormulaLineRequirement`, `isLotExpired`, `computeAvailableApprovedStock` excluding `QC_PENDING`/`HOLD`/`REJECTED`/expired stock, `computeShortageSummary` keeping open POs separate, `suggestFefoAllocations`, `computePurchaseOrderTotals`, `validatePartialReceipt`, `derivePoStatusFromLines`).
- **Server actions:**
  - `actions/erp/planning.ts` (creates plans strictly from `APPROVED` formulations, snapshots requirements in stock UoM using business-timezone `dateKey` expiry boundary, computes shortages & open POs separately, reserves lots by FEFO with `SELECT ... FOR UPDATE` row locks, generates production orders once per line with `P2002` recovery).
  - `actions/erp/procurement.ts` (PR create/approve/reject, PO create/PR-convert/status with exact `Decimal` tax totals, partial GRN with `FOR UPDATE` row lock blocking over-receipts and creating lots strictly as `QC_PENDING`, incoming QC review strictly requiring `qc:approve` — QC department only, no admin/manager bypass).
- **UI pages & navigation:**
  - `/[locale]/erp/planning` (`PlanningClient.tsx`) and `/[locale]/erp/procurement` (`ProcurementClient.tsx`) with mobile-first layouts, migration/error/empty states, and built-in `HelpDrawer` guides.
  - Linked both routes under Manufacturing in `app/[locale]/(routes)/components/menu-items/Manufacturing.tsx`.
- **Tests:**
  - Added `__tests__/phase6/planning-procurement-qc.test.ts` (9 tests covering scaling, UoM conversion & blocking, QC-pending/expired exclusion, shortages vs open POs, FEFO allocation, PO tax totals, partial receipts/over-receipt block, and strict QC-only permission).

## Phase 6 Verification Results (2026-12-23)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages, `/[locale]/erp/planning` and `/[locale]/erp/procurement` compiled; pre-existing warnings only).
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0, zero warnings).
- `pnpm test`: Full run passed `200/201` suites (`1,095` tests); `__tests__/phase6/planning-procurement-qc.test.ts` failed only on missing `jest.mock("@/lib/auth-server")` (ESM `better-auth`). After adding the mock (plus `@/lib/prisma`), re-running that suite passed `9/9` tests (exit 0).
- Applying pending migrations (`20261223120000`–`20261223160000`), live PostgreSQL row-lock concurrency tests, and mobile viewport browser checks: **NOT VERIFIED** — Docker Desktop daemon stopped and no `.env` / local PostgreSQL available.

## Phase 5 Summary
- **Additive Prisma migration:** `prisma/migrations/20261223150000_phase5_masters_formulations_stock/migration.sql` + `prisma/schema.prisma`:
  - Extends existing `crm_Products` (no duplicate table) with `generic_name`, `brand_name`, `standard_batch_size`.
  - Adds enums `erp_UomDimension`, `erp_FormulaStatus`, `erp_MaterialQcStatus`, `erp_StockTxnType`.
  - Adds `erp_UnitsOfMeasure` (seeded with standard SI/counting units only: `KG`, `G`, `MG`, `L`, `ML`, `NOS`; no pharmaceutical formulations or limits), `erp_Suppliers`, `erp_Materials`, `erp_Formulations`, `erp_FormulationLines`, `erp_MaterialLots`, and append-only `erp_StockLedger`.
- **Audit & decimal/stock helpers:**
  - Added `uom`, `supplier`, `material`, `formulation`, `material_lot`, `stock_ledger` to `lib/audit-log.ts`.
  - Added `lib/erp/stock-math.ts` (exact `Decimal` `convertQuantity` with `IncompatibleUomError`, `computeLedgerDeltas`, `computeLotBalance`, `validateStockMovement`, `canEditFormulation`, `validateOpeningStockRows` always defaulting `qcStatus: "QC_PENDING"`).
- **Server actions:**
  - `actions/erp/masters.ts` (UoM, Supplier, RM/PM Material CRUD with permission checks, Zod validation, transactions, audit logs).
  - `actions/erp/formulations.ts` (strict QA approval, read-only `APPROVED`/`RETIRED` versions, revision cloning with reason).
  - `actions/erp/inventory.ts` (ledger-derived balances, `SELECT ... FOR UPDATE` row lock inside `$transaction`, CSV/XLSX opening-stock preview and commit reusing `lib/spreadsheet/parse.ts`; imported lots start as `QC_PENDING`).
- **UI pages & navigation:**
  - `/[locale]/erp/masters` (`MastersClient.tsx`), `/[locale]/erp/formulations` (`FormulationsClient.tsx`), `/[locale]/erp/inventory` (`InventoryClient.tsx`).
  - Linked under Manufacturing in `app/[locale]/(routes)/components/menu-items/Manufacturing.tsx`.
- **Tests:**
  - Added `__tests__/phase5/masters-formulations-stock.test.ts` (7 tests).
- **Fix during verification:**
  - Fixed `FormulationsClient.tsx` (`ConfirmDialog.onConfirm` return type mismatch from `return toast.error(res.error)` → `toast.error(res.error); return;`).

## Phase 5 Verification Results (2026-12-23)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages, `/[locale]/erp/{formulations,inventory,masters}` compiled; pre-existing warnings only: `Footer.tsx` named export `version`, multiple lockfiles, `metadataBase` unset, `sitemap.xml` `P1001` with DB unset, browserslist age).
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors).
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0, zero warnings).
- `pnpm test`: Full run passed `199/200` suites (`1,094` tests); `__tests__/phase5/masters-formulations-stock.test.ts` had 1 test expectation mismatch (`validateStockMovement` rightly rejected issuing `80` when `onHand: 80, reserved: 30`). After updating that expectation, re-running `__tests__/phase5/masters-formulations-stock.test.ts` passed `7/7` tests (exit 0). Note: full suite was not re-run a second time after the `FormulationsClient.tsx` return-type fix.
- Applying pending migrations (`20261223120000`, `20261223130000`, `20261223140000`, `20261223150000`), `prisma migrate diff`, live PostgreSQL `SELECT ... FOR UPDATE` concurrent over-draw test, and mobile viewport browser checks: **NOT VERIFIED** — Docker Desktop daemon stopped and no `.env` / local PostgreSQL available.

## Phase 4 Summary
- **Additive Prisma migration:** `prisma/migrations/20261223140000_phase4_crm_pipeline_quotations/migration.sql` + `prisma/schema.prisma`:
  - Reuses existing `crm_Accounts` (Customers = `type = 'Customer'`) and `crm_Orders` (Sales Orders — zero parallel order table).
  - Adds `crm_QuotationStatus` enum, `crm_Quotations`, `crm_QuotationLines`, `crm_QuotationRevisions`, `crm_PipelineHistory`.
  - Adds `follow_up_date` (`crm_Enquiries`, `crm_Leads`, `crm_Opportunities`), `pipeline_stage` + `loss_reason` (`crm_Opportunities`).
  - Adds DB `@unique` conversion source links: `crm_Leads.source_enquiry_id`, `crm_Opportunities.source_lead_id`, `crm_Quotations.source_opportunity_id`, `crm_Orders.source_quotation_id`, plus conditional unique index guard on existing `crm_Orders.source_enquiry_id`.
- **Helpers & decimal safety:**
  - `lib/serialize-decimals.ts` upgraded to recurse cleanly through nested arrays/objects while preserving `Date`.
  - `lib/crm/pipeline.ts` adds `DEFAULT_PIPELINE_STAGES`, `isReasonRequiredForStage`, and exact `Decimal` `computeQuotationTotals`.
  - Added `"quotation"` to `AuditEntityType` in `lib/audit-log.ts`.
- **Server actions & PDF:**
  - `actions/crm/quotations.ts` (list, get, create with `nextSeriesNumber("QUOTATION")`, update creating revision snapshot and locking `ACCEPTED` quotes, status change requiring reason on `REJECTED`).
  - `actions/crm/conversions.ts` (`convertEnquiryToLead`, `convertLeadToOpportunity`, `convertOpportunityToQuotation`, `convertQuotationToOrder`) — all atomic with DB `@unique` links & `P2002` race recovery.
  - Hardened `actions/crm/orders/create-order-from-enquiry.ts` to return existing order instead of duplicating.
  - `actions/crm/pipeline.ts` (configurable stages from `crm_ConfigOptions`, `movePipelineStage` requiring mandatory reason on `LOST`/`CANCELLED`).
  - `actions/crm/follow-ups.ts` (unified follow-ups across enquiries, leads, opportunities, quotations, tasks).
  - `app/api/crm/quotations/[id]/pdf/route.tsx` (authenticated `@react-pdf/renderer` PDF export).
- **UI pages & navigation:**
  - `/[locale]/crm/customers`, `/[locale]/crm/pipeline` (board + list + mobile `"Move stage"` menu + mandatory reason dialog), `/[locale]/crm/quotations`, `/[locale]/crm/quotations/[quotationId]`, `/[locale]/crm/follow-ups`.
  - Updated `menu-items/Crm.tsx` so all Phase 4 tabs are accessible in the sidebar.
- **Tests:**
  - Added `__tests__/phase4/crm-pipeline-quotations.test.ts` (11 tests).
  - Updated `__tests__/enquiries/phase7b-ad-webhooks.test.ts` mock for `crm_Orders.findFirst`.

## Phase 4 Verification Results (2026-12-23)
- `pnpm lint`: **PASS** (`eslint . --max-warnings=0`, exit 0)
- `pnpm exec tsc --noEmit`: **PASS** (exit 0, zero errors)
- `pnpm build` (DB env unset): **PASS** (exit 0, Prisma Client v7.6.0 regenerated, migrations skipped, 28/28 static pages, all new Phase 4 routes & PDF route compiled)
- `pnpm test`: Full run passed `198/199` suites (`1,087` tests, including all 11 new Phase 4 tests); `__tests__/enquiries/phase7b-ad-webhooks.test.ts` failed solely due to missing `findFirst` mock. After adding it, re-running that suite passed `6/6` tests (exit 0).
- Applying pending migrations (`20261223120000`, `20261223130000`, `20261223140000`), live PDF download, and live double-click conversion tests against PostgreSQL: **NOT VERIFIED** — Docker Desktop daemon stopped and no `.env` / local PostgreSQL available.
