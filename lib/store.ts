import { del, list, put } from "@vercel/blob";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import seed from "@/data/menu.seed.json";
import type { Menu } from "./types";
import { sanitizeMenu } from "./validate";

/**
 * Storage:
 *  - "blob": Vercel Blob (BLOB_READ_WRITE_TOKEN set). Every save writes a new
 *    immutable menu/v-<timestamp>.json; the newest one wins. The last 30
 *    versions are kept so a bad edit can be rolled back by hand.
 *  - "file": local disk under DATA_DIR (default ./.data). For local dev or a VPS.
 */
export type StorageMode = "blob" | "file";
export const storageMode = (): StorageMode => (process.env.BLOB_READ_WRITE_TOKEN ? "blob" : "file");

const DATA_DIR = process.env.DATA_DIR || path.join(process.cwd(), ".data");
const MENU_FILE = path.join(DATA_DIR, "menu.json");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
const MENU_PREFIX = "menu/v-";
const KEEP_VERSIONS = 30;

const seedMenu = (): Menu => structuredClone(seed) as Menu;

async function menuBlobs() {
  const all: Awaited<ReturnType<typeof list>>["blobs"] = [];
  let cursor: string | undefined;
  do {
    const page = await list({ prefix: MENU_PREFIX, cursor, limit: 1000 });
    all.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  // pathnames embed a zero-padded timestamp, so string order == time order
  return all.sort((a, b) => (a.pathname < b.pathname ? 1 : -1));
}

/** Fills in fields added after a menu was saved (older saves lack them). */
function upgrade(menu: Menu): Menu {
  try {
    return { ...sanitizeMenu(menu), version: menu.version ?? 1, updatedAt: menu.updatedAt ?? "" };
  } catch {
    return menu;
  }
}

/** Always reads the latest saved menu, bypassing every cache. */
export async function readMenuFresh(): Promise<Menu> {
  return upgrade(await readRaw());
}

async function readRaw(): Promise<Menu> {
  if (storageMode() === "blob") {
    const [latest] = await menuBlobs();
    if (!latest) return seedMenu();
    const res = await fetch(latest.url, { cache: "no-store" });
    if (!res.ok) throw new Error(`Could not load menu from storage (${res.status})`);
    return (await res.json()) as Menu;
  }
  try {
    return JSON.parse(await fs.readFile(MENU_FILE, "utf8")) as Menu;
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return seedMenu();
    throw e;
  }
}

/**
 * Cached read for the public menu page. No time-based refresh: the cache is cleared
 * on every admin save, so scans never hit storage (keeps Blob operations near zero).
 * Vercel keeps this cache across deployments, so the key includes the deployment:
 * a new deploy (new code or new starter menu) always reads storage once, fresh.
 */
const DEPLOYMENT = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA || "local";
export const getMenu = unstable_cache(readMenuFresh, ["menu", DEPLOYMENT], { tags: ["menu"], revalidate: false });

export async function saveMenu(menu: Menu): Promise<void> {
  const body = JSON.stringify(menu);
  if (storageMode() === "blob") {
    const stamp = String(Date.now()).padStart(15, "0");
    await put(`${MENU_PREFIX}${stamp}.json`, body, {
      access: "public",
      contentType: "application/json",
      addRandomSuffix: false,
    });
    const old = (await menuBlobs()).slice(KEEP_VERSIONS);
    if (old.length) await del(old.map((b) => b.url)).catch(() => {});
  } else {
    await fs.mkdir(DATA_DIR, { recursive: true });
    const tmp = `${MENU_FILE}.${process.pid}.tmp`;
    await fs.writeFile(tmp, body);
    await fs.rename(tmp, MENU_FILE);
  }
  revalidateTag("menu", { expire: 0 });
  revalidatePath("/");
}

const EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function uploadExtension(contentType: string): string | null {
  return EXT[contentType] ?? null;
}

export async function saveUpload(data: ArrayBuffer, contentType: string): Promise<string> {
  const ext = uploadExtension(contentType);
  if (!ext) throw new Error("Unsupported image type");
  const name = `${Date.now().toString(36)}-${randomUUID().slice(0, 8)}.${ext}`;
  if (storageMode() === "blob") {
    const blob = await put(`uploads/${name}`, Buffer.from(data), {
      access: "public",
      contentType,
      addRandomSuffix: false,
    });
    return blob.url;
  }
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  await fs.writeFile(path.join(UPLOAD_DIR, name), Buffer.from(data));
  return `/uploads/${name}`;
}
