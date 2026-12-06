import { vi } from "vitest";

// Next.js request/response APIs are not available outside a running server, so the common ones
// used by server actions are stubbed here for every test file.
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  unstable_cache: (fn: unknown) => fn,
}));

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

vi.mock("next/headers", () => ({
  headers: () => new Headers({ "x-forwarded-for": "203.0.113.7" }),
  cookies: () => ({
    get: () => undefined,
    set: () => undefined,
    delete: () => undefined,
  }),
}));
