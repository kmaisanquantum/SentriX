import { prisma } from "./prisma";

export type NotifyInput = {
  companyId?: string | null;
  userId?: string | null;
  type: string;
  title: string;
  body?: string | null;
};

export async function notify(input: NotifyInput) {
  return prisma.notification.create({
    data: {
      companyId: input.companyId ?? null,
      userId: input.userId ?? null,
      type: input.type,
      title: input.title,
      body: input.body ?? null,
    },
  });
}

// Visible to every platform administrator (companyId null, userId null).
export async function notifyPlatformAdmins(type: string, title: string, body?: string) {
  return notify({ companyId: null, userId: null, type, title, body });
}
