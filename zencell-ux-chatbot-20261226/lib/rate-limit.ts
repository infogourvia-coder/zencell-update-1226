type Bucket = { count: number; resetAt: number };

type RateLimitOptions = {
  windowMs: number;
  max: number;
};

type RateLimitResult = {
  ok: boolean;
  remaining: number;
  resetAt: number;
};

const buckets = new Map<string, Bucket>();

function now() {
  return Date.now();
}

function cleanupIfNeeded() {
  // Opportunistic cleanup to keep memory bounded on long-lived processes.
  if (buckets.size < 5000) return;
  const t = now();
  for (const [k, v] of Array.from(buckets.entries())) {
    if (v.resetAt <= t) buckets.delete(k);
  }
}

export function checkRateLimit(key: string, opts: RateLimitOptions): RateLimitResult {
  const t = now();
  cleanupIfNeeded();
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= t) {
    const resetAt = t + opts.windowMs;
    buckets.set(key, { count: 1, resetAt });
    return { ok: true, remaining: Math.max(0, opts.max - 1), resetAt };
  }
  if (existing.count >= opts.max) {
    return { ok: false, remaining: 0, resetAt: existing.resetAt };
  }
  existing.count += 1;
  return { ok: true, remaining: Math.max(0, opts.max - existing.count), resetAt: existing.resetAt };
}

export function getClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim() || "unknown";
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim() || "unknown";
  return "unknown";
}

export function rateLimitOrThrow(
  req: Request,
  routeKey: string,
  opts: RateLimitOptions
): RateLimitResult {
  const ip = getClientIp(req);
  return checkRateLimit(`${routeKey}:${ip}`, opts);
}
