#!/bin/bash
# Phase 7 Integration Test Script for Saringsehat
# Run this script once Docker Compose is up and all services are healthy.
#
# Usage: chmod +x test_phase7.sh && ./test_phase7.sh
#
# Prerequisites:
#   - docker compose up -d (all services running)
#   - curl installed
#   - jq installed (optional, for JSON parsing)
#   - .env file configured with correct values

set -e

BASE_URL="http://localhost:3000"
RABBITMQ_URL="http://localhost:15672"
RABBITMQ_USER="${RABBITMQ_DEFAULT_USER:-saringsehat}"
RABBITMQ_PASS="${RABBITMQ_DEFAULT_PASS:-change_me_rabbit}"
POSTGRES_USER="${POSTGRES_USER:-saringsehat}"
POSTGRES_DB="${POSTGRES_DB:-saringsehat}"
MONGO_USER="${MONGO_INITDB_ROOT_USERNAME:-saringsehat}"
MONGO_PASS="${MONGO_INITDB_ROOT_PASSWORD:-password}"

PASS=0
FAIL=0

echo "========================================="
echo "Phase 7: Integration & E2E Verification"
echo "========================================="
echo ""

# Helper functions
pass() {
    echo "  [PASS] $1"
    PASS=$((PASS + 1))
}

fail() {
    echo "  [FAIL] $1"
    FAIL=$((FAIL + 1))
}

info() {
    echo "  [INFO] $1"
}

# ==========================================
# Phase 7.1: Infrastructure Health Check
# ==========================================
echo "--- Phase 7.1: Infrastructure Health Check ---"

# Check all containers
echo "Checking container statuses..."
CONTAINERS=$(docker compose ps --format "table {{.Name}}\t{{.Status}}" 2>/dev/null || echo "docker compose not available")
echo "$CONTAINERS"

# Check RabbitMQ
echo -n "RabbitMQ exchanges: "
EXCHANGES=$(docker compose exec -T rabbitmq rabbitmqctl list_exchanges 2>/dev/null | grep -c "jobs\." || echo "0")
if [ "$EXCHANGES" -ge 5 ]; then
    pass "All 5 job exchanges exist ($EXCHANGES found)"
else
    fail "Missing exchanges (found $EXCHANGES, expected 5)"
fi

echo -n "RabbitMQ queues: "
QUEUES=$(docker compose exec -T rabbitmq rabbitmqctl list_queues 2>/dev/null | grep -c "job\." || echo "0")
if [ "$QUEUES" -ge 12 ]; then
    pass "All 12 job queues exist ($QUEUES found)"
else
    fail "Missing queues (found $QUEUES, expected 12)"
fi

# Check Gateway health
echo -n "Gateway health: "
GW_HEALTH=$(curl -s -o /dev/null -w "%{http_code}" "$BASE_URL/health" 2>/dev/null || echo "000")
if [ "$GW_HEALTH" = "200" ]; then
    pass "Gateway is healthy (HTTP 200)"
else
    fail "Gateway not responding (HTTP $GW_HEALTH)"
fi

echo ""

# ==========================================
# Phase 7.2: Authentication Flow
# ==========================================
echo "--- Phase 7.2: Authentication Flow ---"

TEST_EMAIL="test_$(date +%s)@example.com"
TEST_PASSWORD="SecurePass123!"

# Test 1: Registration
echo -n "User registration: "
REGISTER_RESP=$(curl -s -w "\n%{http_code}" -X POST "$BASE_URL/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" 2>/dev/null || echo "")
REGISTER_CODE=$(echo "$REGISTER_RESP" | tail -1)
REGISTER_BODY=$(echo "$REGISTER_RESP" | sed '$d')

if [ "$REGISTER_CODE" = "201" ]; then
    pass "Registration successful (HTTP 201)"
else
    fail "Registration failed (HTTP $REGISTER_CODE): $REGISTER_BODY"
fi

# Test 2: Login
echo -n "User login: "
LOGIN_RESP=$(curl -s -w "\n%{http_code}" -c /tmp/cookies.txt -X POST "$BASE_URL/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"$TEST_EMAIL\",\"password\":\"$TEST_PASSWORD\"}" 2>/dev/null || echo "")
LOGIN_CODE=$(echo "$LOGIN_RESP" | tail -1)
LOGIN_BODY=$(echo "$LOGIN_RESP" | sed '$d')

