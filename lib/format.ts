import type { Lang, StoreInfo } from "./types";

type PriceStore = Pick<StoreInfo, "currency" | "currencyAr" | "currencyBefore" | "priceDecimals">;

export function formatPrice(n: number, store: PriceStore, lang: Lang = "en"): string {
  const d = store.priceDecimals ?? 0;
  const sym = (lang === "ar" && store.currencyAr) || store.currency;
  const num = n.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
  return store.currencyBefore ? `${sym}${num}` : `${num} ${sym}`;
}
