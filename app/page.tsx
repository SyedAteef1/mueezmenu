import { cookies, headers } from "next/headers";
import type { Metadata } from "next";
import { getMenu } from "@/lib/store";
import { publicMenu, type Lang } from "@/lib/types";
import MenuView from "./MenuView";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { store } = await getMenu();
  const title = [store.name, store.bilingual && store.nameAr].filter(Boolean).join(" | ");
  return {
    title,
    description: store.tagline || undefined,
    icons: store.logo ? { icon: store.logo, apple: store.logo } : undefined,
    openGraph: { title: store.name, images: store.logo ? [store.logo] : undefined },
  };
}

async function initialLang(): Promise<Lang> {
  const saved = (await cookies()).get("lang")?.value;
  if (saved === "ar" || saved === "en") return saved;
  const accept = (await headers()).get("accept-language") || "";
  return /^\s*ar\b/i.test(accept) ? "ar" : "en";
}

export default async function Page() {
  const [menu, lang] = await Promise.all([getMenu(), initialLang()]);
  return <MenuView menu={publicMenu(menu)} initialLang={menu.store.bilingual ? lang : "en"} />;
}
