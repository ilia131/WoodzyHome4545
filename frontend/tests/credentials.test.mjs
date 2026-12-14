import { test } from "node:test";
import assert from "node:assert/strict";
import { holdCredentials, takeCredentials } from "../src/infrastructure/api/credentials.ts";

test("credential handoff uses opaque keys and consumes each payload once", () => {
  const payload = { phone: "fixture-phone", password: "fixture-password" };
  const key = holdCredentials(payload);
  assert.doesNotMatch(key, /fixture/);
  assert.deepEqual(takeCredentials(key), payload);
  assert.equal(takeCredentials(key), undefined);
});
