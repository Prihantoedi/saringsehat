import os

class Settings:
    DATABASE_URL = os.getenv("DATABASE_URL", "")
    MONGO_URI = os.getenv("MONGO_URI", "")
    RABBITMQ_URL = os.getenv("RABBITMQ_URL", "")
    REDIS_URL = os.getenv("REDIS_URL", "")
    OPENFOODFACTS_USER_AGENT = os.getenv("OPENFOODFACTS_USER_AGENT", "saringsehat/1.0")
    OPENFOODFACTS_BASE_URL = os.getenv("OPENFOODFACTS_BASE_URL", "https://world.openfoodfacts.org")
    OPENFOODFACTS_REQUEST_TIMEOUT_SECONDS = int(os.getenv("OPENFOODFACTS_REQUEST_TIMEOUT_SECONDS", "30"))
    RSS_REQUEST_TIMEOUT_SECONDS = int(os.getenv("RSS_REQUEST_TIMEOUT_SECONDS", "30"))

settings = Settings()