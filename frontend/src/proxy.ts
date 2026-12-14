import { createHmac } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";

const COOKIE_NAME = "woodzy_torob_attribution";
const MAX_AGE = 7 * 24 * 60 * 60;
const CLID_PATTERN = /^[A-Za-z0-9_-]{1,255}$/;

export function proxy(request: NextRequest) {
  const clid = request.nextUrl.searchParams.get("torob_clid");
  const secret = process.env.WOODZY_TOROB_ATTRIBUTION_SECRET;

  const response = NextResponse.next();

  // Preserve an existing valid attribution cookie on ordinary navigation.
  if (
    !clid ||
    !CLID_PATTERN.test(clid) ||
    !secret ||
    secret.length < 32
  ) {
    return response;
  }

  const payload = Buffer.from(
    JSON.stringify({ c: clid, t: Math.floor(Date.now() / 1000) }),
  ).toString("base64url");

  const signature = createHmac("sha256", secret)
    .update(payload, "ascii")
    .digest("base64url");

  response.cookies.set(COOKIE_NAME, `${payload}.${signature}`, {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });

  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml).*)",
  ],
};
