# Project Roadmap

## 1. Project Summary and Scope

**Project:** `zencell-crm` (`0.22.0`, private) â€” ZenCell Healthcare CRM + CMS website in one Next.js application.  
**Working folder:** `C:\Users\infog\OneDrive\Desktop\ZENCELL CRM\zencellhealthcare-hostinger-fixed` (extracted project, not the zip).  
**Master prompt:** `../ZenCell_Antigravity_Master_Prompt.md` exists one level up (not modified).

**High-level intent (from master prompt context):** deliver a premium healthcare B2B public website (PCD pharma franchise / third-party manufacturing / export / quality-compliance), a CMS for marketing content, and a CRM/operations layer for enquiries, sales pipeline, and downstream partner/order/manufacturing tracking. This roadmap is evidence-based against the current codebase state; it does not claim unimplemented capabilities.

**Scope boundaries (Phase 1):** documentation/planning and evidence recording only. No dependency install, no build/lint/test execution, no DB commands, no schema migration, no code changes, no publish, no real messages.

### Phase 1 completion note (2026-12-21)

- **Phase 1 (Scope and assumptions recorded): COMPLETE.**
- Confirmed assumptions/constraints: HM/ARI role mapping is ambiguous (schema has only `AppRole {user,manager,admin}`; no HM/ARI/PCD/Third Party domain roles); no live DB access/credentials and no DB commands run; no unverified medical/certification claims may be published; Hostinger/Inngest/MinIO constraints are unverified and must be confirmed before production architecture commitments.
- Existing Phase 0 baseline/inventory work was completed earlier in this session (static inspection only): 4 explore audits (structure/scripts, Prisma schema/migrations, routes/UI, auth/integrations/inngest), toolchain check (Node v26.14.0, pnpm 11.20.0, npm 11.21.3, corepack missing; `pnpm-lock.yaml` present; `node_modules` absent; no installs/builds/DB commands run), and creation of `PROJECT_ROADMAP.md`/`TEST_REPORT.md`/`DESIGN_DIRECTION.md`/`HOSTINGER_DEPLOYMENT.md`.

### Phase 2 completion note (2026-12-21)

- **Phase 2 (Existing routes, models, integrations and baseline results documented): COMPLETE.**
- Inventory/docs were produced in Phase 0/1; runtime baseline was executed in Phase 2 (project dir `zencellhealthcare-hostinger-fixed`, 2026-12-21). Evidence recorded in `TEST_REPORT.md`.
- `pnpm install --frozen-lockfile`: exit 0 (`Already up to date` / `Done in 2s using pnpm v11.20.0`). `node_modules` now exists (do not commit).
- `pnpm lint`: exit 0 (no ESLint errors/warnings reported).
- `pnpm test` (initial run, before generate/build): exit 1. `Test Suites: 2 failed, 175 passed, 177 total` | `Tests: 941 passed, 941 total` | `Time: 123.256 s`. Failures (same root cause): `__tests__/lib/currency.test.ts` and `lib/__tests__/audit-log.test.ts` cannot find module `.prisma/client/default` (via `@prisma/client` -> `lib/prisma.ts`). Tests were run after install but before build/generate.
- `pnpm build`: exit 0 with `DATABASE_URL`/`DIRECT_URL` unset for command scope only (PowerShell nulled for command, restored after). Prisma config/schema loaded; `âœ” Generated Prisma Client (v7.6.0)` during build; `[build] DATABASE_URL not set: skipping migrations. Add variables and redeploy.` (migrations skipped as required); `â–² Next.js 16.2.11 (webpack)`; build completed; route table emitted. Non-fatal warnings: Next.js workspace-root/lockfile inference warning; Node `DEP0205 module.register()` deprecation warning.
- `pnpm test` (rerun after build generated Prisma client): exit 0. `Test Suites: 177 passed, 177 total` | `Tests: 955 passed, 955 total` | `Snapshots: 0 total`. Confirms the initial 2-suite failure was an ordering/environment issue (tests run before Prisma generate), not a product-code test failure.
- No db migrate/seed/reset run. No dev server. No e2e. No live DB/publish/real messages.

## 2. Execution Contract (Master Prompt)

