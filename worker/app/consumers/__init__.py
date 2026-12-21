"""Consumer registration module."""

async def register_consumers():
    """Register all message queue consumers."""
    print("Registering consumers: job.discover, job.detail, job.rss, job.evaluate")
    # Consumers will be implemented in Phase 3