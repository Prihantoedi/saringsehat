"""Normalize Open Food Facts product into structured metrics."""

from datetime import datetime


def normalize_product(raw: dict) -> dict:
    """Convert Open Food Facts product JSON into normalized metrics dict."""
    product = raw.get("product", {})
    nutriments = product.get("nutriments", {})
    barcode = product.get("code", "")

    def safe_float(val):
        try:
            return float(val) if val is not None else None
        except (ValueError, TypeError):
            return None

    energy_kcal = safe_float(nutriments.get("energy-kcal_100g"))
    fat = safe_float(nutriments.get("fat_100g"))
    saturated_fat = safe_float(nutriments.get("saturated-fat_100g"))
    carbohydrates = safe_float(nutriments.get("carbohydrates_100g"))
    sugars = safe_float(nutriments.get("sugars_100g"))
    protein = safe_float(nutriments.get("proteins_100g"))
    salt = safe_float(nutriments.get("salt_100g"))

    allergens_raw = product.get("allergens", "")
    allergens = [a.strip() for a in allergens_raw.split(",") if a.strip()] if allergens_raw else []

    return {
        "barcode": barcode,
        "name": product.get("product_name", ""),
        "brand": product.get("brands", ""),
        "nutriscore": product.get("nutriscore_grade", ""),
        "energy_kcal": energy_kcal,
        "fat": fat,
        "saturated_fat": saturated_fat,
        "carbohydrates": carbohydrates,
        "sugars": sugars,
        "protein": protein,
        "salt": salt,
        "ingredients": product.get("ingredients_text", ""),
        "allergens": allergens,
        "raw_json_ref": barcode,
        "updated_at": datetime.utcnow().isoformat(),
    }