| Phase | Deliverable | Status | Evidence | Next action |
|---|---|---|---|---|
| 1 | Scope and assumptions recorded | Complete (2026-12-21) | This roadmap section + Phase 1 completion note; master prompt phases recorded; constraints confirmed (HM/ARI ambiguity, no live DB, no unverified medical claims, Hostinger/Inngest/MinIO unverified) | Keep assumptions visible; update when decisions are made |
| 2 | Existing routes, models, integrations and baseline results documented | Complete (2026-12-21) | Sections 3-5 and 9 below; 4 explore audits; toolchain check; runtime baseline executed and recorded in `TEST_REPORT.md` (install/lint pass, initial test fail due ordering, build pass with migrations skipped, Jest rerun pass: 177 suites / 955 tests, exit 0) | Run e2e when services/DB available; keep `pnpm db:generate`/build-before-test ordering documented for future runs |
| 3 | Successful Inspo MCP calls, reference links, design direction and responsive page plans documented | Blocked for MCP sign-off (provisional direction prepared) | `DESIGN_DIRECTION.md` contains provisional "Clinical Editorial + Industrial Trust" direction, page plans, and blocker evidence. User approved Inspo MCP use. `npx -y inspo-mcp install` exit 1 (VS Code target invalid JSON). Manual `mcp.inspo` remote config added to `C:\Users\infog\.config\kilo\kilo.jsonc` (JSON parse OK). Endpoint probe `GET https://inspomcp.dev/api/mcp` returned HTTP 405 (reachable; GET not accepted). No Inspo MCP tools callable in session; no successful MCP research calls/results/URLs captured. | Make Inspo MCP tools callable, run planned queries, capture real reference links/screenshots/notes, then confirm/revise direction; do not treat provisional direction as signed off |
| 4 | Public website rendered at desktop and mobile widths, with working navigation and enquiry journeys | Implemented in code (visual/browser QA not performed in this CLI session) | Phase 4 public pages/components updated (home/products/product detail/PCD/third-party/export/quality-compliance/about/contact/blog/legal surfaces) with shared styling/components. Lint/test/build evidence recorded. No desktop/mobile browser screenshot/click-through evidence in this session. | Run local app and verify desktop/mobile rendering, navigation, and enquiry journeys with screenshots |
| 5 | CMS edits, preview and publishing verified using sample content | Implemented/existing flows; runtime verification not performed (no live/approved test DB) | CMS routes/components exist (settings/pages/landing/blog/faq/media, JSON section editor, publish/preview/version flows present). No runtime CMS edit/preview/publish run with sample content. | Verify on approved test DB with sample content and capture evidence |
| 6 | Existing CRM journeys and partner dashboards verified with approved test accounts | Existing flows present; role-mapping/test-account verification not performed | CRM routes exist; schema role model remains `AppRole {user,manager,admin}` only (no HM/ARI/PCD/Third Party domain roles). No approved test-account/role-mapping verification run. | Define HM/ARI mapping and approved test accounts; verify journeys and scoped access |
| 7 | Sample order tracked from materials through production, QC and delivery | Schema/model/UI prep completed; NOT migrated/applied; no live sample lifecycle run | Phase 7 additive Prisma models/enums + order UI/actions/API scaffolding added. Draft SQL `docs/migrations/20261221193000_phase7_orders_manufacturing.sql` (REVIEW ONLY, NOT APPLIED). Model doc `docs/phase7-order-manufacturing-model.md`. No migrate/db push/db execute/reset run; no live DB/sample lifecycle verified. | Review migration, backup dev/staging DB, apply in controlled dev/staging, generate client, then verify sample lifecycle |
| 8 | Development migrations tested and live release procedure documented | Build/deploy procedure documented and migration-safe build verified; dev/staging migration execution NOT performed (no DB) | `scripts/build.mjs` is migration-safe by default (migrate deploy only when `DATABASE_URL` set AND `RUN_PRISMA_MIGRATE_DEPLOY=true`). Phase 8 build pass with DB env unset. `HOSTINGER_DEPLOYMENT.md` documents controlled migration/deploy/rollback. No dev/staging migration apply/test run. | Run migration rehearsal on dev/staging DB copy with backup/rollback evidence |
| 9 | Clean production build and Hostinger deployment instructions verified as far as the available environment permits | Completed to local-environment limit | Phase 8 clean production build pass with DB env unset (`prisma generate` + `next build --webpack`, migrations skipped). Phase 10 recheck: lint exit 0, Jest 177 suites/955 tests exit 0. `HOSTINGER_DEPLOYMENT.md` updated. No Hostinger runtime/deploy, no live Supabase, no managed S3/Inngest/real credential runtime checks. | Perform actual Hostinger/Supabase staging deploy and runtime smoke tests when credentials/access available |
| 10 | Functional results and visual review screenshots recorded, with issues fixed or clearly listed | Automated checks completed; visual/browser/manual review not performed in this CLI session | Phase 10: `pnpm test` exit 0 (177 suites/955 tests), `pnpm lint` exit 0. Phase 8 build evidence referenced (pass, DB unset). `TEST_REPORT.md` updated with Phase 10 section and explicit unverified items. No screenshots/visual review/e2e/runtime click-through. | Run browser/manual visual QA and Playwright e2e in runtime-capable environment; capture screenshots/issues |
| 11 | Release ZIP and handover checklist prepared | Complete (artifacts prepared) | `RELEASE_HANDOFF.md` created; release ZIP `zencellhealthcare-hostinger-phase11.zip` created in parent CRM folder (source/docs/configs/migrations included; node_modules/.next/.env/logs/coverage excluded). | Transfer ZIP + handoff to owner; perform external deploy/DB/credential steps per checklist |

**Phase 3 dependency rule:** Phase 3 is a required dependency for final public website design. If Inspo MCP cannot be reached, keep design sign-off pending and continue independent work. Never substitute invented MCP results.

## 3. Baseline Inventory (Phase 0 / supports Phase 2)

### 3.1 Repository / workspace state

