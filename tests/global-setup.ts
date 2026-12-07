import { execSync } from "node:child_process";
import { PrismaClient, type PlanTier } from "@prisma/client";

// Runs once before the whole suite: applies migrations (incl. the audit trigger) and seeds
// roles/permissions/plans/integrations into the dedicated test database.
const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://sentrix:sentrix@127.0.0.1:5432/sentrix_test?schema=public";

const PLAN_MODULES: Record<PlanTier, string[]> = {
  STARTER: ["customers", "sites"],
  GROWTH: ["customers", "sites", "reports", "incidents"],
  PROFESSIONAL: ["customers", "sites", "reports", "incidents", "integrations"],
  ENTERPRISE: ["customers", "sites", "reports", "incidents", "integrations", "api"],
};

export default async function setup() {
  const env = { ...process.env, DATABASE_URL: TEST_DATABASE_URL, SEED_DEMO: "" };
  execSync("npx prisma migrate deploy", { stdio: "inherit", env });
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });

  // Existing test databases keep plan rows between runs; keep their module lists in sync with code.
  const db = new PrismaClient({ datasources: { db: { url: TEST_DATABASE_URL } } });
  for (const [tier, modules] of Object.entries(PLAN_MODULES) as [PlanTier, string[]][]) {
    await db.subscriptionPlan.update({ where: { tier }, data: { modules } });
  }
  await db.$disconnect();
}
