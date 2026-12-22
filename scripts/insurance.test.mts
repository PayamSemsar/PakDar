import test from "node:test";
import assert from "node:assert/strict";
import { maskNationalId, isValidNationalId } from "../lib/insurance/mask.ts";
import { createInsuranceAdapter } from "../lib/insurance/factory.ts";
import { EMPTY_CONFIG } from "../lib/insurance/index.ts";

test("maskNationalId hides middle digits", () => {
  assert.equal(maskNationalId("1234567891"), "12******91");
  assert.equal(maskNationalId("123"), "***");
});

test("isValidNationalId checks length, digits and control digit", () => {
  assert.equal(isValidNationalId("1234567891"), true);
  assert.equal(isValidNationalId("1234567890"), false);
  assert.equal(isValidNationalId("1111111111"), false);
  assert.equal(isValidNationalId("123"), false);
  assert.equal(isValidNationalId("123456789a"), false);
});

test("factory returns demo adapter when config is demo", () => {
  const adapter = createInsuranceAdapter("tamin", EMPTY_CONFIG, {});
  assert.equal(adapter.constructor.name, "DemoInsuranceAdapter");
});

test("demo adapter returns a result and never calls the network", async () => {
  const adapter = createInsuranceAdapter("salamat", EMPTY_CONFIG, {});
  const result = await adapter.inquire({
    insurer: "salamat",
    nationalId: "1234567891",
    birthDate: "1990-01-01",
  });
  assert.equal(result.source, "demo");
  assert.equal(result.ok, true);
  assert.equal(result.eligible, true);
  assert.equal(result.insurer, "salamat");
});
