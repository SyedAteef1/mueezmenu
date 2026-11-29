"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Category, Item, Lang, Menu } from "@/lib/types";
import { formatPrice } from "@/lib/format";

const T = {
  en: {
    search: "Search the menu",
    call: "Call",
    whatsapp: "WhatsApp",
    branches: "Branches",
    order: "Order",
    soldOut: "Sold out",
    noResults: "No dishes match",
    results: "Search results",
    orderOnline: "Order online",
    ourBranches: "Our branches",
    directions: "Directions",
    contact: "Contact us",
    kcal: "kcal",
    close: "Close",
    cancel: "Cancel",
    switchLang: "العربية",
    switchLangShort: "ع",
    instagram: "Instagram",
    menu: "Menu",
    top: "Back to top",
    promise: ["Delicious Food", "Great Service", "Happy Customers"],
  },
  ar: {
    search: "ابحث في القائمة",
    call: "اتصال",
    whatsapp: "واتساب",
    branches: "الفروع",
    order: "اطلب",
    soldOut: "نفدت الكمية",
    noResults: "لا توجد أطباق مطابقة",
    results: "نتائج البحث",
    orderOnline: "اطلب أونلاين",
    ourBranches: "فروعنا",
    directions: "الاتجاهات",
    contact: "تواصل معنا",
    kcal: "سعرة",
    close: "إغلاق",
    cancel: "إلغاء",
    switchLang: "English",
    switchLangShort: "EN",
    instagram: "انستغرام",
    menu: "القائمة",
    top: "إلى الأعلى",
    promise: ["أكل لذيذ", "خدمة ممتازة", "عملاء سعداء"],
  },
} as const;

type Named = { name: string; nameAr: string };
const linkKind = (url: string, kind: string) =>
  /swiggy\./i.test(url) ? "swiggy" : /zomato\./i.test(url) ? "zomato" : kind;
const pickName = (x: Named, lang: Lang) => (lang === "ar" ? x.nameAr || x.name : x.name || x.nameAr);
const pickDesc = (x: Item, lang: Lang) =>
  lang === "ar" ? x.descriptionAr || x.description : x.description || x.descriptionAr;

const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[ً-ٰٟ]/g, "") // Arabic diacritics
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي");

