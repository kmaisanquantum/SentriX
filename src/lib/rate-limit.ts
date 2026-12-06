// In-memory sliding-window rate limiter. Fine for a single container; replace with a
// shared store (Redis) if the app is ever scaled horizontally.
type Bucket = number[];

export class RateLimiter {
  private buckets = new Map<string, Bucket>();
  private lastSweep = Date.now();

  constructor(private opts: { windowMs: number; max: number }) {}

  check(key: string): { allowed: boolean; remaining: number; retryAfterMs: number } {
    const now = Date.now();
    this.sweep(now);
    const arr = (this.buckets.get(key) ?? []).filter((t) => now - t < this.opts.windowMs);
    const allowed = arr.length < this.opts.max;
    if (allowed) arr.push(now);
    this.buckets.set(key, arr);
    const remaining = Math.max(0, this.opts.max - arr.length);
    const retryAfterMs = arr.length > 0 ? this.opts.windowMs - (now - arr[0]) : 0;
    return { allowed, remaining, retryAfterMs };
  }

  reset(key: string) {
    this.buckets.delete(key);
  }

  private sweep(now: number) {
    // Opportunistic cleanup so the map cannot grow without bound.
    if (now - this.lastSweep < this.opts.windowMs) return;
    this.lastSweep = now;
    for (const [key, arr] of this.buckets) {
      const fresh = arr.filter((t) => now - t < this.opts.windowMs);
      if (fresh.length === 0) this.buckets.delete(key);
      else this.buckets.set(key, fresh);
    }
  }
}

export const loginLimiter = new RateLimiter({ windowMs: 15 * 60 * 1000, max: 10 });
export const registerLimiter = new RateLimiter({ windowMs: 60 * 60 * 1000, max: 5 });
export const forgotPasswordLimiter = new RateLimiter({ windowMs: 60 * 60 * 1000, max: 5 });
