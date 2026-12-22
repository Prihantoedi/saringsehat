"""Controllers: request/response handling."""

import { v4 as uuidv4 } from "uuid";

export class AuthController {
  constructor(authService) {
    this.auth = authService;
  }

  async register(req, res) {
    try {
      const result = await this.auth.register(req.validated.email, req.validated.password);
      res.status(201).json({
        userId: result.userId,
        accessToken: result.accessToken,
      });
      res.cookie("refresh_token", result.refreshToken, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  }

  async login(req, res) {
    try {
      const result = await this.auth.login(req.validated.email, req.validated.password);
      res.status(200).json({
        userId: result.userId,
        accessToken: result.accessToken,
      });
      res.cookie("refresh_token", result.refreshToken, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
    } catch (e) {
      res.status(401).json({ error: e.message });
    }
  }

  async refresh(req, res) {
    try {
      const result = await this.auth.refresh(req.refreshToken);
      res.status(200).json({
        userId: result.userId,
        accessToken: result.accessToken,
      });
      res.cookie("refresh_token", result.refreshToken, {
        httpOnly: true,
        secure: false,
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
    } catch (e) {
      res.status(401).json({ error: e.message });
    }
  }

  async logout(req, res) {
    await this.auth.logout(req.refreshToken);
    res.clearCookie("refresh_token");
    res.status(200).json({ message: "Logged out" });
  }
}

export class SearchController {
  constructor(jobPublisher) {
    this.publisher = jobPublisher;
  }

  async search(req, res) {
    const userId = req.user.userId;
    const query = req.validated.query;
    this.publisher.publishDiscover(query, userId);
    res.status(202).json({ message: "Search job queued", query });
  }
}

export class WatchRulesController {
  constructor(pgRepo, jobPublisher) {
    this.pg = pgRepo;
    this.publisher = jobPublisher;
  }

  async createRule(req, res) {
    const userId = req.user.userId;
    const ruleId = uuidv4();
    const name = req.validated.name;
    const criteria = req.validated.criteria;
    await this.pg.createWatchRule(ruleId, userId, name, criteria);
    this.publisher.publishEvaluate(null, userId);
    res.status(201).json({ ruleId, name, criteria });
  }

  async listRules(req, res) {
    const userId = req.user.userId;
    const rules = await this.pg.getWatchRulesForUser(userId);
    res.status(200).json(rules);
  }
}

export class AlertsController {
  constructor(alertService) {
    this.alerts = alertService;
  }

  async listAlerts(req, res) {
    const userId = req.user.userId;
    const alerts = await this.alerts.getUnreadAlerts(userId);
    res.status(200).json(alerts);
  }

  async markRead(req, res) {
    const alertId = req.params.alertId;
    await this.alerts.markRead(alertId);
    res.status(200).json({ message: "Marked read" });
  }
}

export class ProductsController {
  constructor(pgRepo) {
    this.pg = pgRepo;
  }

  async listProducts(req, res) {
    const userId = req.user.userId;
    res.status(200).json([]);
  }
}

export function createControllers(pgRepo, authService, jobPublisher, alertService) {
  return {
    auth: new AuthController(authService),
    search: new SearchController(jobPublisher),
    watchRules: new WatchRulesController(pgRepo, jobPublisher),
    alerts: new AlertsController(alertService),
    products: new ProductsController(pgRepo),
  };
}