export default function MenuView({ menu, initialLang }: { menu: Menu; initialLang: Lang }) {
  const { store, categories, items } = menu;
  const [lang, setLang] = useState<Lang>(initialLang);
  const t = T[lang];
  const rtl = lang === "ar";

  const [active, setActive] = useState(categories[0]?.id ?? "");
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<Item | null>(null);
  const [showTop, setShowTop] = useState(false);

  const tabsRef = useRef<HTMLDivElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const lockSpy = useRef(0);

  const byCat = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const c of categories) m.set(c.id, []);
    for (const i of items) m.get(i.categoryId)?.push(i);
    return m;
  }, [categories, items]);

  const results = useMemo(() => {
    const q = norm(query.trim());
    if (!q) return null;
    return items.filter((i) =>
      norm([i.name, i.nameAr, i.description, i.descriptionAr].join(" ")).includes(q),
    );
  }, [query, items]);

  const price = useCallback((n: number) => formatPrice(n, store, lang), [store, lang]);

  // ---- language -------------------------------------------------------
  const toggleLang = () => {
    const next: Lang = rtl ? "en" : "ar";
    setLang(next);
    document.cookie = `lang=${next}; path=/; max-age=31536000; samesite=lax`;
  };
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  // ---- scroll spy -----------------------------------------------------
  useEffect(() => {
    if (results) return;
    const onScroll = () => {
      setShowTop(window.scrollY > 900);
      if (Date.now() < lockSpy.current) return;
      const offset = (barRef.current?.getBoundingClientRect().height ?? 56) + 24;
      let current = categories[0]?.id ?? "";
      for (const c of categories) {
        const el = document.getElementById(`cat-${c.id}`);
        if (el && el.getBoundingClientRect().top - offset <= 0) current = c.id;
      }
      setActive((prev) => (prev === current ? prev : current));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [categories, results]);

  // keep the active tab visible inside the horizontal tab strip
  useEffect(() => {
    const strip = tabsRef.current;
    const tab = strip?.querySelector<HTMLElement>(`[data-cat="${active}"]`);
    if (!strip || !tab) return;
    const s = strip.getBoundingClientRect();
    const r = tab.getBoundingClientRect();
    const delta = r.left + r.width / 2 - (s.left + s.width / 2);
    if (Math.abs(delta) > 4) strip.scrollBy({ left: delta, behavior: "smooth" });
  }, [active, lang]);

  const goTo = (id: string) => {
    const el = document.getElementById(`cat-${id}`);
    if (!el) return;
    setActive(id);
    const offset = (barRef.current?.getBoundingClientRect().height ?? 56) + 8;
    const vh = window.innerHeight;
    const maxY = document.documentElement.scrollHeight - vh;
    const target = Math.min(maxY, el.getBoundingClientRect().top + window.scrollY - offset + 1);
    const distance = target - window.scrollY;
    // long menus: jump most of the way, then glide the last screen so it still feels smooth
    if (Math.abs(distance) > vh * 2) window.scrollTo({ top: target - Math.sign(distance) * vh, behavior: "auto" });
    lockSpy.current = Date.now() + 2500;
    const onEnd = () => {
      if (Math.abs(window.scrollY - target) < 4) lockSpy.current = 0;
      else if (Date.now() < lockSpy.current) window.addEventListener("scrollend", onEnd, { once: true });
    };
    window.addEventListener("scrollend", onEnd, { once: true });
    window.scrollTo({ top: target, behavior: "smooth" });
  };

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  // ---- search ---------------------------------------------------------
  const openSearch = () => {
    // focus inside the tap itself, otherwise iPhones won't open the keyboard
    flushSync(() => setSearching(true));
    searchRef.current?.focus();
    const bar = barRef.current;
    if (bar && bar.getBoundingClientRect().top > 0) {
      window.scrollTo({ top: bar.getBoundingClientRect().top + window.scrollY, behavior: "smooth" });
    }
  };
  const closeSearch = () => {
    setSearching(false);
    setQuery("");
  };

  // ---- item sheet (Android back button closes it) -----------------------
  const openItem = (item: Item) => {
    setOpen(item);
    history.pushState({ sheet: true }, "");
  };
  const closeItem = useCallback(() => {
    if (history.state?.sheet) history.back();
    else setOpen(null);
  }, []);
  useEffect(() => {
    const onPop = () => setOpen(null);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeItem();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, closeItem]);

  const tel = store.phone ? `tel:${store.phone}` : "";
  const wa = store.whatsapp ? `https://wa.me/${store.whatsapp}` : "";
  const orderLinks = store.showOrderLinks ? store.orderLinks : [];
  const displayPhone = store.phone;

  return (
    <div className="menu" dir={rtl ? "rtl" : "ltr"} lang={lang}>
      {store.cover && store.coverIsBanner ? (
        <header className="banner">
          <img src={store.cover} alt={pickName(store, lang)} fetchPriority="high" />
          <h1 className="sr-only">{pickName(store, lang)}</h1>
          {store.bilingual && (
            <button className="lang-btn banner-lang" onClick={toggleLang} aria-label={t.switchLang}>
              <GlobeIcon />
              {t.switchLang}
            </button>
          )}
        </header>
      ) : (
      <header className={`hero${store.cover ? " has-cover" : ""}`}>
        {store.cover && <img className="hero-cover" src={store.cover} alt="" />}
        {store.bilingual && (
          <div className="hero-top">
            <button className="lang-btn" onClick={toggleLang} aria-label={t.switchLang}>
              <GlobeIcon />
              {t.switchLang}
            </button>
          </div>
        )}
        <div className="hero-brand">
          {store.logo && (
            <div className="hero-logo">
              <img src={store.logo} alt={pickName(store, lang)} />
            </div>
          )}
          <h1>{pickName(store, lang)}</h1>
          {(rtl ? store.taglineAr || store.tagline : store.tagline || store.taglineAr) && (
            <p>{rtl ? store.taglineAr || store.tagline : store.tagline || store.taglineAr}</p>
          )}
        </div>
      </header>
      )}

      {(tel || wa || store.branches.length > 0 || orderLinks.length > 0) && (
      <nav className="quick" aria-label="Quick actions">
        {tel && (
          <a className="quick-btn" href={tel}>
            <PhoneIcon />
            <span>{t.call}</span>
          </a>
        )}
        {wa && (
          <a className="quick-btn" href={wa} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon />
            <span>{t.whatsapp}</span>
          </a>
        )}
        {store.branches.length > 0 && (
          <button className="quick-btn" onClick={() => scrollToId("branches")}>
            <PinIcon />
            <span>{t.branches}</span>
          </button>
        )}
        {orderLinks.length > 0 && (
          <button className="quick-btn" onClick={() => scrollToId("order")}>
            <BagIcon />
            <span>{t.order}</span>
          </button>
        )}
      </nav>
      )}

      <div className="bar" ref={barRef}>
        {searching ? (
          <div className="search">
            <SearchIcon />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.search}
              aria-label={t.search}
              enterKeyHint="search"
            />
            <button className="search-cancel" onClick={closeSearch}>
              {t.cancel}
            </button>
          </div>
        ) : (
          <>
            <button className="search-btn" onClick={openSearch} aria-label={t.search}>
              <SearchIcon />
            </button>
            <div className="tabs" ref={tabsRef} role="tablist">
              {categories.map((c) => (
                <button
                  key={c.id}
                  data-cat={c.id}
                  role="tab"
                  aria-selected={active === c.id}
                  className={`tab${active === c.id ? " on" : ""}`}
                  onClick={() => goTo(c.id)}
                >
                  {pickName(c, lang)}
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <main className="sections">
        {results ? (
          <section className="section">
            <h2 className="section-title">
              {t.results} <span className="count">{results.length}</span>
            </h2>
            {results.length === 0 ? (
              <p className="empty">
                {t.noResults} “{query}”
              </p>
            ) : (
              <div className="cards">
                {results.map((i) => (
                  <Card key={i.id} item={i} lang={lang} price={price} soldOut={t.soldOut} onOpen={openItem} />
                ))}
              </div>
            )}
          </section>
        ) : (
          categories.map((c, ci) => (
            <Section key={c.id} cat={c} index={ci} lang={lang}>
              {(byCat.get(c.id) ?? []).map((i, ii) => (
                <Card
                  key={i.id}
                  item={i}
                  lang={lang}
                  price={price}
                  soldOut={t.soldOut}
                  onOpen={openItem}
                  eager={ci === 0 && ii < 4}
                />
              ))}
            </Section>
          ))
        )}
      </main>

      <footer className="info">
        {orderLinks.length > 0 && (
          <section id="order" className="info-block">
            <h2>{t.orderOnline}</h2>
            <div className="order-grid">
              {orderLinks.map((l) => (
                <a key={l.id} className={`order-btn k-${linkKind(l.url, l.kind)}`} href={l.url} target="_blank" rel="noopener noreferrer">
                  <span className="dot" />
                  {rtl ? l.labelAr || l.label : l.label || l.labelAr}
                  <ArrowIcon />
                </a>
              ))}
            </div>
          </section>
        )}

        {store.branches.length > 0 && (
          <section id="branches" className="info-block">
            <h2>{t.ourBranches}</h2>
            <ul className="branches">
              {store.branches.map((b) => (
                <li key={b.id}>
                  <span className="pin">
                    <PinIcon />
                  </span>
                  <span className="b-name">{pickName(b, lang)}</span>
                  {b.phone && (
                    <a className="b-link" href={`tel:${b.phone}`} aria-label={t.call}>
                      <PhoneIcon />
                    </a>
                  )}
                  {b.mapUrl && (
                    <a className="b-link b-dir" href={b.mapUrl} target="_blank" rel="noopener noreferrer">
                      {t.directions}
                    </a>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}

        {(tel || wa || store.instagram) && (
        <section className="info-block contact">
          <h2>{t.contact}</h2>
          <div className="contact-row">
            {tel && (
              <a href={tel} className="contact-btn">
                <PhoneIcon /> <span dir="ltr">{displayPhone}</span>
              </a>
            )}
            {wa && (
              <a href={wa} className="contact-btn" target="_blank" rel="noopener noreferrer">
                <WhatsAppIcon /> {t.whatsapp}
              </a>
            )}
            {store.instagram && (
              <a href={store.instagram} className="contact-btn" target="_blank" rel="noopener noreferrer">
                <InstagramIcon /> {t.instagram}
              </a>
            )}
          </div>
        </section>
        )}
        <p className="promise">
          {t.promise.map((x) => (
            <span key={x}>{x}</span>
          ))}
        </p>
        <p className="copyright">
          © {new Date().getFullYear()} {pickName(store, lang)}
        </p>
      </footer>

      <button
        className={`to-top${showTop && !open ? " show" : ""}`}
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        aria-label={t.top}
      >
        <UpIcon />
      </button>

      {open && (
        <div className="sheet-wrap" onClick={closeItem}>
          <div
            className="sheet"
            role="dialog"
            aria-modal="true"
            aria-label={pickName(open, lang)}
            onClick={(e) => e.stopPropagation()}
          >
            <button className="sheet-close" onClick={closeItem} aria-label={t.close}>
              <CloseIcon />
            </button>
            {open.image && (
              <div className="sheet-img">
                <img src={open.image} alt={pickName(open, lang)} />
              </div>
            )}
            <div className="sheet-body">
              {open.tag && <span className="tag">{open.tag}</span>}
              <h3>{pickName(open, lang)}</h3>
              {pickDesc(open, lang) && <p className="sheet-desc">{pickDesc(open, lang)}</p>}
              <div className="sheet-foot">
                <span className="price big">
                  {price(open.price)}
                  {open.originalPrice && <s>{price(open.originalPrice)}</s>}
                </span>
                {open.calories ? (
                  <span className="kcal">
                    {open.calories} {t.kcal}
                  </span>
                ) : null}
                {!open.available && <span className="sold">{t.soldOut}</span>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ cat, index, lang, children }: { cat: Category; index: number; lang: Lang; children: React.ReactNode }) {
  return (
    <section id={`cat-${cat.id}`} className="section" aria-labelledby={`h-${cat.id}`}>
      <h2 className="section-title" id={`h-${cat.id}`}>
        {pickName(cat, lang)}
      </h2>
      <div className="cards" data-index={index}>
        {children}
      </div>
    </section>
  );
}

function Card({
  item,
  lang,
  price,
  soldOut,
  onOpen,
  eager,
}: {
  item: Item;
  lang: Lang;
  price: (n: number) => string;
  soldOut: string;
  onOpen: (i: Item) => void;
  eager?: boolean;
}) {
  const desc = pickDesc(item, lang);
  return (
    <button className={`card${item.available ? "" : " unavailable"}`} onClick={() => onOpen(item)}>
      <div className="card-text">
        <h3>
          {pickName(item, lang)}
          {item.tag && <span className="tag">{item.tag}</span>}
        </h3>
        {desc && <p>{desc}</p>}
        <div className="card-foot">
          <span className="price">
            {price(item.price)}
            {item.originalPrice && <s>{price(item.originalPrice)}</s>}
          </span>
          {!item.available && <span className="sold">{soldOut}</span>}
        </div>
      </div>
      {item.image && (
        <div className="card-img">
          <img
            src={item.image}
            alt=""
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            width={112}
            height={112}
          />
        </div>
      )}
    </button>
  );
}

/* ---------- icons (inline so the page needs no icon font) ---------- */
const I = (p: { d: string; fill?: boolean }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill={p.fill ? "currentColor" : "none"} stroke={p.fill ? "none" : "currentColor"} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d={p.d} />
  </svg>
);
const PhoneIcon = () => <I d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />;
const PinIcon = () => <I d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12zm0-9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z" />;
const BagIcon = () => <I d="M6 7h12l1 14H5L6 7zm3 0V6a3 3 0 0 1 6 0v1" />;
const SearchIcon = () => <I d="M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zm10 2-4.3-4.3" />;
const CloseIcon = () => <I d="M18 6 6 18M6 6l12 12" />;
const ArrowIcon = () => <I d="M7 17 17 7M8 7h9v9" />;
const UpIcon = () => <I d="M12 19V5M5 12l7-7 7 7" />;
const GlobeIcon = () => <I d="M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20" />;
const InstagramIcon = () => <I d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm9 9.4A4 4 0 1 1 12.6 8 4 4 0 0 1 16 11.4zM17.5 6.5h0" />;
const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.4.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
  </svg>
);
