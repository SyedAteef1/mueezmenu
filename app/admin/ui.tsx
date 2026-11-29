"use client";

import { useRef, useState } from "react";

export const newId = (prefix: string) =>
  `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export function Field({
  label,
  hint,
  children,
  dir,
}: {
  label: string;
  hint?: string;
  children: React.ReactNode;
  dir?: "rtl" | "ltr";
}) {
  return (
    <label className="field" dir={dir}>
      <span>{label}</span>
      {children}
      {hint && <small className="muted">{hint}</small>}
    </label>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
  title,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label?: string;
  title?: string;
}) {
  return (
    <label className="toggle" title={title}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="track" aria-hidden="true" />
      {label && <span className="toggle-label">{label}</span>}
    </label>
  );
}

/** Two-tap delete button: no browser confirm() popups. */
export function DeleteButton({ onConfirm, label = "Delete", small }: { onConfirm: () => void; label?: string; small?: boolean }) {
  const [armed, setArmed] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  return (
    <button
      type="button"
      className={`btn danger${small ? " sm" : ""}${armed ? " armed" : ""}`}
      onClick={() => {
        if (armed) {
          if (timer.current) clearTimeout(timer.current);
          setArmed(false);
          onConfirm();
          return;
        }
        setArmed(true);
        timer.current = setTimeout(() => setArmed(false), 3500);
      }}
    >
      {armed ? "Tap again to confirm" : label}
    </button>
  );
}

/** Shrinks a photo in the browser before upload (phones take 5-12 MB pictures). */
async function shrink(file: File, max = 1600): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return file;
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * scale);
  canvas.height = Math.round(bmp.height * scale);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  const toBlob = (type: string, q: number) =>
    new Promise<Blob | null>((r) => canvas.toBlob(r, type, q));
  const webp = await toBlob("image/webp", 0.82);
  if (webp && webp.type === "image/webp") return webp;
  return (await toBlob("image/jpeg", 0.85)) ?? file;
}

export async function uploadImage(file: File, max?: number): Promise<string> {
  const blob = await shrink(file, max);
  const fd = new FormData();
  fd.append("file", blob, file.name);
  const res = await fetch("/api/admin/upload", { method: "POST", body: fd });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Upload failed (${res.status})`);
  return data.url as string;
}

export function ImageInput({
  value,
  onChange,
  label,
  shape = "square",
  max,
}: {
  value: string;
  onChange: (url: string) => void;
  label: string;
  shape?: "square" | "wide" | "round";
  max?: number;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="image-input">
      <span className="image-input-label">{label}</span>
      <div className="image-input-row">
        <div className={`image-preview ${shape}`}>
          {value ? <img src={value} alt="" /> : <span className="muted small">No photo</span>}
          {busy && <div className="image-busy">Uploading…</div>}
        </div>
        <div className="image-actions">
          <button type="button" className="btn" disabled={busy} onClick={() => ref.current?.click()}>
            {value ? "Change photo" : "Upload photo"}
          </button>
          {value && (
            <button type="button" className="btn ghost" disabled={busy} onClick={() => onChange("")}>
              Remove
            </button>
          )}
        </div>
      </div>
      {error && <p className="alert">{error}</p>}
      <input
        ref={ref}
        type="file"
        accept="image/*"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setBusy(true);
          setError("");
          try {
            onChange(await uploadImage(f, max));
          } catch (err) {
            setError((err as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
    </div>
  );
}
