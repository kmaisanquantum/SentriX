import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, auth: vi.fn() };
});

import { activateCompanyAction, approveCompanyAction, suspendCompanyAction } from "@/app/admin/actions";
import { actAs } from "./session";
import { createCompany, createMember, createPlatformAdmin, prisma, resetDb } from "./db";

beforeEach(async () => {
  await resetDb();
});

describe("platform admin company lifecycle", () => {
  it("approves a pending company: activates it and its invited members, starts a trial, audits and notifies", async () => {
    const company = await createCompany({ status: "PENDING" });
    const admin = await createMember(company.id, "COMPANY_ADMIN", { status: "INVITED", password: null });
    const platform = await createPlatformAdmin();
    actAs(platform.id);

    const result = await approveCompanyAction({ companyId: company.id });
    expect(result.ok).toBe(true);

    const refreshed = await prisma.company.findUniqueOrThrow({ where: { id: company.id } });
    expect(refreshed.status).toBe("ACTIVE");
    expect(refreshed.approvedAt).not.toBeNull();

    expect((await prisma.user.findUniqueOrThrow({ where: { id: admin.id } })).status).toBe("ACTIVE");

    const subscription = await prisma.subscription.findFirst({ where: { companyId: company.id }, include: { plan: true } });
    expect(subscription?.status).toBe("TRIAL");
    expect(subscription?.plan.tier).toBe("STARTER");

    expect(await prisma.auditLog.count({ where: { action: "company.approved", companyId: company.id } })).toBe(1);
    expect(await prisma.notification.count({ where: { companyId: company.id, type: "company.status" } })).toBeGreaterThan(0);
  });

  it("rejects a non-platform-admin trying to approve", async () => {
    const company = await createCompany({ status: "PENDING" });
    const admin = await createMember(company.id, "COMPANY_ADMIN");
    actAs(admin.id);

    const result = await approveCompanyAction({ companyId: company.id });
    expect(result.ok).toBe(false);
    expect((await prisma.company.findUniqueOrThrow({ where: { id: company.id } })).status).toBe("PENDING");
  });

  it("suspends and then re-activates a company", async () => {
    const company = await createCompany({ status: "ACTIVE" });
    const platform = await createPlatformAdmin();
    actAs(platform.id);

    expect((await suspendCompanyAction({ companyId: company.id })).ok).toBe(true);
    expect((await prisma.company.findUniqueOrThrow({ where: { id: company.id } })).status).toBe("SUSPENDED");

    expect((await activateCompanyAction({ companyId: company.id })).ok).toBe(true);
    expect((await prisma.company.findUniqueOrThrow({ where: { id: company.id } })).status).toBe("ACTIVE");
  });
});
