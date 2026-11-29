"use client";

import { useEffect, useMemo, useState } from "react";
import type { Category, Item, Menu, StoreInfo } from "@/lib/types";
import { formatPrice } from "@/lib/format";
import { DeleteButton, Field, ImageInput, Toggle, newId } from "./ui";
import QrTab from "./QrTab";

type Tab = "items" | "categories" | "info" | "qr";
type Status = { kind: "ok" | "error" | "conflict"; text: string } | null;

const strip = ({ version, updatedAt, ...rest }: Menu) => rest;

export default function AdminApp({
  initialMenu,
  storageWarning,
  siteUrl,
}: {
  initialMenu: Menu;
  storageWarning: boolean;
  siteUrl: string;
}) {
  const [menu, setMenu] = useState(initialMenu);
  const [saved, setSaved] = useState(() => JSON.stringify(strip(initialMenu)));
  const [tab, setTab] = useState<Tab>("items");
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<Status>(null);
  const dirty = useMemo(() => JSON.stringify(strip(menu)) !== saved, [menu, saved]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  useEffect(() => {
    if (status?.kind !== "ok") return;
    const t = setTimeout(() => setStatus(null), 3000);
    return () => clearTimeout(t);
  }, [status]);

  async function save(force = false) {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/admin/menu", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ menu, baseVersion: menu.version, force }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.status === 401) {
        setStatus({ kind: "error", text: "Your login expired. Open the admin in a new tab, log in, then save again here." });
      } else if (res.status === 409) {
        setStatus({ kind: "conflict", text: data.error });
      } else if (!res.ok) {
        setStatus({ kind: "error", text: data.error || `Save failed (${res.status})` });
      } else {
        const next = { ...menu, version: data.version, updatedAt: data.updatedAt };
        setMenu(next);
        setSaved(JSON.stringify(strip(next)));
        setStatus({ kind: "ok", text: "Saved. The live menu is updated." });
      }
    } catch {
      setStatus({ kind: "error", text: "No connection. Your changes are still here; try again." });
    } finally {
      setSaving(false);
    }
  }

  async function reloadLatest() {
    const res = await fetch("/api/admin/menu", { cache: "no-store" });
    if (!res.ok) return;
    const latest = (await res.json()) as Menu;
    setMenu(latest);
    setSaved(JSON.stringify(strip(latest)));
    setStatus({ kind: "ok", text: "Loaded the latest menu." });
  }

  async function logout() {
    await fetch("/api/admin/logout", { method: "POST" });
    location.href = "/admin/login";
  }

  const setStore = (patch: Partial<StoreInfo>) => setMenu((m) => ({ ...m, store: { ...m.store, ...patch } }));
  const setCategories = (fn: (c: Category[]) => Category[]) => setMenu((m) => ({ ...m, categories: fn(m.categories) }));
  const setItems = (fn: (i: Item[]) => Item[]) => setMenu((m) => ({ ...m, items: fn(m.items) }));

  return (
    <div className="admin">
      <header className="admin-top">
        <div className="admin-brand">
          {menu.store.logo && <img src={menu.store.logo} alt="" />}
          <div>
            <strong>{menu.store.name}</strong>
            <span className="muted small">Menu admin</span>
          </div>
        </div>
        <div className="admin-top-actions">
          <a className="btn ghost" href="/" target="_blank" rel="noopener">
            View menu ↗
          </a>
          <button className="btn ghost" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      {storageWarning && (
        <p className="alert wide">
          Saving is not connected yet. In Vercel open <b>Storage → Create → Blob</b>, connect it to this project and
          redeploy. Until then edits and photo uploads will fail.
        </p>
      )}

      <nav className="admin-tabs">
        {(
          [
            ["items", `Dishes (${menu.items.length})`],
            ["categories", `Categories (${menu.categories.length})`],
            ["info", "Restaurant info"],
            ["qr", "QR code"],
          ] as [Tab, string][]
        ).map(([k, label]) => (
          <button key={k} className={tab === k ? "on" : ""} onClick={() => setTab(k)}>
            {label}
          </button>
        ))}
      </nav>

      <main className="admin-main">
        {tab === "items" && <ItemsTab menu={menu} setItems={setItems} />}
        {tab === "categories" && <CategoriesTab menu={menu} setCategories={setCategories} setItems={setItems} />}
        {tab === "info" && <InfoTab store={menu.store} setStore={setStore} />}
        {tab === "qr" && <QrTab store={menu.store} siteUrl={siteUrl} />}
      </main>

      <div className={`savebar${dirty || status ? " show" : ""}`}>
        <div className="savebar-inner">
          {status ? (
            <span className={`status ${status.kind}`}>{status.text}</span>
          ) : (
            <span className="status">You have unsaved changes</span>
          )}
          <div className="savebar-actions">
            {status?.kind === "conflict" && (
              <>
                <button className="btn" onClick={reloadLatest}>
                  Load latest (drop mine)
                </button>
                <button className="btn danger" onClick={() => save(true)}>
                  Overwrite with mine
                </button>
              </>
            )}
            {dirty && status?.kind !== "conflict" && (
              <>
                <button
                  className="btn ghost"
                  disabled={saving}
                  onClick={() => {
                    setMenu({ ...JSON.parse(saved), version: menu.version, updatedAt: menu.updatedAt });
                    setStatus(null);
                  }}
                >
                  Discard
                </button>
                <button className="btn primary" disabled={saving} onClick={() => save()}>
                  {saving ? "Saving…" : "Save & publish"}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ======================= Dishes ======================= */

function ItemsTab({ menu, setItems }: { menu: Menu; setItems: (fn: (i: Item[]) => Item[]) => void }) {
  const [filter, setFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Item | null>(null);
  const [isNew, setIsNew] = useState(false);

  const cats = menu.categories;
  const catName = (id: string) => cats.find((c) => c.id === id)?.name || "—";
  const query = q.trim().toLowerCase();
  const shown = cats
    .filter((c) => filter === "all" || c.id === filter)
    .map((c) => ({
      cat: c,
      items: menu.items.filter(
        (i) =>
          i.categoryId === c.id &&
          (!query || `${i.name} ${i.nameAr}`.toLowerCase().includes(query)),
      ),
    }))
    .filter((g) => g.items.length || (!query && filter !== "all"));

  const patch = (id: string, p: Partial<Item>) => setItems((items) => items.map((i) => (i.id === id ? { ...i, ...p } : i)));

  const move = (id: string, dir: -1 | 1) =>
    setItems((items) => {
      const idx = items.findIndex((i) => i.id === id);
      const cat = items[idx].categoryId;
      let j = idx + dir;
      while (j >= 0 && j < items.length && items[j].categoryId !== cat) j += dir;
      if (j < 0 || j >= items.length) return items;
      const next = items.slice();
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });

  const addNew = () => {
    const categoryId = filter !== "all" ? filter : cats[0]?.id;
    if (!categoryId) return;
    setIsNew(true);
    setEditing({
      id: newId("i"),
      categoryId,
      name: "",
      nameAr: "",
      description: "",
      descriptionAr: "",
      price: 0,
      originalPrice: null,
      image: "",
      available: true,
      hidden: false,
      calories: null,
      tag: "",
    });
  };

  const commit = (item: Item) => {
    setItems((items) => {
      if (!isNew) {
        const old = items.find((i) => i.id === item.id);
        if (old && old.categoryId !== item.categoryId) {
          // moved to another category: put it at the end of that category
          return [...items.filter((i) => i.id !== item.id), item];
        }
        return items.map((i) => (i.id === item.id ? item : i));
      }
      return [...items, item];
    });
    setEditing(null);
  };

  return (
    <>
      <div className="toolbar">
        <select value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Category">
          <option value="all">All categories</option>
          {cats.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name || c.nameAr}
            </option>
          ))}
        </select>
        <input type="search" placeholder="Search dishes" value={q} onChange={(e) => setQ(e.target.value)} />
        <button className="btn primary" onClick={addNew} disabled={!cats.length}>
          + Add dish
        </button>
      </div>
      {!cats.length && <p className="muted">Create a category first.</p>}

      {shown.map(({ cat, items }) => (
        <section key={cat.id} className="group">
          <h2>
            {cat.name || cat.nameAr} {menu.store.bilingual && <span className="muted small">{cat.nameAr}</span>}
            {cat.hidden && <span className="pill">hidden</span>}
          </h2>
          {!items.length && <p className="muted small">No dishes in this category yet.</p>}
          <ul className="rows">
            {items.map((i, idx) => (
              <li key={i.id} className={`row${i.hidden ? " is-hidden" : ""}`}>
                <button className="row-main" onClick={() => (setIsNew(false), setEditing(i))}>
                  <div className="thumb">{i.image ? <img src={i.image} alt="" loading="lazy" /> : null}</div>
                  <div className="row-text">
                    <strong>{i.name || i.nameAr || "Untitled"}</strong>
                    {menu.store.bilingual && i.nameAr && (
                      <span className="muted small" dir="rtl">
                        {i.nameAr}
                      </span>
                    )}
                    <span className="row-price">
                      {formatPrice(i.price, menu.store)}
                      {!i.available && <span className="pill red">sold out</span>}
                      {i.hidden && <span className="pill">hidden</span>}
                    </span>
                  </div>
                </button>
                <div className="row-side">
                  <Toggle
                    checked={i.available}
                    onChange={(v) => patch(i.id, { available: v })}
                    label="Available"
                    title="Turn off when sold out"
                  />
                  <div className="order-btns">
                    <button className="icon-btn" disabled={idx === 0} onClick={() => move(i.id, -1)} aria-label="Move up">
                      ↑
                    </button>
                    <button
                      className="icon-btn"
                      disabled={idx === items.length - 1}
                      onClick={() => move(i.id, 1)}
                      aria-label="Move down"
                    >
                      ↓
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {query && !shown.length && <p className="muted">No dishes match “{q}”.</p>}

      {editing && (
        <ItemEditor
          item={editing}
          isNew={isNew}
          categories={cats}
          currency={menu.store.currency}
          bilingual={menu.store.bilingual}
          onCancel={() => setEditing(null)}
          onSave={commit}
          onDelete={() => {
            setItems((items) => items.filter((i) => i.id !== editing.id));
            setEditing(null);
          }}
          catName={catName}
        />
      )}
    </>
  );
}

function ItemEditor({
  item,
  isNew,
  categories,
  currency,
  bilingual,
  onSave,
  onCancel,
  onDelete,
}: {
  item: Item;
  isNew: boolean;
  categories: Category[];
  currency: string;
  bilingual: boolean;
  onSave: (i: Item) => void;
  onCancel: () => void;
  onDelete: () => void;
  catName: (id: string) => string;
}) {
  const [d, setD] = useState(item);
  const [price, setPrice] = useState(isNew ? "" : String(item.price));
  const [orig, setOrig] = useState(item.originalPrice ? String(item.originalPrice) : "");
  const [cal, setCal] = useState(item.calories ? String(item.calories) : "");
  const [error, setError] = useState("");
  const set = (p: Partial<Item>) => setD((x) => ({ ...x, ...p }));

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [onCancel]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!d.name.trim() && !d.nameAr.trim()) return setError("Give the dish a name.");
    const p = Number(price);
    if (price.trim() === "" || !Number.isFinite(p) || p < 0) return setError("Enter a valid price, e.g. 250");
    const o = orig.trim() ? Number(orig) : null;
    if (o !== null && (!Number.isFinite(o) || o < 0)) return setError("Original price must be a number.");
    const c = cal.trim() ? Math.round(Number(cal)) : null;
    if (c !== null && !Number.isFinite(c)) return setError("Calories must be a number.");
    onSave({
      ...d,
      name: d.name.trim(),
      nameAr: d.nameAr.trim(),
      price: p,
      originalPrice: o && o > p ? o : null,
      calories: c || null,
    });
  };

  return (
    <div className="modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && onCancel()}>
      <form className="modal" onSubmit={submit}>
        <div className="modal-head">
          <h2>{isNew ? "New dish" : "Edit dish"}</h2>
          <button type="button" className="icon-btn" onClick={onCancel} aria-label="Close">
            ✕
          </button>
        </div>
        <div className="modal-body">
          <ImageInput label="Photo" value={d.image} onChange={(image) => set({ image })} />
          <div className="grid2">
            <Field label={bilingual ? "Name (English)" : "Name"}>
              <input value={d.name} onChange={(e) => set({ name: e.target.value })} />
            </Field>
            {bilingual && (
              <Field label="الاسم (عربي)" dir="rtl">
                <input value={d.nameAr} onChange={(e) => set({ nameAr: e.target.value })} />
              </Field>
            )}
            <Field label={bilingual ? "Description (English)" : "Description"}>
              <textarea rows={3} value={d.description} onChange={(e) => set({ description: e.target.value })} />
            </Field>
            {bilingual && (
              <Field label="الوصف (عربي)" dir="rtl">
                <textarea rows={3} value={d.descriptionAr} onChange={(e) => set({ descriptionAr: e.target.value })} />
              </Field>
            )}
            <Field label={`Price (${currency})`}>
              <input inputMode="decimal" placeholder="250" value={price} onChange={(e) => setPrice(e.target.value)} />
            </Field>
            <Field label={`Old price (${currency})`} hint="Optional. Shown crossed out for offers.">
              <input inputMode="decimal" value={orig} onChange={(e) => setOrig(e.target.value)} />
            </Field>
            <Field label="Category">
              <select value={d.categoryId} onChange={(e) => set({ categoryId: e.target.value })}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name || c.nameAr}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Badge" hint="Optional, e.g. New, Spicy, جديد">
              <input value={d.tag} maxLength={24} onChange={(e) => set({ tag: e.target.value })} />
            </Field>
            <Field label="Calories" hint="Optional">
              <input inputMode="numeric" value={cal} onChange={(e) => setCal(e.target.value)} />
            </Field>
          </div>
          <div className="toggles">
            <Toggle checked={d.available} onChange={(available) => set({ available })} label="Available (turn off when sold out)" />
            <Toggle checked={!d.hidden} onChange={(v) => set({ hidden: !v })} label="Show on the menu" />
          </div>
          {error && <p className="alert">{error}</p>}
        </div>
        <div className="modal-foot">
          {!isNew && <DeleteButton onConfirm={onDelete} label="Delete dish" />}
          <span className="spacer" />
          <button type="button" className="btn ghost" onClick={onCancel}>
            Cancel
          </button>
          <button className="btn primary">{isNew ? "Add dish" : "Done"}</button>
        </div>
      </form>
    </div>
  );
}

/* ======================= Categories ======================= */

function CategoriesTab({
  menu,
  setCategories,
  setItems,
}: {
  menu: Menu;
  setCategories: (fn: (c: Category[]) => Category[]) => void;
  setItems: (fn: (i: Item[]) => Item[]) => void;
}) {
  const count = (id: string) => menu.items.filter((i) => i.categoryId === id).length;
  const patch = (id: string, p: Partial<Category>) =>
    setCategories((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));
  const move = (idx: number, dir: -1 | 1) =>
    setCategories((cs) => {
      const j = idx + dir;
      if (j < 0 || j >= cs.length) return cs;
      const next = cs.slice();
      [next[idx], next[j]] = [next[j], next[idx]];
      return next;
    });

  return (
    <>
      <div className="toolbar">
        <p className="muted grow">Rename, reorder or hide categories. Hidden categories disappear from the menu.</p>
        <button
          className="btn primary"
          onClick={() => setCategories((cs) => [...cs, { id: newId("c"), name: "New category", nameAr: "", hidden: false }])}
        >
          + Add category
        </button>
      </div>
      <ul className="rows">
        {menu.categories.map((c, idx) => (
          <li key={c.id} className={`row cat-row${c.hidden ? " is-hidden" : ""}`}>
            <div className={`cat-fields${menu.store.bilingual ? " two" : ""}`}>
              <input value={c.name} placeholder="Category name" onChange={(e) => patch(c.id, { name: e.target.value })} />
              {menu.store.bilingual && (
                <input
                  value={c.nameAr}
                  placeholder="الاسم بالعربي"
                  dir="rtl"
                  onChange={(e) => patch(c.id, { nameAr: e.target.value })}
                />
              )}
              <span className="muted small">{count(c.id)} dishes</span>
            </div>
            <div className="row-side">
              <Toggle checked={!c.hidden} onChange={(v) => patch(c.id, { hidden: !v })} label="Visible" />
              <div className="order-btns">
                <button className="icon-btn" disabled={idx === 0} onClick={() => move(idx, -1)} aria-label="Move up">
                  ↑
                </button>
                <button
                  className="icon-btn"
                  disabled={idx === menu.categories.length - 1}
                  onClick={() => move(idx, 1)}
                  aria-label="Move down"
                >
                  ↓
                </button>
              </div>
              <DeleteButton
                small
                label={count(c.id) ? `Delete + ${count(c.id)} dishes` : "Delete"}
                onConfirm={() => {
                  setItems((items) => items.filter((i) => i.categoryId !== c.id));
                  setCategories((cs) => cs.filter((x) => x.id !== c.id));
                }}
              />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

/* ======================= Restaurant info ======================= */

function InfoTab({ store, setStore }: { store: StoreInfo; setStore: (p: Partial<StoreInfo>) => void }) {
  const ar = store.bilingual;
  const setLink = (id: string, p: Partial<StoreInfo["orderLinks"][number]>) =>
    setStore({ orderLinks: store.orderLinks.map((l) => (l.id === id ? { ...l, ...p } : l)) });
  const setBranch = (id: string, p: Partial<StoreInfo["branches"][number]>) =>
    setStore({ branches: store.branches.map((b) => (b.id === id ? { ...b, ...p } : b)) });

  return (
    <div className="info-tab">
      <section className="panel">
        <h2>Branding</h2>
        <div className="grid2">
          <ImageInput label="Logo" shape="round" value={store.logo} onChange={(logo) => setStore({ logo })} max={600} />
          <div className="toggles">
            <ImageInput
              label="Header photo / banner (optional)"
              shape="wide"
              value={store.cover}
              onChange={(cover) => setStore({ cover })}
            />
            {store.cover && (
              <Toggle
                checked={store.coverIsBanner}
                onChange={(coverIsBanner) => setStore({ coverIsBanner })}
                label="It's a banner with our name on it (show it as-is, no title over it)"
              />
            )}
          </div>
          <Field label="Name shown on the menu">
            <input value={store.name} onChange={(e) => setStore({ name: e.target.value })} />
          </Field>
          <Field label="Tagline">
            <input value={store.tagline} onChange={(e) => setStore({ tagline: e.target.value })} />
          </Field>
          {ar && (
            <>
              <Field label="الاسم (عربي)" dir="rtl">
                <input value={store.nameAr} onChange={(e) => setStore({ nameAr: e.target.value })} />
              </Field>
              <Field label="الشعار (عربي)" dir="rtl">
                <input value={store.taglineAr} onChange={(e) => setStore({ taglineAr: e.target.value })} />
              </Field>
            </>
          )}
        </div>
      </section>

      <section className="panel">
        <h2>Prices &amp; language</h2>
        <div className="grid2">
          <Field label="Currency symbol" hint={`Preview: ${formatPrice(250, store)}`}>
            <input value={store.currency} onChange={(e) => setStore({ currency: e.target.value })} />
          </Field>
          <Field label="Decimal places">
            <select value={store.priceDecimals} onChange={(e) => setStore({ priceDecimals: Number(e.target.value) })}>
              <option value={0}>None (₹250)</option>
              <option value={2}>2 (₹250.00)</option>
              <option value={3}>3 (250.000)</option>
            </select>
          </Field>
          {ar && (
            <Field label="العملة (عربي)" dir="rtl">
              <input value={store.currencyAr} onChange={(e) => setStore({ currencyAr: e.target.value })} />
            </Field>
          )}
        </div>
        <div className="toggles" style={{ marginTop: 14 }}>
          <Toggle
            checked={store.currencyBefore}
            onChange={(currencyBefore) => setStore({ currencyBefore })}
            label="Put the symbol before the price"
          />
          <Toggle
            checked={store.bilingual}
            onChange={(bilingual) => setStore({ bilingual })}
            label="Arabic version (adds an English / Arabic switch and Arabic fields)"
          />
        </div>
      </section>

      <section className="panel">
        <h2>Contact</h2>
        <div className="grid2">
          <Field label="Phone" hint="With country code, e.g. +919876543210">
            <input inputMode="tel" value={store.phone} onChange={(e) => setStore({ phone: e.target.value })} />
          </Field>
          <Field label="WhatsApp number" hint="Digits with country code, e.g. 919876543210">
            <input inputMode="tel" value={store.whatsapp} onChange={(e) => setStore({ whatsapp: e.target.value })} />
          </Field>
          <Field label="Instagram link">
            <input value={store.instagram} onChange={(e) => setStore({ instagram: e.target.value })} />
          </Field>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>Order links</h2>
          <Toggle checked={store.showOrderLinks} onChange={(showOrderLinks) => setStore({ showOrderLinks })} label="Show on menu" />
        </div>
        <ul className="rows">
          {store.orderLinks.map((l) => (
            <li key={l.id} className="row link-row">
              <input value={l.label} placeholder="Label, e.g. Swiggy" onChange={(e) => setLink(l.id, { label: e.target.value })} />
              {ar && <input value={l.labelAr} placeholder="الاسم" dir="rtl" onChange={(e) => setLink(l.id, { labelAr: e.target.value })} />}
              <input className="url" value={l.url} placeholder="https://…" onChange={(e) => setLink(l.id, { url: e.target.value })} />
              <DeleteButton small label="Remove" onConfirm={() => setStore({ orderLinks: store.orderLinks.filter((x) => x.id !== l.id) })} />
            </li>
          ))}
        </ul>
        <button
          className="btn"
          onClick={() =>
            setStore({ orderLinks: [...store.orderLinks, { id: newId("l"), label: "", labelAr: "", kind: "other", url: "" }] })
          }
        >
          + Add link
        </button>
      </section>

      <section className="panel">
        <h2>Branches</h2>
        <ul className="rows">
          {store.branches.map((b) => (
            <li key={b.id} className="row link-row">
              <input value={b.name} placeholder="Branch name" onChange={(e) => setBranch(b.id, { name: e.target.value })} />
              {ar && <input value={b.nameAr} placeholder="اسم الفرع" dir="rtl" onChange={(e) => setBranch(b.id, { nameAr: e.target.value })} />}
              <input className="url" value={b.mapUrl} placeholder="Google Maps link" onChange={(e) => setBranch(b.id, { mapUrl: e.target.value })} />
              <input value={b.phone} placeholder="Phone (optional)" inputMode="tel" onChange={(e) => setBranch(b.id, { phone: e.target.value })} />
              <DeleteButton small label="Remove" onConfirm={() => setStore({ branches: store.branches.filter((x) => x.id !== b.id) })} />
            </li>
          ))}
        </ul>
        <button
          className="btn"
          onClick={() =>
            setStore({ branches: [...store.branches, { id: newId("b"), name: "", nameAr: "", mapUrl: "", phone: "" }] })
          }
        >
          + Add branch
        </button>
      </section>
    </div>
  );
}
