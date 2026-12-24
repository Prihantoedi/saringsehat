import Redis from "ioredis";

export function createRedisClient(redisUrl) {
  const client = new Redis(redisUrl);
  client.on("error", () => {
    // ioredis auto-reconnects; log quietly to avoid unhandled error crashes
  });
  return client;
}