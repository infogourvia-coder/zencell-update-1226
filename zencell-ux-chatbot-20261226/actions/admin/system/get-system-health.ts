"use server";

import { readdir } from "node:fs/promises";
import path from "node:path";
import { prismadb } from "@/lib/prisma";
import { requireRole, AuthenticationError, AuthorizationError } from "@/lib/authz";
import {
  DEFAULT_BUSINESS_TIMEZONE,
  getTodayRangeInTimeZone,
} from "@/lib/business-time";
import { getBusinessTimezone } from "@/lib/business-time-server";
import { describeDatabaseError, isMissingSchemaError } from "@/lib/prisma-errors";

export type EnvCheckItem = {
  name: string;
  configured: boolean;
  required: boolean;
  note: string;
};

export type MigrationHealth = {
  state: "ok" | "pending" | "failed" | "missingTable" | "error";
  repoCount: number;
  appliedCount: number;
  pending: string[];
  failed: string[];
  message: string;
};

export type SystemHealthReport = {
  checkedAt: string;
  database: {
    connected: boolean;
    latencyMs: number | null;
    databaseName: string | null;
    pgVectorInstalled: boolean | null;
    errorMessage: string | null;
  };
  migrations: MigrationHealth;
  timezone: {
    timeZone: string;
    todayDateKey: string;
    todayStartUtc: string;
    todayEndUtc: string;
  };
  envChecks: EnvCheckItem[];
};

const ENV_SPEC: Array<{ name: string; required: boolean; note: string }> = [
  { name: "DATABASE_URL", required: true, note: "PostgreSQL connection string" },
  { name: "BETTER_AUTH_SECRET", required: true, note: "Session signing secret" },
  { name: "BETTER_AUTH_URL", required: true, note: "Auth base URL" },
  { name: "NEXT_PUBLIC_APP_URL", required: true, note: "Public site URL" },
  { name: "EMAIL_ENCRYPTION_KEY", required: true, note: "Credential encryption key" },
  { name: "RESEND_API_KEY", required: false, note: "Email delivery via Resend" },
  { name: "EMAIL_FROM", required: false, note: "Verified transactional sender" },
  { name: "MINIO_ENDPOINT", required: false, note: "S3-compatible object storage" },
  { name: "INNGEST_EVENT_KEY", required: false, note: "Background job event delivery" },
  { name: "INNGEST_SIGNING_KEY", required: false, note: "Background job webhook verification" },
  { name: "TURNSTILE_SECRET_KEY", required: false, note: "Enquiry form anti-bot secret" },
  { name: "NEXT_PUBLIC_TURNSTILE_SITE_KEY", required: false, note: "Enquiry form anti-bot site key" },
];

async function readRepoMigrationNames(): Promise<string[]> {
  try {
    const dir = path.join(process.cwd(), "prisma", "migrations");
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter((e) => e.isDirectory())
      .map((e) => e.name)
      .sort();
  } catch (err) {
    console.error("[SYSTEM_HEALTH_READ_MIGRATIONS_DIR]", err);
    return [];
  }
}

export async function getSystemHealth(): Promise<
  | { ok: true; report: SystemHealthReport }
  | { ok: false; error: string }
