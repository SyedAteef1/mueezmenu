// Edge/Node compatible (Web Crypto only) so proxy.ts can use it too.

export const SESSION_COOKIE = "menu_admin";
const SESSION_DAYS = 30;
const DEV_PASSWORD = "admin";

const isProd = () => process.env.NODE_ENV === "production";

/** The admin password, or null when login is not configured (production without ADMIN_PASSWORD). */
export function adminPassword(): string | null {
  const p = process.env.ADMIN_PASSWORD;
  if (p) return p;
  return isProd() ? null : DEV_PASSWORD;
}

export const usingDevPassword = () => !process.env.ADMIN_PASSWORD && !isProd();

function secret(): string | null {
  return process.env.SESSION_SECRET || adminPassword();
}

const enc = new TextEncoder();

function b64url(buf: ArrayBuffer): string {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(data: string, key: string): Promise<string> {
  const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", k, enc.encode(data)));
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export async function checkPassword(input: string): Promise<boolean> {
  const real = adminPassword();
  if (!real) return false;
  // compare digests so timing doesn't depend on the password itself
  const k = "pw-compare";
  return safeEqual(await hmac(input, k), await hmac(real, k));
}

export async function createSession(): Promise<{ value: string; maxAge: number }> {
  const key = secret();
  if (!key) throw new Error("ADMIN_PASSWORD is not set");
  const maxAge = SESSION_DAYS * 24 * 3600;
  const exp = Math.floor(Date.now() / 1000) + maxAge;
  return { value: `${exp}.${await hmac(`admin.${exp}`, key)}`, maxAge };
}

export async function verifySession(token: string | undefined | null): Promise<boolean> {
  const key = secret();
  if (!token || !key) return false;
  const [expStr, sig] = token.split(".");
  const exp = Number(expStr);
  if (!sig || !Number.isFinite(exp) || exp < Date.now() / 1000) return false;
  return safeEqual(sig, await hmac(`admin.${exp}`, key));
}

export function cookieOptions(maxAge: number) {
  return { httpOnly: true, secure: isProd(), sameSite: "lax" as const, path: "/", maxAge };
}
