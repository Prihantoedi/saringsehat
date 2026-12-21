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

def main():
    print("Starting saringsehat scheduler...")

    connection = pika.BlockingConnection(pika.URLParameters(RABBITMQ_URL))
    channel = connection.channel()
    channel.exchange_declare(exchange="jobs.rss", exchange_type="topic", durable=True)

    print(f"Scheduler running. Publishing job.rss every {RSS_INTERVAL_MINUTES} minutes.")

    loop = asyncio.get_event_loop()
    stop = asyncio.Event()

    async def publish_loop():
        while not stop.is_set():
            for feed_url in RSS_FEEDS:
                await publish_job_rss(channel, feed_url)
            await asyncio.sleep(RSS_INTERVAL_MINUTES * 60)

    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, stop.set)

    try:
        loop.run_until_complete(publish_loop())
    finally:
        connection.close()
        print("Scheduler shut down.")

if __name__ == "__main__":
    main()