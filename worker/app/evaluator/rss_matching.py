"""Match RSS items against monitored products via keyword matching."""

import re


def normalize_text(text: str) -> str:
    return re.sub(r"[^a-z0-9\s]", "", text.lower())


def match_rss_to_products(rss_item: dict, monitored_products: list[dict]) -> list[dict]:
    title = normalize_text(rss_item.get("title", ""))
    summary = normalize_text(rss_item.get("summary", ""))
    combined = f"{title} {summary}"

    matches = []
    for product in monitored_products:
        product_name = normalize_text(product.get("name", ""))
        brand = normalize_text(product.get("brand", ""))

        if product_name and product_name in combined:
            matches.append({
                "barcode": product.get("barcode"),
                "match_type": "product_name",
                "match_text": product_name,
            })
        elif brand and brand in combined:
            matches.append({
                "barcode": product.get("barcode"),
                "match_type": "brand",
                "match_text": brand,
            })

    return matches