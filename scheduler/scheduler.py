import asyncio
import signal
import sys

import pika
import redis

from config import settings

RABBITMQ_URL = settings.RABBITMQ_URL
REDIS_URL = settings.REDIS_URL
RSS_INTERVAL_MINUTES = settings.RSS_INTERVAL_MINUTES
RSS_FEEDS = settings.RSS_FEEDS.split(",") if settings.RSS_FEEDS else []

async def publish_job_rss(channel, feed_url):
    channel.basic_publish(
        exchange="jobs.rss",
        routing_key="job.rss",
        body=feed_url.encode(),
        properties=pika.BasicProperties(delivery_mode=2),
    )
    print(f"Published job.rss for feed: {feed_url}")

async def main():
    print("Starting saringsehat scheduler...")

    connection = pika.BlockingConnection(pika.URLParameters(RABBITMQ_URL))
    channel = connection.channel()
    channel.exchange_declare(exchange="jobs.rss", exchange_type="topic", durable=True)

    print(f"Scheduler running. Publishing job.rss every {RSS_INTERVAL_MINUTES} minutes.")

    stop = asyncio.Event()
    loop = asyncio.get_running_loop()

    async def publish_loop():
        while not stop.is_set():
            for feed_url in RSS_FEEDS:
                await publish_job_rss(channel, feed_url)
            await asyncio.sleep(RSS_INTERVAL_MINUTES * 60)

    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, stop.set)

    try:
        await publish_loop()
    finally:
        try:
            connection.close()
        except Exception:
            pass
        print("Scheduler shut down.")

if __name__ == "__main__":
    asyncio.run(main())