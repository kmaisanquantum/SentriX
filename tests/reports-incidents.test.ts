import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, auth: vi.fn() };
});

import {
  createIncidentAction,
  createReportAction,
  deleteReportAction,
  toggleIncidentShareAction,
  toggleReportShareAction,
  updateIncidentStatusAction,
} from "@/app/app/actions";
import { getActor, portalScoped } from "@/lib/tenant";
import { companyNotificationWhere, notifyAllCompanies, notifyPlatformAdmins } from "@/lib/notifications";
import { actAs } from "./session";
import {
  createCompany,
  createCustomer,
  createMember,
  createPortalUser,
  createSite,
  giveSubscription,
  prisma,
  resetDb,
} from "./db";
import { toFormData } from "./forms";

let companyId: string;
let customerId: string;

beforeEach(async () => {
  await resetDb();
  const company = await createCompany();
  await giveSubscription(company.id, "PROFESSIONAL");
  companyId = company.id;
  const customer = await createCustomer(company.id, "Report Client");
  customerId = customer.id;
  const admin = await createMember(company.id, "COMPANY_ADMIN");
  actAs(admin.id);
});

describe("reports", () => {
  it("creates, shares and soft-deletes a report, notifying portal users", async () => {
    const portal = await createPortalUser(companyId, customerId);

    const state = await createReportAction(
      null,
      toFormData({
        customerId,
        title: "January security report",
        summary: "Monthly summary",
        periodStart: "2026-01-01",
        periodEnd: "2026-01-31",
        sharedWithCustomer: "true",
      }),
    );
    expect(state?.ok).toBe(true);

    const report = await prisma.report.findFirstOrThrow({ where: { companyId, title: "January security report" } });
    expect(report.companyId).toBe(companyId);
    expect(report.sharedWithCustomer).toBe(true);
    expect(
      await prisma.notification.count({ where: { companyId, userId: portal.id, type: "customer.share" } }),
    ).toBe(1);

    const unshare = await toggleReportShareAction({ id: report.id, shared: false });
    expect(unshare.ok).toBe(true);
    expect((await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).sharedWithCustomer).toBe(false);

    const deleted = await deleteReportAction({ id: report.id });
    expect(deleted.ok).toBe(true);
    expect((await prisma.report.findUniqueOrThrow({ where: { id: report.id } })).deletedAt).not.toBeNull();

    expect(
      await prisma.auditLog.count({
        where: { companyId, action: { in: ["report.created", "report.unshared", "report.deleted"] } },
      }),
    ).toBe(3);
  });

  it("rejects reports for another tenant's customer", async () => {
    const otherCompany = await createCompany({ name: "Other Security" });
    const foreignCustomer = await createCustomer(otherCompany.id, "Foreign Client");

    const state = await createReportAction(null, toFormData({ customerId: foreignCustomer.id, title: "Leak" }));
    expect(state?.ok).toBe(false);
    expect(await prisma.report.count({ where: { title: "Leak" } })).toBe(0);
  });

  it("is unavailable on a plan without the reports module", async () => {
    const starter = await createCompany({ name: "Starter Security" });
    await giveSubscription(starter.id, "STARTER");
    const starterCustomer = await createCustomer(starter.id, "Starter Client");
    const admin = await createMember(starter.id, "COMPANY_ADMIN");
    actAs(admin.id);

    const state = await createReportAction(null, toFormData({ customerId: starterCustomer.id, title: "Blocked report" }));
    expect(state?.ok).toBe(false);
    expect(await prisma.report.count({ where: { companyId: starter.id } })).toBe(0);
  });
});

