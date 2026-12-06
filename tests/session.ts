import { vi } from "vitest";
import { auth } from "@/lib/auth";

/**
 * Test files that exercise server actions must register a mock for `@/lib/auth`:
 *
 *   vi.mock("@/lib/auth", async (importOriginal) => {
 *     const actual = await importOriginal<typeof import("@/lib/auth")>();
 *     return { ...actual, auth: vi.fn() };
 *   });
 *
 * `actAs(userId)` then makes `getActor()` resolve the real actor from the database for that user,
 * so the tenant/RBAC logic under test runs exactly as it does in production.
 */
export function actAs(userId: string | null): void {
  vi.mocked(auth).mockResolvedValue(userId ? ({ user: { id: userId } } as never) : (null as never));
}
