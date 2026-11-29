export type Lang = "en" | "ar";

export interface OrderLink {
  id: string;
  label: string;
  labelAr: string;
  kind: string;
  url: string;
}

export interface Branch {
  id: string;
  name: string;
  nameAr: string;
  mapUrl: string;
  phone: string;
}

export interface StoreInfo {
  name: string;
  nameAr: string;
  tagline: string;
  taglineAr: string;
  logo: string;
  cover: string;
  /** The header photo is a banner that already shows the name: show it as-is, no title over it. */
  coverIsBanner: boolean;
  currency: string;
  currencyAr: string;
  /** Show the symbol before the number (₹250) instead of after (250 KD). */
  currencyBefore: boolean;
  priceDecimals: number;
  /** Show the English/Arabic switch on the menu. */
  bilingual: boolean;
  phone: string;
  whatsapp: string;
  instagram: string;
  showOrderLinks: boolean;
  orderLinks: OrderLink[];
  branches: Branch[];
}

export interface Category {
  id: string;
  name: string;
  nameAr: string;
  hidden: boolean;
}

export interface Item {
  id: string;
  categoryId: string;
  name: string;
  nameAr: string;
  description: string;
  descriptionAr: string;
  price: number;
  originalPrice: number | null;
  image: string;
  available: boolean;
  hidden: boolean;
  calories: number | null;
  tag: string;
}

export interface Menu {
  version: number;
  updatedAt: string;
  store: StoreInfo;
  categories: Category[];
  items: Item[];
}

/** Only what customers see: no hidden categories/items, no empty categories. */
export function publicMenu(menu: Menu): Menu {
  const items = menu.items.filter((i) => !i.hidden);
  const categories = menu.categories.filter(
    (c) => !c.hidden && items.some((i) => i.categoryId === c.id),
  );
  const catIds = new Set(categories.map((c) => c.id));
  return { ...menu, categories, items: items.filter((i) => catIds.has(i.categoryId)) };
}
