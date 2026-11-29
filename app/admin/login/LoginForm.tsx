"use client";

import { useState } from "react";

export default function LoginForm({ configured, devHint }: { configured: boolean; devHint: boolean }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    const res = await fetch("/api/admin/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    }).catch(() => null);
    if (res?.ok) {
      const next = new URLSearchParams(location.search).get("next");
      location.replace(next && next.startsWith("/admin") ? next : "/admin");
      return;
    }
    const data = await res?.json().catch(() => null);
    setError(data?.error || "Could not reach the server.");
    setBusy(false);
  }

  return (
    <div className="login">
      <form className="login-card" onSubmit={submit}>
        <img src="/menu/logo.webp" alt="" className="login-logo" />
        <h1>Menu admin</h1>
        <p className="muted">Edit dishes, prices, photos and categories.</p>
        {!configured ? (
          <p className="alert">
            Login is not set up yet. Add an <b>ADMIN_PASSWORD</b> environment variable in your hosting settings and
            redeploy.
          </p>
        ) : (
          <>
            <label className="field">
              <span>Password</span>
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoFocus
                required
              />
            </label>
            {error && <p className="alert">{error}</p>}
            <button className="btn primary block" disabled={busy || !password}>
              {busy ? "Checking…" : "Log in"}
            </button>
            {devHint && (
              <p className="muted small">
                Local dev: no ADMIN_PASSWORD set, so the password is <code>admin</code>.
              </p>
            )}
          </>
        )}
      </form>
    </div>
  );
}
