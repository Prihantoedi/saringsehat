"""Worker entrypoint — starts all RabbitMQ consumers."""

import signal
import time

from app.consumers import register_consumers


def main():
    print("Starting saringsehat worker...")
    register_consumers()

    stop = False

    def handle_signal(signum, frame):
        nonlocal stop
        stop = True
        print("Worker shutting down...")

    signal.signal(signal.SIGINT, handle_signal)
    signal.signal(signal.SIGTERM, handle_signal)

    try:
        while not stop:
            time.sleep(3600)
    except KeyboardInterrupt:
        pass
    print("Worker stopped.")


if __name__ == "__main__":
    main()