export const dynamic = "force-dynamic";

export function GET() {
  if (process.env.WOODZY_APP !== "admin" || !process.env.DJANGO_API_URL) {
    return new Response("Not configured", { status: 503 });
  }
  return new Response("ok", { headers: { "Cache-Control": "no-store" } });
}