| Item | Observation |
|---|---|
| Git | Repo exists at/above project folder. `git status` (run in project folder): `On branch main`, `No commits yet`, untracked: `../ZenCell_Antigravity_Master_Prompt.md` and `./` |
| Existing planning docs (before) | No `PROJECT_ROADMAP.md`, `DESIGN_DIRECTION.md`, `TEST_REPORT.md`, `HOSTINGER_DEPLOYMENT.md` |
| Working rule | Do not commit/publish |

### 3.2 Toolchain (local, observed)

| Tool | Version / status |
|---|---|
| Node | `v26.14.0` (package engines require `>=22.12.0`) |
| pnpm | `11.20.0` (package requires `>=10.0.0`, `packageManager pnpm@11.20.0`) |
| npm | `11.21.3` |
| corepack | missing |
| `pnpm-lock.yaml` | present |
| `node_modules` | present after Phase 2 install (do not commit) |
| Local Prisma binary | generated during build (`@prisma/client` generated v7.6.0); no standalone prisma binary checked in |
| Installs/builds/DB commands run | Phase 2: install/lint/test/build run; no DB migrate/seed/reset/dev server/e2e/live DB/publish |

### 3.3 Package / scripts

- Name: `zencell-crm@0.22.0` (private).
- Key scripts: `dev`, `build` (`node scripts/build.mjs`), `start`, `lint`, `test`, Playwright scripts, `db:*` (uses `docker-compose.dev.yml` Postgres + Inngest), `inngest:*`.
- `prisma.seed` in `package.json` uses `ts-node --compiler-options {\"module\":\"CommonJS\"} prisma/seeds/seed.ts`; `prisma.config.ts` seed command uses `npx tsx prisma/seeds/seed.ts` (**mismatch to resolve before relying on seed**).

### 3.4 Build script behavior (`scripts/build.mjs`)

1. Loads env files.
2. Injects build-only placeholders if `DATABASE_URL` is missing.
3. Runs `prisma generate`.
4. Runs `prisma migrate deploy` only when `DATABASE_URL` is set (skips with warning otherwise).
5. Runs `next build --webpack`.

**Implication:** a build without real `DATABASE_URL` can generate client but does not apply migrations; a build with real `DATABASE_URL` will attempt `migrate deploy` (unsafe for routine live builds without migration control).

### 3.5 Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.2.11 (observed in build output; package declares 16.2.6), React 19.2.4, TypeScript 5.9 |
| Data | Prisma 7.6, `@prisma/adapter-pg`, `pg` |
| Auth | better-auth 1.6 |
| i18n | next-intl |
| UI | Tailwind 4, shadcn/Radix UI |
| Jobs/email/media | Inngest 4, Resend, MinIO S3, sharp, react-email |
| Validation/forms | zod, react-hook-form |
| Tests | Playwright, Jest |

### 3.6 Config / infra files

- `next.config.js`: next-intl plugin, CSP/security headers, `output: "standalone"`, `serverExternalPackages:["pdf-parse","pdfjs-dist"]`, redirects for `targets/target-lists` -> campaigns paths.
- `prisma.config.ts`: `env("DATABASE_URL")`, seed `npx tsx prisma/seeds/seed.ts`.
- `docker-compose.dev.yml`: local pgvector Postgres on `127.0.0.1:5433`, Inngest dev server on `8288` (`no-discovery`, syncs `http://host.docker.internal:3000/api/inngest`).
- `docker-compose.yml`: full stack (app + postgres + minio + inngest).
- `Dockerfile`, `nixpacks` present.

### 3.7 Environment

- Templates present: `.env.example`, `.env.local.example`. No real env files observed.
- Key vars: `DATABASE_URL`, `BETTER_AUTH_SECRET/URL`, `EMAIL_ENCRYPTION_KEY`, `RESEND_API_KEY/RESEND_FROM_EMAIL`, `MINIO_*`, `INNGEST_*`, `CRON_SECRET`, `NEXT_PUBLIC_APP_URL/NAME`, `ZENCELL_API_TOKEN`, `TURNSTILE_*`, `CRM_ENQUIRY_ALERT_EMAILS`, `WHATSAPP_*`, `UPSTASH_*`.

### 3.8 Data model baseline

- Prisma schema: **98 models**, **51 migrations** + lock (`postgresql`).
- CMS models present: `web_SiteSettings`, `web_Pages`, `web_PageSections`, `web_LandingPages`, `web_BlogPosts`, `web_Faqs`, `web_Media`, `web_PageVersions`, `web_PublishStatus`.
- CRM models present: accounts/leads/contacts/opportunities/products/contracts/activities/tasks/audit/campaigns/targets/enquiries/territories/invoices/docs/calendar/email/etc.
- Auth: Users + Better Auth `Session`/`Account`/`Verification`; roles enum `AppRole {user,manager,admin}`; status `ActiveStatus {ACTIVE,INACTIVE,PENDING}` only.
- **Not present:** HM/ARI/PCD/Third Party user roles; order/batch/manufacturing/RM/PM/dispatch/partner-order models.
- Enquiry types include `PCD_FRANCHISE`/`BRAND_OWNER`/`EXPORT`; territories have free-text `partner_name`/`status`.

### 3.9 Baseline execution status

