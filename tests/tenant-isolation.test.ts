import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, auth: vi.fn() };
});

import {
  createSiteAction,
  deleteCustomerAction,
  deleteSiteAction,
  invitePortalUserAction,
  markCompanyNotificationRead,
  suspendUserAction,
  updateCustomerAction,
  updateSiteAction,
  updateUserRoleAction,
} from "@/app/app/actions";
import { markNotificationRead } from "@/app/portal/actions";
import { getActor, scoped } from "@/lib/tenant";
import { actAs } from "./session";
import { createCompany, createCustomer, createMember, createPortalUser, createSite, giveSubscription, prisma, resetDb } from "./db";
import { toFormData } from "./forms";

let companyA: { id: string };
let companyB: { id: string };
let aAdmin: { id: string };
let bAdmin: { id: string };
let aCustomer: { id: string };
let bCustomer: { id: string };
let bSite: { id: string };
let bMember: { id: string };
let aNotification: { id: string };
let bNotification: { id: string };

beforeEach(async () => {
  await resetDb();
  companyA = await createCompany({ name: "Company A" });
  companyB = await createCompany({ name: "Company B" });
  await giveSubscription(companyA.id, "PROFESSIONAL");
  await giveSubscription(companyB.id, "PROFESSIONAL");

  aAdmin = await createMember(companyA.id, "COMPANY_ADMIN", { email: "a-admin@user.test" });
  bAdmin = await createMember(companyB.id, "COMPANY_ADMIN", { email: "b-admin@user.test" });

  aCustomer = await createCustomer(companyA.id, "A Client");
  bCustomer = await createCustomer(companyB.id, "B Client");
  await createSite(companyA.id, aCustomer.id, "A Site");
  bSite = await createSite(companyB.id, bCustomer.id, "B Site");
  bMember = await createMember(companyB.id, "SUPERVISOR", { email: "b-staff@user.test" });

  aNotification = await prisma.notification.create({ data: { companyId: companyA.id, type: "test", title: "A notice" } });
  bNotification = await prisma.notification.create({ data: { companyId: companyB.id, type: "test", title: "B notice" } });
});

describe("tenant isolation — Company A must never reach Company B", () => {
  it("resolves Company A's actor with Company A's scope only", async () => {
    actAs(aAdmin.id);
    const actor = await getActor();
    expect(actor?.companyId).toBe(companyA.id);

    const customers = await scoped(actor!).customers();
    expect(customers.map((c) => c.id)).toEqual([aCustomer.id]);
    expect(bAdmin).toBeTruthy();
  });

  it("throws when reading another tenant's customer, site, member or notification", async () => {
    actAs(aAdmin.id);
    const scope = scoped((await getActor())!);

    await expect(scope.customer(bCustomer.id)).rejects.toThrow();
    await expect(scope.site(bSite.id)).rejects.toThrow();
    await expect(scope.member(bMember.id)).rejects.toThrow();
    await expect(scope.notification(bNotification.id)).rejects.toThrow();
  });

  it("refuses cross-tenant mutations through every workspace action", async () => {
    actAs(aAdmin.id);

    expect(
      (await updateCustomerAction(null, toFormData({ customerId: bCustomer.id, name: "Hijacked" })))?.ok,
    ).toBe(false);
    expect((await deleteCustomerAction({ customerId: bCustomer.id })).ok).toBe(false);
    expect(
      (
        await updateSiteAction(
          null,
          toFormData({ siteId: bSite.id, name: "Hijacked", reference: "HJ", customerId: aCustomer.id }),
        )
      )?.ok,
    ).toBe(false);
    expect((await deleteSiteAction({ siteId: bSite.id })).ok).toBe(false);
    expect((await suspendUserAction({ userId: bMember.id })).ok).toBe(false);
    expect((await updateUserRoleAction({ userId: bMember.id, roleKey: "SUPERVISOR" })).ok).toBe(false);
    expect((await markCompanyNotificationRead({ notificationId: bNotification.id })).ok).toBe(false);
    expect(
      (
        await invitePortalUserAction(
          null,
          toFormData({ customerId: bCustomer.id, name: "Spy", email: "spy@user.test", roleKey: "CUSTOMER_ADMIN" }),
        )
      )?.ok,
    ).toBe(false);
    expect(
      (await createSiteAction(null, toFormData({ name: "Hijack Site", reference: "HJ-1", customerId: bCustomer.id })))?.ok,
    ).toBe(false);

    // Nothing in Company B was touched.
    const customer = await prisma.customer.findUniqueOrThrow({ where: { id: bCustomer.id } });
    expect(customer.name).toBe("B Client");
    expect(customer.deletedAt).toBeNull();
    expect((await prisma.site.findUniqueOrThrow({ where: { id: bSite.id } })).deletedAt).toBeNull();
    expect((await prisma.user.findUniqueOrThrow({ where: { id: bMember.id } })).status).toBe("ACTIVE");
    expect((await prisma.notification.findUniqueOrThrow({ where: { id: bNotification.id } })).readAt).toBeNull();
    expect(await prisma.site.count({ where: { companyId: companyB.id, deletedAt: null } })).toBe(1);

    // Company A's own notification is still reachable.
    actAs(aAdmin.id);
    expect((await markCompanyNotificationRead({ notificationId: aNotification.id })).ok).toBe(true);
  });

  it("keeps a Company B portal user out of Company A's data", async () => {
    const bPortal = await createPortalUser(companyB.id, bCustomer.id);
    actAs(bPortal.id);

    const actor = await getActor();
    expect(actor?.companyId).toBe(companyB.id);

    expect((await markNotificationRead({ notificationId: aNotification.id })).ok).toBe(false);
    expect((await markNotificationRead({ notificationId: bNotification.id })).ok).toBe(true);

    expect((await prisma.notification.findUniqueOrThrow({ where: { id: aNotification.id } })).readAt).toBeNull();
  });
});
