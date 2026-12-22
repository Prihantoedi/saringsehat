"""Match a product against a user's watch rule criteria."""


def matches_rule(product_metrics: dict, rule_criteria: dict) -> bool:
    """Return True if product matches the watch rule."""
    if not rule_criteria:
        return True

    if "max_sugars" in rule_criteria and product_metrics.get("sugars") is not None:
        if product_metrics["sugars"] > rule_criteria["max_sugars"]:
            return False
    if "min_protein" in rule_criteria and product_metrics.get("protein") is not None:
        if product_metrics["protein"] < rule_criteria["min_protein"]:
            return False
    if "max_fat" in rule_criteria and product_metrics.get("fat") is not None:
        if product_metrics["fat"] > rule_criteria["max_fat"]:
            return False
    if "max_salt" in rule_criteria and product_metrics.get("salt") is not None:
        if product_metrics["salt"] > rule_criteria["max_salt"]:
            return False
    if "max_energy_kcal" in rule_criteria and product_metrics.get("energy_kcal") is not None:
        if product_metrics["energy_kcal"] > rule_criteria["max_energy_kcal"]:
            return False

    if "nutriscore" in rule_criteria:
        allowed = rule_criteria["nutriscore"]
        if isinstance(allowed, str):
            allowed = [allowed]
        if product_metrics.get("nutriscore") not in allowed:
            return False

    if "exclude_ingredients" in rule_criteria:
        product_ingredients = (product_metrics.get("ingredients") or "").lower()
        for ing in rule_criteria["exclude_ingredients"]:
            if ing.lower() in product_ingredients:
                return False

    if "exclude_allergens" in rule_criteria:
        product_allergens = [a.lower() for a in (product_metrics.get("allergens") or [])]
        for allergen in rule_criteria["exclude_allergens"]:
            if allergen.lower() in product_allergens:
                return False

    return True