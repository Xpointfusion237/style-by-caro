import { supabaseConfigured, supabaseDelete, supabaseInsert, supabaseSelect, SupabaseEnv } from "../_supabase";
export interface Env extends SupabaseEnv {
  ADMIN_EMAIL: string;
}
const encoder = new TextEncoder();
const SESSION_SECONDS = 8 * 60 * 60;
const RATE_WINDOW_SECONDS = 5 * 60;
const MAX_FAILED_ATTEMPTS = 10;

export function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "no-referrer",
    ...extraHeaders,
  }});
}
export function originAllowed(request: Request) {
  const origin = request.headers.get("Origin");
  return !origin || origin === new URL(request.url).origin;
}
export async function readBody(request: Request) {
  const raw = await request.text();
  if (raw.length > 4096) throw new Error("Requête trop volumineuse.");
  return JSON.parse(raw) as Record<string, unknown>;
}
function toBase64Url(bytes: Uint8Array) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
export function fromBase64Url(value: string) {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - base64.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
export function randomToken() {
  const bytes = new Uint8Array(32); crypto.getRandomValues(bytes); return toBase64Url(bytes);
}
export async function sha256(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(value));
  return toBase64Url(new Uint8Array(digest));
}
export async function derivePassword(password: string, salt: Uint8Array) {
  const material = await crypto.subtle.importKey("raw", encoder.encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, material, 256);
  return toBase64Url(new Uint8Array(bits));
}
export function constantTimeEqual(a: string, b: string) {
  const left = encoder.encode(a), right = encoder.encode(b);
  let difference = left.length ^ right.length;
  for (let i = 0; i < Math.max(left.length, right.length); i++) difference |= (left[i] || 0) ^ (right[i] || 0);
  return difference === 0;
}
export async function clientHash(request: Request) {
  return sha256(request.headers.get("CF-Connecting-IP") || "unknown");
}
function requireSupabase(env: Env) {
  if (!supabaseConfigured(env)) throw new Error("SUPABASE_SERVICE_ROLE_KEY_MISSING");
}
export async function isRateLimited(env: Env, ipHash: string) {
  requireSupabase(env);
  const now = Math.floor(Date.now() / 1000);
  const rows = await supabaseSelect<any>(env, "admin_auth_attempts",
    `select=id&ip_hash=eq.${ipHash}&successful=eq.false&attempted_at=gt.${now - RATE_WINDOW_SECONDS}`);
  return rows.length >= MAX_FAILED_ATTEMPTS;
}
export async function recordAttempt(env: Env, ipHash: string, successful: boolean) {
  requireSupabase(env);
  const now = Math.floor(Date.now() / 1000);
  await supabaseInsert(env, "admin_auth_attempts", { ip_hash: ipHash, attempted_at: now, successful });
}
export function sessionCookie(token: string, maxAge = SESSION_SECONDS) {
  return `admin_session=${token}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=${maxAge}`;
}
export function getCookie(request: Request, name: string) {
  const cookie = request.headers.get("Cookie") || "";
  const item = cookie.split(";").map(part => part.trim()).find(part => part.startsWith(name + "="));
  return item ? item.slice(name.length + 1) : null;
}
export type AdminIdentity = { email: string; full_name: string; role: "developer" | "admin" | "employee"; shop_id: string | null; permissions: Record<string, boolean>; is_active: boolean };
export async function currentAdmin(request: Request, env: Env) {
  if (!supabaseConfigured(env)) return null;
  const token = getCookie(request, "admin_session");
  if (!token) return null;
  const tokenHash = await sha256(token), now = Math.floor(Date.now() / 1000);
  const rows = await supabaseSelect<any>(env, "admin_sessions",
    `select=email&token_hash=eq.${tokenHash}&expires_at=gt.${now}&limit=1`);
  const email = rows[0]?.email;
  if (!email) return null;
  const active = await supabaseSelect<any>(env, "admin_users",
    "select=email&email=eq." + encodeURIComponent(email) + "&is_active=eq.true&limit=1");
  return active[0]?.email || null;
}
export async function createSession(env: Env, email: string) {
  requireSupabase(env);
  const token = randomToken(), now = Math.floor(Date.now() / 1000);
  // Nettoyage opportuniste des sessions expirées à chaque nouvelle connexion réussie.
  await supabaseDelete(env, "admin_sessions", `expires_at=lte.${now}`);
  await supabaseInsert(env, "admin_sessions", {
    token_hash: await sha256(token), email, expires_at: now + SESSION_SECONDS, created_at: now,
  });
  return token;
}
export async function currentAdminIdentity(request: Request, env: Env): Promise<AdminIdentity | null> {
  const email = await currentAdmin(request, env);
  if (!email || !supabaseConfigured(env)) return null;
  const rows = await supabaseSelect<AdminIdentity>(env, "admin_users",
    "select=email,full_name,role,shop_id,permissions,is_active&email=eq." + encodeURIComponent(email) + "&is_active=eq.true&limit=1");
  const identity = rows[0] || null;
  if (!identity) return null;
  // Le rôle développeur doit correspondre à l'adresse protégée par la configuration Cloudflare.
  const configuredDeveloperEmail = (env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (identity.role === "developer" &&
      (!configuredDeveloperEmail || identity.email.trim().toLowerCase() !== configuredDeveloperEmail)) {
    return null;
  }
  return identity;
}
