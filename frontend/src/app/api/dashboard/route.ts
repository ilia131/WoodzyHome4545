import { cookies } from "next/headers";
import { sessionCookie } from "@/lib/session";
import { authorized, BackendError } from "@/lib/private-api";
import type { DashboardData, DashboardPreviews } from "@/features/dashboard/contracts";

const noStore = { "Cache-Control": "private, no-store" };

export async function GET(request: Request) {
  if (!(await cookies()).has(sessionCookie("access"))) return Response.json(null, { status: 401, headers: noStore });
  const section = new URL(request.url).searchParams.get("section");
  const read = <T,>(path: string): Promise<T> => authorized(path, "GET", undefined, request.signal);
  const optional = async <T,>(path: string): Promise<T | null> => {
    try { return await read<T>(path); }
    catch { return null; }
  };

  async function previews(): Promise<DashboardPreviews> {
    const [orders, payments, addresses, notifications, searches, favorites, views] = await Promise.all([
      optional<DashboardPreviews["orders"]>("orders/?page_size=5"),
      optional<DashboardPreviews["payments"]>("payments/?page_size=5"),
      optional<DashboardPreviews["addresses"]>("addresses/?page_size=5"),
      optional<DashboardPreviews["notifications"]>("dashboard/notifications/"),
      optional<DashboardPreviews["searches"]>("dashboard/searches/"),
      optional<DashboardPreviews["favorites"]>("dashboard/favorites/?page_size=5"),
      optional<DashboardPreviews["views"]>("dashboard/views/"),
    ]);
    return { orders, payments, addresses, notifications, searches, favorites, views };
  }

  const overview = () => read<DashboardData["overview"]>("dashboard/overview/");
  try {
    if (section === "overview") return Response.json({ overview: await overview() }, { headers: noStore });
    if (section === "previews") {
      const [user, data] = await Promise.all([read<{ id: number }>("auth/me/"), previews()]);
      return Response.json({ accountId: user.id, ...data }, { headers: noStore });
    }
    const [profile, data] = await Promise.all([overview(), previews()]);
    return Response.json({ overview: profile, ...data }, { headers: noStore });
  } catch (error) {
    return Response.json(null, { status: error instanceof BackendError ? error.status : 503, headers: noStore });
  }
}
