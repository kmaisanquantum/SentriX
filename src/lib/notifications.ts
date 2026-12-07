import type { NotificationAudience, Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export type NotifyInput = {
  companyId?: string | null;
  userId?: string | null;
  audience?: NotificationAudience;
  type: string;
  title: string;
  body?: string | null;
};

export async function notify(input: NotifyInput) {
  return prisma.notification.create({
    data: {
      companyId: input.companyId ?? null,
      userId: input.userId ?? null,
      audience: input.audience ?? "COMPANY",
      type: input.type,
      title: input.title,
      body: input.body ?? null,
    },
  });
}

// Visible to every platform administrator (companyId null, audience PLATFORM).
export async function notifyPlatformAdmins(type: string, title: string, body?: string) {
  return notify({ companyId: null, userId: null, audience: "PLATFORM", type, title, body });
}

// Visible to every company workspace and customer portal (companyId null, audience COMPANY).
export async function notifyAllCompanies(type: string, title: string, body?: string) {
  return notify({ companyId: null, userId: null, audience: "COMPANY", type, title, body });
}

// Company-scoped rows plus platform-wide announcements, limited to rows addressed to this user.
export function companyNotificationWhere(companyId: string, userId: string): Prisma.NotificationWhereInput {
  return {
    audience: "COMPANY",
    OR: [{ companyId }, { companyId: null }],
    AND: [{ OR: [{ userId: null }, { userId }] }],
  };
}

// Platform-admin inbox: platform notifications plus global announcements.
export function platformNotificationWhere(userId: string): Prisma.NotificationWhereInput {
  return {
    companyId: null,
    OR: [{ userId: null }, { userId }],
    audience: { in: ["PLATFORM", "COMPANY"] },
  };
}
