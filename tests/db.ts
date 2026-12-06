import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

export const prisma = new PrismaClient();

// Wipes all tenant data between tests while keeping reference data (roles, permissions, plans,
// integrations). AuditLog is truncated because the append-only trigger blocks DELETE.
export async function resetDb(): Promise<void> {
  await prisma.$executeRawUnsafe(
    `TRUNCATE TABLE "AuditLog","Notification","CustomerUser","Site","Customer","IntegrationConfiguration","Subscription","CompanyMembership","AuthToken","Company","User" RESTART IDENTITY CASCADE`,
  );
}

export const TEST_PASSWORD = "Sup3r-Secret-Passphrase!";

export async function roleId(key: string): Promise<string> {
  const role = await prisma.role.findUniqueOrThrow({ where: { key } });
  return role.id;
}

export async function createCompany(opts: { name?: string; status?: "PENDING" | "ACTIVE" | "SUSPENDED" | "REJECTED"; slug?: string } = {}) {
  const name = opts.name ?? "Acme Security";
  return prisma.company.create({
    data: {
      slug: opts.slug ?? `${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${Math.random().toString(36).slice(2, 8)}`,
      name,
      country: "South Africa",
      contactPerson: "Owner",
      email: `${Math.random().toString(36).slice(2, 8)}@company.test`,
      status: opts.status ?? "ACTIVE",
      approvedAt: opts.status === "ACTIVE" ? new Date() : null,
    },
  });
}

export async function createMember(
  companyId: string,
  roleKey: string,
  opts: { email?: string; status?: "INVITED" | "ACTIVE" | "SUSPENDED"; password?: string | null; name?: string } = {},
) {
  const email = opts.email ?? `${roleKey.toLowerCase()}-${Math.random().toString(36).slice(2, 8)}@user.test`;
  // password === null → user has never set a password (a pure invitation); undefined → the default test password.
  const passwordHash =
    opts.password === null ? null : await bcrypt.hash(opts.password ?? TEST_PASSWORD, 10);
  const user = await prisma.user.create({
    data: { email, name: opts.name ?? roleKey, status: opts.status ?? "ACTIVE", passwordHash },
  });
  await prisma.companyMembership.create({ data: { userId: user.id, companyId, roleId: await roleId(roleKey) } });
  return user;
}

export async function createPlatformAdmin(email = `admin-${Math.random().toString(36).slice(2, 8)}@platform.test`) {
  return prisma.user.create({
    data: { email, name: "Platform Admin", status: "ACTIVE", isPlatformAdmin: true, passwordHash: await bcrypt.hash(TEST_PASSWORD, 10) },
  });
}

export async function createCustomer(companyId: string, name = "Customer Co") {
  return prisma.customer.create({ data: { companyId, name } });
}

export async function createSite(companyId: string, customerId: string, name = "Site One") {
  return prisma.site.create({
    data: { companyId, customerId, name, reference: `REF-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, latitude: -26.2, longitude: 28.04 },
  });
}

export async function createPortalUser(companyId: string, customerId: string, roleKey: "CUSTOMER_ADMIN" | "CUSTOMER_VIEWER" = "CUSTOMER_ADMIN") {
  const email = `portal-${Math.random().toString(36).slice(2, 8)}@user.test`;
  const user = await prisma.user.create({
    data: { email, name: "Portal User", status: "ACTIVE", passwordHash: await bcrypt.hash(TEST_PASSWORD, 10) },
  });
  await prisma.customerUser.create({ data: { userId: user.id, customerId, companyId, roleId: await roleId(roleKey) } });
  return user;
}

export async function giveSubscription(companyId: string, tier: "STARTER" | "GROWTH" | "PROFESSIONAL" | "ENTERPRISE" = "STARTER", status: "TRIAL" | "ACTIVE" = "ACTIVE") {
  const plan = await prisma.subscriptionPlan.findUniqueOrThrow({ where: { tier } });
  return prisma.subscription.create({ data: { companyId, planId: plan.id, status } });
}
