import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";
import { readMenuFresh, storageMode } from "@/lib/store";
import AdminApp from "./AdminApp";
import "./admin.css";

export const dynamic = "force-dynamic";
export const metadata = { title: "Menu admin", robots: { index: false } };

export default async function AdminPage() {
  if (!(await verifySession((await cookies()).get(SESSION_COOKIE)?.value))) redirect("/admin/login");
  const menu = await readMenuFresh();
  const onVercelWithoutBlob = !!process.env.VERCEL && storageMode() === "file";
  return (
    <AdminApp
      initialMenu={menu}
      storageWarning={onVercelWithoutBlob}
      siteUrl={process.env.NEXT_PUBLIC_SITE_URL || ""}
    />
  );
}
