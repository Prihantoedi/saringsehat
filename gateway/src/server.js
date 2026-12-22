"""Server entrypoint."""

import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import registerRoutes from "./routes/index.js";
import { createPool } from "./config/db.js";
import { createRedisClient } from "./config/redis.js";
import { createPublisher } from "./services/jobPublisher.js";
import { PostgresRepository } from "./repositories/postgres.js";
import { AuthService } from "./services/authService.js";
import { AlertService } from "./services/alertService.js";
import { createControllers } from "./controllers/index.js";

const app = express();
const PORT = process.env.GATEWAY_PORT || 3000;

app.use(express.json());
app.use(cookieParser());
app.use(cors({
  origin: process.env.FRONTEND_URL || "http://localhost:80",
  credentials: true,
}));

// Initialize connections
const pgPool = createPool(process.env.DATABASE_URL);
const redisClient = createRedisClient(process.env.REDIS_URL);
const jobPublisher = createPublisher();

// Initialize repositories and services
const pgRepo = new PostgresRepository(pgPool);
const authService = new AuthService(pgRepo);
const alertService = new AlertService(pgRepo);
const controllers = createControllers(pgRepo, authService, jobPublisher, alertService);

// Register routes
registerRoutes(app, controllers);

app.listen(PORT, () => {
  console.log(`Gateway listening on port ${PORT}`);
});