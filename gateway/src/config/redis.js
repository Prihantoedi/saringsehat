"""Redis config: Redis client."""

import { createClient } from "ioredis";

export function createRedisClient(redisUrl) {
  return createClient(redisUrl);
}