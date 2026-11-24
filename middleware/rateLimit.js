import { AppError } from "../shared/AppError.js";

const MAX_BUCKETS = 10_000;

/**
 * Lightweight in-memory fixed-window rate limiter.
 *
 * Uses a per-instance Map so each `createApp()` call in tests gets an isolated
 * store. The cleanup interval is `unref()`'d so it never keeps a short-lived
 * CLI or test process alive.
 */
export const createRateLimiter = ({
  windowMs = 15 * 60_000,
  max = 60,
  message = "Too many requests, please try again later",
  methods = null,
  keyGenerator = (req) => req.ip || req.socket?.remoteAddress || "unknown",
} = {}) => {
  const buckets = new Map();
  const allowedMethods = methods ? new Set(methods.map((m) => m.toUpperCase())) : null;

  const prune = (now) => {
    for (const [key, entry] of buckets) {
      if (entry.resetAt <= now) {
        buckets.delete(key);
      }
    }
  };

  const sweepIntervalMs = Math.min(Math.max(windowMs, 1000), 5 * 60_000);
  const sweepTimer = setInterval(() => prune(Date.now()), sweepIntervalMs);
  if (typeof sweepTimer.unref === "function") {
    sweepTimer.unref();
  }

  const middleware = (req, res, next) => {
    if (req.method === "OPTIONS") return next();
    if (allowedMethods && !allowedMethods.has(req.method.toUpperCase())) {
      return next();
    }

    const now = Date.now();
    if (buckets.size >= MAX_BUCKETS) {
      prune(now);
      if (buckets.size >= MAX_BUCKETS) {
        // Evict the oldest bucket if every entry is still active under a flood.
        const oldestKey = buckets.keys().next().value;
        if (oldestKey !== undefined) buckets.delete(oldestKey);
      }
    }

    const key = String(keyGenerator(req));
    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      buckets.set(key, entry);
    }

    entry.count += 1;

    const remaining = Math.max(0, max - entry.count);
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(remaining));
    res.setHeader("RateLimit-Reset", String(retryAfterSeconds));

    if (entry.count > max) {
      res.setHeader("Retry-After", String(retryAfterSeconds));
      const err = AppError.tooManyRequests(message);
      err.retryAfterSeconds = retryAfterSeconds;
      return next(err);
    }

    return next();
  };

  middleware.reset = () => buckets.clear();
  return middleware;
};