- Dependencies installed in Phase 2 (`node_modules` present; do not commit).
- Lint passed; Jest failed (2 suites / 941 tests passed total) due to missing generated Prisma client when run before generate/build; build passed with DATABASE_URL unset and migrations skipped.
- No DB started/migrated/seeded. No dev server. No e2e.
- Existing tests present (`__tests__`, Playwright `tests/e2e`).

## 4. Route / Feature Inventory

Status key: **Complete** = implemented and wired (not runtime-verified); **Partial** = present but has gaps/constraints; **Missing** = not found; **Risky** = present but carries operational/security/verification risk.

| Area | Route / feature | Evidence | Status | Notes |
|---|---|---|---|---|
| Public site | Home, About, Products (+slug), Contact, PCD pharma franchise (+state), PCD-franchise redirect, Third-party manufacturing, Export, Quality-compliance, Blog (+slug), Privacy/Terms/Disclaimer | Next app router locale-wrapped public routes | Complete (unverified) | Content/UX polish and medical/cert claim verification still needed |
| Public site | CMS catchall `[slug]` | Route exists | Partial | Depends on CMS page data/publish state; runtime not verified |
| Public site | Landing pages `/lp/[slug]` + specific LPs | Routes exist | Partial | Content/CMS wiring needs verification |
| Public tracking | `/track/[token]` enquiry tracking | Route exists; reads by token | Complete (unverified) | Token secrecy/expiry policy not assessed |
| Admin CMS | Website settings/pages/landing-pages/products/blog/faqs/media | Admin website CMS routes | Complete (unverified) | JSON section editors + publish/preview/version rollback for pages |
| Admin ops | Users/services/crm-settings/enquiry-settings/territories/funnel-settings/calendar-settings/audit-log/currencies | Admin routes | Partial | Role model limited (admin/manager/user only) |
| CRM | Dashboards, enquiries (+detail), leads/accounts/contacts/opportunities/products/contracts/approvals/task view | CRM routes | Partial | Core CRM present; no order/manufacturing workflows |
| CRM extended | Campaigns/reports/projects/documents/databox/employees/profile | Routes exist | Partial | Depth/permissions/runtime not verified |
| Auth | Login/sign-in/pending/inactive | Auth pages | Partial | Real session + status/role enforced in layouts; cookie-gate in `proxy.ts` |
| AuthZ | `proxy.ts` cookie-gates protected routes/APIs | `proxy.ts` | Risky | Cookie presence is not full authorization; layouts enforce session/status/role but API-level coverage needs audit |
| Public enquiry API | `POST /api/public/enquiries` | Rate limit/honeypot/turnstile -> `createPublicEnquiry` | Complete (unverified) | Creates enquiry ref/tracking token, assignment, duplicate check, follow-up task, Inngest event, audit/email |
| Integrations | Resend email | Env/deps/code references | Partial | No credentials/runtime test |
| Integrations | MinIO S3 uploads/presigned | Env/deps/code references | Partial | Hostinger object-storage strategy unverified |
| Integrations | Turnstile | Env/code references | Partial | Keys not configured |
| Integrations | WhatsApp Cloud optional | Env/code references | Partial | Optional; credentials/flow unverified |
| Integrations | Upstash optional | Env/code references | Partial | In-memory limiter default |
| Integrations | ECB exchange sync | Inngest function | Partial | Not run |
| Jobs | Inngest functions (campaigns/reports/CRM cadence/care/kill/recycle/renewal/enquiry follow-up/calendar/document thumbnail/exchange rates) | Inngest functions/schedules | Risky | Hosting for background workers/WebSocket/sync on Hostinger needs verification |
| Data/ops | DB migrations/seed | Prisma schema+migrations+seed config | Risky | No DB run; seed command mismatch; live migration must be controlled |
| Testing | Jest + Playwright suites | `__tests__`, `tests/e2e` | Partial (executed baseline + rerun) | Initial Jest run (before generate/build): 2 failed / 175 passed suites, 941 tests passed (missing `.prisma/client/default`). After `pnpm build` generated Prisma client, rerun `pnpm test` passed: 177/177 suites, 955/955 tests, exit 0. Playwright not run. |

## 5. Data Model Gap Analysis

### 5.1 Gaps vs master-prompt intent

| Required capability | Current state | Gap |
|---|---|---|
| HM / ARI / PCD / Third Party user roles | `AppRole {user,manager,admin}` only; `ActiveStatus {ACTIVE,INACTIVE,PENDING}` | No domain roles/personas; cannot model partner/HM/ARI access cleanly |
| Partner identity (PCD/third-party) | Territories have free-text `partner_name`/`status`; enquiry types include PCD/BRAND_OWNER/EXPORT | No first-class partner/account linkage for portal/ownership |
| Orders | No order models | Cannot track customer/partner orders |
| Batches / manufacturing | No batch/manufacturing models | Cannot track production lifecycle |
| RM/PM inventory | No RM/PM models | Cannot track raw/packaging material consumption/availability |
| Dispatch | No dispatch/shipment models | Cannot track fulfillment/logistics |
| Partner-order linkage | No partner-order models | Cannot expose partner-scoped order visibility safely |

