import { errorMessage } from "./errors";

export type ActionResult = { ok: boolean; message?: string };

export function ok(message = "Saved."): ActionResult {
  return { ok: true, message };
}

export function fail(message: string): ActionResult {
  return { ok: false, message };
}

// Wraps a mutation so any AppError (Forbidden/Limit/Validation) becomes a safe result the UI can show.
export async function runAction(fn: () => Promise<void>, success = "Saved."): Promise<ActionResult> {
  try {
    await fn();
    return ok(success);
  } catch (error) {
    return fail(errorMessage(error));
  }
}

export type FormState = { ok: boolean; message?: string; errors?: Record<string, string[]> } | null;
