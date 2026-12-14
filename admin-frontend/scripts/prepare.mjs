import { cp, mkdir } from "node:fs/promises";

const source = new URL("../../frontend/src/", import.meta.url);
const target = new URL("../src/shared/", import.meta.url);
await mkdir(new URL("app/", target), { recursive: true });
for (const path of ["components", "state", "lib", "infrastructure", "shared", "features/auth", "features/cart", "features/dashboard", "features/search", "features/products", "features/categories", "features/favorites", "features/customer.tsx", "features/operations.ts", "features/form-validation.ts", "features/payment-submit.tsx", "features/payment-countdown.tsx", "features/group-payment.tsx", "content",
  "app/actions.ts", "app/session-actions.ts", "app/cart-actions.ts", "app/store-actions.ts",
  "app/account-actions.ts", "app/globals.css"]) {
  await cp(new URL(path, source), new URL(path, target), { recursive: true });
}
