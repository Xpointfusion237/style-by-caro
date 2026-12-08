import { supabaseConfigured, supabaseInsert, supabaseSelect } from "../_supabase";
import { Env, clientHash, derivePassword, isRateLimited, json, originAllowed, readBody, recordAttempt, constantTimeEqual } from "./_auth";

export const onRequestPost = async ({ request, env }: { request: Request; env: Env }) => {
  if (!originAllowed(request)) return json({ error: "Origine de requête refusée." }, 403);
  let body: Record<string, unknown>;
  try { body = await readBody(request); } catch { return json({ error: "Données invalides." }, 400); }

  const ipHash = await clientHash(request);
  if (await isRateLimited(env, ipHash)) {
    return json({ error: "Trop de tentatives. Réessayez dans 15 minutes." }, 429, { "Retry-After": "900" });
  }

  const existing = supabaseConfigured(env)
    ? (await supabaseSelect<{email:string}>(env, "admin_users", "select=email&limit=1"))[0] || null
    : await env.AUTH_DB.prepare("SELECT email FROM admin_users LIMIT 1").first<{ email: string }>();
  if (existing) return json({ error: "Le compte administrateur est déjà initialisé." }, 409);

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const setupToken = typeof body.setupToken === "string" ? body.setupToken : "";

  if (email !== env.ADMIN_EMAIL.toLowerCase() || setupToken.length < 32 || !constantTimeEqual(setupToken, env.ADMIN_SETUP_TOKEN)) {
    await recordAttempt(env, ipHash, false);
    return json({ error: "Code d'initialisation ou adresse administrateur incorrect." }, 401);
  }
  if (password.length < 8 || password.length > 128) {
    return json({ error: "Choisissez un mot de passe de 8 à 128 caractères." }, 400);
  }

  const salt = new Uint8Array(16);
  crypto.getRandomValues(salt);
  let binary = "";
  for (const byte of salt) binary += String.fromCharCode(byte);
  const saltEncoded = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  const passwordHash = await derivePassword(password, salt);
  if (supabaseConfigured(env)) {
    try {
      await supabaseInsert(env, "admin_users", { email, password_hash: passwordHash, password_salt: saltEncoded });
    } catch {
      return json({ error: "L'initialisation a déjà été effectuée ou n'a pas pu être enregistrée." }, 409);
    }
  } else {
    const inserted = await env.AUTH_DB.prepare(
      "INSERT OR IGNORE INTO admin_users (email, password_hash, password_salt) VALUES (?, ?, ?)",
    ).bind(email, passwordHash, saltEncoded).run();
    if (!inserted.meta?.changes) return json({ error: "L'initialisation a déjà été effectuée." }, 409);
  }
  await recordAttempt(env, ipHash, true);
  return json({ success: true, message: "Compte administrateur initialisé. Vous pouvez maintenant vous connecter." }, 201);
};
