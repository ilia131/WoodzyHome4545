import { test } from "node:test";
import assert from "node:assert/strict";
import { savedGuestLines } from "../src/features/cart/storage.ts";

test("guest cart restores old lines and keeps trusted-format estimates without duplicate IDs", () => {
  const old = { id: 1, title: "صندلی", slug: "chair", quantity: 2 };
  const updated = { ...old, quantity: 3, unitPriceToman: 150 };
  assert.deepEqual(savedGuestLines([
    old, { ...old, id: 2 }, null, { ...old, id: 3, quantity: 100 },
    { ...old, id: 4, unitPriceToman: -10 }, updated,
  ]), [updated, { ...old, id: 2 }]);
  assert.deepEqual(savedGuestLines({ id: 1 }), []);
});
