import os

class Settings:
    RABBITMQ_URL = os.getenv("RABBITMQ_URL", "amqp://guest:guest@localhost:5672")
    REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")
    RSS_INTERVAL_MINUTES = int(os.getenv("RSS_INTERVAL_MINUTES", "60"))
    RSS_FEEDS = os.getenv("RSS_FEEDS", "")
    RSS_REQUEST_TIMEOUT_SECONDS = int(os.getenv("RSS_REQUEST_TIMEOUT_SECONDS", "30"))

settings = Settings()