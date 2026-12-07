import type { Prisma } from "@prisma/client";
import { headers } from "next/headers";
import { prisma } from "./prisma";

export type AuditInput = {
  userId?: string | null;
  companyId?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Prisma.InputJsonValue;
  ipAddress?: string | null;
};

async function currentIp(): Promise<string | null> {
  try {
    return requestIp(headers());
  } catch {
    // Called outside a request scope (tests, scripts, background jobs).
    return null;
  }
}

// Append-only audit helper. The app never updates or deletes audit rows, and the database
// trigger added to the init migration blocks UPDATE/DELETE at the storage layer too.
export async function recordAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        userId: input.userId ?? null,
        companyId: input.companyId ?? null,
        action: input.action,
        entityType: input.entityType ?? null,
        entityId: input.entityId ?? null,
        metadata: input.metadata ?? undefined,
        ipAddress: input.ipAddress ?? (await currentIp()),
      },
    });
  } catch (error) {
    // Never let an audit failure break a user-facing flow, but make it loud.
    console.error("[audit] failed to record entry", input.action, error);
  }
}

export function requestIp(headers: Headers): string | null {
  const fwd = headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]!.trim();
  return headers.get("x-real-ip");
}
