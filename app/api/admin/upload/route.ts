import { NextResponse, type NextRequest } from "next/server";
import { requireAdmin } from "@/lib/api";
import { saveUpload, uploadExtension } from "@/lib/store";

export const dynamic = "force-dynamic";
const MAX_BYTES = 4 * 1024 * 1024; // Vercel functions accept ~4.5 MB bodies

export async function POST(req: NextRequest) {
  const denied = await requireAdmin(req);
  if (denied) return denied;

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "No file received" }, { status: 400 });
  if (!uploadExtension(file.type)) {
    return NextResponse.json({ error: "Please upload a JPG, PNG or WebP photo." }, { status: 400 });
  }
  if (file.size > MAX_BYTES) return NextResponse.json({ error: "Photo is too large (max 4 MB)." }, { status: 413 });

  try {
    const url = await saveUpload(await file.arrayBuffer(), file.type);
    return NextResponse.json({ url });
  } catch (e) {
    console.error("upload failed", e);
    return NextResponse.json(
      { error: "Upload failed. If this is on Vercel, connect a Blob store (Storage → Blob) and redeploy." },
      { status: 500 },
    );
  }
}
