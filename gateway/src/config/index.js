"""Gateway configuration module."""

export const settings = {
  DATABASE_URL: process.env.DATABASE_URL || "",
  REDIS_URL: process.env.REDIS_URL || "",
  RABBITMQ_URL: process.env.RABBITMQ_URL || "",
  JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET || "",
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || "",
  JWT_ACCESS_TTL_MINUTES: parseInt(process.env.JWT_ACCESS_TTL_MINUTES || "15"),
  JWT_REFRESH_TTL_DAYS: parseInt(process.env.JWT_REFRESH_TTL_DAYS || "7"),
  GATEWAY_PORT: parseInt(process.env.GATEWAY_PORT || "3000"),
};