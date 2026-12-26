 // Production build that also works before environment variables are added.
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

// Same files Next.js reads; values already set in the environment win.
for (const file of [".env.production.local", ".env.local", ".env.production", ".env"]) {
  if (existsSync(file)) process.loadEnvFile(file);
}

const hasDatabase = Boolean(process.env.DATABASE_URL);
const runMigrations = process.env.RUN_PRISMA_MIGRATE_DEPLOY === "true";

// Dummy values, used only by the build process so that imports do not crash.
// They are not saved anywhere and are not used when the app runs.
const placeholders = {
  DATABASE_URL: "postgresql://build:build@127.0.0.1:5432/build",
  BETTER_AUTH_SECRET: "build-only-placeholder-secret-not-for-runtime",
  BETTER_AUTH_URL: "http://localhost:3000",
  RESEND_API_KEY: "re_build_placeholder",
  MINIO_ENDPOINT: "http://localhost:9000",
  MINIO_ACCESS_KEY: "build",
  MINIO_SECRET_KEY: "build",
  MINIO_BUCKET: "build",
};

const env = { ...process.env };
for (const [name, value] of Object.entries(placeholders)) {
  if (!env[name]) env[name] = value;
}

const run = (command) => execSync(command, { stdio: "inherit", env });

run("prisma generate");
if (hasDatabase && runMigrations) {
  console.log("[build] RUN_PRISMA_MIGRATE_DEPLOY=true and DATABASE_URL is set: running prisma migrate deploy.");
  run("prisma migrate deploy");
} else if (!hasDatabase) {
  console.warn("[build] DATABASE_URL not set: skipping migrations. Add variables and run migrations separately.");
} else {
  console.warn("[build] DATABASE_URL is set but RUN_PRISMA_MIGRATE_DEPLOY is not 'true': skipping migrations.");
  console.warn("[build] Run migrations separately with: pnpm exec prisma migrate deploy (or set RUN_PRISMA_MIGRATE_DEPLOY=true for an intentional release build).");
}
// Webpack, because Turbopack's PostCSS worker crashes on the hosting server.
run("next build --webpack");
