# Deploying Prisma Migrations (Production & Staging)

> **Safety rule:** Never run `prisma migrate reset`, `prisma db push`, `pnpm db:reset`, or demo seeds against staging or production databases. Never commit `.env` files or database credentials.

By default, `scripts/build.mjs` skips migrations during `pnpm build` unless `RUN_PRISMA_MIGRATE_DEPLOY=true` is explicitly set. Production migrations should always be executed as a controlled, separate step **after backup and owner approval**.

---

## 1. Backup the database (mandatory)

Before inspecting or applying migrations on production:

- **Supabase / managed Postgres:** create a manual backup or snapshot from the provider dashboard and confirm it completed.
- **Direct `pg_dump` backup (recommended additional copy):**
  ```bash
  pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" -f "zencell_backup_$(date +%Y%m%d_%H%M%S).dump"
  ```
- Store the backup securely outside the repository and confirm its file size is non-zero.

---

## 2. Check current migration status

Using the target environment's `DATABASE_URL` (never commit it):

```bash
pnpm exec prisma migrate status
```

Review the output carefully:
- Confirm the database host matches the intended environment.
- List every pending migration in order.
- Note any failed migrations reported by Prisma.

As of Phase 1, `HOSTINGER_DEPLOYMENT.md` flags these additive migrations as pending on production (confirm against live `prisma migrate status`):
1. `20261222120000_phase6_staff_directory`
2. `20261222150000_phase7_task_engine_tracking`
3. `20261222170000_phase7a_gmail_po`
4. `20261222180000_phase7b_ad_leads`
5. `20261222190000_phase9_staff_update_links`
6. `20261222200000_phase8_whatsapp_click_to_send`
7. `20261222210000_phase4_cms_full_editing`
8. `20261222220000_phase4_redesign_approvals`

---

## 3. Apply pending migrations

After backup and explicit owner approval:

```bash
pnpm db:deploy
```

(`pnpm db:deploy` runs `prisma migrate deploy`, which applies only unapplied migrations in timestamp order and never resets data.)

---

## 4. Verify after deployment

1. Re-run status check:
   ```bash
   pnpm exec prisma migrate status
   ```
   Confirm it reports **Database schema is up to date!**
2. Sign in as an **admin** and open `/en/admin/health`:
   - Database Connection shows **Connected** and `pgvector` shows **Installed**.
   - Prisma Migrations shows **Up to date** (0 pending, 0 failed).
   - Business Timezone shows `Asia/Kolkata` (or your configured IANA timezone) with the expected UTC window for today.
3. Open `/en/dashboard`:
   - Confirm no migration-required banner and no database error banner appear.
   - Confirm an empty database shows real zeros (`0`).
4. Check `GET /api/health` returns HTTP `200` with `{ "status": "ok" }`.

---

## 5. Handling a failed migration (`prisma migrate resolve`)

If `prisma migrate deploy` stops mid-way, Prisma records the migration as failed in `_prisma_migrations` (`finished_at IS NULL AND rolled_back_at IS NULL`). Future deploys will refuse to run until you inspect and resolve it.

1. **Inspect the exact failure error** and check which DDL statements actually ran on the database.
2. **Case A — the migration did NOT complete and you rolled back / fixed the partial DDL:**
   ```bash
   pnpm exec prisma migrate resolve --rolled-back "<MIGRATION_NAME>"
   ```
   Fix the root cause (never edit an already-applied migration; only fix a migration that has never completed or add a forward-fix migration), then re-run `pnpm db:deploy`.
3. **Case B — all schema changes from that migration ARE already present and verified in PostgreSQL:**
   ```bash
   pnpm exec prisma migrate resolve --applied "<MIGRATION_NAME>"
   ```
   Then run `pnpm exec prisma migrate status` to confirm.

> Never blindly mark a failed migration as `--applied` without verifying every table, column, enum, index, and constraint exists.

---

## 6. Restore / rollback steps

Prisma migrations are **forward-only**. If a deployment causes an unacceptable issue:

1. Switch the Hostinger app back to the previous preserved build artifact.
2. If the database schema or data must be reverted, restore from the pre-migration backup:
   - **Supabase / managed Postgres:** restore from the snapshot created in Step 1.
   - **`pg_dump` custom backup:** restore into a **clean target database** (verify before swapping `DATABASE_URL`):
     ```bash
     pg_restore --no-owner --no-privileges --dbname="$RESTORE_DATABASE_URL" "zencell_backup_<TIMESTAMP>.dump"
     ```
3. Run `pnpm exec prisma migrate status` against the restored database and verify `/en/admin/health` and `/en/dashboard`.

---

## 7. Notes for local development

- Start local PostgreSQL (pgvector) with Docker Desktop running: `pnpm db:up`
- Local `.env` should use `postgresql://zencell:zencell@localhost:5433/zencell` (matches `docker-compose.dev.yml`).
- Note: `scripts/assert-local-db.sh` blocks `pnpm db:migrate`, `pnpm db:seed`, and `pnpm db:reset` if `DATABASE_URL` points to a non-local host.
