# ZenCell Healthcare CRM — Phase 15 Beginner Deployment & Migration Guide

This guide explains **step by step** (in plain language) how to safely upload **ZenCell_release_phase15.zip**, back up your database, run the additive Phase 15 migration, build the app, and go live on **Hostinger** without losing any existing data.

> **GOLDEN SAFETY RULE:**
> **ALWAYS take a PostgreSQL database backup BEFORE running migrations.**
> The Phase 15 migration is **100% additive** (it never drops tables or deletes existing customers, orders, or products), but a verified backup ensures you can recover in minutes if anything goes wrong.

---

## Step 1 — Check Your Requirements

Before you start, make sure you have:

1. **Hostinger plan** with **Node.js Web Apps** (Node **22 LTS** or higher) or a **Hostinger VPS**.
2. **PostgreSQL database** (Supabase, Neon, Railway, or VPS Postgres) with the `pgvector` extension enabled.
3. **SSH access** (in Hostinger hPanel → **Advanced → SSH Access**) or your Hostinger Node.js Web App terminal.
4. **Your existing `.env` values** (never overwrite your production `.env` file when uploading the zip!).

Required environment variables (keep all real values private in Hostinger):
- `DATABASE_URL` (your PostgreSQL connection string)
- `BETTER_AUTH_SECRET`
- `BETTER_AUTH_URL` (e.g. `https://www.zencellhealthcare.com`)
- `NEXT_PUBLIC_APP_URL` (e.g. `https://www.zencellhealthcare.com`)
- `NEXT_PUBLIC_APP_NAME` (e.g. `Zencell Healthcare CRM`)
- `EMAIL_ENCRYPTION_KEY`
- Email (`RESEND_API_KEY`, `EMAIL_FROM`, `RESEND_FROM_EMAIL`)
- File storage (`MINIO_ENDPOINT`, `MINIO_ACCESS_KEY`, `MINIO_SECRET_KEY`, `MINIO_BUCKET`, `NEXT_PUBLIC_MINIO_ENDPOINT`)
- Background jobs (`INNGEST_ID`, `INNGEST_APP_NAME`, `INNGEST_EVENT_KEY`, `INNGEST_SIGNING_KEY`)
- **WhatsApp:** Click-to-Send (`wa.me`) works **automatically with ZERO extra keys!**
  *(Only add `WHATSAPP_CLOUD_API_TOKEN`, `WHATSAPP_CLOUD_PHONE_NUMBER_ID`, and `WHATSAPP_CLOUD_VERIFY_TOKEN` later if you explicitly connect Meta WhatsApp Cloud API.)*

---

## Step 2 — Back Up Your Existing Database (DO NOT SKIP!)

