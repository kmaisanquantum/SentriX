"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requirePortal, portalScoped } from "@/lib/tenant";
import { recordAudit, requestIp } from "@/lib/audit";
import { ForbiddenError } from "@/lib/errors";
import { runAction, type ActionResult, type FormState } from "@/lib/action";
import { contactDetailsSchema } from "@/lib/validation";

function zodState(error: z.ZodError): FormState {
  const flat = error.flatten();
  return {
    ok: false,
    message: "Please fix the highlighted fields.",
    errors: flat.fieldErrors as Record<string, string[]>,
  };
}

// Mark a single notification as read. Ownership is re-checked in the DB scope so a customer
// user can only ever touch notifications that belong to their company and are visible to them.
export async function markNotificationRead(fields: { notificationId: string }): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requirePortal();
    const scope = portalScoped(actor);

    const notification = await prisma.notification.findFirst({
      where: {
        id: fields.notificationId,
        companyId: scope.companyId,
        OR: [{ userId: null }, { userId: actor.userId }],
      },
    });
    if (!notification) throw new ForbiddenError("Notification not found.");

    if (!notification.readAt) {
      await prisma.notification.update({ where: { id: notification.id }, data: { readAt: new Date() } });
    }

    await recordAudit({
      userId: actor.userId,
      companyId: actor.companyId,
      action: "notification.read",
      entityType: "Notification",
      entityId: notification.id,
    });
  }, "Marked as read.");
}

// Mark every unread notification in scope as read.
export async function markAllNotificationsRead(): Promise<ActionResult> {
  return runAction(async () => {
    const actor = await requirePortal();
    const scope = portalScoped(actor);

    await prisma.notification.updateMany({
      where: {
        companyId: scope.companyId,
        readAt: null,
        OR: [{ userId: null }, { userId: actor.userId }],
      },
      data: { readAt: new Date() },
    });

    await recordAudit({
      userId: actor.userId,
      companyId: actor.companyId,
      action: "notification.read_all",
      entityType: "Notification",
    });
  }, "All notifications marked as read.");
}

// Update only the current user's own contact details (name + phone). The identity (email) is
// never editable here, and the target user id always comes from the server-resolved actor.
export async function updateContactDetails(_prev: FormState, formData: FormData): Promise<FormState> {
  const actor = await requirePortal();

  const parsed = contactDetailsSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return zodState(parsed.error);

  await prisma.user.update({
    where: { id: actor.userId },
    data: { name: parsed.data.name, phone: parsed.data.phone ?? null },
  });

  await recordAudit({
    userId: actor.userId,
    companyId: actor.companyId,
    action: "portal.profile.updated",
    entityType: "User",
    entityId: actor.userId,
    ipAddress: requestIp(headers()),
  });

  return { ok: true, message: "Your details have been updated." };
}