### 5.2 Recommended schema direction (minimal extensions, preserve existing models)

**Principles:** additive migrations only; preserve existing CRM/CMS/auth tables; avoid renaming existing enums/tables in early phases; use explicit relations and scoped ownership fields.

1. **Identity/role extension (decision needed first):**
   - Option A (minimal): add a separate `UserProfile`/`UserRoleAssignment` model with domain role enum (`HM`, `ARI`, `PCD_PARTNER`, `THIRD_PARTY_PARTNER`, `INTERNAL_ADMIN`, `INTERNAL_MANAGER`, `INTERNAL_USER`) and keep `AppRole` for coarse app access. Map existing users deterministically.
   - Option B: extend `AppRole` enum. Higher migration risk and broader auth refactor; only after role-mapping decision.
   - Add partner linkage: `partner_account_id` (or join table) for partner users; never rely on free-text territory partner fields for auth.

2. **Partner/commercial model:**
   - Reuse `crm_Accounts`/contacts where possible as commercial entities; add `account_type`/classification if missing (or a partner profile table) rather than duplicating account data.
   - Link territories to account/partner records via FK (keep legacy free-text fields temporarily for backfill).

3. **Order/manufacturing tracking (Phase 5, additive):**
   - `orders` (source enquiry/account/partner, status, dates, owner, external ref).
   - `order_items` (product/sku/qty/price snapshot).
   - `manufacturing_batches` (order/item link, batch no, status, planned/actual dates).
   - `batch_material_requirements` / `material_movements` for RM/PM (material master, type RM/PM, uom, qty, lot).
   - `dispatches` / `dispatch_items` (carrier, tracking, shipped/ delivered dates, docs).
   - Status enums per aggregate; audit events on transitions.

4. **Migration safety:**
   - New tables/nullable FKs first; backfill; then tighten constraints.
   - No destructive drops/renames without backup and rollback plan.
   - All schema changes require reviewed migration SQL and staging verification before production.

## 6. Phase Plan (mapped to master prompt)

### Phase 0 â€” Inventory / baseline (done now)
- **Tasks:** confirm workspace/git state; inventory toolchain/scripts/config/env/schema/routes/integrations/tests; produce roadmap/design/deploy/test docs.
- **Dependencies:** repository access.
- **Risks:** inventory based on static inspection; runtime behavior unverified.
- **Verification:** docs created; facts cross-checked against observed files/commands.

### Phase 1 â€” Design system
- **Tasks:** confirm brand direction (Inspo MCP if available) and existing assets (`zencell-logo.png`, OG images); define tokens (type/color/spacing/radius/shadow), component primitives, page templates for B2B healthcare premium/editorial catalogue; accessibility baseline.
- **Dependencies:** Phase 0; brand/design inputs; decision on medical/certification claim copy.
- **Risks:** unverified medical/cert claims; inconsistent UI without token discipline.
- **Verification:** visual review of key pages/components; lint/typecheck; accessibility spot checks.

### Phase 2 â€” Public site polish
- **Tasks:** polish home/about/products/contact/PCD/third-party/export/quality/blog/legal pages; tighten CMS-driven sections; SEO/OG/structured metadata; form UX and trust signals; ensure no unverified claims.
- **Dependencies:** Phase 1; CMS content model review; approved copy/assets.
- **Risks:** stale/incorrect regulated claims; broken CMS catchall/LP content.
- **Verification:** Playwright/e2e for critical public flows; manual responsive review; metadata validation.

### Phase 3 â€” CMS hardening
- **Tasks:** harden JSON section editors/validation; publish/preview/version rollback QA; media/library constraints; permissions/audit for CMS actions; seed/content migration plan.
- **Dependencies:** Phase 2; role decisions for admin CMS users.
- **Risks:** invalid JSON sections causing render failures; accidental publish of draft/broken content.
- **Verification:** schema/validation tests; preview-vs-published checks; rollback test on staging DB.

### Phase 4 â€” CRM / partner experiences
- **Tasks:** clarify HM/ARI/PCD/Third Party personas; implement role model and scoped navigation; harden enquiry assignment/follow-up; partner-facing views limited to owned records; audit/permissions review.
- **Dependencies:** role decision; schema extension for role/partner linkage; Phase 0-3 stability.
- **Risks:** HM/ARI ambiguity; authz gaps if only cookie-gated; data leakage across partners.
- **Verification:** role-based integration tests; API authz tests; audit-log checks.

### Phase 5 â€” Orders / manufacturing tracking
- **Tasks:** design additive schema for orders/batches/RM/PM/dispatch; admin/internal workflows; partner order visibility; status transitions and audit; document/attachment links.
- **Dependencies:** Phase 4 identity/partner model; migration safety plan; DB backup.
- **Risks:** schema complexity; migration risk on live data; workflow mismatch with operations.
- **Verification:** migration dry-run on staging copy; unit/integration tests; end-to-end order lifecycle test.

