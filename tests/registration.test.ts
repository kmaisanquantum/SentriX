import { beforeEach, describe, expect, it } from "vitest";
import { registerCompany } from "@/app/(auth)/actions";
import { registerLimiter } from "@/lib/rate-limit";
import { prisma, resetDb } from "./db";

const REGISTRATION_IP = "203.0.113.7"; // matches the mocked x-forwarded-for header

function toFormData(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

function validRegistration(overrides: Record<string, string> = {}): FormData {
  return toFormData({
    companyName: "Zenith Security",
    country: "South Africa",
    province: "Gauteng",
    city: "Johannesburg",
    contactPerson: "Ann Admin",
    companyEmail: "ops@zenith.test",
    adminName: "Ann Admin",
    adminEmail: "ann@zenith.test",
    password: "A-very-long-passphrase-123",
    confirmPassword: "A-very-long-passphrase-123",
    ...overrides,
  });
}

beforeEach(async () => {
  await resetDb();
  registerLimiter.reset(REGISTRATION_IP);
});

describe("public company registration", () => {
  it("creates a PENDING company, an invited COMPANY_ADMIN and a platform-admin notification", async () => {
    const state = await registerCompany(null, validRegistration());

    expect(state?.ok).toBe(true);

    const company = await prisma.company.findFirstOrThrow({ where: { name: "Zenith Security" } });
    expect(company.status).toBe("PENDING");
    expect(company.approvedAt).toBeNull();

    const user = await prisma.user.findUniqueOrThrow({ where: { email: "ann@zenith.test" } });
    expect(user.status).toBe("INVITED");
    expect(user.passwordHash).toBeTruthy();

    const membership = await prisma.companyMembership.findFirstOrThrow({
      where: { userId: user.id, companyId: company.id },
      include: { role: true },
    });
    expect(membership.role.key).toBe("COMPANY_ADMIN");

    const notification = await prisma.notification.findFirst({ where: { companyId: null, type: "company.pending" } });
    expect(notification).not.toBeNull();

    const audit = await prisma.auditLog.findFirst({ where: { action: "company.registered" } });
    expect(audit).not.toBeNull();
  });

  it("rejects a duplicate admin email and does not create a second company", async () => {
    await registerCompany(null, validRegistration({ adminEmail: "dup@zenith.test" }));

    const state = await registerCompany(null, validRegistration({ adminEmail: "dup@zenith.test", companyName: "Other Co" }));

    expect(state?.ok).toBe(false);
    expect(await prisma.company.count()).toBe(1);
  });

  it("rejects invalid input (short password) via zod", async () => {
    const state = await registerCompany(null, validRegistration({ password: "short", confirmPassword: "short" }));
    expect(state?.ok).toBe(false);
    expect(await prisma.company.count()).toBe(0);
  });
});