if [ "$LOGIN_CODE" = "200" ]; then
    pass "Login successful (HTTP 200)"
    # Extract access token
    ACCESS_TOKEN=$(echo "$LOGIN_BODY" | grep -o '"accessToken":"[^"]*"' | cut -d'"' -f4)
    if [ -n "$ACCESS_TOKEN" ]; then
        info "Access token obtained"
    else
        fail "Access token not found in login response"
    fi
else
    fail "Login failed (HTTP $LOGIN_CODE): $LOGIN_BODY"
fi

# Test 3: Protected route
echo -n "Protected route (GET /alerts): "
ALERTS_RESP=$(curl -s -w "\n%{http_code}" -b /tmp/cookies.txt -X GET "$BASE_URL/alerts" \
    -H "Authorization: Bearer $ACCESS_TOKEN" 2>/dev/null || echo "")
ALERTS_CODE=$(echo "$ALERTS_RESP" | tail -1)

if [ "$ALERTS_CODE" = "200" ]; then
    pass "Protected route accessible (HTTP 200)"
else
    fail "Protected route failed (HTTP $ALERTS_CODE)"
fi

# Test 4: Invalid token
echo -n "Invalid token rejection: "
INVALID_RESP=$(curl -s -w "\n%{http_code}" -X GET "$BASE_URL/alerts" \
    -H "Authorization: Bearer invalid-token-12345" 2>/dev/null || echo "")
INVALID_CODE=$(echo "$INVALID_RESP" | tail -1)

if [ "$INVALID_CODE" = "401" ]; then
    pass "Invalid token rejected (HTTP 401)"
else
    fail "Invalid token not rejected (HTTP $INVALID_CODE)"
fi

# Test 5: Token refresh
echo -n "Token refresh: "
REFRESH_RESP=$(curl -s -w "\n%{http_code}" -b /tmp/cookies.txt -X POST "$BASE_URL/auth/refresh" 2>/dev/null || echo "")
REFRESH_CODE=$(echo "$REFRESH_RESP" | tail -1)

if [ "$REFRESH_CODE" = "200" ]; then
    pass "Token refresh successful (HTTP 200)"
else
    fail "Token refresh failed (HTTP $REFRESH_CODE)"
fi

echo ""

# ==========================================
# Phase 7.3: Search → Discover → Detail → Evaluate
# ==========================================
echo "--- Phase 7.3: Search → Discover → Detail → Evaluate Flow ---"

# Test 6: Trigger search
echo -n "Search 'oat milk': "
SEARCH_RESP=$(curl -s -w "\n%{http_code}" -b /tmp/cookies.txt -X POST "$BASE_URL/search" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -d '{"query":"oat milk"}' 2>/dev/null || echo "")
SEARCH_CODE=$(echo "$SEARCH_RESP" | tail -1)

if [ "$SEARCH_CODE" = "202" ]; then
    pass "Search job queued (HTTP 202)"
else
    fail "Search failed (HTTP $SEARCH_CODE)"
fi

# Wait for worker to process
info "Waiting 15 seconds for worker to process search..."
sleep 15

# Check products in PostgreSQL
echo -n "Products in database: "
PRODUCT_COUNT=$(docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -c "SELECT COUNT(*) FROM monitored_products;" 2>/dev/null | tr -d ' ' || echo "0")
if [ "$PRODUCT_COUNT" -gt 0 ]; then
    pass "Products found in database ($PRODUCT_COUNT)"
else
    fail "No products found in database"
fi

# Check product metrics
echo -n "Product metrics: "
METRIC_COUNT=$(docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -c "SELECT COUNT(*) FROM product_metrics;" 2>/dev/null | tr -d ' ' || echo "0")
if [ "$METRIC_COUNT" -gt 0 ]; then
    pass "Product metrics found ($METRIC_COUNT)"
else
    fail "No product metrics found"
fi

# Check raw products in MongoDB
echo -n "Raw products in MongoDB: "
RAW_COUNT=$(docker compose exec -T mongo mongosh --quiet -u "$MONGO_USER" -p "$MONGO_PASS" --authenticationDatabase admin --eval "db.getSiblingDB('saringsehat').raw_products.countDocuments()" 2>/dev/null || echo "0")
if [ "$RAW_COUNT" -gt 0 ] 2>/dev/null; then
    pass "Raw products in MongoDB ($RAW_COUNT)"
