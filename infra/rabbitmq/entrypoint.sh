#!/bin/sh
set -e

# Generate definitions.json from template with env vars
envsubst < /etc/rabbitmq/definitions.json.template > /etc/rabbitmq/definitions.json

# Start RabbitMQ in background
rabbitmq-server &

# Wait for RabbitMQ to be ready
for i in $(seq 1 30); do
    if rabbitmq-diagnostics check_running 2>/dev/null; then
        break
    fi
    sleep 1
done

# Load definitions (exchanges, queues, bindings, users, permissions)
rabbitmqctl import_definitions /etc/rabbitmq/definitions.json

# Keep container running
wait