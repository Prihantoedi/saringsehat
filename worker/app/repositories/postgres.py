"""PostgreSQL repository for structured product and rule data."""

import json
import psycopg
from psycopg.rows import dict_row
from app.config import settings


class PostgresRepository:
    def __init__(self):
        self.conn = psycopg.connect(settings.DATABASE_URL, row_factory=dict_row)
        self.conn.autocommit = True

    def get_user_by_email(self, email: str):
        with self.conn.cursor() as cur:
            cur.execute("SELECT * FROM users WHERE email = %s", (email,))
            return cur.fetchone()

    def create_user(self, user_id: str, email: str, password_hash: str) -> None:
        with self.conn.cursor() as cur:
            cur.execute(
                "INSERT INTO users (id, email, password_hash) VALUES (%s, %s, %s)",
                (user_id, email, password_hash),
            )

    def store_refresh_token(self, token_id: str, user_id: str, token_hash: str, expires_at) -> None:
        with self.conn.cursor() as cur:
            cur.execute(
                "INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at) VALUES (%s, %s, %s, %s)",
                (token_id, user_id, token_hash, expires_at),
            )

    def get_refresh_token(self, token_hash: str):
        with self.conn.cursor() as cur:
            cur.execute("SELECT * FROM refresh_tokens WHERE token_hash = %s", (token_hash,))
            return cur.fetchone()

    def revoke_refresh_token(self, token_hash: str) -> None:
        with self.conn.cursor() as cur:
            cur.execute("UPDATE refresh_tokens SET revoked_at = NOW() WHERE token_hash = %s", (token_hash,))

    def delete_refresh_tokens_for_user(self, user_id: str) -> None:
        with self.conn.cursor() as cur:
            cur.execute("DELETE FROM refresh_tokens WHERE user_id = %s", (user_id,))

    def create_watch_rule(self, rule_id: str, user_id: str, name: str, criteria: dict) -> None:
        with self.conn.cursor() as cur:
            cur.execute(
                "INSERT INTO watch_rules (id, user_id, name, criteria) VALUES (%s, %s, %s, %s)",
                (rule_id, user_id, name, json.dumps(criteria)),
            )

    def get_watch_rules_for_user(self, user_id: str) -> list[dict]:
        with self.conn.cursor() as cur:
            cur.execute("SELECT * FROM watch_rules WHERE user_id = %s AND is_active = TRUE", (user_id,))
            rows = cur.fetchall()
            for row in rows:
                if isinstance(row.get("criteria"), str):
                    row["criteria"] = json.loads(row["criteria"])
            return rows

    def get_all_active_watch_rules(self) -> list[dict]:
        with self.conn.cursor() as cur:
            cur.execute("SELECT * FROM watch_rules WHERE is_active = TRUE")
            rows = cur.fetchall()
            for row in rows:
                if isinstance(row.get("criteria"), str):
                    row["criteria"] = json.loads(row["criteria"])
            return rows

    def upsert_monitored_product(self, barcode: str, name: str, brand: str | None) -> None:
        with self.conn.cursor() as cur:
            cur.execute(
                "INSERT INTO monitored_products (barcode, name, brand) VALUES (%s, %s, %s) "
                "ON CONFLICT (barcode) DO UPDATE SET name = EXCLUDED.name, brand = EXCLUDED.brand",
                (barcode, name, brand),
            )

    def link_product_to_user(self, user_id: str, barcode: str) -> None:
        with self.conn.cursor() as cur:
            cur.execute(
                "INSERT INTO product_users (user_id, barcode) VALUES (%s, %s) "
                "ON CONFLICT (user_id, barcode) DO NOTHING",
                (user_id, barcode),
            )

    def get_users_monitoring_product(self, barcode: str) -> list[str]:
        with self.conn.cursor() as cur:
            cur.execute("SELECT user_id FROM product_users WHERE barcode = %s", (barcode,))
            return [row["user_id"] for row in cur.fetchall()]

    def upsert_product_metrics(self, barcode: str, metrics: dict) -> None:
        with self.conn.cursor() as cur:
            cur.execute(
                "INSERT INTO product_metrics "
                "(barcode, name, brand, nutriscore, energy_kcal, fat, saturated_fat, "
                "carbohydrates, sugars, protein, salt, ingredients, allergens, raw_json_ref, updated_at) "
                "VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NOW()) "
                "ON CONFLICT (barcode) DO UPDATE SET "
                "name = EXCLUDED.name, brand = EXCLUDED.brand, nutriscore = EXCLUDED.nutriscore, "
                "energy_kcal = EXCLUDED.energy_kcal, fat = EXCLUDED.fat, "
                "saturated_fat = EXCLUDED.saturated_fat, carbohydrates = EXCLUDED.carbohydrates, "
                "sugars = EXCLUDED.sugars, protein = EXCLUDED.protein, salt = EXCLUDED.salt, "
                "ingredients = EXCLUDED.ingredients, allergens = EXCLUDED.allergens, "
                "raw_json_ref = EXCLUDED.raw_json_ref, updated_at = NOW()",
                (
                    barcode, metrics.get("name"), metrics.get("brand"),
                    metrics.get("nutriscore"), metrics.get("energy_kcal"),
                    metrics.get("fat"), metrics.get("saturated_fat"),
                    metrics.get("carbohydrates"), metrics.get("sugars"),
                    metrics.get("protein"), metrics.get("salt"),
                    metrics.get("ingredients"), metrics.get("allergens", []),
                    metrics.get("raw_json_ref"),
                ),
            )

    def get_product_metrics(self, barcode: str):
        with self.conn.cursor() as cur:
            cur.execute("SELECT * FROM product_metrics WHERE barcode = %s", (barcode,))
            return cur.fetchone()

    def create_alert(self, alert_id: str, user_id: str, rule_id: str | None, barcode: str,
                     alert_type: str, title: str, message: str | None) -> bool:
        try:
            with self.conn.cursor() as cur:
                cur.execute(
                    "INSERT INTO alerts (id, user_id, rule_id, barcode, alert_type, title, message) "
                    "VALUES (%s, %s, %s, %s, %s, %s, %s)",
                    (alert_id, user_id, rule_id, barcode, alert_type, title, message),
                )
            return True
        except psycopg.errors.UniqueViolation:
            return False

    def get_unread_alerts_for_user(self, user_id: str) -> list[dict]:
        with self.conn.cursor() as cur:
            cur.execute(
                "SELECT * FROM alerts WHERE user_id = %s AND is_read = FALSE ORDER BY created_at DESC",
                (user_id,),
            )
            return cur.fetchall()

    def mark_alert_read(self, alert_id: str) -> None:
        with self.conn.cursor() as cur:
            cur.execute("UPDATE alerts SET is_read = TRUE WHERE id = %s", (alert_id,))

    def write_audit_log(self, actor_user_id: str | None, action: str, entity_type: str,
                        entity_id: str | None, metadata: dict | None) -> None:
        with self.conn.cursor() as cur:
            cur.execute(
                "INSERT INTO audit_log (actor_user_id, action, entity_type, entity_id, metadata) "
                "VALUES (%s, %s, %s, %s, %s)",
                (actor_user_id, action, entity_type, entity_id, json.dumps(metadata or {})),
            )

    def close(self):
        self.conn.close()