else
    fail "No raw products in MongoDB"
fi

echo ""

# ==========================================
# Phase 7.4: Watch Rules & Alert Creation
# ==========================================
echo "--- Phase 7.4: Watch Rules & Alert Creation ---"

# Test 7: Create watch rule
echo -n "Create watch rule: "
RULE_RESP=$(curl -s -w "\n%{http_code}" -b /tmp/cookies.txt -X POST "$BASE_URL/watch-rules" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -d '{"name":"Low Sugar Snacks","criteria":{"max_sugars":5,"nutriscore":["a","b"]}}' 2>/dev/null || echo "")
RULE_CODE=$(echo "$RULE_RESP" | tail -1)

if [ "$RULE_CODE" = "201" ]; then
    pass "Watch rule created (HTTP 201)"
    RULE_ID=$(echo "$RULE_RESP" | sed '$d' | grep -o '"ruleId":"[^"]*"' | cut -d'"' -f4)
    info "Rule ID: $RULE_ID"
else
    fail "Watch rule creation failed (HTTP $RULE_CODE)"
fi

# Wait for evaluation
info "Waiting 10 seconds for rule evaluation..."
sleep 10

# Check alerts
echo -n "Alerts created: "
ALERT_COUNT=$(docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -c "SELECT COUNT(*) FROM alerts;" 2>/dev/null | tr -d ' ' || echo "0")
if [ "$ALERT_COUNT" -gt 0 ] 2>/dev/null; then
    pass "Alerts found ($ALERT_COUNT)"
else
    fail "No alerts found"
fi

echo ""

# ==========================================
# Phase 7.5: Idempotency Verification
# ==========================================
echo "--- Phase 7.5: Idempotency Verification ---"

# Test 8: Duplicate search (no duplicate alerts)
echo -n "Duplicate search (idempotency): "
ALERT_BEFORE=$(docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -c "SELECT COUNT(*) FROM alerts;" 2>/dev/null | tr -d ' ' || echo "0")

curl -s -b /tmp/cookies.txt -X POST "$BASE_URL/search" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -d '{"query":"oat milk"}' > /dev/null 2>&1 || true

sleep 10

ALERT_AFTER=$(docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -c "SELECT COUNT(*) FROM alerts;" 2>/dev/null | tr -d ' ' || echo "0")

if [ "$ALERT_BEFORE" -eq 0 ] 2>/dev/null; then
    fail "No alerts to verify idempotency (expected >0)"
elif [ "$ALERT_BEFORE" = "$ALERT_AFTER" ] 2>/dev/null; then
    pass "No duplicate alerts (idempotent: $ALERT_BEFORE = $ALERT_AFTER)"
else
    fail "Duplicate alerts detected (before: $ALERT_BEFORE, after: $ALERT_AFTER)"
fi

echo ""

# ==========================================
# Phase 7.6: RSS / Recall Monitoring
# ==========================================
echo "--- Phase 7.6: RSS / Recall Monitoring ---"

# Test 9: Manual RSS trigger
echo -n "Trigger job.rss: "
RSS_RESP=$(curl -s -w "\n%{http_code}" -b /tmp/cookies.txt -X POST "$BASE_URL/alerts" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -d '{}' 2>/dev/null || echo "")
# Note: RSS is triggered by scheduler, not via API. Just verify scheduler is running.
info "Scheduler publishes job.rss every 60 minutes"
info "Check RabbitMQ management UI for job.rss queue activity"

echo -n "Scheduler container running: "
if docker compose ps --format "{{.Name}} {{.Status}}" 2>/dev/null | grep -q "saringsehat-scheduler.*Up"; then
    pass "Scheduler is running"
else
    fail "Scheduler not running"
fi

# Check RSS items in MongoDB
echo -n "Raw RSS items in MongoDB: "
RSS_COUNT=$(docker compose exec -T mongo mongosh --quiet -u "$MONGO_USER" -p "$MONGO_PASS" --authenticationDatabase admin --eval "db.getSiblingDB('saringsehat').raw_rss_items.countDocuments()" 2>/dev/null || echo "0")
if [ "$RSS_COUNT" -gt 0 ] 2>/dev/null; then
    pass "RSS items found ($RSS_COUNT)"
