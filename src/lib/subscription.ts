import { prisma } from "./prisma";
import { notify } from "./notifications";
import { LimitError } from "./errors";

export type LimitKind = "users" | "customers" | "sites";

export const LIMIT_LABEL: Record<LimitKind, string> = {
  users: "users",
  customers: "customers",
  sites: "sites",
};

/**
 * Marks subscriptions whose renewal date has passed as EXPIRED and notifies company admins.
 * Runs opportunistically on subscription reads, which is enough for a single-container Phase 1
 * deployment; a scheduled job can call the same function later.
 */
export async function expireDueSubscriptions(): Promise<void> {
  const now = new Date();
  const due = await prisma.subscription.findMany({
    where: { status: { in: ["TRIAL", "ACTIVE"] }, renewsAt: { lte: now } },
    include: { plan: { select: { name: true } } },
  });

  for (const subscription of due) {
    const updated = await prisma.subscription.updateMany({
      where: { id: subscription.id, status: { in: ["TRIAL", "ACTIVE"] } },
      data: { status: "EXPIRED", endedAt: now },
    });
    if (updated.count === 0) continue;

    const admins = await prisma.companyMembership.findMany({
      where: { companyId: subscription.companyId, role: { key: "COMPANY_ADMIN" } },
      select: { userId: true },
    });
    await Promise.all(
      admins.map((admin) =>
        notify({
          companyId: subscription.companyId,
          userId: admin.userId,
          type: "subscription.expired",
          title: "Subscription expired",
          body: `Your ${subscription.plan.name} plan expired on ${now.toISOString().slice(0, 10)}. Contact platform support to renew.`,
        }),
      ),
    );
  }
}

export async function getActiveSubscription(companyId: string) {
  await expireDueSubscriptions();
  return prisma.subscription.findFirst({
    where: { companyId, status: { in: ["TRIAL", "ACTIVE"] } },
    orderBy: { createdAt: "desc" },
    include: { plan: true },
  });
}

export async function hasModule(companyId: string, module: string): Promise<boolean> {
  const subscription = await getActiveSubscription(companyId);
  return subscription ? subscription.plan.modules.includes(module) : false;
}

export async function usage(companyId: string) {
  const [users, customers, sites] = await Promise.all([
    // Seats include pending invitations so the plan limit cannot be exceeded by inviting.
    prisma.companyMembership.count({ where: { companyId, user: { deletedAt: null } } }),
    prisma.customer.count({ where: { companyId, deletedAt: null } }),
    prisma.site.count({ where: { companyId, deletedAt: null } }),
  ]);
  return { users, customers, sites };
}

/**
 * Enforces plan limits before a record is created. Called inside server actions so the check can
 * never be bypassed by the UI. Throws LimitError with a human-readable message.
 */
export async function enforceLimit(companyId: string, kind: LimitKind): Promise<void> {
  const subscription = await getActiveSubscription(companyId);
  const plan = subscription?.plan;
  if (!plan) {
    // No active plan at all: block only high-value creation to be safe.
    if (kind === "users") throw new LimitError("Your company has no active subscription plan.");
    return;
  }
  const current = await usage(companyId);
  const max = kind === "users" ? plan.maxUsers : kind === "customers" ? plan.maxCustomers : plan.maxSites;
  if (current[kind] >= max) {
    throw new LimitError(
      `Your ${plan.name} plan allows a maximum of ${max} ${LIMIT_LABEL[kind]}. You currently have ${current[kind]}. Please upgrade to add more.`,
    );
  }
}

export async function limitsOverview(companyId: string) {
  const subscription = await getActiveSubscription(companyId);
  const current = await usage(companyId);
  if (!subscription) {
    return { subscription: null, current, max: { users: 0, customers: 0, sites: 0 } };
  }
  const plan = subscription.plan;
  return {
    subscription,
    current,
    max: { users: plan.maxUsers, customers: plan.maxCustomers, sites: plan.maxSites },
  };
}
