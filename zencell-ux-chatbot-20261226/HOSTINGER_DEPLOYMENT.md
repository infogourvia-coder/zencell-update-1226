# Hostinger Deployment Guide — ZenCell CRM & Pharma ERP

## 1. Runtime & Package Versions (from `package.json`)
- **Node.js:** `>=22.12.0` (verified locally on `v26.14.0`; Hostinger Web Apps supports Node 18, 20, 22 LTS, and 24).
- **pnpm:** `>=10.0.0` (`packageManager: pnpm@11.20.0`).
- **Database:** PostgreSQL **with `pgvector` extension enabled** (e.g., Supabase, Neon, Railway, or managed VPS Postgres).
- **Background jobs:** Inngest Cloud (or external worker) calling `/api/inngest`.
- **File storage:** Managed S3-compatible object storage (Supabase Storage S3, Cloudflare R2, AWS S3, etc.). Do **not** rely on Hostinger local disk for uploads.

## 2. Hostinger Plan Verification & Known Limits
Confirm your exact Hostinger plan name supports **Node.js Web Apps** before deploying:
- **Managed Web / Cloud Hosting (Node.js Web Apps):**
  - Supports Node 22 LTS and `pnpm`.
  - **On-demand spin-down:** Idle Node processes automatically stop and restart on the next request.
  - **HTTP timeout:** Individual requests time out at **120 seconds**.
  - **No inbound WebSockets:** Outgoing WebSockets work; incoming Socket.io/WebSocket servers are not supported.
  - **No always-on background workers / cron loops:** Use **Inngest Cloud** for all background jobs and scheduled crons (`app/api/inngest/route.ts`), and Google Apps Script time triggers for `/api/crm/po-ingest`.
  - Check your plan's CPU/RAM/storage tier in hPanel — ZenCell's Next.js build runs best with **at least 2–3 GB RAM**; if builds OOM, build in CI and deploy or upgrade to a Cloud/VPS plan.
- **Hostinger VPS Hosting (alternative):** Full root access, supports persistent PM2/systemd workers, inbound WebSockets, and local cron if ever required.

## 3. Build, Migrate & Start Commands
- **Build:**
  ```bash
  pnpm install --frozen-lockfile && pnpm build
  ```
  `scripts/build.mjs` runs `prisma generate` + `next build --webpack`. It **skips migrations** unless `RUN_PRISMA_MIGRATE_DEPLOY=true` (leave that unset for routine builds).
- **Migrate (separate controlled step, ONLY after DB backup & owner approval):**
  ```bash
  pnpm exec prisma migrate status
  pnpm db:deploy
  ```
  See [DEPLOY_MIGRATIONS.md](docs/DEPLOY_MIGRATIONS.md) for backup, `prisma migrate resolve` recovery, and restore steps.
- **Start:**
  - Standard: `pnpm start` (`next start`), **OR**
  - Standalone server (since `next.config.js` sets `output: "standalone"`):
    ```bash
    cp -r .next/static .next/standalone/.next/static
    cp -r public .next/standalone/public
    node .next/standalone/server.js
    ```
    Confirm which entrypoint your Hostinger Web App configuration invokes.

## 4. Pending Additive Prisma Migrations (65 total in repo)
Apply **in order** after backup. Existing pre-plan pending migrations listed previously:
1. `20261222120000_phase6_staff_directory`
2. `20261222150000_phase7_task_engine_tracking`
3. `20261222170000_phase7a_gmail_po`
4. `20261222180000_phase7b_ad_leads`
5. `20261222190000_phase9_staff_update_links`
6. `20261222200000_phase8_whatsapp_click_to_send`
7. `20261222210000_phase4_cms_full_editing`
8. `20261222220000_phase4_redesign_approvals`

New additive migrations added in Phases 2–9:
9. `20261223120000_phase2_enquiry_idempotency` (`crm_Enquiries.idempotency_key`)
10. `20261223130000_phase3_shared_foundation` (`crm_NumberSeries`, `crm_ConfigOptions`)
11. `20261223140000_phase4_crm_pipeline_quotations` (quotations, revisions, pipeline history, unique conversion links)
12. `20261223150000_phase5_masters_formulations_stock` (UoM, suppliers, RM/PM, formulations, lots, append-only stock ledger)
13. `20261223160000_phase6_planning_procurement_qc` (plans, requirement snapshots, prod orders, PR/PO/GRN)
14. `20261223170000_phase7_material_issue_batches` (**IMPORTANT:** aborts cleanly and reports if duplicate `batch_number` values exist in `crm_ManufacturingBatches` — never renames data automatically; makes `orderId` nullable for internal batches)
15. `20261223180000_phase8_qc_qa_disposition` (specs, inspections, deviations/CAPA, QA batch disposition & history)
16. `20261223190000_phase9_packing_fg_dispatch_trace` (packing batches, PM lots, FG ledger, dispatch `invoice_ref`/`delivered_date`)

