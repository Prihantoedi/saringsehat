"""Consumer registration module."""

import json
import threading
import uuid

import pika

from app.config import settings
from app.repositories.postgres import PostgresRepository
from app.repositories.mongo import MongoRepository
from app.repositories.redis_store import RedisStore
from app.clients.openfoodfacts import create_client
from app.clients.rss_fetcher import create_fetcher
from app.normalizers.product import normalize_product
from app.normalizers.rss_item import normalize_rss_item
from app.evaluator.rule_matching import matches_rule
from app.evaluator.rss_matching import match_rss_to_products


def _start_consumer(name: str, queue: str, handler, exchange: str, routing_key: str, dlx_ttl: int = 60000, prefetch: int = 1):
    connection = pika.BlockingConnection(pika.URLParameters(settings.RABBITMQ_URL))
    channel = connection.channel()
    channel.queue_declare(queue=queue, durable=True, arguments={
        "x-dead-letter-exchange": "jobs.dlq",
        "x-dead-letter-routing-key": f"{queue}.dlq",
        "x-message-ttl": dlx_ttl,
    })
    channel.queue_bind(queue=queue, exchange=exchange, routing_key=routing_key)
    channel.basic_qos(prefetch_count=prefetch)

    def callback(ch, method, properties, body):
        try:
            handler(body, ch, method, properties)
            ch.basic_ack(delivery_tag=method.delivery_tag)
        except Exception as exc:
            print(f"[{name}] Error: {exc}")
            ch.basic_nack(delivery_tag=method.delivery_tag, requeue=False)

    channel.basic_consume(queue=queue, on_message_callback=callback)
    print(f"[{name}] Consuming queue '{queue}' from '{exchange}'/{routing_key}...")
    channel.start_consuming()


def register_consumers():
    pg = PostgresRepository()
    mongo = MongoRepository()
    redis_store = RedisStore()
    off_client = create_client()
    rss_fetcher = create_fetcher()

    def handle_discover(body, ch, method, properties):
        payload = json.loads(body)
        query = payload.get("query", "")
        user_id = payload.get("user_id")

        result = off_client.search(query)
        products = result.get("products", [])
        barcodes = [p.get("code") for p in products if p.get("code")]

        conn = pika.BlockingConnection(pika.URLParameters(settings.RABBITMQ_URL))
        channel = conn.channel()
        channel.exchange_declare(exchange="jobs.detail", exchange_type="topic", durable=True)
        for bc in barcodes:
            if not redis_store.is_barcode_processed(bc):
                channel.basic_publish(
                    exchange="jobs.detail",
                    routing_key="job.detail",
                    body=json.dumps({"barcode": bc, "user_id": user_id}),
                    properties=pika.BasicProperties(delivery_mode=2),
                )
        conn.close()
        print(f"[discover] Found {len(barcodes)} barcodes for query '{query}'")

    threading.Thread(target=_start_consumer, args=("discover", "job.discover", handle_discover, "jobs.discover", "job.discover"), daemon=True).start()

    def handle_detail(body, ch, method, properties):
        payload = json.loads(body)
        barcode = payload.get("barcode")
        user_id = payload.get("user_id")

        raw = off_client.get_product(barcode)
        if raw.get("status") == 0:
            print(f"[detail] Product {barcode} not found")
            return

        mongo.store_raw_product(barcode, raw)

        metrics = normalize_product(raw)
        pg.upsert_monitored_product(barcode, metrics["name"], metrics.get("brand"))
        pg.upsert_product_metrics(barcode, metrics)

        if user_id:
            pg.link_product_to_user(user_id, barcode)

        conn = pika.BlockingConnection(pika.URLParameters(settings.RABBITMQ_URL))
        channel = conn.channel()
        channel.exchange_declare(exchange="jobs.evaluate", exchange_type="topic", durable=True)
        channel.basic_publish(
            exchange="jobs.evaluate",
            routing_key="job.evaluate",
            body=json.dumps({"barcode": barcode, "user_id": user_id}),
            properties=pika.BasicProperties(delivery_mode=2),
        )
        conn.close()
        print(f"[detail] Processed product {barcode}")

    threading.Thread(target=_start_consumer, args=("detail", "job.detail", handle_detail, "jobs.detail", "job.detail"), daemon=True).start()

    def handle_rss(body, ch, method, properties):
        feed_url = body.decode() if isinstance(body, bytes) else body

        etag = redis_store.get_feed_etag(feed_url)
        last_modified = redis_store.get_feed_last_modified(feed_url)

        result = rss_fetcher.fetch(feed_url, etag=etag, last_modified=last_modified)
        if result["status"] == 304:
            print(f"[rss] Feed unchanged: {feed_url}")
            return

        if result["etag"]:
            redis_store.set_feed_etag(feed_url, result["etag"])
        if result["last_modified"]:
            redis_store.set_feed_last_modified(feed_url, result["last_modified"])

        for entry in result["entries"]:
            guid = entry.get("guid", "")
            if not redis_store.is_rss_guid_processed(guid):
                mongo.store_raw_rss_item(guid, feed_url, entry)
                print(f"[rss] Stored item: {entry.get('title', '')[:50]}")

    threading.Thread(target=_start_consumer, args=("rss", "job.rss", handle_rss, "jobs.rss", "job.rss", 300000), daemon=True).start()

    def handle_evaluate(body, ch, method, properties):
        payload = json.loads(body)
        barcode = payload.get("barcode")
        user_id = payload.get("user_id")

        product_metrics = pg.get_product_metrics(barcode)
        if not product_metrics:
            print(f"[evaluate] No metrics for {barcode}")
            return

        if user_id:
            rules = pg.get_watch_rules_for_user(user_id)
            users = [user_id]
        else:
            rules = pg.get_all_active_watch_rules()
            users = pg.get_users_monitoring_product(barcode)

        for rule in rules:
            if matches_rule(product_metrics, rule.get("criteria", {})):
                for uid in users:
                    alert_id = str(uuid.uuid4())
                    created = pg.create_alert(
                        alert_id=alert_id,
                        user_id=uid,
                        rule_id=rule["id"],
                        barcode=barcode,
                        alert_type="match",
                        title=f"New match: {product_metrics.get('name', barcode)}",
                        message=f"Product {barcode} matches your watch rule '{rule['name']}'",
                    )
                    if created:
                        pg.write_audit_log(uid, "alert_created", "alert", alert_id, {
                            "rule_id": rule["id"],
                            "barcode": barcode,
                            "alert_type": "match",
                        })
                        print(f"[evaluate] Created alert for user {uid}, product {barcode}")

    threading.Thread(target=_start_consumer, args=("evaluate", "job.evaluate", handle_evaluate, "jobs.evaluate", "job.evaluate"), daemon=True).start()

    print("All consumers registered.")