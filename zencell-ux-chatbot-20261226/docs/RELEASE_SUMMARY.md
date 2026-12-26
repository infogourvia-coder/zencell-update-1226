# ZenCell Phase 0–14 Release Summary

> **Quality Notice:** This software supports records and controls. It is not by itself GMP, Schedule M, or electronic-signature validation. The owner's QA team must validate all workflows, enter real approved formulations/specifications, and verify regulatory compliance before production reliance.

## Completed Features (Phases 0–14)
- **Phase 0 (Baseline & audit):** Audited codebase, schema, scripts, and created `docs/GAP_ANALYSIS.md`.
- **Phase 1 (Truthful metrics & DB health):** Separated `ok | migrationRequired | error` states (`P2021`/`P2022` strictly), removed `take: 1000` metric caps, added business timezone (`Asia/Kolkata`), `/admin/health`, and `docs/DEPLOY_MIGRATIONS.md`.
- **Phase 2 (Public enquiry form):** Added server-side idempotency (`idempotency_key`), duplicate visibility, published product dropdown, truthful HTTP `503`/`500` errors, Playwright E2E spec.
- **Phase 3 (Shared foundation):** Role/department permission matrix (strict `QC`/`QA`-only quality approvals, no admin bypass), concurrency-safe number series (`crm_NumberSeries`), configurable options, 7 shared mobile-first UI components, grouped sidebar nav.
- **Phase 4 (CRM & sales pipeline):** Customers view (reuses `crm_Accounts`), pipeline board + list + mobile **Move stage** menu with mandatory Lost/Cancelled reason, quotations with revisions & PDF, one-time unique conversions (`@unique` source links), follow-ups view.
- **Phase 5 (Masters, formulations & stock ledger):** Extended `crm_Products`, UoM master (SI/count units only; blocks incompatible conversions), suppliers, RM/PM masters, versioned read-only approved formulations (QA-only approval), material lots, append-only `erp_StockLedger` with `FOR UPDATE` row locks, CSV/XLSX opening stock import (`QC_PENDING`).
- **Phase 6 (Planning, procurement & incoming QC):** Production plans with immutable scaled BOM snapshots from `APPROVED` formulas, separate approved-unexpired stock vs `QC_PENDING` vs open PO shortage view, FEFO row-locked reservations, once-per-line production orders, PR → Approval → PO → Partial GRN (`QC_PENDING`) → strict QC-only incoming review.
- **Phase 7 (Material issue & batch manufacturing):** MR → Review → Partial lot issue (blocks expired/`HOLD`/`REJECTED`/`QC_PENDING`), return/wastage/variance reconciliation (`issued = consumed + returned + wastage` or explained + approved variance), extended `crm_ManufacturingBatches` with optional `orderId` & duplicate `batch_number` pre-check guard, configurable stage configs & in-process checks.
- **Phase 8 (QC & QA disposition):** Staff-entered versioned specs, inspections, deviations/CAPA with QA closure review, strict QA batch disposition (`HOLD`/`RELEASED`/`REJECTED`) with immutable history, server-side batch-level dispatch gate closing the order-level `qa_released` bypass.
- **Phase 9 (Packing, FG, dispatch & traceability):** Packing batches + PM lots, `RELEASED`-only FG ledger, SO allocation, partial dispatch blocking over-dispatch, forward/backward traceability, formula-safe CSV/XLSX export & printable batch history.
- **Phase 10 (Complete CMS):** Route audit (`docs/CMS_AUDIT.md`), `sanitize-html` rich-text & URL sanitizer, active-only authorized previews (pages + blog posts), admin-only delete actions, instant `/en`, `/hi`, layout & `/sitemap.xml` revalidation.
- **Phase 11 (Campaigns):** Config-status helper replacing legacy `NEXTAUTH_URL`, guarded runtime Resend init, mid-run pause re-check, `resumeCampaign`, missing-key banner, truthful click-to-send WhatsApp note.
- **Phase 12 (Dashboards & reports):** CSV formula-injection neutralization, currency-separated `Decimal` totals, 15 live executive KPIs at `/reports/operations` with business-timezone filters, drill-down links & safe CSV/XLSX exports.
- **Phase 13 (Mobile quality & guides):** Centralized `TAB_HELP_GUIDES` + `HelpDrawer` on 19 major screens, Playwright 360/390/768/1440px responsive spec, and `docs/USER_GUIDE.md`.
- **Phase 14 (E2E logic & Hostinger release):** Full lifecycle logic test suite (`__tests__/phase14/e2e-full-lifecycle-logic.test.ts`), updated `.env.example`, updated `HOSTINGER_DEPLOYMENT.md` with verified Hostinger Node.js limits, and clean release ZIP.

## Remaining Configuration / Owner Actions
- Start Docker Desktop + local `.env` to run live migration replay (65 migrations), `prisma migrate diff`, PostgreSQL row-lock concurrency tests, and live Playwright E2E specs.
- Provide sanitized production error log for the original enquiry form and dashboard issues.
- Confirm actual Hostinger plan name (Web/Cloud vs VPS) and managed PostgreSQL provider with `pgvector`.
- Configure production secrets privately in Hostinger: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `EMAIL_ENCRYPTION_KEY`, `RESEND_API_KEY`, `EMAIL_FROM`, `RESEND_FROM_EMAIL`, `MINIO_*`, `INNGEST_*`, optional `TURNSTILE_*` and webhook secrets.
- Assign authorized staff explicitly to `QC` and `QA` departments.
- Enter real approved formulations, specifications, and opening stock inside the app.
