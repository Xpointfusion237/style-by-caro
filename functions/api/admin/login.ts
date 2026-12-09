import { supabaseConfigured, supabaseSelect } from "../_supabase";
import { Env, clientHash, constantTimeEqual, createSession, derivePassword, fromBase64Url, isRateLimited, json, originAllowed, readBody, recordAttempt, sessionCookie } from "./_auth";

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  let body: Record<string, unknown>;
  try { body = await readBody(request); } catch { return json({ error: "Données invalides." }, 400); }

  const ipHash = await clientHash(request);
  if (await isRateLimited(env, ipHash)) {
    return json({ error: "Trop de tentatives. Réessayez dans 5 minutes." }, 429, { "Retry-After": "300" });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const admin = email
    ? (supabaseConfigured(env)
      ? (await supabaseSelect<{ email: string; password_hash: string; password_salt: string; is_active?: boolean }>(env, "admin_users", "select=email,password_hash,password_salt,is_active&email=eq." + encodeURIComponent(email) + "&is_active=eq.true&limit=1"))[0] || null
      : await env.AUTH_DB.prepare("SELECT email, password_hash, password_salt, is_active FROM admin_users WHERE email = ? AND is_active = 1 LIMIT 1")
          .bind(email).first<{ email: string; password_hash: string; password_salt: string; is_active: number }>())
    : null;

  let valid = false;
  if (admin && admin.is_active !== false && password.length <= 128) {
    const candidate = await derivePassword(password, fromBase64Url(admin.password_salt));
    valid = constantTimeEqual(candidate, admin.password_hash);
  }
  if (!valid || !admin) {
    await recordAttempt(env, ipHash, false);
    return json({ error: "Adresse e-mail ou mot de passe incorrect." }, 401);
  }

  await recordAttempt(env, ipHash, true);
  const token = await createSession(env, admin.email);
  return json({ success: true, email: admin.email }, 200, {
    "Set-Cookie": sessionCookie(token),
  });
};
