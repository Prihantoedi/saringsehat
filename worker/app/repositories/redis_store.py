"""Redis repository for deduplication, rate limiting, and cooldowns."""

import redis
from app.config import settings


class RedisStore:
    def __init__(self):
        self.client = redis.Redis.from_url(settings.REDIS_URL, decode_responses=True)

    def is_barcode_processed(self, barcode: str, ttl_seconds: int = 3600) -> bool:
        key = f"dedup:barcode:{barcode}"
        if self.client.exists(key):
            return True
        self.client.setex(key, ttl_seconds, "1")
        return False

    def is_rss_guid_processed(self, guid: str, ttl_seconds: int = 86400) -> bool:
        key = f"dedup:rss:{guid}"
        if self.client.exists(key):
            return True
        self.client.setex(key, ttl_seconds, "1")
        return False

    def check_rate_limit(self, key: str, limit: int, window_seconds: int) -> bool:
        current = self.client.incr(key)
        if current == 1:
            self.client.expire(key, window_seconds)
        return current <= limit

    def get_feed_etag(self, feed_url: str):
        return self.client.get(f"rss:etag:{feed_url}")

    def set_feed_etag(self, feed_url: str, etag: str, ttl_seconds: int = 604800) -> None:
        self.client.setex(f"rss:etag:{feed_url}", ttl_seconds, etag)

    def get_feed_last_modified(self, feed_url: str):
        return self.client.get(f"rss:lastmod:{feed_url}")

    def set_feed_last_modified(self, feed_url: str, last_modified: str, ttl_seconds: int = 604800) -> None:
        self.client.setex(f"rss:lastmod:{feed_url}", ttl_seconds, last_modified)

    def close(self):
        self.client.close()