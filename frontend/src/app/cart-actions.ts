"use server";

import { revalidatePath } from "next/cache";
import { authorized, BackendError } from "@/lib/private-api";

export async function saveCartLine(id: number, quantity: number, key: string) {
  if (!validId(id) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99 ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(key)) return 400;
  return change("cart/items/add/", "POST", { product_id: id, quantity, key });
}

export async function changeCartLine(id: number, quantity?: number) {
  if (!validId(id) || (quantity !== undefined && (!Number.isInteger(quantity) || quantity < 1 || quantity > 2147483647))) return 400;
  return change("cart/items/" + id + "/", quantity === undefined ? "DELETE" : "PATCH",
    quantity === undefined ? undefined : { quantity });
}

function validId(id: number) {
  return Number.isSafeInteger(id) && id > 0;
}

async function change(path: string, method: string, body?: Record<string, unknown>) {
  try {
    await authorized(path, method, body);
    revalidatePath("/checkout/cart");
    revalidatePath("/checkout/details");
    return 200;
  } catch (error) {
    return error instanceof BackendError ? error.status : 503;
  }
}
