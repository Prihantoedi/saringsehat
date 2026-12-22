"""RSS/Atom feed fetcher with conditional GET (ETag / If-Modified-Since)."""

import httpx
from app.config import settings


class RssFetcher:
    def __init__(self):
        self.timeout = settings.RSS_REQUEST_TIMEOUT_SECONDS
        self._client = httpx.Client(
            headers={"User-Agent": settings.OPENFOODFACTS_USER_AGENT},
            timeout=self.timeout,
        )

    def fetch(self, url: str, etag: str | None = None, last_modified: str | None = None) -> dict:
        headers = {}
        if etag:
            headers["If-None-Match"] = etag
        if last_modified:
            headers["If-Modified-Since"] = last_modified

        response = self._client.get(url, headers=headers)

        if response.status_code == 304:
            return {"status": 304, "etag": etag, "last_modified": last_modified, "entries": []}

        response.raise_for_status()
        new_etag = response.headers.get("ETag")
        new_last_modified = response.headers.get("Last-Modified")
        entries = self._parse_feed(response.text)

        return {
            "status": 200,
            "etag": new_etag,
            "last_modified": new_last_modified,
            "entries": entries,
        }

    def _parse_feed(self, xml_content: str) -> list[dict]:
        import feedparser
        parsed = feedparser.parse(xml_content)
        entries = []
        for entry in parsed.entries:
            entries.append({
                "guid": entry.get("id") or entry.get("guid") or entry.get("link", ""),
                "title": entry.get("title", ""),
                "summary": entry.get("summary", entry.get("description", "")),
                "link": entry.get("link", ""),
                "published": entry.get("published", entry.get("updated", "")),
                "raw": entry,
            })
        return entries

    def close(self):
        self._client.close()


def create_fetcher() -> RssFetcher:
    return RssFetcher()