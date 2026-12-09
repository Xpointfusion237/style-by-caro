import { supabaseConfigured, supabaseSelect } from "../_supabase";
import { Env, clientHash, constantTimeEqual, createSession, derivePassword, fromBase64Url, isRateLimited, json, originAllowed, readBody, recordAttempt, sessionCookie } from "./_auth";

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  if (!supabaseConfigured(env)) return json({ error: "Connexion Supabase indisponible. Vérifiez la configuration serveur." }, 503);
  let body: Record<string, unknown>;
  try { body = await readBody(request); } catch { return json({ error: "Données invalides." }, 400); }
  try {
    const ipHash = await clientHash(request);
    if (await isRateLimited(env, ipHash)) return json({ error: "Trop de tentatives. Réessayez dans 5 minutes." }, 429, { "Retry-After": "300" });
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const password = typeof body.password === "string" ? body.password : "";
    const admin = email ? (await supabaseSelect<{ email:string; password_hash:string; password_salt:string; is_active?:boolean }>(
      env, "admin_users", "select=email,password_hash,password_salt,is_active&email=eq." + encodeURIComponent(email) + "&is_active=eq.true&limit=1"
    ))[0] || null : null;
    let valid = false;
    if (admin && admin.is_active !== false && password.length <= 128) {
      valid = constantTimeEqual(await derivePassword(password, fromBase64Url(admin.password_salt)), admin.password_hash);
    }
    if (!valid || !admin) {
      await recordAttempt(env, ipHash, false);
      return json({ error: "Adresse e-mail ou mot de passe incorrect." }, 401);
    }
    await recordAttempt(env, ipHash, true);
    const token = await createSession(env, admin.email);
    return json({ success: true, email: admin.email }, 200, { "Set-Cookie": sessionCookie(token) });
  } catch {
    return json({ error: "Connexion impossible avec Supabase. Réessayez." }, 503);
  }
};
