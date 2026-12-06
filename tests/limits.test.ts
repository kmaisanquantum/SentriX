import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, auth: vi.fn() };
});

import { createCustomerAction, createSiteAction, inviteUserAction } from "@/app/app/actions";
import { actAs } from "./session";
import { createCompany, createMember, giveSubscription, prisma, resetDb } from "./db";
import { toFormData } from "./forms";

// STARTER plan: maxUsers 5, maxCustomers 10, maxSites 20 (from prisma/seed.ts).
beforeEach(async () => {
  await resetDb();
});

describe("subscription limit enforcement", () => {
  it("blocks creating customers beyond the plan limit", async () => {
    const company = await createCompany();
    await giveSubscription(company.id, "STARTER");
    const admin = await createMember(company.id, "COMPANY_ADMIN");
    actAs(admin.id);

    await prisma.customer.createMany({
      data: Array.from({ length: 10 }, (_, i) => ({ companyId: company.id, name: `Customer ${i}` })),
    });

    const state = await createCustomerAction(null, toFormData({ name: "One Too Many" }));
    expect(state?.ok).toBe(false);
    expect(state?.message).toMatch(/maximum|upgrade/i);
    expect(await prisma.customer.count({ where: { companyId: company.id, deletedAt: null } })).toBe(10);
  });

  it("blocks creating sites beyond the plan limit", async () => {
    const company = await createCompany();
    await giveSubscription(company.id, "STARTER");
    const admin = await createMember(company.id, "COMPANY_ADMIN");
    actAs(admin.id);

    const customer = await prisma.customer.create({ data: { companyId: company.id, name: "Anchor Customer" } });
    await prisma.site.createMany({
      data: Array.from({ length: 20 }, (_, i) => ({
        companyId: company.id,
        customerId: customer.id,
        name: `Site ${i}`,
        reference: `REF-${i}`,
      })),
    });

    const state = await createSiteAction(
      null,
      toFormData({ name: "Site Overflow", reference: "REF-OVERFLOW", customerId: customer.id }),
    );
    expect(state?.ok).toBe(false);
    expect(state?.message).toMatch(/maximum|upgrade/i);
  });

  it("blocks inviting users beyond the plan limit (seats count pending invitations)", async () => {
    const company = await createCompany();
    await giveSubscription(company.id, "STARTER");
    const admin = await createMember(company.id, "COMPANY_ADMIN");
    actAs(admin.id);

    // Admin already occupies 1 seat; add 4 more to reach the STARTER limit of 5.
    for (let i = 0; i < 4; i++) await createMember(company.id, "SUPERVISOR", { email: `seat-${i}@user.test` });

    const state = await inviteUserAction(
      null,
      toFormData({ name: "Extra Seat", email: "extra-seat@user.test", roleKey: "SUPERVISOR" }),
    );
    expect(state?.ok).toBe(false);
    expect(state?.message).toMatch(/maximum|upgrade/i);
  });

  it("blocks invitations when the company has no active subscription", async () => {
    const company = await createCompany();
    const admin = await createMember(company.id, "COMPANY_ADMIN");
    actAs(admin.id);

    const state = await inviteUserAction(
      null,
      toFormData({ name: "No Plan", email: "no-plan@user.test", roleKey: "SUPERVISOR" }),
    );
    expect(state?.ok).toBe(false);
    expect(state?.message).toMatch(/subscription/i);
  });
});
