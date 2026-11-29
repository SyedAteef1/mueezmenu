"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { StoreInfo } from "@/lib/types";
import { Field } from "./ui";

const PHONE_PATH =
  "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z";

const COLORS = [
  ["#7b1a35", "Brand maroon"],
  ["#111111", "Black"],
] as const;

function download(href: string, name: string) {
  const a = document.createElement("a");
  a.href = href;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Builds a print-ready sticker (logo, QR, phone) like the one on the packaging. */
async function stickerPng(url: string, color: string, store: StoreInfo): Promise<string> {
  const W = 1000;
  const H = 1500;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  await document.fonts?.ready;
  const ff = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, W, H);

  const logo = store.logo ? await loadImage(store.logo) : null;
  if (logo) {
    // fit inside a 620x500 box above the QR
    const k = Math.min(620 / logo.width, 500 / logo.height);
    const lw = logo.width * k;
    const lh = logo.height * k;
    ctx.drawImage(logo, (W - lw) / 2, 70 + (500 - lh) / 2, lw, lh);
  }

  const qr = await loadImage(
    await QRCode.toDataURL(url, { width: 640, margin: 1, errorCorrectionLevel: "M", color: { dark: color, light: "#ffffff" } }),
  );
  if (qr) ctx.drawImage(qr, (W - 640) / 2, 700, 640, 640);

  ctx.textAlign = "center";
  ctx.fillStyle = "#4b5550";
  ctx.font = `600 34px ${ff}`;
  ctx.fillText(store.bilingual ? "Scan for the menu  •  امسح لعرض القائمة" : "Scan to view our menu", W / 2, 655);

  const phone = store.phone.replace(/^\+91/, "");
  if (phone) {
    ctx.font = `800 64px ${ff}`;
    const tw = ctx.measureText(phone).width;
    const x = W / 2 - (tw + 80) / 2;
    ctx.fillStyle = "#c8902a";
    ctx.beginPath();
    ctx.arc(x + 30, 1418, 30, 0, Math.PI * 2);
    ctx.fill();
    // phone handset, same path as the menu's icon (24x24 box)
    ctx.save();
    ctx.translate(x + 30 - 15, 1418 - 15);
    ctx.scale(1.25, 1.25);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.stroke(new Path2D(PHONE_PATH));
    ctx.restore();
    ctx.fillStyle = color;
    ctx.font = `800 64px ${ff}`;
    ctx.textAlign = "left";
    ctx.fillText(phone, x + 80, 1440);
  }
  return c.toDataURL("image/png");
}

export default function QrTab({ store, siteUrl }: { store: StoreInfo; siteUrl: string }) {
  const [url, setUrl] = useState(siteUrl);
  const [color, setColor] = useState<string>(COLORS[0][0]);
  const [svg, setSvg] = useState("");
  const [sticker, setSticker] = useState("");

  useEffect(() => {
    if (!url) setUrl(`${location.origin}/`);
  }, [url]);

  useEffect(() => {
    if (!url) return;
    let live = true;
    QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M", color: { dark: color, light: "#ffffff" } })
      .then((s) => live && setSvg(s))
      .catch(() => live && setSvg(""));
    stickerPng(url, color, store).then((s) => live && setSticker(s));
    return () => {
      live = false;
    };
  }, [url, color, store]);

  const isLocal = /localhost|127\.0\.0\.1/.test(url);

  return (
    <div className="qr-tab">
      <section className="panel">
        <h2>QR code for the menu</h2>
        <p className="muted">
          Customers scan this and land straight on the menu. The code never changes when you edit dishes or prices, so
          print it once.
        </p>
        <div className="grid2">
          <Field label="Menu link inside the QR" hint="Use your live website address (your custom domain if you have one).">
            <input value={url} onChange={(e) => setUrl(e.target.value.trim())} />
          </Field>
          <Field label="Colour">
            <select value={color} onChange={(e) => setColor(e.target.value)}>
              {COLORS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </Field>
        </div>
        {isLocal && (
          <p className="alert">
            This link only works on this computer. Open the admin from the live website before printing the QR.
          </p>
        )}
      </section>

      <div className="qr-grid">
        <section className="panel qr-card">
          <h3>QR only</h3>
          <div className="qr-box" dangerouslySetInnerHTML={{ __html: svg }} />
          <div className="qr-actions">
            <button
              className="btn primary"
              onClick={async () =>
                download(
                  await QRCode.toDataURL(url, { width: 1200, margin: 2, color: { dark: color, light: "#ffffff" } }),
                  "menu-qr.png",
                )
              }
            >
              Download PNG
            </button>
            <button
              className="btn"
              onClick={() => download(URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" })), "menu-qr.svg")}
            >
              Download SVG (for printers)
            </button>
          </div>
        </section>

        <section className="panel qr-card">
          <h3>Sticker</h3>
          {sticker && <img className="sticker" src={sticker} alt="Menu sticker preview" />}
          <div className="qr-actions">
            <button className="btn primary" disabled={!sticker} onClick={() => download(sticker, "menu-sticker.png")}>
              Download sticker
            </button>
            <a className="btn" href={url} target="_blank" rel="noopener">
              Test link ↗
            </a>
          </div>
        </section>
      </div>
    </div>
  );
}
