"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePlatformAdmin } from "@/lib/tenant";
import { recordAudit } from "@/lib/audit";
import { notify, platformNotificationWhere } from "@/lib/notifications";
import { getPlatformSettings, savePlatformSettings } from "@/lib/platform";
import { sendCompanyApprovedEmail } from "@/lib/email";
import { errorMessage } from "@/lib/errors";
import { announcementSchema, planSchema, settingsSchema, subscriptionChangeSchema } from "@/lib/validation";
import { runAction, type ActionResult, type FormState } from "@/lib/action";

function zodState(error: z.ZodError): FormState {
  const flat = error.flatten();
  return { ok: false, message: "Please fix the highlighted fields.", errors: flat.fieldErrors as Record<string, string[]> };
}

async function notifyCompanyAdmins(companyId: string, title: string, body: string) {
  const admins = await prisma.companyMembership.findMany({
    where: { companyId, role: { key: "COMPANY_ADMIN" } },
    select: { userId: true },
  });
  await Promise.all(admins.map((a) => notify({ companyId, userId: a.userId, type: "company.status", title, body })));
}

export async function approveCompanyAction(fields: { companyId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const { userId } = await requirePlatformAdmin();
    const company = await prisma.company.findUnique({ where: { id: fields.companyId } });
    if (!company || company.deletedAt) throw new Error("Company not found.");
    const wasPending = company.status === "PENDING";

    const defaultPlan = await prisma.subscriptionPlan.findUnique({ where: { tier: "STARTER" } });
    await prisma.$transaction(async (tx) => {
      await tx.company.update({
        where: { id: company.id },
        data: { status: "ACTIVE", approvedAt: new Date() },
      });
      // Activate the invited members of this company.
      await tx.user.updateMany({
        where: { status: "INVITED", memberships: { some: { companyId: company.id } } },
        data: { status: "ACTIVE" },
      });
      const active = await tx.subscription.findFirst({
        where: { companyId: company.id, status: { in: ["TRIAL", "ACTIVE"] } },
      });
      if (!active && defaultPlan) {
        await tx.subscription.create({
          data: { companyId: company.id, planId: defaultPlan.id, status: "TRIAL", renewsAt: new Date(Date.now() + 14 * 864e5) },
        });
      }
    });

    await recordAudit({ userId, companyId: company.id, action: "company.approved", entityType: "Company", entityId: company.id });
    await notifyCompanyAdmins(company.id, "Company approved", `${company.name} has been approved and is now active.`);
    if (wasPending) {
      const admins = await prisma.companyMembership.findMany({
        where: { companyId: company.id, role: { key: "COMPANY_ADMIN" } },
        include: { user: { select: { email: true, name: true } } },
      });
      await Promise.allSettled(
        admins.map((admin) => sendCompanyApprovedEmail(admin.user.email, admin.user.name, company.name)),
      );
    }
    revalidatePath("/admin/companies");
    revalidatePath(`/admin/companies/${company.id}`);
    revalidatePath("/admin");
  }, "Company approved.");
}

export async function suspendCompanyAction(fields: { companyId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const { userId } = await requirePlatformAdmin();
    const company = await prisma.company.findUnique({ where: { id: fields.companyId } });
    if (!company) throw new Error("Company not found.");
    await prisma.company.update({ where: { id: company.id }, data: { status: "SUSPENDED" } });
    await recordAudit({ userId, companyId: company.id, action: "company.suspended", entityType: "Company", entityId: company.id });
    await notifyCompanyAdmins(company.id, "Company suspended", `${company.name} has been suspended. Contact platform support.`);
    revalidatePath("/admin/companies");
    revalidatePath(`/admin/companies/${company.id}`);
    revalidatePath("/admin");
  }, "Company suspended.");
}

export async function activateCompanyAction(fields: { companyId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const { userId } = await requirePlatformAdmin();
    const company = await prisma.company.findUnique({ where: { id: fields.companyId } });
    if (!company) throw new Error("Company not found.");
    await prisma.company.update({ where: { id: company.id }, data: { status: "ACTIVE" } });
    await recordAudit({ userId, companyId: company.id, action: "company.activated", entityType: "Company", entityId: company.id });
    await notifyCompanyAdmins(company.id, "Company activated", `${company.name} has been re-activated.`);
    revalidatePath("/admin/companies");
    revalidatePath(`/admin/companies/${company.id}`);
    revalidatePath("/admin");
  }, "Company activated.");
}

