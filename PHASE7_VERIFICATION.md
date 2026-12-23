# Phase 7: Integration & End-to-End Verification

## Overview

Phase 7 verifies that all 8 services work together correctly — from user registration to product discovery, enrichment, alert creation, RSS monitoring, and idempotency.

## Prerequisites

Before running Phase 7:

1. **Docker Desktop must be running** (engine accessible via `docker info`)
2. **All containers built and started**: `docker compose up -d`
3. **`.env` file exists** with correct values (copy from `.env.example`)
4. **curl** is available for API testing
5. **jq** (optional) for JSON parsing

## Quick Start

```powershell
# 1. Ensure Docker Desktop is running
# 2. Start all services
docker compose up -d

# 3. Wait for all services to be healthy
docker compose ps

# 4. Run the integration tests
bash test_phase7.sh
```

---

## Phase 7.1: Infrastructure Health Check

### Verify all 8 services are healthy

```powershell
docker compose ps
```

Expected output — all containers `Up (healthy)`:

| Container | Status |
|-----------|--------|
| saringsehat-postgres | Up (healthy) |
| saringsehat-mongo | Up (healthy) |
| saringsehat-rabbitmq | Up (healthy) |
| saringsehat-redis | Up (healthy) |
| saringsehat-gateway | Up (healthy) |
| saringsehat-worker | Up (healthy) |
| saringsehat-scheduler | Up (healthy) |
| saringsehat-frontend | Up (healthy) |

### Verify RabbitMQ exchanges and queues

```powershell
docker compose exec rabbitmq rabbitmqctl list_exchanges
docker compose exec rabbitmq rabbitmqctl list_queues
```

Expected: 5 custom exchanges (`jobs.discover`, `jobs.detail`, `jobs.rss`, `jobs.evaluate`, `jobs.dlq`) and 12 queues.

### Verify Gateway health endpoint

```powershell
curl http://localhost:3000/health
```

Expected: `{"status":"ok","service":"gateway"}` with HTTP 200.

---

## Phase 7.2: Authentication Flow

### Test 1: User Registration

```powershell
curl -X POST http://localhost:3000/auth/register \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"SecurePass123!"}'
```

Expected: HTTP 201, response includes `user_id` and `accessToken`.

### Test 2: User Login

```powershell
curl -c cookies.txt -X POST http://localhost:3000/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user@example.com","password":"SecurePass123!"}'
```

Expected: HTTP 200, response includes `accessToken`, `refreshToken` stored in httpOnly cookie.

### Test 3: Token Refresh

```powershell
curl -b cookies.txt -X POST http://localhost:3000/auth/refresh
```

Expected: HTTP 200, new `accessToken` and rotated `refreshToken` cookie.

### Test 4: Protected Route

```powershell
curl -b cookies.txt -X GET http://localhost:3000/alerts \
  -H "Authorization: Bearer <access_token>"
```

Expected: HTTP 200, empty array `[]`.

### Test 5: Invalid Token Rejection

```powershell
curl -X GET http://localhost:3000/alerts \
  -H "Authorization: Bearer invalid-token"
```

Expected: HTTP 401.

---

## Phase 7.3: Search → Discover → Detail → Evaluate Flow

### Test 6: Trigger Search

```powershell
curl -b cookies.txt -X POST http://localhost:3000/search \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <access_token>" \
  -d '{"query":"oat milk"}'
```

Expected: HTTP 202, `{"message":"Search job queued","query":"oat milk"}`.

### Internal Chain Verification

Wait 15 seconds for the worker to process, then verify:

**PostgreSQL — monitored_products:**
```powershell
docker compose exec -T postgres psql -U saringsehat -d saringsehat -c "SELECT * FROM monitored_products;"
```
Expected: Products from Open Food Facts search results.

**PostgreSQL — product_metrics:**
```powershell
docker compose exec -T postgres psql -U saringsehat -d saringsehat -c "SELECT * FROM product_metrics;"
```
Expected: Normalized nutrition metrics for each product.

**MongoDB — raw_products:**
```powershell
docker compose exec -T mongo mongosh --quiet --eval "db.raw_products.find().limit(3)"
```
Expected: Raw Open Food Facts JSON responses archived.

**RabbitMQ — queues should be empty:**
```powershell
docker compose exec rabbitmq rabbitmqctl list_queues
```
Expected: All job queues show 0 messages (all processed).

---

## Phase 7.4: Watch Rules & Alert Creation

### Test 7: Create Watch Rule

```powershell
curl -b cookies.txt -X POST http://localhost:3000/watch-rules \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <access_token>" \
  -d '{"name":"Low Sugar Snacks","criteria":{"max_sugars":5,"nutriscore":["a","b"]}}'
```

Expected: HTTP 201, rule created with `ruleId`.

### Test 8: Verify Alerts Created

Wait 10 seconds for evaluation, then check:

```powershell
docker compose exec -T postgres psql -U saringsehat -d saringsehat -c "SELECT * FROM alerts;"
```

Expected: Alerts created for products matching the watch rule criteria.

**Alert fields:**
- `id`: UUID
- `user_id`: The user who owns the rule
- `rule_id`: The watch rule that matched
- `barcode`: Product barcode
- `alert_type`: "match"
- `title`: Human-readable alert title
- `message`: Detailed alert message
- `is_read`: false
- `created_at`: Timestamp

---