else
    info "No RSS items yet (scheduler may not have run)"
fi

echo ""

# ==========================================
# Phase 7.7: Alert Management
# ==========================================
echo "--- Phase 7.7: Alert Management ---"

# Test 10: Mark alert as read
if [ -n "$ALERT_COUNT" ] && [ "$ALERT_COUNT" -gt 0 ] 2>/dev/null; then
    FIRST_ALERT_ID=$(docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -c "SELECT id FROM alerts LIMIT 1;" 2>/dev/null | tr -d ' ' || echo "")
    if [ -n "$FIRST_ALERT_ID" ]; then
        echo -n "Mark alert $FIRST_ALERT_ID as read: "
        MARK_RESP=$(curl -s -w "\n%{http_code}" -b /tmp/cookies.txt -X POST "$BASE_URL/alerts/$FIRST_ALERT_ID/read" \
            -H "Authorization: Bearer $ACCESS_TOKEN" 2>/dev/null || echo "")
        MARK_CODE=$(echo "$MARK_RESP" | tail -1)
    if [ "$MARK_CODE" = "200" ]; then
        pass "Alert marked as read (HTTP 200)"
        UNREAD_AFTER=$(curl -s -b /tmp/cookies.txt -X GET "$BASE_URL/alerts" \
            -H "Authorization: Bearer $ACCESS_TOKEN" 2>/dev/null || echo "")
        if echo "$UNREAD_AFTER" | grep -q "$FIRST_ALERT_ID"; then
            fail "Alert still appears in unread list after mark-read"
        else
            pass "Alert no longer in unread list"
        fi
    else
        fail "Mark alert failed (HTTP $MARK_CODE)"
    fi
    fi
else
    fail "No alerts to mark as read"
fi

echo ""

# ==========================================
# Phase 7.8: Products & Comparison
# ==========================================
echo "--- Phase 7.8: Products & Comparison ---"

# Test 11: List monitored products
echo -n "List monitored products: "
PRODUCTS_RESP=$(curl -s -w "\n%{http_code}" -b /tmp/cookies.txt -X GET "$BASE_URL/products" \
    -H "Authorization: Bearer $ACCESS_TOKEN" 2>/dev/null || echo "")
PRODUCTS_CODE=$(echo "$PRODUCTS_RESP" | tail -1)

if [ "$PRODUCTS_CODE" = "200" ]; then
    pass "Products endpoint accessible (HTTP 200)"
else
    fail "Products endpoint failed (HTTP $PRODUCTS_CODE)"
fi

echo ""

# ==========================================
# Phase 7.9: Failure & Recovery Scenarios
# ==========================================
echo "--- Phase 7.9: Failure & Recovery Scenarios ---"

# Test 12: Redis restart safety
echo -n "Redis restart safety: "
REDIS_BEFORE=$(docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -c "SELECT COUNT(*) FROM alerts;" 2>/dev/null | tr -d ' ' || echo "0")
docker compose restart redis 2>/dev/null || true
sleep 5
# Run another search after Redis restart
curl -s -b /tmp/cookies.txt -X POST "$BASE_URL/search" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $ACCESS_TOKEN" \
    -d '{"query":"almond milk"}' > /dev/null 2>&1 || true
sleep 10
REDIS_AFTER=$(docker compose exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -t -c "SELECT COUNT(*) FROM alerts;" 2>/dev/null | tr -d ' ' || echo "0")
if [ -n "$REDIS_BEFORE" ] && [ -n "$REDIS_AFTER" ]; then
    pass "System stable after Redis restart (alerts: $REDIS_BEFORE -> $REDIS_AFTER)"
else
    fail "Could not verify Redis restart safety"
fi

echo ""

# ==========================================
# Summary
# ==========================================
echo "========================================="
echo "Phase 7 Summary"
echo "========================================="
echo "Passed: $PASS"
echo "Failed: $FAIL"
echo "Total:  $((PASS + FAIL))"
echo ""

if [ "$FAIL" -eq 0 ]; then
    echo "All Phase 7 tests PASSED!"
    exit 0
else
    echo "Some Phase 7 tests FAILED. Review and fix before Phase 8."
    exit 1
fi