export async function updatePlanAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const { userId } = await requirePlatformAdmin();
    const parsed = planSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return zodState(parsed.error);
    const { id, ...rest } = parsed.data;
    await prisma.subscriptionPlan.update({
      where: { id },
      data: {
        name: rest.name,
        description: rest.description,
        monthlyPrice: rest.monthlyPrice,
        annualPrice: rest.annualPrice,
        maxUsers: rest.maxUsers,
        maxCustomers: rest.maxCustomers,
        maxSites: rest.maxSites,
        modules: rest.modules,
        active: rest.active,
      },
    });
    await recordAudit({ userId, action: "plan.updated", entityType: "SubscriptionPlan", entityId: id, metadata: { name: rest.name } });
    revalidatePath("/admin/plans");
    return { ok: true, message: "Plan updated." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function createAnnouncementAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const { userId } = await requirePlatformAdmin();
    const parsed = announcementSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return zodState(parsed.error);
    const created = await notify({
      companyId: parsed.data.companyId ?? null,
      type: "announcement",
      title: parsed.data.title,
      body: parsed.data.body,
    });
    await recordAudit({ userId, companyId: parsed.data.companyId ?? null, action: "announcement.created", entityType: "Notification", entityId: created.id });
    revalidatePath("/admin/announcements");
    return { ok: true, message: "Announcement published." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function updateSettingsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  try {
    const { userId } = await requirePlatformAdmin();
    const parsed = settingsSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return zodState(parsed.error);
    const current = await getPlatformSettings();
    await savePlatformSettings({ ...current, ...parsed.data });
    await recordAudit({ userId, action: "settings.updated", entityType: "PlatformSetting" });
    revalidatePath("/admin/settings");
    return { ok: true, message: "Settings saved." };
  } catch (error) {
    return { ok: false, message: errorMessage(error) };
  }
}

export async function changeSubscriptionAction(fields: {
  companyId: string;
  planId: string;
  status: string;
  renewsAt?: string;
}): Promise<ActionResult> {
  return runAction(async () => {
    const { userId } = await requirePlatformAdmin();
    const parsed = subscriptionChangeSchema.safeParse(fields);
    if (!parsed.success) throw new Error("Invalid subscription details.");
    const { companyId, planId, status, renewsAt } = parsed.data;

    const company = await prisma.company.findUnique({ where: { id: companyId } });
    if (!company) throw new Error("Company not found.");
    const plan = await prisma.subscriptionPlan.findUnique({ where: { id: planId } });
    if (!plan) throw new Error("Plan not found.");

    await prisma.$transaction(async (tx) => {
      const now = new Date();
      // Close any open subscription before opening the next one so only one plan is current.
      await tx.subscription.updateMany({
        where: { companyId, endedAt: null },
        data: { endedAt: now, status: "CANCELLED" },
      });
      await tx.subscription.create({
        data: {
          companyId,
          planId,
          status: status as never,
          startsAt: now,
          renewsAt: renewsAt ? new Date(renewsAt) : null,
          endedAt: status === "CANCELLED" || status === "EXPIRED" ? now : null,
        },
      });
    });
    await recordAudit({ userId, companyId, action: "subscription.changed", entityType: "Subscription", metadata: { planId, status } });
    await notifyCompanyAdmins(companyId, "Subscription updated", `Your plan has been changed to ${plan.name} (${status}).`);
    revalidatePath(`/admin/companies/${companyId}`);
  }, "Subscription updated.");
}

/* ------------------------------------------------------------------ Platform notifications */

export async function markPlatformNotificationRead(fields: { notificationId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const { userId } = await requirePlatformAdmin();
    const notification = await prisma.notification.findFirst({
      where: { id: fields.notificationId, ...platformNotificationWhere(userId) },
    });
    if (!notification) throw new Error("Notification not found.");
    if (!notification.readAt) {
      await prisma.notification.update({ where: { id: notification.id }, data: { readAt: new Date() } });
    }
    await recordAudit({ userId, action: "notification.read", entityType: "Notification", entityId: notification.id });
    revalidatePath("/admin/notifications");
  }, "Marked as read.");
}

export async function markAllPlatformNotificationsRead(): Promise<ActionResult> {
  return runAction(async () => {
    const { userId } = await requirePlatformAdmin();
    await prisma.notification.updateMany({
      where: { ...platformNotificationWhere(userId), readAt: null },
      data: { readAt: new Date() },
    });
    await recordAudit({ userId, action: "notification.read_all", entityType: "Notification" });
    revalidatePath("/admin/notifications");
  }, "All notifications marked as read.");
}
