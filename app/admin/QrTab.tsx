"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { StoreInfo } from "@/lib/types";
import { Field } from "./ui";

const PHONE_PATH =
  "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z";

const COLORS = [
  ["#2a1800", "Dark brown"],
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

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Builds a print-ready sticker in the menu's theme: dark wood, golden title, QR on a white card. */
async function stickerPng(url: string, color: string, store: StoreInfo): Promise<string> {
  const W = 1000;
  const H = 1500;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  await document.fonts?.ready;
  const ff = getComputedStyle(document.body).fontFamily || "system-ui, sans-serif";
  const display =
    getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "cursive";

  // background: dark wood with warm lamp glow
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#2b1a10");
  bg.addColorStop(1, "#140d09");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  for (const [x, y, r, a] of [
    [W / 2, 260, 420, 0.28],
    [120, 90, 160, 0.35],
    [880, 90, 160, 0.35],
  ] as const) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,175,60,${a})`);
    g.addColorStop(1, "rgba(255,175,60,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
  }
  ctx.strokeStyle = "#ffc425";
  ctx.lineWidth = 6;
  roundRect(ctx, 24, 24, W - 48, H - 48, 36);
  ctx.stroke();

  const logo = store.logo ? await loadImage(store.logo) : null;
  if (logo) {
    const size = 210;
    ctx.save();
    ctx.beginPath();
    ctx.arc(W / 2, 70 + size / 2, size / 2, 0, Math.PI * 2);
    ctx.clip();
    const k = Math.max(size / logo.width, size / logo.height);
    ctx.drawImage(logo, W / 2 - (logo.width * k) / 2, 70 + size / 2 - (logo.height * k) / 2, logo.width * k, logo.height * k);
    ctx.restore();
  }

  ctx.textAlign = "center";
  // title, white with a chunky red shadow like a sign board
  let size = 104;
  ctx.font = `${size}px ${display}`;
  while (ctx.measureText(store.name).width > W - 140 && size > 50) {
    size -= 4;
    ctx.font = `${size}px ${display}`;
  }
  ctx.fillStyle = "#7a0c10";
  ctx.fillText(store.name, W / 2, 400 + 9);
  ctx.fillStyle = "#c4161f";
  ctx.fillText(store.name, W / 2, 400 + 5);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(store.name, W / 2, 400);
  if (store.tagline) {
    ctx.fillStyle = "#ffc425";
    ctx.font = `44px ${display}`;
    ctx.fillText(store.tagline, W / 2, 470);
  }

  // white card with the QR (dark on white scans best)
  const cardX = 170;
  const cardY = 520;
  const cardW = 660;
  ctx.fillStyle = "#ffffff";
  roundRect(ctx, cardX, cardY, cardW, cardW + 70, 32);
  ctx.fill();
  const qr = await loadImage(
    await QRCode.toDataURL(url, { width: 580, margin: 1, errorCorrectionLevel: "M", color: { dark: color, light: "#ffffff" } }),
  );
  if (qr) ctx.drawImage(qr, cardX + 40, cardY + 40, 580, 580);
  ctx.fillStyle = "#2a1800";
  ctx.font = `800 36px ${ff}`;
  ctx.fillText(store.bilingual ? "SCAN FOR MENU • امسح للقائمة" : "SCAN FOR MENU", W / 2, cardY + cardW + 38);

  const phone = store.phone.replace(/^\+91/, "");
  const footY = 1385;
  if (phone) {
    ctx.font = `800 60px ${ff}`;
    const tw = ctx.measureText(phone).width;
    const pillW = tw + 150;
    const px = W / 2 - pillW / 2;
    ctx.fillStyle = "#ffc425";
    roundRect(ctx, px, footY - 52, pillW, 96, 48);
    ctx.fill();
    ctx.fillStyle = "#e3262e";
    ctx.beginPath();
    ctx.arc(px + 52, footY - 4, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(px + 52 - 15, footY - 4 - 15);
    ctx.scale(1.25, 1.25);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2.2;
    ctx.lineJoin = "round";
    ctx.stroke(new Path2D(PHONE_PATH));
    ctx.restore();
    ctx.fillStyle = "#2a1800";
    ctx.textAlign = "left";
    ctx.fillText(phone, px + 104, footY + 18);
  } else {
    ctx.fillStyle = "#ffc425";
    ctx.font = `52px ${display}`;
    ctx.fillText("Eat • Enjoy • Repeat", W / 2, footY + 14);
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
