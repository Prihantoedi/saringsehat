"""Job publisher: publishes messages to RabbitMQ queues."""

import { connect } from "amqplib";

export class JobPublisher {
  constructor() {
    this.connection = null;
    this.channel = null;
    this.initialized = false;
  }

  async init() {
    this.connection = await connect(process.env.RABBITMQ_URL);
    this.channel = await this.connection.createChannel();
    await this.channel.assertExchange("jobs.discover", "topic", { durable: true });
    await this.channel.assertExchange("jobs.detail", "topic", { durable: true });
    await this.channel.assertExchange("jobs.rss", "topic", { durable: true });
    await this.channel.assertExchange("jobs.evaluate", "topic", { durable: true });
    await this.channel.assertExchange("jobs.dlq", "fanout", { durable: true });
    this.initialized = true;
  }

  async publishDiscover(query, userId) {
    if (!this.initialized) await this.init();
    await this.channel.publish(
      "jobs.discover",
      "job.discover",
      Buffer.from(JSON.stringify({ query, userId })),
      { persistent: true },
    );
  }

  async publishEvaluate(barcode, userId = null) {
    if (!this.initialized) await this.init();
    await this.channel.publish(
      "jobs.evaluate",
      "job.evaluate",
      Buffer.from(JSON.stringify({ barcode, userId })),
      { persistent: true },
    );
  }

  async publishRss(feedUrl) {
    if (!this.initialized) await this.init();
    await this.channel.publish(
      "jobs.rss",
      "job.rss",
      Buffer.from(feedUrl),
      { persistent: true },
    );
  }

  async close() {
    if (this.connection) await this.connection.close();
  }
}

export function createPublisher() {
  return new JobPublisher();
}