"use server";

import { markDashboardChanged } from "@/lib/dashboard-revision";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { api, demo } from "@/lib/catalog";
import { showcaseProducts } from "@/lib/showcase";

const sessionOptions = { httpOnly: true, sameSite: "lax" as const, secure: process.env.NODE_ENV === "production" && !demo, path: "/" };

export async function saveFavorite(form: FormData) {
  const id = Number(form.get("product"));
  if (!Number.isSafeInteger(id) || id < 1) return;
  const remove = form.get("remove") === "true";
  const jar = await cookies();
  if (demo) {
    if (!showcaseProducts.some(p => p.id === id)) return;
    const ids = new Set(jar.get("woodzy-demo-favorites")?.value.split(",") ?? []);
    if (remove) ids.delete(String(id));
    else ids.add(String(id));
    jar.set("woodzy-demo-favorites", [...ids].join(","), sessionOptions);
  } else {
    const access = jar.get("woodzy-access")?.value;
    if (!access) redirect("/favorites");
    const response = await api("favorites/" + id + "/", {
      method: remove ? "DELETE" : "POST", headers: { Authorization: "Bearer " + access },
    });
    if ([401, 403].includes(response.status)) redirect("/favorites");
    if (!response.ok) throw new Error("به‌روزرسانی علاقه‌مندی ممکن نبود.");
    await markDashboardChanged();
  }
  revalidatePath("/", "layout");
}
