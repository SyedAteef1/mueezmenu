import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, adminPassword, checkPassword, cookieOptions, createSession } from "@/lib/auth";

// Best-effort brute-force brake (per server instance).
const failures = new Map<string, { count: number; until: number }>();

export async function POST(req: NextRequest) {
  if (!adminPassword()) {
    return NextResponse.json(
      { error: "Admin login is not set up yet. Add ADMIN_PASSWORD in the hosting settings and redeploy." },
      { status: 503 },
    );
  }
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  const f = failures.get(ip);
  if (f && f.until > Date.now()) {
    return NextResponse.json({ error: "Too many attempts. Try again in a minute." }, { status: 429 });
  }

  let password = "";
  try {
    password = String((await req.json())?.password ?? "");
  } catch {}

  if (!(await checkPassword(password))) {
    const count = (f?.count ?? 0) + 1;
    failures.set(ip, { count, until: count >= 5 ? Date.now() + 60_000 : 0 });
    await new Promise((r) => setTimeout(r, 400));
    return NextResponse.json({ error: "Wrong password." }, { status: 401 });
  }

  failures.delete(ip);
  const { value, maxAge } = await createSession();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, value, cookieOptions(maxAge));
  return res;
}
