import { redirect } from "next/navigation";
import type { CompanyStatus, UserStatus } from "@prisma/client";
import { auth } from "./auth";
import { prisma } from "./prisma";
import { ForbiddenError } from "./errors";
import { companyNotificationWhere } from "./notifications";
import {
  PERMISSIONS,
  isCustomerRole,
  permissionsForRole,
  type PermissionKey,
  type RoleKey,
} from "./permissions";

// The server-resolved identity. `companyId` NEVER comes from a request; it is derived here.
export type Actor = {
  userId: string;
  email: string;
  name: string;
  isPlatformAdmin: boolean;
  status: UserStatus;
  isDemo: boolean;
  companyId: string | null;
  companyName: string | null;
  companyStatus: CompanyStatus | null;
  roleKey: RoleKey | null;
  permissions: PermissionKey[];
  // Customer-portal scope: the customer(s) this user may see. Empty for company staff.
  customerIds: string[];
  isCustomerPortal: boolean;
};

export async function getActor(): Promise<Actor | null> {
  const session = await auth();
  const uid = session?.user?.id;
  if (!uid) return null;

  const user = await prisma.user.findUnique({
    where: { id: uid },
    include: {
      memberships: {
        include: {
          role: { include: { permissions: { include: { permission: true } } } },
          company: true,
        },
      },
      customerUsers: {
        include: {
          role: { include: { permissions: { include: { permission: true } } } },
          customer: true,
        },
      },
    },
  });

  if (!user || user.deletedAt || user.status !== "ACTIVE") return null;

  if (user.isPlatformAdmin) {
    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      isPlatformAdmin: true,
      status: user.status,
      isDemo: user.isDemo,
      companyId: null,
      companyName: null,
      companyStatus: null,
      roleKey: "PLATFORM_SUPER_ADMIN",
      permissions: [...PERMISSIONS],
      customerIds: [],
      isCustomerPortal: false,
    };
  }

  const membership = user.memberships.find((m) => !m.company.deletedAt);
  if (membership) {
    // Suspended or pending companies cannot use the workspace.
    if (membership.company.status !== "ACTIVE") return null;
    const roleKey = membership.role.key as RoleKey;
    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      isPlatformAdmin: false,
      status: user.status,
      isDemo: user.isDemo || membership.company.isDemo,
      companyId: membership.companyId,
      companyName: membership.company.name,
      companyStatus: membership.company.status,
      roleKey,
      permissions: membership.role.permissions.map((rp) => rp.permission.key as PermissionKey),
      customerIds: [],
      isCustomerPortal: false,
    };
  }

  const portalLink = user.customerUsers.find((cu) => !cu.customer.deletedAt && cu.customer.status === "ACTIVE");
  if (portalLink) {
    const roleKey = portalLink.role.key as RoleKey;
    if (!isCustomerRole(roleKey)) return null;
    const company = await prisma.company.findUnique({ where: { id: portalLink.companyId } });
    if (!company || company.status !== "ACTIVE" || company.deletedAt) return null;
    return {
      userId: user.id,
      email: user.email,
      name: user.name,
      isPlatformAdmin: false,
      status: user.status,
      isDemo: user.isDemo || company.isDemo,
      companyId: portalLink.companyId,
      companyName: company.name,
      companyStatus: company.status,
      roleKey,
      permissions: portalLink.role.permissions.map((rp) => rp.permission.key as PermissionKey),
      customerIds: user.customerUsers
        .filter((cu) => cu.companyId === portalLink.companyId && !cu.customer.deletedAt && cu.customer.status === "ACTIVE")
        .map((cu) => cu.customerId),
      isCustomerPortal: true,
    };
  }

  return null;
}

export async function requireActor(): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect("/login");
  return actor;
}

export async function requireTenant(): Promise<Actor> {
  const actor = await requireActor();
  if (actor.isCustomerPortal) throw new ForbiddenError("Customer portal users cannot access the workspace.");
  if (!actor.companyId) throw new ForbiddenError("No company is associated with your account.");
  return actor;
}

