import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, auth: vi.fn() };
});

import { createCustomerAction, markCompanyNotificationRead } from "@/app/app/actions";
import { markNotificationRead, updateContactDetails } from "@/app/portal/actions";
import { getActor, portalScoped } from "@/lib/tenant";
import { actAs } from "./session";
import { createCompany, createCustomer, createPortalUser, createSite, prisma, resetDb } from "./db";
import { toFormData } from "./forms";

beforeEach(async () => {
  await resetDb();
});

async function buildPortalFixture() {
  const company = await createCompany();
  const mine = await createCustomer(company.id, "My Client");
  const other = await createCustomer(company.id, "Another Client");
  await createSite(company.id, mine.id, "My Site");
  await createSite(company.id, other.id, "Other Site");
  const portal = await createPortalUser(company.id, mine.id);
  return { company, mine, other, portal };
}

describe("customer portal isolation", () => {
  it("scopes a portal user to their own customer's sites only", async () => {
    const { mine, portal } = await buildPortalFixture();
    actAs(portal.id);

    const actor = await getActor();
    expect(actor?.isCustomerPortal).toBe(true);
    expect(actor?.customerIds).toEqual([mine.id]);

    const sites = await portalScoped(actor!).sites();
    expect(sites).toHaveLength(1);
    expect(sites[0].customerId).toBe(mine.id);

    const otherSite = await prisma.site.findFirstOrThrow({ where: { name: "Other Site" } });
    await expect(portalScoped(actor!).site(otherSite.id)).rejects.toThrow();
  });

  it("forbids portal users from company workspace actions", async () => {
    const { portal } = await buildPortalFixture();
    actAs(portal.id);

    const state = await createCustomerAction(null, toFormData({ name: "Sneaky Customer" }));
    expect(state?.ok).toBe(false);

    const notification = await markCompanyNotificationRead({
      notificationId: "00000000-0000-0000-0000-000000000000",
    });
    expect(notification.ok).toBe(false);

    expect(await prisma.customer.count({ where: { name: "Sneaky Customer" } })).toBe(0);
  });

  it("lets a portal user edit only their own contact details", async () => {
    const { company, mine, portal } = await buildPortalFixture();
    const otherPortal = await createPortalUser(company.id, mine.id);
    actAs(portal.id);

    const state = await updateContactDetails(null, toFormData({ name: "Renamed Portal User", phone: "011 555 0000" }));
    expect(state?.ok).toBe(true);

    const me = await prisma.user.findUniqueOrThrow({ where: { id: portal.id } });
    expect(me.name).toBe("Renamed Portal User");
    expect(me.phone).toBe("011 555 0000");

    const untouched = await prisma.user.findUniqueOrThrow({ where: { id: otherPortal.id } });
    expect(untouched.name).toBe("Portal User");

    expect(await prisma.auditLog.count({ where: { action: "portal.profile.updated", userId: portal.id } })).toBe(1);
  });

  it("denies portal access when the customer account is inactive", async () => {
    const { mine, portal } = await buildPortalFixture();
    await prisma.customer.update({ where: { id: mine.id }, data: { status: "INACTIVE" } });

    actAs(portal.id);
    expect(await getActor()).toBeNull();
  });

  it("only marks notifications belonging to the portal user's own company", async () => {
    const { company, portal } = await buildPortalFixture();
    const mineNotification = await prisma.notification.create({
      data: { companyId: company.id, type: "announcement", title: "Notice for my company" },
    });

    const otherCompany = await createCompany({ name: "Foreign Company" });
    const foreignNotification = await prisma.notification.create({
      data: { companyId: otherCompany.id, type: "announcement", title: "Foreign notice" },
    });

    actAs(portal.id);
    expect((await markNotificationRead({ notificationId: mineNotification.id })).ok).toBe(true);
    expect((await markNotificationRead({ notificationId: foreignNotification.id })).ok).toBe(false);

    expect(
      (await prisma.notification.findUniqueOrThrow({ where: { id: mineNotification.id } })).readAt,
    ).not.toBeNull();
    expect(
      (await prisma.notification.findUniqueOrThrow({ where: { id: foreignNotification.id } })).readAt,
    ).toBeNull();
  });
});
