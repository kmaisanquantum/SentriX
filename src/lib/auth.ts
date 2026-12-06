import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { prisma } from "./prisma";
import { loginLimiter } from "./rate-limit";
import { recordAudit, requestIp } from "./audit";

export const credentialsSchema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});

export const MAX_FAILED_LOGINS = 5;
export const LOCK_DURATION_MS = 15 * 60 * 1000;

// Extracted so the credentials flow (including lockout + rate limiting) can be unit tested directly.
export async function authorizeCredentials(
  credentials: Partial<Record<string, unknown>> | undefined,
  request?: Request,
): Promise<{ id: string; email: string; name: string } | null> {
  const parsed = credentialsSchema.safeParse(credentials);
  if (!parsed.success) return null;
  const email = parsed.data.email.trim().toLowerCase();
  const ip = request instanceof Request ? requestIp(request.headers) ?? "unknown" : "unknown";

  const limit = loginLimiter.check(`${ip}:${email}`);
  if (!limit.allowed) {
    await recordAudit({ action: "auth.login.rate_limited", entityType: "User", ipAddress: ip, metadata: { email } });
    return null;
  }

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash || user.deletedAt || user.status === "SUSPENDED") {
    await recordAudit({ userId: user?.id ?? null, action: "auth.login.failed", entityType: "User", ipAddress: ip, metadata: { email, reason: "unknown_or_inactive" } });
    return null;
  }

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    await recordAudit({ userId: user.id, action: "auth.login.locked", entityType: "User", entityId: user.id, ipAddress: ip });
    return null;
  }

  const valid = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!valid) {
    const failedLogins = user.failedLogins + 1;
    const locked = failedLogins >= MAX_FAILED_LOGINS;
    await prisma.user.update({
      where: { id: user.id },
      data: {
        failedLogins: locked ? 0 : failedLogins,
        lockedUntil: locked ? new Date(Date.now() + LOCK_DURATION_MS) : user.lockedUntil,
      },
    });
    await recordAudit({ userId: user.id, action: locked ? "auth.login.locked_out" : "auth.login.failed", entityType: "User", entityId: user.id, ipAddress: ip });
    return null;
  }

  // A user who was only invited must set a password first; passwordHash present means they can log in.
  await prisma.user.update({
    where: { id: user.id },
    data: { failedLogins: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await recordAudit({ userId: user.id, companyId: null, action: "auth.login.success", entityType: "User", entityId: user.id, ipAddress: ip });
  loginLimiter.reset(`${ip}:${email}`);

  return { id: user.id, email: user.email, name: user.name };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  trustHost: true,
  secret: process.env.AUTH_SECRET,
  session: { strategy: "jwt", maxAge: 8 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      authorize: (credentials, request) => authorizeCredentials(credentials, request),
    }),
  ],
  callbacks: {
    jwt({ token, user }) {
      if (user) token.uid = user.id;
      return token;
    },
    session({ session, token }) {
      if (token.uid && session.user) session.user.id = token.uid as string;
      return session;
    },
  },
  events: {
    async signOut(message) {
      const uid = "token" in message ? (message.token?.uid as string | undefined) : undefined;
      if (uid) await recordAudit({ userId: uid, action: "auth.logout", entityType: "User", entityId: uid });
    },
  },
});