### Phase 6 â€” Supabase / Hostinger readiness
- **Tasks:** confirm production DB target (Supabase/Postgres) and connection pooling; separate migration deploy from routine app build; configure envs/secrets; decide MinIO vs Hostinger-compatible S3 storage; decide Inngest hosting/worker strategy; verify Hostinger limits (no always-on workers/inbound websockets per prompt note).
- **Dependencies:** Phases 1-5 code readiness; credentials/access; official Hostinger capability verification.
- **Risks:** build script runs migrations when `DATABASE_URL` set; Hostinger may not support required background worker/websocket behavior; object storage mismatch.
- **Verification:** staging deploy checklist; migration rehearsal; health checks for web/API/jobs/storage/email.

### Phase 7 â€” Functional verification / release
- **Tasks:** install deps; lint/typecheck/tests/build; run Playwright/Jest suites; staging smoke tests (auth, public enquiry, CMS publish, CRM flows, jobs); production release with rollback/DB backup.
- **Dependencies:** all prior phases; test env + credentials.
- **Risks:** untested runtime regressions; missing env/third-party credentials.
- **Verification:** green CI/local checks; signed release checklist; monitored rollout.

## 7. Decisions / Assumptions / Open Questions / Blockers

### Decisions needed
- **HM/ARI role mapping:** master prompt mentions HM/ARI/PCD/Third Party personas, but schema has only `AppRole {user,manager,admin}`. Define canonical role model and migration/backfill strategy before Phase 4.
- **Production DB:** confirm Supabase vs other managed Postgres; define pooled/non-pooled connection strings for Prisma/runtime.
- **Job runtime:** where Inngest functions run in production (dedicated worker/service) given Hostinger background-worker/WebSocket uncertainty.
- **Object storage:** MinIO self-hosted vs S3-compatible managed storage suitable for Hostinger deployment.

### Assumptions
- Existing Next.js app is the intended deployment unit (`output: standalone`).
- `pnpm` is the package manager (lockfile + packageManager present).
- Local/dev verification will use Docker dev services when approved.

### Open questions / blockers
- **No live DB access / no DB credentials provided.** No migrations/seeds/runtime verification performed.
- **Jest baseline ordering note (resolved):** initial run failed 2 suites with missing `.prisma/client/default` because tests ran before Prisma client generation; build generated client successfully and rerun `pnpm test` passed (177/177 suites, 955/955 tests, exit 0). Keep generate/build-before-test ordering for future runs.
- **E2E not run.** No browser/service/DB setup in this pass.
- **Medical/certification claims unverified.** Public copy must be reviewed before publish.
- **Phase 3 Inspo MCP blocker (evidence):** user approved Inspo MCP use. `npx -y inspo-mcp install` exit 1 (VS Code target invalid JSON `'name:inspo,type:http,url:https://inspomcp.dev/api/mcp'`, unquoted keys/values; "Nothing to write"). Manual config added to `C:\Users\infog\.config\kilo\kilo.jsonc` (`mcp.inspo` remote `https://inspomcp.dev/api/mcp`, JSON parse OK); no other files changed. This session/tool runtime exposes no inspo/mcp tools (checked). Endpoint probe `GET https://inspomcp.dev/api/mcp` returned HTTP 405 Method Not Allowed (endpoint reachable; GET not accepted, expected for MCP endpoint). No successful Inspo MCP research calls/results/URLs. Phase 3 design sign-off remains pending until real Inspo research succeeds.
- **Hostinger Business limits:** prompt notes "no always-on workers/inbound websockets" â€” needs official verification before committing Inngest/worker architecture.
- **MinIO on Hostinger:** deployment/ops fit unverified.
- **Inngest hosting:** cloud/dev endpoint strategy and secure sync/token setup unverified.
- **Turnstile/WhatsApp/Resend/Upstash credentials:** not configured; integration behavior unverified.
- **DB backup before prod migration:** required blocker for any live schema change.

## 8. What Changed

### Phase 0 (baseline docs)
- Created `PROJECT_ROADMAP.md` with evidence-based baseline inventory, route/feature inventory, data-model gap analysis, phased plan, and decisions/blockers.
- Created `DESIGN_DIRECTION.md` stub (Inspo MCP not used; provisional principles).
- Created `TEST_REPORT.md` baseline stub (no tests run; reasons documented).
- Created `HOSTINGER_DEPLOYMENT.md` stub (known constraints; unverified items flagged).
- No application code, dependencies, schema, or runtime configuration changed.

### Phase 1 (2026-12-21 docs update)
- Added Execution Contract (phases 1-11) with status/evidence/next actions; recorded Phase 1 scope/assumptions as complete.
- Recorded Inspo MCP install/config status (no successful MCP calls; MCP tool not available in session).

### Phase 2 (2026-12-21 baseline execution + docs)
- Executed runtime baseline in `zencellhealthcare-hostinger-fixed`: `pnpm install --frozen-lockfile` (pass), `pnpm lint` (pass), `pnpm test` (fail: 2 suites missing generated Prisma client; 941 tests passed), `pnpm build` with DATABASE_URL unset for command scope (pass; Prisma client generated; migrations skipped).
- Updated `TEST_REPORT.md` with actual results/evidence, including the passing post-generate Jest rerun and ordering note.
- Updated roadmap status: Phase 2 complete; Phase 3 blocked/pending with concrete MCP blocker evidence.
- No application code, schema, DB migrations/seed/reset, dev server, e2e, live DB, publish, or real messages. `node_modules` exists locally (do not commit).

