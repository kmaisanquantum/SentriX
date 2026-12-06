import crypto from "node:crypto";
import { prisma } from "./prisma";

export type AuthTokenType = "INVITE" | "RESET";

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
export const RESET_TTL_MS = 60 * 60 * 1000; // 1 hour

export function hashToken(raw: string): string {
  return crypto.createHash("sha256").update(raw).digest("hex");
}

// Only the SHA-256 hash is persisted; the raw token is emailed/printed once.
export async function createAuthToken(userId: string, type: AuthTokenType, ttlMs: number): Promise<string> {
  const raw = crypto.randomBytes(32).toString("base64url");
  // Invalidate any previous unused token of the same type for this user.
  await prisma.authToken.updateMany({
    where: { userId, type, usedAt: null },
    data: { usedAt: new Date() },
  });
  await prisma.authToken.create({
    data: { userId, type, tokenHash: hashToken(raw), expiresAt: new Date(Date.now() + ttlMs) },
  });
  return raw;
}

export const createInviteToken = (userId: string) => createAuthToken(userId, "INVITE", INVITE_TTL_MS);
export const createResetToken = (userId: string) => createAuthToken(userId, "RESET", RESET_TTL_MS);

type VerifiedToken = { id: string; userId: string; type: string; expiresAt: Date; usedAt: Date | null };

// Look up a token without consuming it (used to render the set-password page).
export async function verifyAuthToken(raw: string, type: AuthTokenType): Promise<VerifiedToken | null> {
  if (!raw) return null;
  const token = await prisma.authToken.findUnique({ where: { tokenHash: hashToken(raw) } });
  if (!token || token.type !== type || token.usedAt || token.expiresAt < new Date()) return null;
  return { id: token.id, userId: token.userId, type: token.type, expiresAt: token.expiresAt, usedAt: token.usedAt };
}

// Consume a token exactly once. Returns the owning user id, or null if invalid/used/expired.
export async function consumeAuthToken(raw: string, type: AuthTokenType): Promise<VerifiedToken | null> {
  const token = await verifyAuthToken(raw, type);
  if (!token) return null;
  const claimed = await prisma.authToken.updateMany({
    where: { id: token.id, usedAt: null },
    data: { usedAt: new Date() },
  });
  if (claimed.count !== 1) return null; // someone else consumed it first
  return token;
}