Open your terminal / SSH where `pg_dump` is installed (or use your database provider's dashboard — e.g., **Supabase → Database → Backups → Download backup** or **Neon → Branches → Create snapshot**).

### Option A: Using command line (`pg_dump`)
```bash
# Replace with your real DATABASE_URL if it is not already exported
pg_dump -Fc "$DATABASE_URL" -f "zencell_backup_before_phase15_$(date +%F).dump"
```
Check that the backup file was created and is NOT empty:
```bash
ls -lh zencell_backup_before_phase15_*.dump
```

### Option B: Using Supabase / Neon Dashboard (Easiest for Beginners)
- **Supabase:** Go to your Project → **Database → Backups** → create/download a fresh backup or confirm today's automatic backup exists.
- **Neon:** Go to your Project → **Branches** → click **Create branch** (named `backup-before-phase15`) as an instant zero-downtime snapshot!

---

## Step 3 — Keep a Copy of Your Working Phase 14 App

Before replacing files on Hostinger, rename or copy your current working folder as a fallback:

```bash
# Example on VPS / SSH
cp -r ~/zencell-app ~/zencell-app-phase14-backup
```
Also save a copy of your current `.env` file somewhere safe outside the app folder:
```bash
cp ~/zencell-app/.env ~/zencell.env.backup
```

---

## Step 4 — Upload & Extract `ZenCell_release_phase15.zip`

### On Hostinger File Manager (Beginner-Friendly):
1. Go to **hPanel → Websites → File Manager**.
2. Upload **`ZenCell_release_phase15.zip`** into your app directory (NOT inside `public_html` static root if using a separate Node.js Web App directory).
3. **Do NOT delete your `.env` file.**
4. Extract `ZenCell_release_phase15.zip` into the app folder (choose overwrite for code files).
5. Delete the uploaded `.zip` file after extraction to save disk space.

### On SSH / VPS:
```bash
mkdir -p ~/zencell-phase15
unzip -o ZenCell_release_phase15.zip -d ~/zencell-phase15
cp ~/zencell.env.backup ~/zencell-phase15/.env
cd ~/zencell-phase15
```

> **Note:** `ZenCell_release_phase15.zip` intentionally excludes `node_modules/`, `.next/`, `.git/`, and `.env*` files so it stays small, secure, and clean.

---

## Step 5 — Install Dependencies

Inside your extracted app folder:

```bash
node -v
# Confirm Node.js is >= 22.12.0

corepack enable
# (If pnpm is not installed yet, run: npm install -g pnpm@11)

pnpm install --frozen-lockfile
```

If you see an error about `pnpm` lockfile version or permissions, run `pnpm --version` (requires `>= 10.0.0`) and make sure you are inside the folder containing `package.json`.

---

## Step 6 — Check & Apply the Additive Database Migration

> **RECOMMENDED:** Test Steps 6–8 on a **staging** database/branch first before running them on your live production database!

### 6A. Preview which migrations are pending (safe read-only check)
```bash
pnpm exec prisma migrate status
```
You should see the new additive Phase 15 migration listed as pending:
- `20261224120000_phase15_manufacturing_tasks_wa_approvals`
*(Plus any older Phase 6–14 migrations if they were not yet applied.)*

### 6B. Apply the migration safely (ONLY after Step 2 backup!)
```bash
pnpm db:deploy
```
*(This runs `prisma migrate deploy`, which executes ONLY pending SQL migrations in order and NEVER drops or resets your database.)*

### 6C. Confirm 0 pending migrations remain
```bash
pnpm exec prisma migrate status
```
You should see: **`Database schema is up to date!`**

> **NEVER run `prisma migrate reset` or `prisma db push --force-reset` on production!**

---

## Step 7 — Generate Prisma Client & Build the App

```bash
pnpm exec prisma generate
pnpm build
```
- `pnpm build` runs `scripts/build.mjs` (`prisma generate` + `next build --webpack`).
- Builds need roughly **2–3 GB RAM**. If Hostinger's shared container runs out of memory during build, build on your laptop/GitHub Actions or upgrade to a Cloud/VPS plan.

---

## Step 8 — Start or Restart the App

### If using Hostinger Node.js Web App (hPanel):
1. Set **Build command:** `pnpm install --frozen-lockfile && pnpm build`
2. Set **Start command:** `pnpm start`
   *(OR if using standalone mode:)*
   ```bash
   cp -r .next/static .next/standalone/.next/static && cp -r public .next/standalone/public && node .next/standalone/server.js
   ```
3. Click **Restart** / **Redeploy**.

### If using Hostinger VPS with PM2:
```bash
pm2 restart zencell-crm || pm2 start pnpm --name "zencell-crm" -- start
pm2 save
```

---

## Step 9 — One-Time Setup Inside Zencell CRM (After Login)

Log in as an **Admin** and complete these 4 quick checks:

1. **System Health Check** → Open `/en/admin/health`
   - Confirm Database: **Connected**
   - Confirm Pending Migrations: **0**
2. **Seed the 17-Stage Manufacturing Workflow** → Open `/en/admin/workflow-settings`
   - Click **Seed default workflow**
   - Assign your real default staff and backup staff for each department (`PRODUCTION`, `RM`, `PM`, `QC`, `QA`, `DISPATCH`).
3. **Verify Staff Departments & WhatsApp Numbers** → Open `/en/admin/users`
   - Assign explicit **`QA`** department to your QA approver (strict GMP control: only active `QA` staff can release batches/orders!).
   - Assign explicit **`QC`** department to your QC staff.
   - Verify each employee's **WhatsApp number** and **WhatsApp consent** checkbox are turned ON so automatic task notifications queue properly.
4. **Test Bulk Excel Product Approval** → Open `/en/admin/website/approvals`
   - Click **Download Excel Template** (`/api/crm/approvals/template`).
   - Fill 1–2 test rows, click **Validate & Preview**, select valid rows, and import as `DRAFT`.
   - Use **Select All → Bulk Approve → Bulk Activate (Live)** when verified.

---

## Step 10 — Post-Deployment Smoke Test Checklist

Tick every box before telling your team to start using Phase 15:

- [ ] `https://www.zencellhealthcare.com/api/health` returns `{ "status": "ok" }`
- [ ] **Zencell Healthcare logo** appears on Login, Sidebar, Task Link page (`/en/u/<token>`), and Quotation PDF
- [ ] Create a test order → click **Confirm Order** → verify initial tasks are created
- [ ] Check **Messages Queue** (`/en/crm/messages`) → confirm Hinglish Zencell message with full Task ID, Order No, Product, Instructions, and Task Link appears
- [ ] Open the Task Link on a mobile phone → click **ACCEPT TASK** → refresh CRM → verify `Work: Accepted` & `Approval: Pending Approval`
- [ ] Click **MARK COMPLETED** → verify approval remains `PENDING` (does not skip review!)
- [ ] Sign in as Manager/QA → click **Approve** → verify next eligible task is generated automatically and queued for WhatsApp
- [ ] Put a QC task **ON HOLD** with a reason → verify dependent stages and dispatch are blocked
- [ ] Refresh browser and log out / log back in → confirm every change persisted in PostgreSQL
- [ ] Confirm **Dispatch** is blocked until **QA** releases both the order and linked batch(es)

---

## Troubleshooting (Common Beginner Issues)

| Problem | What It Means | Easy Fix |
|---|---|---|
| `P1001: Can't reach database server` | Wrong `DATABASE_URL` or firewall blocking port 5432 | Double-check `DATABASE_URL` in Hostinger env settings and allow Hostinger's IP in Supabase/Neon. |
| `migrationRequired` banner on CRM pages | Migration was not applied yet | Run `pnpm exec prisma migrate status` then `pnpm db:deploy` (after backup!). |
| `Cannot find module '@prisma/client'` | Prisma client wasn't generated | Run `pnpm exec prisma generate` then `pnpm build`. |
| Build fails with `Killed` or `JavaScript heap out of memory` | Build container RAM is too small | Build via GitHub Actions / higher RAM plan, or run `NODE_OPTIONS="--max-old-space-size=3072" pnpm build`. |
| No WhatsApp message appears in `/en/crm/messages` | Assigned employee has no WhatsApp number or consent unchecked | Open `/en/admin/users`, add `+91...` WhatsApp number, and enable WhatsApp consent. |
| Admin cannot click **QA Release** | By GMP design, QA release requires `department = QA` | In `/en/admin/users`, assign the authorized QA user to department **`QA`**. |
| `pnpm db:deploy` says a migration failed | One SQL statement hit a mismatch | Do **NOT** force-reset. Inspect the error, check `prisma migrate status`, and see `docs/DEPLOY_MIGRATIONS.md` or restore your Step 2 backup. |

---

## Emergency Rollback (If Something Goes Wrong)

1. **Switch back to Phase 14 app files:**
   ```bash
   mv ~/zencell-app ~/zencell-app-phase15-issue
   mv ~/zencell-app-phase14-backup ~/zencell-app
   pm2 restart zencell-crm
   ```
2. **Restore PostgreSQL backup (only if database changes need reverting):**
   ```bash
   pg_restore --clean --if-exists --no-owner -d "$DATABASE_URL" zencell_backup_before_phase15_YYYY-MM-DD.dump
   ```
   *(Or restore your snapshot in Supabase / Neon Dashboard.)*
