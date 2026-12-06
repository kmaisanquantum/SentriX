import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, auth: vi.fn() };
});

import {
  createCustomerAction,
  createSiteAction,
  deleteCustomerAction,
  deleteSiteAction,
  updateCustomerAction,
  updateSiteAction,
} from "@/app/app/actions";
import { actAs } from "./session";
import { createCompany, createMember, giveSubscription, prisma, resetDb } from "./db";
import { toFormData } from "./forms";

let companyId: string;

beforeEach(async () => {
  await resetDb();
  const company = await createCompany();
  await giveSubscription(company.id, "PROFESSIONAL");
  companyId = company.id;
  const admin = await createMember(company.id, "COMPANY_ADMIN");
  actAs(admin.id);
});

describe("customer CRUD", () => {
  it("creates, updates and soft-deletes a customer (and its sites) with audit entries", async () => {
    const created = await createCustomerAction(null, toFormData({ name: "Acme Client", industry: "Retail" }));
    expect(created?.ok).toBe(true);
    const customer = await prisma.customer.findFirstOrThrow({ where: { companyId, name: "Acme Client" } });
    expect(customer.companyId).toBe(companyId);

    const siteState = await createSiteAction(null, toFormData({ name: "HQ", reference: "HQ-001", customerId: customer.id }));
    expect(siteState?.ok).toBe(true);

    const updated = await updateCustomerAction(
      null,
      toFormData({ customerId: customer.id, name: "Acme Client Ltd", industry: "Wholesale" }),
    );
    expect(updated?.ok).toBe(true);
    const afterUpdate = await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } });
    expect(afterUpdate.name).toBe("Acme Client Ltd");
    expect(afterUpdate.industry).toBe("Wholesale");

    const deleted = await deleteCustomerAction({ customerId: customer.id });
    expect(deleted.ok).toBe(true);
    expect((await prisma.customer.findUniqueOrThrow({ where: { id: customer.id } })).deletedAt).not.toBeNull();
    // A soft-deleted customer's sites disappear with it.
    expect(await prisma.site.count({ where: { customerId: customer.id, deletedAt: null } })).toBe(0);

    expect(
      await prisma.auditLog.count({
        where: { companyId, action: { in: ["customer.created", "customer.updated", "customer.deleted"] } },
      }),
    ).toBe(3);
  });
});

describe("site CRUD", () => {
  it("creates a geolocated site, rejects duplicate references, updates and soft-deletes", async () => {
    const customerState = await createCustomerAction(null, toFormData({ name: "Site Owner" }));
    expect(customerState?.ok).toBe(true);
    const customer = await prisma.customer.findFirstOrThrow({ where: { companyId, name: "Site Owner" } });

    const created = await createSiteAction(
      null,
      toFormData({ name: "Depot", reference: "DEP-1", customerId: customer.id, latitude: "-26.1", longitude: "28.0" }),
    );
    expect(created?.ok).toBe(true);
    const site = await prisma.site.findFirstOrThrow({ where: { companyId, reference: "DEP-1" } });
    expect(site.latitude).toBeCloseTo(-26.1);
    expect(site.longitude).toBeCloseTo(28.0);

    const duplicate = await createSiteAction(
      null,
      toFormData({ name: "Depot Two", reference: "DEP-1", customerId: customer.id }),
    );
    expect(duplicate?.ok).toBe(false);

    const updated = await updateSiteAction(
      null,
      toFormData({ siteId: site.id, name: "Depot North", reference: "DEP-1", customerId: customer.id, latitude: "", longitude: "" }),
    );
    expect(updated?.ok).toBe(true);
    const afterUpdate = await prisma.site.findUniqueOrThrow({ where: { id: site.id } });
    expect(afterUpdate.name).toBe("Depot North");
    expect(afterUpdate.latitude).toBeNull(); // blank coordinates must be stored as NULL, never 0

    const deleted = await deleteSiteAction({ siteId: site.id });
    expect(deleted.ok).toBe(true);
    expect((await prisma.site.findUniqueOrThrow({ where: { id: site.id } })).deletedAt).not.toBeNull();

    expect(
      await prisma.auditLog.count({
        where: { companyId, action: { in: ["site.created", "site.updated", "site.deleted"] } },
      }),
    ).toBe(3);
  });
});
