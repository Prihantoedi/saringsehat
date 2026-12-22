"""Rate limit middleware using Redis."""

import { createClient } from "ioredis";

const redisClient = createClient(process.env.REDIS_URL);

export function rateLimit(keyPrefix, limit, windowSeconds) {
  return async function (req, res, next) {
    const key = `ratelimit:${keyPrefix}:${req.ip || "unknown"}`;
    const current = await redisClient.incr(key);
    if (current === 1) {
      await redisClient.expire(key, windowSeconds);
    }
    if (current > limit) {
      res.status(429).json({ error: "Too many requests" });
      return;
    }
    next();
  };
}