import { cookies } from "next/headers";

const cookie = "woodzy-dashboard-revision";
export async function dashboardRevision() {
  return (await cookies()).get(cookie)?.value ?? "";
}

export async function markDashboardChanged() {
  (await cookies()).set(cookie, crypto.randomUUID(), {
    httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/",
  });
}
