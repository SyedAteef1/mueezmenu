import type { Branch, Category, Item, Menu, OrderLink, StoreInfo } from "./types";

export class ValidationError extends Error {}

type Obj = Record<string, unknown>;

function obj(v: unknown, what: string): Obj {
  if (!v || typeof v !== "object" || Array.isArray(v)) throw new ValidationError(`${what} must be an object`);
  return v as Obj;
}

function arr(v: unknown, what: string, max: number): unknown[] {
  if (!Array.isArray(v)) throw new ValidationError(`${what} must be a list`);
  if (v.length > max) throw new ValidationError(`${what}: too many entries (max ${max})`);
  return v;
}

function str(v: unknown, max = 200): string {
  if (v === null || v === undefined) return "";
  return String(v).replace(/\s+$/g, "").replace(/^\s+/g, "").slice(0, max);
}

function id(v: unknown): string {
  const s = str(v, 64);
  if (!/^[A-Za-z0-9_-]+$/.test(s)) throw new ValidationError(`Invalid id "${s}"`);
  return s;
}

function num(v: unknown, what: string): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n) || n < 0 || n > 100000) throw new ValidationError(`${what}: invalid number`);
  return Math.round(n * 1000) / 1000;
}

function optNum(v: unknown, what: string): number | null {
  if (v === null || v === undefined || v === "") return null;
  return num(v, what);
}

/** Links customers can tap: only http(s). Blocks javascript: and friends. */
function webUrl(v: unknown, what: string): string {
  const s = str(v, 1000);
  if (!s) return "";
  try {
    const u = new URL(s);
    if (u.protocol === "https:" || u.protocol === "http:") return u.toString();
  } catch {}
  throw new ValidationError(`${what}: must be a full https:// link`);
}

/** Image sources: our own paths (/menu/..., /uploads/...) or https URLs. */
function imageUrl(v: unknown, what: string): string {
  const s = str(v, 1000);
  if (!s) return "";
  if (/^\/(menu|uploads)\/[A-Za-z0-9._-]+$/.test(s)) return s;
  return webUrl(s, what);
}

function digits(v: unknown, max = 20): string {
  return str(v, 40).replace(/[^\d+]/g, "").slice(0, max);
}

function store(v: unknown): StoreInfo {
  const s = obj(v, "store");
  return {
    name: str(s.name, 80) || "Menu",
    nameAr: str(s.nameAr, 80),
    tagline: str(s.tagline, 160),
    taglineAr: str(s.taglineAr, 160),
    logo: imageUrl(s.logo, "Logo"),
    cover: imageUrl(s.cover, "Cover photo"),
    coverIsBanner: s.coverIsBanner === true,
    currency: str(s.currency, 8) || "₹",
    currencyAr: str(s.currencyAr, 8),
    currencyBefore: s.currencyBefore !== false,
    priceDecimals: [0, 2, 3].includes(Number(s.priceDecimals)) ? Number(s.priceDecimals) : 0,
    bilingual: s.bilingual === true,
    phone: digits(s.phone),
    whatsapp: digits(s.whatsapp).replace(/^\+/, ""),
    instagram: webUrl(s.instagram, "Instagram link"),
    showOrderLinks: s.showOrderLinks !== false,
    orderLinks: arr(s.orderLinks ?? [], "Order links", 30).map((x, i): OrderLink => {
      const o = obj(x, `Order link ${i + 1}`);
      return {
        id: id(o.id),
        label: str(o.label, 60),
        labelAr: str(o.labelAr, 60),
        kind: str(o.kind, 30),
        url: webUrl(o.url, `Order link "${str(o.label, 60)}"`),
      };
    }).filter((l) => l.url),
    branches: arr(s.branches ?? [], "Branches", 50).map((x, i): Branch => {
      const o = obj(x, `Branch ${i + 1}`);
      return {
        id: id(o.id),
        name: str(o.name, 80),
        nameAr: str(o.nameAr, 80),
        mapUrl: webUrl(o.mapUrl, `Map link for branch "${str(o.name, 80)}"`),
        phone: digits(o.phone),
      };
    }),
  };
}

export function sanitizeMenu(input: unknown): Omit<Menu, "version" | "updatedAt"> {
  const m = obj(input, "menu");
  const categories = arr(m.categories, "Categories", 200).map((x, i): Category => {
    const c = obj(x, `Category ${i + 1}`);
    const name = str(c.name, 80);
    const nameAr = str(c.nameAr, 80);
    if (!name && !nameAr) throw new ValidationError(`Category ${i + 1} needs a name`);
    return { id: id(c.id), name, nameAr, hidden: c.hidden === true };
  });
  const catIds = new Set(categories.map((c) => c.id));
  if (catIds.size !== categories.length) throw new ValidationError("Two categories share the same id");

  const seen = new Set<string>();
  const items = arr(m.items, "Items", 3000).map((x, i): Item => {
    const it = obj(x, `Item ${i + 1}`);
    const name = str(it.name, 120);
    const nameAr = str(it.nameAr, 120);
    const label = name || nameAr || `Item ${i + 1}`;
    if (!name && !nameAr) throw new ValidationError(`Item ${i + 1} needs a name`);
    const itemId = id(it.id);
    if (seen.has(itemId)) throw new ValidationError(`Two items share the id ${itemId}`);
    seen.add(itemId);
    const categoryId = id(it.categoryId);
    if (!catIds.has(categoryId)) throw new ValidationError(`"${label}" is in a category that no longer exists`);
    const price = num(it.price, `Price of "${label}"`);
    const originalPrice = optNum(it.originalPrice, `Original price of "${label}"`);
    const calories = optNum(it.calories, `Calories of "${label}"`);
    return {
      id: itemId,
      categoryId,
      name,
      nameAr,
      description: str(it.description, 1000),
      descriptionAr: str(it.descriptionAr, 1000),
      price,
      originalPrice: originalPrice && originalPrice > price ? originalPrice : null,
      image: imageUrl(it.image, `Photo of "${label}"`),
      available: it.available !== false,
      hidden: it.hidden === true,
      calories: calories ? Math.round(calories) : null,
      tag: str(it.tag, 24),
    };
  });

  return { store: store(m.store), categories, items };
}
