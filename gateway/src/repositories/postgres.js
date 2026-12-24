import { createHash } from "crypto";

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

export class PostgresRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async getUserByEmail(email) {
    const result = await this.pool.query("SELECT * FROM users WHERE email = $1", [email]);
    return result.rows[0] || null;
  }

  async createUser(userId, email, passwordHash) {
    await this.pool.query(
      "INSERT INTO users (id, email, password_hash) VALUES ($1, $2, $3)",
      [userId, email, passwordHash],
    );
  }

  async storeRefreshToken(tokenId, userId, token, expiresAt) {
    await this.pool.query(
      "INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES ($1, $2, $3, $4)",
      [tokenId, userId, hashToken(token), expiresAt],
    );
  }

  async getRefreshToken(token) {
    const result = await this.pool.query("SELECT * FROM refresh_tokens WHERE token_hash = $1", [hashToken(token)]);
    return result.rows[0] || null;
  }

  async revokeRefreshToken(token) {
    await this.pool.query("UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = $1", [hashToken(token)]);
  }

  async deleteRefreshTokensForUser(userId) {
    await this.pool.query("DELETE FROM refresh_tokens WHERE user_id = $1", [userId]);
  }

  async createWatchRule(ruleId, userId, name, criteria) {
    await this.pool.query(
      "INSERT INTO watch_rules (id, user_id, name, criteria) VALUES ($1, $2, $3, $4)",
      [ruleId, userId, name, JSON.stringify(criteria)],
    );
  }

  async getWatchRulesForUser(userId) {
    const result = await this.pool.query(
      "SELECT * FROM watch_rules WHERE user_id = $1 AND is_active = TRUE",
      [userId],
    );
    return result.rows.map(row => ({
      ...row,
      criteria: typeof row.criteria === "string" ? JSON.parse(row.criteria) : row.criteria,
    }));
  }

  async getAllActiveWatchRules() {
    const result = await this.pool.query("SELECT * FROM watch_rules WHERE is_active = TRUE");
    return result.rows.map(row => ({
      ...row,
      criteria: typeof row.criteria === "string" ? JSON.parse(row.criteria) : row.criteria,
    }));
  }

  async upsertMonitoredProduct(barcode, name, brand) {
    await this.pool.query(
      "INSERT INTO monitored_products (barcode, name, brand) VALUES ($1, $2, $3) ON CONFLICT (barcode) DO UPDATE SET name = EXCLUDED.name, brand = EXCLUDED.brand",
      [barcode, name, brand],
    );
  }

  async linkProductToUser(userId, barcode) {
    await this.pool.query(
      "INSERT INTO product_users (user_id, barcode) VALUES ($1, $2) ON CONFLICT (user_id, barcode) DO NOTHING",
      [userId, barcode],
    );
  }

  async getUsersMonitoringProduct(barcode) {
    const result = await this.pool.query("SELECT user_id FROM product_users WHERE barcode = $1", [barcode]);
    return result.rows.map(row => row.user_id);
  }

  async upsertProductMetrics(barcode, metrics) {
    await this.pool.query(
      `INSERT INTO product_metrics
       (barcode, name, brand, nutriscore, energy_kcal, fat, saturated_fat,
        carbohydrates, sugars, protein, salt, ingredients, allergens, raw_json_ref, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, NOW())
       ON CONFLICT (barcode) DO UPDATE SET
       name = EXCLUDED.name, brand = EXCLUDED.brand, nutriscore = EXCLUDED.nutriscore,
       energy_kcal = EXCLUDED.energy_kcal, fat = EXCLUDED.fat,
       saturated_fat = EXCLUDED.saturated_fat, carbohydrates = EXCLUDED.carbohydrates,
       sugars = EXCLUDED.sugars, protein = EXCLUDED.protein, salt = EXCLUDED.salt,
       ingredients = EXCLUDED.ingredients, allergens = EXCLUDED.allergens,
       raw_json_ref = EXCLUDED.raw_json_ref, updated_at = NOW()`,
      [
        barcode, metrics.name, metrics.brand, metrics.nutriscore,
        metrics.energy_kcal, metrics.fat, metrics.saturated_fat,
        metrics.carbohydrates, metrics.sugars, metrics.protein, metrics.salt,
        metrics.ingredients, metrics.allergens, metrics.raw_json_ref,
      ],
    );
  }

  async getProductMetrics(barcode) {
    const result = await this.pool.query("SELECT * FROM product_metrics WHERE barcode = $1", [barcode]);
    return result.rows[0] || null;
  }

  async getMonitoredProductsForUser(userId) {
    const result = await this.pool.query(
      `SELECT m.barcode, m.name, m.brand, pm.nutriscore, pm.energy_kcal, pm.fat,
              pm.sugars, pm.protein, pm.salt, pm.carbohydrates, pm.ingredients, pm.allergens
       FROM product_users pu
       JOIN monitored_products m ON m.barcode = pu.barcode
       LEFT JOIN product_metrics pm ON pm.barcode = m.barcode
       WHERE pu.user_id = $1
       ORDER BY m.name`,
      [userId],
    );
    return result.rows;
  }

  async createAlert(alertId, userId, ruleId, barcode, alertType, title, message) {
    try {
      await this.pool.query(
        "INSERT INTO alerts (id, user_id, rule_id, barcode, alert_type, title, message) VALUES ($1, $2, $3, $4, $5, $6, $7)",
        [alertId, userId, ruleId, barcode, alertType, title, message],
      );
      return true;
    } catch (e) {
      if (e.code === "23505") return false;
      throw e;
    }
  }

  async getUnreadAlertsForUser(userId) {
    const result = await this.pool.query(
      "SELECT * FROM alerts WHERE user_id = $1 AND is_read = FALSE ORDER BY created_at DESC",
      [userId],
    );
    return result.rows;
  }

  async markAlertRead(alertId) {
    await this.pool.query("UPDATE alerts SET is_read = TRUE WHERE id = $1", [alertId]);
  }

  async writeAuditLog(actorUserId, action, entityType, entityId, metadata) {
    await this.pool.query(
      "INSERT INTO audit_log (actor_user_id, action, entity_type, entity_id, metadata) VALUES ($1, $2, $3, $4, $5)",
      [actorUserId, action, entityType, entityId, JSON.stringify(metadata || {})],
    );
  }

  async close() {
    await this.pool.end();
  }
}