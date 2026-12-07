// Dev seed: roles/permissions, plans, integration placeholders (+ demo tenant when SEED_DEMO=true).
// All demo rows are flagged isDemo=true. Demo users get a random password printed once; no default passwords.
import { PrismaClient, PlanTier } from "@prisma/client";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { PERMISSIONS, ROLE_PERMISSIONS, ROLE_NAMES, type RoleKey } from "../src/lib/permissions";

const db = new PrismaClient();

async function main() {
  for (const p of PERMISSIONS) await db.permission.upsert({ where: { key: p }, update: {}, create: { key: p } });
  for (const key of Object.keys(ROLE_PERMISSIONS) as RoleKey[]) {
    const role = await db.role.upsert({ where: { key }, update: { name: ROLE_NAMES[key] }, create: { key, name: ROLE_NAMES[key] } });
    await db.rolePermission.deleteMany({ where: { roleId: role.id } });
    for (const p of ROLE_PERMISSIONS[key]) {
      const perm = await db.permission.findUniqueOrThrow({ where: { key: p } });
      await db.rolePermission.create({ data: { roleId: role.id, permissionId: perm.id } });
    }
  }
  const plans: [PlanTier, string, number, number, number, number, number, string[]][] = [
    ["STARTER", "Starter", 49, 490, 5, 10, 20, ["customers", "sites"]],
    ["GROWTH", "Growth", 149, 1490, 20, 50, 100, ["customers", "sites", "reports", "incidents"]],
    ["PROFESSIONAL", "Professional", 399, 3990, 75, 250, 500, ["customers", "sites", "reports", "incidents", "integrations"]],
    ["ENTERPRISE", "Enterprise", 999, 9990, 500, 2000, 5000, ["customers", "sites", "reports", "incidents", "integrations", "api"]],
  ];
  for (const [tier, name, m, a, u, c, s, modules] of plans)
    await db.subscriptionPlan.upsert({ where: { tier }, update: {}, create: { tier, name, monthlyPrice: m, annualPrice: a, maxUsers: u, maxCustomers: c, maxSites: s, modules, description: `${name} plan (placeholder pricing; edit in admin)` } });

  const integrations = [
    ["frigate", "Frigate CCTV", "Video surveillance", "Camera feeds, events and video intelligence. Planned for Phase 2.", "/docs/integrations#frigate"],
    ["traccar", "Traccar GPS Tracking", "Tracking", "Vehicle and asset tracking. Planned for Phase 3.", "/docs/integrations#traccar"],
    ["guard-patrol", "Guard & Patrol Management", "Operations", "Guard tours, check-ins and incident operations. Planned for Phase 4.", "/docs/integrations#guard-patrol"],
    ["drones", "Drone Systems", "Aerial", "Drone telemetry and aerial surveillance. Planned for Phase 5.", "/docs/integrations#drones"],
    ["external-api", "External APIs", "Developer", "Webhooks and public API access. Planned.", "/docs/integrations#external-api"],
  ] as const;
  for (const [key, name, category, description, docsUrl] of integrations)
    await db.integration.upsert({
      where: { key },
      update: { name, category, description, docsUrl, available: false },
      create: { key, name, category, description, docsUrl, available: false },
    });

  if (process.env.SEED_DEMO === "true") {
    const pw = crypto.randomBytes(12).toString("base64url");
    const hash = await bcrypt.hash(pw, 12);
    const admin = await db.role.findUniqueOrThrow({ where: { key: "COMPANY_ADMIN" } });
    const company = await db.company.upsert({
      where: { slug: "demo-guardian-security" }, update: {},
      create: { slug: "demo-guardian-security", name: "[DEMO] Guardian Security Services", country: "South Africa", province: "Gauteng", city: "Johannesburg", contactPerson: "Demo Admin", email: "demo-admin@example.com", status: "ACTIVE", approvedAt: new Date(), isDemo: true },
    });
    const user = await db.user.upsert({ where: { email: "demo-admin@example.com" }, update: {}, create: { email: "demo-admin@example.com", name: "Demo Admin", passwordHash: hash, status: "ACTIVE", isDemo: true } });
    await db.companyMembership.upsert({ where: { userId_companyId: { userId: user.id, companyId: company.id } }, update: {}, create: { userId: user.id, companyId: company.id, roleId: admin.id } });
    const plan = await db.subscriptionPlan.findUniqueOrThrow({ where: { tier: "GROWTH" } });
    if (!(await db.subscription.count({ where: { companyId: company.id } })))
      await db.subscription.create({ data: { companyId: company.id, planId: plan.id, status: "TRIAL", renewsAt: new Date(Date.now() + 14 * 864e5) } });
    if (!(await db.customer.count({ where: { companyId: company.id } }))) {
      const cust = await db.customer.create({ data: { companyId: company.id, name: "[DEMO] Sandton Retail Park", industry: "Retail", contactPerson: "Jane Demo", email: "jane@example.com", isDemo: true } });
      await db.site.create({ data: { companyId: company.id, customerId: cust.id, name: "[DEMO] Main Entrance", reference: "DEMO-001", city: "Sandton", province: "Gauteng", latitude: -26.1076, longitude: 28.0567, isDemo: true } });
    }
    console.log(`\nDemo login: demo-admin@example.com / ${pw}\n(random; printed once; re-run on a fresh DB to regenerate)`);
  }
}
main().finally(() => db.$disconnect());
