import express from 'express';
import { createServer } from 'http';

const app = express();
const PORT = process.env.GATEWAY_PORT || 3000;

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'gateway' });
});

const server = createServer(app);

server.listen(PORT, () => {
  console.log(`Gateway listening on port ${PORT}`);
});