## 9. Evidence Log

| Evidence | Observation |
|---|---|
| `git status` (project folder) | `On branch main`, `No commits yet`, untracked: `../ZenCell_Antigravity_Master_Prompt.md` and `./` |
| Toolchain | Node `v26.14.0`, pnpm `11.20.0`, npm `11.21.3`, corepack missing |
| Package/install state | `pnpm-lock.yaml` present; `node_modules` present after Phase 2 install (do not commit); no DB commands/dev server/e2e/live DB/publish |
| Phase 2 install | `pnpm install --frozen-lockfile` (workdir=project) exit 0. Tail: `Already up to date` / `Done in 2s using pnpm v11.20.0`. |
| Phase 2 lint | `pnpm lint` exit 0. No ESLint errors/warnings reported. |
| Phase 2 tests (initial) | `pnpm test` exit 1. `Test Suites: 2 failed, 175 passed, 177 total` \| `Tests: 941 passed, 941 total` \| `Time: 123.256 s`. Failures: `__tests__/lib/currency.test.ts`, `lib/__tests__/audit-log.test.ts` cannot find module `.prisma/client/default` (via `@prisma/client` -> `lib/prisma.ts`). Run after install but before build/generate. |
| Phase 2 tests (rerun after generate/build) | `pnpm test` exit 0 (cwd project). `Test Suites: 177 passed, 177 total` \| `Tests: 955 passed, 955 total` \| `Snapshots: 0 total`. Rerun after `pnpm build` generated Prisma client (`âœ” Generated Prisma Client (v7.6.0)` during build). Confirms initial failure was ordering/environment (tests before Prisma generate), not a product-code test failure. No e2e. No DB. No dev server. |
| Phase 2 build | `pnpm build` exit 0 with DATABASE_URL/DIRECT_URL unset for command scope only (restored after). Prisma config/schema loaded; `âœ” Generated Prisma Client (v7.6.0)`; `[build] DATABASE_URL not set: skipping migrations. Add variables and redeploy.`; `â–² Next.js 16.2.11 (webpack)`; build completed; route table emitted. Non-fatal warnings: Next.js workspace-root/lockfile inference warning; Node `DEP0205 module.register()` deprecation warning. |
| `package.json` | `zencell-crm@0.22.0`, engines node `>=22.12.0` pnpm `>=10.0.0`, packageManager `pnpm@11.20.0`; scripts include dev/build/start/lint/test/playwright/db:* /inngest:*; `prisma.seed` uses ts-node |
| `scripts/build.mjs` | loads env, injects placeholder DATABASE_URL if missing, runs `prisma generate`, runs `prisma migrate deploy` only when DATABASE_URL set, then `next build --webpack` |
| Stack | Next 16.2.6 declared / 16.2.11 observed in build, React 19.2.4, TS 5.9, Prisma 7.6 + adapter-pg/pg, better-auth 1.6, next-intl, Tailwind 4, shadcn/radix, Inngest 4, Resend, MinIO S3, sharp, react-email, zod/react-hook-form, Playwright/Jest |
| Config | `next.config.js` (next-intl, CSP/security headers, standalone, pdf external packages, redirects); `prisma.config.ts` (`env("DATABASE_URL")`, seed `npx tsx prisma/seeds/seed.ts`); `docker-compose.dev.yml` (pgvector postgres 127.0.0.1:5433, Inngest 8288 no-discovery sync to host.docker.internal:3000/api/inngest); full `docker-compose.yml`; Dockerfile/nixpacks present |
| Env | `.env.example` / `.env.local.example` present; no real env files; key vars include DB/auth/email/MinIO/Inngest/cron/public app/Turnstile/WhatsApp/Upstash/alerts |
| Prisma schema | 98 models, 51 migrations + postgresql lock; CMS/CRM/auth models present; `AppRole {user,manager,admin}`, `ActiveStatus {ACTIVE,INACTIVE,PENDING}` only; no HM/ARI/PCD/Third Party roles; no order/batch/manufacturing/RM/PM/dispatch/partner-order models; enquiry types include PCD_FRANCHISE/BRAND_OWNER/EXPORT; territories use free-text partner_name/status |
| Routes/UI | Locale-wrapped public routes incl. products/blog/legal/PCD/third-party/export/quality/cms catchall/LPs/track token; admin CMS with JSON section editors + publish/preview/version rollback; admin ops/settings; CRM modules incl. enquiries/leads/accounts/contacts/opportunities/products/contracts/approvals/tasks/campaigns/reports/projects/documents/databox/employees/profile; auth login/sign-in/pending/inactive |
| Auth gate | `proxy.ts` cookie-gates protected routes/APIs; layouts enforce real session + status/role |
| Public enquiry flow | `PublicEnquiryForm` -> `POST /api/public/enquiries` (rate limit/honeypot/turnstile) -> `createPublicEnquiry` creates `crm_Enquiries` with ref/tracking token, assignment, duplicate check, follow-up task, Inngest event, audit/email; tracking page reads by token |
| Integrations | Resend, MinIO S3, Turnstile, optional WhatsApp Cloud, optional Upstash (in-memory default), ECB exchange sync, Inngest functions for campaigns/reports/CRM cadence/care/kill/recycle/renewal/enquiry follow-up/calendar/document thumbnail/exchange rates; cron-like schedules exist |
| Tests | Jest `__tests__` and Playwright `tests/e2e` present; Jest baseline executed (see Phase 2 tests evidence); Playwright not run |
| Phase 3 MCP blocker | User approved Inspo MCP use. `npx -y inspo-mcp install` exit 1 (VS Code target invalid JSON `'name:inspo,type:http,url:https://inspomcp.dev/api/mcp'` unquoted; "Nothing to write"). Manual config added to `C:\Users\infog\.config\kilo\kilo.jsonc`: `"mcp": { "inspo": { "type": "remote", "url": "https://inspomcp.dev/api/mcp" } }` (JSON parse OK). No other files changed. This session/tool runtime exposes no inspo/mcp tools (checked). Endpoint probe `GET https://inspomcp.dev/api/mcp` returned HTTP 405 Method Not Allowed (endpoint reachable; GET not accepted, expected for MCP endpoint). No successful Inspo MCP research calls/results/URLs. |


