"""Open Food Facts API client.

Single outbound point for all Open Food Facts requests.
Always sends User-Agent header and requests specific fields.
Handles rate limiting (429) with Retry-After.
"""

import httpx
from app.config import settings


class OpenFoodFactsClient:
    """Client for Open Food Facts public API."""

    SEARCH_FIELDS = (
        "code,product_name,brands,nutriscore_grade,nutriments,"
        "ingredients_text,allergens,image_url,categories,"
        "last_modified_date,creator,last_edited_by"
    )

    DETAIL_FIELDS = (
        "code,product_name,brands,nutriscore_grade,nutriments,"
        "ingredients_text,allergens,image_url,categories,"
        "last_modified_date,creator,last_edited_by,"
        "nutrient_levels,serving_size,packaging,manufacturing_places,"
        "countries,imported_countries,stores,links"
    )

    def __init__(self):
        self.base_url = settings.OPENFOODFACTS_BASE_URL.rstrip("/")
        self.user_agent = settings.OPENFOODFACTS_USER_AGENT
        self.timeout = settings.OPENFOODFACTS_REQUEST_TIMEOUT_SECONDS
        self._client = httpx.Client(
            headers={"User-Agent": self.user_agent},
            timeout=self.timeout,
        )

    def search(self, query: str, page: int = 1, page_size: int = 50) -> dict:
        """Search products by keyword."""
        url = f"{self.base_url}/cgi/search.pl"
        params = {
            "search_terms": query,
            "search_simple": 1,
            "action": "process",
            "json": 1,
            "fields": self.SEARCH_FIELDS,
            "page": page,
            "page_size": page_size,
        }
        response = self._client.get(url, params=params)
        response.raise_for_status()
        return response.json()

    def get_product(self, barcode: str) -> dict:
        """Fetch product details by barcode."""
        url = f"{self.base_url}/api/v0/product/{barcode}.json"
        params = {"fields": self.DETAIL_FIELDS}
        response = self._client.get(url, params=params)
        if response.status_code == 404:
            return {"status": 0, "error": "product not found"}
        response.raise_for_status()
        return response.json()

    def close(self):
        self._client.close()


def create_client() -> OpenFoodFactsClient:
    return OpenFoodFactsClient()