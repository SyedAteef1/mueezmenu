import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "./auth";

/** Defense in depth: proxy.ts already guards /api/admin, but check again in the handler. */
export async function requireAdmin(req: NextRequest): Promise<NextResponse | null> {
  if (!(await verifySession(req.cookies.get(SESSION_COOKIE)?.value))) {
    return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  }
  // Same-origin check for state-changing requests.
  const origin = req.headers.get("origin");
  if (req.method !== "GET" && origin && new URL(origin).host !== req.headers.get("host")) {
    return NextResponse.json({ error: "Bad origin" }, { status: 403 });
  }
  return null;
}
