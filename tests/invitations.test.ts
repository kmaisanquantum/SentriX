import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return { ...actual, auth: vi.fn() };
});

import { forgotPasswordAction, setPasswordAction } from "@/app/(auth)/actions";
import { inviteUserAction } from "@/app/app/actions";
import { authorizeCredentials } from "@/lib/auth";
import { consumeAuthToken, createInviteToken, verifyAuthToken } from "@/lib/tokens";
import { actAs } from "./session";
import { createCompany, createMember, giveSubscription, prisma, resetDb } from "./db";
import { toFormData } from "./forms";

beforeEach(async () => {
  await resetDb();
});

describe("invitations and password reset", () => {
  it("invites a user: creates an INVITED member with a hashed single-use INVITE token and an audit entry", async () => {
    const company = await createCompany();
    await giveSubscription(company.id, "STARTER");
    const admin = await createMember(company.id, "COMPANY_ADMIN");
    actAs(admin.id);

    const state = await inviteUserAction(
      null,
      toFormData({ name: "New Hire", email: "hire@user.test", roleKey: "SUPERVISOR" }),
    );
    expect(state?.ok).toBe(true);

    const user = await prisma.user.findUniqueOrThrow({ where: { email: "hire@user.test" } });
    expect(user.status).toBe("INVITED");
    expect(user.passwordHash).toBeNull(); // never store a default password

    const membership = await prisma.companyMembership.findFirstOrThrow({
      where: { userId: user.id, companyId: company.id },
      include: { role: true },
    });
    expect(membership.role.key).toBe("SUPERVISOR");

    const tokens = await prisma.authToken.findMany({ where: { userId: user.id, type: "INVITE" } });
    expect(tokens).toHaveLength(1);
    expect(tokens[0].usedAt).toBeNull();
    expect(tokens[0].expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(tokens[0].tokenHash).toHaveLength(64); // only the SHA-256 hash is persisted

    expect(await prisma.auditLog.count({ where: { action: "user.invited", companyId: company.id } })).toBe(1);
  });

  it("accepts an invitation exactly once, activates the user and lets them log in", async () => {
    const company = await createCompany();
    const user = await createMember(company.id, "SUPERVISOR", {
      email: "accept@user.test",
      status: "INVITED",
      password: null,
    });
    const raw = await createInviteToken(user.id);

    await expect(
      setPasswordAction(
        null,
        toFormData({
          token: raw,
          type: "INVITE",
          password: "A-brand-new-passphrase-1",
          confirmPassword: "A-brand-new-passphrase-1",
        }),
      ),
    ).rejects.toThrow(/NEXT_REDIRECT/);

    const updated = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(updated.status).toBe("ACTIVE");
    expect(updated.passwordHash).toBeTruthy();
    expect(await prisma.auditLog.count({ where: { action: "user.invite.accepted" } })).toBe(1);

    expect(await authorizeCredentials({ email: "accept@user.test", password: "A-brand-new-passphrase-1" })).toMatchObject({
      id: user.id,
    });

    // The same token can never be used twice.
    const replay = await setPasswordAction(
      null,
      toFormData({
        token: raw,
        type: "INVITE",
        password: "Another-passphrase-22",
        confirmPassword: "Another-passphrase-22",
      }),
    );
    expect(replay?.ok).toBe(false);
  });

  it("rejects expired and unknown tokens", async () => {
    const company = await createCompany();
    const user = await createMember(company.id, "SUPERVISOR", { status: "INVITED", password: null });
    const raw = await createInviteToken(user.id);
    await prisma.authToken.updateMany({
      where: { userId: user.id, type: "INVITE" },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    expect(await verifyAuthToken(raw, "INVITE")).toBeNull();
    expect(await consumeAuthToken(raw, "INVITE")).toBeNull();

    const state = await setPasswordAction(
      null,
      toFormData({
        token: "not-a-real-token-value",
        type: "INVITE",
        password: "Password-passphrase-3",
        confirmPassword: "Password-passphrase-3",
      }),
    );
    expect(state?.ok).toBe(false);
  });

  it("creates a RESET token on forgot-password without revealing whether the email exists", async () => {
    const company = await createCompany();
    const user = await createMember(company.id, "COMPANY_ADMIN", { email: "reset@user.test" });

    const known = await forgotPasswordAction(null, toFormData({ email: "reset@user.test" }));
    const unknown = await forgotPasswordAction(null, toFormData({ email: "nobody@user.test" }));

    expect(known?.ok).toBe(true);
    expect(unknown?.ok).toBe(true);
    expect(known?.message).toBe(unknown?.message); // identical response → no account enumeration

    const tokens = await prisma.authToken.findMany({ where: { userId: user.id, type: "RESET" } });
    expect(tokens).toHaveLength(1);
    expect(await prisma.auditLog.count({ where: { action: "user.password.reset_requested" } })).toBe(1);
  });

  it("refuses to reactivate a suspended user with an outstanding password token", async () => {
    const company = await createCompany();
    const user = await createMember(company.id, "SUPERVISOR", {
      email: "suspended-token@user.test",
      status: "SUSPENDED",
      password: null,
    });
    const raw = await createInviteToken(user.id);

    const state = await setPasswordAction(
      null,
      toFormData({
        token: raw,
        type: "INVITE",
        password: "A-brand-new-passphrase-1",
        confirmPassword: "A-brand-new-passphrase-1",
      }),
    );

    expect(state?.ok).toBe(false);
    const unchanged = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
    expect(unchanged.status).toBe("SUSPENDED");
    expect(unchanged.passwordHash).toBeNull();
  });
});