### Phase 3 (2026-12-21, design direction prep)
- Recorded provisional "Clinical Editorial + Industrial Trust" direction in `DESIGN_DIRECTION.md` with page plans and accessibility checklist.
- Inspo MCP sign-off remains blocked/pending: config added, endpoint reachable (HTTP 405 on GET), but no Inspo MCP tools callable in session and no successful MCP research calls/results/URLs captured. No invented MCP references.

### Phase 4 (code implemented; visual QA pending)
- Implemented/updated public website surfaces and shared components for home, products, product detail, PCD pharma franchise, third-party manufacturing, export, quality-compliance, about, contact, blog/legal surfaces (as present in codebase).
- Preserved existing enquiry form submit/Turnstile/attribution/catalogue gate/tracking consent/CMS data loading/locale routing behavior while applying the provisional design system.
- Verification: Phase 8 build pass (DB env unset, migrations skipped) and Phase 10 lint/test pass. Not verified: desktop/mobile browser rendering, screenshots, runtime click-through, live deploy.

### Phase 5 (CMS flows present; runtime verification pending)
- Existing CMS/admin website flows remain in code (settings/pages/landing/blog/faq/media, JSON section editor, publish/preview/version flows).
- No runtime CMS edit/preview/publish verification against approved test DB/sample content in this session.

### Phase 6 (CRM flows present; role-mapping verification pending)
- Existing CRM routes/flows remain in code. Role model remains limited to `AppRole {user,manager,admin}`; no HM/ARI/PCD/Third Party domain role model implemented.
- No approved test-account or role-mapping runtime verification performed.

### Phase 7 (order/manufacturing prep only; NOT migrated)
- Added additive Prisma schema/models/enums for partners/orders/order items/stage history/manufacturing batches/batch stage progress/dispatches/dispatch items (RM/PM tracked independently via `crm_MaterialKind`).
- Added minimal CRM order UI/actions/API scaffolding and docs: `docs/phase7-order-manufacturing-model.md`, draft SQL `docs/migrations/20261221193000_phase7_orders_manufacturing.sql` (REVIEW ONLY, NOT APPLIED).
- Not done: migration apply, Prisma migrate/db push/db execute/reset, live DB verification, sample end-to-end order lifecycle.

### Phase 8 (migration-safe build / deploy prep)
- Confirmed `scripts/build.mjs` is migration-safe by default: runs `prisma generate` + `next build --webpack`; runs `prisma migrate deploy` only when `DATABASE_URL` is set AND `RUN_PRISMA_MIGRATE_DEPLOY=true`.
- `HOSTINGER_DEPLOYMENT.md` documents controlled Supabase migration + Hostinger release procedure, env vars, Inngest/storage risks, smoke checks, rollback.
- Not done: dev/staging migration rehearsal on real DB, Hostinger runtime deploy verification.

### Phase 9 (local build/deploy-doc verification limit)
- Clean production build evidence (Phase 8): pass with `DATABASE_URL`/`DIRECT_URL` unset, migrations skipped. Phase 10 lint/test recheck passed.
- Hostinger/Supabase instructions documented to the limit of local environment. Not verified: actual Hostinger runtime, live Supabase, managed S3, Inngest cloud/worker runtime, real credentials.

### Phase 10 (automated verification)
- Executed: `pnpm test` exit 0 (`177` suites passed, `955` tests passed), `pnpm lint` exit 0.
- Build not rerun (Phase 8 evidence already recorded; migration-safe script). No e2e, no browser/visual screenshots, no live DB/publish/runtime credential checks.

### Phase 11 (release artifacts)
- Created `RELEASE_HANDOFF.md` and release ZIP `C:\Users\infog\OneDrive\Desktop\ZENCELL CRM\zencellhealthcare-hostinger-phase11.zip` (source/docs/configs/migrations included; `node_modules`, `.next`, `.git`, env files, logs, coverage, Playwright artifacts, tsbuildinfo excluded).


