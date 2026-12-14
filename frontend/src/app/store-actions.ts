"use server";

import { redirect } from "next/navigation";
import { api, demo } from "@/lib/catalog";
import { cookies } from "next/headers";
import { authorized, BackendError } from "@/lib/private-api";
import { sessionCookie } from "@/lib/session";

const flows = {
  recovery: ["auth/password/recovery/", ["phone", "email"], "/account/recovery", false],
  reset: ["auth/password/recovery/confirm/", ["phone", "token", "password"], "/account/recovery", false],
  enroll: ["auth/password/recovery/email/", ["email", "password"], "/account/recovery", true],
  verify: ["auth/password/recovery/email/confirm/", ["token"], "/account/recovery", true],
  contact: ["store/contact/", ["name", "email", "message"], "/about", false],
  newsletter: ["store/newsletter/", ["email", "action"], "/", false],
  newsletterCode: ["store/newsletter/confirm/", ["token"], "/", false],
} as const;

export async function submitStoreForm(flow: keyof typeof flows, form: FormData) {
  if (!Object.hasOwn(flows, flow)) redirect("/");
  const [endpoint, fields, path, privateForm] = flows[flow];
  const anchor = flow === "contact" ? "#contact" : path === "/" ? "#newsletter" : "";
  const payload = Object.fromEntries(fields.map(name => [name, String(form.get(name) ?? "")]));
  let result = "unavailable";
  if (!demo) {
    try {
      if (privateForm) {
        await authorized(endpoint, "POST", payload);
        result = flow;
      } else {
        const response = await api(endpoint, {
          method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
        });
        result = response.ok ? flow : String(response.status);
      }
    } catch (error) {
      if (error instanceof BackendError) result = String(error.status);
    }
  }
  const destination = flow === "recovery" ? (result === "recovery" ? "/reset-password" : "/forgot-password") : flow === "reset" ? "/reset-password" : path;
  redirect(destination + "?store=" + encodeURIComponent(result) + anchor);
}


const customOrderText = ["name", "phone", "email", "city", "product_type", "wood", "finish", "description"] as const;
const customOrderNumbers = ["width_cm", "depth_cm", "height_cm", "quantity"] as const;

/** Sends a made-to-measure request (with up to three reference images) to Django's custom-orders API. */
export async function submitCustomOrder(form: FormData) {
  let result = "unavailable";
  if (!demo) {
    const body = new FormData();
    for (const name of customOrderText) body.set(name, String(form.get(name) ?? "").slice(0, name === "description" ? 2000 : 200));
    for (const name of customOrderNumbers) body.set(name, String(Number(form.get(name)) || ""));
    const images = form.getAll("images").filter((file): file is File => file instanceof File && file.size > 0).slice(0, 3);
    if (images.some(file => file.size > 5 * 1024 * 1024)) result = "400";
    else {
      for (const file of images) body.append("images", file);
      try {
        const access = (await cookies()).get(sessionCookie("access"))?.value;
        const response = await api("custom-orders/", { method: "POST", body, headers: access ? { Authorization: "Bearer " + access } : undefined,
          signal: AbortSignal.timeout(20000) });
        result = response.status === 401 && access
          ? String((await api("custom-orders/", { method: "POST", body, signal: AbortSignal.timeout(20000) })).status === 201 ? "customOrder" : "400")
          : response.status === 201 ? "customOrder" : String(response.status);
      } catch { result = "unavailable"; }
    }
  }
  redirect("/custom-order?store=" + encodeURIComponent(result) + "#request");
}
