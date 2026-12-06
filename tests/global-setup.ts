import { execSync } from "node:child_process";

// Runs once before the whole suite: applies migrations (incl. the audit trigger) and seeds
// roles/permissions/plans/integrations into the dedicated test database.
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://sentrix:sentrix@127.0.0.1:5432/sentrix_test?schema=public";

export default function setup() {
  const env = { ...process.env, DATABASE_URL: TEST_DATABASE_URL, SEED_DEMO: "" };
  execSync("npx prisma migrate deploy", { stdio: "inherit", env });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
}
