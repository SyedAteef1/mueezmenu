import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/api";
import { readMenuFresh, saveMenu } from "@/lib/store";
import { ValidationError, sanitizeMenu } from "@/lib/validate";
import type { Menu } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  return NextResponse.json(await readMenuFresh(), { headers: { "Cache-Control": "no-store" } });
}

export async function PUT(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  let body: { menu?: unknown; baseVersion?: number; force?: boolean };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const current = await readMenuFresh();
  if (!body.force && body.baseVersion !== current.version) {
    return NextResponse.json(
      { error: "The menu was changed from another device since you opened it.", conflict: true, version: current.version },
      { status: 409 },
    );
  }

  let clean;
  try {
    clean = sanitizeMenu(body.menu);
  } catch (e) {
    if (e instanceof ValidationError) return NextResponse.json({ error: e.message }, { status: 400 });
    throw e;
  }

  const next: Menu = { ...clean, version: current.version + 1, updatedAt: new Date().toISOString() };
  try {
    await saveMenu(next);
  } catch (e) {
    console.error("saveMenu failed", e);
    return NextResponse.json(
      { error: "Could not save. If this is on Vercel, connect a Blob store (Storage → Blob) and redeploy." },
      { status: 500 },
    );
  }
  return NextResponse.json({ ok: true, version: next.version, updatedAt: next.updatedAt });
}
