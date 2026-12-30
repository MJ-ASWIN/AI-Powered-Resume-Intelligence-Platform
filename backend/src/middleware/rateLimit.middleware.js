// Dependency-free fixed-window limiter for a single API process.
// For distributed deployments replace its store with a shared atomic store.
function createRateLimiter({ max, windowMs, key = req => req.ip, capacity = 10000, now = Date.now }) {
  if (![max, windowMs, capacity].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new TypeError("Rate limiter settings must be positive integers");
  }
  const buckets = new Map();
  let lastSweep = -Infinity;

  return function rateLimit(req, res, next) {
    const time = now();
    const id = key(req);
    if (typeof id !== "string" || !id) {
      return res.status(403).json({ message: "Request identity is unavailable." });
    }
    if (time - lastSweep >= windowMs) {
      for (const [name, bucket] of buckets) if (time >= bucket.resetAt) buckets.delete(name);
      lastSweep = time;
    }
    let bucket = buckets.get(id);
    if (!bucket || time >= bucket.resetAt) {
      if (!bucket && buckets.size >= capacity) {
        // Do not evict an active bucket: that would reset limits under pressure.
        for (const [name, entry] of buckets) if (time >= entry.resetAt) buckets.delete(name);
        if (buckets.size >= capacity) {
          res.setHeader("Retry-After", String(Math.ceil(windowMs / 1000)));
          return res.status(429).json({ message: "Service is busy. Please retry later." });
        }
      }
      bucket = { count: 0, resetAt: time + windowMs };
      buckets.set(id, bucket);
    }

    const retryAfter = Math.max(1, Math.ceil((bucket.resetAt - time) / 1000));
    res.setHeader("RateLimit-Limit", String(max));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, max - bucket.count - 1)));
    res.setHeader("RateLimit-Reset", String(retryAfter));
    if (bucket.count >= max) {
      res.setHeader("Retry-After", String(retryAfter));
      return res.status(429).json({ message: "Too many requests. Please retry later." });
    }
    bucket.count++;
    return next();
  };
}

function configuredLimit(name, fallback) {
  if (process.env[name] == null || process.env[name] === "") return fallback;
  const n = Number(process.env[name]);
  if (!Number.isSafeInteger(n) || n <= 0) throw new Error(`${name} must be a positive integer`);
  return n;
}

const apiLimiter = createRateLimiter({ max: configuredLimit("API_RATE_LIMIT", 300), windowMs: 60000 });
const authLimiter = createRateLimiter({ max: configuredLimit("AUTH_RATE_LIMIT", 15), windowMs: 900000 });
const aiLimiter = createRateLimiter({
  max: configuredLimit("AI_RATE_LIMIT", 30), windowMs: 60000,
  key: req => req.user?.id && String(req.user.id),
});

module.exports = { createRateLimiter, apiLimiter, authLimiter, aiLimiter };
