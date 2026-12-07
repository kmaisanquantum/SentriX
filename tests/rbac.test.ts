import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, auth: vi.fn() };
});

import {
  createCustomerAction,
  createSiteAction,
  inviteUserAction,
  updateCompanySettingsAction,
} from "@/app/app/actions";
import { ROLE_PERMISSIONS, type RoleKey } from "@/lib/permissions";
import { actAs } from "./session";
import { createCompany, createCustomer, createMember, giveSubscription, resetDb } from "./db";
import { toFormData } from "./forms";

const COMPANY_ROLES: RoleKey[] = ["COMPANY_ADMIN", "OPERATIONS_MANAGER", "SUPERVISOR", "SECURITY_OFFICER"];

beforeEach(async () => {
  await resetDb();
});

describe("role permissions vs protected actions", () => {
  it("enforces the permission matrix on every write action", async () => {
    const company = await createCompany();
    await giveSubscription(company.id, "PROFESSIONAL");
    const sharedCustomer = await createCustomer(company.id, "Shared Customer");

    for (const roleKey of COMPANY_ROLES) {
      const member = await createMember(company.id, roleKey, { email: `${roleKey.toLowerCase()}-rbac@user.test` });
      actAs(member.id);
      const perms = ROLE_PERMISSIONS[roleKey];

      const customerState = await createCustomerAction(null, toFormData({ name: `Client ${roleKey}` }));
      expect(customerState?.ok, `${roleKey} → customers:write`).toBe(perms.includes("customers:write"));

      const siteState = await createSiteAction(
        null,
        toFormData({ name: `Site ${roleKey}`, reference: `REF-${roleKey}`, customerId: sharedCustomer.id }),
      );
      expect(siteState?.ok, `${roleKey} → sites:write`).toBe(perms.includes("sites:write"));

      const inviteState = await inviteUserAction(
        null,
        toFormData({ name: "Invitee", email: `invitee-${roleKey.toLowerCase()}@user.test`, roleKey: "SUPERVISOR" }),
      );
      expect(inviteState?.ok, `${roleKey} → users:write`).toBe(perms.includes("users:write"));

      const companyState = await updateCompanySettingsAction(null, toFormData({ email: "ops@company.test" }));
      expect(companyState?.ok, `${roleKey} → company:write`).toBe(perms.includes("company:write"));
    }
  });

  it("gives the security officer read-only access", async () => {
    const company = await createCompany();
    await giveSubscription(company.id, "PROFESSIONAL");
    const officer = await createMember(company.id, "SECURITY_OFFICER");
    actAs(officer.id);

    const perms = ROLE_PERMISSIONS.SECURITY_OFFICER;
    expect(perms).not.toContain("customers:write");
    expect(perms).not.toContain("sites:write");
    expect(perms).not.toContain("users:write");
    expect(perms).not.toContain("company:write");
    expect(perms).not.toContain("company:read");
    expect(perms).not.toContain("subscriptions:read");
    expect(perms).not.toContain("integrations:read");
    expect(perms).toContain("customers:read");
    expect(perms).toContain("sites:read");

    expect((await createCustomerAction(null, toFormData({ name: "Nope" })))?.ok).toBe(false);
    expect(
      (await inviteUserAction(null, toFormData({ name: "Nope", email: "nope@user.test", roleKey: "SUPERVISOR" })))?.ok,
    ).toBe(false);
    expect((await updateCompanySettingsAction(null, toFormData({ email: "nope@company.test" })))?.ok).toBe(false);
  });
});