export async function requirePermission(permission: PermissionKey): Promise<Actor> {
  const actor = await requireActor();
  if (!actor.permissions.includes(permission)) throw new ForbiddenError();
  return actor;
}

export async function requirePlatformAdmin(): Promise<Actor> {
  const actor = await requireActor();
  if (!actor.isPlatformAdmin) throw new ForbiddenError("Platform administrator access required.");
  return actor;
}

export async function requirePortal(): Promise<Actor> {
  const actor = await requireActor();
  if (!actor.isCustomerPortal || actor.customerIds.length === 0) {
    throw new ForbiddenError("Customer portal access required.");
  }
  return actor;
}

/**
 * Tenant-scoped data layer. Every tenant-owned read/write goes through one of these helpers so
 * `companyId` is always taken from the server-resolved actor and can never be spoofed.
 */
export function scoped(actor: Actor) {
  if (actor.isCustomerPortal) throw new ForbiddenError("Use the portal scope for customer users.");
  const companyId = actor.companyId;
  if (!companyId) throw new ForbiddenError("No company scope.");

  return {
    companyId,
    roleKey: actor.roleKey,

    where<T extends Record<string, unknown>>(extra: T = {} as T) {
      return { companyId, ...extra };
    },

    // Ownership assertions: throw instead of leaking another tenant's row.
    async customer(customerId: string) {
      const customer = await prisma.customer.findFirst({ where: { id: customerId, companyId, deletedAt: null } });
      if (!customer) throw new ForbiddenError("Customer not found.");
      return customer;
    },
    async site(siteId: string) {
      const site = await prisma.site.findFirst({ where: { id: siteId, companyId, deletedAt: null } });
      if (!site) throw new ForbiddenError("Site not found.");
      return site;
    },
    async member(userId: string) {
      const membership = await prisma.companyMembership.findFirst({
        where: { userId, companyId, user: { deletedAt: null } },
        include: { user: true, role: true },
      });
      if (!membership) throw new ForbiddenError("User not found.");
      return membership;
    },
    async notification(notificationId: string) {
      const notification = await prisma.notification.findFirst({
        where: { id: notificationId, ...companyNotificationWhere(companyId, actor.userId) },
      });
      if (!notification) throw new ForbiddenError("Notification not found.");
      return notification;
    },

    // Convenience listers (always tenant-scoped).
    customers(extra: Record<string, unknown> = {}) {
      return prisma.customer.findMany({ where: { companyId, deletedAt: null, ...extra }, orderBy: { createdAt: "desc" } });
    },
    sites(extra: Record<string, unknown> = {}) {
      return prisma.site.findMany({ where: { companyId, deletedAt: null, ...extra }, orderBy: { createdAt: "desc" } });
    },
  };
}

/**
 * Portal-scoped data layer for customer users. Restricts everything to the customer(s)
 * the user is linked to, and never exposes other customers of the same company.
 */
export function portalScoped(actor: Actor) {
  if (!actor.isCustomerPortal) throw new ForbiddenError("Customer portal scope required.");
  const companyId = actor.companyId;
  const customerIds = actor.customerIds;
  if (!companyId || customerIds.length === 0) throw new ForbiddenError("No portal scope.");

  return {
    companyId,
    customerIds,
    async customer(customerId: string) {
      if (!customerIds.includes(customerId)) throw new ForbiddenError("Customer not found.");
      const customer = await prisma.customer.findFirst({
        where: { id: customerId, companyId, deletedAt: null, status: "ACTIVE" },
      });
      if (!customer) throw new ForbiddenError("Customer not found.");
      return customer;
    },
    async site(siteId: string) {
      const site = await prisma.site.findFirst({
        where: { id: siteId, companyId, deletedAt: null, customerId: { in: customerIds } },
      });
      if (!site) throw new ForbiddenError("Site not found.");
      return site;
    },
    sites() {
      return prisma.site.findMany({
        where: { companyId, deletedAt: null, customerId: { in: customerIds } },
        orderBy: { createdAt: "desc" },
      });
    },
  };
}

export function can(actor: Actor, permission: PermissionKey | string): boolean {
  return actor.permissions.includes(permission as PermissionKey);
}