## Phase 7.5: Idempotency Verification

### Test 9: Duplicate Search (No Duplicate Alerts)

1. Record alert count: `SELECT COUNT(*) FROM alerts;`
2. Run the same search again: `POST /search {"query":"oat milk"}`
3. Wait 10 seconds
4. Record alert count again

Expected: Alert count is unchanged — no duplicate alerts created.

**Why:** The `alerts` table has a unique constraint on `(user_id, rule_id, barcode, alert_type)`, preventing duplicate alerts for the same product/rule combination.

### Test 10: Duplicate Rule Evaluation

Create the same watch rule twice with identical criteria. Expected: Both return HTTP 201, but no duplicate alerts are created for existing products.

---

## Phase 7.6: RSS / Recall Monitoring

### Test 11: Scheduler RSS Publishing

The scheduler publishes `job.rss` every 60 minutes (configurable via `RSS_INTERVAL_MINUTES`).

To manually trigger RSS processing, wait for the scheduler interval or restart the scheduler container.

**Verify RSS items in MongoDB:**
```powershell
docker compose exec -T mongo mongosh --quiet --eval "db.raw_rss_items.find().limit(3)"
```

Expected: Raw RSS items archived with `guid`, `feed_url`, `raw_item`, `fetched_at`.

**Verify conditional GET (304 Not Modified):**
Run RSS fetch twice for the same feed. The second call should return HTTP 304 and not create duplicate items.

**Verify Redis ETag storage:**
```powershell
docker compose exec -T redis redis-cli KEYS "rss:etag:*"
```

Expected: ETag keys stored for each RSS feed.

---

## Phase 7.7: Alert Management

### Test 12: List Unread Alerts

```powershell
curl -b cookies.txt -X GET http://localhost:3000/alerts \
  -H "Authorization: Bearer <access_token>"
```

Expected: HTTP 200, array of alerts with `is_read: false`.

### Test 13: Mark Alert as Read

```powershell
curl -b cookies.txt -X POST http://localhost:3000/alerts/<alert_id>/read \
  -H "Authorization: Bearer <access_token>"
```

Expected: HTTP 200, `{"message":"Marked read"}`.

### Test 14: Verify Alert No Longer Appears

```powershell
curl -b cookies.txt -X GET http://localhost:3000/alerts \
  -H "Authorization: Bearer <access_token>"
```

Expected: The marked alert is no longer in the list (filtered by `is_read = FALSE`).

---

## Phase 7.8: Products & Comparison

### Test 15: List Monitored Products

```powershell
curl -b cookies.txt -X GET http://localhost:3000/products \
  -H "Authorization: Bearer <access_token>"
```

Expected: HTTP 200, array of products the user monitors.

### Test 16: Frontend Comparison Page

Open `http://localhost:80/compare` in a browser. Expected: Nutrition comparison table displays for monitored products.

---

## Phase 7.9: Failure & Recovery Scenarios

### Test 17: Redis Restart Safety

1. Record alert count
2. `docker compose restart redis`
3. Wait 10 seconds
4. Run another search
5. Wait 10 seconds
6. Record alert count again

Expected: System remains stable, no duplicate alerts, new products processed correctly.

### Test 18: DLQ for Failed Messages

1. Stop the worker: `docker compose stop worker`
2. Publish a malformed message to `job.discover` queue
3. Wait for retries to exhaust (30 seconds × 5 retries)
4. Check DLQ: message appears in `job.discover.dlq`
5. Restart worker: `docker compose start worker`

Expected: Malformed message lands in DLQ after retries, worker resumes processing new messages.

---

## Exit Criteria for Phase 7

All of the following must pass before proceeding to Phase 8:

- [ ] All 8 services healthy via `docker compose ps`
- [ ] Registration/login/refresh/logout works end-to-end
- [ ] Search triggers full pipeline: discover → detail → evaluate → alert
- [ ] Watch rules create alerts for matching products
- [ ] No duplicate alerts on repeated searches (idempotent)
- [ ] RSS feeds are fetched, parsed, and matched against products
- [ ] Alerts can be listed and marked as read
- [ ] Redis restart doesn't break the system
- [ ] DLQ captures failed messages

---

## Troubleshooting

| Issue | Likely Cause | Fix |
|-------|-------------|-----|
| Container not healthy | Service failed to start | Check `docker compose logs <service>` |
| Exchange/queues missing | RabbitMQ definitions not loaded | `docker compose down -v && docker compose up -d` |
| Search returns 202 but no products | Worker not processing | Check `docker compose logs worker` |
| No alerts created | Rule evaluation failed | Check `docker compose logs worker` |
| Duplicate alerts | Unique constraint missing | Verify `001_init.sql` has `UNIQUE (user_id, rule_id, barcode, alert_type)` |
| Redis flush breaks system | Dedup keys lost | System should rebuild from DB — verify |
| Protected route returns 401 | Token expired or missing | Re-login and use new access token |

---

## Next: Phase 8 (Production Hardening)

After Phase 7 passes, proceed to:

1. Pin all image versions to major (never `latest`)
2. Add resource limits (CPU/memory) in docker-compose
3. Configure log rotation
4. Move secrets to Docker secrets
5. Nginx rate limiting + CORS on gateway
6. Migration runner for Postgres schema evolution
7. Monitoring setup (RabbitMQ UI, Redis INFO, PG slow queries)