## 5. Required Environment Variables
Set all values privately in Hostinger (see `.env.example` — zero real secrets are committed):
- Core: `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL` (`https://www.zencellhealthcare.com`), `NEXT_PUBLIC_APP_NAME`, `EMAIL_ENCRYPTION_KEY`
- Email: `RESEND_API_KEY`, `EMAIL_FROM`, `RESEND_FROM_EMAIL`, `RESEND_WEBHOOK_SECRET` (optional for webhook verification)
- Storage: `MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET`, `NEXT_PUBLIC_MINIO_ENDPOINT`
- Inngest: `INNGEST_ID`, `INNGEST_APP_NAME`, `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`
- Anti-spam (optional): `TURNSTILE_SECRET_KEY` + `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (set both together or leave both unset)
- Webhooks (optional): `ZENCELL_API_TOKEN`, `GMAIL_PO_WEBHOOK_SECRET`, `META_APP_SECRET`, `META_VERIFY_TOKEN`, `GOOGLE_LEAD_WEBHOOK_KEY`
- **WhatsApp:** Click-to-send `wa.me` links only. Do not configure WhatsApp Cloud API credentials.

## 6. Post-Deploy Verification Checklist
1. `GET /api/health` returns `200` `{ "status": "ok" }`.
2. Non-`www` (`https://zencellhealthcare.com`) redirects `308` to `https://www.zencellhealthcare.com`.
3. `/api/auth/test-otp` returns `404` in production.
4. Visit `/en/admin/health` as Admin: confirm DB connected, `0` pending migrations, and business timezone (`Asia/Kolkata`).
5. Assign explicit `QC` and `QA` departments to authorized staff under `/en/admin/users` (no admin/manager bypass for quality decisions).
6. Submit a real enquiry on `/en/contact` → verify reference ID, CRM record in `/en/crm/enquiries`, and `/en/track/<token>`.
7. Verify Inngest Cloud registers `/api/inngest`.
8. Check `/en/erp/masters`, `/en/erp/formulations`, `/en/erp/inventory`, `/en/erp/planning`, `/en/erp/procurement`, `/en/erp/batches`, `/en/erp/quality`, `/en/erp/dispatch`, and `/en/reports/operations` at 360, 390, 768, and 1440px.
9. Enter real approved formulations, specifications, and opening stock directly in the app (opening stock imports start as `QC_PENDING`).

## 7. Troubleshooting Guide
| Symptom | Likely Cause | Action |
|---|---|---|
| Dashboard shows `migrationRequired` banner | Missing table/column (`P2021`/`P2022`) | Visit `/en/admin/health` and run `pnpm db:deploy` after backup. |
| Dashboard shows red error card (`—`) | Wrong `DATABASE_URL`, firewall, or DB down | Check server logs & DB connectivity; do not trust zeros during outage. |
| Phase 7 migration aborts listing duplicate `batch_number` | Existing duplicate rows in `crm_ManufacturingBatches` | Review and resolve duplicates manually after backup; rerun `pnpm db:deploy`. |
| Build fails with out-of-memory | Low RAM on Hostinger build container | Run build in CI/CD or upgrade to higher RAM tier / VPS. |
| Campaigns show `"Not configured"` banner | Missing `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_APP_URL`, or `INNGEST_EVENT_KEY` | Set missing variables and redeploy. |
| Enquiry form fails with `503` / `500` | DB unreachable, Turnstile mismatch, or missing `crm_Enquiries.idempotency_key` | Check server logs for `[PUBLIC_ENQUIRY]`, verify migrations & Turnstile key pair. |

## 8. Rollback Plan
1. **Database:** Prisma migrations are forward-only. If a migration fails or causes issues, restore your pre-release PostgreSQL backup/snapshot (or inspect `docs/DEPLOY_MIGRATIONS.md` for `prisma migrate resolve`).
2. **Application:** Keep a copy/tag of the previous working Hostinger build; switch back and restart the Node app immediately if smoke checks fail.
3. **Environment variables:** Record changes before editing so secrets can be rolled back cleanly.
