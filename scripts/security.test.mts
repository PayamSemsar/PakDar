import test from "node:test";
import assert from "node:assert/strict";
import { isSafePayload, hasOnlyAllowedFields } from "../lib/server/validate.ts";
import { checkRateLimit, resetRateLimit, clearAllRateLimits } from "../lib/server/rate-limit.ts";
import { FIELD_RULES } from "../lib/server/field-rules.ts";

test("safe payload accepts normal record", () => {
  const item = {
    id: "p_1",
    firstName: "علی",
    services: [{ serviceId: "s_1", qty: 2, price: 1000 }],
  };
  assert.equal(isSafePayload(item), true);
});

test("safe payload rejects prototype pollution keys", () => {
  const polluted = JSON.parse('{"id":"p_1","__proto__":{"admin":true}}') as Record<string, unknown>;
  assert.equal(isSafePayload(polluted), false);
});

test("safe payload rejects long strings and deep nesting", () => {
  assert.equal(isSafePayload({ note: "x".repeat(5000) }), false);
  let deep: Record<string, unknown> = { v: 1 };
  for (let i = 0; i < 10; i += 1) deep = { child: deep };
  assert.equal(isSafePayload(deep), false);
});

test("field rules reject unknown fields", () => {
  assert.equal(hasOnlyAllowedFields({ firstName: "الف" }, FIELD_RULES.patients), true);
  assert.equal(hasOnlyAllowedFields({ role: "admin" }, FIELD_RULES.patients), false);
  assert.equal(hasOnlyAllowedFields({ paid: 1000 }, FIELD_RULES.invoices), true);
});

test("rate limit blocks after the limit and resets", () => {
  clearAllRateLimits();
  const key = "test:user";
  assert.equal(checkRateLimit(key, 2, 60_000).ok, true);
  assert.equal(checkRateLimit(key, 2, 60_000).ok, true);
  const blocked = checkRateLimit(key, 2, 60_000);
  assert.equal(blocked.ok, false);
  assert.ok(blocked.retryAfter > 0);
  resetRateLimit(key);
  assert.equal(checkRateLimit(key, 2, 60_000).ok, true);
  clearAllRateLimits();
});
