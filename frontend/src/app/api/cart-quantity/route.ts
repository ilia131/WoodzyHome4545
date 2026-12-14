import { authorized, BackendError } from "@/lib/private-api";

const headers = { "Cache-Control": "private, no-store" };

export async function GET() {
  try {
    const cart = await authorized("cart/");
    return Response.json(cart.summary.quantity, { headers });
  } catch (error) {
    return new Response(null, { status: error instanceof BackendError ? error.status : 503, headers });
  }
}
