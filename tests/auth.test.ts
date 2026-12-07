import { beforeEach, describe, expect, it } from "vitest";
import { authorizeCredentials, MAX_FAILED_LOGINS } from "@/lib/auth";
import { createCompany, createMember, prisma, resetDb, TEST_PASSWORD } from "./db";

beforeEach(async () => {
  await resetDb();
});

describe("credentials login", () => {
  it("authenticates a valid password and records a success audit entry", async () => {
    const company = await createCompany();
    const user = await createMember(company.id, "COMPANY_ADMIN", { email: "login-ok@user.test" });

    const result = await authorizeCredentials({ email: "login-ok@user.test", password: TEST_PASSWORD });

    expect(result).toMatchObject({ id: user.id, email: "login-ok@user.test" });
    const refreshed = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(refreshed.lastLoginAt).not.toBeNull();
    expect(await prisma.auditLog.count({ where: { action: "auth.login.success" } })).toBe(1);
  });

  it("rejects a wrong password and locks the account after repeated failures", async () => {
    const company = await createCompany();
    const user = await createMember(company.id, "COMPANY_ADMIN", { email: "lock@user.test" });

    for (let i = 0; i < MAX_FAILED_LOGINS; i++) {
      const result = await authorizeCredentials({ email: "lock@user.test", password: "definitely-wrong" });
      expect(result).toBeNull();
    }

    const locked = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(locked.lockedUntil).not.toBeNull();
    expect(locked.lockedUntil!.getTime()).toBeGreaterThan(Date.now());

    // Even the correct password is refused while locked.
    const blocked = await authorizeCredentials({ email: "lock@user.test", password: TEST_PASSWORD });
    expect(blocked).toBeNull();
  });

  it("refuses suspended users, invited users, and users that have not set a password", async () => {
    const company = await createCompany();
    await createMember(company.id, "SUPERVISOR", { email: "suspended@user.test", status: "SUSPENDED" });
    await createMember(company.id, "SUPERVISOR", { email: "invited@user.test", status: "INVITED", password: null });
    // Registration stores a password before platform approval; the INVITED status must still block login.
    await createMember(company.id, "SUPERVISOR", { email: "pending@user.test", status: "INVITED" });

    expect(await authorizeCredentials({ email: "suspended@user.test", password: TEST_PASSWORD })).toBeNull();
    expect(await authorizeCredentials({ email: "invited@user.test", password: TEST_PASSWORD })).toBeNull();
    expect(await authorizeCredentials({ email: "pending@user.test", password: TEST_PASSWORD })).toBeNull();
  });
});