> {
  try {
    await requireRole(["admin"]);
  } catch (e) {
    if (e instanceof AuthenticationError) return { ok: false, error: "Unauthorized" };
    if (e instanceof AuthorizationError) return { ok: false, error: "Forbidden — admin access required." };
    throw e;
  }

  const now = new Date();
  const envChecks: EnvCheckItem[] = ENV_SPEC.map((spec) => ({
    ...spec,
    configured: Boolean(process.env[spec.name]?.trim()),
  }));

  const repoMigrations = await readRepoMigrationNames();

  let connected = false;
  let latencyMs: number | null = null;
  let databaseName: string | null = null;
  let pgVectorInstalled: boolean | null = null;
  let dbErrorMessage: string | null = null;
  let activeTimeZone = DEFAULT_BUSINESS_TIMEZONE;

  const start = Date.now();
  try {
    const pingRows = (await prismadb.$queryRaw`
      SELECT current_database() AS db_name
    `) as Array<{ db_name: string }>;
    latencyMs = Date.now() - start;
    connected = true;
    databaseName = pingRows[0]?.db_name ?? null;

    const extRows = (await prismadb.$queryRaw`
      SELECT extname FROM pg_extension WHERE extname = 'vector'
    `) as Array<{ extname: string }>;
    pgVectorInstalled = extRows.length > 0;
  } catch (err) {
    latencyMs = Date.now() - start;
    connected = false;
    console.error("[SYSTEM_HEALTH_DB_PING]", err);
    dbErrorMessage = describeDatabaseError(err, "Database connection failed");
  }

  let migrations: MigrationHealth;
  if (!connected) {
    migrations = {
      state: "error",
      repoCount: repoMigrations.length,
      appliedCount: 0,
      pending: [],
      failed: [],
      message: "Skipped because database connection failed.",
    };
  } else {
    try {
      const appliedRows = (await prismadb.$queryRaw`
        SELECT migration_name, finished_at, rolled_back_at
        FROM "_prisma_migrations"
        ORDER BY started_at ASC
      `) as Array<{
        migration_name: string;
        finished_at: Date | null;
        rolled_back_at: Date | null;
      }>;

      const appliedSet = new Set<string>();
      const failedSet = new Set<string>();
      for (const row of appliedRows) {
        if (row.finished_at && !row.rolled_back_at) {
          appliedSet.add(row.migration_name);
        } else if (!row.finished_at && !row.rolled_back_at) {
          failedSet.add(row.migration_name);
        }
      }

      const pending = repoMigrations.filter((name) => !appliedSet.has(name));
      const failed = Array.from(failedSet).sort();

      if (failed.length > 0) {
        migrations = {
          state: "failed",
          repoCount: repoMigrations.length,
          appliedCount: appliedSet.size,
          pending,
          failed,
          message: `${failed.length} failed migration(s) found. See docs/DEPLOY_MIGRATIONS.md for prisma migrate resolve steps.`,
        };
      } else if (pending.length > 0) {
        migrations = {
          state: "pending",
          repoCount: repoMigrations.length,
          appliedCount: appliedSet.size,
          pending,
          failed: [],
          message: `${pending.length} pending migration(s) need to be applied via pnpm db:deploy after backup.`,
        };
      } else {
        migrations = {
          state: "ok",
          repoCount: repoMigrations.length,
          appliedCount: appliedSet.size,
          pending: [],
          failed: [],
          message: "All repository migrations are applied.",
        };
      }
    } catch (err) {
      const e = err as { code?: string; meta?: { code?: string }; message?: string };
      const isMissingMigrationsTable =
        isMissingSchemaError(err) ||
        e?.meta?.code === "42P01" ||
        (e?.code === "P2010" && String(e?.message ?? "").includes("_prisma_migrations"));
      if (isMissingMigrationsTable) {
        migrations = {
          state: "missingTable",
          repoCount: repoMigrations.length,
          appliedCount: 0,
          pending: repoMigrations,
          failed: [],
          message: "_prisma_migrations table does not exist yet. Run pnpm db:deploy on this database after backup.",
        };
      } else {
        console.error("[SYSTEM_HEALTH_MIGRATIONS]", err);
        migrations = {
          state: "error",
          repoCount: repoMigrations.length,
          appliedCount: 0,
          pending: [],
          failed: [],
          message: describeDatabaseError(err, "Could not inspect migration history"),
        };
      }
    }

    try {
      activeTimeZone = await getBusinessTimezone();
    } catch (err) {
      console.error("[SYSTEM_HEALTH_TIMEZONE]", err);
      activeTimeZone = DEFAULT_BUSINESS_TIMEZONE;
    }
  }

  const todayRange = getTodayRangeInTimeZone(activeTimeZone, now);

  return {
    ok: true,
    report: {
      checkedAt: now.toISOString(),
      database: {
        connected,
        latencyMs,
        databaseName,
        pgVectorInstalled,
        errorMessage: dbErrorMessage,
      },
      migrations,
      timezone: {
        timeZone: todayRange.timeZone,
        todayDateKey: todayRange.dateKey,
        todayStartUtc: todayRange.start.toISOString(),
        todayEndUtc: todayRange.end.toISOString(),
      },
      envChecks,
    },
  };
}
