import { test } from "node:test";
import assert from "node:assert/strict";
import { safeDestination } from "../src/lib/redirect-path.ts";

test("session redirects preserve checkout and customer query strings", () => {
  assert.equal(safeDestination("/checkout"), "/checkout");
  assert.equal(safeDestination("/account/orders?id=12#items"), "/account/orders?id=12#items");
});

test("session redirects reject external URLs, canonicalized network paths and guest-only loops", () => {
  for (const path of ["https://outside.example", "//outside.example", "/\\outside.example", "/%2e%2e//outside.example", "/login?next=/checkout", "/account/auth", "/register"]) {
    assert.equal(safeDestination(path), "/account/dashboard");
  }
});