describe("incidents", () => {
  it("records an incident, changes status and shares it with the customer", async () => {
    const site = await createSite(companyId, customerId, "Incident Site");
    const portal = await createPortalUser(companyId, customerId);

    const state = await createIncidentAction(
      null,
      toFormData({
        customerId,
        siteId: site.id,
        title: "Gate forced open",
        description: "Guard responded",
        severity: "HIGH",
        status: "OPEN",
        occurredAt: "2026-02-01",
      }),
    );
    expect(state?.ok).toBe(true);

    const incident = await prisma.incident.findFirstOrThrow({ where: { companyId, title: "Gate forced open" } });
    expect(incident.siteId).toBe(site.id);
    expect(incident.severity).toBe("HIGH");
    expect(incident.sharedWithCustomer).toBe(false);

    const status = await updateIncidentStatusAction({ id: incident.id, status: "RESOLVED" });
    expect(status.ok).toBe(true);
    expect((await prisma.incident.findUniqueOrThrow({ where: { id: incident.id } })).status).toBe("RESOLVED");

    const shared = await toggleIncidentShareAction({ id: incident.id, shared: true });
    expect(shared.ok).toBe(true);
    expect((await prisma.incident.findUniqueOrThrow({ where: { id: incident.id } })).sharedWithCustomer).toBe(true);
    expect(
      await prisma.notification.count({ where: { companyId, userId: portal.id, type: "customer.share" } }),
    ).toBe(1);

    expect(
      await prisma.auditLog.count({
        where: { companyId, action: { in: ["incident.created", "incident.status.changed", "incident.shared"] } },
      }),
    ).toBe(3);
  });

  it("rejects a site that belongs to a different customer", async () => {
    const otherCustomer = await createCustomer(companyId, "Other Client");
    const foreignSite = await createSite(companyId, otherCustomer.id, "Foreign Site");

    const state = await createIncidentAction(
      null,
      toFormData({ customerId, siteId: foreignSite.id, title: "Mismatched incident" }),
    );
    expect(state?.ok).toBe(false);
    expect(await prisma.incident.count({ where: { title: "Mismatched incident" } })).toBe(0);
  });

  it("is unavailable on a plan without the incidents module", async () => {
    const starter = await createCompany({ name: "Starter Security" });
    await giveSubscription(starter.id, "STARTER");
    const starterCustomer = await createCustomer(starter.id, "Starter Client");
    const admin = await createMember(starter.id, "COMPANY_ADMIN");
    actAs(admin.id);

    const state = await createIncidentAction(null, toFormData({ customerId: starterCustomer.id, title: "Blocked incident" }));
    expect(state?.ok).toBe(false);
    expect(await prisma.incident.count({ where: { companyId: starter.id } })).toBe(0);
  });
});

describe("portal visibility", () => {
  it("shows only reports and incidents shared with the portal user's own customer", async () => {
    const otherCustomer = await createCustomer(companyId, "Other Client");
    const portal = await createPortalUser(companyId, customerId);

    await prisma.report.create({
      data: { companyId, customerId, title: "Mine shared", sharedWithCustomer: true },
    });
    await prisma.report.create({
      data: { companyId, customerId, title: "Mine private", sharedWithCustomer: false },
    });
    await prisma.report.create({
      data: { companyId, customerId: otherCustomer.id, title: "Other shared", sharedWithCustomer: true },
    });
    await prisma.incident.create({
      data: { companyId, customerId, title: "Mine incident", sharedWithCustomer: true, occurredAt: new Date() },
    });
    await prisma.incident.create({
      data: { companyId, customerId: otherCustomer.id, title: "Other incident", sharedWithCustomer: true, occurredAt: new Date() },
    });

    actAs(portal.id);
    const actor = await getActor();
    const scope = portalScoped(actor!);

    const reports = await prisma.report.findMany({
      where: {
        companyId: scope.companyId,
        customerId: { in: scope.customerIds },
        sharedWithCustomer: true,
        deletedAt: null,
      },
    });
    expect(reports.map((report) => report.title)).toEqual(["Mine shared"]);

    const incidents = await prisma.incident.findMany({
      where: {
        companyId: scope.companyId,
        customerId: { in: scope.customerIds },
        sharedWithCustomer: true,
        deletedAt: null,
      },
    });
    expect(incidents.map((incident) => incident.title)).toEqual(["Mine incident"]);
  });
});

describe("notification audiences", () => {
  it("separates platform notifications from company-wide announcements", async () => {
    const admin = await createMember(companyId, "COMPANY_ADMIN");
    const platformNotice = await notifyPlatformAdmins("registration", "New registration");
    const announcement = await notifyAllCompanies("announcement", "Platform maintenance");

    const companyInbox = await prisma.notification.findMany({
      where: companyNotificationWhere(companyId, admin.id),
    });
    expect(companyInbox.map((n) => n.id)).toContain(announcement.id);
    expect(companyInbox.map((n) => n.id)).not.toContain(platformNotice.id);

    const platformInbox = await prisma.notification.findMany({
      where: { companyId: null, audience: { in: ["PLATFORM", "COMPANY"] } },
    });
    expect(platformInbox.map((n) => n.id)).toEqual(expect.arrayContaining([platformNotice.id, announcement.id]));
  });
});
