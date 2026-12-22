"""MongoDB repository for raw data archive."""

from pymongo import MongoClient
from app.config import settings
from datetime import datetime


class MongoRepository:
    def __init__(self):
        self.client = MongoClient(settings.MONGO_URI)
        self.db = self.client.get_database("saringsehat")

    def store_raw_product(self, barcode: str, raw_payload: dict) -> None:
        self.db.raw_products.update_one(
            {"barcode": barcode},
            {"$set": {"barcode": barcode, "raw_payload": raw_payload, "fetched_at": datetime.utcnow()}},
            upsert=True,
        )

    def get_raw_product(self, barcode: str):
        return self.db.raw_products.find_one({"barcode": barcode})

    def store_raw_rss_item(self, guid: str, feed_url: str, raw_item: dict) -> None:
        self.db.raw_rss_items.update_one(
            {"guid": guid},
            {"$set": {"guid": guid, "feed_url": feed_url, "raw_item": raw_item, "fetched_at": datetime.utcnow()}},
            upsert=True,
        )

    def store_composition_snapshot(self, barcode: str, nutrients: list[dict]) -> None:
        self.db.composition_snapshots.insert_one({
            "barcode": barcode,
            "snapshot_date": datetime.utcnow(),
            "nutrients": nutrients,
        })

    def close(self):
        self.client.close()