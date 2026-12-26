# Release Checklist (Hostinger + Supabase)

## Pre-release (no live side effects)

- [ ] .env.example complete and factual; no real secrets.
- [ ] Private production .env prepared only when owner supplies real values via private channel.
- [ ] No private .env files included in ZIP.
- [ ] Phase 7 SQL draft reviewed only; NOT applied to live DB.
- [ ] Final ZIP extracted to fresh folder and build/startup verified.
- [ ] Do not modify live Supabase DB during verification.

- [ ] Confirm target: Hostinger Business Web App, Node 22+, pnpm 10+.
- [ ] Confirm `pnpm install --frozen-lockfile`, `pnpm lint`, `pnpm test`, `pnpm build` pass on release commit.
- [ ] Review pending Prisma migrations in `prisma/migrations`.
- [ ] Backup Supabase/Postgres before any migration.
- [ ] Confirm required env vars set in Hostinger (names in `HOSTINGER_DEPLOYMENT.md` / `.env.example`); no secrets in repo.
- [ ] Confirm S3-compatible storage configured (not Hostinger local disk).
- [ ] Confirm Resend sender/domain and Turnstile keys (if used).
- [ ] Confirm Inngest production execution model (Hostinger alone may be insufficient for cron/background workers; verify officially).
- [ ] Confirm `RUN_PRISMA_MIGRATE_DEPLOY` is NOT set for routine/preview builds.

## Migration (controlled)

- [ ] Run `pnpm exec prisma migrate deploy` (or `pnpm db:deploy`) manually against reviewed production `DATABASE_URL`.
- [ ] Do not run migrations from preview builds or routine app startup.
- [ ] Record migration result and DB backup reference.

## Deploy

- [ ] Build with `pnpm build` (`node scripts/build.mjs`: generate + next build only; migrations skipped unless explicit opt-in).
- [ ] Deploy artifact/runtime expected by Hostinger.
- [ ] Start command verified on Hostinger (`pnpm start` or `node .next/standalone/server.js` per Hostinger config).
- [ ] Confirm `/api/inngest` is reachable (HTTPS) if Inngest is used.

## Smoke tests (post-deploy)

- [ ] Public pages load.
- [ ] Public enquiry submit succeeds.
- [ ] Enquiry tracking works.
- [ ] CMS login works; CMS publish flow works.
- [ ] CRM login works.
- [ ] CRM enquiry flow works.
- [ ] Orders page loads.
- [ ] Upload/presigned URL flow works against S3-compatible storage.
- [ ] Email/notification path works (if enabled).
- [ ] Inngest functions registered and at least one safe test event/cron path verified.

## Rollback

- [ ] Previous app artifact available for rollback.
- [ ] DB backup/snapshot restore path identified.
- [ ] Env var changes recorded.

## Not verified in this phase

- Live Supabase migration/connectivity.
- Hostinger runtime worker/WebSocket limits (official confirmation needed).
- Inngest Cloud/external worker setup.
- Production S3/Resend/Turnstile/WhatsApp credentials.
- Playwright e2e against deployed environment.
- No `/api/health` endpoint exists in repo (healthcheck path not verified).

