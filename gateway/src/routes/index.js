import express from "express";
import { authMiddleware } from "../middleware/auth.js";
import { refreshMiddleware } from "../middleware/refresh.js";
import { rateLimit } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validation.js";

import * as z from "zod";

const registerRoutes = (app, controllers) => {
  const { auth, search, watchRules, alerts, products } = controllers;

  // Auth routes
  app.post(
    "/auth/register",
    rateLimit("auth", 5, 60),
    validate(z.object({ email: z.string().email(), password: z.string().min(6) })),
    (req, res) => auth.register(req, res)
  );

  app.post(
    "/auth/login",
    rateLimit("auth", 5, 60),
    validate(z.object({ email: z.string().email(), password: z.string().min(6) })),
    (req, res) => auth.login(req, res)
  );

  app.post("/auth/refresh", refreshMiddleware, (req, res) => auth.refresh(req, res));
  app.post("/auth/logout", authMiddleware, (req, res) => auth.logout(req, res));

  // Search route
  app.post(
    "/search",
    authMiddleware,
    rateLimit("search", 10, 60),
    validate(z.object({ query: z.string().min(1) })),
    (req, res) => search.search(req, res)
  );

  // Watch rules routes
  app.get("/watch-rules", authMiddleware, (req, res) => watchRules.listRules(req, res));
  app.post(
    "/watch-rules",
    authMiddleware,
    rateLimit("watch-rules", 5, 60),
    validate(z.object({ name: z.string().min(1), criteria: z.record(z.any()) })),
    (req, res) => watchRules.createRule(req, res)
  );

  // Alerts routes
  app.get("/alerts", authMiddleware, (req, res) => alerts.listAlerts(req, res));
  app.post("/alerts/:alertId/read", authMiddleware, (req, res) => alerts.markRead(req, res));

  // Products route
  app.get("/products", authMiddleware, (req, res) => products.listProducts(req, res));

  // Root: redirect to the frontend SPA
  app.get("/", (req, res) => res.redirect(302, process.env.FRONTEND_URL || "http://localhost:80"));

  // Health check
  app.get("/health", (req, res) => res.json({ status: "ok", service: "gateway" }));
};

export default registerRoutes;