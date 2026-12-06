import { beforeEach, describe, expect, it } from "vitest";
import { recordAudit } from "@/lib/audit";
import { prisma, resetDb } from "./db";

beforeEach(async () => {
  await resetDb();
});

describe("audit log is append-only", () => {
  it("appends entries and refuses UPDATE (tampering)", async () => {
    await recordAudit({ action: "test.append", entityType: "Test" });
    const entry = await prisma.auditLog.findFirstOrThrow({ where: { action: "test.append" } });

    await expect(
      prisma.auditLog.update({ where: { id: entry.id }, data: { action: "tampered" } }),
    ).rejects.toThrow();

    const still = await prisma.auditLog.findUniqueOrThrow({ where: { id: entry.id } });
    expect(still.action).toBe("test.append");
  });

  it("refuses DELETE of a single entry", async () => {
    await recordAudit({ action: "test.delete", entityType: "Test" });
    const entry = await prisma.auditLog.findFirstOrThrow({ where: { action: "test.delete" } });

    await expect(prisma.auditLog.delete({ where: { id: entry.id } })).rejects.toThrow();
    expect(await prisma.auditLog.count({ where: { action: "test.delete" } })).toBe(1);
  });

  it("refuses bulk DELETE", async () => {
    await recordAudit({ action: "test.bulk", entityType: "Test" });
    await expect(prisma.auditLog.deleteMany({ where: { action: "test.bulk" } })).rejects.toThrow();
    expect(await prisma.auditLog.count({ where: { action: "test.bulk" } })).toBe(1);
  });
});
