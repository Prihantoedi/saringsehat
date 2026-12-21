FROM python:3.14-slim

WORKDIR /app

RUN apt-get update && apt-get install -y \
    && rm -rf /var/lib/apt/lists/*

COPY scheduler.py config.py ./
RUN pip install --no-cache-dir pika redis

EXPOSE 8001

CMD ["python", "scheduler.py"]