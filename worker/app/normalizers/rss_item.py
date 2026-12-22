"""Normalize RSS item into structured fields."""

from datetime import datetime


def normalize_rss_item(raw: dict) -> dict:
    """Convert RSS feedparser entry into normalized dict."""
    return {
        "guid": raw.get("guid", ""),
        "title": raw.get("title", ""),
        "summary": raw.get("summary", ""),
        "link": raw.get("link", ""),
        "published": raw.get("published", ""),
        "normalized_at": datetime.utcnow().isoformat(),
    }