import asyncio
import signal
import sys

from app.config import settings
from app.consumers import register_consumers

async def main():
    print("Starting saringsehat worker...")
    await register_consumers()
    print("Worker running. Press Ctrl+C to stop.")

    loop = asyncio.get_running_loop()
    stop = asyncio.Event()

    for sig in (signal.SIGINT, signal.SIGTERM):
        loop.add_signal_handler(sig, stop.set)

    await stop.wait()
    print("Worker shutting down...")

if __name__ == "__main__":
    asyncio.run(main())